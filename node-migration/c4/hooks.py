#!/usr/bin/env python3
"""C4 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C4 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'server'
routes = root / 'start/routes.ts'
s = routes.read_text()
s = s.replace("router.get('/admin/branches', [T4Controller, 'branches'])\n", '').replace("router.put('/admin/branches/:id', [T4Controller, 'branchUpdate'])\n", '')
if "routes_c4" not in s:
    s += "\nimport './routes_c4.js'\n"
routes.write_text(s)
