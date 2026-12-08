#!/usr/bin/env bash
# Runs one CI shard as N concurrent `php artisan test` workers.
#
#   ci-run-workers.sh <sqlite|pgsql> <shard> <shards> <workers>
#
# Workers pull from one shared queue of grains (see ci-split.py make_grains). Each worker has:
# own copy of the tree (storage/, public/, base_path() writes cannot collide),
# its own TMPDIR, and its own database (SQLite: phpunit.xml's :memory: is already
# per-process; PostgreSQL: testing_w<k> cloned from the migrated `testing`).
# Every worker's exit code is checked; any failure fails the step. A worker with
# an empty list is skipped, never run bare (bare `artisan test` = whole suite).
set -uo pipefail

engine=$1 shard=$2 shards=$3 workers=$4
root=$(pwd)
work=${RUNNER_TEMP:-/tmp}/ci-workers
out=$work/out
rm -rf "$work"; mkdir -p "$out"

python3 .github/scripts/ci-split.py shard "$engine" "$shards" "$shard" "$workers" "$out" || exit 1

if [ "$engine" = pgsql ]; then
  export PGPASSWORD=${DB_PASSWORD:-secret}
  psql_() { psql -h "${DB_HOST:-127.0.0.1}" -U "${DB_USERNAME:-abaad}" -v ON_ERROR_STOP=1 "$@"; }
  for k in $(seq 0 $((workers - 1))); do
    db=testing_w$k
    # clone of the already-migrated `testing` (the "migrations work on PG" step ran on it)
    psql_ -d postgres -c "CREATE DATABASE $db TEMPLATE testing" || exit 1
    psql_ -d postgres -c "ALTER DATABASE $db SET jit = off" || exit 1
    [ "$(psql_ -d "$db" -Atc 'show jit')" = off ] || { echo "::error::JIT not off in $db"; exit 1; }
    # PostgreSQL sequences survive rollbacks, so in the old whole-suite run the shop ids were far
    # past 5 by the time most tests ran; config/storefront.php gives business id 5 special rules
    # (English-only checkout, RIBBON). A fresh worker DB would hand id 5 to an unrelated test's
    # shop just by landing it early. Start the ids where a long run would have them.
    psql_ -d "$db" -c "SELECT setval(pg_get_serial_sequence('businesses','id'), 1000)" >/dev/null || exit 1
  done
fi

pids=() ks=()
grains=$(cd "$out/grains" && pwd); mkdir -p "$out/claims"; claims=$(cd "$out/claims" && pwd)
for k in $(seq 0 $((workers - 1))); do
  if [ "$k" -eq 0 ]; then
    dir=$root
  else
    dir=$work/tree$k
    rsync -a --exclude=node_modules --exclude=.git ./ "$dir/"
  fi
  mkdir -p "$work/tmp$k"
  (
    cd "$dir" || exit 97
    export TMPDIR=$work/tmp$k
    [ "$engine" = pgsql ] && export DB_DATABASE=testing_w$k
    exec bash "$root/.github/scripts/ci-worker.sh" "$grains" "$out/junit-$k" "$claims"
  ) > "$out/w$k.log" 2>&1 &
  pids+=($!); ks+=("$k")
  echo "worker $k started"
done

[ "${#pids[@]}" -gt 0 ] || { echo "::error::no worker had any file"; exit 1; }

fail=0
for i in "${!pids[@]}"; do
  k=${ks[$i]}
  wait "${pids[$i]}"; rc=$?
  echo "::group::worker $k exit=$rc"
  if [ "$rc" -ne 0 ]; then
    fail=1
    echo "::error::worker $k failed (exit $rc)"
    grep -E '^\[call|::error' "$out/w$k.log"
    tail -n 300 "$out/w$k.log"
  else
    grep -E '^\[call .*(took|files=)' "$out/w$k.log"
    tail -n 6 "$out/w$k.log"
  fi
  echo "::endgroup::"
done

# every queue entry was claimed (a dead worker must not silently drop work)
[ "$(ls "$out/claims" | wc -l)" -eq "$(ls "$out/grains" | wc -l)" ] || { echo "::error::unclaimed queue entries"; fail=1; }
python3 .github/scripts/ci-junit-count.py "$out" "${GITHUB_STEP_SUMMARY:-/dev/null}" || fail=1
cp -r "$out" "$root/ci-out" 2>/dev/null || true
exit $fail
