#!/usr/bin/env bash
# Runs supabase/tests/security.sql on a throwaway local Postgres (16+): stub of Supabase's auth
# schema, every migration in order, then the checks (in a transaction that rolls back).
# Needs initdb/pg_ctl/psql on PATH (e.g. apt install postgresql). Never touches a real project.
set -euo pipefail
cd "$(dirname "$0")/.."
DIR=$(mktemp -d)
PORT=${PGTEST_PORT:-5499}
trap 'pg_ctl -D "$DIR/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
initdb -D "$DIR/data" -U postgres -A trust >/dev/null
pg_ctl -D "$DIR/data" -o "-p $PORT -k $DIR -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
PSQL=(psql -h "$DIR" -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -c "create database t" postgres
"${PSQL[@]}" -f supabase/tests/stub-auth.sql t
for f in supabase/migrations/*.sql; do "${PSQL[@]}" -f "$f" t >/dev/null; done
"${PSQL[@]}" -f supabase/tests/security.sql t
echo "security.sql: all checks passed"
"${PSQL[@]}" -f supabase/tests/keg-requests.sql t
echo "keg-requests.sql: all checks passed"
