#!/bin/bash
# Run ON THE EC2 instance (manually, cron, or SSM Run Command).
# Deploys a build published by CodeBuild to S3 — no CodeDeploy required.
#
# Prereqs on EC2: aws CLI + IAM instance role (or creds) with s3:GetObject on the bucket;
#   unzip if you use zip mode; systemd unit master-backend (see deploy/master-backend.service).
#
# Usage:
#   export DEPLOY_BUCKET=my-bucket
#   export DEPLOY_PREFIX=master-backend/latest
#   sudo -E ./scripts/ec2-deploy-from-s3.sh
#
# Or: ./scripts/ec2-deploy-from-s3.sh my-bucket master-backend/latest

set -euo pipefail

DEST="${DEST:-/opt/master-backend}"
BUCKET="${DEPLOY_BUCKET:-${1:-}}"
PREFIX="${DEPLOY_PREFIX:-${2:-}}"

if [[ -z "$BUCKET" || -z "$PREFIX" ]]; then
  echo "Set DEPLOY_BUCKET and DEPLOY_PREFIX, or pass: $0 <bucket> <s3-prefix>" >&2
  exit 1
fi

# Strip leading/trailing slashes from prefix
PREFIX="${PREFIX#/}"
PREFIX="${PREFIX%/}"

echo "[deploy] s3://$BUCKET/$PREFIX/ -> $DEST"
sudo mkdir -p "$DEST"
sudo aws s3 sync "s3://${BUCKET}/${PREFIX}/" "$DEST/" \
  --exclude ".env" \
  --exclude ".env.*"

sudo chown -R ec2-user:ec2-user "$DEST"

if systemctl is-enabled master-backend &>/dev/null; then
  sudo systemctl restart master-backend
  sudo systemctl --no-pager status master-backend || true
else
  echo "[deploy] master-backend.service not enabled; start manually after first-time setup."
fi
