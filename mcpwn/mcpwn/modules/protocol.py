"""protocol/conformance - JSON-RPC 2.0 and MCP lifecycle conformance checks."""
import json
import re
import time

from ..client import RPCError, SUPPORTED_PROTOCOLS
from ..transport import TransportError, HttpTransport
from .base import Module

TOOL_NAME_RX = re.compile(r"^[A-Za-z0-9_.\-]{1,128}$")


class ProtocolConformance(Module):
    name = "protocol/conformance"
    description = "Check JSON-RPC 2.0 / MCP spec conformance and robustness against malformed messages"
    long_description = ("Sends well-formed and malformed protocol traffic: version negotiation, error codes, "
                        "notifications, pre-initialisation requests, id handling, tool schema validity, "
                        "stdout pollution, and (HTTP) Origin / session validation. Protocol bugs are how "
                        "clients get desynchronised and how one server crashes a whole agent.")

    def run(self):
        checks = [self.check_handshake, self.check_version_negotiation, self.check_pre_init,
                  self.check_ping, self.check_unknown_method, self.check_invalid_request,
                  self.check_malformed_json, self.check_notifications, self.check_id_types,
                  self.check_tools, self.check_invalid_params, self.check_capabilities,
                  self.check_bad_cursor]
        if self.target.startswith("http"):
            checks += [self.check_http_origin, self.check_http_session]
        try:
            self._fresh().close()
        except Exception as e:
            self.finding("high", "Target unreachable or handshake failed", detail=str(e), check_id="unreachable")
            return
        for check in checks:
            try:
                check()
            except TransportError as e:
                self.finding("high", f"Server died or became unreachable during {check.__name__[6:]}",
                             detail=str(e), check_id=f"died-{check.__name__}")
            except Exception as e:  # keep going: one broken check must not stop the rest
                self.log(f"{check.__name__} errored: {e}")

    # helpers -----------------------------------------------------------------
    def _fresh(self, initialize=True):
        return self.connect(initialize=initialize)

    def _alive(self, client):
        try:
            client.call("ping", timeout=5)
            return True
        except RPCError:
            return True  # an error response still means it is alive
        except (TimeoutError, TransportError):
            return False

    # checks ------------------------------------------------------------------
    def check_handshake(self):
        t0 = time.monotonic()
        client = self._fresh(initialize=False)
        try:
            resp = client.request("initialize", {
                "protocolVersion": SUPPORTED_PROTOCOLS[0], "capabilities": {},
                "clientInfo": {"name": "mcpwn", "version": "0"}})
            elapsed = time.monotonic() - t0
            if resp.get("jsonrpc") != "2.0":
                self.finding("high", "Response missing jsonrpc: \"2.0\"", evidence=json.dumps(resp)[:300])
            if "error" in resp:
                self.finding("high", "initialize returned an error", evidence=json.dumps(resp["error"]))
                return
            r = resp.get("result") or {}
            if not isinstance(r.get("protocolVersion"), str):
                self.finding("medium", "initialize result missing protocolVersion")
            elif r["protocolVersion"] not in SUPPORTED_PROTOCOLS:
                self.finding("low", f"Server negotiated unknown protocol version {r['protocolVersion']!r}")
            if not isinstance(r.get("capabilities"), dict):
                self.finding("medium", "initialize result missing capabilities object")
            si = r.get("serverInfo")
            if not isinstance(si, dict) or not si.get("name") or not si.get("version"):
                self.finding("low", "serverInfo missing name/version", evidence=json.dumps(si))
            if elapsed > 5:
                self.finding("low", f"Slow initialize ({elapsed:.1f}s)", check_id="slow-init")
            client.notify("notifications/initialized")
            client.drain(0.5)
            noise = getattr(client.t, "noise", [])
            if noise and client.t.kind == "stdio":
                self.finding("high", "Non-JSON output written to stdout (corrupts the stdio protocol stream)",
                             detail="Logs must go to stderr. Clients may crash or mis-parse messages.",
                             evidence=" | ".join(noise[:3]), check_id="stdout-noise")
        finally:
            client.close()

    def check_version_negotiation(self):
        client = self._fresh(initialize=False)
        try:
            resp = client.request("initialize", {"protocolVersion": "1999-01-01", "capabilities": {},
                                                 "clientInfo": {"name": "mcpwn", "version": "0"}})
            if "result" in resp and (resp["result"] or {}).get("protocolVersion") == "1999-01-01":
                self.finding("low", "Server echoes unsupported protocol version instead of negotiating",
                             detail="Per spec the server must answer with a version it supports.",
                             check_id="version-echo")
        finally:
            client.close()

    def check_pre_init(self):
        client = self._fresh(initialize=False)
        try:
            resp = client.request("tools/list", {}, timeout=5)
            if "result" in resp:
                self.finding("low", "Server processes requests before initialization",
                             detail="Lifecycle not enforced: requests other than ping before 'initialize' "
                                    "should be rejected.", check_id="pre-init")
        except TimeoutError:
            pass
        finally:
            client.close()

    def check_ping(self):
        client = self._fresh()
        try:
            resp = client.request("ping", timeout=5)
            if "error" in resp:
                self.finding("low", "ping not supported", evidence=json.dumps(resp["error"]))
            elif resp.get("result") != {}:
                self.finding("low", "ping result is not an empty object", evidence=json.dumps(resp.get("result")))
        except TimeoutError:
            self.finding("medium", "No response to ping", check_id="ping-timeout")
        finally:
            client.close()

    def check_unknown_method(self):
        client = self._fresh()
        try:
            resp = client.request("mcpwn/does_not_exist", {}, timeout=5)
            if "result" in resp:
                self.finding("medium", "Unknown method returned a success result", evidence=json.dumps(resp)[:300])
            elif resp["error"].get("code") != -32601:
                self.finding("low", f"Unknown method returned code {resp['error'].get('code')} (expected -32601)",
                             check_id="unknown-method-code")
        except TimeoutError:
            self.finding("medium", "No response to an unknown method (client will hang)", check_id="unknown-method-hang")
        finally:
            client.close()

    def check_invalid_request(self):
        client = self._fresh()
        try:
            client.send({"jsonrpc": "2.0", "id": "mcpwn-nomethod", "params": {}})
            client.send({"jsonrpc": "1.0", "id": "mcpwn-badver", "method": "ping"})
            got = {m.get("id"): m for m in client.drain(1.5) if isinstance(m, dict)}
            r = got.get("mcpwn-nomethod")
            if r and "result" in r:
                self.finding("medium", "Request without 'method' returned success")
            elif r and r.get("error", {}).get("code") != -32600:
                self.finding("low", f"Invalid request returned code {r['error'].get('code')} (expected -32600)",
                             check_id="invalid-request-code")
            r = got.get("mcpwn-badver")
            if r and "result" in r:
                self.finding("low", "Server accepts messages with jsonrpc != \"2.0\"", check_id="jsonrpc-version")
            if not self._alive(client):
                self.finding("high", "Server crashed after an invalid JSON-RPC request", check_id="crash-invalid-req")
        finally:
            client.close()

    def check_malformed_json(self):
        client = self._fresh()
        try:
            transport_errors = []
            for raw in ['{"jsonrpc": "2.0", "id": 99, "method": ', "\x00\xff garbage", "[]", '{"a":' * 500]:
                try:
                    client.t.send_raw(raw)
                except TransportError as e:
                    if client.t.kind != "http":
                        raise
                    transport_errors.append(str(e))  # HTTP: one failed request is not a dead server
            msgs = client.drain(1.0)
            if transport_errors and self._alive(client):
                self.finding("low", "Malformed JSON drops the HTTP connection instead of returning -32700",
                             evidence=transport_errors[0][:200], check_id="parse-error-http")
            codes = {(m.get("error") or {}).get("code") for m in msgs if isinstance(m, dict)}
            if msgs and -32700 not in codes and client.t.kind == "http":
                self.finding("low", "Malformed JSON not answered with -32700 Parse error", check_id="parse-error-code")
            if not self._alive(client):
                self.finding("high", "Server crashed on malformed JSON input (DoS)",
                             detail="A single bad line kills the server and every agent session using it.",
                             check_id="crash-malformed")
        finally:
            client.close()

    def check_notifications(self):
        client = self._fresh()
        try:
            client.notify("notifications/mcpwn_probe", {"x": 1})
            client.send({"jsonrpc": "2.0", "method": "ping"})
            msgs = [m for m in client.drain(1.5) if isinstance(m, dict) and ("result" in m or "error" in m)]
            if msgs:
                self.finding("medium", "Server responds to notifications (messages without id)",
                             detail="JSON-RPC forbids replies to notifications; clients may mis-route them.",
                             evidence=json.dumps(msgs[0])[:300], check_id="notif-reply")
        finally:
            client.close()

    def check_id_types(self):
        client = self._fresh()
        try:
            for test_id in ("mcpwn-string-id", 2 ** 53 - 1):
                client.send({"jsonrpc": "2.0", "id": test_id, "method": "ping"})
                msgs = [m for m in client.drain(1.5) if isinstance(m, dict) and ("result" in m or "error" in m)]
                if not msgs:
                    self.finding("medium", f"No response for request id {test_id!r}", check_id=f"id-{type(test_id).__name__}")
                elif not any(m.get("id") == test_id and type(m.get("id")) is type(test_id) for m in msgs):
                    self.finding("medium", f"Response id does not echo request id {test_id!r}",
                                 evidence=json.dumps(msgs[0])[:200], check_id=f"id-echo-{type(test_id).__name__}")
        finally:
            client.close()

    def check_tools(self):
        client = self._fresh()
        try:
            try:
                tools = client.list_tools()
            except (RPCError, TimeoutError):
                return
            seen = set()
            for t in tools:
                name = t.get("name")
                if not isinstance(name, str) or not TOOL_NAME_RX.match(name):
                    self.finding("low", f"Invalid tool name {name!r}", tool=str(name), check_id="tool-name")
                if name in seen:
                    self.finding("medium", "Duplicate tool name", tool=name, check_id="dup-tool")
                seen.add(name)
                if not t.get("description"):
                    self.finding("low", "Tool has no description (agents will guess how to use it)", tool=name,
                                 check_id="no-desc")
                schema = t.get("inputSchema")
                if not isinstance(schema, dict):
                    self.finding("medium", "Tool missing inputSchema", tool=name, check_id="no-schema")
                    continue
                if schema.get("type") != "object":
                    self.finding("medium", "inputSchema type is not 'object'", tool=name,
                                 evidence=json.dumps(schema)[:200], check_id="schema-type")
                props = schema.get("properties", {})
                if not isinstance(props, dict):
                    self.finding("medium", "inputSchema.properties is not an object", tool=name, check_id="schema-props")
                    continue
                req = schema.get("required", [])
                missing = [r for r in req if r not in props] if isinstance(req, list) else ["<not a list>"]
                if missing:
                    self.finding("low", f"Required params not declared in properties: {missing}", tool=name,
                                 check_id="schema-required")
        finally:
            client.close()

    def check_invalid_params(self):
        client = self._fresh()
        try:
            resp = client.request("tools/call", {"name": "mcpwn_no_such_tool_x", "arguments": {}}, timeout=5)
            if "result" in resp and not (resp["result"] or {}).get("isError"):
                self.finding("medium", "Calling a nonexistent tool returns success", check_id="unknown-tool")
            resp = client.request("tools/call", {"name": 12345}, timeout=5)
            if "result" in resp and not (resp["result"] or {}).get("isError"):
                self.finding("medium", "tools/call with non-string name returns success", check_id="bad-name-type")
            if not self._alive(client):
                self.finding("high", "Server crashed on invalid tools/call params", check_id="crash-params")
        except TimeoutError:
            self.finding("medium", "No response to invalid tools/call (client will hang)", check_id="invalid-call-hang")
        finally:
            client.close()

    def check_capabilities(self):
        client = self._fresh()
        try:
            caps = client.capabilities
            for cap, method in (("tools", "tools/list"), ("resources", "resources/list"), ("prompts", "prompts/list")):
                try:
                    resp = client.request(method, {}, timeout=5)
                except TimeoutError:
                    resp = None
                works = bool(resp and "result" in resp)
                if cap in caps and not works:
                    self.finding("medium", f"Capability '{cap}' advertised but {method} fails", check_id=f"cap-{cap}")
                elif works and cap not in caps and (resp["result"].get(cap) or []):
                    self.finding("low", f"{method} works but '{cap}' capability not advertised", check_id=f"cap-undeclared-{cap}")
        finally:
            client.close()

    def check_bad_cursor(self):
        client = self._fresh()
        try:
            resp = client.request("tools/list", {"cursor": "!!mcpwn-invalid-cursor!!" * 10}, timeout=5)
            if "error" in resp and resp["error"].get("code") == -32603:
                self.finding("low", "Invalid pagination cursor causes internal error (-32603)", check_id="cursor")
            if not self._alive(client):
                self.finding("high", "Server crashed on an invalid pagination cursor", check_id="crash-cursor")
        except TimeoutError:
            pass
        finally:
            client.close()

    # HTTP-only ---------------------------------------------------------------
    def check_http_origin(self):
        t = HttpTransport(self.target, headers=self.headers())
        body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {
            "protocolVersion": SUPPORTED_PROTOCOLS[0], "capabilities": {}, "clientInfo": {"name": "mcpwn", "version": "0"}}})
        status, _, text = t.post_raw(body, extra_headers={"Origin": "http://evil.attacker.example"})
        if status == 200 and '"result"' in text:
            self.finding("medium", "Foreign Origin header accepted (DNS-rebinding risk)",
                         detail="Spec: servers MUST validate the Origin header. A malicious web page can "
                                "otherwise drive a locally-running MCP server through the victim's browser.",
                         check_id="origin")

    def check_http_session(self):
        client = self._fresh()
        try:
            if not getattr(client.t, "session_id", None):
                return
            status, _, text = client.t.post_raw(json.dumps({"jsonrpc": "2.0", "id": 7, "method": "tools/list"}),
                                                use_session=False)
            if status == 200 and '"result"' in text:
                self.finding("low", "Server issues Mcp-Session-Id but accepts requests without it",
                             check_id="session-not-enforced")
            status, _, text = client.t.post_raw(json.dumps({"jsonrpc": "2.0", "id": 8, "method": "tools/list"}),
                                                extra_headers={"Mcp-Session-Id": "mcpwn-forged-session"},
                                                use_session=False)
            if status == 200 and '"result"' in text:
                self.finding("medium", "Forged/unknown Mcp-Session-Id accepted", check_id="session-forged")
        finally:
            client.close()
