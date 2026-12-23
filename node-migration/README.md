# مسار تحويل أبعاد إلى Node.js + TypeScript + AdonisJS

هذا المجلّد هو كلّ ما يخصّ التحويل داخل الفرع الطويل الأمد `migration/nodejs`.
`main` يبقى فرع نظام الإنتاج الحاليّ (Laravel)، ولا ينتقل شيءٌ من هنا إليه إلّا بعد اكتمال الاختبارات الشاملة واعتماد المالك الصريح لخطّة الانتقال.

## القواعد

1. **كود Laravel في هذا الفرع مطابقٌ لـ`main` دائمًا.** لا يُعدَّل ملفٌّ خارج `node-migration/`. ما يحتاجه التحويل من Laravel (معالج الجلسة الدامج، مسار `/session/resume`) محفوظٌ رقعًا في `laravel-patches/` تُطبَّق على نسخة العمل المعزولة وحدها.
2. **لا نشر.** الدفع إلى هذا الفرع لا يشغّل أيّ سير عمل: `main-gate.yml` على `push` إلى `main` فقط، و`deploy-main.yml` على اكتمال Main Gate لفرع `main` فقط. طلب دمجٍ **إلى** هذا الفرع يشغّل اختبارات `ci.yml` فقط.
3. **بيئة معزولة وبيانات اصطناعيّة.** قاعدة PostgreSQL محلّيّة على `127.0.0.1:54329`، مفاتيح تشفير وكلمات مرور تُولَّد محلّيًّا، التكاملات كلّها مطفأة، ولا اتّصال بالإنتاج.
4. **لا أسرار في المستودع.** `.gitignore` هنا يستثني `secrets/` و`pg-data/` و`laravel-ref/` و`runtime/` و`results/` و`node_modules` وملفّات `.env`.
5. **التوقّف عند أيّ مشكلة أمنيّة أو اختلاف ماليّ غير مفسَّر.**
6. خطأٌ يُكتشف في Laravel يوثَّق ولا يُنقل ولا يُصلح هنا؛ إصلاحه طلبُ دمجٍ مستقلّ إلى `main` بموافقة المالك.
7. **الاستثناء الوحيد خارج `node-migration/`:** ملفّا `.github/workflows/node-migration.yml` (CI مستقلّ للتحقّق من Node.js) و`app2-build.yml` (يبني حزمة app2 ولا ينشر). اختبارات فقط: بلا أسرار، بلا نشر، ولا يعمل إلّا على هذا الفرع وطلبات الدمج إليه.

## البنية

| المسار | ما فيه |
|---|---|
| `server/` | تطبيق AdonisJS 7. الواجهة ليست منسوخة: `server/resources/{js,css,fonts}` و`server/public/{fonts,brand}` روابط رمزيّة إلى ملفّات المستودع نفسها (React + Inertia + Ziggy كما هي). |
| `server/app/t4/` | قراءة جلسة Laravel وكعكاتها، الصلاحيات، عزل المتجر والفرع، الخصائص المشتركة. |
| `server/app/t2/` | حفظ المصروف وقيده. |
| `server/app/t3/` | بيعة الصندوق: `money.ts` (حساب المال بالبيسة مطابقًا لـPHP) و`loyalty.ts` (عرض الاستبدال بأعداد صحيحة) و`sale.ts`. |
| `t4/` `t4b/` `t4c/` `t2/` `t3/` `t3b/` | لكلّ تجربة: `seed.php` (بيانات اصطناعيّة)، `oracle.php` (ثوابت ومتّجهات تُولَّد من Laravel نفسه)، `run.mjs` (المقارنة). |
| `laravel-patches/` | رقع نسخة Laravel المعزولة + `apply.py` (يُعاد تطبيقه بأمان). |
| `reports/` | تقارير T0 و T2 و T3 و T3B و T3C و T4 و T4B و T4C ونتائجها الخام (`reports/results/`). |
| `docs/` | خطّة `app2.abaadapp.om` والفروق الموثَّقة مع Laravel. |
| `env.sh` `setup.sh` `servers.sh` `run-all.sh` | البيئة، البناء من الصفر، تشغيل الخوادم، إعادة كلّ الاختبارات. |

يُنشأ عند التشغيل ولا يُودَع: `laravel-ref/` (نسخة `git archive HEAD` من هذا الفرع + الرقع)، `pg-data/`، `secrets/`، `results/`، `runtime/` (اختياريّ: Node محلّيّ للمجلّد).

## التشغيل

المتطلّبات على الجهاز (لا يثبّت السكربت شيئًا على مستوى النظام): PHP 8.4 + Composer، PostgreSQL (أدواته في `PATH` أو `PGBIN`)، Node 24+ (أو نسخة داخل `runtime/`).

```bash
bash node-migration/setup.sh          # مرّةً: أسرار محلّيّة، قاعدة، نسخة Laravel + الرقع، بناء الواجهتين، البذور والثوابت
bash node-migration/servers.sh start  # PostgreSQL 54329 + Laravel 127.0.0.1:8000 + AdonisJS 127.0.0.1:3333
bash node-migration/run-all.sh        # كلّ الاختبارات؛ سطرٌ لكلّ تجربة، ويخرج بـ1 إن خالف أيّها المتوقَّع
bash node-migration/servers.sh stop   # يوقف ما شُغّل من هذا المجلّد فقط
```

- اسم القاعدة: `ABAAD_POC_DB` (الافتراضيّ `abaad_poc_t4`)، ومنفذا الخادمين `ABAAD_LARAVEL_PORT` (8000) و`ABAAD_NODE_PORT` (3333) — كلّها تُصدَّر من `env.sh`.
- `ace serve` لا يعيد التحميل: بعد أيّ تعديل في `server/` شغّل `servers.sh restart-node`.
- الخوادم تستمع على `127.0.0.1` فقط.
- **ملفّ الترجمة جزءٌ من البناء** (كان `t5/data/en.json` مولَّدًا غير مُودَع فيردّ Node 500 لكلّ صفحة إنجليزيّة على جهاز نظيف — سبب فشل T4C على CI): `server/scripts/prepare-lang.mjs` ينسخ `lang/en.json` (قاموس عربيّ→إنجليزيّ؛ العربيّة مفاتيحه نفسها) إلى `server/lang/en.json` ويفشل بوضوح إن غاب أو فسد أو بُتر؛ `npm run build` يشغّله قبل `node ace build` فيدخل `build/lang/en.json` (metaFiles)، ويُسقط الإقلاعَ `assertLang()` إن غاب. ولا يعتمد Node على `t5/data` للقاموس. فحص `t5/lang_build.mjs` (خطوة `t5lang` في `run-all.sh`) يبني من نسخة نظيفة ويخدم صفحاتٍ عربيّةً وإنجليزيّة. وللمنتجات `t5/data/constants.json` تولّده `t5/oracle.php` (مضافة إلى `app2-seed.sh`).
- `T5_SORT_ORDER` (`collator` الافتراضيّ = الإنتاج | `bytes` = مرجع محلّيّ بلا intl) — `t5a/run.sh` يختار تلقائيًّا حسب `php` المرجع (CI فيه intl ⇒ collator).
- `T5_PHP_UPLOAD_MAX_FILESIZE` و`T5_PHP_POST_MAX_SIZE`: حدود php.ini للعمليّة التي تخدم Laravel (يضبطها `servers.sh` من `php` المرجع)؛ بغيابهما `GET /admin/products/create` و`/{id}/edit` يردّان 501.

### النتائج المتوقَّعة من `run-all.sh`

| التجربة | وضع الجلسة | المتوقَّع |
|---|---|---|
| T4 جلسات وصلاحيات وعزل | `shared` | 71 من 73 (الاثنان تغييرا T4B المقصودان) |
| T4B CSRF وكتابة ونشاط وتذكّرني وتزامن وأدوار | `shared` | 85 من 85 |
| T4C الجلسات المتزامنة — Laravel مالك الجلسة | `laravel` | 28 من 28 |
| T2 المصروف بالبيسة | `laravel` | نجاح كامل |
| T3 بيعة الصندوق | `laravel` | متّجهات 64,556 + مقارنة 1,170 بلا فرق |
| T3B العميل والآجل والولاء | `laravel` | متّجهات 12,000 + مقارنة 2,775 بلا فرق |
| T3C الآجل بفاتورة والتحصيل وإلغاء البيعة النقديّة | `laravel` | مقارنة 1,680 بلا فرق |
| T3D المرتجع الجزئيّ، إلغاء الآجل بفاتورة، الفترات المقفلة، التزامن، الطفرات | `laravel` | انظر `reports/T3D-report.md` |
| T5-0 المكتبة المشتركة للمنتجات والمخزون (متّجهات) | `laravel` | 18,354 متّجهًا بلا فرق |
| T5-lang بناءٌ نظيف يخدم واجهتين (عربيّة/إنجليزيّة) بقاموس مبنيّ، وفشلٌ واضح بغيابه | `laravel` (القاموس منه) | 31 فحصًا؛ فشل-قبل 15/31 |
| T5A قراءة المنتجات والمخزون والإضافات (9 مسارات: الستّة + `create` و`{id}` و`{id}/edit`) + ترتيب collator + حدود الرفع | `laravel` | انظر `reports/T5-0-T5A-report.md` |
| T11 واتساب: صندوق المحادثات (11 مسارًا) + إشعارات واتساب/إنستقرام (9) — انظر `reports/T11-routes.md` (الحالات: partial501/501/deferred، لا «مكتمل» ما دام 501 قابلًا للوصول) · `bash t11/run.sh` (خادمان بمتغيّرات META_* اصطناعيّة ثمّ بفارغة) · `node t11/mutate.mjs` | `laravel` | `docs/T11-QUEUE-SCHEDULER-DESIGN.md` (الطابور والمجدول: Laravel يملكهما) |

| T12 لوحة المنصّة `super-admin/*` (قراءة): flower-shops والقطاعات ولوحة/مهامّ/مسار/تقارير CRM + حرّاس `super`/`sales` (الأدوار، CSRF، الإيقاف أثناء الجلسة، 409 لـInertia) — الجدول الكامل `reports/T12-platform-routes.md` | `laravel` | `t12/run.mjs`: 586 فحصًا؛ طفرات `t12/mutate.mjs` |

## الأساس المولَّد (ط0) — كيف يستعمله كلّ مسار

سلسلة العمل لأيّ قسم: **مانيفست ← أوراكل الدوالّ ← سيناريوهات ← حالة**. التفصيل العمليّ في [`docs/FOUNDATION-HOWTO.md`](docs/FOUNDATION-HOWTO.md).

| الأداة | الأمر | ما تعطيه |
|---|---|---|
| المانيفست | `node manifest/generate.mjs` | `manifest/routes.json`: كلّ مسارات Laravel (طريقة، وسائط بترتيبها، متحكّم، ملف:سطر، معاملات، صفحة Inertia، أعلام كتابة/PDF/بريد…) — حتميّ |
| الحالة | `node manifest/report.mjs [--md]` | عدّاد `complete / partial501 / registered-untested / not-ported` كلّيًّا وحسب القسم من `manifest/status.json` (**تكتبه نتائج الاختبار وحدها**، لا تحرّره) |
| أوراكل الدوالّ | `node auto/fn-parity.mjs [اسم]` | متّجهات معاملات ← PHP ← دالّة TypeScript؛ تُنقل خدمات `app/Support` به قبل أيّ متحكّم |
| مقارنة GET | `node auto/get-parity.mjs [--survey] [--routes re]` | كلّ GET × دور × لغة × HTML/XHR × معرّفات من القاعدة؛ خصائص Inertia كلّها؛ تأكيد أنّ GET لم يكتب. المستثنى في `auto/known-gaps.json` (دَين) |
| مطابقة الكتابة | `node auto/scenario.mjs [--only اسم] [--mutant م]` | سيناريو تصريحيّ ← Laravel ثمّ Node من لقطة واحدة ← فرق القاعدة كلّها + الدفتر والمخزون + الردود |
| التسجيل من المانيفست | `registerFromManifest({...})` في `routes.ts` | المسار والوسائط من المانيفست؛ ما لم يُسجَّل يبقى عند Laravel |

مستويات `run-all.sh`: `--targeted <خطوة…>` أثناء التطوير، وبلا خيارٍ مرّةً عند إغلاق دفعة. خطواتٌ جديدة: `auto-fn` و`auto-scn` و`auto-get` و`manifest`.

## تشغيل أكثر من مسار بالتوازي

لكلّ مسارٍ **مجلّد عمل git خاصّ** + **قاعدة** + **منفذ Laravel** + **منفذ Node**؛ يتشاركون عنقود PostgreSQL على `127.0.0.1:54329` (قاعدةٌ لكلّ مسار) والأسرار وبرنامج Node عبر الروابط الرمزيّة. الافتراضيّ (8000/3333/`abaad_poc_t4`) يبقى كما كان.

```bash
# 1) مجلّد عمل جديد (فرعٌ يتتبّع migration/nodejs لا main) — مثال لمسارٍ باسم t11
git worktree add --no-track -b migration/nodejs-t11 ../abaad-wt-t11 origin/migration/nodejs
cd ../abaad-wt-t11
# 2) الروابط المشتركة (عنقود PG والأسرار وNode) — قبل setup.sh وإلّا حاول إنشاء عنقودٍ ثانٍ (يرفض السكربت ذلك)
P=/Users/odayalthehli/abaadapp/abaad-node-poc
for d in pg-data secrets runtime; do ln -s $P/$d node-migration/$d; done
# 3) البناء: نسخة laravel-ref الخاصّة، قاعدة جديدة في العنقود المشترك، server/.env بمنفذه، البذور والثوابت
export ABAAD_POC_DB=abaad_t11 ABAAD_LARAVEL_PORT=8011 ABAAD_NODE_PORT=3411
bash node-migration/setup.sh        # من جذر المجلّد الجديد
bash node-migration/servers.sh start
bash node-migration/run-all.sh
bash node-migration/servers.sh stop-keep-db   # لا تستعمل stop هنا: يوقف عنقود PG المشترك
```

- `laravel-ref/.env` و`server/.env` يُكتبان **مرّةً واحدة** (إن لم يوجدا): قاعدة Laravel ومنفذاه يُثبَّتان عند أوّل `setup.sh`، فيجب أن يطابقهما `ABAAD_POC_DB` في كلّ تشغيل لاحق (مجلّد العمل الحاليّ لهذا الفرع بُني على `abaad_mig`: شغّله بـ`ABAAD_POC_DB=abaad_mig` وإلّا فشل T4/T4B بـ`session_not_found`). لتغيير الفتحة احذف `laravel-ref/.env` و`server/.env` ثمّ أعد `setup.sh`.
- المتغيّرات الثلاثة يجب أن تكون مُصدَّرة في كلّ طرفيّةٍ تشغّل هذا المسار (كلّ `servers.sh`/`run-all.sh`/سكربتات التجارب تقرؤها)؛ دونها تعود للافتراضيّ فتصطدم بالمسار الأوّل. المنافذ المقترحة: Laravel `80NN`، Node `34NN`، وبناء الإنجليزيّة `T5_LANG_PORT` يتبع Node تلقائيًّا.
- **حارس الفتحة (slot)**: `setup.sh` يكتب `node-migration/.slot` (في `.gitignore`) بقاعدة المجلّد ومنفذيه. `env.sh` يحمّل منه ما لم يُضبط من المتغيّرات الثلاثة (فلا عودة صامتة إلى `abaad_poc_t4`)، ويرفض بـ`return 1` أيّ متغيّرٍ مضبوطٍ يخالفه، ويقارن `laravel-ref/.env` (`DB_DATABASE`، منفذ `APP_URL`) و`server/.env` (`PORT`) بالفتحة ويفشل بوضوح عند الاختلاف؛ كلّ السكربتات (`servers.sh`، `run-all.sh`، `setup.sh`، وكلّ `tN/run.sh`) تتوقّف عندئذٍ (`source env.sh || exit 1`). وسكربتات `node tN/run.mjs` المباشرة تمرّ على `slot.mjs` نفسه. لا شيء يُكتب خارج المجلّد: سجلّات الخوادم والنتائج والمؤقّتات تحت `results/`.
- `servers.sh` لا يقتل إلّا عمليّاتٍ مجلّد عملها تحت مجلّده ومنفذها منفذه؛ لا يمسّ خوادم مسارٍ آخر.
- `setup.sh` يكتب `laravel-ref/.env` (`APP_URL`، `DB_DATABASE`) و`server/.env` (`PORT`) من المتغيّرات؛ تُعاد توليد `t4/data/ziggy.json` و`oracle-users.json` (و`t3b/data/constants.json`، `t4/data/sidebar-inputs.json`) بمنفذ المسار — تظهر معدَّلةً في `git status` فلا تُودَع أبدًا (أضف الملفّات بأسمائها).
- المتصفّح: كعكات `127.0.0.1` لا تُفصل بالمنفذ؛ لا تفتح لوحتي مسارين في المتصفّح نفسه معًا (اختبارات `run-all` تستعمل حاويات كعكاتٍ خاصّة بها فلا تتأثّر).
- **لا تُشغَّل `run-all.sh` الكاملة في مسارين متداخلين**: العنقود واحدٌ (autovacuum والذاكرة المشتركة تُبطّئ كليهما حدّ التعليق)؛ شغّلها بالتناوب، والتجارب المستهدفة الأخفّ لا بأس بتوازيها.
- `stop` يوقف عنقود PG المشترك فيقطع المسارات الأخرى؛ استعمل `stop-keep-db` دائمًا ما لم تكن المسار الوحيد.

## المزامنة مع main

إصلاحات Laravel المعتمدة التي تُنقل كسلوكٍ مُصلَح (وأيّ مسارٍ منقولٍ منها وموضع التبديل): [`docs/LARAVEL-FIXES-TO-SYNC.md`](docs/LARAVEL-FIXES-TO-SYNC.md).

```bash
git fetch origin
git switch migration/nodejs
git merge origin/main                 # لا rebase ولا force-push: الفرع طويل الأمد ومشترك
bash node-migration/setup.sh          # يعيد بناء laravel-ref من الكود الجديد ويعيد تطبيق الرقع
bash node-migration/servers.sh start && bash node-migration/run-all.sh
git push origin migration/nodejs:migration/nodejs
```

إن رفض `apply.py` رقعةً بعد المزامنة فالموضع في Laravel تغيّر: تُحدَّث الرقعة هنا، ولا يُعدَّل Laravel.
تُجرى المزامنة بعد كلّ إصدارٍ معتمد يمسّ ما نُقل (الجلسات، المصروفات، الصندوق، الدفتر) وقبل بدء كلّ تجربة جديدة.

## ما لم يُنقل إلى هذا الفرع عمدًا

الأسرار وملفّات البيئة، `node_modules`، قواعد البيانات المحلّيّة، نسخ Laravel الكاملة، سكربتات التصحيح المؤقّتة، وتجربة الإصلاح الأمنيّ (#443 — دُمج إلى `main` مستقلًّا). مجلّد التجربة الأصليّ خارج المستودع باقٍ كما هو.
