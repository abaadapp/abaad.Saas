#!/usr/bin/env python3
"""C12 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C12 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'server'
routes = root / 'start/routes.ts'
s = routes.read_text()
if 'routes_c12' not in s:
    s += "\nawait import('./routes_c12.js')\n"
routes.write_text(s)
