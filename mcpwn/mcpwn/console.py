"""msfconsole-style interactive shell."""
import cmd
import os
import shlex
import traceback

from . import report, ui
from .findings import FindingStore, SEVERITIES
from .modules import ALL, REGISTRY, get
from .modules.agent import payload_table

try:
    import readline  # noqa: F401  (history + tab completion)
except ImportError:  # pragma: no cover
    readline = None


class Console(cmd.Cmd):
    intro = None

    def __init__(self, store=None):
        super().__init__()
        self.module = None
        self.globals = {}
        self.store = store or FindingStore()
        self.last_list = []
        self.update_prompt()

    # ------------------------------------------------------------ plumbing
    def update_prompt(self):
        if self.module:
            self.prompt = f"{ui.c('mcpwn', 'bold')} {self.module.name.split('/')[0]}(" \
                          f"{ui.c(self.module.name.split('/', 1)[1], 'red')}) > "
        else:
            self.prompt = f"{ui.c('mcpwn', 'bold')} > "

    def emptyline(self):
        pass

    def default(self, line):
        ui.bad(f"Unknown command: {line.split()[0]}. Type 'help'.")

    def onecmd(self, line):
        try:
            return super().onecmd(line)
        except KeyboardInterrupt:
            print()
            ui.warn("Interrupted")
        except Exception as e:
            ui.bad(f"Error: {e}")
            if os.environ.get("MCPWN_DEBUG"):
                traceback.print_exc()
        return False

    def postcmd(self, stop, line):
        self.update_prompt()
        return stop

    # ------------------------------------------------------------ commands
    def do_banner(self, _):
        """banner - show the banner"""
        ui.banner(len(REGISTRY))

    def do_use(self, arg):
        """use <module|#> - select a module (number refers to last 'show modules'/'search')"""
        arg = arg.strip()
        if not arg:
            return ui.bad("Usage: use <module>")
        cls = None
        if arg.isdigit() and 0 <= int(arg) < len(self.last_list):
            cls = self.last_list[int(arg)]
        else:
            cls = get(arg)
        if not cls:
            return ui.bad(f"No module named {arg}")
        self.module = cls()
        for k, v in self.globals.items():
            if k in self.module.spec:
                self.module.set(k, v)

    def complete_use(self, text, *_):
        return [n for n in REGISTRY if n.startswith(text)]

    def do_back(self, _):
        """back - leave the current module"""
        self.module = None

    def do_show(self, arg):
        """show modules|options|findings [severity]|payloads|globals|info"""
        what, *rest = (arg.split() or ["modules"])
        if what == "modules":
            self._list_modules(ALL)
        elif what == "options":
            self._show_options()
        elif what == "findings":
            self._show_findings(rest[0] if rest else "info")
        elif what == "payloads":
            ui.table(["ID", "TECHNIQUE"], payload_table())
        elif what == "globals":
            ui.table(["NAME", "VALUE"], sorted(self.globals.items()) or [["-", "-"]])
        elif what == "info":
            self.do_info("")
        else:
            ui.bad("show modules|options|findings|payloads|globals|info")

    def complete_show(self, text, *_):
        return [w for w in ("modules", "options", "findings", "payloads", "globals", "info") if w.startswith(text)]

    def _list_modules(self, mods):
        self.last_list = list(mods)
        print()
        ui.table(["#", "NAME", "DESCRIPTION"], [[i, m.name, m.description] for i, m in enumerate(mods)])

    def _show_options(self):
        if not self.module:
            return ui.bad("No module selected. 'use <module>' first.")
        print(f"\nModule options ({self.module.name}):\n")
        ui.table(["NAME", "CURRENT SETTING", "REQUIRED", "DESCRIPTION"],
                 [[o.name, self.module.options.get(o.name, ""), "yes" if o.required else "no", o.description]
                  for o in self.module.spec.values()])

    def _show_findings(self, min_sev):
        items = self.store.sorted(min_sev)
        print()
        report.print_findings(items, verbose=False)
        print("   " + report.summary_line(self.store) + "\n")

    def do_info(self, arg):
        """info [module] - show module details"""
        cls = get(arg) if arg.strip() else (type(self.module) if self.module else None)
        if not cls:
            return ui.bad("No module selected")
        m = cls()
        print(f"\n       Name: {ui.c(m.name, 'bold')}\n")
        print(f"  {m.description}\n")
        if m.long_description:
            import textwrap
            print(textwrap.indent(textwrap.fill(m.long_description, 96), "  ") + "\n")
        ui.table(["NAME", "DEFAULT", "REQUIRED", "DESCRIPTION"],
                 [[o.name, o.default, "yes" if o.required else "no", o.description] for o in m.spec.values()])

    def complete_info(self, text, *_):
        return self.complete_use(text)

    def do_search(self, arg):
        """search <keyword> - search module names and descriptions"""
        kw = arg.lower().strip()
        self._list_modules([m for m in ALL if kw in m.name or kw in m.description.lower()
                            or kw in m.long_description.lower()])

    def _parse_set(self, arg):
        parts = arg.split(None, 1)
        if len(parts) < 2:
            raise ValueError("Usage: set NAME VALUE")
        val = parts[1].strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in "\"'":
            val = val[1:-1]
        return parts[0].upper(), val

    def do_set(self, arg):
        """set NAME VALUE - set a module option"""
        if not self.module:
            return ui.bad("No module selected. Use 'setg' for global options.")
        name, val = self._parse_set(arg)
        try:
            self.module.set(name, val)
        except KeyError:
            return ui.bad(f"Unknown option {name}")
        print(f"{name} => {self.module.options[name]}")

    def complete_set(self, text, *_):
        if not self.module:
            return []
        return [n + " " for n in self.module.spec if n.startswith(text.upper())]

    def do_setg(self, arg):
        """setg NAME VALUE - set a global option (applies to every module)"""
        name, val = self._parse_set(arg)
        self.globals[name] = val
        if self.module and name in self.module.spec:
            self.module.set(name, val)
        print(f"{name} => {val}")

    complete_setg = complete_set

    def do_unset(self, arg):
        """unset NAME - reset an option to its default"""
        name = arg.strip().upper()
        self.globals.pop(name, None)
        if self.module and name in self.module.spec:
            self.module.options[name] = self.module.spec[name].default

    def do_run(self, _):
        """run - execute the selected module (alias: exploit)"""
        if not self.module:
            return ui.bad("No module selected")
        missing = self.module.missing_required()
        if missing:
            return ui.bad(f"Missing required option(s): {', '.join(missing)}")
        target = self.module.target if self.module.requires_target else "agent"
        ui.info(f"Running {ui.c(self.module.name, 'bold')} against {ui.c(target, 'cyan')}")
        try:
            findings = self.module.execute()
        except KeyboardInterrupt:
            ui.warn("Interrupted - keeping partial results")
            findings = self.module.findings
        new = self.store.extend(findings)
        print()
        ui.good(f"Module complete: {len(findings)} finding(s), {new} new. 'show findings' to review.")
        counts = {}
        for f in findings:
            counts[f.severity] = counts.get(f.severity, 0) + 1
        if counts:
            print("   " + "  ".join(f"{ui.sev(s)}={counts[s]}" for s in SEVERITIES if s in counts))

    do_exploit = do_run

    def do_check(self, _):
        """check - quick connectivity test against TARGET"""
        if not self.module or not self.module.requires_target:
            return ui.bad("Select a module with a TARGET first")
        c = self.module.connect()
        try:
            ui.good(f"Target alive: {c.server_info.get('name')} {c.server_info.get('version')}")
        finally:
            c.close()

    def do_report(self, arg):
        """report <file.{json,md,sarif}> [min_severity] - export findings"""
        parts = shlex.split(arg)
        if not parts:
            return ui.bad("Usage: report <file.json|file.md|file.sarif> [min_severity]")
        items = self.store.sorted(parts[1] if len(parts) > 1 else "info")
        target = self.globals.get("TARGET") or (self.module.target if self.module and self.module.requires_target else "")
        report.write(items, parts[0], target=target)
        ui.good(f"Wrote {len(items)} findings to {parts[0]}")

    def do_clear(self, arg):
        """clear findings - drop all collected findings"""
        self.store.clear()
        ui.good("Findings cleared")

    def do_menu(self, _):
        """menu - SET-style numbered menu"""
        from .menu import Menu
        Menu(self).loop()

    def do_resource(self, arg):
        """resource <file> - run commands from a file (one per line)"""
        with open(arg.strip()) as fh:
            for line in fh:
                line = line.strip()
                if line and not line.startswith("#"):
                    print(f"{self.prompt}{line}")
                    if self.onecmd(line):
                        return True

    def do_exit(self, _):
        """exit - quit mcpwn"""
        return True

    do_quit = do_exit

    def do_EOF(self, _):
        print()
        return True

    def do_help(self, arg):
        if arg:
            return super().do_help(arg)
        rows = [
            ("use <module>", "Select a module by name or number"), ("show modules|options|findings|payloads", "List things"),
            ("info [module]", "Module details"), ("search <kw>", "Search modules"),
            ("set / setg / unset", "Set module or global options"), ("run | exploit", "Run the module"),
            ("check", "Test connectivity to TARGET"), ("back", "Leave the module"),
            ("report <file>", "Export findings (.json, .md, .sarif)"), ("menu", "SET-style numbered menu"),
            ("resource <file>", "Run a command script"), ("clear findings", "Drop collected findings"),
            ("banner", "Show banner"), ("exit", "Quit"),
        ]
        print()
        ui.table(["COMMAND", "DESCRIPTION"], rows)
