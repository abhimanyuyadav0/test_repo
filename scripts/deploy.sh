#!/bin/bash
# Optional: SSH deploy without CodeDeploy (git pull + pm2 under ~/master-backend).
# For /opt/master-backend + systemd, use CodeDeploy (appspec.yml) or S3 + scripts/ec2-deploy-from-s3.sh.
# Do not commit SSH keys; use CI secrets or SSM.

echo "Starting deployment"

# Install SSH
yum install -y openssh-clients

# Create key
echo "$SSH_KEY" > key.pem
chmod 400 key.pem

# SSH into EC2
ssh -o StrictHostKeyChecking=no -i key.pem $EC2_USER@$EC2_HOST << EOF
  cd /home/ec2-user/master-backend || exit
  git pull origin main
  npm install
  pm2 restart all || pm2 start index.js
EOF

echo "Deployment complete"