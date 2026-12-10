"""scan/full - run every server-side module against the target."""
from .. import ui
from .base import Module, Option, SAFETY_OPTIONS


class FullScan(Module):
    name = "scan/full"
    description = "Run all server-side modules (recon, protocol, poisoning, permissions, secrets, output, fuzz)"
    long_description = "Equivalent to `mcpwn scan`. Option values are passed down to every sub-module."
    options_spec = SAFETY_OPTIONS + [
        Option("SKIP", "", False, "Comma list of modules to skip, e.g. fuzz/tool_inputs"),
        Option("MAX_CASES", 80, False, "Fuzz cases per tool"),
    ]

    def run(self):
        from . import REGISTRY, SCAN_ORDER
        skip = {s.strip() for s in str(self.opt("SKIP")).split(",") if s.strip()}
        for name in SCAN_ORDER:
            if name in skip:
                continue
            mod = REGISTRY[name]()
            mod.verbose = self.verbose
            for k, v in self.options.items():
                if k in mod.spec:
                    mod.options[k] = v
            print()
            ui.info(ui.c(f"==> {name}", "bold") + f"  {mod.description}")
            try:
                self.findings.extend(mod.execute())
            except KeyboardInterrupt:
                ui.warn(f"{name} interrupted, continuing")
                self.findings.extend(mod.findings)
            except Exception as e:
                ui.bad(f"{name} failed: {e}")
                self.findings.extend(mod.findings)
