#!/usr/bin/env python3
"""Suite guard for method-level splitting. For every file ci-split.py cut into chunks (per engine):
the tests PHPUnit lists for all its chunks together == what it lists for the whole file.
  ci-split-check.py <engine>...
"""
import importlib.util, os, subprocess, sys

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('ci_split', os.path.join(here, 'ci-split.py'))
src = open(os.path.join(here, 'ci-split.py')).read().replace('\nmain(sys.argv[1:])', '\n')
ns = {'__file__': os.path.join(here, 'ci-split.py'), '__name__': 'ci_split'}
exec(compile(src, 'ci-split.py', 'exec'), ns)


def count(args):
    out = subprocess.run(['php', 'vendor/bin/phpunit', '--list-tests', *args], capture_output=True, text=True).stdout
    return sum(1 for l in out.splitlines() if l.startswith(' - '))


bad = 0
for engine in sys.argv[1:]:
    files = ns['all_tests']()
    w = ns['weights_for'](engine, files)
    items, _ = ns['chunk_items'](engine, files, w)
    by = {}
    for it in items:
        if '\t' in it:
            f, flt = it.split('\t')
            by.setdefault(f, []).append(flt)
    for f, flts in sorted(by.items()):
        got = sum(count([f'--filter={x}', f]) for x in flts)
        want = count([f])
        print(f"{engine} split file {f}: {len(flts)} chunks run {got}, file has {want}")
        if got != want or want == 0:
            print(f"::error::{engine} {f}: chunks cover {got} of {want} tests"); bad = 1
sys.exit(bad)
