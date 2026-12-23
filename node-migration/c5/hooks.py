#!/usr/bin/env python3
"""C5 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C5 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'server'
routes = root / 'start/routes.ts'
s = routes.read_text()
s = s.replace("router.post('/pos/checkout', [T3Controller, 'checkout'])\n", '').replace("router.put('/pos/orders/:number/items/:item', [T3dController, 'returnLinePos'])\n", '')
if 'routes_c5' not in s:
    s += "\nimport './routes_c5.js'\n"
routes.write_text(s)
