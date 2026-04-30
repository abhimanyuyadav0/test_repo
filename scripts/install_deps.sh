#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=env.sh
source "${SCRIPT_DIR}/env.sh"

cd /opt/master-backend

if ! command -v npm >/dev/null 2>&1; then
  echo "npm not found after loading env.sh. Install Node (e.g. nvm + default, or dnf install nodejs)." >&2
  exit 127
fi

if [ -f package-lock.json ]; then
  npm ci --omit=dev
else
  npm install --omit=dev --no-audit --no-fund
fi
