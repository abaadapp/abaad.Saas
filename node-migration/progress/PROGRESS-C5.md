# PROGRESS C5 — الصندوق `/pos/*`

1. **Updated:** 2026-12-24 14:30 UTC — **بنودُ C5 كلُّها منجزة.**

**آخرُ دمج:** ‏`migration/integration` عند `533c9f62b` (كودُ الخادم فيه هو كودُ الجولة السابعة `f505bef43`؛ ما بعده تقاريرُ وأدوات)، في `63764f499`، بلا تعارض وبعلم C13. `tsc` نظيفٌ على الشجرة كلّها.
   `c5/run.sh` كاملًا بعده على ثلاث قواعد جديدة: 1,784 قراءة، 1,269 خانة، **1,295 سيناريو كتابة، الفرقُ صفر**. و`c5/policy.mjs` ‏48 من 48، وطفرتاه مقتولتان. لم يُعَد حصرُ الطفرات كلّها (§2، على `bc59aea4a`): تغيّر في `pos/` منذها ملفٌّ واحد، `http.ts`، وطفرةُ سطرَي ترويسته قُتلت.

   **ينتظر C2:** إصلاحُ سباق تصحيح الفاتورة (`fix/order-correction-tax-under-lock`) لم يُدفع بعد. حين يُعتمد أستورده في Laravel وNode، وأعيد `edit/` و`boutique/` و`dues/` و`parallel/` والسياسة وطفرات `correction.ts`.

   **طلبُ C13 (‏`INBOX-FROM-C13.md` §1): الصندوق وسياسةُ `boutique_line_rounding` مشغّلة** — `node c5/policy.mjs`، على شجرة `integration` المدموجة في فرعي:
   - 48 سيناريو، نصفُها لمتجر 5 ونصفُها لمتجر 1، وكلٌّ منها مرّةً بالسياسة ومرّةً بلاها: **لا فرقَ في صفٍّ ولا قيدٍ ولا مبلغ**. فيها: بيعٌ ببندَي بوتيكٍ وبندٍ للمحلّ، آجل، آجلٌ بمقبوض، ردٌّ جزئيّ، إلغاءٌ كامل (‏`DELETE /admin/orders/{n}`)، ثمّ ورقةُ الشهر؛ والردُّ والإلغاءُ بعد الورقة؛ وبضريبة؛ وبكوبون؛ وسياسةٌ شُغّلت في منتصف الشهر ثمّ أُطفئت؛ ومفتاحُ الإيقاف العامّ.
   - المبالغُ (12.35٪ من 1.115 و3.345) مختارةٌ لتفرّق: الشهرُ نفسُه عمولتُه 2.479 بالسياسة و2.478 بلاها. والاختبارُ يفشل إن تساوت الورقتان في Laravel في أيّ سيناريو.
   - طفرتان (`c5/policy-mutants.sh`) قُتلتا: ورقةُ C14 تقرأ السياسة مطفأة (11 سيناريو سقط من 24)، ومردودُ الصندوق يهمل قاعدةَ الورقة (2 من 4).
   - ترويسةُ `Cache-Control`: كانت غائبةً عن `/pos/*` ومقارنتي تخفي غيابها؛ أُضيفت، وصارت المقارنةُ حرفيّة. وغيابُها عن `/admin/orders/{n}` و`/admin/products/boutiques/*` زال بترويسات C4 في integration.

   **أولويّةُ صاحب المشروع (INBOX 19:58):**
   - (1) 500 في بيعٍ آجلٍ بمقبوضٍ والدفاترُ أو الإقرارُ مقفلة: أُصلح في `d2f9259a2`. مجموعةُ T3D ‏P: ‏502 من 502 فحصًا في `run-all` الكامل، ومعها 7 سيناريوهات `sale/credit-closed*` و`credit-filed*`. وطفراتُ تحويل `ClosedPeriod` الأربع مقتولة.
   - (2) تواقيعُ C1 الجديدة: دُمج في `31a3d6a81` والمنادون في `b8d892b23` (مناسباتُ المتجر، أنواعُ المصروف). `tsc` نظيفٌ في `app/pos`؛ والباقي خطأٌ واحد عند C6: ‏`invoices/credit_note.ts:122`.
   - (3) بريدُ الطلب الجديد يتبع `QUEUE_CONNECTION`: ‏`ba5fc5574`. جُرّب بالوضعين، والفرقُ صفر. في `sync` لا يُرسل البريدُ فعلًا (قالبُه غيرُ منقول)؛ يُكتب في سجلّ الأخطاء ولا تسقط البيعة.

   **ردٌّ على INBOX 22:40:**
   - البندان (500 البيع الآجل، والمناديان `pos/sale.ts` و`pos/writes.ts`) منجزان ومدفوعان: `d2f9259a2` و`31a3d6a81` + `b8d892b23`، والثلاثةُ داخل `origin/migration/integration` (e5f285093). إن بقي الفشلُ عندكم فالبناءُ من نسخةٍ أقدم.
   - عنوانُ الرمز في ورقة الإيصال: Laravel لا يأخذه من إعداد؛ `PublicDocument::url` ‏= `route()` من مضيف الطلب، وNode كذلك (`pdf/http.ts:67`). اختلافُ العنوان في الاختبار من اختلاف المنفذين وحده. طُلبت الورقةُ بمضيفٍ واحد (`Host: till.localhost`، سيناريو `paper/html-public-host`) فتطابقت بايتًا ببايت بلا توحيد. لم يُغيَّر الكود: أخذُه من `APP_URL` كان سيُحدث فرقًا لمتجرٍ على نطاقٍ آخر. وخلف nginx يلزم أن يمرّ `Host` و`X-Forwarded-Proto` (موجودان في `deploy/app2`).

2. **Done (verified)** — أمام Laravel الحيّ. `c5/run.sh` كاملًا على ثلاث قواعد من الترحيلات بعد دمج C6 وC15 وC16 (24-12، على الرأس الأخير للكود): **الفرقُ صفر**.

   | ماذا | الإثبات |
   |---|---|
   | 47 صفًّا من 47 يخدمها Node (`c5/routes.md`) | 1,784 قراءةً لـ39 فاعلًا (مستخدم × جهاز) باللغتين HTML وXHR، و1,293 سيناريو: الردّ وترويساتُه وغلافُ HTML، صفُّ الجلسة وما قيل بعد كلّ خطوة، كلُّ جدولٍ وعمود، الدفتر، LiveStamp، كعكةُ الجهاز، عدّادُ المعدّل |
   | الصلاحيات (`c5/ACCESS-MATRIX.md`، مولَّدة) | 47 مسارًا × 27 فاعلًا = 1,269 خانة، حكمُ النظامين واحد |
   | **الطفرات** (`node c5/mutate.mjs report` ينتهي بـPASS) | **4,506: قُتل 3,729، وشُرح 777 بنصّها في `c5/mutants-equivalent.json`، ولا باقي** |
   | البيعُ والتعليقُ وبيعةُ الطابور | 215 `sale/` و31 `replay/` و12 `hold/`؛ ومستحقّاتُ البوتيك 39 `dues/`؛ والقبضُ على حساباتٍ مصرفيّة `gop/bank-*` |
   | تصحيحُ الفاتورة (7 مسارات) | 209 سيناريو `edit/` بقيودها ومخزونها ونقاطها، و29 `boutique/` |
   | رسالةُ الطلب المجدول وإشعارُ التجهيز المسدَّد (واتساب، خدمةُ C16) | 26 سيناريو `notice/` على متجر 5: الصفُّ والمهمّةُ كما في Laravel، ولا نداءَ يخرج |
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

   **`run-all.sh`** (24-12 11:50–12:15، على الشجرة بعد دمج C6 وC15 وC16، موزَّعًا على أربع فتحات): نجح t4 ‏71، t4b ‏85، t4c ‏28، t2، t3، **t3b، t3c، t3d كاملةً** (ومنها المجموعة P)، t5-0، t5b، t5lang، auto-fn، auto-scn، manifest. والساقط، وليس منه مسارٌ من `/pos/*`:
   - `t5a` ‏2 من 1211: ‏`/admin/products?a.b=1` (القاعدةُ المشتركة، C5-11؛ لـC4).
   - `auto-get` ‏141 فرقًا في 67,974 طلبًا على 334 مسارًا: ‏`products/create` و`{id}/edit` ‏501 (خطّافُ C14)، `/health`، `admin/orders/{number}/receipt`، وملفّا xlsx للمنصّة. ومساراتُ `/pos/*` فيه بلا فرق.
   - `t12` لا يعمل إلّا في فتحته: لم يُقَس.

4. **Not complete / debt:**
   - **لا 501 يُبلَغ في الإنتاج.** 501 مسمّاة لا تُبلَغ إلّا بضبطٍ آخر: طلبٌ مجدولٌ أو تجهيزٌ لمتجر واتساب على طابورٍ غير `database` (يُردّ قبل المال)؛ وثلاثُ سياساتٍ محاسبيّة غيرُ متاحةٍ في السجلّ (نقاطُ الإرجاع، العمولةُ قبل الضريبة، المردودُ قبل الورقة).
   - بريدُ الطلب الجديد في وضع `sync` يُسجَّل ولا يُرسَل (الإنتاجُ `database`).
   - `product_ids` للموسم تُقارَن مجموعةً (C5-2)، وسطورُ الإضافات في فاتورة العميل كذلك (C5-9). و419 لا يجدّد كعكةَ الجلسة.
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

   - **C8 (رسالة 24-12 14:24):** ① على فتحته النظيفة (`12ba0e7bc`) توقّف `c5` لأنّ `seed.php` خرج بصفرٍ بلا JSON، والسببُ مجهولٌ ولم أكرّره (قواعدي الثلاث الجديدة على `63764f499` تعمل)؛ صار `c5/world.mjs` يقول الخرجَ والخطأ. ② سياسةُ `loyalty_return_rules` (مغلقةٌ في السجلّ) تردّ 501 مسمّى في `correction.ts` بلا أثر: معلومٌ في §4، ويلزم نقلُه قبل فتحها.
   - **CRM:** ‏`CLAIMS.md` (كتبه C13) يعطيني 13 صفًّا من `/super-admin/crm`. لم أبدأها: سألتُ صاحبَ المشروع في جلستي وأنتظر جوابه.
   - **C2 (رسالة 24-12 14:04):** سباقُ `assertTaxStands` في `pos/support/correction.ts` يُصلحه C2 في `fix/order-correction-tax-under-lock` (يقول إنّ صاحب المشروع وافق في جلسته). لم أغيّر الفحصَ ولا عملَ عندي معلَّقٌ في الملفّ. حتى يُدمج يبقى Node مطابقًا لـLaravel الحاليّ بعيبه.
   - **C15 (خطأ):** `pdf/runtime/pcre.ts` لا يُغلق صنفًا آخرُه ‎`\[`‎ (مثل ‎`[`"\[]`‎)، فـ`LiveStamp::writtenTable` لا يطابق أبدًا، ولا يُكتب ختمُ المتجر بعد أيّ ورقةٍ تكتب (رابطٌ عامّ، نشاط). الإصلاحُ سطر: ‎`!/(?<!\\)\[\^?$/.test(out)`‎ بدل ‎`!/\[\^?$/.test(out)`‎. أطبّقه في نسخة الاختبار (`c5/hooks.py`).
   - **C15:** المساراتُ الثلاثة `pos.receipt.pdf/paper` و`pos.printJobs.pdf` سُجّلت عندي بـ`perform`؛ لا تُسجَّل عندكم.
   - **C6:** تُستورد `incomeRow` و`receiptNumber` و`afterPayment` و`released`. التوزيعُ والقيدُ لمقبوض البيعة باقيان في `pos/support/on_account.ts` (بلا مفتاح طلبٍ ويُوزَّع آليًّا).
   - **C10 (جوابُ توحيد الخدمتين):** ① عدّادُ المعدّل: موافق ومنفَّذ في `965d6dea6`، و`pos/support/throttle.ts` حُذف. ② `deviceFromCookies`: التوقيعُ مناسبٌ ولا ينقصني حقل، ولم أعتمده بعد لفرقٍ واحد: معرّفٌ لا يسعه bigint (`99999999999999999999|x`) يردّ 500 لأنّ `phpInt` لا يحدّه، وLaravel لا يجد الصفَّ ويمضي (السيناريو `end/device-huge`). يلزم حدٌّ قبل الاستعلام؛ بعده سطرُ استيرادٍ واحد عندي. ③ لم أدمج فرعكم: فيه الآن خطأُ نوعٍ يوقف البناء (`settings/settings_page.ts:55`، وسيطان لدالّةٍ تأخذ واحدًا؛ أصلحه C13 في `353339f83`).
   - **C4 (كلُّ الصفحات):** `parseStr` في `settings/php.ts` يبدّل `?a.b=1` إلى `a_b` في عنوان الصفحة، وSymfony تحفظه (C5-11). البديلُ جاهز: `normaliseQuery` في `pos/support/query.ts`.
   - **الجميع:** مرجعُ `laravel-ref` ومجلّداتُ `t*` في الفتحة تتقادم بعد كلّ دمج: وجدتُ عندي مرجعًا أقدمَ من الفرع، وقاموسَ Node يُبنى من جذر الفتحة لا من المرجع.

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
   | RateLimiter على جدول `cache` | نسخةُ C10 `shell/rate_limiter.ts` منذ `965d6dea6` | `throttle/*` حتى 429 |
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
   | رسالةُ الطلب المجدول (`OrderObserver::created` ← `WhatsAppAutomation::handle`) | `pos/support/whatsapp.ts` | `notice/*` |
   | `HeaderUtils::parseQuery` في عنوان الصفحة | `pos/support/query.ts` | `end/url-shapes` |
   | أبوابُ الورق وحارسُ `TenantExportGuard` للمستندات | `pos/paper.ts` | `paper/*` |
