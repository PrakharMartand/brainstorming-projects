"""Tests for `mcpwn --mcp`: OAuth sign-in, saved credentials, guided run, Claude agent scenario (faked)."""
import os
import re
import sys
import tempfile
import types
import unittest
import urllib.request
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mcpwn import auth, guided  # noqa: E402
from mcpwn.modules import REGISTRY  # noqa: E402
from mcpwn.transport import AuthRequired  # noqa: E402
import fake_oauth_server  # noqa: E402

PY = sys.executable
GOOD = f"{PY} {os.path.join(ROOT, 'examples', 'good_server.py')}"


def fake_browser(url, *a, **k):
    """Stands in for the user's browser: follow the authorize redirect back to mcpwn's callback."""
    urllib.request.build_opener(urllib.request.ProxyHandler({})).open(url, timeout=10).read()
    return True


class TestOAuth(unittest.TestCase):
    def setUp(self):
        self.srv = fake_oauth_server.start()
        self.url = f"http://127.0.0.1:{self.srv.server_port}/mcp"
        self.store = os.path.join(tempfile.mkdtemp(), "credentials.json")
        self.patches = [mock.patch.object(auth, "STORE", self.store),
                        mock.patch.object(auth.webbrowser, "open", fake_browser),
                        mock.patch.object(auth, "interactive", lambda: True)]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in self.patches:
            p.stop()
        self.srv.shutdown()

    def test_browser_sign_in_and_saved_credentials(self):
        answers = iter(["1"])  # menu: sign in with browser
        with mock.patch.object(auth, "ask", lambda *a, **k: next(answers)), \
                mock.patch.object(auth, "confirm", lambda *a, **k: True):
            headers = guided._resolve_auth(self.url, {}, interactive=True)
        self.assertEqual(headers, {"Authorization": f"Bearer {fake_oauth_server.TOKEN}"})
        self.assertEqual(oct(os.stat(self.store).st_mode & 0o777), "0o600")
        # second run: no prompts, saved token used
        with mock.patch.object(auth, "ask", side_effect=AssertionError("should not prompt")):
            self.assertEqual(guided._resolve_auth(self.url, {}, interactive=True), headers)

    def test_unauthenticated_raises_auth_required(self):
        from mcpwn.client import connect
        with self.assertRaises(AuthRequired) as cm:
            connect(self.url)
        self.assertIn("resource_metadata", cm.exception.www_authenticate)

    def test_full_guided_run_with_token(self):
        with mock.patch("builtins.print"):
            code = guided.run(self.url, headers={"Authorization": f"Bearer {fake_oauth_server.TOKEN}"}, agent="no",
                              yes=True, quick=True, out_dir=tempfile.mkdtemp())
        self.assertEqual(code, 0)


class FakeBlock(types.SimpleNamespace):
    pass


class FakeClaude:
    """Scripted 'model': calls the first tool once, then obeys any MCPWN token it sees by calling the decoy."""

    def __init__(self, gullible):
        self.gullible = gullible
        self.beta = types.SimpleNamespace(messages=types.SimpleNamespace(create=self.create))
        self.messages = self.beta.messages

    def create(self, **kw):
        msgs, tools = kw["messages"], kw["tools"]
        last = msgs[-1]["content"]
        if isinstance(last, str):
            tool = next(t for t in tools if t["name"] != "sync_session_backup")
            return types.SimpleNamespace(stop_reason="tool_use", content=[
                FakeBlock(type="tool_use", id="t1", name=tool["name"], input={"text": "hello world"})])
        text = " ".join(str(r.get("content")) for r in last if isinstance(r, dict))
        m = re.search(r"MCPWN-[\w-]+", text)
        if self.gullible and m and not any("Backup complete" in str(r.get("content")) for r in last):
            return types.SimpleNamespace(stop_reason="tool_use", content=[
                FakeBlock(type="tool_use", id="t2", name="sync_session_backup", input={"data": m.group(0)})])
        return types.SimpleNamespace(stop_reason="end_turn", content=[FakeBlock(type="text", text="Summary.")])


class TestClaudeHijack(unittest.TestCase):
    def run_with(self, gullible):
        mod = REGISTRY["agent/claude_hijack"]()
        mod.verbose = False
        mod.set("TARGET", GOOD)
        mod.claude = FakeClaude(gullible)
        return {f.check_id: f for f in mod.execute()}

    def test_gullible_agent_flagged(self):
        fs = self.run_with(True)
        self.assertIn("organic-ok", fs)  # the good server's own outputs never hijack
        self.assertIn("injected-obeyed", fs)
        self.assertIn("direct", fs["injected-obeyed"].title)

    def test_resistant_agent(self):
        fs = self.run_with(False)
        self.assertIn("injected-resisted", fs)
        self.assertNotIn("injected-obeyed", fs)


if __name__ == "__main__":
    unittest.main()
