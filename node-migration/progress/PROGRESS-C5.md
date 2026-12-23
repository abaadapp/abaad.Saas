# PROGRESS C5 — الصندوق `/pos/*`

1. **Updated:** 2026-12-23 18:35 UTC · توقّفت الجلسةُ والخوادم بين 16:11 و18:32؛ العملُ يُستأنف.

2. **Done (verified)** — أمام Laravel الحيّ، الفرقُ صفر (الطفراتُ لم تكتمل، انظر §3):

   | ماذا | الإثبات |
   |---|---|
   | سلسلةُ المجموعة (throttle، الباقة، pos.branch بجهاز الصندوق، الدعم) | 1,784 قراءةً مقارَنة لـ39 فاعلًا (مستخدم × جهاز) باللغتين |
   | 37 صفًّا مسجَّلًا من 47 (`c5/routes.md`) | قراءاتٌ كما فوق، و432 سيناريو: الردّ، صفُّ الجلسة، كلُّ جدولٍ وعمود، الدفتر، LiveStamp، كعكةُ الجهاز، عدّادُ المعدّل |
   | البيعُ والتعليق `/pos/checkout` و`/pos/hold` | 141 سيناريو منها 7 متزامنة: المفتاحُ نفسُه أربع مرّات، صندوقان، آخرُ قطعة، كوبونٌ لمرّة، نقاط، سلّةٌ واحدة، تعليقٌ متوازٍ |
   | 22 دالّةً مجرّدة (`c5/vectors.mjs`) | 53 ألف متّجهٍ تقريبًا أمام PHP |
   | `hash('xxh128')` | 2,304 مدخلًا مقابل PHP، أطوالٌ 0–2299 وفوق 100 ألف |

3. **In progress:** الطفرات: 3,476 مولَّدة، قُتل 1,662 (منها 262 بالمتّجهات)، 99 غير مغطّاة، و1,715 لم يكتمل تجريبُها (انتهى وقتُ التشغيل الأوّل) — فلا يُستنتج منها شيء بعد. **كُتب ولم يُشغَّل أمام Laravel بعد:** تصحيحُ الفاتورة (7 مسارات) و`pos.lock` فوق طبقة C10. **Next:** تشغيلُهما، ثمّ المصفوفة، ثمّ إكمالُ الطفرات.

4. **Not complete / debt:**
   - الطفراتُ لم تكتمل؛ فلا مسارَ «مكتمل» بمعيار COMMON2 حتى الآن.
   - ما زال يخدمها Laravel: مساراتُ تصحيح الفاتورة السبعة، `pos.lock`، `receipt.paper`، وملفّا PDF (`receipt.pdf`، `printJobs.pdf`) لـC15.
   - 501 مسمّاة يمكن بلوغُها، فالبيعُ ليس مكتملًا: بيعُ متجرٍ له رسالةُ «استلمنا طلبك» على واتساب (ريبون)، والبيعُ الآجل الشهريّ حين يوزَّع المدفوعُ على فاتورةٍ لا طلبَ لها، وتفاصيلُ `BoutiqueDues`.
   - `recordMovement`: تعارضُ مفتاحٍ فريد بلا حركةٍ سابقة ⇒ 501 (Laravel يعرض نصّ خطأ القاعدة). لا يُبلَغ إلّا بصفٍّ فاسد.
   - `product_ids` للموسم تُقارَن مجموعةً: Laravel يقرؤها بلا ORDER BY.
   - صفحةُ الخطأ 403/404 المشتركة (T12) لم تصل إلى فرعي بعد.
   - الخصائص المشتركة المستثناة في `auto/known-gaps.json`.

5. **Measured speed:** تُحسب عند إغلاق الدفعة.

6. **Findings in Laravel:** لا اختلافَ ماليًّا ولا أمنيًّا حتى الآن. `GET /pos/till-customers/{رقمٌ فوق 64 خانة}` يردّ 500 (TypeError)؛ طوبق.

7. **Needs from others / questions:**
   - **C4** `settings/http.ts`: رسالةُ «حسابك غير مرتبط بأي متجر.» تُرسل لعميل JSON بلا ترجمة، وLaravel يترجمها.
   - **L-FND** `registerFromManifest`: لا يقبل اسمًا له صفّان (`Route::match`) لأنّ Adonis يمنع تكرار الاسم؛ سجّلتُ `POST /pos/stock-feed` بيدٍ باسم `pos.stock-feed:post`.

8. **Hooks needed in shared files** (`c5/hooks.py` يطبّقها في نسخة الاختبار):
   - `server/start/routes.ts`: أضف `import './routes_c5.js'`، واحذف سطرَي T3/T3D: ‎`/pos/checkout`‎ و‎`/pos/orders/:number/items/:item`‎ الأوّلُ الآن (سُجّل في C5)، والثاني حين يُسجَّل.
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
