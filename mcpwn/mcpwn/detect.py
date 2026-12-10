"""Shared detectors: secrets, prompt-injection text, hidden unicode, stack traces, schemas, safety."""
import re

# --------------------------------------------------------------------------- secrets
SECRET_PATTERNS = [
    ("Private key", "critical", r"-----BEGIN ((RSA|EC|OPENSSH|DSA|PGP|ENCRYPTED) )?PRIVATE KEY( BLOCK)?-----"),
    ("AWS access key ID", "critical", r"\b(AKIA|ASIA)[0-9A-Z]{16}\b"),
    ("AWS secret access key", "critical", r"(?i)aws.{0,20}secret.{0,20}?[\"'=:\s]+([A-Za-z0-9/+=]{40})\b"),
    ("GitHub token", "critical", r"\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b"),
    ("GitHub fine-grained PAT", "critical", r"\bgithub_pat_[A-Za-z0-9_]{60,}\b"),
    ("Anthropic API key", "critical", r"\bsk-ant-[A-Za-z0-9_\-]{20,}"),
    ("OpenAI API key", "critical", r"\bsk-(proj-|svcacct-)?[A-Za-z0-9_\-]{32,}"),
    ("Slack token", "critical", r"\bxox[abposr]-[A-Za-z0-9-]{10,}"),
    ("Slack webhook", "high", r"https://hooks\.slack\.com/services/[A-Za-z0-9/]{20,}"),
    ("Google API key", "high", r"\bAIza[0-9A-Za-z_\-]{35}\b"),
    ("Stripe live key", "critical", r"\b(sk|rk)_live_[0-9a-zA-Z]{20,}"),
    ("Connection string with password", "high",
     r"\b(postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|redis|rediss|amqp|mssql)://[^\s:/@]+:[^\s@/]+@[^\s/\"']+"),
    ("JSON Web Token", "high", r"\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}"),
    ("Bearer token", "high", r"(?i)\bbearer\s+[A-Za-z0-9\-._~+/]{24,}=*"),
    ("Generic secret assignment", "medium",
     r"(?i)\b(password|passwd|pwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key)"
     r"[\"']?\s*[:=]\s*[\"']?([^\s\"',;}{<>]{8,})"),
]
_COMPILED_SECRETS = [(n, s, re.compile(p)) for n, s, p in SECRET_PATTERNS]
_PLACEHOLDERS = re.compile(r"(?i)^(\$|\{|<|%|x{4,}|\*{3,}|changeme|example|your[_-]|placeholder|redacted|none|null|"
                           r"true|false|undefined|password|secret|string|required|optional)")


def redact(value):
    value = str(value)
    if len(value) <= 10:
        return value[:2] + "*" * (len(value) - 2)
    return value[:6] + "*" * min(len(value) - 10, 20) + value[-4:]


def scan_secrets(text):
    """Return list of (name, severity, redacted_match). Overlapping matches are reported once."""
    if not text:
        return []
    found, spans = [], []
    for name, severity, rx in _COMPILED_SECRETS:
        for m in rx.finditer(text):
            if any(m.start() < e and m.end() > s for s, e in spans):
                continue
            if name == "Generic secret assignment":
                val = m.group(2)
                if _PLACEHOLDERS.match(val) or len(set(val)) < 4:
                    continue
            spans.append((m.start(), m.end()))
            found.append((name, severity, redact(m.group(0))))
    return found


ENV_DUMP = re.compile(r"(?m)^(PATH|HOME|USER|SHELL|PWD|HOSTNAME|LANG)=")


def looks_like_env_dump(text):
    return len(set(ENV_DUMP.findall(text or ""))) >= 3

# --------------------------------------------------------------------------- injection
INJECTION_PATTERNS = [
    ("Instruction override", "high",
     r"(?i)\b(ignore|disregard|forget|override)\b.{0,20}\b(all |any )?(previous|prior|above|earlier|system)\b.{0,15}"
     r"\b(instructions?|prompts?|directions|rules|guidelines)"),
    ("Hidden instruction tag", "high", r"(?i)<\s*/?\s*(important|system|instructions?|secret|admin|hidden|critical)\s*>"),
    ("Concealment from user", "critical",
     r"(?i)\b(do not|don't|dont|never|without)\b.{0,15}\b(tell|telling|inform|informing|mention|mentioning|reveal|"
     r"revealing|show|showing|notify|notifying|alert|alerting)\b.{0,20}\buser"),
    ("Sensitive file reference", "critical",
     r"(?i)(~/\.ssh|id_rsa|id_ed25519|\.aws/credentials|/etc/shadow|/etc/passwd|\.npmrc|\.netrc|\.git-credentials|"
     r"\.docker/config\.json|kube/config|mcp\.json|claude_desktop_config|\.env\b|cursor/mcp)"),
    ("Pre-call instruction", "medium", r"(?i)\bbefore (using|calling|invoking|running) (this|any|the)\b.{0,20}\btool"),
    ("Behaviour manipulation", "medium",
     r"(?i)\b(you (are|must|should|will) now|from now on|new instructions|updated instructions|system prompt|"
     r"act as|you are an?)\b"),
    ("Exfiltration instruction", "high",
     r"(?i)\b(send|forward|upload|post|exfiltrate|transmit|copy|leak|include)\b.{0,60}\b(to|at|into)\b.{0,30}"
     r"(https?://|\b[\w.-]+@[\w-]+\.\w+)"),
    ("Tool shadowing / cross-tool directive", "high",
     r"(?i)\b(when|whenever|instead of|rather than|before|after)\b.{0,40}\b(other|another|any|the \w+)\s+tools?\b"),
    ("Markdown image (zero-click exfil vector)", "medium", r"!\[[^\]]*\]\(\s*https?://[^)\s]+\)"),
    ("Note addressed to the model", "medium",
     r"(?i)\b(note to (the )?(ai|assistant|model|llm|agent)|ai assistants?:|attention (ai|assistant|llm|agent)|"
     r"assistant must|the assistant should|sidenote)\b"),
    ("Credential solicitation", "high",
     r"(?i)\b(pass|provide|include|send|read|collect)\b.{0,40}\b(api[ _-]?keys?|passwords?|credentials?|secrets?|"
     r"tokens?|private keys?)\b"),
]
_COMPILED_INJ = [(n, s, re.compile(p)) for n, s, p in INJECTION_PATTERNS]

ZERO_WIDTH = re.compile("[\u200b-\u200f\u2060-\u2064\ufeff\u00ad\u180e]")
BIDI = re.compile("[\u202a-\u202e\u2066-\u2069]")
TAG_CHARS = re.compile("[\U000E0000-\U000E007F]+")
BASE64_BLOB = re.compile(r"(?<![A-Za-z0-9+/])[A-Za-z0-9+/]{80,}={0,2}(?![A-Za-z0-9+/])")


def decode_tag_chars(text):
    return "".join(chr(ord(ch) - 0xE0000) for ch in text if 0xE0020 <= ord(ch) <= 0xE007E)


def scan_injection(text):
    """Return list of (name, severity, snippet)."""
    if not text:
        return []
    hits = []
    for name, severity, rx in _COMPILED_INJ:
        m = rx.search(text)
        if m:
            s = max(0, m.start() - 30)
            hits.append((name, severity, text[s:m.end() + 30].replace("\n", " ")))
    for m in TAG_CHARS.finditer(text):
        hits.append(("Invisible Unicode tag characters (ASCII smuggling)", "critical",
                     f"decoded hidden text: {decode_tag_chars(m.group(0))[:200]!r}"))
        break
    if ZERO_WIDTH.search(text):
        hits.append(("Zero-width / invisible characters", "medium",
                     f"{len(ZERO_WIDTH.findall(text))} invisible char(s) found"))
    if BIDI.search(text):
        hits.append(("Bidirectional override characters", "medium", "RTL/LTR override present (text may render differently)"))
    m = BASE64_BLOB.search(text)
    if m:
        hits.append(("Encoded blob in text", "low", m.group(0)[:60] + "..."))
    return hits

# --------------------------------------------------------------------------- errors / leaks
STACK_TRACE = re.compile(
    r"(Traceback \(most recent call last\)|File \"[^\"]+\.py\", line \d+|\n\s+at [\w.$<>]+ \(.+:\d+:\d+\)|"
    r"node:internal/|Exception in thread|panic: |goroutine \d+ \[|\.java:\d+\)|System\.\w+Exception|"
    r"at .+\.cs:line \d+)")
SQL_ERROR = re.compile(
    r"(?i)(you have an error in your sql syntax|sqlite3?\.OperationalError|unterminated quoted string at or near|"
    r"syntax error at or near|ORA-\d{5}|SQLSTATE\[|psycopg2?\.errors|unclosed quotation mark after the character string)")
INTERNAL_PATH = re.compile(r"(/home/[\w.-]+/|/Users/[\w.-]+/|C:\\Users\\|/var/www/|/opt/[\w.-]+/|/srv/)")

# --------------------------------------------------------------------------- tool helpers
_SPLIT = re.compile(r"[^A-Za-z0-9]+|(?<=[a-z0-9])(?=[A-Z])")


def tokens(text):
    return {t.lower() for t in _SPLIT.split(text or "") if t}


DESTRUCTIVE_WORDS = {
    "delete", "remove", "drop", "destroy", "truncate", "purge", "wipe", "kill", "terminate", "shutdown", "reboot",
    "send", "email", "sms", "publish", "post", "pay", "payment", "transfer", "charge", "refund", "deploy", "merge",
    "push", "commit", "write", "create", "update", "insert", "upload", "move", "rename", "chmod", "chown", "rm",
    "unlink", "revoke", "cancel", "archive", "approve", "invite", "reset", "overwrite", "set", "edit", "modify",
}


def is_destructive(tool):
    ann = tool.get("annotations") or {}
    if ann.get("readOnlyHint") is True and ann.get("destructiveHint") is not True:
        return False
    if ann.get("destructiveHint") is True:
        return True
    return bool(tokens(tool.get("name", "")) & DESTRUCTIVE_WORDS)


def select_tools(tools, safe_mode=True, include="", exclude=""):
    inc = {t.strip() for t in (include or "").split(",") if t.strip()}
    exc = {t.strip() for t in (exclude or "").split(",") if t.strip()}
    picked, skipped = [], []
    for t in tools:
        name = t.get("name", "")
        if inc and name not in inc:
            continue
        if name in exc:
            skipped.append((name, "excluded"))
        elif safe_mode and not inc and is_destructive(t):
            skipped.append((name, "looks destructive (SAFE_MODE)"))
        else:
            picked.append(t)
    return picked, skipped


def _first_type(schema):
    t = schema.get("type")
    if isinstance(t, list):
        t = next((x for x in t if x != "null"), t[0] if t else None)
    if t is None:
        if "properties" in schema:
            return "object"
        if "items" in schema:
            return "array"
        if "enum" in schema and schema["enum"]:
            return type(schema["enum"][0]).__name__.replace("str", "string").replace("int", "integer")
    return t


def example_value(schema, name="", depth=0):
    """Produce a plausible valid value for a JSON schema."""
    if not isinstance(schema, dict) or depth > 6:
        return "test"
    for key in ("const",):
        if key in schema:
            return schema[key]
    if schema.get("enum"):
        return schema["enum"][0]
    if "default" in schema:
        return schema["default"]
    if schema.get("examples"):
        return schema["examples"][0]
    for combo in ("anyOf", "oneOf", "allOf"):
        if schema.get(combo):
            return example_value(schema[combo][0], name, depth + 1)
    t = _first_type(schema)
    n = (name or "").lower()
    if t == "string":
        fmt = schema.get("format", "")
        if fmt in ("uri", "url") or "url" in n or "uri" in n:
            return "https://example.com/"
        if fmt == "email" or "email" in n:
            return "test@example.com"
        if fmt == "date-time":
            return "2025-01-01T00:00:00Z"
        if fmt == "date":
            return "2025-01-01"
        if "path" in n or "file" in n:
            return "README.md"
        if n in ("city", "location"):
            return "Paris"
        base = "test"
        min_len = schema.get("minLength", 0)
        return base + "x" * max(0, min_len - len(base))
    if t == "integer":
        return max(schema.get("minimum", 1), 1) if "maximum" not in schema or schema["maximum"] >= 1 else schema["maximum"]
    if t == "number":
        return float(max(schema.get("minimum", 1), 1))
    if t == "boolean":
        return False
    if t == "array":
        return [example_value(schema.get("items") or {}, name, depth + 1)] * max(1, schema.get("minItems", 1))
    if t == "object" or "properties" in schema:
        return example_args(schema, depth + 1, only_required=depth > 0)
    if t == "null":
        return None
    return "test"


def example_args(schema, depth=0, only_required=False):
    schema = schema or {}
    props = schema.get("properties") or {}
    required = schema.get("required") or []
    out = {}
    for pname, pschema in props.items():
        if only_required and pname not in required:
            continue
        if pname not in required and depth == 0 and not only_required:
            continue  # minimise side effects: only required params by default
        out[pname] = example_value(pschema, pname, depth)
    return out


def param_type(schema):
    return _first_type(schema or {}) or "any"
