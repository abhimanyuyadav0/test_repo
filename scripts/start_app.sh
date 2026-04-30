#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=env.sh
source "${SCRIPT_DIR}/env.sh"

cd /opt/master-backend

if ! command -v pm2 >/dev/null 2>&1; then
  echo "pm2 not found after loading env.sh. npm i -g pm2 (as the same user that runs deploy)." >&2
  exit 127
fi

pm2 start npm --name master-backend -- run start --env production
