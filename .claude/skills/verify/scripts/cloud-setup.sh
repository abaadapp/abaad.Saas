#!/usr/bin/env bash
# Prepares a Claude Code cloud session to run Abaad's Laravel + React checks. Idempotent, no secrets, no production.
#
#   bash .claude/skills/verify/scripts/cloud-setup.sh          # PHP 8.4, dependencies, .env, frontend build
#   bash .claude/skills/verify/scripts/cloud-setup.sh --pg     # the same, plus a private PostgreSQL 16 on 127.0.0.1:54340
#
# Why it exists: the cloud image has PHP 8.3 and composer.lock needs >= 8.4.1; sury/ondrej and fonts.bunny.net are blocked
# there. PHP comes from a pinned nixpkgs and the fonts from npm: the same sources, versions and /opt/abaad-harness
# folder as node-migration/deploy/cloud-bootstrap.sh (branch migration/integration), so the two scripts share one install.
# Ports and databases differ from the migration's (54329, 8000, 3333): the two can live on one machine.
set -euo pipefail
[ "$(uname -s)" = Linux ] && [ "$(id -u)" = 0 ] || { echo "Cloud session (Linux, root) only. On a laptop use the tools already installed."; exit 1; }
cd "$(git rev-parse --show-toplevel)"
[ -f artisan ] || { echo "No Laravel application at the root of this branch: use the Node checks (reference/commands.md)."; exit 1; }

NIXPKGS=https://releases.nixos.org/nixos/26.05/nixos-26.05.16219.d2459b10f99a/nixexprs.tar.xz   # pinned: PHP 8.4.29
FONTSOURCE=5.3.1
H=/opt/abaad-harness
PGPORT=54340
export PATH="/nix/var/nix/profiles/default/bin:$PATH"
mkdir -p "$H"

if [ ! -x "$H/php/bin/php" ] || [ ! -x "$H/composer/bin/composer" ]; then
  command -v nix-build >/dev/null || { echo "nix is not in this image: no allowed source of PHP 8.4"; exit 1; }
  nix-build "$NIXPKGS" -A php84 -o "$H/php" >/dev/null
  nix-build "$NIXPKGS" -A php84Packages.composer -o "$H/composer" >/dev/null
fi
export PATH="$H/php/bin:$H/composer/bin:$PATH"

[ -f vendor/autoload.php ] || composer install --prefer-dist --no-interaction --no-progress --quiet
if [ ! -f .env ]; then cp .env.example .env; php artisan key:generate --quiet; fi
[ -d node_modules ] || npm ci --no-audit --no-fund --silent

if [ ! -f public/build/manifest.json ]; then
  if [ ! -f "$H/fonts/cairo/package.json" ]; then
    d=$(mktemp -d)
    for f in tajawal cairo; do
      (cd "$d" && npm pack -s "@fontsource/$f@$FONTSOURCE" >/dev/null)
      mkdir -p "$H/fonts/$f" && tar -xzf "$d/fontsource-$f-$FONTSOURCE.tgz" -C "$H/fonts/$f" --strip-components=1
    done
    rm -rf "$d"
  fi
  # Answers fonts.bunny.net alone from those packages, during this build only.
  cat > "$H/bunny-verify.mjs" <<'JS'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
const DIR = join(import.meta.dirname, 'fonts')
const real = globalThis.fetch
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' ? input : (input.url ?? input))
  if (url.hostname !== 'fonts.bunny.net') return real(input, init)
  if (url.pathname !== '/css2') return new Response(readFileSync(join(DIR, ...url.pathname.split('/').filter((p) => p && p !== '..'))))
  const [family, axis] = url.searchParams.get('family').split(':wght@')
  const slug = family.toLowerCase().replace(/ /g, '-')
  let css = ''
  for (const subset of url.searchParams.get('subset').split(','))
    for (const w of axis.split(';')) {
      const src = readFileSync(join(DIR, slug, `${subset}-${w}.css`), 'utf8')
      css += `/* ${subset} */\n` + src.replace(/\/\*.*?\*\//g, '').replace(/,\s*url\([^)]*\.woff\)\s*format\('woff'\)/g, '').replaceAll('./files/', `https://fonts.bunny.net/${slug}/files/`)
    }
  return new Response(css, { headers: { 'content-type': 'text/css' } })
}
JS
  NODE_OPTIONS="--import $H/bunny-verify.mjs" npx vite build --logLevel warn
fi

if [ "${1:-}" = --pg ]; then
  B=/usr/lib/postgresql/16/bin
  [ -x "$B/initdb" ] || { echo "PostgreSQL 16 binaries are not in this image"; exit 1; }
  D=/var/lib/abaad-verify-pg
  if [ ! -f "$D/PG_VERSION" ]; then
    install -d -o postgres -g postgres "$D"
    runuser -u postgres -- "$B/initdb" -D "$D" -U abaad --auth=trust --encoding=UTF8 --locale=C >/dev/null
  fi
  # The same throwaway settings as the pg-shards job in .github/workflows/ci.yml.
  runuser -u postgres -- "$B/pg_ctl" -D "$D" status >/dev/null 2>&1 || runuser -u postgres -- "$B/pg_ctl" -D "$D" -w -l "$D/server.log" \
    -o "-p $PGPORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=$D -c max_locks_per_transaction=256 -c jit=off -c autovacuum=off -c fsync=off -c synchronous_commit=off -c full_page_writes=off" start >/dev/null
  psql -h 127.0.0.1 -p $PGPORT -U abaad -d postgres -Atc "select 1 from pg_database where datname='testing'" | grep -q 1 \
    || psql -h 127.0.0.1 -p $PGPORT -U abaad -d postgres -qc 'create database testing'
  echo "postgres: 127.0.0.1:$PGPORT, database testing"
fi
echo "ready: $(php -r 'echo "PHP ", PHP_VERSION;'), node $(node -v)"
