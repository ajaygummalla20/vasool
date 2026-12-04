#!/usr/bin/env bash
set -euo pipefail
: "${SETTLR_APP_URL:?Set SETTLR_APP_URL to the deployed app origin}"
: "${PGDATABASE:?Set PGDATABASE to the corresponding Supabase Postgres connection string}"
# psql reads connection settings from its environment. The fixture runs in a rolled-back transaction.
curl --fail --silent --show-error --max-time 20 "${SETTLR_APP_URL%/}/api/health?check=readiness" |
  node -e "let s='';process.stdin.on('data',c=>s+=c).on('end',()=>{const r=JSON.parse(s);if(r.status!=='ok'||r.dependencies?.database!=='connected')process.exit(1)})"
psql -X -q -v ON_ERROR_STOP=1 -f "$(dirname "$0")/../tests/invoice-collections.sql"
echo 'Readiness, invoice issuance, retry and settlement passed.'
