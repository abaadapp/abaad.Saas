#!/usr/bin/env bash
# One worker: runs its list (ci-split.py format: `file` or `file<TAB>/regex/`).
# Plain files go in ONE `artisan test` call; each regex item is its own call with
# --filter. Before every call the number of tests PHPUnit says it will run
# (--list-tests, same args) is compared with the number the call executed (junit):
# a mismatch fails the worker. Exit code of any call != 0 fails the worker.
#   ci-worker.sh <list> <junit-prefix>
set -uo pipefail
list=$1 prefix=$2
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

plain=() trunc=() late=()
while IFS=$'\t' read -r file filter; do
  [ -n "$file" ] || continue
  if [ -n "${filter:-}" ]; then run "$filter" "$file"
  # Files using DatabaseTruncation empty every table and (on PostgreSQL) restart the id counters, so any
  # test after them in the same database sees ids from 1 and a fresh heap. The old whole-suite run was
  # exposed to that by alphabet; here they run LAST in each worker so they can only disturb each other.
  elif grep -qxF "$file" .github/ci-late.txt; then late+=("$file")
  elif grep -q 'DatabaseTruncation' "$file"; then trunc+=("$file")
  else plain+=("$file"); fi
done < "$list"
[ "${#plain[@]}" -eq 0 ] || run "" "${plain[@]}"
[ "${#late[@]}" -eq 0 ] || run "" "${late[@]}"
[ "${#trunc[@]}" -eq 0 ] || run "" "${trunc[@]}"
exit $rc
