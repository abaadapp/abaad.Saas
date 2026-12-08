#!/usr/bin/env python3
"""Sum tests/failures/errors from every junit-*.xml in a dir; fail if a worker wrote none."""
import glob, sys, xml.etree.ElementTree as ET

d, summary = sys.argv[1], sys.argv[2]
tot = dict(tests=0, assertions=0, failures=0, errors=0, skipped=0)
files = sorted(glob.glob(f"{d}/junit-*.xml"))
if not files:
    print("::error::no junit files written"); sys.exit(1)
for f in files:
    r = ET.parse(f).getroot()
    s = r if r.tag == 'testsuite' else r.find('testsuite')
    for k in tot:
        tot[k] += int(s.get(k, 0) or 0)
line = "executed: " + ' '.join(f"{k}={v}" for k, v in tot.items()) + f" (workers={len(files)})"
print(line)
open(summary, 'a').write(f"- {line}\n")
sys.exit(1 if tot['failures'] or tot['errors'] else 0)
