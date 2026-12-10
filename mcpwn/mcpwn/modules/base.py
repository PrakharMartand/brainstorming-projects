"""Module framework: options, connection helper and finding factory."""
from dataclasses import dataclass

from .. import ui
from ..client import connect
from ..findings import Finding


@dataclass
class Option:
    name: str
    default: object
    required: bool
    description: str


TARGET_OPTIONS = [
    Option("TARGET", "", True, "MCP server: stdio command (e.g. 'npx -y @org/server') or http(s):// URL"),
    Option("TIMEOUT", 10, False, "Per-request timeout in seconds"),
    Option("HEADERS", "", False, "HTTP headers, ';'-separated: 'Authorization: Bearer X; X-Foo: 1'"),
    Option("SERVER_ENV", "", False, "Extra env vars for stdio servers, ','-separated: 'A=1,B=2'"),
]

SAFETY_OPTIONS = [
    Option("SAFE_MODE", True, False, "Skip tools that look destructive (delete/send/pay/write/...)"),
    Option("TOOLS", "", False, "Only test these tools (comma list). Overrides SAFE_MODE"),
    Option("EXCLUDE", "", False, "Never call these tools (comma list)"),
]


def _coerce(value, like):
    if isinstance(like, bool):
        return str(value).strip().lower() in ("1", "true", "yes", "on", "y")
    if isinstance(like, int) and not isinstance(like, bool):
        return int(value)
    if isinstance(like, float):
        return float(value)
    return value


class Module:
    name = ""
    description = ""
    long_description = ""
    references = []
    requires_target = True
    options_spec = []

    def __init__(self):
        spec = (TARGET_OPTIONS if self.requires_target else []) + list(self.options_spec)
        self.spec = {o.name: o for o in spec}
        self.options = {o.name: o.default for o in spec}
        self.findings = []
        self.verbose = True

    # ------------------------------------------------------------ options
    def set(self, name, value):
        name = name.upper()
        if name not in self.spec:
            raise KeyError(name)
        self.options[name] = _coerce(value, self.spec[name].default) if value not in (None, "") else (
            "" if isinstance(self.spec[name].default, str) else self.spec[name].default)

    def opt(self, name):
        return self.options.get(name.upper())

    def missing_required(self):
        return [n for n, o in self.spec.items() if o.required and self.options.get(n) in (None, "")]

    @property
    def target(self):
        return str(self.opt("TARGET") or "")

    def headers(self):
        out = {}
        for part in str(self.opt("HEADERS") or "").split(";"):
            if ":" in part:
                k, v = part.split(":", 1)
                out[k.strip()] = v.strip()
        return out

    def server_env(self):
        out = {}
        for part in str(self.opt("SERVER_ENV") or "").split(","):
            if "=" in part:
                k, v = part.split("=", 1)
                out[k.strip()] = v.strip()
        return out

    def connect(self, initialize=True, headers=None):
        return connect(self.target, timeout=int(self.opt("TIMEOUT") or 10),
                       headers=self.headers() if headers is None else headers,
                       env=self.server_env(), initialize=initialize)

    # ------------------------------------------------------------ results
    def finding(self, severity, title, detail="", evidence="", tool=None, check_id=""):
        f = Finding(module=self.name, severity=severity, title=title, detail=detail,
                    evidence=str(evidence)[:4000], tool=tool, check_id=check_id or title, target=self.target)
        if any(x.key() == f.key() for x in self.findings):
            return f  # same issue seen again (e.g. by another payload): report once
        self.findings.append(f)
        if self.verbose:
            where = f" [{tool}]" if tool else ""
            print(f"    {ui.sev(severity):<20}{where} {title}")
        return f

    def log(self, msg):
        if self.verbose:
            ui.info(msg)

    def run(self):
        raise NotImplementedError

    def execute(self):
        self.findings = []
        self.run()
        return self.findings
