#!/bin/bash
set -euo pipefail

echo "[ApplicationStop] Stopping master-backend (PM2)..."
pm2 delete master-backend 2>/dev/null || true
