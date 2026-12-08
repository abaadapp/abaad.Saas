#!/usr/bin/env python3
"""Split the PHP test files into CI shards (jobs) and workers (processes inside a job).

Greedy bin-packing by weight (seconds per file, from .github/ci-weights.json):
files sorted by weight desc, each goes to the currently lightest bin.
Deterministic: every job computes the same split from the same tree + weights.

A file heavier than SPLIT_OVER seconds is cut into method chunks (weights file
`_methods`), each chunk = "file<TAB>/::(m1|m2)(?: |$)/" run as its own `--filter`
invocation; one catch-all chunk (negative lookahead of every known method) keeps a
method that is NOT in the weights file from being lost. ci-run-workers.sh checks that
the chunks of a file list exactly as many tests as the file does.

Usage:
  ci-split.py plan   <engine> <shards> [--weights F]      print + verify whole plan (guard)
  ci-split.py shard  <engine> <shards> <shard> <workers> <outdir>
                      writes <outdir>/shard.txt and <outdir>/w<k>.txt, verifies the
                      workers' lists are exactly the shard's list (no loss, no duplicate)

Refresh weights: run CI with profile=true (workflow_dispatch), then
  python3 .github/scripts/ci-weights-from-junit.py <dir-with-junit-artifacts>
"""
import json, os, statistics, subprocess, sys

TRUNC_FLOOR = 3.5   # seconds per DatabaseTruncation file on SQLite (measured wall, not junit)
SPLIT_OVER = 45.0   # seconds; heavier files are split by method
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
WEIGHTS = os.path.join(ROOT, '.github', 'ci-weights.json')


def all_tests():
    out = []
    for base, _, files in os.walk(os.path.join(ROOT, 'tests')):
        for f in files:
            if f.endswith('Test.php'):
                out.append(os.path.relpath(os.path.join(base, f), ROOT))
    return sorted(out)


def methods_for(engine, path=WEIGHTS):
    if os.path.exists(path):
        return json.load(open(path)).get('_methods', {}).get(engine, {})
    return {}


def weights_for(engine, files, path=WEIGHTS):
    known = {}
    if os.path.exists(path):
        known = json.load(open(path)).get(engine, {})
    if not known:  # no measurement yet: file size is a fair proxy
        return {f: float(os.path.getsize(os.path.join(ROOT, f))) for f in files}
    med = statistics.median(known.values())
    w = {f: float(known.get(f, med)) for f in files}
    if engine == 'sqlite':
        # DatabaseTruncation empties every table in setUp, outside the testcase time junit reports:
        # 52 such files weighed 3.6s in junit and took 192s on the wall. Count them at their real cost.
        for f in files:
            if f in w and 'DatabaseTruncation' in open(os.path.join(ROOT, f), errors='ignore').read():
                w[f] = max(w[f], TRUNC_FLOOR)
    return w


def pack(items, weights, n):
    bins = [[] for _ in range(n)]
    load = [0.0] * n
    for f in sorted(items, key=lambda f: (-weights[f], f)):
        i = min(range(n), key=lambda i: (load[i], i))
        bins[i].append(f)
        load[i] += weights[f]
    return bins, load


def chunk_items(engine, files, w):
    """-> (items, weights): item = 'file' or 'file\\t/regex/'. Heavy files become method chunks."""
    methods = methods_for(engine)
    items, iw = [], {}
    for f in files:
        m = methods.get(f)
        if w[f] <= SPLIT_OVER or not m:
            items.append(f); iw[f] = w[f]
            continue
        k = max(2, int(-(-sum(m.values()) // SPLIT_OVER)))
        bins, load = pack(list(m), m, k)
        known = '|'.join(sorted(m))
        for i, (b, l) in enumerate(zip(bins, load)):
            if b:
                it = f"{f}\t/::(?:{'|'.join(sorted(b))})(?: |$)/"
                items.append(it); iw[it] = l
        it = f"{f}\t/::(?!(?:{known})(?: |$))/"  # anything the weights file has never seen
        items.append(it); iw[it] = 1.0
    return items, iw


def verify(parts, whole, label):
    flat = [f for p in parts for f in p]
    dup = sorted({f for f in flat if flat.count(f) > 1})
    lost = sorted(set(whole) - set(flat))
    extra = sorted(set(flat) - set(whole))
    if dup or lost or extra or len(flat) != len(whole):
        print(f"::error::{label}: duplicated={dup[:5]} lost={lost[:5]} extra={extra[:5]}")
        sys.exit(1)


def main(a):
    cmd, engine, shards = a[0], a[1], int(a[2])
    files = all_tests()
    w = weights_for(engine, files)
    items, iw = chunk_items(engine, files, w)
    sh, load = pack(items, iw, shards)
    verify(sh, items, f"{engine} shards")
    if cmd == 'plan':
        print(f"{engine}: {len(files)} files ({len(items)} items) in {shards} shards; load/shard (s): " + ' '.join(f"{x:.0f}" for x in load))
        return
    shard, workers, outdir = int(a[3]), int(a[4]), a[5]
    os.makedirs(outdir, exist_ok=True)
    mine = sh[shard]
    wk, wl = pack(mine, iw, workers)
    verify(wk, mine, f"{engine} shard {shard} workers")
    open(f"{outdir}/shard.txt", 'w').write('\n'.join(sorted(mine)) + '\n')
    for k, lst in enumerate(wk):
        lst = sorted(lst)  # alphabetical inside a worker, like the old whole-suite run (order-dependent tests)
        open(f"{outdir}/w{k}.txt", 'w').write('\n'.join(lst) + ('\n' if lst else ''))
    print(f"{engine} shard {shard}/{shards}: {len(mine)} items, est {sum(iw[f] for f in mine):.0f}; workers: "
          + ', '.join(f"w{k}={len(l)}f/{wl[k]:.0f}" for k, l in enumerate(wk)))


main(sys.argv[1:])
