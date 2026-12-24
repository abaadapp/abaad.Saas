#!/bin/bash
# Prepares a Claude Code cloud sandbox (Ubuntu 24.04, root) to run the isolated harness in node-migration/. Idempotent, no secrets.
#
#   sudo bash node-migration/deploy/cloud-bootstrap.sh      # install what is missing
#   harness '<shell command>'                              # run a command as the unprivileged user with the right PATH/proxy/CA
#
# Installs only from hosts the default cloud network policy allows (*.nixos.org, registry.npmjs.org, nodejs.org, *.ubuntu.com).
# packages.sury.org, ppa.launchpadcontent.net, apt.postgresql.org, getcomposer.org and fonts.bunny.net are blocked there.
# Measurements and the reasons behind each step: node-migration/docs/CLOUD-TRIAL-2026-12-23.md
set -euo pipefail
[ "$(uname -s)" = Linux ] || { echo "Linux cloud sandbox only"; exit 1; }
[ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }

NIXPKGS=https://releases.nixos.org/nixos/26.05/nixos-26.05.16219.d2459b10f99a/nixexprs.tar.xz   # pinned: PHP 8.4.29, ICU 73.2
FONTSOURCE=5.3.1
NODE_VERSION=v24.24.0
H=/opt/abaad-harness
HUSER=abaad
export PATH="/nix/var/nix/profiles/default/bin:$PATH"
mkdir -p "$H"

# 1) PHP 8.4 (every extension the harness needs is in the nixpkgs default set) + Composer
if [ ! -x "$H/php/bin/php" ] || [ ! -x "$H/composer/bin/composer" ]; then
  command -v nix-build >/dev/null || { echo "nix is not in this image: no allowed source of PHP 8.4"; exit 1; }
  nix-build "$NIXPKGS" -A php84 -o "$H/php" >/dev/null
  nix-build "$NIXPKGS" -A php84Packages.composer -o "$H/composer" >/dev/null
fi
for e in pdo_pgsql pgsql mbstring intl bcmath gd zip xml curl sqlite3; do
  "$H/php/bin/php" -r "exit(extension_loaded('$e') ? 0 : 1);" || { echo "PHP extension missing: $e"; exit 1; }
done

# 2) PostgreSQL 16 binaries (the image has them; the private cluster is created by setup.sh)
[ -x /usr/lib/postgresql/16/bin/initdb ] || { apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq postgresql-16 >/dev/null; }

# 3) Node >= 24 (the image has /opt/node24 but puts Node 22 first in PATH)
if [ -x /opt/node24/bin/node ]; then ln -sfn /opt/node24 "$H/node"
elif [ ! -x "$H/node/bin/node" ]; then
  t="node-$NODE_VERSION-linux-x64.tar.xz"; d=$(mktemp -d)
  curl -fsSL -o "$d/$t" "https://nodejs.org/dist/$NODE_VERSION/$t"
  curl -fsSL -o "$d/SHASUMS256.txt" "https://nodejs.org/dist/$NODE_VERSION/SHASUMS256.txt"
  (cd "$d" && grep " $t\$" SHASUMS256.txt | sha256sum -c --quiet)
  mkdir -p "$H/node" && tar -xJf "$d/$t" -C "$H/node" --strip-components=1; rm -rf "$d"
fi

# 4) Unprivileged user: initdb refuses to run as root
id "$HUSER" >/dev/null 2>&1 || useradd -m -s /bin/bash "$HUSER"
install -d -o "$HUSER" -g "$HUSER" "/home/$HUSER/work"

# 5) Laravel's Vite build downloads Tajawal/Cairo from fonts.bunny.net (blocked). Serve the same families from the
#    @fontsource npm packages, for that one host and only while setup.sh runs (see `harness` below). No app file changes.
if [ ! -f "$H/fonts/cairo/package.json" ]; then
  rm -rf "$H/fonts"; d=$(mktemp -d)
  for f in tajawal cairo; do
    (cd "$d" && "$H/node/bin/node" "$H/node/bin/npm" pack -s "@fontsource/$f@$FONTSOURCE" >/dev/null)
    mkdir -p "$H/fonts/$f" && tar -xzf "$d/fontsource-$f-$FONTSOURCE.tgz" -C "$H/fonts/$f" --strip-components=1
  done; rm -rf "$d"
fi
cat > "$H/bunny-local.mjs" <<'EOF'
// Answers fetch() for https://fonts.bunny.net from local @fontsource packages; every other URL goes through untouched.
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
EOF
chmod -R a+rX "$H"

# 6) `harness`: run a command as the unprivileged user. Proxy settings are read from the caller on every call because the
#    sandbox proxy port changes between sessions; the CA comes from the system store (/root is not readable by that user).
cat > /usr/local/bin/harness <<EOF
#!/bin/bash
# harness '<command>'   e.g.  harness 'cd ~/work/slot1 && bash node-migration/run-all.sh'
CA=/etc/ssl/certs/ca-certificates.crt
exec runuser -u $HUSER -- env -i HOME=/home/$HUSER USER=$HUSER LOGNAME=$HUSER SHELL=/bin/bash LANG=C.UTF-8 TZ=UTC \\
  PATH=$H/php/bin:$H/composer/bin:$H/node/bin:/usr/lib/postgresql/16/bin:/usr/local/bin:/usr/bin:/bin \\
  HTTPS_PROXY="\${HTTPS_PROXY:-}" https_proxy="\${HTTPS_PROXY:-}" NO_PROXY="\${NO_PROXY:-}" no_proxy="\${NO_PROXY:-}" \\
  npm_config_https_proxy="\${HTTPS_PROXY:-}" SSL_CERT_FILE=\$CA NODE_EXTRA_CA_CERTS=\$CA CURL_CA_BUNDLE=\$CA GIT_SSL_CAINFO=\$CA \\
  bash -c 'setup() { NODE_OPTIONS="--import $H/bunny-local.mjs" bash node-migration/setup.sh; }; cd ~; '"\$1"
EOF
chmod 755 /usr/local/bin/harness
runuser -u "$HUSER" -- git config --global --get-all safe.directory 2>/dev/null | grep -qx '\*' || runuser -l "$HUSER" -c 'git config --global --add safe.directory "*"'

harness 'php -r "echo \"php \", PHP_VERSION, \" icu \", INTL_ICU_VERSION, PHP_EOL;"; echo "node $(node -v)"; composer --version 2>/dev/null | head -1; postgres --version'
echo "ready: harness 'git clone -q <checkout> work/slot1; cd work/slot1; export ABAAD_POC_DB=abaad_cloud; setup'"
