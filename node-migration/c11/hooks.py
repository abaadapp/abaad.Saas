#!/usr/bin/env python3
"""C11 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C11 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib
routes = pathlib.Path(__file__).resolve().parent.parent / 'server/start/routes.ts'
s = routes.read_text()
if 'routes_c11' not in s:
    routes.write_text(s + "\nimport './routes_c11.js'\n")
