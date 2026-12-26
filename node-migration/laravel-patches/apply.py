#!/usr/bin/env python3
"""تعديلات جهة Laravel التي تحتاجها تجارب التعايش (T4C) — تُطبَّق على النسخة المرجعيّة laravel-ref/ وحدها.

شيفرة Laravel في هذا الفرع تبقى مطابقةً لـmain (فتبقى المزامنة منه نظيفة)، وهذه التعديلات تُضاف
على نسخة العمل المعزولة عند كلّ إعداد:
  1. مسار /session/resume — Laravel هو من يُنشئ الجلسة ويهدمها؛ AdonisJS يحوّل إليه.
  2. مسار اختبار بطيء /__t4c/slow (بيئة local وبمفتاح T4C_TEST_ROUTES فقط).

حفظُ الجلسة بالدمج (SESSION_MERGE) ورفضُ معرّفٍ لم يُصدره الخادم صارا في Laravel نفسِه (#499)، فخرجا من هنا.

الاستعمال: python3 laravel-patches/apply.py   (من جذر node-migration؛ لا يكرّر ما طُبّق)
"""
import os, sys

here = os.path.dirname(os.path.abspath(__file__))
# الهدف: laravel-ref/ افتراضًا، أو مسارٌ يُعطى (حزمة app2 التي يبنيها GitHub Actions)
base = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(os.path.dirname(here), 'laravel-ref')
if not os.path.isfile(os.path.join(base, 'artisan')):
    sys.exit(base + ' غير موجود — شغّل setup.sh أوّلًا')


def edit(rel, fn):
    p = os.path.join(base, rel)
    s = open(p, encoding='utf-8').read()
    if 'T4C' in s:
        return print('already patched:', rel)
    open(p, 'w', encoding='utf-8').write(fn(s))
    print('patched:', rel)


def routes(s):
    return s + open(os.path.join(here, 'routes.append.php'), encoding='utf-8').read()


edit('routes/web.php', routes)
