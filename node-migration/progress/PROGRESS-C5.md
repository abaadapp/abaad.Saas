# PROGRESS C5 — الصندوق `/pos/*`

1. **Updated:** 2026-12-24 10:15 UTC

   **أولويّةُ صاحب المشروع (INBOX 19:58):**
   - (1) 500 في بيعٍ آجلٍ بمقبوضٍ والدفاترُ أو الإقرارُ مقفلة: أُصلح في `d2f9259a2`. مجموعةُ T3D ‏P: ‏502 من 502 فحصًا في `run-all` الكامل، ومعها 7 سيناريوهات `sale/credit-closed*` و`credit-filed*`. وطفراتُ تحويل `ClosedPeriod` الأربع مقتولة.
   - (2) تواقيعُ C1 الجديدة: دُمج في `31a3d6a81` والمنادون في `b8d892b23` (مناسباتُ المتجر، أنواعُ المصروف). `tsc` نظيفٌ في `app/pos`؛ والباقي خطأٌ واحد عند C6: ‏`invoices/credit_note.ts:122`.
   - (3) بريدُ الطلب الجديد يتبع `QUEUE_CONNECTION`: ‏`ba5fc5574`. جُرّب بالوضعين، والفرقُ صفر. في `sync` لا يُرسل البريدُ فعلًا (قالبُه غيرُ منقول)؛ يُكتب في سجلّ الأخطاء ولا تسقط البيعة.

   **ردٌّ على INBOX 22:40:**
   - البندان (500 البيع الآجل، والمناديان `pos/sale.ts` و`pos/writes.ts`) منجزان ومدفوعان: `d2f9259a2` و`31a3d6a81` + `b8d892b23`، والثلاثةُ داخل `origin/migration/integration` (e5f285093). إن بقي الفشلُ عندكم فالبناءُ من نسخةٍ أقدم.
   - عنوانُ الرمز في ورقة الإيصال: Laravel لا يأخذه من إعداد؛ `PublicDocument::url` ‏= `route()` من مضيف الطلب، وNode كذلك (`pdf/http.ts:67`). اختلافُ العنوان في الاختبار من اختلاف المنفذين وحده. طُلبت الورقةُ بمضيفٍ واحد (`Host: till.localhost`، سيناريو `paper/html-public-host`) فتطابقت بايتًا ببايت بلا توحيد. لم يُغيَّر الكود: أخذُه من `APP_URL` كان سيُحدث فرقًا لمتجرٍ على نطاقٍ آخر. وخلف nginx يلزم أن يمرّ `Host` و`X-Forwarded-Proto` (موجودان في `deploy/app2`).

2. **Done (verified)** — أمام Laravel الحيّ. `c5/run.sh` كاملًا على ثلاث قواعد من الترحيلات (24-12، 10:00 UTC): **الفرقُ صفر**.

   | ماذا | الإثبات |
   |---|---|
   | 47 صفًّا من 47 يخدمها Node (`c5/routes.md`) | 1,784 قراءةً لـ39 فاعلًا (مستخدم × جهاز) باللغتين HTML وXHR، و1,266 سيناريو: الردّ وترويساتُه وغلافُ HTML، صفُّ الجلسة وما قيل بعد كلّ خطوة، كلُّ جدولٍ وعمود، الدفتر، LiveStamp، كعكةُ الجهاز، عدّادُ المعدّل |
   | الصلاحيات (`c5/ACCESS-MATRIX.md`، مولَّدة) | 47 مسارًا × 27 فاعلًا = 1,269 خانة، حكمُ النظامين واحد |
   | **الطفرات** (`node c5/mutate.mjs report` ينتهي بـPASS) | **4,505: قُتل 3,715، وشُرح 790 بنصّها في `c5/mutants-equivalent.json`، ولا باقي** |
   | البيعُ والتعليقُ وبيعةُ الطابور | 215 `sale/` و31 `replay/` و12 `hold/`؛ ومستحقّاتُ البوتيك 39 `dues/`؛ والقبضُ على حساباتٍ مصرفيّة `gop/bank-*` |
   | تصحيحُ الفاتورة (7 مسارات) | 209 سيناريو `edit/` بقيودها ومخزونها ونقاطها، و29 `boutique/` |
   | عزلُ المتاجر | 16 `neighbour/` و81 `guard/`: للجار من كلّ شيءٍ صفٌّ يُغري |
   | الورق (أفعالُ C15 خلف حارس الصندوق) | 28 سيناريو `paper/`: نصُّ الورقة بايتًا ببايت، والـPDF بترويساته وصفحاته وعرضه |
   | التزامن | 10 سيناريو `parallel/` |
   | `pos.lock` فوق طبقة الجلسة من C10 | 14 سيناريو |
   | 23 دالّةً مجرّدة (`c5/vectors.mjs`) و`xxh128` | نحو 59 ألف متّجهٍ أمام PHP، و2,304 |

3. **ما كشفته الطفرات وأُصلح:**
   - صفحاتُ الصندوق كانت ترسل جدولَ مسارات اللوحة كلَّه (`merchant`) لا جدولَ الصندوق (`pos`).
   - إعادةُ تحميلٍ جزئيّةٌ بلا قائمة لا تعيد الأصناف.
   - رفضُ تصحيح بندٍ رُدّ منه بإشعار، ومصروفٌ أُعيد بمفتاحه بعد حذف حركته: كانا 501 وصارا رفضًا.
   - في الاختبار نفسه: الصناديقُ «الملغاة» في البذور كانت مفعّلة، ولم يكن فيها حسابٌ مصرفيّ، ولا إضافةٌ عند الجار؛ وغلافُ HTML و`Cache-Control` لم يكونا يُقارَنان. أُضيفت كلُّها، ولم تُظهر فرقًا آخر.

   - مرجعُ Laravel في فتحاتي كان أقدمَ من الفرع (main v6.747 دُمج بعد إعداده). أُعيد بناءُ الفتحات من رأس الفرع بقواعدَ جديدة، وأُعيد `c5/run.sh` كلُّه وكلُّ خطوات `run-all` عليها: لا فرقَ جديد.

   **`run-all.sh`** (24-12، كلُّ خطوةٍ على قاعدةٍ جديدة، موزَّعةً على ثلاث فتحات): نجح t4 ‏71، t4b ‏85، t4c ‏28، t2، t3، t5-0، t5a، t5b، auto-fn، auto-scn، manifest. والساقط، ولا فرقَ منه في مسارات C5 أمام Laravel:
   - `t3b` ‏2، `t3c` ‏4، `t3d` ‏2: تنتظر 501 «غير منقول» لحالاتٍ يخدمها C5 الآن كما يردّها Laravel (نقاطٌ بلا خصمٍ متّفق، `due_at` بصيغٍ أخرى، بابُ التصحيح). التوقّعاتُ لم أمسّها.
   - `auto-get`: ‏`/admin/products/{create,{id},{id}/edit}` ‏501 (مساراتُ C14، خطّافُها غيرُ مطبَّقٍ في فرعي).
   - `t5lang`: خطأُ النوع في `invoices/credit_note.ts:122` (C6) يوقف البناء؛ أصلحه C6 في فرعه.
   - `t12` لا يعمل إلّا في فتحته: لم يُقَس.

4. **Not complete / debt:**
   - 501 مسمّاتان يمكن بلوغُهما، وكلتاهما رسالةُ واتساب من T11 في متجر ريبون (5) وحده: ① بيعُ طلبٍ مجدولٍ وأتمتةُ «استلمنا طلبك» مشغّلة؛ ② تحصيلٌ مع بيعةٍ شهريّة يُتمّ سدادَ فاتورةٍ عليها تجهيز (`assertPortable` من C6). فـ`pos.checkout` **غيرُ مكتمل** بمعيار COMMON2 حتى تصل T11.
   - ثلاثُ 501 لا تُبلَغ: سياساتٌ محاسبيّة غيرُ متاحةٍ في السجلّ (نقاطُ الإرجاع، العمولةُ قبل الضريبة، المردودُ قبل الورقة).
   - بريدُ الطلب الجديد في وضع `sync` يُسجَّل ولا يُرسَل (الإنتاجُ `database`).
   - `product_ids` للموسم تُقارَن مجموعةً (C5-2). و419 لا يجدّد كعكةَ الجلسة.
   - رأسُ HTML المشترك ناقص (C5-8، ليس ملفّي). وصفحةُ الخطأ 403/404 المشتركة (T12) تنتظر التوصيل.
   - الخصائص المشتركة المستثناة في `auto/known-gaps.json`.

5. **Measured speed** (جهازٌ واحد خالٍ، 20 طلبًا متتاليًا، ملّيثانية: الوسيط/p95؛ Laravel بخادم التطوير `php -S` فالنسبةُ تقريبيّة):

   | الطلب | Laravel | Node |
   |---|---|---|
   | `GET /pos` | 144/161 | 21/37 |
   | `GET /pos/orders/{n}` | 130/142 | 21/25 |
   | `GET /pos/receipts` | 113/124 | 13/17 |
   | `POST /pos/stock-feed` | 73/81 | 11/12 |
   | `POST /pos/checkout` | 145/174 | 39/45 |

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
