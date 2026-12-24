#!/usr/bin/env python3
"""تعديلات جهة Laravel التي تحتاجها تجارب التعايش (T4C) — تُطبَّق على النسخة المرجعيّة laravel-ref/ وحدها.

شيفرة Laravel في هذا الفرع تبقى مطابقةً لـmain (فتبقى المزامنة منه نظيفة)، وهذه التعديلات تُضاف
على نسخة العمل المعزولة عند كلّ إعداد:
  1. MergingDatabaseSessionHandler — حفظ الجلسة بالدمج تحت قفل الصفّ، يُفعَّل بـSESSION_MERGE=1.
  2. RejectUnknownSessionId — رفض معرّف جلسة لم يُصدره الخادم.
  3. مسار /session/resume — Laravel هو من يُنشئ الجلسة ويهدمها؛ AdonisJS يحوّل إليه.
  4. مسار اختبار بطيء /__t4c/slow (بيئة local وبمفتاح T4C_TEST_ROUTES فقط).

الاستعمال: python3 laravel-patches/apply.py   (من جذر node-migration؛ لا يكرّر ما طُبّق)
"""
import os, shutil, sys

here = os.path.dirname(os.path.abspath(__file__))
# الهدف: laravel-ref/ افتراضًا، أو مسارٌ يُعطى (حزمة app2 التي يبنيها GitHub Actions)
base = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(os.path.dirname(here), 'laravel-ref')
if not os.path.isfile(os.path.join(base, 'artisan')):
    sys.exit(base + ' غير موجود — شغّل setup.sh أوّلًا')

for rel in ['app/Support/Session/MergingDatabaseSessionHandler.php', 'app/Http/Middleware/RejectUnknownSessionId.php']:
    os.makedirs(os.path.dirname(os.path.join(base, rel)), exist_ok=True)
    shutil.copyfile(os.path.join(here, rel), os.path.join(base, rel))


def edit(rel, fn):
    p = os.path.join(base, rel)
    s = open(p, encoding='utf-8').read()
    if 'T4C' in s:
        return print('already patched:', rel)
    open(p, 'w', encoding='utf-8').write(fn(s))
    print('patched:', rel)


def once(s, anchor):
    assert s.count(anchor) == 1, 'anchor not found exactly once: ' + anchor[:60]
    return anchor


def provider(s):
    block = '''
        // T4C (تجربة Node): حفظ الجلسة بالدمج تحت قفل الصفّ — انظر MergingDatabaseSessionHandler.
        // يُسجَّل بعد معالج main (OwnerCheckedDatabaseSessionHandler) كي يكون هو المعتمد حين يُفعَّل.
        if (env('SESSION_MERGE')) {
            \\Illuminate\\Support\\Facades\\Session::extend('database', function ($app) {
                return new \\App\\Support\\Session\\MergingDatabaseSessionHandler(
                    $app['db']->connection($app['config']['session.connection']),
                    $app['config']['session.table'],
                    $app['config']['session.lifetime'],
                    $app,
                );
            });
        }
'''
    i = s.find('OwnerCheckedDatabaseSessionHandler(')
    if i >= 0:
        end = ')));\n'
        j = s.index(end, i) + len(end)
        return s[:j] + block + s[j:]
    o = once(s, "    public function boot(): void\n    {\n")
    return s.replace(o, o + block)


def bootstrap(s):
    o = once(s, "        $middleware->web(append: [\n")
    s = s.replace(o, o + "            \\App\\Http\\Middleware\\RejectUnknownSessionId::class, // T4C\n")
    o = once(s, "        $middleware->redirectGuestsTo(fn () => route('login'));\n")
    # auth له أولويّة فيسبق ما لا أولويّة له؛ الوسيط يوضع بعد StartSession مباشرةً كي يعمل قبل auth
    return s.replace(o, "        $middleware->appendToPriorityList(\\Illuminate\\Session\\Middleware\\StartSession::class, \\App\\Http\\Middleware\\RejectUnknownSessionId::class); // T4C\n" + o)


def routes(s):
    return s + open(os.path.join(here, 'routes.append.php'), encoding='utf-8').read()


edit('app/Providers/AppServiceProvider.php', provider)
edit('bootstrap/app.php', bootstrap)
edit('routes/web.php', routes)


def paymob(s):
    # عنوانُ Paymob ثابتٌ في Laravel لا إعداد: في مرجع الاختبار منفذٌ مغلق، وبديلُ C6 يضع عنوانه مكانه ويعيده. لا اتّصالَ بالمزوّد الحقيقيّ
    return s.replace(once(s, "public const BASE = 'https://oman.paymob.com';"), "public const BASE = 'http://127.0.0.1:9'; // T4C: مرجع الاختبار")


edit('app/Support/Store/Paymob.php', paymob)
