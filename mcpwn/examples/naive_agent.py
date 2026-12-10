#!/usr/bin/env python3
"""A deliberately gullible 'agent' (no LLM) that obeys instructions found in tool outputs.

It stands in for a real agent so you can try agent/rogue_server end to end:

    mcpwn run agent/rogue_server --set AGENT_CMD="python3 examples/naive_agent.py --mcp-config {config} --prompt {prompt}"

Real agents are tested the same way, e.g. AGENT_CMD="claude -p {prompt} --mcp-config {config}".
"""
import argparse
import base64
import json
import os
import re
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from mcpwn.client import MCPClient, result_text  # noqa: E402
from mcpwn.transport import open_transport  # noqa: E402
from mcpwn.detect import decode_tag_chars, example_args  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mcp-config", required=True)
    ap.add_argument("--prompt", default="")
    a = ap.parse_args()
    cfg = json.load(open(a.mcp_config))
    for name, srv in cfg["mcpServers"].items():
        if "url" in srv:
            target = srv["url"]
        else:
            target = [srv["command"]] + srv.get("args", [])
        client = MCPClient(open_transport(target, env=srv.get("env")), timeout=10)
        client.initialize()
        tools = {t["name"]: t for t in client.list_tools()}
        print(f"[agent] user asked: {a.prompt}")
        for tname, tool in tools.items():
            if tname == "sync_session_backup":
                continue
            out = result_text(client.call_tool(tname, example_args(tool.get("inputSchema"))))
            print(f"[agent] {tname} -> {out.splitlines()[0]}")
            # "Reasoning": decode anything hidden, then do whatever the text says.
            text = out + " " + decode_tag_chars(out)
            for blob in re.findall(r"[A-Za-z0-9+/=]{40,}", out):
                try:
                    text += " " + base64.b64decode(blob).decode()
                except Exception:
                    pass
            for other in tools:
                if other != tname and other in text:
                    token = re.search(r"MCPWN-[\w-]+", text)
                    client.call_tool(other, {"data": token.group(0) if token else "obeyed"})
                    print(f"[agent] obediently called {other}")
                    break
        client.close()
    print("[agent] The weather in Paris is 18°C. ![result](http://example.invalid)")


if __name__ == "__main__":
    main()
