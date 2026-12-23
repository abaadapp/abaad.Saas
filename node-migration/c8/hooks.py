#!/usr/bin/env python3
"""C8 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C8 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib
routes = pathlib.Path(__file__).resolve().parent.parent / 'server/start/routes.ts'
s = routes.read_text()
if 'routes_c8' not in s:
    routes.write_text(s + "\nimport './routes_c8.js'\n")
