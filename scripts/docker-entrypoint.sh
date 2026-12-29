#!/bin/sh
set -e
if [ "${AUTO_DB_INIT}" = "true" ]; then
  echo "Running database schema push..."
  pnpm --filter @workspace/db run push-force
  echo "Running idempotent database seed..."
  pnpm --filter @workspace/scripts run seed
fi
exec node ./dist/index.mjs
