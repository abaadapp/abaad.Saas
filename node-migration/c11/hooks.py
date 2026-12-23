#!/usr/bin/env python3
"""C11 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C11 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة.

1. server/start/routes.ts — استيرادُ routes_c11.
2. auto/params.mjs — ‎schema()‎ تُسند ‎cols = {}‎ قبل أن يعود الاستعلام، فيرى من يطلبها في الأثناء مخطّطًا فارغًا ويفقد أوّلُ
   مسارٍ بمعاملٍ بعضَ حالاته. تُملأ نسخةٌ محلّيّة ثمّ تُسند. (التعديلُ الدائم على الأداة لـC13)
"""
import pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
if str(root).startswith('/home/user'):
    sys.exit('هذه نسخةُ العمل لا نسخةُ الاختبار')

routes = root / 'server/start/routes.ts'
s = routes.read_text()
if 'routes_c11' not in s:
    routes.write_text(s + "\nimport './routes_c11.js'\n")

params = root / 'auto/params.mjs'
s = params.read_text()
OLD = """if (!cols) { cols = {}; for (const r of await q(`select table_name t, column_name c from information_schema.columns where table_schema='public'`)) (cols[r.t] ??= new Set()).add(r.c) }"""
NEW = """if (!cols) { const all = {}; for (const r of await q(`select table_name t, column_name c from information_schema.columns where table_schema='public'`)) (all[r.t] ??= new Set()).add(r.c); cols = all }"""
if NEW not in s:
    if s.count(OLD) != 1:
        sys.exit('auto/params.mjs تغيّر: راجع الإصلاح 2 في c11/hooks.py')
    params.write_text(s.replace(OLD, NEW))
