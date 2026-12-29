#!/usr/bin/env bash
# Prepares the comparison of Node with Laravel in a cloud session: both systems side by side on invented data, no way out to
# any provider. About three minutes the first time. Idempotent.
#
#   bash .claude/skills/verify/scripts/node-setup.sh [branch or commit]     default: origin/migration/integration
#
# A clone of its own (/home/abaad/work/verify), so nothing is written into this checkout or into a migration branch.
# It uses the migration's own tools: deploy/cloud-bootstrap.sh, setup.sh, servers.sh, run-all.sh. One slot: cluster 54329,
# Laravel 8000, Node 3333. Where another slot already runs on this machine, stop: node-migration/README.md has the way.
set -euo pipefail
[ "$(uname -s)" = Linux ] && [ "$(id -u)" = 0 ] || { echo "Cloud session (Linux, root) only."; exit 1; }
cd "$(git rev-parse --show-toplevel)"
REF=${1:-origin/migration/integration}; W=/home/abaad/work/verify
[ $# -gt 0 ] || git fetch -q origin migration/integration
C=$(git rev-parse --verify "$REF^{commit}")
git show "$C:node-migration/deploy/cloud-bootstrap.sh" > /tmp/abaad-bootstrap.sh && bash /tmp/abaad-bootstrap.sh | tail -1; rm -f /tmp/abaad-bootstrap.sh
# What some suites need and the image lacks: a clock that can be turned (c11), PDF readers (c9, c14, c15, c16)
[ -f /usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1 ] || { apt-get install -y -qq libfaketime > /dev/null 2>&1 || { apt-get update -qq; apt-get install -y -qq libfaketime > /dev/null; }; }
[ -x /home/abaad/venv/bin/python ] || { python3 -m venv /home/abaad/venv && /home/abaad/venv/bin/pip install -q pymupdf pypdf numpy pillow fonttools && chown -R abaad:abaad /home/abaad/venv; }
if [ ! -d "$W/.git" ]; then git clone -q --no-checkout "$PWD" "$W"; fi
git update-ref refs/heads/local/verify-node "$C"                 # the clone fetches a branch; never pushed
chown -R abaad:abaad "$W"
harness "cd $W && git fetch -q origin local/verify-node && git checkout -q --detach -f FETCH_HEAD"
# A database used before is thrown away: setup seeds a new one
harness "cd $W && [ -f node-migration/.slot ] && source node-migration/env.sh && \"\$PGBIN/pg_isready\" -h 127.0.0.1 -p 54329 -q && { bash node-migration/servers.sh stop-keep-db > /dev/null; \"\$PGBIN/psql\" -d postgres -qAtc \"select pg_terminate_backend(pid) from pg_stat_activity where datname like 'abaad_verify%'\" > /dev/null; for d in abaad_verify abaad_verify_clean abaad_verify_c13keep; do \"\$PGBIN/psql\" -d postgres -qAtc \"drop database if exists \$d\" 2> /dev/null; done; } || true"
harness "cd $W && export ABAAD_POC_DB=\${ABAAD_POC_DB:-abaad_verify} && setup > /tmp/abaad-node-setup.log 2>&1 || { tail -15 /tmp/abaad-node-setup.log; exit 1; }"
# setup writes files for this slot (route list, constants): kept in a local commit of the clone, so a suite is put back to them
harness "cd $W && git add -u && git -c user.name=verify -c user.email=verify@localhost commit -q --allow-empty -m 'local only: what setup wrote for this slot'"
# The clean copy every suite starts from (node-suites.sh)
harness "cd $W && source node-migration/env.sh && bash node-migration/servers.sh stop-keep-db > /dev/null; D=\$ABAAD_POC_DB; q() { \"\$PGBIN/psql\" -d postgres -v ON_ERROR_STOP=1 -qAtc \"\$1\"; }; q \"select pg_terminate_backend(pid) from pg_stat_activity where datname in ('\$D','\${D}_clean')\" > /dev/null; q \"drop database if exists \${D}_clean\" 2> /dev/null; q \"create database \${D}_clean template \$D\""
harness "cd $W && bash node-migration/servers.sh start | tail -1"
echo "ready at $(git rev-parse --short "$C"): python3 .claude/skills/verify/scripts/verify.py node <domain>"
echo "stop: harness 'cd $W && bash node-migration/servers.sh stop'"
