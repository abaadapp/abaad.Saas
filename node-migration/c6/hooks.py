#!/usr/bin/env python3
"""C6 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C6 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'server'
routes = root / 'start/routes.ts'
s = routes.read_text()
if 'routes_c6' not in s:
    s += "\nimport './routes_c6.js'\n"
routes.write_text(s)
