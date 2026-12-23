# الأساس المولَّد (ط0) — طريق العشر دقائق لنقل خدمة ومتحكّم

> لكلّ وكيل يعمل على مسار نقل. كلّ الأدوات تعمل على فتحتك (`.slot`) وقاعدتك وحدها. أوامرك تبدأ من جذر المستودع بعد `export ABAAD_POC_DB=… ABAAD_LARAVEL_PORT=… ABAAD_NODE_PORT=…` و`servers.sh start`.

## 0) اعرف ما عليك نقله (30 ثانية)
```bash
node node-migration/manifest/report.mjs                # عدّاد الحالات كلّيًّا وحسب القسم (من status.json — لا يُحرَّر يدويًّا)
node -e 'const r=require("./node-migration/manifest/routes.json").routes.filter(r=>r.uri.startsWith("/admin/purchases"));console.table(r.map(r=>({m:r.method,uri:r.uri,name:r.name,act:r.action,db:r.flags.writes_db,pdf:r.flags.renders_pdf,http:r.flags.calls_http,page:r.inertia_components[0]})))'
```
المانيفست (`manifest/routes.json`) يعطيك لكلّ مسار: الطريقة، المسار، الاسم، **الوسائط بترتيبها ومعاملاتها**، المتحكّم@الدالّة، `ملف:سطر`، معاملات المسار (والنموذج المرتبط ضمنيًّا وجدوله)، مكوّن Inertia، التحقّق، وأعلام (`writes_db`، `dispatches_job`، `calls_http`، `touches_storage`، `renders_pdf`، `sends_mail`). الأعلام مسحٌ نصّيّ ثابت (heuristic) للدالّة ومستوى استدعاءٍ واحد — تحذيرٌ لا برهان.

## 1) انقل الخدمة أوّلًا (خدمة بخدمة، قبل أيّ متحكّم) — الأوراكل الدالّيّ
1. افتح الصنف في `app/Support/*.php` وانقله إلى `server/app/<مجالك>/<اسم>.ts` دالّةً دالّة (كما `server/app/t3/money.ts`).
2. اكتب مواصفة في `auto/fn-specs/<اسم>.mjs`:
```js
import { f, mulberry32 } from '../fn-lib.mjs'
export default [{ name: 'baisa.of', php: 'App\\Support\\Baisa::of', ts: ['../server/app/t3/money.ts', 'baisa'],
  vectors: function* (rng) { for (let i = 0; i < 5000; i++) yield [f(rng() * 100)] } }]   // f(x) يرمّز العائم بلا فقد
```
   `php:` يقبل `Class::staticMethod`، ودالّة PHP عامّة (`round`)، و`Class->method` (يُنشأ الصنف بلا معاملات)، وخيار `actAs`/`locale` في المواصفة للدوالّ التي تحتاج مستخدمًا أو لغة.
3. `node node-migration/auto/fn-parity.mjs <بادئة-الاسم>` — ثوانٍ. يفشل عند أوّل فرق مع أمثلة. أضف حدودًا وحالاتٍ خاصّة ونصف البيسة؛ ثمّ `--mutant` ليثبت أنّ المقارنة تلتقط فرقًا.
   قيد معلَن: TypeScript لا يميّز `5` من `5.0`، فالمقارنة بالقيمة.

## 2) سجّل المسار من المانيفست (دقيقة)
في `server/start/routes.ts` بدل `router.get('/admin/x', …)`:
```ts
import { registerFromManifest } from '../app/manifest/register.js'
const C = () => import('#controllers/my_controller')
registerFromManifest({ 'admin.x.index': [C, 'index'], 'admin.x.store': [C, 'store'] })
```
المسار والطريقة وقيود `where` من المانيفست، ويُضبط اسم المسار (`ctx.route.name`). يفشل الإقلاع إن كان وسيطٌ بلا مقابل معلَن في `MIDDLEWARE_EQUIVALENT` (`app/manifest/register.ts`) — أضفه بوعيٍ لا بإسكات. ما لا تسجّله يبقى عند Laravel.

## 3) اختبر القراءة آليًّا — بلا كتابة اختبار
```bash
node node-migration/auto/get-parity.mjs --routes '^/admin/purchases'    # كلّ مسار GET تسجّله × فاعلون × لغتان × HTML/XHR × معرّفات من القاعدة
node node-migration/auto/get-parity.mjs --survey --routes '^/admin/purchases'   # خطّ أساس Laravel وحده (حتى قبل أن تنقل شيئًا)
```
يقارن الحالة والتحويل والترويسات ومكوّن Inertia و**كلّ الخصائص بعمق** (الخصائص المستثناة مسرودة في `auto/known-gaps.json` بسببٍ لكلّ بند — **دَين ينبغي أن يتقلّص**؛ `--no-gaps` يُظهر ما يخفيه). ويتأكّد من أنّ GET لم يغيّر القاعدة. إن لم يجد بيانات لجدولٍ (`no-source`) فأضف بذورًا أو `auto/param-sources.json`.

## 4) اختبر الكتابة بسيناريو تصريحيّ (5 دقائق)
```js
// auto/scenarios/<قسمك>.mjs
export default [{ name: 'purchase/create', actor: 'admin_a',
  vars: { supplier: 'select id from suppliers where business_id=1 limit 1' },
  steps: [{ method: 'POST', path: '/admin/purchases', referer: '/admin/purchases', body: { supplier_id: '{{supplier}}', /* … */ } }] }]
```
```bash
node node-migration/auto/scenario.mjs --only purchase/        # Laravel ثمّ Node من لقطة قاعدةٍ واحدة؛ فرق كلّ جدولٍ وعمود + فحوص الدفتر والمخزون العامّة
node node-migration/auto/scenario.mjs --only purchase/create --mutant amount-plus   # يجب أن يُلتقَط
```
خطوةٌ تحتوي `{ parallel: [...] }` تُطلق طلباتٍ متزامنة (تُقارَن مجموعة الحالات والحالة النهائيّة). المطبِّعات (الزمن، UUID، الأسرار) مسمّاة في `NORMALISERS` — ما تحتاجه فوقها يُصرَّح به في السيناريو بسبب (`normalise.ignoreColumns`) وهو دَين مرئيّ. قواعد الدفتر في `auto/ledger-rules.json`: أضف قاعدة `sourceable` لكلّ نوع مستندٍ تنقله.

## 5) الحالة تُحدَّث وحدها
`run-all.sh` يدخل أدلّة كلّ خطوةٍ في `manifest/status.json` (Node يسجّل المسارات التي لمستها الخطوة وحالاتها؛ ردّ 501 يُسجَّل بسببه فيصير المسار `partial501`). `node manifest/report.mjs --md` يولّد `reports/MANIFEST-STATUS.md`. **لا تحرّر status.json.**

## مستويات التشغيل
| متى | الأمر |
|---|---|
| أثناء التطوير | `bash node-migration/run-all.sh --targeted t5a auto-fn` أو أيّ أمر أعلاه وحده |
| إغلاق دفعة | `bash node-migration/run-all.sh` (مرّةً) |
| اعتماد نهائيّ | ثلاث تشغيلات كاملة متتالية |

## قرار «بداية متطابقة للنظامين» (قياس 12-23، فتحة abaad_fnd، قاعدة 132MB/208 جدولًا)
| الخيار | الكلفة المقيسة | الحكم |
|---|---|---|
| استعادة داخل القاعدة من مخطّط `fnd_base` (المعتمد؛ `auto/state.mjs`) | إنشاء اللقطة 0.25–0.85 ث مرّة، **الاستعادة 38–90 ms** لكلّ جانب (الجداول المتغيّرة وحدها) | الأسرع والأصحّ: لا يقطع اتّصالات الخادمين |
| `CREATE DATABASE … TEMPLATE` | 0.5–2.35 ث لكلّ نسخة، ويتطلّب قطع الاتّصالات وإعادة توجيه الخادمين | مرفوض |
سيناريو نموذجيّ كاملًا (Laravel + Node + فرق + دفتر) ≈ **0.4–0.65 ث**. الاستعادة تحتاج مستخدم قاعدة بصلاحيّة superuser (`session_replication_role`) — متوفّر في العنقود المعزول. المخطّط `fnd_base` يُحذف عند انتهاء الأدوات (وقبل كلّ خطوات `run-all`) لأنّ `t2/lib.mark()` يعدّ كلّ الجداول بلا مخطّط.
تنبيه: `complete` في المانيفست = مسارٌ لُمس في خطوةٍ ناجحة بلا 501 قابل للوصول **وبلا فروق في auto-get**؛ الخصائص المستثناة في `known-gaps.json` تبقى مستثناة (عدّاد التقرير يذكر كم مسارًا يعتمد عليها). لا تعني الطفرات ولا كلّ الأدوار.
