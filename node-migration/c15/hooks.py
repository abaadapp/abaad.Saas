#!/usr/bin/env python3
"""C15 — يطبّق على نسخة اختبارٍ سطرَ PROGRESS-C15 §8 (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib
p = pathlib.Path(__file__).resolve().parent.parent / 'server/start/routes.ts'
s = p.read_text()
if 'routes_c15' not in s: p.write_text(s + "\nimport './routes_c15.js'\n")
# خادمُ التطوير (vite) يردّ كلَّ نطاقٍ غير localhost بـ403؛ وورقتا البوّابة على نطاقها
v = pathlib.Path(__file__).resolve().parent.parent / 'server/vite.config.ts'
t = v.read_text()
if 'allowedHosts' not in t:
    v.write_text(t.replace('  resolve: {\n', '  server: { allowedHosts: true },\n  resolve: {\n', 1))
