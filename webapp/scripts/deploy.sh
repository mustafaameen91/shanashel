#!/usr/bin/env bash
# Update the live app on the VPS: ssh root@<vps> 'bash /var/www/shnasheel/webapp/scripts/deploy.sh'
# Add --reseed to wipe and reload the demo data (presentations only).
set -euo pipefail
cd "$(dirname "$0")/.."
git -C .. pull --ff-only
pnpm install --frozen-lockfile
npx prisma db push --skip-generate
npx prisma generate
[[ "${1:-}" == "--reseed" ]] && pnpm db:seed
pnpm build
pm2 restart shnasheel --update-env
echo "Deployed $(git -C .. rev-parse --short HEAD)"
