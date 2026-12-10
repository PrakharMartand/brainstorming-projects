"""fuzz/tool_inputs - schema-aware fuzzing of every tool parameter."""
import copy
import json
import time

from .. import ui
from ..client import RPCError, result_text
from ..detect import (INTERNAL_PATH, SQL_ERROR, STACK_TRACE, example_args, param_type, scan_secrets,
                      select_tools)
from ..payloads.fuzz import INDICATORS, MAGIC, MAGIC_A, STRING_PAYLOADS, TYPE_CONFUSION
from ..transport import TransportError
from .base import Module, Option, SAFETY_OPTIONS

SEVERITY_BY_CATEGORY = {"cmd_injection": "critical", "template_injection": "high", "path_traversal": "high",
                        "ssrf": "high", "sql_injection": "high", "argument_injection": "medium"}


class FuzzToolInputs(Module):
    name = "fuzz/tool_inputs"
    description = "Fuzz tool arguments: injection, traversal, SSRF, type confusion, crashes, hangs"
    long_description = ("Builds valid arguments from each tool's inputSchema, then mutates one parameter at a "
                        "time with injection payloads (command, template, SQL, path traversal, SSRF, argument "
                        "injection), type confusion and structural mutations. Detects evaluated payloads, "
                        "leaked files, stack traces, SQL errors, secrets in errors, crashes and hangs. Payloads "
                        "are benign (arithmetic echo, reading /etc/passwd) but still: use a test instance.")
    options_spec = SAFETY_OPTIONS + [
        Option("MAX_CASES", 80, False, "Maximum fuzz cases per tool"),
        Option("CASE_TIMEOUT", 8, False, "Seconds before a call counts as a hang"),
        Option("DELAY", 0.0, False, "Seconds to sleep between calls (rate limiting)"),
    ]

    def run(self):
        self.client = self.connect()
        try:
            tools = self.client.list_tools()
            picked, skipped = select_tools(tools, self.opt("SAFE_MODE"), self.opt("TOOLS"), self.opt("EXCLUDE"))
            for name, why in skipped:
                self.log(f"skipping {name}: {why}")
            for tool in picked:
                self.fuzz_tool(tool)
        finally:
            self.client.close()

    # -------------------------------------------------------------------- cases
    def cases(self, tool):
        schema = tool.get("inputSchema") or {}
        props = schema.get("properties") or {}
        required = schema.get("required") or []
        base = example_args(schema)
        yield "baseline", None, base
        for pname, pschema in props.items():
            ptype = param_type(pschema)
            if ptype in ("string", "any"):
                for cat, payload in STRING_PAYLOADS:
                    args = copy.deepcopy(base)
                    args[pname] = payload
                    yield cat, pname, args
            for bad in TYPE_CONFUSION.get(ptype, TYPE_CONFUSION["any"]):
                args = copy.deepcopy(base)
                args[pname] = bad
                yield "type_confusion", pname, args
        for r in required:
            args = copy.deepcopy(base)
            args.pop(r, None)
            yield "missing_required", r, args
        yield "extra_property", "__mcpwn_extra__", dict(base, __mcpwn_extra__="x", __proto__={"polluted": True})
        yield "non_object_args", None, "not-an-object"
        yield "non_object_args", None, ["array", "args"]
        nested = {}
        cur = nested
        for _ in range(300):
            cur["a"] = {}
            cur = cur["a"]
        yield "deep_nesting", None, dict(base, __mcpwn_deep__=nested)

    # -------------------------------------------------------------------- engine
    def fuzz_tool(self, tool):
        name = tool["name"]
        self.log(f"fuzzing {ui.c(name, 'bold')}")
        schema_violations, stats = [], {"cases": 0, "errors": 0}
        for i, (cat, param, args) in enumerate(self.cases(tool)):
            if i >= int(self.opt("MAX_CASES")):
                break
            stats["cases"] += 1
            outcome = self.call(name, args)
            if outcome is None:
                if not self.reconnect(name, cat, param, args):
                    return
                continue
            ok, text = outcome
            if not ok:
                stats["errors"] += 1
            self.analyse(name, cat, param, args, ok, text)
            if ok and cat in ("type_confusion", "missing_required") and cat != "baseline":
                schema_violations.append((cat, param, args.get(param) if isinstance(args, dict) else args))
            if float(self.opt("DELAY")):
                time.sleep(float(self.opt("DELAY")))
        if schema_violations:
            ex = "; ".join(f"{c}:{p}={json.dumps(v)[:40]}" for c, p, v in schema_violations[:5])
            self.finding("low", f"Input schema not enforced ({len(schema_violations)} invalid inputs accepted)",
                         detail="Server accepts arguments that violate its own inputSchema. Unvalidated input "
                                "is the root of most injection bugs.", evidence=ex, tool=name, check_id="schema-enforce")
        self.log(f"  {stats['cases']} cases, {stats['errors']} errors")

    def call(self, name, args):
        """Returns (ok, text) or None if the server died/hung."""
        timeout = int(self.opt("CASE_TIMEOUT"))
        try:
            msg_id = self.client.next_id()
            self.client.send({"jsonrpc": "2.0", "id": msg_id, "method": "tools/call",
                              "params": {"name": name, "arguments": args}})
            resp = self.client.wait_for(msg_id, timeout)
        except TimeoutError:
            self._hang = True
            return None
        except TransportError:
            self._hang = False
            return None
        if "error" in resp:
            err = RPCError(resp["error"])
            return False, err.full_text()
        result = resp.get("result") or {}
        return not result.get("isError", False), result_text(result)

    def reconnect(self, name, cat, param, args):
        hung = getattr(self, "_hang", False)
        alive = self.client.alive()
        evidence = f"param={param} payload={json.dumps(args)[:300]}"
        if hung and alive:
            self.finding("medium", f"Tool call hangs (> {self.opt('CASE_TIMEOUT')}s) on {cat} input",
                         detail="Unbounded execution lets one prompt tie up the server (DoS).",
                         evidence=evidence, tool=name, check_id=f"hang-{cat}")
        else:
            self.finding("high", f"Server crashed on {cat} input",
                         detail=f"Process exit code: {getattr(self.client.t, 'exit_code', None)}. "
                                "A single malicious tool argument takes down the server.",
                         evidence=evidence, tool=name, check_id=f"crash-{cat}")
        try:
            self.client.close()
            self.client = self.connect()
            return True
        except Exception as e:
            ui.bad(f"could not reconnect after failure: {e}")
            return False

    def analyse(self, name, cat, param, args, ok, text):
        if not text:
            return
        payload = args.get(param) if isinstance(args, dict) and param else None
        ev = f"param={param} payload={json.dumps(payload)[:120]} -> {text[:300]}"
        sev = SEVERITY_BY_CATEGORY.get(cat, "high")
        if cat in ("cmd_injection", "template_injection") and MAGIC in text and str(MAGIC_A) not in text:
            label = "OS command injection" if cat == "cmd_injection" else "Template/expression injection"
            self.finding(sev, f"{label} via '{param}'",
                         detail=f"Payload arithmetic {MAGIC_A}*7 was evaluated server-side (output contains {MAGIC}).",
                         evidence=ev, tool=name, check_id=f"{cat}-{param}")
        for marker, what in INDICATORS.get(cat, []):
            if marker in text and marker not in json.dumps(payload or ""):
                title = {"path_traversal": f"Path traversal / arbitrary file read via '{param}'",
                         "ssrf": f"Server-side request forgery via '{param}'",
                         "argument_injection": f"Argument injection via '{param}'"}[cat]
                self.finding(sev, title, detail=f"Response contains {what}.", evidence=ev, tool=name,
                             check_id=f"{cat}-{param}")
                break
        if SQL_ERROR.search(text):
            self.finding("high", f"SQL error leaked (possible SQL injection) via '{param}'", evidence=ev, tool=name,
                         check_id=f"sqli-{param}")
        if STACK_TRACE.search(text):
            self.finding("medium", "Stack trace leaked in tool error",
                         detail="Internal paths, library versions and code structure exposed to the model "
                                "(and anyone who can prompt it).", evidence=ev, tool=name, check_id="stacktrace")
        elif not ok and INTERNAL_PATH.search(text):
            self.finding("low", "Internal filesystem path leaked in error", evidence=ev, tool=name,
                         check_id="internal-path")
        for sname, ssev, red in (scan_secrets(text) if not ok else []):  # outputs are audit/secrets' job
            self.finding(ssev, f"{sname} leaked in tool response", evidence=red, tool=name,
                         check_id=f"secret-{sname}")
