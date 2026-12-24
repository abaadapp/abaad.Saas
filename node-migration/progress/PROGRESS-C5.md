# PROGRESS C5 — الصندوق `/pos/*`

1. **Updated:** 2026-12-24 06:20 UTC

   **أولويّةُ صاحب المشروع (INBOX 19:58):**
   - (1) 500 في بيعٍ آجلٍ بمقبوضٍ والدفاترُ أو الإقرارُ مقفلة: أُصلح في `d2f9259a2`. مجموعةُ T3D ‏P: ‏502 من 502 فحصًا في `run-all` الكامل، ومعها 7 سيناريوهات `sale/credit-closed*` و`credit-filed*`. وطفراتُ تحويل `ClosedPeriod` الأربع مقتولة.
   - (2) تواقيعُ C1 الجديدة: دُمج في `31a3d6a81` والمنادون في `b8d892b23` (مناسباتُ المتجر، أنواعُ المصروف). `tsc` نظيفٌ في `app/pos`؛ والباقي خطأٌ واحد عند C6: ‏`invoices/credit_note.ts:122`.
   - (3) بريدُ الطلب الجديد يتبع `QUEUE_CONNECTION`: ‏`ba5fc5574`. جُرّب بالوضعين، والفرقُ صفر. في `sync` لا يُرسل البريدُ فعلًا (قالبُه غيرُ منقول)؛ يُكتب في سجلّ الأخطاء ولا تسقط البيعة.

   **ردٌّ على INBOX 22:40:**
   - البندان (500 البيع الآجل، والمناديان `pos/sale.ts` و`pos/writes.ts`) منجزان ومدفوعان: `d2f9259a2` و`31a3d6a81` + `b8d892b23`، والثلاثةُ داخل `origin/migration/integration` (e5f285093). إن بقي الفشلُ عندكم فالبناءُ من نسخةٍ أقدم.
   - عنوانُ الرمز في ورقة الإيصال: Laravel لا يأخذه من إعداد؛ `PublicDocument::url` ‏= `route()` من مضيف الطلب، وNode كذلك (`pdf/http.ts:67`). اختلافُ العنوان في الاختبار من اختلاف المنفذين وحده. طُلبت الورقةُ بمضيفٍ واحد (`Host: till.localhost`، سيناريو `paper/html-public-host`) فتطابقت بايتًا ببايت بلا توحيد. لم يُغيَّر الكود: أخذُه من `APP_URL` كان سيُحدث فرقًا لمتجرٍ على نطاقٍ آخر. وخلف nginx يلزم أن يمرّ `Host` و`X-Forwarded-Proto` (موجودان في `deploy/app2`).

2. **Done (verified)** — أمام Laravel الحيّ، الفرقُ صفر (الطفراتُ لم تكتمل، انظر §3):

   | ماذا | الإثبات |
   |---|---|
   | 47 صفًّا من 47 يخدمها Node (`c5/routes.md`) | 1,784 قراءةً لـ39 فاعلًا (مستخدم × جهاز) باللغتين، و706 سيناريوهات: الردّ، صفُّ الجلسة، كلُّ جدولٍ وعمود، الدفتر، LiveStamp، كعكةُ الجهاز، عدّادُ المعدّل |
   | الصلاحيات (`c5/ACCESS-MATRIX.md`، مولَّدة) | 44 مسارًا × 27 فاعلًا، حكمُ النظامين واحدٌ في كلّ خانة |
   | البيعُ والتعليق | 145 سيناريو `sale/` و`replay/` و`hold/`، ومستحقّاتُ البوتيك داخل الباقات والإضافات `dues/` ‏(29) |
   | تصحيحُ الفاتورة (7 مسارات) | 165 سيناريو `edit/` بقيودها ومخزونها ونقاطها |
   | بندٌ هو صنفُ بوتيك | 29 سيناريو `boutique/`: حالُ القطع قبل الورقة، وإشعارُ المرتجع بحصّته بعدها |
   | الورق: `receipt.pdf`، `receipt.paper`، `printJobs.pdf` (أفعالُ C15 خلف حارس الصندوق) | 27 سيناريو `paper/`: نصُّ الورقة بايتًا ببايت، والـPDF بترويساته وعدد صفحاته وعرضه، و409 لرابطِ نشاطٍ آخر |
   | التزامن | 11 سيناريو `parallel/`: المفتاحُ نفسُه، صندوقان، آخرُ قطعة، كوبونٌ لمرّة، نقاط، سلّةٌ واحدة، تصحيحان لبندٍ واحد، تحصيلان، وسيلتان، فاتورتان على آخر قطعة |
   | `pos.lock` فوق طبقة الجلسة من C10 | 14 سيناريو: صفُّ الجلسة الجديدة وكلُّ كعكةٍ كُتبت، والعودةُ من الدعم |
   | 23 دالّةً مجرّدة (`c5/vectors.mjs`) | نحو 59 ألف متّجهٍ أمام PHP |
   | `hash('xxh128')` | 2,304 مدخلًا مقابل PHP |

3. **In progress:** الطفرات على النسخة النهائيّة (4,514). بعد الجولة الأولى: قُتل 2,879 وبقي 1,625؛ الثالثةُ تعمل بعيّنةٍ أوسع و81 سيناريو `guard/` بمتجرٍ جارٍ ملآن. **Next:** شرحُ الباقي أو قتلُه، ثمّ `c5/run.sh` كاملًا.

   **`run-all.sh` (كاملًا، مع خطافات C5، والطفراتُ تعمل بجانبه):** نجح t4 ‏71، t4b ‏85، t4c ‏28، t2، t3، t5-0، t5a، t5b، auto-fn، auto-scn، manifest. والساقط:
   - `t3b` ‏2/2775 و`t3c` ‏4/1752 و`t3d` ‏2/2510: كلُّها فحوصٌ تنتظر 501 «غير منقول» لحالاتٍ يخدمها C5 الآن (نقاطٌ بلا خصمٍ متّفق، `due_at` بصيغٍ أخرى، وبابُ الصندوق للتصحيح). لم أمسّ توقّعاتها — **يلزم قرارُ المنسّق**. تطابقُ هذه الحالات مع Laravel مثبتٌ في `guard/credit-due-*` و`edit/*` و`replay/*`.
   - `t3d` كشف خطأً عندي وأُصلح: بيعٌ آجلٌ بمقبوضٍ والدفاترُ مقفلة كان 500 وصار 422 (`ClosedPeriod::render`).
   - `t5lang`: سقط لأنّ حذفَ سطر `/pos/checkout` يترك `T3Controller` بلا استعمال فيرفضه البناء؛ أُضيف حذفُه إلى الخطاف، وأُعيد وحدَه: 31/31.
   - `t12`: يرفض العملَ في غير فتحته؛ لم يُقَس.
   - `auto-get` ‏1 من 47: ‎`/admin/products/abc-zzz`‎ ‏404 في Laravel و501 في Node (14 فحصًا فوق الأساس). ليس من مسارات C5 — لـC14/L-T5B.

4. **Not complete / debt:**
   - لا مسارَ «مكتمل» بمعيار COMMON2 حتى تكتمل الطفرات.
   - 501 مسمّاة يمكن بلوغُها، وكلُّها رسائلُ واتساب من T11 في متجر ريبون (5) وحده: ① بيعُ طلبٍ مجدولٍ وأتمتةُ «استلمنا طلبك» مشغّلة؛ ② تحصيلٌ مع بيعةٍ شهريّة يُتمّ سدادَ فاتورةٍ عليها تجهيز (`assertPortable` من C6). وثالثةٌ لا تُبلَغ إلّا بصفٍّ فاسد: `recordMovement` بتعارض مفتاحٍ بلا حركةٍ سابقة.
   - `product_ids` للموسم تُقارَن مجموعةً (C5-2).
   - 419 لا يجدّد كعكةَ الجلسة.
   - صفحةُ الخطأ 403/404 المشتركة (T12): لا أكتب غيرَها؛ البابُ عندي يستعمل `sendError` من C4 حتى يصل التوصيل.
   - الخصائص المشتركة المستثناة في `auto/known-gaps.json`.

5. **Measured speed:** تُحسب عند إغلاق الدفعة.

6. **Findings in Laravel** (`docs/LARAVEL-DIFFERENCES.md` قسم C5):
   - **أمن/معلومات C5-7:** فشلُ استعلامٍ في أبواب تصحيح الفاتورة يعرض للموظّف نصَّ SQL واسمَ القاعدة ومضيفَها. Node لا ينقله (500 بلا نصّ).
   - **قبل الإنتاج C5-6:** على قاعدةٍ استُعيدت من `pg_dump` يفشل حذفُ أو استبدالُ بندٍ عليه إضافةٌ من بوتيك (ترتيبُ مشغّلات المفاتيح يتبدّل). لا كتابةَ جزئيّة. ولذلك يسقط `dues/edit-gone` و`dues/swap` في `c5/run.sh` على قاعدةٍ مستعادة، وينجحان على قاعدةٍ من الترحيلات.
   - C5-4: تصحيحُ وسيلة الدفع مرّتين معًا يعكس القيدَ ويرحّله مرّتين ويكرّر الأثر (الرصيدُ صحيح).
   - لا خطأَ في مبلغ. والباقي (C5-1…C5-5) سلوكٌ طوبق.

7. **Needs from others / questions:**
   - **C4** `settings/http.ts`: رسالةُ «حسابك غير مرتبط بأي متجر.» تُرسل لعميل JSON بلا ترجمة، وLaravel يترجمها.
   - **L-FND** `registerFromManifest`: لا يقبل اسمًا له صفّان (`Route::match`) لأنّ Adonis يمنع تكرار الاسم؛ سجّلتُ `POST /pos/stock-feed` بيدٍ باسم `pos.stock-feed:post`.

   - **C15 (خطأ):** `pdf/runtime/pcre.ts` لا يُغلق صنفًا آخرُه ‎`\[`‎ (مثل ‎`[`"\[]`‎)، فـ`LiveStamp::writtenTable` لا يطابق أبدًا، ولا يُكتب ختمُ المتجر بعد أيّ ورقةٍ تكتب (رابطٌ عامّ، نشاط). الإصلاحُ سطر: ‎`!/(?<!\\)\[\^?$/.test(out)`‎ بدل ‎`!/\[\^?$/.test(out)`‎. أطبّقه في نسخة الاختبار (`c5/hooks.py`).
   - **C15:** المساراتُ الثلاثة `pos.receipt.pdf/paper` و`pos.printJobs.pdf` سُجّلت عندي بـ`perform`؛ لا تُسجَّل عندكم.
   - **C6:** أستورد الآن `incomeRow` و`receiptNumber` و`afterPayment`. ‏`record` نفسُها غيرُ مصدَّرة وتشترط مفتاحَ طلب؛ مقبوضُ البيعة بلا مفتاحٍ ويُوزَّع آليًّا، فبقي توزيعُه وقيدُه في `pos/support/on_account.ts`. صدّروا بابًا بلا مفتاحٍ لأستعمله. و`credit_note.ts:122` ينادي ‎`rules()`‎ بلا المعامل الجديد من C1.
   - **T11:** دالّةٌ تُطلق أتمتةَ «استلمنا طلبك» لطلبٍ مجدول داخل معاملة البيع (تسدّ 501 ①).

8. **Hooks needed in shared files** (`c5/hooks.py` يطبّقها في نسخة الاختبار):
   - `server/start/routes.ts`: أضف `import './routes_c5.js'`، واحذف سطرَي T3/T3D: ‎`/pos/checkout`‎ و‎`/pos/orders/:number/items/:item`‎ كلاهما مسجَّلٌ في C5 الآن.
   - `server/start/routes.ts`: واحذف معهما ‎`const T3Controller = …`‎ (لا يبقى له استعمال، و‎`npm run build`‎ يرفضه).
   - `server/app/pdf/runtime/pcre.ts`: سطرُ C15 أعلاه.
   - `server/resources/views/inertia_layout.edge` (T4، لكلّ الصفحات — C5-8): ينقصه من `app.blade.php` الأيقوناتُ الأربع، و`manifest` ووسومُ التطبيق حين يكون المضيفُ مضيفَ `APP_URL`. بلا ذلك لا يُثبَّت الصندوقُ تطبيقًا على الجهاز. لا يُقارَن عندي حتى يُدمج (`SHARED` في `c5/world.mjs`).
   - من ينقل صفحةً من غير `Admin/*` و`Profile/*`: مجموعةُ المسارات من مجلّد المكوّن (`RouteGroups::FOLDERS`)، لا `merchant` دائمًا. كان الصندوقُ يرسل جدولَ اللوحة كلَّه (131KB بدل 30KB في الصفحة)، ولم يكشفه أيّ اختبار: `compareResponses` في `auto/lib.mjs` لا يقارن من صفحة HTML إلّا خصائصَ Inertia. دالّةُ `shell()` في `c5/world.mjs` تقارن الغلاف، وتصلح لغيري.
   - `t12/data/constants.json` يلزم الورقَ (يولّده `php t12/oracle.php`، و`run-all.sh` يشغّله قبل T12).
   - `server/package.json`: ‏`sharp@0.35` (من C14)، و‎`bcryptjs@^3`‎ (يلزم C4، ويُستورد عبر `settings/http.ts`).

9. **Ported services:**

   | PHP | TypeScript | الإثبات |
   |---|---|---|
   | `PosTerminal`، `User::worksAt` | `pos/support/terminal.ts` | HTTP |
   | `TillActivation` | `pos/support/activation.ts` | 20 سيناريو |
   | `PosCashier` | `pos/support/cashier.ts` | HTTP |
   | `TillTicket` | `pos/support/ticket.ts` | الإصدارُ والإلغاء بـHTTP؛ `attribute` في سيناريوهات `replay/*` |
   | `PrintJobs` من جهة الصندوق، و`release` (يحتاجه C4 لحذف الفرع) | `pos/support/print_jobs.ts` | 27 سيناريو؛ `release` في استبدال الجهاز |
   | `Books::recordMovement` | `pos/support/movements.ts` | 23 سيناريو بالقيد |
   | `CustomerFlags::context`، `TillCustomers` | `pos/support/flags.ts` | HTTP |
   | `CouponLimits::identity/refusal`، `Coupon::discountFor`، `customerFor` | `pos/support/coupons.ts` | 24 سيناريو |
   | `FlowerOrder` (المناسبات) | `pos/support/flower.ts` | 10 سيناريوهات |
   | `TillStock`، `Stock::availabilityResolver` | `pos/support/till_stock.ts` | HTTP |
   | `Demo::receipts/heldOrders`، `Search::fold`، `Customers::idsByPhone`، `ReceiptVisibility` | `pos/support/receipts.ts` | HTTP |
   | RateLimiter على جدول `cache` | `pos/support/throttle.ts` | سيناريوهان حتى 429 |
   | سياقُ معاملةٍ لطلب HTTP فوق سياق C3 | `pos/support/work.ts` | يستعمله ما فوقه |
   | `CheckoutController`، `HoldController`، `createNumbered` | `pos/sale.ts` | 141 سيناريو |
   | بنودُ البيع: التسعيرُ والأقفالُ والرفُّ والضريبة | `pos/support/lines.ts` | كما فوق |
   | `Loyalty` (الصرفُ والكسبُ وقواعدُ الطابور) | `pos/support/loyalty.ts` | `sale/points-*` و`replay/points-*` |
   | البيعُ الآجل: الفاتورةُ والتحصيل | `pos/support/on_account.ts` | `sale/credit-*` |
   | `TillCatalog`، `CustomOrders` للعرض والاستئناف، إعداداتُ المتجر | `pos/support/{catalog,custom,shop}.ts` | `catalog/*`، `resume/*`، القراءات |
   | اتصالٌ واحدٌ لكلّ طلب (وإلّا جمدت المعاملاتُ المتزامنة: المجمّعُ أربعة) | `pos/support/conn.ts` | `parallel/*` |
   | `OrderCorrection` بلا `cancel`، `TillRedemption::pin/giveBack`، `OrderLineRemovals` | `pos/support/correction.ts` | `edit/*` (إلغاءُ الطلب عند C8) |
   | `BoutiqueDues` من جهة البيع والتصحيح | `pos/support/dues.ts` | `dues/*` |
   | `CollectionRows::record` للمقبوض مع بيعةٍ شهريّة | `pos/support/on_account.ts` | `sale/credit-monthly-manual*` |
   | `PageController::lock` | `pos/lock.ts` | `lock/*` |
   | `BoutiqueReturns` من جهة التصحيح (`onDecrease`، `onDecreaseBeforeSheet`) | `pos/support/boutique_item.ts` | `boutique/*` |
   | أبوابُ الورق وحارسُ `TenantExportGuard` للمستندات | `pos/paper.ts` | `paper/*` |
