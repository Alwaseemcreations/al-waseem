#!/usr/bin/env bash
# Development only. Starts a fresh local Supabase (Postgres, Auth, PostgREST) and a
# test mailbox using Docker, applies the migrations and writes .env.local.
# Run npm install first. Needs Docker and Node. WARNING: it deletes the previous local database.
set -euo pipefail
cd "$(dirname "$0")/.."
SECRET=local-development-secret-at-least-32-characters
PW=postgres
docker rm -f pc-db pc-auth pc-rest pc-mail >/dev/null 2>&1 || true
[ -f .gateway.pid ] && kill "$(cat .gateway.pid)" 2>/dev/null || true

docker run -d --name pc-db -p 127.0.0.1:54322:5432 -e POSTGRES_PASSWORD=$PW -e JWT_SECRET=$SECRET \
  supabase/postgres:17.4.1.054 >/dev/null
sql() { docker exec -i -e PGPASSWORD=$PW pc-db psql -h 127.0.0.1 -v ON_ERROR_STOP=1 -q "$@"; }
for _ in $(seq 60); do sql -U supabase_admin -d postgres -c 'select 1' >/dev/null 2>&1 && break
  docker ps -q --filter name=pc-db | grep -q . || { docker logs pc-db | tail; exit 1; }; sleep 1; done
sql -U supabase_admin -d postgres -c "alter role authenticator password '$PW'; alter role supabase_auth_admin password '$PW'; alter role postgres password '$PW';"

docker run -d --name pc-mail --network host axllent/mailpit:latest >/dev/null
node scripts/gateway.mjs >/dev/null 2>&1 & echo $! > .gateway.pid
T=http://127.0.0.1:54321/templates
docker run -d --name pc-auth --network host \
  -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL=http://127.0.0.1:54321/auth/v1 \
  -e GOTRUE_DB_DRIVER=postgres -e GOTRUE_DB_DATABASE_URL="postgres://supabase_auth_admin:$PW@127.0.0.1:54322/postgres" \
  -e GOTRUE_SITE_URL=http://localhost:3000 -e GOTRUE_JWT_SECRET=$SECRET -e GOTRUE_JWT_AUD=authenticated \
  -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated -e GOTRUE_JWT_EXP=3600 \
  -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=false -e GOTRUE_PASSWORD_MIN_LENGTH=8 \
  -e GOTRUE_MFA_TOTP_ENROLL_ENABLED=true -e GOTRUE_MFA_TOTP_VERIFY_ENABLED=true \
  -e GOTRUE_SMTP_HOST=127.0.0.1 -e GOTRUE_SMTP_PORT=1025 -e GOTRUE_SMTP_ADMIN_EMAIL=challenge@example.org -e GOTRUE_SMTP_MAX_FREQUENCY=1s \
  -e GOTRUE_RATE_LIMIT_EMAIL_SENT=10000 \
  -e GOTRUE_MAILER_TEMPLATES_CONFIRMATION=$T/confirmation.html -e GOTRUE_MAILER_TEMPLATES_RECOVERY=$T/recovery.html \
  -e GOTRUE_MAILER_TEMPLATES_INVITE=$T/invite.html \
  supabase/gotrue:v2.177.0 >/dev/null
for _ in $(seq 60); do curl -sf http://127.0.0.1:9999/health >/dev/null && break; sleep 1; done

for f in supabase/migrations/*.sql; do echo "applying $f"; sql -U postgres -d postgres --single-transaction < "$f"; done
docker run -d --name pc-rest --network host -e PGRST_DB_URI="postgres://authenticator:$PW@127.0.0.1:54322/postgres" \
  -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET=$SECRET -e PGRST_SERVER_PORT=3001 \
  postgrest/postgrest:v12.2.3 >/dev/null

node -e '
const c=require("crypto"),b=(o)=>Buffer.from(JSON.stringify(o)).toString("base64url");
const t=(role)=>{const p=b({alg:"HS256",typ:"JWT"})+"."+b({role,iss:"supabase",iat:1700000000,exp:2200000000});return p+"."+c.createHmac("sha256",process.argv[1]).update(p).digest("base64url")};
const k=require("web-push").generateVAPIDKeys();
require("fs").writeFileSync(".env.local",`NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${t("anon")}
SUPABASE_SECRET_KEY=${t("service_role")}
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_VAPID_PUBLIC_KEY=${k.publicKey}
VAPID_PRIVATE_KEY=${k.privateKey}
VAPID_SUBJECT=mailto:challenge@example.org
CRON_SECRET=local-cron-secret-local-cron-secret
SMTP_HOST=127.0.0.1
SMTP_PORT=1025
EMAIL_FROM="Al Waseem Foundation <challenge@example.org>"
`)' "$SECRET"
echo "Ready. Mailbox: http://127.0.0.1:8025  Database: postgres://postgres:$PW@127.0.0.1:54322/postgres"
