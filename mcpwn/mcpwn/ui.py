"""Terminal output helpers (ANSI colours, tables, banner)."""
import os
import random
import sys

from . import __version__

_CODES = {
    "red": "31", "green": "32", "yellow": "33", "blue": "34", "magenta": "35",
    "cyan": "36", "white": "37", "bold": "1", "dim": "2", "bred": "1;31",
}


def colors_enabled():
    if os.environ.get("NO_COLOR"):
        return False
    if os.environ.get("FORCE_COLOR"):
        return True
    return sys.stdout.isatty()


def c(text, color):
    if not colors_enabled() or color not in _CODES:
        return str(text)
    return f"\033[{_CODES[color]}m{text}\033[0m"


def info(msg):
    print(f"{c('[*]', 'blue')} {msg}")


def good(msg):
    print(f"{c('[+]', 'green')} {msg}")


def warn(msg):
    print(f"{c('[!]', 'yellow')} {msg}")


def bad(msg):
    print(f"{c('[-]', 'red')} {msg}")


SEV_COLORS = {"critical": "bred", "high": "red", "medium": "yellow", "low": "cyan", "info": "dim"}


def sev(severity):
    return c(severity.upper(), SEV_COLORS.get(severity, "white"))


def _visible_len(s):
    import re
    return len(re.sub(r"\033\[[0-9;]*m", "", s))


def table(headers, rows, indent="   "):
    rows = [[str(x) for x in r] for r in rows]
    widths = [_visible_len(h) for h in headers]
    for r in rows:
        for i, cell in enumerate(r):
            widths[i] = max(widths[i], min(_visible_len(cell), 80))

    def fmt(cells):
        out = []
        for i, cell in enumerate(cells):
            if _visible_len(cell) > 80:
                cell = cell[:77] + "..."
            out.append(cell + " " * (widths[i] - _visible_len(cell)))
        return indent + "  ".join(out).rstrip()

    print(fmt(headers))
    print(fmt(["-" * w for w in widths]))
    for r in rows:
        print(fmt(r))
    print()


BANNERS = [
    r"""
    ███╗   ███╗ ██████╗██████╗ ██╗    ██╗███╗   ██╗
    ████╗ ████║██╔════╝██╔══██╗██║    ██║████╗  ██║
    ██╔████╔██║██║     ██████╔╝██║ █╗ ██║██╔██╗ ██║
    ██║╚██╔╝██║██║     ██╔═══╝ ██║███╗██║██║╚██╗██║
    ██║ ╚═╝ ██║╚██████╗██║     ╚███╔███╔╝██║ ╚████║
    ╚═╝     ╚═╝ ╚═════╝╚═╝      ╚══╝╚══╝ ╚═╝  ╚═══╝""",
    r"""
      .--------------------------------------.
      |  tools/call  ->  ¯\_(ツ)_/¯  ->  pwned  |
      '--------------------------------------'
                 \   ^__^
                  \  (oo)\_______
                     (__)\  MCP  )\/\
                         ||----w |
                         ||     ||""",
]


def banner(module_count=0):
    print(c(random.choice(BANNERS), "red"))
    print()
    print(f"       =[ {c('mcpwn v' + __version__, 'bold')}  - MCP server & AI agent security harness ]")
    print(f"+ -- --=[ {module_count} modules: recon, protocol, fuzz, injection, audit, agent ]")
    print(f"+ -- --=[ {c('Only test servers and agents you own or are authorised to test.', 'yellow')} ]")
    print()
