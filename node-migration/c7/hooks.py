#!/usr/bin/env python3
"""C7 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C7 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib
routes = pathlib.Path(__file__).resolve().parent.parent / 'server/start/routes.ts'
s = routes.read_text()
if 'routes_c7' not in s:
    routes.write_text(s + "\nimport './routes_c7.js'\n")
