#!/usr/bin/env bash
# The types of the server in a clean copy: AdonisJS writes some of them itself, and asks for settings to do it. All invented.
set -euo pipefail; cd "$(dirname "${BASH_SOURCE[0]}")/../server"; D=$(mktemp -d); sed -e 's/^APP_KEY=.*/APP_KEY=base64:MDEyMzQ1Njc4OTAxMjM0NTY3ODkwMTIzNDU2Nzg5MDE=/' -e 's/^DB_PASSWORD=.*/DB_PASSWORD=x/' -e 's#^APP_URL=.*#APP_URL=http://127.0.0.1:1#' ../deploy/standalone/laravel.env.example > "$D/env"
env NODE_ENV=development PORT=1 HOST=127.0.0.1 LOG_LEVEL=info APP_KEY=0123456789012345678901234567890123 APP_URL=http://127.0.0.1:1 SESSION_DRIVER=cookie DB_DATABASE=x ABAAD_LARAVEL_ENV="$D/env" ABAAD_DATA_DIR=.. node ace codegen > "$D/log" 2>&1 || { tail -20 "$D/log"; exit 1; }; rm -rf "$D"
npx tsc --noEmit
