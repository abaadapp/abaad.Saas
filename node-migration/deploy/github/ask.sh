#!/bin/bash
# سؤالُ الخادم من GitHub. KEY وKNOWN من البيئة، ولا تُطبع. وعنوانُ الخادم أوّلُ كلمةٍ في KNOWN، فيبقى سرًّا معه: السجلُّ يراه الناس.   bash ask.sh "<سطر>" [ملفّ]
set -euo pipefail
for v in KEY KNOWN; do [ -n "${!v:-}" ] || { echo "::error::$v is not set in the node-production environment" >&2; exit 1; }; done
HOST=${KNOWN%%[[:space:]]*}; [[ "$HOST" =~ ^[A-Za-z0-9][A-Za-z0-9.-]*$ ]] || { echo "::error::NODE_DEPLOY_KNOWN_HOSTS does not start with the name of the server" >&2; exit 1; }; [ -z "${GITHUB_ACTIONS:-}" ] || echo "::add-mask::$HOST" >&2
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; (umask 077; printf '%s\n' "$KEY" > "$T/key"; printf '%s\n' "$KNOWN" > "$T/known")
ssh -T -i "$T/key" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$T/known" -o ConnectTimeout=30 -o ServerAliveInterval=15 \
  "abaad-node-deploy@$HOST" "$1" < "${2:-/dev/null}"
