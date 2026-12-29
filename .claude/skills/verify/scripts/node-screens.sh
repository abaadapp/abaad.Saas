#!/usr/bin/env bash
# Node with the built screens, the way production serves them: 127.0.0.1:3334, on the comparison's database.
#   node-screens.sh start | stop          (after node-setup.sh; not while a comparison runs, it drops that database)
# Why not 3333: `ace serve` always starts Vite's development server, which loads two copies of React here; every screen
# with a hook then shows «تعذّر عرض هذه الشاشة». The built files do not have that fault.
set -euo pipefail
PIDF=/home/abaad/work/verify/node-migration/results/screens.pid
stop() { [ -f "$PIDF" ] || return 0; p=$(cat "$PIDF"); if grep -aqs 'bin/server.ts' "/proc/$p/cmdline"; then kill "$p"; sleep 1; fi; rm -f "$PIDF"; }
case "${1:-}" in
  stop) stop; echo stopped ;;
  start)
    stop
    harness 'bash -s' <<'IN'
cd /home/abaad/work/verify && source node-migration/env.sh || exit 1
cd node-migration/server; [ -f public/assets/.vite/manifest.json ] || { echo "no built screens: run node-setup.sh"; exit 1; }
NODE_ENV=production PORT=3334 T4_SESSION_OWNER=laravel nohup node --import=@poppinss/ts-exec bin/server.ts > ../results/screens.log 2>&1 < /dev/null &
echo $! > ../results/screens.pid
for _ in $(seq 1 40); do curl -s -m 3 -o /dev/null http://127.0.0.1:3334/login && { echo "ready at http://127.0.0.1:3334"; exit 0; }; sleep 1; done
tail -5 ../results/screens.log; exit 1
IN
    ;;
  *) echo "usage: node-screens.sh start|stop"; exit 2 ;;
esac
