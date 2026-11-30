#!/usr/bin/env bash
# Ejecutar desde cualquier carpeta del checkout. Solo crea recursos QA propios.
set -euo pipefail
repo=$(git rev-parse --show-toplevel)
# Punto de montaje para dependencias aisladas; no instala paquetes en el host.
mkdir -p "$repo/backend/node_modules"
qa_prefix="crf51-qa-$$"
qa_port=${QA_PORT:-18051}
qa_output=${QA_OUTPUT_DIR:-"$repo/docs/evidence/CRF-000051/browser"}
qa_database='crf51_browser_test'
qa_url="postgres://test_user:test_only_password@${qa_prefix}-db:5432/${qa_database}"
cleanup() {
  docker rm -f "${qa_prefix}-web" "${qa_prefix}-backend" "${qa_prefix}-db" >/dev/null 2>&1 || true
  docker volume rm "${qa_prefix}-deps" >/dev/null 2>&1 || true
  docker network rm "$qa_prefix" >/dev/null 2>&1 || true
  docker image rm "${qa_prefix}-web" >/dev/null 2>&1 || true
}
trap cleanup EXIT
docker network create "$qa_prefix" >/dev/null
docker run -d --name "${qa_prefix}-db" --network "$qa_prefix" \
  --tmpfs /var/lib/postgresql/data -e POSTGRES_DB="$qa_database" \
  -e POSTGRES_USER=test_user -e POSTGRES_PASSWORD=test_only_password \
  postgres:16.13-alpine >/dev/null
for attempt in {1..30}; do
  if docker exec "${qa_prefix}-db" pg_isready -U test_user -d "$qa_database" >/dev/null 2>&1; then break; fi
  sleep 1
done
# Dependencias exactas del lock dentro de un volumen Linux separado del checkout.
docker run --rm --network "$qa_prefix" \
  -v "$repo:/workspace:ro" -v "${qa_prefix}-deps:/workspace/backend/node_modules" \
  -w /workspace/backend -e NODE_ENV=test -e DATABASE_URL="$qa_url" \
  node:24.21.0-bookworm-slim sh -c 'npm ci && npm run migrate && node tests/helpers/seat-layout-browser-fixture.cjs'
docker run -d --name "${qa_prefix}-backend" --network "$qa_prefix" --network-alias backend \
  -v "$repo:/workspace:ro" -v "${qa_prefix}-deps:/workspace/backend/node_modules:ro" \
  -w /workspace/backend -e NODE_ENV=test -e DATABASE_URL="$qa_url" \
  -e JWT_SECRET=qa-only-crf51-secret-1234567890123456 -e BUS_PHOTO_STORAGE_DIR=/tmp/crf51-photos \
  node:24.21.0-bookworm-slim node src/server.js >/dev/null
docker build -t "${qa_prefix}-web" "$repo/frontend"
docker run -d --name "${qa_prefix}-web" --network "$qa_prefix" -p "127.0.0.1:${qa_port}:8080" \
  "${qa_prefix}-web" nginx -c /etc/nginx/nginx-proxy.conf -g 'daemon off;' >/dev/null
for attempt in {1..30}; do
  if curl -sf "http://127.0.0.1:${qa_port}/api/v1/health" >/dev/null; then break; fi
  sleep 1
done
QA_ORIGIN="http://127.0.0.1:${qa_port}" QA_OUTPUT_DIR="$qa_output" node "$repo/frontend/tests/seat-layouts-smoke.cjs"
