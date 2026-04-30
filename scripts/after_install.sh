#!/bin/bash
set -euo pipefail

APP_DIR="/opt/master-backend"

echo "[AfterInstall] Ensuring ownership on ${APP_DIR}..."
chown -R ec2-user:ec2-user "${APP_DIR}"

echo "[AfterInstall] App runs under PM2 (see scripts/start_app.sh); no systemd unit."
