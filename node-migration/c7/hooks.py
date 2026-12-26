#!/usr/bin/env python3
"""C7 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C7 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib
routes = pathlib.Path(__file__).resolve().parent.parent / 'server/start/routes.ts'
s = routes.read_text()
if 'routes_c7' not in s:
    routes.write_text(s + "\nimport './routes_c7.js'\n")
# الخطوةُ في آخر run-all: بذورُها تُضيف إلى القاعدة ما لا تتوقّعه الخطواتُ قبلها
run = routes.parent.parent.parent / 'run-all.sh'
r = run.read_text()
if 'c7/run.sh' not in r and 'c13/suite.sh' not in r:   # c13/suite.sh يشغّلها أصلًا
    at = 'if wanted manifest; then'
    assert at in r
    run.write_text(r.replace(at, '[ -f c7/run.sh ] && step c7 - bash c7/run.sh\n' + at, 1))
