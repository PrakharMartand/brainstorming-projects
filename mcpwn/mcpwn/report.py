"""Report writers: text, JSON, Markdown, SARIF 2.1.0."""
import json
import time

from . import __version__
from . import ui
from .findings import SEVERITIES


def print_findings(findings, verbose=True):
    if not findings:
        ui.good("No findings.")
        return
    for f in findings:
        where = f" [{f.tool}]" if f.tool else ""
        print(f"  {ui.sev(f.severity):<20} {ui.c(f.module, 'dim')}{where}  {f.title}")
        if verbose and f.detail:
            for line in f.detail.splitlines()[:6]:
                print(f"      {line}")
        if verbose and f.evidence:
            ev = f.evidence.replace("\n", "\\n")
            print(f"      {ui.c('evidence:', 'dim')} {ev[:200]}{'...' if len(ev) > 200 else ''}")
    print()


def summary_line(store):
    counts = store.counts()
    parts = [f"{ui.sev(s)}={counts[s]}" for s in SEVERITIES]
    return "  ".join(parts)


def to_json(findings, target=""):
    return json.dumps({
        "tool": "mcpwn", "version": __version__, "target": target,
        "generated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "findings": [f.to_dict() for f in findings],
    }, indent=2)


def to_markdown(findings, target=""):
    counts = {s: sum(1 for f in findings if f.severity == s) for s in SEVERITIES}
    lines = [f"# mcpwn security report", "",
             f"- **Target:** `{target}`" if target else "",
             f"- **Generated:** {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())}",
             f"- **mcpwn version:** {__version__}", "",
             "| Severity | Count |", "|---|---|"]
    lines += [f"| {s} | {counts[s]} |" for s in SEVERITIES]
    lines += ["", "## Findings", ""]
    for i, f in enumerate(findings, 1):
        lines.append(f"### {i}. [{f.severity.upper()}] {f.title}")
        lines.append("")
        lines.append(f"- **Module:** `{f.module}`" + (f"  \n- **Tool:** `{f.tool}`" if f.tool else ""))
        if f.detail:
            lines += ["", f.detail]
        if f.evidence:
            lines += ["", "```", f.evidence[:2000].replace("```", "'''"), "```"]
        lines.append("")
    return "\n".join(l for l in lines if l is not None)


_SARIF_LEVEL = {"critical": "error", "high": "error", "medium": "warning", "low": "note", "info": "note"}
_SARIF_SCORE = {"critical": "9.5", "high": "8.0", "medium": "5.5", "low": "3.0", "info": "0.0"}


def to_sarif(findings, target=""):
    rules, results, seen = [], [], {}
    for f in findings:
        rule_id = f"{f.module}/{f.check_id or f.title}".replace(" ", "-").lower()[:120]
        if rule_id not in seen:
            seen[rule_id] = len(rules)
            rules.append({
                "id": rule_id, "name": f.title[:100],
                "shortDescription": {"text": f.title},
                "properties": {"security-severity": _SARIF_SCORE[f.severity], "tags": ["security", "mcp"]},
            })
        msg = f.title + (f" (tool: {f.tool})" if f.tool else "") + (f"\n{f.detail}" if f.detail else "")
        results.append({
            "ruleId": rule_id, "ruleIndex": seen[rule_id], "level": _SARIF_LEVEL[f.severity],
            "message": {"text": msg},
            "locations": [{"physicalLocation": {"artifactLocation": {"uri": "mcp-server"}},
                           "logicalLocations": [{"name": f.tool or target or "server", "kind": "function"}]}],
            "properties": {"severity": f.severity, "evidence": f.evidence[:1000]},
        })
    return json.dumps({
        "$schema": "https://json.schemastore.org/sarif-2.1.0.json", "version": "2.1.0",
        "runs": [{"tool": {"driver": {"name": "mcpwn", "version": __version__,
                                      "informationUri": "https://github.com/", "rules": rules}},
                  "results": results}],
    }, indent=2)


def render(findings, fmt, target=""):
    fmt = (fmt or "json").lower()
    if fmt in ("md", "markdown"):
        return to_markdown(findings, target)
    if fmt == "sarif":
        return to_sarif(findings, target)
    return to_json(findings, target)


def write(findings, path, fmt=None, target=""):
    if fmt is None:
        fmt = "sarif" if path.endswith(".sarif") else "md" if path.endswith(".md") else "json"
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(render(findings, fmt, target))
    return path
