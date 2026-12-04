#!/usr/bin/env bash
set -euo pipefail

repo_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$repo_dir"

prefix="rb-e2e-$$"
postgres_container="${prefix}-postgres"
rest_container="${prefix}-rest"
firebase_dir="$(mktemp -d)"
firebase_pid=""
gateway_pid=""
server_pid=""

cleanup() {
  if [ -n "$server_pid" ]; then kill "$server_pid" 2>/dev/null || true; fi
  if [ -n "$gateway_pid" ]; then kill "$gateway_pid" 2>/dev/null || true; fi
  if [ -n "$firebase_pid" ]; then kill "$firebase_pid" 2>/dev/null || true; fi
  docker rm -f "$rest_container" "$postgres_container" >/dev/null 2>&1 || true
  docker network rm "$prefix" >/dev/null 2>&1 || true
  rm -rf -- "$firebase_dir"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

export RB_TEST_JWT_SECRET="$(node -p 'require("node:crypto").randomBytes(32).toString("hex")')"
export RB_TEST_DB_PASSWORD="$(node -p 'require("node:crypto").randomBytes(16).toString("hex")')"
export SUPABASE_SERVICE_ROLE_KEY="$(node <<'NODE'
const { createHmac } = require("node:crypto");
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const payload = [encode({ alg: "HS256", typ: "JWT" }), encode({ role: "service_role" })].join(".");
process.stdout.write(payload + "." + createHmac("sha256", process.env.RB_TEST_JWT_SECRET).update(payload).digest("base64url"));
NODE
)"
export SUPABASE_URL="http://127.0.0.1:55430"
export FIREBASE_AUTH_EMULATOR_HOST="127.0.0.1:9099"
export FIREBASE_ADMIN_PROJECT_ID="demo-resume-buddy"
export NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL="http://127.0.0.1:9099"
export NEXT_PUBLIC_FIREBASE_API_KEY="demo-key"
export NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN="demo-resume-buddy.firebaseapp.com"
export NEXT_PUBLIC_FIREBASE_PROJECT_ID="demo-resume-buddy"
export NEXT_PUBLIC_FIREBASE_APP_ID="1:123456789:web:abcdef0123456789"
export APP_URL="http://127.0.0.1:3100"

docker network create "$prefix" >/dev/null
docker run -d --name "$postgres_container" --network "$prefix" \
  -e POSTGRES_PASSWORD="$RB_TEST_DB_PASSWORD" postgres:16-alpine >/dev/null
for ((attempt=0; attempt<40; attempt++)); do
  if docker exec "$postgres_container" pg_isready -U postgres >/dev/null 2>&1; then break; fi
  sleep 1
done
docker exec "$postgres_container" psql -v ON_ERROR_STOP=1 -U postgres -c \
  'create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;'
for migration in supabase/migrations/*.sql; do
  docker exec -i "$postgres_container" psql -v ON_ERROR_STOP=1 -U postgres < "$migration"
done
docker run -d --name "$rest_container" --network "$prefix" -p 127.0.0.1:55431:3000 \
  -e PGRST_DB_URI="postgres://postgres:$RB_TEST_DB_PASSWORD@$postgres_container:5432/postgres" \
  -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$RB_TEST_JWT_SECRET" postgrest/postgrest:v13.0.8 >/dev/null
node tests/local/supabase-gateway.mjs &
gateway_pid=$!

cat > "$firebase_dir/firebase.json" <<'JSON'
{"emulators":{"auth":{"host":"127.0.0.1","port":9099},"ui":{"enabled":false}}}
JSON
(
  cd "$firebase_dir"
  exec npm exec --yes --package=firebase-tools -- firebase emulators:start --only auth --project demo-resume-buddy --config firebase.json
) &
firebase_pid=$!

for ((attempt=0; attempt<90; attempt++)); do
  if curl --silent --fail http://127.0.0.1:9099/ >/dev/null &&
    curl --silent --fail http://127.0.0.1:55430/rest/v1/ >/dev/null; then break; fi
  sleep 1
done
curl --silent --fail http://127.0.0.1:9099/ >/dev/null
curl --silent --fail http://127.0.0.1:55430/rest/v1/ >/dev/null

node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3100 &
server_pid=$!
wait "$server_pid"
