#!/usr/bin/env python3
"""Per file cut into method chunks: sum of chunk test counts == tests PHPUnit lists for the whole file."""
import glob, subprocess, sys, collections

out = sys.argv[1]
chunks = collections.defaultdict(int)
for p in glob.glob(f"{out}/junit-*.expected"):
    for line in open(p):
        flt, files, n = line.rstrip('\n').rsplit('|', 2)
        if flt:
            chunks[files] += int(n)
bad = 0
for f, got in chunks.items():
    whole = subprocess.run(['php', 'vendor/bin/phpunit', '--list-tests', f], capture_output=True, text=True).stdout
    want = sum(1 for l in whole.splitlines() if l.startswith(' - '))
    print(f"split file {f}: chunks={got} whole={want}")
    if got != want:
        print(f"::error::{f}: chunks run {got} tests, the file has {want}"); bad = 1
sys.exit(bad)
