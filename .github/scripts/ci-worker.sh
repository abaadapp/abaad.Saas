#!/usr/bin/env bash
# One worker: runs its list (ci-split.py format: `file` or `file<TAB>/regex/`).
# Plain files go in ONE `artisan test` call; each regex item is its own call with
# --filter. Before every call the number of tests PHPUnit says it will run
# (--list-tests, same args) is compared with the number the call executed (junit):
# a mismatch fails the worker. Exit code of any call != 0 fails the worker.
#   ci-worker.sh <grains-dir> <junit-prefix> <claims-dir>
set -uo pipefail
grains=$1 prefix=$2
rc=0 n=0

run() {  # run <filter-or-empty> files...
  local filter=$1; shift
  local args=("$@") fa=()
  [ -n "$filter" ] && fa=(--filter="$filter")
  n=$((n + 1))
  local expected
  expected=$(php vendor/bin/phpunit --list-tests ${fa[@]+"${fa[@]}"} "${args[@]}" | grep -c '^ - ')
  echo "[call $n] files=${#args[@]} filter='${filter}' expected=$expected"
  # a catch-all chunk with nothing to catch: PHPUnit would exit non-zero on "no tests"
  if [ "$expected" = 0 ] && [ -n "$filter" ]; then echo "[call $n] matches no test: skipped"; return; fi
  local t0=$SECONDS
  php artisan test --no-ansi --log-junit="${prefix}-$n.xml" ${fa[@]+"${fa[@]}"} "${args[@]}" || { echo "::error::call $n exited non-zero"; rc=1; }
  echo "[call $n] took $((SECONDS - t0))s (listing+run incl.)"
  local got
  got=$(python3 -c "import sys,xml.etree.ElementTree as E;r=E.parse(sys.argv[1]).getroot();s=r if r.tag=='testsuite' else r.find('testsuite');print(s.get('tests'))" "${prefix}-$n.xml" 2>/dev/null || echo missing)
  if [ "$got" != "$expected" ]; then
    echo "::error::call $n executed $got tests, PHPUnit lists $expected"; rc=1
  fi
}

# Shared queue: every worker walks the same sorted grains and claims one by an atomic mkdir.
# A grain holds one kind of entry (method chunk | plain files | the late file | DatabaseTruncation
# files), so one grain = one `artisan test` call. Order of the grains = order a worker meets them.
claims=$3
for g in "$grains"/g*.txt; do
  name=$(basename "$g" .txt)
  mkdir "$claims/$name" 2>/dev/null || continue
  files=()
  filter=""
  while IFS=$'\t' read -r file flt; do
    [ -n "$file" ] || continue
    files+=("$file"); [ -n "${flt:-}" ] && filter=$flt
  done < "$g"
  [ "${#files[@]}" -gt 0 ] || continue
  run "$filter" "${files[@]}"
done
exit $rc
