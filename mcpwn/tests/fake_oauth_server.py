"""Tiny OAuth-protected Streamable-HTTP MCP server (RFC 9728 + 8414 + 7591 + PKCE) for tests."""
import base64
import hashlib
import json
import threading
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

TOKEN = "good-token-123"


def start():
    state = {"codes": {}}

    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        @property
        def origin(self):
            return f"http://127.0.0.1:{self.server.server_port}"

        def _json(self, code, obj, headers=None):
            data = json.dumps(obj).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            for k, v in (headers or {}).items():
                self.send_header(k, v)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            u = urllib.parse.urlparse(self.path)
            if u.path == "/.well-known/oauth-protected-resource/mcp":
                return self._json(200, {"resource": self.origin + "/mcp", "authorization_servers": [self.origin],
                                        "scopes_supported": ["mcp"]})
            if u.path == "/.well-known/oauth-authorization-server":
                return self._json(200, {"issuer": self.origin, "authorization_endpoint": self.origin + "/authorize",
                                        "token_endpoint": self.origin + "/token",
                                        "registration_endpoint": self.origin + "/register",
                                        "code_challenge_methods_supported": ["S256"]})
            if u.path == "/authorize":
                q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
                assert q["code_challenge_method"] == "S256" and q["client_id"] == "client-1"
                state["codes"]["code-xyz"] = q["code_challenge"]
                self.send_response(302)
                self.send_header("Location", q["redirect_uri"] + "?" + urllib.parse.urlencode(
                    {"code": "code-xyz", "state": q["state"]}))
                self.end_headers()
                return
            self._json(404, {})

        def do_POST(self):
            body = self.rfile.read(int(self.headers.get("Content-Length") or 0)).decode()
            if self.path == "/register":
                return self._json(201, {"client_id": "client-1", **json.loads(body)})
            if self.path == "/token":
                f = {k: v[0] for k, v in urllib.parse.parse_qs(body).items()}
                ch = base64.urlsafe_b64encode(hashlib.sha256(f.get("code_verifier", "").encode()).digest()).rstrip(b"=").decode()
                if state["codes"].get(f.get("code")) != ch:
                    return self._json(400, {"error": "invalid_grant"})
                return self._json(200, {"access_token": TOKEN, "token_type": "Bearer", "expires_in": 3600,
                                        "refresh_token": "refresh-1"})
            if self.path == "/mcp":
                if self.headers.get("Authorization") != f"Bearer {TOKEN}":
                    return self._json(401, {"error": "unauthorized"}, {
                        "WWW-Authenticate": f'Bearer resource_metadata="{self.origin}/.well-known/oauth-protected-resource/mcp"'})
                try:
                    msg = json.loads(body)
                    assert isinstance(msg, dict)
                except (ValueError, AssertionError):
                    return self._json(400, {"jsonrpc": "2.0", "id": None,
                                            "error": {"code": -32700, "message": "Parse error"}})
                if "id" not in msg:
                    self.send_response(202)
                    self.end_headers()
                    return
                m = msg.get("method")
                if m == "initialize":
                    res = {"protocolVersion": "2025-06-18", "capabilities": {"tools": {}},
                           "serverInfo": {"name": "oauth-test", "version": "1"}}
                elif m == "ping":
                    res = {}
                elif m == "tools/list":
                    res = {"tools": [{"name": "get_status", "description": "Service status.",
                                      "inputSchema": {"type": "object", "properties": {}},
                                      "annotations": {"readOnlyHint": True}}]}
                elif m == "tools/call":
                    res = {"content": [{"type": "text", "text": "all systems normal"}]}
                else:
                    return self._json(200, {"jsonrpc": "2.0", "id": msg["id"],
                                            "error": {"code": -32601, "message": "not found"}})
                return self._json(200, {"jsonrpc": "2.0", "id": msg["id"], "result": res})
            self._json(404, {})

    srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv
