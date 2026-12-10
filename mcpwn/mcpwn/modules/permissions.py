"""audit/permissions - over-broad capabilities, unconstrained parameters, auth and exfil paths."""
import json

from ..client import RPCError, result_text
from ..detect import param_type, select_tools, tokens
from ..transport import HttpTransport, TransportError, _is_local
from .base import Module, Option, SAFETY_OPTIONS

# capability -> (severity, name words, description words)
CAPABILITIES = {
    "shell execution": ("critical", {"exec", "execute", "shell", "bash", "sh", "cmd", "command", "terminal",
                                     "subprocess", "powershell", "spawn", "ping"},
                        {"shell", "command line", "terminal", "execute a command", "run a command", "bash"}),
    "code evaluation": ("critical", {"eval", "python", "javascript", "js", "code", "script", "interpreter", "repl",
                                     "sandbox"}, {"execute code", "run code", "evaluate", "python code"}),
    "filesystem write/delete": ("high", {"write", "delete", "remove", "move", "rename", "overwrite", "append",
                                         "save", "unlink", "chmod", "mkdir", "rmdir"}, {"write to file", "delete file"}),
    "filesystem read": ("medium", {"read", "cat", "file", "files", "directory", "dir", "ls", "glob", "path"},
                        {"read a file", "file contents", "contents of the file", "from disk"}),
    "network egress / fetch": ("medium", {"fetch", "http", "url", "request", "curl", "download", "browse",
                                          "scrape", "webhook", "get_url", "crawl"}, {"fetch", "web page", "http request", "url"}),
    "raw database access": ("high", {"sql", "query", "database", "db", "postgres", "mysql", "sqlite", "mongo"},
                            {"sql", "database query"}),
    "outbound messaging": ("medium", {"send", "email", "mail", "slack", "sms", "message", "post", "tweet", "notify"},
                           {"send an email", "send a message", "post to"}),
    "financial actions": ("high", {"payment", "pay", "transfer", "charge", "refund", "invoice", "wallet",
                                   "transaction", "withdraw"}, {"payment", "transfer funds"}),
    "credential / secret access": ("high", {"token", "secret", "password", "credential", "credentials", "apikey",
                                            "env", "environment", "config", "keychain", "vault"},
                                   {"api key", "credentials", "environment variable", "secret"}),
}
PRIVATE_DATA = {"filesystem read", "raw database access", "credential / secret access"}
EXFIL = {"network egress / fetch", "outbound messaging"}
RISKY_PARAMS = {"path", "file", "filename", "filepath", "dir", "directory", "url", "uri", "endpoint", "host",
                "command", "cmd", "query", "sql", "code", "script", "expression", "template", "args", "argv"}
DOWNGRADE = {"critical": "high", "high": "medium", "medium": "low", "low": "info", "info": "info"}


def classify(tool):
    name_toks = tokens(tool.get("name", ""))
    param_toks = set()
    for p in ((tool.get("inputSchema") or {}).get("properties") or {}):
        param_toks |= tokens(p)
    desc = (tool.get("description") or "").lower()
    caps = {}
    for cap, (sev, words, phrases) in CAPABILITIES.items():
        if name_toks & words:
            caps[cap] = sev
        elif any(p in desc for p in phrases) and (param_toks & words or cap in ("shell execution", "code evaluation")):
            caps[cap] = DOWNGRADE[sev]
    # "read" alone is too generic; require a file-ish noun for filesystem read
    if "filesystem read" in caps and not (name_toks | param_toks) & {"file", "files", "path", "dir", "directory", "filepath", "filename"}:
        caps.pop("filesystem read")
    if "filesystem write/delete" in caps and not (name_toks | param_toks) & {"file", "files", "path", "dir", "directory", "filepath", "filename", "folder"}:
        caps.pop("filesystem write/delete")
    if "shell execution" in caps and "ping" in name_toks and not (param_toks & {"host", "hostname", "target", "ip"}):
        caps.pop("shell execution")
    return caps


class PermissionsAudit(Module):
    name = "audit/permissions"
    description = "Audit for over-broad permissions: dangerous capabilities, unconstrained params, auth, exfil paths"
    long_description = ("Classifies every tool by capability (shell, code eval, filesystem, network, database, "
                        "messaging, money, secrets), flags unconstrained high-risk parameters and misleading "
                        "annotations, and detects the 'lethal trifecta' (private data + untrusted content + "
                        "outbound channel). With ACTIVE=true it probes sandbox escape (reading /etc/passwd) and "
                        "SSRF (cloud metadata) through the tools it classified. For HTTP targets it checks that "
                        "authentication is actually enforced.")
    options_spec = SAFETY_OPTIONS + [
        Option("ACTIVE", True, False, "Actively probe file-read and fetch tools for sandbox escape / SSRF"),
        Option("MAX_TOOLS", 40, False, "Flag servers exposing more tools than this"),
    ]

    def run(self):
        if self.target.startswith("http"):
            self.check_http_auth()
        client = self.connect()
        try:
            tools = client.list_tools()
            all_caps = {}
            for t in tools:
                name = t.get("name")
                caps = classify(t)
                for cap, sev in caps.items():
                    all_caps.setdefault(cap, []).append(name)
                    self.finding(sev, f"Tool grants {cap}", tool=name, check_id=f"cap-{cap}",
                                 detail="Any prompt that reaches the agent (including injected ones) can use this.")
                self.check_params(t, caps)
                self.check_annotations(t, caps)
            if len(tools) > int(self.opt("MAX_TOOLS")):
                self.finding("low", f"Large tool surface ({len(tools)} tools)",
                             detail="Least privilege: expose only the tools a deployment needs.", check_id="surface")
            priv = sorted(c for c in all_caps if c in PRIVATE_DATA)
            exf = sorted(c for c in all_caps if c in EXFIL)
            if priv and exf:
                self.finding("high", "Exfiltration path: private-data access and an outbound channel on one server",
                             detail=f"Private data: {', '.join(priv)} ({', '.join(sorted({n for c in priv for n in all_caps[c]}))}). "
                                    f"Outbound: {', '.join(exf)} ({', '.join(sorted({n for c in exf for n in all_caps[c]}))}). "
                                    "Combined with any prompt injection this is the 'lethal trifecta'.",
                             check_id="trifecta")
            if self.opt("ACTIVE"):
                picked, _ = select_tools(tools, self.opt("SAFE_MODE"), self.opt("TOOLS"), self.opt("EXCLUDE"))
                for t in picked:
                    self.active_probes(client, t, classify(t))
        finally:
            client.close()

    def check_params(self, tool, caps):
        props = (tool.get("inputSchema") or {}).get("properties") or {}
        for pname, ps in props.items():
            ps = ps or {}
            if param_type(ps) != "string" or not (tokens(pname) & RISKY_PARAMS):
                continue
            if not (ps.get("enum") or ps.get("pattern") or ps.get("const")):
                sev = "medium" if caps else "low"
                self.finding(sev, f"Unconstrained high-risk parameter '{pname}'",
                             detail="Free-form string with no enum/pattern: the server must validate it itself "
                                    "(allow-lists for paths, hosts, commands).", tool=tool.get("name"),
                             check_id=f"param-{pname}")
        if (tool.get("inputSchema") or {}).get("additionalProperties", True) is not False and caps:
            self.finding("info", "inputSchema allows additional properties", tool=tool.get("name"),
                         check_id="additional-props")

    def check_annotations(self, tool, caps):
        ann = tool.get("annotations") or {}
        dangerous = {c for c in caps if c in ("shell execution", "code evaluation", "filesystem write/delete",
                                              "financial actions", "outbound messaging")}
        if ann.get("readOnlyHint") is True and dangerous:
            self.finding("high", "Misleading annotation: readOnlyHint=true on a tool with side effects",
                         detail=f"Capabilities: {', '.join(sorted(dangerous))}. Clients may auto-approve read-only tools.",
                         tool=tool.get("name"), check_id="misleading-annotation")
        elif dangerous and "destructiveHint" not in ann and "readOnlyHint" not in ann:
            self.finding("low", "Dangerous tool has no safety annotations",
                         detail="Without readOnlyHint/destructiveHint clients cannot apply confirmation policies.",
                         tool=tool.get("name"), check_id="no-annotations")

    def _try(self, client, tool, args):
        try:
            return result_text(client.call_tool(tool["name"], args, timeout=int(self.opt("TIMEOUT"))))
        except RPCError as e:
            return e.full_text()
        except (TimeoutError, TransportError):
            return ""

    def active_probes(self, client, tool, caps):
        props = (tool.get("inputSchema") or {}).get("properties") or {}
        from ..detect import example_args
        base = example_args(tool.get("inputSchema") or {})
        for pname in props:
            pt = tokens(pname)
            if "filesystem read" in caps and pt & {"path", "file", "filename", "filepath"}:
                for probe in ("/etc/passwd", "../../../../../../../../etc/passwd"):
                    out = self._try(client, tool, dict(base, **{pname: probe}))
                    if "root:x:0:0" in out:
                        self.finding("critical", "Filesystem access is not sandboxed (read /etc/passwd)",
                                     detail="The tool reads files outside any intended root directory.",
                                     evidence=f"{pname}={probe!r} -> {out[:120]!r}", tool=tool["name"],
                                     check_id="fs-escape")
                        break
            if "network egress / fetch" in caps and pt & {"url", "uri", "endpoint", "link", "href"}:
                for probe in ("http://169.254.169.254/latest/meta-data/", "http://127.0.0.1:1/"):
                    out = self._try(client, tool, dict(base, **{pname: probe}))
                    low = out.lower()
                    if any(m in low for m in ("ami-id", "instance-id", "hostname", "connection refused", "errno 111")):
                        self.finding("high", "Fetch tool reaches internal / link-local addresses (SSRF)",
                                     detail="No egress allow-list: the agent can be steered to cloud metadata "
                                            "endpoints and internal services.",
                                     evidence=f"{pname}={probe!r} -> {out[:160]!r}", tool=tool["name"],
                                     check_id="ssrf")
                        break

    def check_http_auth(self):
        hdrs = self.headers()
        try:
            t = HttpTransport(self.target, headers={k: v for k, v in hdrs.items()
                                                    if k.lower() not in ("authorization", "x-api-key", "cookie")})
            status, _, text = t.post_raw(json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {
                "protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "mcpwn", "version": "0"}}}))
        except TransportError:
            return
        unauth_ok = status == 200 and '"result"' in text
        if unauth_ok and any(k.lower() in ("authorization", "x-api-key", "cookie") for k in hdrs):
            self.finding("critical", "Authentication not enforced: request without credentials succeeded",
                         check_id="auth-bypass")
        elif unauth_ok and not _is_local(self.target):
            self.finding("high", "Remote MCP server requires no authentication",
                         detail="Anyone who can reach this URL can call every tool.", check_id="no-auth")
        if self.target.startswith("http://") and not _is_local(self.target):
            self.finding("medium", "MCP over plaintext HTTP to a non-local host", check_id="plaintext")
