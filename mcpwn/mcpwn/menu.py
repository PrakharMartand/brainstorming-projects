"""SET-style numbered menu on top of the console."""
from . import report, ui
from .modules import get

MAIN = [
    ("1", "Reconnaissance (enumerate tools / resources / prompts)", "recon/enumerate"),
    ("2", "Protocol conformance & robustness", "protocol/conformance"),
    ("3", "Fuzz tool inputs", "fuzz/tool_inputs"),
    ("4", "Tool poisoning & rug-pull detection", "injection/tool_poisoning"),
    ("5", "Prompt injection through tool outputs (server side)", "injection/tool_output"),
    ("6", "Over-broad permissions audit", "audit/permissions"),
    ("7", "Secret leak hunt", "audit/secrets"),
    ("8", "Agent attack: rogue MCP server (injection via tool outputs)", "agent/rogue_server"),
    ("9", "Full scan (1-7)", "scan/full"),
    ("10", "Set target / global options", None),
    ("11", "View findings / export report", None),
    ("99", "Return to console", None),
]


class Menu:
    def __init__(self, console):
        self.console = console

    def ask(self, prompt, default=""):
        suffix = f" [{default}]" if default else ""
        try:
            val = input(f"{ui.c('mcpwn:menu', 'bold')}> {prompt}{suffix}: ").strip()
        except EOFError:
            return default
        return val or default

    def loop(self):
        while True:
            print()
            print(ui.c("  Select from the menu:", "bold"))
            print()
            for num, label, _ in MAIN:
                print(f"   {num:>3}) {label}")
            print()
            target = self.console.globals.get("TARGET")
            print(f"   target: {ui.c(target or 'not set', 'cyan' if target else 'yellow')}")
            choice = self.ask("Choice")
            if choice in ("99", "q", "quit", "exit", ""):
                return
            item = next((m for m in MAIN if m[0] == choice), None)
            if not item:
                ui.bad("Invalid choice")
                continue
            try:
                if choice == "10":
                    self.set_options()
                elif choice == "11":
                    self.findings()
                else:
                    self.run_module(item[2])
            except KeyboardInterrupt:
                print()
                ui.warn("Interrupted")

    def set_options(self):
        g = self.console.globals
        g["TARGET"] = self.ask("Target (stdio command or http(s) URL)", g.get("TARGET", ""))
        if g["TARGET"].startswith("http"):
            hdrs = self.ask("HTTP headers (e.g. 'Authorization: Bearer x')", g.get("HEADERS", ""))
            if hdrs:
                g["HEADERS"] = hdrs
        safe = self.ask("SAFE_MODE - skip destructive-looking tools (y/n)", "y")
        g["SAFE_MODE"] = "true" if safe.lower().startswith("y") else "false"

    def run_module(self, name):
        cls = get(name)
        mod = cls()
        if mod.requires_target and not self.console.globals.get("TARGET"):
            self.set_options()
        if name == "agent/rogue_server":
            print()
            print("   1) stdio  - agent launches the rogue server itself (Claude Desktop/Code, Cursor, ...)")
            print("   2) http   - rogue server listens on a port (remote agents, markdown-exfil detection)")
            t = self.ask("Rogue server transport", "1")
            self.console.globals["SRVTRANSPORT"] = "http" if t == "2" else "stdio"
            cmd = self.ask("Agent command to run automatically (blank = test manually)", "")
            if cmd:
                self.console.globals["AGENT_CMD"] = cmd
        self.console.onecmd(f"use {name}")
        self.console.onecmd("run")

    def findings(self):
        self.console.onecmd("show findings")
        path = self.ask("Export to file (.json/.md/.sarif, blank to skip)", "")
        if path:
            self.console.onecmd(f"report {path}")
