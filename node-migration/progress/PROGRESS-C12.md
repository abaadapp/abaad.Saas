# PROGRESS C12 — حسابات المنصّة (الشركات، التسجيل، الاشتراكات، الباقات، الإضافات، الفواتير، المستندات)

## 1. Updated
2026-12-23 · الرأس: انظر آخر commit على الفرع · العمل الفعليّ حتى الآن ≈ 150 دقيقة.
القاعدة: `base-2` + دمج `migration/t12-platform` (حارس المنصّة وخصائصها المشتركة تُستورد ولا تُعدَّل).

## 2. Done (verified)
الإثبات: `c12/writes.mjs` — السيناريو نفسه على Laravel ثمّ Node من لقطة قاعدة واحدة؛ يُقارَن الردّ، وصفّ الجلسة، و**كلّ جدول وعمود** (ومنه `activity_logs`)، ونصّ أعمدة JSON حرفًا بحرف، وختم LiveStamp. البذور عبر خدمات Laravel نفسها (`c12/seed.php`).
آخرُ تشغيلٍ كامل: **960 سيناريو، 0 ساقط** (على نسختين: `--shard 1/2` ‏480 و`2/2` ‏480) — كتاباتٌ وصفحاتٌ وحدودُ مبالغ وExcel. التشغيلُ الذي قبله أسقط 17، كلُّها نقصُ حتميّةٍ في الاختبار لا فرقُ سلوك: `plan_ids` بلا ORDER BY في Laravel (تُقارَن مجموعةً بتصريح)، ومفتاحُ إعدادٍ مكرّرٌ في سيناريو، وتوقيعاتُ بذرةٍ في ثانيةٍ واحدة.
**`get-parity`** لصفحات القسم: 20 مسارًا، 675 فحصًا (كلُّ الأدوار، عربيّ/إنجليزيّ، HTML/XHR)، **0 فروق، 0 ردود 501**؛ غيرُ الحتميّ الوحيد `clientKey` ‏(UUID عشوائيّ).
**الأدوار** (`c12/roles.md`، مولَّدةٌ بمعرّفاتٍ موجودة): 87 مسارًا مسجَّلًا × 8 فاعلين، 0 فروق، ولم يكتب أيُّ دورٍ مرفوضٍ صفًّا.
وأُضيف بعد التشغيل الكامل 134 سيناريو لحرّاس التسجيل والمنح (`10-guards.mjs`، 0 ساقط بمجموعتها) وفحصُ النصوص `c12/strings.py`: ‏699 نصًّا عربيًّا كلُّها حرفًا من مصدر Laravel.
**`c12/run.sh` كاملًا (قبل هذه الإضافة): كلُّ خطواته PASS** (ثوابت، جدول المسارات، 960 سيناريو، الأدوار، get-parity) في ≈ 12 دقيقة. **لم يُشغَّل بعد `run-all.sh`.**
**طفراتُ T12 العشر (INBOX 15:30): 10 من 10 مقتولة** — `c12/scenarios/09-list.mjs` ‏(6 سيناريوهات) و`c12/t12-mutants.mjs` (يقرأ نصوصها من `t12/mutate.mjs`): سبعٌ في جولةٍ، وm130/m140/m141 بعد تقوية سيناريوهاتها.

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

الطفرات (`c12/mutate.mjs`، مولَّدة من شجرة TypeScript): **3293 = 2560 مقتولة + 453 باقية + 280 غير مغطّاة** (منها 873 مقتولة نُقلت من تشغيلٍ سابقٍ لنصٍّ لم يتغيّر). لا تشمل المستندات والصفحات. الباقياتُ لم تُحلَّل بعد، وأكثرُها في `signup` ‏(112) و`agreements` ‏(94) و`quote` ‏(64) و`addon_orders` ‏(59) — ومنها أسطرُ مال (الكميّة أكبر من 1) وحدود. **فلا يُحسب أيُّ مسارٍ «مكتملًا» بتعريف COMMON2 حتى تُقتل أو تُبرَّر.**

## 3. In progress · Next
الباقيات وغير المغطّى ← مصفوفة الأدوار ← `c12/run.sh` ← `run-all.sh`.

## 4. Not complete / debt
- **`invoices/{id}/pay` جزئيّ:** المال والدورة والاستحقاق مطابقة، لكنّ Laravel يحفظ بعد الإيداع نسخة PDF من الفاتورة (صفّ في `platform_attachments` وملفّ)؛ محرّك PDF غير منقول، فيستثني السيناريو هذا الجدول تصريحًا. أثرُه: حال الأرشيف «missing»، وتُعاد من زرّ الأرشفة في Laravel.
- `businesses/{b}/send-documents` ‏(GET/POST): مطابق ما دام رقم المنصّة غير موصول؛ ومع رقمٍ موصول 501 مسمّى (`WhatsAppConnection::isUsable` في L-T11).
- `signup-requests/{id}/agreement` و`/agreement/link` ‏POST : مثبتةٌ الآن بسيناريوهات طلبات التسجيل، و`platform-attachments/{id}` ‏GET بملفٍّ محفوظٍ وضائعٍ وبطلب Inertia.
- **PDF وورقُ الطباعة لـC15** (CLAIMS)، غيرُ مسجَّلةٍ هنا فتبقى عند Laravel، ومعها معاينتا الورق (`signup-requests/preview-paper`، `invoices/{n}/paper`، `platform-invoice-design/preview`، `documents/templates/{id}/preview`، `service-terms/book`): `businesses/export-pdf`، `final-invoice`، `subscription-file`، `invoices/{n}/pdf`، `subscriptions/invoices/pdf`، `documents/{id}/pdf`، `templates/{id}/preview.pdf`، `signup-requests/…/pdf` و`/archive`، `invoices/{i}/archive`.
- `businesses/{id}` ‏GET: مطابقٌ لمتجرٍ بلا رقمٍ مربوط؛ ومتجرٌ له صفٌّ في `whatsapp_connections` أو `whatsapp_sender_adoptions` أو `whatsapp_client_links` ⇒ 501 مسمّى (L-T11).
- `businesses/purges` ‏GET: ‏404 مطابقٌ والميزةُ مطفأة؛ و501 مسمّى حين تُفعَّل.
- لم يُشغَّل `run-all.sh` بعد.

## 5. Measured speed
≈ 3,000 سطر PHP من الخدمات والمتحكّمات و31 مسارًا في ≈ 2.5 ساعة (بلا الطفرات).

## 6. Findings in Laravel
- **C12-1 (سباق، بلا أثر ماليّ):** سدادان متزامنان للفاتورة نفسها: لا يُمدّ إلّا مرّة، لكنّ أرشفة PDF بعد الإيداع تتسابق فيُكتب في السجلّ «أصل الفاتورة المحفوظ ضاع أو تغيّرت بصمتُه» وهو لم يضِع، وتُحفظ نسخة ثانية (`SubscriptionFile::invoicePdf`).
- **C12-2 (عرض):** ترتيب بنود الملحق المتعدّد غير حتميّ: `whereIn(...)->get()` بلا `orderBy` ‏(`UnifiedAgreement::addendum`). Node يرتّب بالمعرّف. وكان هذا يُسقط سيناريو `many/` متقطّعًا (autovacuum يبدّل ترتيب الصفحة)؛ ثُبّتت الحالةُ بـ`VACUUM FULL` قبل كلّ سيناريو والمقارنةُ كاملة.

- **C12-3…C12-7:** في `docs/LARAVEL-DIFFERENCES.md` (قسم C12). الأهمّ أمنيًّا: C12-3 — كلمةُ مرور المالك تُحفظ نصًّا في الجلسة عند رفض النموذج.

## 7. Needs from others / questions
- **L-T12:** ‏`t12_controller.ts` لا يستهلك `inertia.clear_history` من الجلسة بعد أوّل صفحة كما يفعل Laravel (المتصفّح يمحو سجلَّه المعمّى في كلّ صفحةٍ لا مرّةً واحدة). سطران في `platform_accounts/http.ts` ‏(send) يفعلان ذلك؛ وC4 مثله.
- **L-T12:** ‏501 «whatsapp sender bell» في `panel_props.ts` يُسقط **كلّ** صفحات `/super-admin` متى وُجد صفّ في `whatsapp_connections` أو `whatsapp_client_links` — يشمل صفحاتي. وصفحة 419 في `platformGuard` نصّ خام (أسبقها هنا بفحصٍ مطابق).
- **L-T11:** ‏`isUsable`/`sendAccountProblem` في وحدة تُستورد بلا متحكّم.
- **L-T5B:** ‏`setup.sh` يستدعي `t12/oracle.php` فيُرفض خارج فتحة t12 وينتهي بخطأ (الثوابت المودَعة تكفي).
- مسارات `businesses/{id}/whatsapp*` ‏(9) في `WhatsAppController` و`WhatsAppBillingController`: هل هي لي أم لـL-T11/L-T12؟ أعدّها لهم إلى أن تقول غير ذلك (C12.md يستثني whatsapp).

## 8. Hooks needed in shared files (`c12/hooks.py` يطبّقها على نسخة الاختبار)
- `server/start/routes.ts`: ‏`await import('./routes_c12.js')` بعد `routes_t12`.
- `server/config/bodyparser.ts` ‏`multipart.processManually`: ‏`/super-admin/businesses/:id/attachments`، `/super-admin/signup-requests/:id/attachments`، `/super-admin/businesses`، `/super-admin/businesses/:id`.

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
