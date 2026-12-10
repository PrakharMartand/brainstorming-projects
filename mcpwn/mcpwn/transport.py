"""MCP transports: stdio (spawned subprocess) and Streamable HTTP."""
import json
import os
import queue
import shlex
import subprocess
import threading
import urllib.error
import urllib.parse
import urllib.request


class TransportError(Exception):
    pass


class TransportClosed(TransportError):
    pass


class AuthRequired(TransportError):
    """HTTP 401/403 from an MCP endpoint. `www_authenticate` carries the challenge (OAuth discovery hints)."""

    def __init__(self, status, www_authenticate="", body=""):
        self.status = status
        self.www_authenticate = www_authenticate or ""
        self.body = body
        super().__init__(f"HTTP {status}: authentication required")


class StdioTransport:
    kind = "stdio"

    def __init__(self, command, env=None, cwd=None):
        args = shlex.split(command) if isinstance(command, str) else list(command)
        if not args:
            raise TransportError("empty stdio command")
        full_env = os.environ.copy()
        full_env.update(env or {})
        self.command = command
        try:
            self.proc = subprocess.Popen(
                args, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                env=full_env, cwd=cwd, bufsize=0,
            )
        except OSError as e:
            raise TransportError(f"could not start '{args[0]}': {e}") from e
        self.inbox = queue.Queue()
        self.noise = []          # non-JSON lines written to stdout (protocol violation)
        self.stderr_lines = []
        self._closed = False
        threading.Thread(target=self._read_stdout, daemon=True).start()
        threading.Thread(target=self._read_stderr, daemon=True).start()

    def _read_stdout(self):
        for raw in iter(self.proc.stdout.readline, b""):
            line = raw.decode("utf-8", "replace").strip()
            if not line:
                continue
            try:
                msg = json.loads(line)
            except ValueError:
                if len(self.noise) < 500:
                    self.noise.append(line[:2000])
                continue
            if isinstance(msg, list):
                for m in msg:
                    self.inbox.put(m)
            else:
                self.inbox.put(msg)
        self.inbox.put(None)

    def _read_stderr(self):
        for raw in iter(self.proc.stderr.readline, b""):
            if len(self.stderr_lines) < 5000:
                self.stderr_lines.append(raw.decode("utf-8", "replace").rstrip("\n"))

    def send_raw(self, text):
        if self.proc.poll() is not None:
            raise TransportClosed(f"server process exited with code {self.proc.returncode}")
        try:
            self.proc.stdin.write(text.encode("utf-8") + b"\n")
            self.proc.stdin.flush()
        except (BrokenPipeError, OSError) as e:
            raise TransportClosed(f"write failed: {e}") from e

    def send(self, obj):
        self.send_raw(json.dumps(obj))

    def recv(self, timeout):
        if self._closed:
            raise TransportClosed("server closed stdout")
        try:
            msg = self.inbox.get(timeout=timeout)
        except queue.Empty:
            return None
        if msg is None:
            self._closed = True
            raise TransportClosed("server closed stdout")
        return msg

    def alive(self):
        return self.proc.poll() is None and not self._closed

    @property
    def exit_code(self):
        return self.proc.poll()

    def close(self):
        try:
            self.proc.stdin.close()
        except OSError:
            pass
        if self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=2)
            except subprocess.TimeoutExpired:
                self.proc.kill()
                self.proc.wait(timeout=2)
        for stream in (self.proc.stdout, self.proc.stderr):
            try:
                stream.close()
            except OSError:
                pass


def _is_local(url):
    host = urllib.parse.urlparse(url).hostname or ""
    return host in ("localhost", "127.0.0.1", "::1") or host.endswith(".localhost")


class HttpTransport:
    """Streamable HTTP transport (POST JSON-RPC, JSON or SSE responses)."""
    kind = "http"

    def __init__(self, url, headers=None, timeout=30):
        self.url = url
        self.headers = dict(headers or {})
        self.timeout = timeout
        self.session_id = None
        self.protocol_version = None
        self.inbox = queue.Queue()
        self.noise = []
        self.stderr_lines = []
        self.last_status = None
        handlers = [urllib.request.ProxyHandler({})] if _is_local(url) else []
        self._opener = urllib.request.build_opener(*handlers)

    def _request(self, data, method="POST", extra_headers=None, use_session=True):
        req = urllib.request.Request(self.url, data=data, method=method)
        req.add_header("Content-Type", "application/json")
        req.add_header("Accept", "application/json, text/event-stream")
        for k, v in self.headers.items():
            req.add_header(k, v)
        if use_session and self.session_id:
            req.add_header("Mcp-Session-Id", self.session_id)
        if self.protocol_version:
            req.add_header("MCP-Protocol-Version", self.protocol_version)
        for k, v in (extra_headers or {}).items():
            req.add_header(k, v)
        return self._opener.open(req, timeout=self.timeout)

    def post_raw(self, text, extra_headers=None, use_session=True):
        """Low-level POST returning (status, headers, body) without queueing. Used by checks."""
        try:
            resp = self._request(text.encode(), extra_headers=extra_headers, use_session=use_session)
            return resp.status, dict(resp.headers), resp.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            return e.code, dict(e.headers or {}), e.read().decode("utf-8", "replace")
        except (urllib.error.URLError, OSError) as e:
            raise TransportError(str(e)) from e

    def _enqueue_body(self, body, ctype):
        if "text/event-stream" in ctype:
            data_lines = []
            for line in body.splitlines() + [""]:
                if line.startswith("data:"):
                    data_lines.append(line[5:].lstrip())
                elif line == "" and data_lines:
                    self._enqueue_json("\n".join(data_lines))
                    data_lines = []
        elif body.strip():
            self._enqueue_json(body)

    def _enqueue_json(self, text):
        try:
            msg = json.loads(text)
        except ValueError:
            self.noise.append(text[:2000])
            return
        for m in (msg if isinstance(msg, list) else [msg]):
            self.inbox.put(m)

    def send_raw(self, text):
        try:
            resp = self._request(text.encode())
        except urllib.error.HTTPError as e:
            self.last_status = e.code
            body = e.read().decode("utf-8", "replace")
            if e.code in (401, 403):
                raise AuthRequired(e.code, (e.headers or {}).get("WWW-Authenticate", ""), body[:500]) from None
            try:
                msg = json.loads(body)
                if isinstance(msg, dict) and "jsonrpc" in msg:
                    self.inbox.put(msg)
                    return
            except ValueError:
                pass
            self.noise.append(f"HTTP {e.code}: {body[:500]}")
            return
        except (urllib.error.URLError, OSError) as e:
            raise TransportError(f"HTTP request failed: {e}") from e
        self.last_status = resp.status
        sid = resp.headers.get("Mcp-Session-Id")
        if sid:
            self.session_id = sid
        self._enqueue_body(resp.read().decode("utf-8", "replace"), resp.headers.get("Content-Type", ""))

    def send(self, obj):
        self.send_raw(json.dumps(obj))

    def recv(self, timeout):
        try:
            return self.inbox.get(timeout=min(timeout, 0.5) if timeout else 0)
        except queue.Empty:
            return None

    def alive(self):
        return True

    exit_code = None

    def close(self):
        if self.session_id:
            try:
                self._request(None, method="DELETE")
            except Exception:
                pass


def open_transport(target, headers=None, env=None, timeout=30):
    if isinstance(target, (list, tuple)):
        return StdioTransport(list(target), env=env)
    target = (target or "").strip()
    if target.startswith(("http://", "https://")):
        return HttpTransport(target, headers=headers, timeout=timeout)
    return StdioTransport(target, env=env)
