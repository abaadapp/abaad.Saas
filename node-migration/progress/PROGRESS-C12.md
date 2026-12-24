# PROGRESS C12 — حسابات المنصّة (الشركات، التسجيل، الاشتراكات، الباقات، الإضافات، الفواتير، المستندات)

> **🔴 ملاحظةٌ أمنيّة للمنسّق (C12-3) — 2026-12-24.** Laravel **في الإنتاج** يكتب كلمةَ مرور مالك المتجر **نصًّا صريحًا** في جدول `sessions` (الحمولةُ base64 لا تعمية):
> 1. عند رفض نموذج إضافة الشركة أو تعديلها أو حسابها: `_old_input.login_password` — `dontFlash` في `bootstrap/app.php:86` لا يعرف إلّا `google_api_key` فوق افتراضيّات Laravel.
> 2. عند نجاح `POST /super-admin/businesses/{id}/account`: يُلحقها بنصّ الشريط (`BusinessController::account`).
>
> **Node لا يفعلهما (فرقٌ مقصود بقرار المالك):** تُنزع من المدخل المحفوظ، ويقول الشريطُ «تم تغيير كلمة المرور» بلا قيمتها. وكلُّ سيناريو يرسل كلمةَ مرورٍ يُفتَّش فيه عنها في جلسة Node وردوده. **المقترح لـLaravel (لم أمسّه):** إضافةُ `login_password` إلى `dontFlash`، وحذفُ `$shown` من `account()`، والنظرُ في مسح الجلسات القائمة. ومثلُها عند الموظّفين: `issued_password` في `EmployeeController` ‏(240، 1310) — لـC4.

> **🔴 لـC13 وكلّ من يمسك وصلةَ قاعدة — 2026-12-24.** خمسةُ سداداتٍ متزامنة كانت **تُجمّد خادم Node كلَّه** حتى إعادة تشغيله (كلُّ طلبٍ بعدها ينتظر بلا نهاية). السبب عندي، منذ رُبطت الأرشفة (`a52df42f1`…`0a6e47cee`): الطلبُ يمسك وصلةً، والأرشفةُ تطلب ثانيةً من المجمع نفسه (`ABAAD_DB_POOL` = 4)، فأمسك أربعةٌ وانتظر كلٌّ الآخر. المالُ كان مودَعًا قبلها، فلم يُكتب خطأ. **أُصلح في `edb234f9f`** (الأرشفة على وصلة الطلب، ولا يمسك القسمُ آخرَ وصلةٍ في المجمع) وله أربعةُ سيناريوهات متزامنة فوق سعة المجمع. **لا يُدمج فرعي بأقدمَ منه.** والنمطُ قد يوجد عند غيري: كلُّ شيفرةٍ تنادي `db.query`/`db.connect` من المجمع وفي يدها `client` — يُفحص بعد الدمج، فالمجمعُ واحدٌ للجميع وصمّامي لا يحمي إلّا طلباتِ C12.

## 1. Updated
2026-12-24 · الرأس: انظر آخر commit على الفرع. القاعدة وقت القياس: `base-2` + `t12-platform` + `c4-settings`.
القاعدة: `base-2` + دمج `migration/t12-platform` (حارس المنصّة وخصائصها المشتركة تُستورد ولا تُعدَّل).

## 2. Done (verified)
الإثبات: `c12/writes.mjs` — السيناريو نفسه على Laravel ثمّ Node من لقطة قاعدة واحدة؛ يُقارَن الردّ، وصفّ الجلسة، و**كلّ جدول وعمود** (ومنه `activity_logs`)، ونصّ أعمدة JSON حرفًا بحرف، وختم LiveStamp. البذور عبر خدمات Laravel نفسها (`c12/seed.php`).
**آخرُ تشغيلٍ كامل مجتمعًا (2026-12-24، على `31eafc770`، المجموعاتُ 01–17 كلُّها، أربعُ نسخ `--shard i/4`): 1529 سيناريو، 0 ساقط، و3 محجوبةٌ على C16 لا تُعدّ ناجحة.** قبله تشغيلان: 1513 (0 ساقط)، و1365 (سقط 2 من ساعة الاختبار وترتيب الصفحة، وأُصلح سببُهما).
**العطلُ المزروع (`15-faults`، 40 سيناريو):** مُشغّلٌ في قاعدة الاختبار يرفض أوّلَ ن كتابة على الجهتين — فتُقاس إعادةُ المحاولة وحدُّها، والخطأُ غيرُ المتوقَّع. كشف ثلاثةَ فروقٍ في Node أُصلحت (`19ce01a4c`)، منها C12-9.
**`get-parity`** لصفحات القسم (أُعيد 2026-12-24 بعد إصلاح المجمع): 20 مسارًا، 675 فحصًا (كلُّ الأدوار، عربيّ/إنجليزيّ، HTML/XHR)، **0 فروق، 0 ردود 501**؛ غيرُ الحتميّ الوحيد `clientKey` ‏(UUID عشوائيّ).
**الأدوار** (`c12/roles.md`، مولَّدةٌ بمعرّفاتٍ موجودة، أُعيدت 2026-12-24 بعد مسارات الأرشفة والورق): 92 مسارًا مسجَّلًا × 8 فاعلين، 0 فروق، ولم يكتب أيُّ دورٍ مرفوضٍ صفًّا.
فحصُ النصوص `c12/strings.py`: ‏708 نصوصٍ عربيّة كلُّها حرفًا من مصدر Laravel.
**خطواتُ `c12/run.sh` على `31eafc770`، موزّعةً على النسخ لا في أمرٍ واحد:** الثوابت، وجدولُ المسارات (113)، والنصوص، والسيناريوهات، وget-parity: PASS. **الأدوار: لا فرقَ بين Laravel وNode، لكنّ الخطوة خرجت بـFAIL** لأنّ `roles.md` المحفوظ خالف المولَّد في سطرَي `platform-attachments/{attachment}`: المصفوفةُ كانت تطلب المرفقَ رقم 1 ثابتًا، وهو مرفقٌ آخر على كلّ نسخة. صار المعرّفُ من البذرة، وأُعيدت على ثلاث نسخ: 92 × 8، 0 فروق، والملفُّ مطابقٌ عليها كلِّها (وصار حذفُ المرفق يُقاس على مرفقٍ موجود: 303 لا 404). وtsc بلا خطأٍ في ملفّات القسم.
**طفراتُ T12 العشر (INBOX 15:30): 10 من 10 مقتولة** — `c12/scenarios/09-list.mjs` ‏(6 سيناريوهات) و`c12/t12-mutants.mjs` (يقرأ نصوصها من `t12/mutate.mjs`): سبعٌ في جولةٍ، وm130/m140/m141 بعد تقوية سيناريوهاتها.

**رقمُ السجلّ 1234567 مقابل 1122 (INBOX 20:10) — السبب:** سيناريو `doc/بياناتُ المزوّد` كان يُدخل صفًّا ثانيًا لمفتاح `legal_cr` فوق صفّ البذرة، و`PlatformDocuments::provider` يقرأ المفاتيح بـ`pluck` بلا ترتيب فيغلب آخرُ صفٍّ يُقرأ؛ ومرجعُ Laravel مثبَّتٌ على `enable_indexscan=off` ‏(`servers.sh`) وNode لا، فاختلف ترتيبُ القراءة. عيبُ سيناريو، أُصلح في `70e4ba625` (يحذف قبل أن يُدخل)، والفرعُ المدموجُ أقدمُ منه. وملاحظةٌ لـLaravel: لا قيدَ فريدًا ظهر في الترحيلات على مفاتيح إعدادات المنصّة، فصفٌّ مكرّرٌ في الإنتاج يجعل بيانات المزوّد على المستندات غيرَ محدّدة. و`routes.md` محدَّث (`--check` ناجح).

**السقوطُ الثلاثة بعد الدمج (INBOX 15:50) — السبب، لا إعادة تشغيل:** أُعيد إنتاجُه بأداة نسخة الدمج نفسها (`2bdcc65f`) تحت ضغط المعالج: 11 سقوطًا في 81 تشغيلًا، كلُّها فرقٌ واحد: **ترتيبُ أسماء الجداول** في كائن المقارنة (`loose` بلا `canon`) — لا صفَّ ولا حالةَ ولا مبلغَ اختلف. عيبُ أداةٍ أُصلح في `22f30b6c`. والثالث (صفُّ بذرةٍ عبر 60 ثانية): «الآن» صار ما كُتب منذ بدأ التشغيل نفسُه، لا قربًا من ساعة الحائط. وأُضيف `c12/races.mjs` يكرّر كلَّ سيناريو متزامنٍ على كلّ جانبٍ وحده ويعدّ نتائجه: 16 سيناريو × 8 جولات تحت الضغط ⇒ 15 بنتيجةٍ واحدة في الجانبين، وواحدٌ متعدّدٌ في Laravel وحده (C12-6).

| المسارات (31) | ما أُثبت |
|---|---|
| `plans` ‏POST/PUT · `plans/{id}/policy-price` | الإضافة والتعديل والسقوف والقدرات والقطاع |
| `subscriptions/{id}` ‏PUT/DELETE | المزامنة مع المتجر، التنزيل المتجاوز، المنحة بسبب، القطاع |
| `businesses/{id}/renew`, `/upgrade` · `invoices/{id}/cancel` | السعر (سياسة/اتفاق/دورة)، ورقة الفاتورة المجمَّدة، الترقيم، التزامن |
| `subscriptions/addons` ‏(store/update/plans/launch) · `invoice-corrections` | الكتالوج والإطلاق وحرّاسه |
| `addon-orders/*` · `businesses/{id}/addon-orders(/many)` · `/addons` · `business-addons/*` | الطلب، التسعير، الفاتورة الواحدة، الملحق، التجديد، المنحة، الإنهاء |
| `businesses/{id}/agreement(/preview)` | محرّر الاتفاق بنسخه وتحذيراته |
| `businesses/{b}/invoices/{i}/link/*`, `/addendum` · `businesses/{b}/addendum` · `agreements/{id}/link` | الروابط والملاحق |
| `businesses/{id}/attachments` · `platform-attachments/{id}` ‏DELETE | الرفع والحذف |
| `platform-invoice-design` ‏GET/POST | الإعدادات والقراءة |

### الطفرات (`c12/mutate.mjs`، مولَّدة من شجرة TypeScript، كلُّ ملفّات القسم)
**4325 = 4066 مقتولة (94٪) + 259 لم تُقتل، ولا مفتوحَ بلا سبب.** كلُّ واحدةٍ من الـ259 بملفّها وسطرها وسببها في `c12/MUTANTS.md`، و`mutants-report.mjs` يخرج بـ1 إن ظهرت طفرةٌ بلا سبب.

| الصنف | العدد | |
|---|---|---|
| مبرَّرةٌ كتابةً | 216 | مكافئ 76 · المحقّقُ يسبق الحارس 42 · حارسٌ مكرّر 37 · قيمةٌ بديلةٌ لا تُطلب 34 · لا يظهر إلّا في سباق 21 · لحظةٌ بعينها 6 |
| **غيرُ مختبَرة (دَين)** | **43** | 41 خلف ميزاتٍ مطفأة (الحذفُ النهائيّ والبريد)، و2 ينتظران C16 |

حدودُ هذا القياس: التبريراتُ قراءةٌ للشيفرة ولمن ينادي السطر، لا برهانٌ آليّ؛ والسيناريوهاتُ المتزامنة خارج جولة الطفرات؛ وأغلبُ المقتولة نُقل من جولاتٍ سابقةٍ لنصٍّ لم يتغيّر ولم يُعَد قتلُه؛ ونحو 70 طفرةً زالت بحذف شيفرةٍ لا يستدعيها أحد (ألوانُ الورق التي حلّت محلَّها أصنافُ C15، و`pricing.describe`، و`quoteOnly`).
سيناريوهاتُها الجديدة: `12-money` … `17-tail`. ولم يُخفَّف توقّعٌ قائم؛ والمقارنةُ مجموعةً (`sets`) لقائمتين يقرؤهما Laravel بلا ORDER BY وحدهما: `plan_ids` و`sources` ‏(C12-2).

### `run-all.sh` كاملًا (2026-12-23، 19:30–20:14 UTC، فتحةُ C12) — خرج بـ1
**13 خطوة PASS:** ‏t4 (71)، t4b (85)، t4c (28)، t2، t3، t3b، t3c، t5-0، t5a، t5lang، auto-fn، auto-scn، manifest. **وأربعٌ FAIL، وأسبابُها:**

| الخطوة | ما سقط | السبب | الحال |
|---|---|---|---|
| auto-get | مسارا Excel لي: ‏`body-html` ‏2 مقابل 0 | الأداةُ تقارن بايتات حاوية ZIP نصًّا؛ أجزاءُ الملفّ متطابقةٌ كلُّها (`xlsxDiff`، قيس على المسارين). ردودُ 501 الـ88 كلُّها لمساراتٍ ليست لي | **مفتوح:** يحتاج سطرًا في أداةٍ مشتركة (§8) |
| t5b | 7 من 2143 («الدفاتر مقفلة حتى اليوم») | التشغيلُ عبر منتصف ليل مسقط (20:00 UTC) و`TODAY` يُحسب مرّةً عند البدء (`t5b/run.mjs:17`)، والخادمان كتبا الشيءَ نفسه | أُعيد بعد منتصف الليل: 2136 من 2136 |
| t3d | 2 من 2510 (مرتجعان معًا لبندين في فاتورة، أحدهما على Laravel والآخر على Node) | **سباقٌ حقيقيّ بين النظامين** — انظر §7 | **مفتوح:** تكرّر عند إعادة مجموعة X (2 من آخر 4 تشغيلات) |
| t12 | لم تعمل | ‏`t12/run.mjs` يرفض أيَّ فتحةٍ غير `abaad_t12` | **لم تُختبر هنا** |

## 3. In progress · Next
ربطُ جرس واتساب وصفحة الشركة متى وصلت أصنافُ C16 ← إعادةُ `run-all.sh` بعد الدمج عند C13.

## 4. Not complete / debt
**ردودُ 501 المسمّاة الباقية (لا يُعدّ مسارُها مكتملًا):**
- **كلُّ صفحات القسم حين يكون في القاعدة صفُّ `whatsapp_connections` أو `whatsapp_sender_adoptions` أو `whatsapp_client_links`، ومنه خطُّ المنصّة نفسِه** (جرسُ T12) — ينتظر C16 (§7). هذا أكبرُ عائقٍ قبل أيّ تحويل.
- `businesses/{id}` ‏GET لمتجرٍ له رقمٌ أو تبنٍّ أو رابطُ عميل، ووضعُ ربط التجّار `abaad_app` — ينتظر C16.
- `businesses/purges` و`purge*` حين تُفعَّل ميزةُ الحذف النهائيّ (مطفأةٌ في المرجع)، والبريدُ حين يُضبط، وسجلُّ مهمّة الطباعة الملغاة.

**أُغلق منذ التقرير السابق:** أرشفةُ أصل الفاتورة PDF بعد السداد، وأرشفةُ وثيقة التسجيل، ومعايناتُ الورق وزرّا الأرشفة (بأصناف C15)؛ و`send-documents` مع خطّ المنصّة الموصول.
**قيدٌ على ما أُثبت في الأرشفة:** يُقارَن صفُّ المرفق ومسارُه ووقتُه؛ وبصمةُ الملفّ وحجمُه يختلفان حتمًا (mPDF أمام Chromium)، ومطابقةُ شكل الورقة إثباتُها عند C15. وفي السدادين المتزامنين يُستثنى جدولُ `platform_attachments` تصريحًا (C12-1).
- **مساراتُ PDF العشرة** بعلامة «—» في `c12/routes.md` مسجَّلةٌ عند C15؛ و`documents/templates/{id}/preview` بلا صاحبٍ حتى يصل `public.sign` من C6؛ و`purges/{runId}/download` خلف الميزة المطفأة.

## 5. Measured speed
≈ 3,000 سطر PHP من الخدمات والمتحكّمات و31 مسارًا في ≈ 2.5 ساعة (بلا الطفرات).

## 6. Findings in Laravel
- **C12-1 (سباق، بلا أثر ماليّ):** سدادان متزامنان للفاتورة نفسها: لا يُمدّ إلّا مرّة، لكنّ أرشفة PDF بعد الإيداع تتسابق فيُكتب في السجلّ «أصل الفاتورة المحفوظ ضاع أو تغيّرت بصمتُه» وهو لم يضِع، وتُحفظ نسخة ثانية (`SubscriptionFile::invoicePdf`).
- **C12-2 (عرض):** ترتيب بنود الملحق المتعدّد غير حتميّ: `whereIn(...)->get()` بلا `orderBy` ‏(`UnifiedAgreement::addendum`). Node يرتّب بالمعرّف. وكان هذا يُسقط سيناريو `many/` متقطّعًا (autovacuum يبدّل ترتيب الصفحة)؛ ثُبّتت الحالةُ بـ`VACUUM FULL` قبل كلّ سيناريو والمقارنةُ كاملة.

- **C12-3…C12-7:** في `docs/LARAVEL-DIFFERENCES.md` (قسم C12). الأهمّ أمنيًّا: C12-3 — كلمةُ مرور المالك تُحفظ نصًّا في الجلسة عند رفض النموذج.

## 7. Needs from others / questions
- **C16 — عائقٌ كبير لي: متى رُبط خطُّ المنصّة نفسُه (وهو مربوطٌ في الإنتاج على الأرجح) ردّت كلُّ صفحات `/super-admin` ‏501.** يكفيه جذران في `c16/gen/roots.php`: ‏`WhatsAppSender::bell` و`WhatsAppClientLinks::recent`؛ وT12 متوقّف فأربطهما أنا في `panel_props.ts` فور وصولهما. ثلاثةُ سيناريوهاتٍ عندي تنتظرهما بعلامة `BLOCKED` (لا تُعدّ ناجحة، وتسقط متى زال الـ501).
- **C16 — صفحةُ الشركة (`GET /super-admin/businesses/{id}`) لمتجرٍ له رقمٌ مربوط ما زالت 501.** أصنافُكم المولَّدة جهةُ التاجر وحدها. أحتاج في `c16/gen/roots.php`: ‏`App\Http\Controllers\SuperAdmin\WhatsAppController::businessView` (وهي تجرّ `WhatsAppBillingLock::{brief,platformView,stateOf}`، `WhatsAppClientLinks::view`، `WhatsAppOwnApp::reviewView`، `WhatsAppPrices::{estimateView,summary}`)؛ ثمّ أناديها بـ`call('WhatsAppController', 'businessView', [{model:'Business', id}])` مكان الرفض في `support/connections.ts`. **ولـL-T12 معكم:** ‏`WhatsAppSender::bell` و`WhatsAppClientLinks::recent` لجرس اللوحة، وإلّا بقيت 501 على **كلّ** صفحات `/super-admin` متى وُجد صفُّ ربط.
- **C6 — معاينةُ القالب (`super-admin.documents.templates.preview`)** ترسم `public.sign` وقد ولّدتموها: إمّا أن تسجّلوا المسار، أو تصدّروا دالّةً ترسمها وأسجّله. هو آخرُ مسارٍ في القسم بلا صاحب.
- **C15 — استُعملت أصنافُكم للأرشفة** (`SubscriptionFile.invoicePdf`، `SignupDocuments.archive`، `PlatformPaper.html`) بعد دمج فرعكم في فرعي؛ الجسرُ `platform_accounts/support/archive.ts`. المحرّكُ يرفض Chromium الكامل («Target position can only be set for new windows») ويقبل `headless_shell` وحده: يُذكر في `PDF-CUTOVER.md`.
- **C13 — للدمج:** فرعي يحوي الآن `migration/c15-pdf` ‏(`5efb04568`)، وخطّافاته في `c12/hooks.py`. مساراتُ PDF العشرةُ الباقية في `c12/routes.md` بعلامة «—» مسجَّلةٌ عند C15.
- **C5 (‏`/pos/*`) وL-T5B (مالكُ `t3d/`) — مرتجعان متزامنان لبندين من فاتورة: السببُ مؤكَّدٌ من المصدر، وهو في Laravel.** `OrderCorrection::setQuantity` ينادي `assertTaxStands($order)` **قبل** `lockOrder`: يقارن `$order->tax` المقروء عند دخول الطلب ببنودٍ يقرؤها الآن (`$order->items()->get()`)؛ فإن أودع تصحيحٌ آخر بينهما اختلفا، ورُفض الطلبُ بـ«تغيّر إعداد الضريبة…» والإعدادُ لم يتغيّر. Node سليم. لا يُكتب شيءٌ خاطئ ولا يختلف مبلغ. **المقترح:** نقلُ `assertTaxStands` إلى ما بعد القفل (وهو من صنف «الفحص قبل القفل»، ملاحظة 7 في تقرير C13). يُرى حين يكون أحدُ الطلبين على Laravel والآخر على Node؛ ولم يُرَ والاثنان على Laravel، وليس في الشيفرة ما يمنعه. لإعادته: `T3D_GROUPS=X bash t3d/run.sh x` ‏(سقط في 2 من 4). **مفتوحٌ حتى يؤكّد C5 أو المنسّق استلامه.**
- **L-T12:** ‏`t12_controller.ts` لا يستهلك `inertia.clear_history` من الجلسة بعد أوّل صفحة كما يفعل Laravel (المتصفّح يمحو سجلَّه المعمّى في كلّ صفحةٍ لا مرّةً واحدة). سطران في `platform_accounts/http.ts` ‏(send) يفعلان ذلك؛ وC4 مثله.
- **L-T12:** ‏501 «whatsapp sender bell» في `panel_props.ts` يُسقط **كلّ** صفحات `/super-admin` متى وُجد صفّ في `whatsapp_connections` أو `whatsapp_client_links` — يشمل صفحاتي. وصفحة 419 في `platformGuard` نصّ خام (أسبقها هنا بفحصٍ مطابق).
- **L-T11:** ‏`isUsable`/`sendAccountProblem` في وحدة تُستورد بلا متحكّم.
- **L-T5B:** ‏`setup.sh` يستدعي `t12/oracle.php` فيُرفض خارج فتحة t12 وينتهي بخطأ (الثوابت المودَعة تكفي).
- مسارات `businesses/{id}/whatsapp*` ‏(9) في `WhatsAppController` و`WhatsAppBillingController`: هل هي لي أم لـL-T11/L-T12؟ أعدّها لهم إلى أن تقول غير ذلك (C12.md يستثني whatsapp).

## 8. Hooks needed in shared files (`c12/hooks.py` يطبّقها على نسخة الاختبار)
- `auto/lib.mjs` ‏(compareResponses): ردٌّ نوعُه `…spreadsheetml.sheet` يُقارَن بأجزائه عبر `c2/unzip.mjs` لا ببايتاته؛ وإلّا سقط `auto-get` على مساري Excel. (غيرُ مطبَّقٍ في `hooks.py`: أداةُ قياسٍ مشتركة.)
- **من C15 (الأرشفةُ تحتاجها):** `await import('./routes_c15.js')`، والحزم `pdf-lib` ‏1.17.1 و`sharp`، ومتغيّرا البيئة `ABAAD_PDF_CHROMIUM` و(في الحاوية وحدها) `ABAAD_PDF_NO_SANDBOX=1`. بلا متصفّحٍ يُسجَّل السدادُ وتُكتب «تعذّرت الأرشفة» في السجلّ.
- **المرجعُ في الاختبار:** `QUEUE_CONNECTION=database`، و`META_GRAPH_URL` على منفذٍ مغلق، وقيمٌ اصطناعيّة لـ`META_WHATSAPP_APP_*` و`GOOGLE_BUSINESS_*`.
- `server/start/routes.ts`: ‏`await import('./routes_c12.js')` بعد `routes_t12`.
- `server/config/bodyparser.ts` ‏`multipart.processManually`: ‏`/super-admin/businesses/:id/attachments`، `/super-admin/signup-requests/:id/attachments`، `/super-admin/businesses`، `/super-admin/businesses/:id`.

- **C10/C13:** عنوانٌ موجودٌ بفعلٍ آخر (`GET /super-admin/plans`): Laravel يردّ 405 وNode ‏404 — لا يوجد 405 في الخادم أصلًا، فهو لكلّ الأقسام.

## 9. Ported services
| PHP | TypeScript (`server/app/platform_accounts/support/`) |
|---|---|
| `Billing::{price,renew,upgrade,pendingRenewal,issue,nextNumber,markPaid,start,settleLegacy,cancelRenewal,extend}` · `WhatsAppPacks::settle` · `InvoiceCorrectionsSwitch::set` | `billing.ts`, `cycle.ts` |
| `Addons\AddonOrders` كلّها | `addon_orders.ts` |
| `Addons\{Catalog, PricingPolicy (بلا migrate), AdminGrants}` · `Sectors` · `PlanLimits::exceededBy` | `pricing.ts` |
| `Agreements\UnifiedAgreement` كلّها · `PlatformDocumentTemplate::{content,contentHash,legallyApproved}` | `agreements.ts` |
| `Agreements\AgreementEditor` · `Agreement::{resolve,validate}` · `NewCompanyAgreement::seal` | `editor.ts` |
| `Platform\PlatformPaper::{freeze,worded,share*,linkDays,forInvoice}` (بلا HTML) | `paper.ts` |
| `Platform\PlatformInvoiceDesign` · `PlatformBilling` · `PlatformDocuments::provider` | `design.ts` |
| `PlatformDocuments::{issueComposed,reissueToken,number,hash,intact,signatureDataUri}` | `documents.ts` |
| `Platform\SubscriptionFile::{linked,parts,summary,describe,archiveState,kept}` · `Platform\InvoiceSends::{send,state,unavailable}` | `sends.ts` |
| `Document\Theme::{normalize,tokens,ink}` · `Color` | `theme.ts` |
| `Crypt::{encryptString,decryptString}` | `crypt.ts` |
