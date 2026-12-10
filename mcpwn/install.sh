#!/usr/bin/env bash
# One-time setup: ./install.sh        Then: mcpwn --mcp <endpoint>
# Uninstall:      ./install.sh --uninstall
# Installs into an isolated virtualenv (~/.mcpwn/venv) linked to this checkout, so `git pull` updates mcpwn.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOME_DIR="${MCPWN_HOME:-$HOME/.mcpwn}"
VENV="$HOME_DIR/venv"
bold() { printf '\033[1m%s\033[0m\n' "$*"; }
ok()   { printf '\033[32m[+]\033[0m %s\n' "$*"; }
warn() { printf '\033[33m[!]\033[0m %s\n' "$*"; }
die()  { printf '\033[31m[-]\033[0m %s\n' "$*" >&2; exit 1; }

pick_bin_dir() {
  if command -v brew >/dev/null 2>&1 && [ -w "$(brew --prefix)/bin" ]; then echo "$(brew --prefix)/bin"
  elif [ -d /usr/local/bin ] && [ -w /usr/local/bin ]; then echo /usr/local/bin
  else echo "$HOME/.local/bin"; fi
}

if [ "${1:-}" = "--uninstall" ]; then
  for d in "$(pick_bin_dir)" /usr/local/bin "$HOME/.local/bin"; do
    [ -L "$d/mcpwn" ] && rm -f "$d/mcpwn" && ok "removed $d/mcpwn"
  done
  rm -rf "$VENV" && ok "removed $VENV"
  echo "Saved endpoint credentials (if any) are in ~/.config/mcpwn/credentials.json - delete it to forget them."
  exit 0
fi

bold "Installing mcpwn"

# 1. Python 3.10+ (needed by the Claude SDK used for the agent scenario)
PY=""
for c in python3.13 python3.12 python3.11 python3.10 python3; do
  if command -v "$c" >/dev/null 2>&1 && "$c" -c 'import sys; sys.exit(sys.version_info < (3, 10))' 2>/dev/null; then
    PY="$(command -v "$c")"; break
  fi
done
if [ -z "$PY" ]; then
  if command -v brew >/dev/null 2>&1; then
    warn "Python 3.10+ not found - installing it with Homebrew"
    brew install python@3.12
    PY="$(brew --prefix)/bin/python3.12"
  else
    die "Python 3.10+ is required. Install it (https://www.python.org/downloads/ or 'brew install python') and re-run."
  fi
fi
ok "Python: $PY ($("$PY" -V 2>&1))"

# 2. Isolated virtualenv with mcpwn (editable, so 'git pull' updates it) + the Claude SDK
mkdir -p "$HOME_DIR"
"$PY" -m venv "$VENV"
"$VENV/bin/python" -m pip install -q --upgrade pip
if "$VENV/bin/python" -m pip install -q -e "$HERE[claude]"; then
  ok "Installed mcpwn with Claude agent support"
else
  warn "Could not install the Claude SDK; installing mcpwn without the agent scenario"
  "$VENV/bin/python" -m pip install -q -e "$HERE"
fi

# 3. Put `mcpwn` on PATH
BIN="$(pick_bin_dir)"
mkdir -p "$BIN"
ln -sf "$VENV/bin/mcpwn" "$BIN/mcpwn"
ok "Linked $BIN/mcpwn"

case ":$PATH:" in
  *":$BIN:"*) ;;
  *)
    RC="$HOME/.zshrc"; [ -n "${BASH_VERSION:-}" ] && [ "$(basename "${SHELL:-}")" = "bash" ] && RC="$HOME/.bashrc"
    if ! grep -qs "$BIN" "$RC"; then
      printf '\n# mcpwn\nexport PATH="%s:$PATH"\n' "$BIN" >> "$RC"
      warn "Added $BIN to PATH in $RC - open a new terminal (or: source $RC)"
    fi ;;
esac

"$VENV/bin/mcpwn" --version >/dev/null && ok "Done."
echo
bold "Next:"
echo "  mcpwn --mcp https://your-server.example.com/mcp"
echo
echo "  It asks you to confirm you're authorised, signs you in if the endpoint needs it (browser OAuth or a"
echo "  pasted token), optionally asks for Claude access for the agent test, and prints a pass/fail verdict."
