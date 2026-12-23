# PROGRESS C5 — الصندوق `/pos/*`

1. **Updated:** 2026-12-23 15:20 UTC · أوّلُ إيداع · عملٌ فعليّ ≈ 80 دقيقة (منها 16 تهيئةُ البيئة).

2. **Done (verified)** — أمام Laravel الحيّ، الفرقُ صفر:

   | ماذا | الإثبات |
   |---|---|
   | سلسلةُ المجموعة (throttle، الباقة، pos.branch بجهاز الصندوق، الدعم) | 1,632 قراءةً مقارَنة لـ39 فاعلًا (مستخدم × جهاز) باللغتين |
   | 30 مسارًا مسجَّلًا من 47 (`c5/routes.md`) | قراءاتٌ كما فوق، و170 سيناريو كتابة: الردّ، صفُّ الجلسة، كلُّ جدولٍ وعمود، الدفتر، LiveStamp، كعكةُ الجهاز، عدّادُ المعدّل، ومنها 6 متزامنة |
   | `hash('xxh128')` | 2,304 مدخلًا مقابل PHP، أطوالٌ 0–2299 وفوق 100 ألف |

3. **In progress:** صفحةُ الصندوق نفسُها والكتالوج وتفاصيلُ الطلب. **Next:** البيع والتعليق، ثمّ تصحيحُ الفاتورة، ثمّ الطفرات.

4. **Not complete / debt:**
   - لم تُشغَّل طفراتٌ بعد؛ فلا مسارَ «مكتمل» بمعيار COMMON2 حتى الآن.
   - 17 مسارًا ما زال يخدمها Laravel. منها `pos.lock` (يهدم الجلسة: مالكُها Laravel حسب T4C)، وملفّا PDF (`receipt.pdf`، `printJobs.pdf`).
   - `recordMovement`: تعارضُ مفتاحٍ فريد بلا حركةٍ سابقة ⇒ 501 (Laravel يعرض نصّ خطأ القاعدة). لا يُبلَغ إلّا بصفٍّ فاسد.
   - الخصائص المشتركة المستثناة في `auto/known-gaps.json`.

5. **Measured speed:** تُحسب عند إغلاق الدفعة.

6. **Findings in Laravel:** لا اختلافَ ماليًّا ولا أمنيًّا حتى الآن. `GET /pos/till-customers/{رقمٌ فوق 64 خانة}` يردّ 500 (TypeError)؛ طوبق.

7. **Needs from others / questions:**
   - **C4** `settings/http.ts`: رسالةُ «حسابك غير مرتبط بأي متجر.» تُرسل لعميل JSON بلا ترجمة، وLaravel يترجمها.
   - **L-FND** `registerFromManifest`: لا يقبل اسمًا له صفّان (`Route::match`) لأنّ Adonis يمنع تكرار الاسم؛ سجّلتُ `POST /pos/stock-feed` بيدٍ باسم `pos.stock-feed:post`.

8. **Hooks needed in shared files** (`c5/hooks.py` يطبّقها في نسخة الاختبار):
   - `server/start/routes.ts`: أضف `import './routes_c5.js'`، واحذف سطرَي T3/T3D: ‎`/pos/checkout`‎ و‎`/pos/orders/:number/items/:item`‎ **عند تسجيلهما في C5** (لم يُسجَّلا بعد، فالحذفُ في نسخة الاختبار وحدها).
   - `server/package.json`: ‎`bcryptjs@^3`‎ (يلزم C4، ويُستورد عبر `settings/http.ts`).

9. **Ported services:**

   | PHP | TypeScript | الإثبات |
   |---|---|---|
   | `PosTerminal`، `User::worksAt` | `pos/support/terminal.ts` | HTTP |
   | `TillActivation` | `pos/support/activation.ts` | 20 سيناريو |
   | `PosCashier` | `pos/support/cashier.ts` | HTTP |
   | `TillTicket` | `pos/support/ticket.ts` | الإصدارُ والإلغاء بـHTTP؛ `attribute` لم يُختبر بعد |
   | `PrintJobs` من جهة الصندوق، و`release` (يحتاجه C4 لحذف الفرع) | `pos/support/print_jobs.ts` | 27 سيناريو؛ `release` في استبدال الجهاز |
   | `Books::recordMovement` | `pos/support/movements.ts` | 23 سيناريو بالقيد |
   | `CustomerFlags::context`، `TillCustomers` | `pos/support/flags.ts` | HTTP |
   | `CouponLimits::identity/refusal`، `Coupon::discountFor`، `customerFor` | `pos/support/coupons.ts` | 24 سيناريو |
   | `FlowerOrder` (المناسبات) | `pos/support/flower.ts` | 10 سيناريوهات |
   | `TillStock`، `Stock::availabilityResolver` | `pos/support/till_stock.ts` | HTTP |
   | `Demo::receipts/heldOrders`، `Search::fold`، `Customers::idsByPhone`، `ReceiptVisibility` | `pos/support/receipts.ts` | HTTP |
   | RateLimiter على جدول `cache` | `pos/support/throttle.ts` | سيناريوهان حتى 429 |
   | سياقُ معاملةٍ لطلب HTTP فوق سياق C3 | `pos/support/work.ts` | يستعمله ما فوقه |
