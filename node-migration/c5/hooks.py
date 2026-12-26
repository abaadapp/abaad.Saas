#!/usr/bin/env python3
"""C5 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C5 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'server'
routes = root / 'start/routes.ts'
s = routes.read_text()
s = s.replace("router.post('/pos/checkout', [T3Controller, 'checkout'])\n", '').replace("router.put('/pos/orders/:number/items/:item', [T3dController, 'returnLinePos'])\n", '')
# لا يبقى مستوردٌ بلا استعمال: ‎`npm run build`‎ يرفضه (t5lang)
import re
for name in ('T3Controller', 'T3dController'):
    if len(re.findall(rf'\b{name}\b', s)) == 1: s = re.sub(rf'^const {name} = .*\n', '', s, flags=re.M)
if 'routes_c5' not in s:
    s += "\nimport './routes_c5.js'\n"
routes.write_text(s)
# C15 ‏pcre.ts: ‎`["\\[]`‎ — القوسُ المهرَّبُ آخرَ الصنف حُسب بدايتَه فلم يُغلق، فـLiveStamp::writtenTable لا يطابق أبدًا ولا يُختم المتجرُ بعد ورقة (PROGRESS §7)
pcre = root / 'app/pdf/runtime/pcre.ts'
if pcre.exists():
    pcre.write_text(pcre.read_text().replace("!/\\[\\^?$/.test(out)) cls = false", "!/(?<!\\\\)\\[\\^?$/.test(out)) cls = false"))
