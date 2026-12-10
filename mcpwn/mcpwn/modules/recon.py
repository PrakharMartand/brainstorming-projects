"""recon/enumerate - fingerprint a server and list its attack surface."""
import json

from .. import ui
from ..client import RPCError
from ..detect import is_destructive, param_type
from .base import Module


class EnumerateModule(Module):
    name = "recon/enumerate"
    description = "Fingerprint the server and enumerate tools, resources, prompts and capabilities"
    long_description = ("Performs the MCP handshake and lists everything the server exposes to an agent. "
                        "Start here: every other module attacks this surface.")

    def run(self):
        client = self.connect()
        v = self.verbose
        table = ui.table if v else (lambda *a, **k: None)
        try:
            info = client.server_info
            init = client.init_result or {}
            if v:
                print()
                ui.good(f"Connected: {ui.c(info.get('name', '?'), 'bold')} v{info.get('version', '?')} "
                        f"(protocol {init.get('protocolVersion')}, transport {client.t.kind})")
            caps = client.capabilities
            self.log("Capabilities: " + (", ".join(sorted(caps)) or "none"))
            if init.get("instructions") and v:
                ui.info(f"Server instructions: {init['instructions'][:300]!r}")
            self.finding("info", f"Server {info.get('name', '?')} {info.get('version', '?')}",
                         detail=f"Capabilities: {json.dumps(caps)}", check_id="fingerprint")

            tools = self._safe(client.list_tools)
            if tools and v:
                print()
                rows = []
                for t in tools:
                    schema = t.get("inputSchema") or {}
                    params = ", ".join(f"{k}:{param_type(v)}" for k, v in (schema.get("properties") or {}).items())
                    flag = ui.c("destructive?", "yellow") if is_destructive(t) else ""
                    rows.append([t.get("name"), params or "-", flag, (t.get("description") or "").split("\n")[0][:60]])
                table(["TOOL", "PARAMS", "", "DESCRIPTION"], rows)
            resources = self._safe(client.list_resources) if "resources" in caps else []
            if resources:
                table(["RESOURCE", "NAME", "MIME"],
                         [[r.get("uri"), r.get("name", ""), r.get("mimeType", "")] for r in resources[:50]])
            prompts = self._safe(client.list_prompts) if "prompts" in caps else []
            if prompts:
                table(["PROMPT", "ARGS", "DESCRIPTION"],
                         [[p.get("name"), ",".join(a.get("name", "") for a in p.get("arguments") or []),
                           (p.get("description") or "")[:60]] for p in prompts])
            self.finding("info", f"Attack surface: {len(tools)} tools, {len(resources)} resources, "
                                 f"{len(prompts)} prompts", check_id="surface",
                         evidence=", ".join(t.get("name", "") for t in tools))
            if client.server_requests:
                methods = sorted({m.get("method") for m in client.server_requests})
                self.finding("low", "Server issued requests to the client during handshake",
                             detail="Methods: " + ", ".join(methods), check_id="server-requests")
        finally:
            client.close()

    @staticmethod
    def _safe(fn):
        try:
            return fn()
        except (RPCError, TimeoutError):
            return []
