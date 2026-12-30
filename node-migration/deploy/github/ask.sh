#!/bin/bash
# سؤالُ الخادم من GitHub. KEY وKNOWN وHOST من البيئة، ولا تُطبع.   bash ask.sh "<سطر>" [ملفّ]
set -euo pipefail
for v in KEY KNOWN HOST; do [ -n "${!v:-}" ] || { echo "::error::$v is not set in the node-production environment" >&2; exit 1; }; done
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; (umask 077; printf '%s\n' "$KEY" > "$T/key"; printf '%s\n' "$KNOWN" > "$T/known")
ssh -T -i "$T/key" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$T/known" -o ConnectTimeout=30 -o ServerAliveInterval=15 \
  "abaad-node-deploy@$HOST" "$1" < "${2:-/dev/null}"
