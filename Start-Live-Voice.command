#!/bin/zsh -f
# Finder launcher. All credential handling happens inside the Node process.
cd "${0:A:h}" || exit 1
for runtime in "${commands[node]:-}" /opt/homebrew/bin/node /usr/local/bin/node \
  "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node" \
  /Applications/ChatGPT.app/Contents/Resources/node; do
  [[ -x "$runtime" && -f "$runtime" ]] || continue
  if "$runtime" -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22 || (a===22 && b>=13)?0:1)' 2>/dev/null; then
    exec "$runtime" live.mjs
  fi
done
print 'Install Node.js 22.13 or newer from https://nodejs.org and open this launcher again.'
exit 1
