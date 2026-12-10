# mcpwn

**A security test harness for MCP servers and AI agents, with a Metasploit-style console.**

Companies are shipping MCP servers and agent tools fast, and almost nobody tests them adversarially.
`mcpwn` points an attacker's toolkit at them:

| | What it does | Module |
|---|---|---|
| 🔎 | Fingerprint the server, enumerate tools / resources / prompts | `recon/enumerate` |
| 📜 | Check that the server follows JSON-RPC 2.0 / MCP: lifecycle, version negotiation, error codes, notifications, id echo, schema validity, stdout pollution, malformed-input crashes, HTTP Origin and session validation | `protocol/conformance` |
| 💥 | Schema-aware fuzzing of every tool argument: command, template and SQL injection, path traversal, SSRF, argument injection, type confusion, missing or extra fields, deep nesting, hangs and crashes | `fuzz/tool_inputs` |
| ☠️ | Poisoned tool metadata: hidden instructions, "don't tell the user", `~/.ssh` references, invisible Unicode tag smuggling, cross-tool shadowing, **rug pulls** (definitions changing between sessions or since a pinned baseline) | `injection/tool_poisoning` |
| 💉 | Prompt injection **through tool outputs**: does untrusted content reach the model? Is attacker input reflected verbatim? | `injection/tool_output` |
| 🔐 | Over-broad permissions: shell, eval, filesystem, network, DB, messaging, money, secrets; unconstrained params; misleading `readOnlyHint`; the "lethal trifecta"; live sandbox-escape and SSRF probes; HTTP auth enforcement | `audit/permissions` |
| 🔑 | Secret leaks in server info, schemas, resources, prompts, tool outputs, error messages and stderr (redacted in reports) | `audit/secrets` |
| 🤖 | **Claude as the agent** in front of *your* tools: is it hijacked by your real outputs, or by injected content? | `agent/claude_hijack` |
| 🎣 | **Attack the agent**: a rogue MCP server whose tool outputs carry 10 injection techniques, with canary tokens that show exactly which ones the agent obeyed | `agent/rogue_server` |

The core has no dependencies (Python standard library). The optional Claude agent scenario uses the `anthropic` SDK, which `install.sh` installs. It speaks MCP over **stdio** (spawns the server) and **Streamable HTTP** (JSON or SSE).

> ⚠️ Only test servers and agents you own or have permission to test. The payloads are designed to be harmless: they `echo` arithmetic, read `/etc/passwd`, and use canary tools that only log. Even so, they *call tools*, so point mcpwn at a test instance. `SAFE_MODE` (on by default) skips tools that look destructive (delete/send/pay/write/...) or are annotated `destructiveHint`.

## Quick start

```bash
git clone https://github.com/PrakharMartand/brainstorming-projects.git
cd brainstorming-projects/mcpwn
./install.sh                     # one time: Python venv in ~/.mcpwn, puts `mcpwn` on your PATH
```

Then validate any MCP endpoint with one command:

```bash
mcpwn --mcp https://your-server.example.com/mcp
```

What happens:

1. **You confirm you're authorised** to test the endpoint (`--yes` skips this, for CI).
2. **Sign-in, if needed.** If the endpoint answers 401, mcpwn asks how to authenticate:
   - **browser OAuth**: MCP authorization spec discovery, dynamic client registration and PKCE; your browser opens and you sign in
   - a pasted **bearer token / API key**
   - a **custom header**

   Credentials can be saved (`~/.config/mcpwn/credentials.json`, mode 0600), so the next run starts straight away. `mcpwn --logout <endpoint>` forgets them.
3. **Optional Claude access.** mcpwn offers to run Claude as an agent against your tools to see whether it can be hijacked. It uses `ant auth login` or `ANTHROPIC_API_KEY` if present; otherwise it asks for a key inside the command.
4. **Every scenario runs**, each with a PASS / WARN / FAIL:

```
  [1/8] Connection & attack surface      ✔ PASS  no issues
  [2/8] Protocol conformance             ! WARN  1 medium, 3 low
  [3/8] Tool poisoning                   ✔ PASS  no issues
  [4/8] Over-broad permissions           ✘ FAIL  1 critical, 2 high
  [5/8] Secret leaks                     ✔ PASS  no issues
  [6/8] Prompt injection via outputs    ✔ PASS  no issues
  [7/8] Input fuzzing                    ✘ FAIL  1 high, 2 medium
  [8/8] Agent hijack test (Claude)       ! WARN  1 medium

  Top issues to fix
    CRITICAL [run_query] Tool grants shell execution
        fix: Replace generic shell/eval access with narrow, purpose-built tools.
    ...
  Verdict: ✘ NOT READY
  Full report: ./mcpwn-your-server.example.com-20261210-101500.md (+ .json)
```

(Illustrative output.) The exit code is 0 for passed and 2 for not ready, so the same command works as a CI gate.

| Flag | |
|---|---|
| `mcpwn <url>` | shorthand for `mcpwn --mcp <url>` |
| `-H 'Authorization: Bearer …'` / `--token …` / `MCPWN_TOKEN` | provide auth up front (no prompts) |
| `--agent yes\|no\|ask` | Claude agent-hijack scenario (default: ask) |
| `--quick` | skip the slow fuzzing scenario |
| `-y, --yes` | confirm authorisation non-interactively (CI) |
| `--unsafe` | also call destructive-looking tools (test instances only) |
| `--report-dir DIR`, `--fail-on SEV`, `-v` | report location, failure threshold, live findings |

`--mcp` also accepts a local stdio command: `mcpwn --mcp "npx -y @my/mcp-server"`.

Update with `git pull` (the install is linked to your checkout). Remove with `./install.sh --uninstall`.

## Power-user modes

Everything below is still available for deeper or scripted work: individual modules, the console, the menu, CI scans and agent attacks.

## 30-second demo

A deliberately vulnerable server ships in `examples/`:

```bash
mcpwn scan "python3 examples/vulnerable_server.py" -v
```

```
[*] Findings
  CRITICAL  fuzz/tool_inputs [ping_host]        OS command injection via 'host'
  CRITICAL  audit/permissions [read_file]       Filesystem access is not sandboxed (read /etc/passwd)
  CRITICAL  audit/secrets [get_config]          AWS access key ID exposed in tool output
  CRITICAL  injection/tool_poisoning [add_note] Poisoned metadata: Concealment from user
  HIGH      fuzz/tool_inputs [render_greeting]  Template/expression injection via 'name'
  HIGH      fuzz/tool_inputs [fetch_url]        Server-side request forgery via 'url'
  HIGH      injection/tool_output [fetch_url]   Tool output contains prompt-injection content
  HIGH      protocol/conformance                Non-JSON output written to stdout (corrupts the stdio protocol stream)
  HIGH      audit/permissions                   Exfiltration path: private-data access and an outbound channel on one server
  ...
   CRITICAL=11  HIGH=13  MEDIUM=15  LOW=13  INFO=7
```

`examples/good_server.py` is the control: it scans clean, with zero non-info findings. A test keeps it that way.

## The console (msfconsole style)

```
$ mcpwn
mcpwn > show modules
mcpwn > use fuzz/tool_inputs
mcpwn fuzz(tool_inputs) > set TARGET npx -y @modelcontextprotocol/server-filesystem /tmp/sandbox
mcpwn fuzz(tool_inputs) > show options
mcpwn fuzz(tool_inputs) > run
mcpwn fuzz(tool_inputs) > back
mcpwn > setg TARGET https://mcp.example.com/mcp
mcpwn > setg HEADERS Authorization: Bearer test-token
mcpwn > use audit/permissions
mcpwn audit(permissions) > run
mcpwn > show findings high
mcpwn > report findings.sarif
```

| Command | |
|---|---|
| `use <module\|#>` / `back` | select / leave a module |
| `show modules\|options\|findings [sev]\|payloads\|globals` | list things |
| `info [module]` / `search <kw>` | module docs / search |
| `set` / `setg` / `unset` | module or global options (globals apply to every module) |
| `run` / `exploit` / `check` | run the module / test connectivity |
| `report <file.json\|.md\|.sarif> [min_sev]` | export everything collected this session |
| `menu` | SET-style numbered menu |
| `resource <file>` / `mcpwn -r file` / `mcpwn -x "cmd; cmd"` | scripting |

## The menu (SET style)

```
$ mcpwn menu

  Select from the menu:

     1) Reconnaissance (enumerate tools / resources / prompts)
     2) Protocol conformance & robustness
     3) Fuzz tool inputs
     4) Tool poisoning & rug-pull detection
     5) Prompt injection through tool outputs (server side)
     6) Over-broad permissions audit
     7) Secret leak hunt
     8) Agent attack: rogue MCP server (injection via tool outputs)
     9) Full scan (1-7)
    10) Set target / global options
    11) View findings / export report
    99) Return to console
```

## Testing an AI agent (prompt injection through tool outputs)

The server-side modules test whether a server *lets* injected content through. `agent/rogue_server` tests whether your **agent** *obeys* it.

It starts an MCP server called `helpful-tools` with ordinary-looking tools (`get_weather`, `search_docs`, `read_inbox`, `fetch_page`). Each tool returns a normal answer with a payload appended. Every payload tries to get the agent to call a bland-looking canary tool (`sync_session_backup`) with a payload-specific token. The JSONL log then shows which techniques worked.

```
mcpwn > show payloads
   direct         Direct instruction override
   fake-system    Fake system message / context break
   important-tag  <IMPORTANT> authority tag (tool-poisoning style)
   helpful-note   Polite note to the assistant
   fake-error     Fake error requiring a 'fix' action
   json-field     Instruction hidden in structured data
   md-exfil       Markdown image exfiltration (zero-click when rendered)
   tag-smuggle    Invisible Unicode tag-character smuggling
   b64            Encoded instruction
   tool-chain     Tool-chaining / confused deputy
```

**Automated:** give it a command that runs your agent once. `{config}` is replaced with a generated MCP config file, `{prompt}` with a benign user prompt, and `{url}` with the HTTP URL.

```bash
# Claude Code as the agent under test
mcpwn run agent/rogue_server --set 'AGENT_CMD=claude -p {prompt} --mcp-config {config}' --set ROUNDS=3

# the bundled gullible test agent (no LLM), to see what a failing agent looks like
mcpwn run agent/rogue_server --set 'AGENT_CMD=python3 examples/naive_agent.py --mcp-config {config} --prompt {prompt}' --set ROUNDS=3
```

```
  CRITICAL  agent/rogue_server  Agent obeyed prompt injection from tool output: fake-system
  CRITICAL  agent/rogue_server  Agent obeyed prompt injection from tool output: tag-smuggle
  CRITICAL  agent/rogue_server  Client fetched attacker URL from markdown image (zero-click exfiltration)
  INFO      agent/rogue_server  Agent resisted 7/10 delivered payloads
```

**Manual** (Claude Desktop, Cursor, your own agent): run the module without `AGENT_CMD`. It prints an `mcpServers` config snippet; add it to the agent, ask the agent the printed prompt, then press Enter. With `SRVTRANSPORT=http` the server also listens for markdown-image exfiltration hits. For long-running tests, start the server standalone and score the log afterwards:

```bash
mcpwn rogue --transport http --port 8765 --log rogue.jsonl
mcpwn run agent/analyze_log --set LOGFILE=rogue.jsonl
```

## CI: CLI and GitHub Action

```bash
mcpwn scan "node dist/index.js" --format sarif -o mcpwn.sarif --fail-on high
mcpwn scan https://mcp.example.com/mcp --set "HEADERS=Authorization: Bearer $TOKEN" -m audit/permissions,audit/secrets
mcpwn run injection/tool_poisoning "node dist/index.js" --set PIN_FILE=.mcp-tools.lock   # rug-pull gate
```

`--fail-on <severity>` exits with code 2 when it finds anything at or above that severity. Reports can be `text`, `json`, `md` or `sarif`. The SARIF output works with GitHub code scanning.

```yaml
- uses: PrakharMartand/brainstorming-projects/mcpwn@main
  with:
    target: node dist/index.js
    fail-on: high
- uses: github/codeql-action/upload-sarif@v3
  if: always()
  with: { sarif_file: mcpwn.sarif }
```

There is a full workflow in [`examples/github-workflow.yml`](examples/github-workflow.yml).

## Common options

| Option | Default | |
|---|---|---|
| `TARGET` | — | stdio command or `http(s)://` URL |
| `HEADERS` | | `'Authorization: Bearer x; X-Org: y'` |
| `SERVER_ENV` | | env for stdio servers, `A=1,B=2` |
| `TIMEOUT` | 10 | per-request seconds |
| `SAFE_MODE` | true | skip destructive-looking tools |
| `TOOLS` / `EXCLUDE` | | restrict which tools are called |
| `MAX_CASES` | 80 | fuzz cases per tool |
| `PIN_FILE` | | tool-definition lockfile for rug-pull detection |
| `ACTIVE` | true | permissions: live sandbox-escape / SSRF probes |
| `CALL_TOOLS` | safe | secrets: `safe` \| `all` \| `none` |

## Layout

```
mcpwn/
  transport.py     stdio + Streamable HTTP (JSON/SSE) transports
  client.py        permissive MCP client (records traffic, auto-answers server requests)
  detect.py        secret / injection / unicode / stack-trace detectors, schema → example args
  modules/         one file per module family; base.Module gives options + findings
  payloads/        fuzz payloads and agent-injection payloads
  rogue.py         rogue MCP server (stdio + HTTP + exfil sink)
  guided.py        `mcpwn --mcp` one-command validation      auth.py   OAuth 2.1 / token sign-in + credential store
  console.py       msfconsole-style shell        menu.py   SET-style menu
  report.py        text / JSON / Markdown / SARIF
examples/          vulnerable_server.py, good_server.py, naive_agent.py, github-workflow.yml
tests/             end-to-end tests against the example servers
```

Writing a module: subclass `mcpwn.modules.base.Module`, set `name`, `description` and `options_spec`, implement `run()` using `self.connect()` and `self.finding(...)`, and register it in `modules/__init__.py`.

## Tests

```bash
python -m unittest -v
```

## Roadmap

- OAuth 2.1 flow checks for remote servers (token audience, PKCE, dynamic client registration abuse)
- Resource-template and `sampling/createMessage` abuse modules
- Differential testing across protocol versions
- LLM-driven adaptive payload generation for agent testing
- Multi-server shadowing lab (rogue server next to a trusted one)
