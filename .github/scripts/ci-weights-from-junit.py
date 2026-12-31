#!/usr/bin/env python3
"""Build/refresh .github/ci-weights.json from junit files.

  ci-weights-from-junit.py <engine> <dir holding the downloaded junit-<engine>-<n>/ artifact dirs>
Seconds per test FILE (sum of its testcases' time), merged into the engine's section.
Run CI via workflow_dispatch with profile=true, download the `junit-*` artifacts, run this, commit.
"""
import glob, json, os, re, sys, collections
import xml.etree.ElementTree as ET

engine, d = sys.argv[1], sys.argv[2]
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
path = os.path.join(root, '.github', 'ci-weights.json')
acc = collections.defaultdict(float)
meth = collections.defaultdict(lambda: collections.defaultdict(float))
for f in glob.glob(f"{d}/junit-{engine}-*/junit-*.xml"):
    for tc in ET.parse(f).getroot().iter('testcase'):
        m = re.search(r'(tests/.*Test\.php)$', tc.get('file', ''))
        if m:
            acc[m.group(1)] += float(tc.get('time', 0))
            meth[m.group(1)][tc.get('name').split(' with data set')[0]] += float(tc.get('time', 0))
if not acc:   # nothing read is not a measurement: writing it would empty the weights
    sys.exit(f"no testcase of tests/**/*Test.php under {d}/junit-{engine}-*/junit-*.xml: nothing written")
data = json.load(open(path)) if os.path.exists(path) else {}
data[engine] = {k: round(v, 2) for k, v in sorted(acc.items())}
# per-method weights only for files that will be split (ci-split.py SPLIT_OVER)
data.setdefault('_methods', {})[engine] = {f: {k: round(v, 2) for k, v in sorted(meth[f].items())} for f, t in acc.items() if t > 30}
json.dump(data, open(path, 'w'), indent=1, ensure_ascii=False, sort_keys=True)
print(f"{engine}: {len(acc)} files, total {sum(acc.values()):.0f}s")
