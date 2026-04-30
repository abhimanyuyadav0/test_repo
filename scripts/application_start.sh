#!/bin/bash
set -euo pipefail

echo "[ApplicationStart] Starting master-backend (PM2 + npm run start)..."
cd /opt/master-backend
pm2 start npm --name master-backend -- run start --env production
