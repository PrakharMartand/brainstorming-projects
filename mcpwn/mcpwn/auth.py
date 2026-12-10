"""Endpoint authentication: MCP OAuth 2.1 browser sign-in (discovery + dynamic client registration +
PKCE), pasted tokens / headers, and a local credential store (~/.config/mcpwn/credentials.json, 0600)."""
import base64
import getpass
import hashlib
import json
import os
import re
import secrets
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer

from . import ui
from .transport import _is_local

STORE = os.path.join(os.environ.get("XDG_CONFIG_HOME") or os.path.expanduser("~/.config"), "mcpwn", "credentials.json")


class AuthError(Exception):
    pass


# --------------------------------------------------------------------------- credential store
def _load():
    try:
        with open(STORE) as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return {}


def _save(data):
    os.makedirs(os.path.dirname(STORE), mode=0o700, exist_ok=True)
    tmp = STORE + ".tmp"
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as fh:
        json.dump(data, fh, indent=2)
    os.replace(tmp, STORE)


def get_saved(key):
    return _load().get(key)


def save(key, value):
    data = _load()
    data[key] = value
    _save(data)


def forget(key):
    data = _load()
    if data.pop(key, None) is not None:
        _save(data)


def saved_headers(endpoint):
    """Headers saved for an endpoint, refreshing an expired OAuth token when possible."""
    entry = get_saved(endpoint)
    if not entry:
        return None
    oauth = entry.get("oauth")
    if oauth and oauth.get("expires_at") and oauth["expires_at"] < time.time() + 60:
        if not oauth.get("refresh_token"):
            return None
        try:
            tok = _token_request(oauth["token_endpoint"], {
                "grant_type": "refresh_token", "refresh_token": oauth["refresh_token"],
                "client_id": oauth["client_id"], "resource": endpoint,
                **({"client_secret": oauth["client_secret"]} if oauth.get("client_secret") else {})})
        except AuthError:
            return None
        entry = _entry_from_token(tok, oauth)
        save(endpoint, entry)
    return entry.get("headers")


# --------------------------------------------------------------------------- HTTP helpers
def _opener(url):
    return urllib.request.build_opener(urllib.request.ProxyHandler({})) if _is_local(url) else urllib.request.build_opener()


def _get_json(url):
    try:
        with _opener(url).open(urllib.request.Request(url, headers={"Accept": "application/json",
                                                                   "MCP-Protocol-Version": "2025-06-18"}),
                               timeout=15) as r:
            return json.loads(r.read().decode())
    except (urllib.error.URLError, OSError, ValueError):
        return None


def _post(url, data, form=True):
    body = urllib.parse.urlencode(data).encode() if form else json.dumps(data).encode()
    req = urllib.request.Request(url, data=body, method="POST", headers={
        "Content-Type": "application/x-www-form-urlencoded" if form else "application/json",
        "Accept": "application/json"})
    try:
        with _opener(url).open(req, timeout=30) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        raise AuthError(f"{url} returned HTTP {e.code}: {e.read().decode('utf-8', 'replace')[:300]}") from None
    except (urllib.error.URLError, OSError, ValueError) as e:
        raise AuthError(f"{url}: {e}") from None


def _token_request(token_endpoint, data):
    tok = _post(token_endpoint, data)
    if "access_token" not in tok:
        raise AuthError(f"token endpoint returned no access_token: {str(tok)[:200]}")
    return tok


# --------------------------------------------------------------------------- discovery
def discover(endpoint, www_authenticate=""):
    """RFC 9728 protected-resource metadata -> RFC 8414 authorization-server metadata."""
    p = urllib.parse.urlparse(endpoint)
    origin = f"{p.scheme}://{p.netloc}"
    candidates = []
    m = re.search(r'resource_metadata="?([^",\s]+)', www_authenticate or "")
    if m:
        candidates.append(m.group(1))
    path = p.path.rstrip("/")
    if path:
        candidates.append(f"{origin}/.well-known/oauth-protected-resource{path}")
    candidates.append(f"{origin}/.well-known/oauth-protected-resource")
    prm = next((d for d in map(_get_json, candidates) if isinstance(d, dict)), None) or {}
    issuer = (prm.get("authorization_servers") or [origin])[0]
    i = urllib.parse.urlparse(issuer)
    iorigin, ipath = f"{i.scheme}://{i.netloc}", i.path.rstrip("/")
    meta_urls = [f"{iorigin}/.well-known/oauth-authorization-server{ipath}",
                 f"{iorigin}/.well-known/openid-configuration{ipath}"]
    if ipath:
        meta_urls.append(f"{iorigin}{ipath}/.well-known/openid-configuration")
    meta = next((d for d in map(_get_json, meta_urls) if isinstance(d, dict) and d.get("authorization_endpoint")), None)
    if not meta:  # 2025-03-26 servers: default endpoints on the MCP origin
        meta = {"authorization_endpoint": f"{origin}/authorize", "token_endpoint": f"{origin}/token",
                "registration_endpoint": f"{origin}/register", "_guessed": True}
    scope = None
    m = re.search(r'scope="([^"]+)"', www_authenticate or "")
    if m:
        scope = m.group(1)
    elif prm.get("scopes_supported"):
        scope = " ".join(prm["scopes_supported"])
    return {"resource": prm.get("resource") or endpoint, "metadata": meta, "scope": scope,
            "has_prm": bool(prm)}


# --------------------------------------------------------------------------- browser flow
class _Callback(BaseHTTPRequestHandler):
    result = None

    def log_message(self, *a):
        pass

    def do_GET(self):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        if "code" not in q and "error" not in q:
            self.send_response(404)
            self.end_headers()
            return
        type(self).result = {k: v[0] for k, v in q.items()}
        ok = "code" in q
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()
        msg = "Signed in. You can close this tab and return to the terminal." if ok else \
            f"Sign-in failed: {q.get('error', ['?'])[0]} {q.get('error_description', [''])[0]}"
        self.wfile.write(f"<html><body style='font-family:sans-serif;padding:3em'><h2>mcpwn</h2>"
                         f"<p>{msg}</p></body></html>".encode())


def oauth_login(endpoint, www_authenticate="", timeout=300):
    info = discover(endpoint, www_authenticate)
    meta = info["metadata"]
    _Callback.result = None
    srv = HTTPServer(("127.0.0.1", 0), _Callback)
    redirect_uri = f"http://127.0.0.1:{srv.server_port}/callback"
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        client = _register_client(meta, redirect_uri)
        verifier = secrets.token_urlsafe(64)
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
        state = secrets.token_urlsafe(16)
        params = {"response_type": "code", "client_id": client["client_id"], "redirect_uri": redirect_uri,
                  "code_challenge": challenge, "code_challenge_method": "S256", "state": state,
                  "resource": info["resource"]}
        if info["scope"]:
            params["scope"] = info["scope"]
        url = meta["authorization_endpoint"] + ("&" if "?" in meta["authorization_endpoint"] else "?") + \
            urllib.parse.urlencode(params)
        ui.info("Opening your browser to sign in. If it does not open, visit:")
        print(f"    {ui.c(url, 'cyan')}")
        if os.environ.get("MCPWN_NO_BROWSER") != "1":
            try:
                webbrowser.open(url)
            except Exception:
                pass
        ui.info(f"Waiting for the sign-in to complete (up to {timeout // 60} min, Ctrl-C to cancel) ...")
        deadline = time.time() + timeout
        while _Callback.result is None and time.time() < deadline:
            time.sleep(0.2)
        res = _Callback.result
    finally:
        srv.shutdown()
        srv.server_close()
    if not res:
        raise AuthError("timed out waiting for the browser sign-in")
    if "error" in res:
        raise AuthError(f"authorization server returned {res['error']}: {res.get('error_description', '')}")
    if res.get("state") != state:
        raise AuthError("state mismatch in OAuth callback (possible CSRF) - aborting")
    data = {"grant_type": "authorization_code", "code": res["code"], "redirect_uri": redirect_uri,
            "client_id": client["client_id"], "code_verifier": verifier, "resource": info["resource"]}
    if client.get("client_secret"):
        data["client_secret"] = client["client_secret"]
    tok = _token_request(meta["token_endpoint"], data)
    return _entry_from_token(tok, {"token_endpoint": meta["token_endpoint"], "client_id": client["client_id"],
                                   "client_secret": client.get("client_secret")})


def _register_client(meta, redirect_uri):
    if meta.get("registration_endpoint"):
        try:
            reg = _post(meta["registration_endpoint"], {
                "client_name": "mcpwn security scanner", "redirect_uris": [redirect_uri],
                "grant_types": ["authorization_code", "refresh_token"], "response_types": ["code"],
                "token_endpoint_auth_method": "none"}, form=False)
            if reg.get("client_id"):
                return reg
        except AuthError as e:
            ui.warn(f"Dynamic client registration failed ({e}).")
    ui.warn("This server does not support automatic client registration.")
    ui.info(f"Register an OAuth app with redirect URI {ui.c(redirect_uri, 'bold')} (or http://127.0.0.1/callback) "
            "and enter its credentials:")
    client_id = ask("Client ID")
    if not client_id:
        raise AuthError("no client id")
    return {"client_id": client_id, "client_secret": getpass.getpass("    Client secret (blank if public client): ") or None}


def _entry_from_token(tok, oauth):
    kind = "Bearer" if str(tok.get("token_type", "Bearer")).lower() == "bearer" else tok.get("token_type")
    oauth = dict(oauth)
    if tok.get("refresh_token"):
        oauth["refresh_token"] = tok["refresh_token"]
    oauth["expires_at"] = time.time() + int(tok["expires_in"]) if tok.get("expires_in") else None
    return {"headers": {"Authorization": f"{kind} {tok['access_token']}"}, "oauth": oauth, "method": "oauth"}


# --------------------------------------------------------------------------- interactive
def interactive():
    return sys.stdin.isatty() and os.environ.get("MCPWN_NONINTERACTIVE") != "1"


def ask(prompt, default=""):
    suffix = f" [{default}]" if default else ""
    try:
        val = input(f"    {prompt}{suffix}: ").strip()
    except EOFError:
        return default
    return val or default


def confirm(prompt, default=False):
    hint = "Y/n" if default else "y/N"
    ans = ask(f"{prompt} ({hint})").lower()
    return default if not ans else ans.startswith("y")


def prompt_for_auth(endpoint, err):
    """Ask the user how to authenticate. Returns a credential entry {'headers': {...}, ...}."""
    info = discover(endpoint, err.www_authenticate)
    oauth_ok = info["has_prm"] or not info["metadata"].get("_guessed")
    print()
    ui.warn(f"The endpoint requires authentication (HTTP {err.status}).")
    print(f"     1) Sign in with your browser (OAuth){'  - recommended' if oauth_ok else ''}")
    print("     2) Paste a bearer token / API key")
    print("     3) Enter a custom header (e.g. X-API-Key: ...)")
    print("     q) Quit")
    choice = ask("Choice", "1" if oauth_ok else "2").lower()
    if choice == "1":
        return oauth_login(endpoint, err.www_authenticate)
    if choice == "2":
        tok = getpass.getpass("    Token (input hidden): ").strip()
        if not tok:
            raise AuthError("no token entered")
        header = tok if re.match(r"(?i)^(bearer|basic|token) ", tok) else f"Bearer {tok}"
        return {"headers": {"Authorization": header}, "method": "token"}
    if choice == "3":
        name = ask("Header name", "X-API-Key")
        val = getpass.getpass(f"    {name} value (input hidden): ").strip()
        return {"headers": {name: val}, "method": "header"}
    raise AuthError("cancelled")
