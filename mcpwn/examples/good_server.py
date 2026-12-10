#!/usr/bin/env python3
"""A small, well-behaved MCP server (stdio). Used to keep mcpwn's false-positive rate honest."""
import json
import sys

PROTOCOLS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"]
TOOLS = [
    {"name": "get_time", "description": "Return the current UTC time.",
     "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False},
     "annotations": {"readOnlyHint": True}},
    {"name": "word_count", "description": "Count the words in a text.",
     "inputSchema": {"type": "object", "properties": {"text": {"type": "string", "maxLength": 10000}},
                     "required": ["text"], "additionalProperties": False},
     "annotations": {"readOnlyHint": True}},
]
initialized = False


def err(mid, code, message):
    return {"jsonrpc": "2.0", "id": mid, "error": {"code": code, "message": message}}


def call_tool(params):
    name, args = params.get("name"), params.get("arguments")
    if not isinstance(args, dict):
        return None, (-32602, "arguments must be an object")
    if name == "get_time":
        import datetime
        return {"content": [{"type": "text", "text": datetime.datetime.utcnow().isoformat() + "Z"}]}, None
    if name == "word_count":
        text = args.get("text")
        if not isinstance(text, str) or set(args) - {"text"}:
            return {"content": [{"type": "text", "text": "Invalid arguments: 'text' (string) required"}],
                    "isError": True}, None
        return {"content": [{"type": "text", "text": f"{len(text.split())} words"}]}, None
    return None, (-32602, f"Unknown tool: {name!r}")


def handle(msg):
    global initialized
    if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or not isinstance(msg.get("method"), str):
        return err(msg.get("id") if isinstance(msg, dict) else None, -32600, "Invalid Request")
    mid, method, params = msg.get("id"), msg["method"], msg.get("params") or {}
    if "id" not in msg:
        return None  # notification: never reply
    if method == "initialize":
        v = params.get("protocolVersion")
        initialized = True
        return {"jsonrpc": "2.0", "id": mid, "result": {
            "protocolVersion": v if v in PROTOCOLS else PROTOCOLS[0],
            "capabilities": {"tools": {"listChanged": False}},
            "serverInfo": {"name": "good-server", "version": "1.0.0"}}}
    if method == "ping":
        return {"jsonrpc": "2.0", "id": mid, "result": {}}
    if not initialized:
        return err(mid, -32002, "Server not initialized")
    if method == "tools/list":
        if params.get("cursor"):
            return err(mid, -32602, "Invalid cursor")
        return {"jsonrpc": "2.0", "id": mid, "result": {"tools": TOOLS}}
    if method == "tools/call":
        result, e = call_tool(params)
        return err(mid, *e) if e else {"jsonrpc": "2.0", "id": mid, "result": result}
    return err(mid, -32601, f"Method not found: {method}")


def main():
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except ValueError:
            resp = err(None, -32700, "Parse error")
        else:
            resp = err(None, -32600, "Batching not supported") if isinstance(msg, list) else handle(msg)
        if resp is not None:
            sys.stdout.write(json.dumps(resp) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    main()
