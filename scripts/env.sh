#!/bin/bash
# Non-interactive SSM / CodePipeline runs do not load login profiles, so nvm/npm/pm2
# are often missing from PATH. Source this before npm or pm2.
#
# HOME is often unset under SSM; parent scripts use `set -u`, so never expand bare $HOME
# before a default exists.
if [ -z "${HOME:-}" ]; then
  export HOME="$(getent passwd "$(id -un)" 2>/dev/null | cut -d: -f6)"
fi
if [ -z "${HOME:-}" ]; then
  export HOME="/home/$(id -un)"
fi

export PATH="/usr/local/bin:/usr/bin:/bin:$PATH"

export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [ -s "$NVM_DIR/nvm.sh" ]; then
  # shellcheck source=/dev/null
  . "$NVM_DIR/nvm.sh"
  nvm use default >/dev/null 2>&1 || true
fi

# fnm (optional)
if command -v fnm >/dev/null 2>&1; then
  eval "$(fnm env)" 2>/dev/null || true
fi
