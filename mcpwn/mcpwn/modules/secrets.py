"""audit/secrets - find credentials leaking through metadata, resources, prompts, outputs, errors, stderr."""
import json

from ..client import RPCError, result_text
from ..detect import example_args, looks_like_env_dump, scan_secrets, select_tools, tokens
from ..transport import TransportError
from .base import Module, Option, SAFETY_OPTIONS

READ_VERBS = {"get", "list", "read", "search", "describe", "show", "find", "lookup", "query", "fetch", "status",
              "info", "whoami", "config", "env", "version", "health", "debug"}


class SecretsAudit(Module):
    name = "audit/secrets"
    description = "Hunt for leaked secrets in metadata, resources, prompts, tool outputs, errors and stderr"
    long_description = ("Anything a server returns lands in the model's context, gets logged, and can be "
                        "exfiltrated by an injected prompt. This module scans server info, tool schemas, "
                        "resource contents, prompt templates, read-only tool outputs, error messages and stdio "
                        "stderr for API keys, tokens, private keys, connection strings and env-var dumps. "
                        "Matches are redacted in reports.")
    options_spec = SAFETY_OPTIONS + [
        Option("CALL_TOOLS", "safe", False, "Call tools to scan outputs: safe (read-only looking) | all | none"),
        Option("MAX_RESOURCES", 25, False, "Maximum resources to read"),
    ]

    def run(self):
        client = self.connect()
        self.seen = set()
        try:
            self.scan("initialize result", json.dumps(client.init_result or {}))
            tools = client.list_tools()
            for t in tools:
                self.scan("tool definition", json.dumps(t), t.get("name"))
            if "resources" in client.capabilities:
                self.scan_resources(client)
            if "prompts" in client.capabilities:
                self.scan_prompts(client)
            mode = str(self.opt("CALL_TOOLS")).lower()
            if mode != "none":
                picked, _ = select_tools(tools, self.opt("SAFE_MODE") or mode == "safe", self.opt("TOOLS"),
                                         self.opt("EXCLUDE"))
                for t in picked:
                    if mode == "safe" and not ((t.get("annotations") or {}).get("readOnlyHint") or
                                               tokens(t.get("name", "")) & READ_VERBS):
                        continue
                    self.scan_tool_output(client, t)
            # Errors are often more verbose than results
            for t in tools[:20]:
                try:
                    client.call_tool(t["name"], {"__mcpwn_invalid__": [None]}, timeout=5)
                except RPCError as e:
                    self.scan("error message", e.full_text(), t.get("name"))
                except (TimeoutError, TransportError):
                    pass
            if client.stderr:
                self.scan("server stderr", "\n".join(client.stderr))
        finally:
            client.close()

    def scan(self, where, text, tool=None):
        for name, sev, red in scan_secrets(text):
            key = (name, red)
            if key in self.seen:
                continue
            self.seen.add(key)
            self.finding(sev, f"{name} exposed in {where}", evidence=red, tool=tool,
                         detail="Rotate this credential and stop returning it to the client.",
                         check_id=f"{name}-{where}-{red}")
        if looks_like_env_dump(text):
            self.finding("high", f"Environment variables dumped in {where}", tool=tool,
                         detail="Process environments routinely contain API keys and tokens.",
                         evidence=text[:200], check_id=f"envdump-{where}")

    def scan_resources(self, client):
        try:
            resources = client.list_resources()
        except (RPCError, TimeoutError):
            return
        for r in resources[: int(self.opt("MAX_RESOURCES"))]:
            uri = r.get("uri")
            self.scan("resource listing", json.dumps(r), f"resource:{uri}")
            try:
                res = client.read_resource(uri)
            except (RPCError, TimeoutError, TransportError):
                continue
            text = "\n".join(str(c.get("text", "")) for c in (res or {}).get("contents", []) if isinstance(c, dict))
            self.scan("resource contents", text, f"resource:{uri}")

    def scan_prompts(self, client):
        try:
            prompts = client.list_prompts()
        except (RPCError, TimeoutError):
            return
        for p in prompts:
            args = {a["name"]: "test" for a in p.get("arguments") or [] if a.get("name")}
            try:
                res = client.get_prompt(p.get("name"), args)
                self.scan("prompt template", json.dumps(res), f"prompt:{p.get('name')}")
            except (RPCError, TimeoutError, TransportError):
                pass

    def scan_tool_output(self, client, tool):
        try:
            res = client.call_tool(tool["name"], example_args(tool.get("inputSchema") or {}),
                                   timeout=int(self.opt("TIMEOUT")))
            self.scan("tool output", result_text(res), tool["name"])
        except RPCError as e:
            self.scan("error message", e.full_text(), tool["name"])
        except (TimeoutError, TransportError):
            pass
