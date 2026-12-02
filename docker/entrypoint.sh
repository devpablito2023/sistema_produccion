#!/bin/sh
set -e

echo "[sp] Esperando Postgres (${DATABASE_URL%%@*}@…)…"
i=0
until node -e "
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.\$connect()
  .then(() => p.\$disconnect())
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
" 2>/dev/null; do
  i=$((i + 1))
  if [ "$i" -gt 60 ]; then
    echo "[sp] Timeout esperando la base de datos"
    exit 1
  fi
  sleep 2
done
echo "[sp] Postgres listo"

echo "[sp] Aplicando migraciones…"
npx prisma migrate deploy

if [ "${SEED_ON_START:-true}" = "true" ]; then
  echo "[sp] Seed (upsert idempotente)…"
  npm run db:seed
fi

echo "[sp] Arrancando Next en :${PORT:-3015}"
exec "$@"
