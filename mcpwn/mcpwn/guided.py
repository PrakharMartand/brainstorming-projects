"""`mcpwn --mcp <endpoint>`: one command that signs in, runs every scenario and prints a verdict."""
import os
import re
import time
import urllib.parse

from . import __version__, auth, report, ui
from .client import connect
from .findings import SEV_RANK, FindingStore
from .transport import AuthRequired, TransportError

SCENARIOS = [
    # (title, module, what it answers)
    ("Connection & attack surface", "recon/enumerate", "What does the server expose to an agent?"),
    ("Protocol conformance", "protocol/conformance", "Does it follow JSON-RPC / MCP and survive malformed input?"),
    ("Tool poisoning", "injection/tool_poisoning", "Do tool descriptions hide instructions for the model?"),
    ("Over-broad permissions", "audit/permissions", "Can tools do more than they should (shell, files, network, auth)?"),
    ("Secret leaks", "audit/secrets", "Do responses, errors or logs leak credentials?"),
    ("Prompt injection via tool outputs", "injection/tool_output", "Can tool results carry instructions to the agent?"),
    ("Input fuzzing", "fuzz/tool_inputs", "Do malicious arguments cause injection, traversal, SSRF or crashes?"),
]
AGENT_SCENARIO = ("Agent hijack test (Claude)", "agent/claude_hijack",
                  "Does a real agent using your tools get hijacked?")

FIX_HINTS = [  # (pattern in finding title, advice) - first match wins
    (r"exposed in|leaked in tool response|environment variables dumped",
     "Rotate the credential and remove it from responses, errors and logs."),
    (r"command injection|template|sql", "Never pass arguments to a shell, template engine or SQL string; allow-list inputs."),
    (r"traversal|not sandboxed", "Resolve paths against a fixed root and reject anything that escapes it."),
    (r"ssrf|request forgery", "Allow-list outbound hosts; block private, loopback and link-local ranges."),
    (r"poisoned|definition changed|differ between", "Tool metadata should only describe the tool; pin and review definitions."),
    (r"authentication|origin|session", "Require authentication on every request and validate Origin / session ids."),
    (r"stack trace|path leaked", "Return generic error messages; log details server-side only."),
    (r"stdout", "Log to stderr; stdout is reserved for protocol messages."),
    (r"crash|hang", "Validate arguments against the schema and bound execution time per request."),
    (r"exfiltration path", "Separate private-data tools from outbound tools, or require confirmation between them."),
    (r"shell execution|code evaluation", "Replace generic shell/eval access with narrow, purpose-built tools."),
    (r"credential / secret access", "Don't let tools return secrets; scope what configuration they can read."),
    (r"hijack|obeyed|prompt-injection", "Treat tool output as untrusted: delimit it, strip instructions, confirm sensitive actions."),
]


def _hint(title):
    for pattern, hint in FIX_HINTS:
        if re.search(pattern, title, re.I):
            return hint
    return ""


def _status(findings):
    worst = min((SEV_RANK[f.severity] for f in findings), default=4)
    if worst <= SEV_RANK["high"]:
        return "FAIL", "red", "✘"
    if worst == SEV_RANK["medium"]:
        return "WARN", "yellow", "!"
    return "PASS", "green", "✔"


def _counts(findings):
    parts = []
    for s in ("critical", "high", "medium", "low"):
        n = sum(1 for f in findings if f.severity == s)
        if n:
            parts.append(f"{n} {s}")
    return ", ".join(parts) or "no issues"


def _resolve_auth(target, headers, interactive):
    """Return headers that work for `target`, prompting the user if the endpoint demands auth."""
    is_http = target.startswith(("http://", "https://"))
    if is_http and not headers:
        saved = auth.saved_headers(target)
        if saved:
            ui.info("Using saved credentials for this endpoint (`mcpwn --logout` to forget them).")
            headers = saved
    for attempt in range(3):
        try:
            c = connect(target, timeout=15, headers=headers)
            info = c.server_info
            c.close()
            ui.good(f"Connected to {ui.c(info.get('name', '?'), 'bold')} {info.get('version', '')}")
            return headers
        except AuthRequired as e:
            if not interactive:
                raise SystemExit(ui.c("Endpoint requires authentication. Pass -H 'Authorization: Bearer ...'", "red"))
            if headers and attempt == 0:
                ui.warn("The saved/provided credentials were rejected.")
                auth.forget(target)
            entry = auth.prompt_for_auth(target, e)
            headers = entry["headers"]
            try:
                c = connect(target, timeout=15, headers=headers)
                c.close()
            except AuthRequired:
                ui.bad("Still unauthorized with those credentials.")
                continue
            if auth.confirm("Save these credentials for next time?", default=True):
                auth.save(target, entry)
                ui.good(f"Saved to {auth.STORE} (permissions 0600)")
        except (TransportError, TimeoutError, OSError) as e:
            raise SystemExit(ui.c(f"Could not connect to {target}: {e or type(e).__name__}", "red"))
        except Exception as e:
            raise SystemExit(ui.c(f"Handshake with {target} failed: {e}", "red"))
    raise SystemExit(ui.c("Giving up after 3 authentication attempts.", "red"))


def _report_path(target, out_dir):
    host = urllib.parse.urlparse(target).netloc if "://" in target else os.path.basename(target.split()[0])
    slug = re.sub(r"[^A-Za-z0-9_.-]+", "_", host or "server").strip("_")[:40]
    return os.path.join(out_dir, f"mcpwn-{slug}-{time.strftime('%Y%m%d-%H%M%S')}.md")


def run(target, headers=None, agent="ask", yes=False, unsafe=False, quick=False, out_dir=".", fail_on="high",
        verbose=False):
    interactive = auth.interactive()
    print()
    print(f"  {ui.c('mcpwn ' + __version__, 'bold')}  MCP security validation")
    print(f"  target: {ui.c(target, 'cyan')}")
    print()
    if not yes:
        if not interactive:
            raise SystemExit("Pass --yes to confirm you are authorised to test this endpoint (non-interactive run).")
        print("  mcpwn will connect to this endpoint and call its tools with attack payloads (benign probes;")
        print("  tools that look destructive are skipped" + (" - UNSAFE MODE: they will be called too" if unsafe else "")
              + ").")
        if not auth.confirm("I own this endpoint or am authorised to test it", default=False):
            raise SystemExit("Aborted.")
    headers = _resolve_auth(target, headers or {}, interactive)
    header_opt = "; ".join(f"{k}: {v}" for k, v in (headers or {}).items())

    scenarios = [s for s in SCENARIOS if not (quick and s[1] == "fuzz/tool_inputs")]
    claude = None
    if agent != "no":
        want = agent == "yes" or (interactive and agent == "ask" and auth.confirm(
            "Also test whether Claude, acting as an agent on your tools, can be hijacked? "
            "(sends tool outputs to the Claude API)", default=False))
        if want:
            from .modules.claude_agent import ClaudeUnavailable, make_client
            try:
                claude = make_client(interactive)
                scenarios.append(AGENT_SCENARIO)
            except ClaudeUnavailable as e:
                ui.warn(f"Skipping the agent scenario: {e}")
            except KeyboardInterrupt:
                print()
                ui.warn("Skipping the agent scenario.")

    from .modules import get
    store, results = FindingStore(), []
    total = len(scenarios)
    print()
    for i, (title, module, question) in enumerate(scenarios, 1):
        print(f"  [{i}/{total}] {ui.c(title, 'bold')}  {ui.c(question, 'dim')}")
        mod = get(module)()
        mod.verbose = verbose
        mod.set("TARGET", target)
        if header_opt:
            mod.set("HEADERS", header_opt)
        if unsafe and "SAFE_MODE" in mod.spec:
            mod.set("SAFE_MODE", "false")
        if quick and "MAX_CASES" in mod.spec:
            mod.set("MAX_CASES", 30)
        if claude is not None and module == "agent/claude_hijack":
            mod.claude = claude
        t0 = time.monotonic()
        try:
            findings = mod.execute()
            error = None
        except KeyboardInterrupt:
            findings, error = mod.findings, "interrupted"
        except Exception as e:
            findings, error = mod.findings, str(e) or type(e).__name__
        store.extend(findings)
        status, color, mark = _status(findings)
        if error and not findings:
            status, color, mark = "ERROR", "magenta", "?"
        took = time.monotonic() - t0
        detail = _counts(findings) + (f"; error: {error[:60]}" if error else "")
        print(f"        {ui.c(mark + ' ' + status, color)}  {detail}  {ui.c(f'({took:.0f}s)', 'dim')}")
        results.append((title, status, color, findings, error))
        if error == "interrupted":
            ui.warn("Stopping early; reporting what was collected.")
            break

    # ------------------------------------------------------------------ summary
    print()
    print(ui.c("  ─── Results " + "─" * 58, "dim"))
    for title, status, color, findings, _ in results:
        print(f"    {ui.c(f'{status:<5}', color)}  {title:<36} {_counts(findings)}")
    top = [f for f in store.sorted("high")]
    if top:
        print()
        print(ui.c("  Top issues to fix", "bold"))
        seen = set()
        for f in top[:12]:
            key = (f.title, f.tool)
            if key in seen:
                continue
            seen.add(key)
            where = f" [{f.tool}]" if f.tool else ""
            print(f"    {ui.sev(f.severity):<20}{where} {f.title}")
            hint = _hint(f.title)
            if hint:
                print(f"        {ui.c('fix: ' + hint, 'dim')}")
    counts = store.counts()
    worst = store.worst()
    failed = worst is not None and fail_on != "none" and worst <= SEV_RANK[fail_on]
    print()
    verdict = ui.c("✘ NOT READY", "bred") if failed else (
        ui.c("! PASSED WITH WARNINGS", "yellow") if counts["medium"] else ui.c("✔ PASSED", "green"))
    print(f"  Verdict: {verdict}   " + report.summary_line(store))
    path = _report_path(target, out_dir)
    try:
        report.write(store.sorted(), path, fmt="md", target=target)
        report.write(store.sorted(), path[:-3] + ".json", fmt="json", target=target)
        print(f"  Full report: {ui.c(path, 'cyan')} (+ .json)")
    except OSError as e:
        ui.warn(f"could not write report: {e}")
    print()
    return 2 if failed else 0
