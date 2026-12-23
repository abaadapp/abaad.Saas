# PROGRESS C5 — الصندوق `/pos/*`

1. **Updated:** 2026-12-23 19:05 UTC · أُغلقت 501 البوتيك والتجهيز؛ دُمج C6 الأحدث.

2. **Done (verified)** — أمام Laravel الحيّ، الفرقُ صفر (الطفراتُ لم تكتمل، انظر §3):

   | ماذا | الإثبات |
   |---|---|
   | 44 صفًّا من 47 يخدمها Node (`c5/routes.md`) | 1,784 قراءةً لـ39 فاعلًا (مستخدم × جهاز) باللغتين، و679 سيناريو: الردّ، صفُّ الجلسة، كلُّ جدولٍ وعمود، الدفتر، LiveStamp، كعكةُ الجهاز، عدّادُ المعدّل |
   | الصلاحيات (`c5/ACCESS-MATRIX.md`، مولَّدة) | 44 مسارًا × 27 فاعلًا، حكمُ النظامين واحدٌ في كلّ خانة |
   | البيعُ والتعليق | 145 سيناريو `sale/` و`replay/` و`hold/`، ومستحقّاتُ البوتيك داخل الباقات والإضافات `dues/` ‏(29) |
   | تصحيحُ الفاتورة (7 مسارات) | 165 سيناريو `edit/` بقيودها ومخزونها ونقاطها |
   | بندٌ هو صنفُ بوتيك | 29 سيناريو `boutique/`: حالُ القطع قبل الورقة، وإشعارُ المرتجع بحصّته بعدها |
   | التزامن | 11 سيناريو `parallel/`: المفتاحُ نفسُه، صندوقان، آخرُ قطعة، كوبونٌ لمرّة، نقاط، سلّةٌ واحدة، تصحيحان لبندٍ واحد، تحصيلان، وسيلتان، فاتورتان على آخر قطعة |
   | `pos.lock` فوق طبقة الجلسة من C10 | 14 سيناريو: صفُّ الجلسة الجديدة وكلُّ كعكةٍ كُتبت، والعودةُ من الدعم |
   | 23 دالّةً مجرّدة (`c5/vectors.mjs`) | نحو 59 ألف متّجهٍ أمام PHP |
   | `hash('xxh128')` | 2,304 مدخلًا مقابل PHP |

3. **In progress:** الطفراتُ على النسخة النهائيّة (`c5/mutate.mjs`). التشغيلُ الأوّل لم يكتمل: من 3,476 قُتل 1,662، و1,715 لم تُجرَّب كلُّها. **Next:** إكمالُها وشرحُ الباقي، ثمّ `c5/run.sh` كاملًا، ثمّ `run-all.sh` مرّةً.

4. **Not complete / debt:**
   - لا مسارَ «مكتمل» بمعيار COMMON2 حتى تكتمل الطفرات.
   - ثلاثةُ مسارات ما زال يخدمها Laravel: `receipt.pdf` و`printJobs.pdf` (لـC15 بقرار المنسّق)، و`receipt.paper` (ورقةُ الإيصال HTML؛ C15 ولّد دالّتها `PosController::receiptPaper`، فتسجيلُها عنده أو عندي بعد دمج فرعه — انظر §7).
   - 501 مسمّاة يمكن بلوغُها، وكلُّها رسائلُ واتساب من T11 في متجر ريبون (5) وحده: ① بيعُ طلبٍ مجدولٍ وأتمتةُ «استلمنا طلبك» مشغّلة؛ ② تحصيلٌ مع بيعةٍ شهريّة يُتمّ سدادَ فاتورةٍ عليها تجهيز (`assertPortable` من C6). وثالثةٌ لا تُبلَغ إلّا بصفٍّ فاسد: `recordMovement` بتعارض مفتاحٍ بلا حركةٍ سابقة.
   - `product_ids` للموسم تُقارَن مجموعةً (C5-2).
   - 419 لا يجدّد كعكةَ الجلسة.
   - صفحةُ الخطأ 403/404 المشتركة (T12): لا أكتب غيرَها؛ البابُ عندي يستعمل `sendError` من C4 حتى يصل التوصيل.
   - الخصائص المشتركة المستثناة في `auto/known-gaps.json`.

5. **Measured speed:** تُحسب عند إغلاق الدفعة.

6. **Findings in Laravel:** لا خطأَ في مبلغٍ ولا ثغرةَ أمنيّة. خمسُ ملاحظاتٍ في `docs/LARAVEL-DIFFERENCES.md` قسم C5؛ أهمُّها **C5-4**: تصحيحُ وسيلة الدفع مرّتين معًا يعكس القيدَ ويرحّله مرّتين ويكرّر الأثر (الرصيدُ صحيح).

7. **Needs from others / questions:**
   - **C4** `settings/http.ts`: رسالةُ «حسابك غير مرتبط بأي متجر.» تُرسل لعميل JSON بلا ترجمة، وLaravel يترجمها.
   - **L-FND** `registerFromManifest`: لا يقبل اسمًا له صفّان (`Route::match`) لأنّ Adonis يمنع تكرار الاسم؛ سجّلتُ `POST /pos/stock-feed` بيدٍ باسم `pos.stock-feed:post`.

   - **C15:** من يسجّل `pos.receipt.paper`؟ إن كان عندي فأحتاج فرعَك مدموجًا ودالّةً تُعيد نصَّ الورقة لطلبٍ وفاعل.
   - **C6:** تصديرُ `incomeRow` من `invoices/payments.ts`؛ كتبتُ نظيرَها في `pos/support/on_account.ts`.
   - **T11:** دالّةٌ تُطلق أتمتةَ «استلمنا طلبك» لطلبٍ مجدول داخل معاملة البيع (تسدّ 501 ①).

8. **Hooks needed in shared files** (`c5/hooks.py` يطبّقها في نسخة الاختبار):
   - `server/start/routes.ts`: أضف `import './routes_c5.js'`، واحذف سطرَي T3/T3D: ‎`/pos/checkout`‎ و‎`/pos/orders/:number/items/:item`‎ كلاهما مسجَّلٌ في C5 الآن.
   - `server/package.json`: ‎`bcryptjs@^3`‎ (يلزم C4، ويُستورد عبر `settings/http.ts`).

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
