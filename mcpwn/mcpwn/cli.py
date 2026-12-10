"""Command-line entrypoint."""
import argparse
import sys

from . import __version__, report, ui
from .findings import SEV_RANK, FindingStore


def _apply_sets(mod, sets):
    for item in sets or []:
        if "=" not in item:
            raise SystemExit(f"--set expects KEY=VALUE, got {item!r}")
        k, v = item.split("=", 1)
        if k.upper() in mod.spec:
            mod.set(k, v)


def _emit(store, args, target):
    items = store.sorted(args.min_severity)
    if args.output:
        report.write(items, args.output, fmt=args.format, target=target)
        ui.good(f"Report written to {args.output}")
    elif args.format in ("json", "md", "sarif"):
        print(report.render(items, args.format, target))
    if args.format == "text" or args.output:
        print()
        ui.info(ui.c("Findings", "bold"))
        report.print_findings(items, verbose=args.verbose)
        print("   " + report.summary_line(store))
    if args.fail_on and args.fail_on != "none":
        worst = store.worst()
        if worst is not None and worst <= SEV_RANK[args.fail_on]:
            ui.bad(f"Failing: found issues at or above '{args.fail_on}'")
            return 2
    return 0


def _preflight(target, sets):
    """Make sure the target answers before running a pile of modules against it."""
    from .modules.recon import EnumerateModule
    probe = EnumerateModule()
    probe.set("TARGET", target)
    _apply_sets(probe, sets)
    try:
        client = probe.connect()
    except Exception as e:
        ui.bad(f"Target unreachable or handshake failed: {e or type(e).__name__}")
        return False
    client.close()
    return True


def _add_output_args(p):
    p.add_argument("--set", "-s", action="append", metavar="KEY=VALUE", help="module option (repeatable)")
    p.add_argument("--format", "-f", default="text", choices=["text", "json", "md", "sarif"])
    p.add_argument("--output", "-o", help="write report to file (format from --format or extension)")
    p.add_argument("--min-severity", default="info", choices=list(SEV_RANK))
    p.add_argument("--fail-on", default="none", choices=["none"] + list(SEV_RANK),
                   help="exit 2 if any finding is at/above this severity (CI gate)")
    p.add_argument("--quiet", "-q", action="store_true", help="less live output")
    p.add_argument("--verbose", "-v", action="store_true", help="show finding details")


def main(argv=None):
    from .modules import REGISTRY, SCAN_ORDER, get

    argv = sys.argv[1:] if argv is None else list(argv)
    if argv[:1] == ["rogue"]:
        from .rogue import main as rogue_main
        return rogue_main(argv[1:])

    ap = argparse.ArgumentParser(prog="mcpwn", description="Security test harness for MCP servers and AI agents")
    ap.add_argument("--version", action="version", version=f"mcpwn {__version__}")
    ap.add_argument("-x", "--execute", help="console commands to run first, ';'-separated (like msfconsole -x)")
    ap.add_argument("-r", "--resource", help="console resource script to run")
    ap.add_argument("--no-banner", action="store_true")
    g = ap.add_argument_group("one-command validation (mcpwn --mcp <endpoint>)")
    g.add_argument("--mcp", metavar="ENDPOINT", help="MCP endpoint URL (or stdio command) to validate end to end")
    g.add_argument("-H", "--header", action="append", default=[], metavar="'Name: value'",
                   help="HTTP header for the endpoint, curl-style (repeatable)")
    g.add_argument("--token", help="bearer token for the endpoint (or set MCPWN_TOKEN)")
    g.add_argument("--agent", choices=["ask", "yes", "no"], default="ask",
                   help="run the Claude agent-hijack scenario (default: ask)")
    g.add_argument("--quick", action="store_true", help="skip the slow fuzzing scenario")
    g.add_argument("--unsafe", dest="guided_unsafe", action="store_true",
                   help="also call tools that look destructive (test instances only)")
    g.add_argument("-y", "--yes", action="store_true", help="confirm you are authorised (non-interactive/CI)")
    g.add_argument("--report-dir", default=".", help="where to write the report (default: current directory)")
    g.add_argument("--fail-on", dest="guided_fail_on", default="high", choices=["none"] + list(SEV_RANK))
    g.add_argument("--verbose", "-v", dest="guided_verbose", action="store_true", help="show live findings")
    g.add_argument("--logout", metavar="ENDPOINT", help="forget saved credentials for an endpoint")
    sub = ap.add_subparsers(dest="command")

    sub.add_parser("console", help="interactive msfconsole-style shell (default)")
    sub.add_parser("menu", help="SET-style numbered menu")
    sub.add_parser("list", help="list modules")

    p = sub.add_parser("scan", help="run all server-side modules against a target (CI friendly)")
    p.add_argument("target", help="stdio command (quote it) or http(s) URL")
    p.add_argument("--modules", "-m", help=f"comma list (default: {','.join(SCAN_ORDER)})")
    p.add_argument("--unsafe", action="store_true", help="disable SAFE_MODE (also call destructive-looking tools)")
    _add_output_args(p)

    p = sub.add_parser("run", help="run a single module")
    p.add_argument("module")
    p.add_argument("target", nargs="?", default="")
    _add_output_args(p)

    p = sub.add_parser("rogue", help="run the rogue MCP server standalone (agent injection testing)")
    p.add_argument("rest", nargs=argparse.REMAINDER)

    # `mcpwn https://host/mcp` is shorthand for `mcpwn --mcp https://host/mcp`
    if argv and argv[0].startswith(("http://", "https://")):
        argv = ["--mcp"] + argv
    args = ap.parse_args(argv)

    if args.logout:
        from . import auth
        auth.forget(args.logout)
        ui.good(f"Forgot saved credentials for {args.logout}")
        return 0

    if args.mcp:
        import os
        from . import guided
        headers = {}
        for h in args.header:
            if ":" not in h:
                ap.error(f"bad header {h!r}, expected 'Name: value'")
            k, v = h.split(":", 1)
            headers[k.strip()] = v.strip()
        token = args.token or os.environ.get("MCPWN_TOKEN")
        if token:
            headers["Authorization"] = token if token.lower().startswith(("bearer ", "basic ")) else f"Bearer {token}"
        try:
            return guided.run(args.mcp, headers=headers, agent=args.agent, yes=args.yes, unsafe=args.guided_unsafe,
                              quick=args.quick, out_dir=args.report_dir, fail_on=args.guided_fail_on,
                              verbose=args.guided_verbose)
        except KeyboardInterrupt:
            print()
            return 130

    if args.command == "rogue":
        from .rogue import main as rogue_main
        return rogue_main(args.rest)

    if args.command == "list":
        ui.table(["NAME", "DESCRIPTION"], [[n, m.description] for n, m in REGISTRY.items()])
        return 0

    if args.command in ("scan", "run"):
        store = FindingStore()
        names = ([n.strip() for n in args.modules.split(",")] if getattr(args, "modules", None) else SCAN_ORDER) \
            if args.command == "scan" else [args.module]
        target = args.target
        ui.info(f"mcpwn {__version__} -> {ui.c(target or 'agent', 'cyan')}")
        if target and not _preflight(target, args.set):
            return 1
        for name in names:
            cls = get(name)
            if not cls:
                ui.bad(f"unknown module {name}")
                return 1
            mod = cls()
            mod.verbose = not args.quiet
            if mod.requires_target:
                if not target:
                    ui.bad(f"{name} needs a target")
                    return 1
                mod.set("TARGET", target)
            if getattr(args, "unsafe", False) and "SAFE_MODE" in mod.spec:
                mod.set("SAFE_MODE", "false")
            _apply_sets(mod, args.set)
            missing = mod.missing_required()
            if missing:
                ui.bad(f"{name}: missing options {missing} (use --set)")
                return 1
            print()
            ui.info(ui.c(f"==> {name}", "bold"))
            try:
                store.extend(mod.execute())
            except KeyboardInterrupt:
                ui.warn("interrupted")
                store.extend(mod.findings)
                break
            except Exception as e:
                ui.bad(f"{name} failed: {e}")
                store.extend(mod.findings)
        return _emit(store, args, target)

    # interactive
    from .console import Console
    con = Console()
    if not args.no_banner:
        ui.banner(len(REGISTRY))
    if args.execute:
        for line in args.execute.split(";"):
            if line.strip() and con.onecmd(line.strip()):
                return 0
    if args.resource:
        if con.onecmd(f"resource {args.resource}"):
            return 0
    if args.command == "menu":
        con.onecmd("menu")
    try:
        con.cmdloop()
    except KeyboardInterrupt:
        print()
    return 0


if __name__ == "__main__":
    sys.exit(main())
