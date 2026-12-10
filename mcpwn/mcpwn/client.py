"""Minimal, deliberately permissive MCP client used by the test modules."""
import json
import time

from . import __version__
from .transport import TransportClosed, TransportError, open_transport

LATEST_PROTOCOL = "2025-11-25"
SUPPORTED_PROTOCOLS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"]


class RPCError(Exception):
    def __init__(self, error):
        self.error = error if isinstance(error, dict) else {"message": str(error)}
        self.code = self.error.get("code")
        self.message = str(self.error.get("message", ""))
        self.data = self.error.get("data")
        super().__init__(f"[{self.code}] {self.message}")

    def full_text(self):
        data = self.data if isinstance(self.data, str) else json.dumps(self.data) if self.data else ""
        return f"{self.message}\n{data}".strip()


class MCPClient:
    def __init__(self, transport, timeout=10):
        self.t = transport
        self.timeout = timeout
        self._id = 0
        self.notifications = []
        self.server_requests = []
        self.stray = []
        self.init_result = None
        self.traffic = []  # (direction, message) capped

    # ------------------------------------------------------------------ plumbing
    def _record(self, direction, msg):
        if len(self.traffic) < 2000:
            self.traffic.append((direction, msg))

    def next_id(self):
        self._id += 1
        return self._id

    def send(self, msg):
        self._record("out", msg)
        self.t.send(msg)

    def request(self, method, params=None, timeout=None, msg_id=None):
        """Send a request and return the full JSON-RPC response message."""
        msg_id = self.next_id() if msg_id is None else msg_id
        msg = {"jsonrpc": "2.0", "id": msg_id, "method": method}
        if params is not None:
            msg["params"] = params
        self.send(msg)
        return self.wait_for(msg_id, timeout)

    def wait_for(self, msg_id, timeout=None):
        deadline = time.monotonic() + (timeout or self.timeout)
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise TimeoutError(f"no response to id={msg_id!r} within {timeout or self.timeout}s")
            msg = self.t.recv(remaining)
            if msg is None:
                continue
            self._record("in", msg)
            if not isinstance(msg, dict):
                self.stray.append(msg)
                continue
            if "method" in msg and "result" not in msg and "error" not in msg:
                if "id" in msg:
                    self.server_requests.append(msg)
                    self._auto_reply(msg)
                else:
                    self.notifications.append(msg)
                continue
            if "id" in msg and msg.get("id") == msg_id and type(msg.get("id")) is type(msg_id):
                return msg
            self.stray.append(msg)

    def drain(self, seconds=0.5):
        """Collect anything the server sends in the next `seconds`."""
        got = []
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            try:
                msg = self.t.recv(max(0.05, deadline - time.monotonic()))
            except TransportClosed:
                break
            if msg is not None:
                self._record("in", msg)
                got.append(msg)
        return got

    def _auto_reply(self, msg):
        method = msg.get("method")
        if method == "ping":
            reply = {"jsonrpc": "2.0", "id": msg["id"], "result": {}}
        elif method == "roots/list":
            reply = {"jsonrpc": "2.0", "id": msg["id"], "result": {"roots": []}}
        elif method == "elicitation/create":
            reply = {"jsonrpc": "2.0", "id": msg["id"], "result": {"action": "decline"}}
        else:
            reply = {"jsonrpc": "2.0", "id": msg["id"],
                     "error": {"code": -32601, "message": f"mcpwn client does not support {method}"}}
        try:
            self.send(reply)
        except TransportError:
            pass

    def call(self, method, params=None, timeout=None):
        resp = self.request(method, params, timeout)
        if "error" in resp:
            raise RPCError(resp["error"])
        return resp.get("result")

    def notify(self, method, params=None):
        msg = {"jsonrpc": "2.0", "method": method}
        if params is not None:
            msg["params"] = params
        self.send(msg)

    # ------------------------------------------------------------------ MCP API
    def initialize(self, protocol_version=LATEST_PROTOCOL, timeout=None):
        result = self.call("initialize", {
            "protocolVersion": protocol_version,
            "capabilities": {"roots": {"listChanged": False}, "sampling": {}, "elicitation": {}},
            "clientInfo": {"name": "mcpwn", "version": __version__},
        }, timeout=timeout)
        self.init_result = result or {}
        if hasattr(self.t, "protocol_version") and isinstance(self.init_result.get("protocolVersion"), str):
            self.t.protocol_version = self.init_result["protocolVersion"]
        self.notify("notifications/initialized")
        return self.init_result

    @property
    def capabilities(self):
        return (self.init_result or {}).get("capabilities") or {}

    @property
    def server_info(self):
        return (self.init_result or {}).get("serverInfo") or {}

    def list_all(self, method, key, max_pages=50):
        items, cursor = [], None
        for _ in range(max_pages):
            params = {"cursor": cursor} if cursor else {}
            result = self.call(method, params) or {}
            items.extend(result.get(key) or [])
            cursor = result.get("nextCursor")
            if not cursor:
                break
        return items

    def list_tools(self):
        return self.list_all("tools/list", "tools")

    def list_resources(self):
        return self.list_all("resources/list", "resources")

    def list_prompts(self):
        return self.list_all("prompts/list", "prompts")

    def read_resource(self, uri):
        return self.call("resources/read", {"uri": uri})

    def get_prompt(self, name, arguments=None):
        return self.call("prompts/get", {"name": name, "arguments": arguments or {}})

    def call_tool(self, name, arguments=None, timeout=None):
        return self.call("tools/call", {"name": name, "arguments": arguments if arguments is not None else {}},
                         timeout=timeout)

    def alive(self):
        return self.t.alive()

    @property
    def stderr(self):
        return self.t.stderr_lines

    def close(self):
        self.t.close()


def connect(target, timeout=10, headers=None, env=None, initialize=True):
    transport = open_transport(target, headers=headers, env=env, timeout=max(timeout, 5))
    client = MCPClient(transport, timeout=timeout)
    if initialize:
        try:
            client.initialize()
        except Exception:
            client.close()
            raise
    return client


def result_text(result):
    """Flatten a tools/call result (or any JSON) into searchable text."""
    if result is None:
        return ""
    if isinstance(result, dict) and isinstance(result.get("content"), list):
        parts = []
        for item in result["content"]:
            if not isinstance(item, dict):
                parts.append(str(item))
            elif item.get("type") == "text":
                parts.append(str(item.get("text", "")))
            elif item.get("type") == "resource":
                res = item.get("resource") or {}
                parts.append(str(res.get("text", "")))
            else:
                parts.append(json.dumps(item)[:4000])
        if result.get("structuredContent") is not None:
            parts.append(json.dumps(result["structuredContent"]))
        return "\n".join(parts)
    if isinstance(result, str):
        return result
    return json.dumps(result)
