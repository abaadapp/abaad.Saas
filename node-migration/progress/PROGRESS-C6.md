# PROGRESS C6 — فواتير العملاء والعروض والمشاريع والتسليم والتحصيل وروابط الدفع

1. **Updated:** 2026-12-23 15:55 UTC · head: آخر إيداع على `migration/c6-invoices` · عملٌ فعليّ ≈ 80 دقيقة.

2. **Done (verified)** — أمام Laravel الحيّ؛ كلُّ الأعداد من تشغيلٍ فعليّ:

   | ماذا | الإثبات |
   |---|---|
   | `c6/routes.md` — 94 مسارًا مولَّدًا من المانيفست (65 لـC6، و12 PDF، و17 لقسمٍ آخر) | `node c6/map.mjs --check` |
   | البذور `c6/seed.php` بمسارات Laravel نفسها (لا صفَّ دفترٍ باليد) داخل لقطةٍ تُستعاد | تُشغَّل مع كلّ خطوة |
   | الدوالّ: `CustomerInvoices::compute`، `Search::fold/words`، `DocumentPaper::qty`، `round` | 28,346 متّجهًا من PHP، 0 فرق |
   | المشاريع (6 مسارات)، العروض (9 بلا PDF ومنها التحويل إلى فاتورة)، المذكّرات (القائمة، الإنشاء، الإلغاء)، التحصيل (التسجيل، الإلغاء) = **20 مسارًا** | 159 سيناريو كتابةٍ وقراءة، 0 فرق: الردّ، والجلسة بعد كلّ خطوة، وكلُّ جدولٍ وعمود (القيود وسطورها، المخزون، النشاط)، وLiveStamp؛ منها 9 متزامنة |
   | الصفحات والأبواب: 20 فاعلًا × لغتان | 1,660 مقارنة، 0 فرق؛ والمصفوفة في `c6/ACCESS-MATRIX.md` |
   | الطفرات | تشغيلٌ أوّل على 139: قُتلت 128، ونجت 11 عولجت (سيناريو ناقص أو سطرٌ مكافئ حُذف). القائمةُ الآن 188 وتُعاد؛ **العدُّ النهائيّ لم يصدر بعد** |

3. **In progress:** إعادة الطفرات كاملةً. **Next:** إصدار الفاتورة وإلغاؤها وإشعار الدائن، ثمّ القائمة وسجلّ المبيعات والتصحيحات بموافقة شخصين، ثمّ صفحة الفاتورة (تحتاج `DocumentRenderer`)، ثمّ روابط الدفع وPaymob.

4. **Not complete / debt:**
   - **45 مسارًا من نطاقي لم تُنقل بعد**: كلُّ `/admin/customer-invoices/*` عدا إنشاء المذكّرة، وصفحة سند القبض، وPaymob، والصفحات العامّة.
   - PDF (قرار المالك): `admin.quotations.pdf`، `admin.deliveryNotes.pdf`، `admin.customerPayments.pdf` ⇒ 501 مسمّى؛ والبقيّة غير مسجَّلة.
   - 501 داخل المعاملة بلا أثر: فاتورةٌ عليها سطرُ بوتيك (سياساتُه غيرُ متاحةٍ في سجلّ main فلا يُبلَغ)؛ وتحصيلٌ يُفعّل تجهيزَ فاتورةٍ من واتساب أو لمتجرٍ في `WHATSAPP_INVOICE_TASK_NOTICES_BUSINESSES` (ينتظر T11) — **لهذا `admin.customerPayments.store` جزئيّ لا مكتمل**.
   - فرقٌ معلَن: نصُّ خطأ القاعدة تحت الحقل (ج٦-١).
   - الخصائص المشتركة المستثناة في `auto/known-gaps.json` تبقى مستثناة.
   - `run-all.sh` الكاملة لم تُشغَّل بعد، ولا اختباراتُ T3C فوق نسختي من التحصيل.

5. **Measured speed:** ≈ 20 مسارًا و≈ 1,900 سطر PHP في ≈ 80 دقيقة، منها نحو 25 للبيئة وقراءة الوثائق.

6. **Findings in Laravel** (`docs/LARAVEL-DIFFERENCES.md` § C6):
   - **أمنيّ — ج٦-١:** خطأُ القاعدة يُعرض للمستخدم بنصّ SQL كاملًا وفيه مضيف القاعدة ومنفذها واسمها. تأكّد حيًّا بمبلغٍ يفيض في عرض سعر.
   - ج٦-٢ بحثُ المذكّرات لا يصفّي شيئًا؛ ج٦-٣ مشروعان معًا قد يسقط أحدهما؛ ج٦-٤ `abort(404)` داخل try يصير خطأً فارغًا؛ ج٦-٥ الفاتورة اليدويّة لا تُكتب على فرعها فحارسُ الفرع في التحصيل لا يعمل عليها.

7. **Needs from others / questions:**
   - 17 مسارًا قريبة ليست لي: `/admin/finance/payment-links*` و`paymob-settlement*` (C7) و`/admin/customers/{id}/payment-link` (C8). تحتاج `PaymentLinks` الذي سأنقله؛ أقترح أن يستورداه من `server/app/invoices/`.
   - C3: تصديرُ `rules/eligibleShare/earnedAllocations` من `console/support/loyalty.ts` و`activate/queuePaper` من أمر التجهيز يُلغي نسختين صغيرتين عندي (`invoices/loyalty.ts`، `invoices/preparation.ts`).
   - C4 (ومن نسخ مشغّله): `c4/runner.mjs` يقارن الجلسة بعد آخر خطوةٍ وحدها، فوميضُ الخطوات السابقة في السيناريو متعدّد الخطوات لا يُقارَن. أصلحتُه في `c6/runner.mjs`.
   - T3C: `pay` عنده جزئيّ؛ نسختي تحلّ محلّه (السطر في §8).

8. **Hooks needed in shared files** (`c6/hooks.py` يطبّقها في نسخة الاختبار):
   - `server/start/routes.ts`: أضف `import './routes_c6.js'`، واحذف `router.post('/admin/customer-payments', [T3cController, 'pay'])`.
   - `run-all.sh`: خطوة `c6` ← `bash c6/run.sh`.

9. **Ported services** (`server/app/invoices/`):

   | PHP | TypeScript | الإثبات |
   |---|---|---|
   | `Projects::*`، `DocumentSequence::next` | `projects.ts`، `kit.ts` | سيناريوهات + طفرات |
   | `Quotations::save/mark/convert/delete` | `quotations.ts`، `convert.ts` | سيناريوهات + طفرات |
   | `CustomerInvoices::compute/assertLinesBelong/create/writeItems` (بلا نقاط ولاء) | `lines.ts`، `create.ts` | 12,000 متّجه + سيناريوهات |
   | `InvoiceDeliveries::remaining/create/cancel` | `deliveries.ts` | سيناريوهات + طفرات |
   | `CustomerPayments::record/cancel`، `CollectionRows::record` | `payments.ts` | سيناريوهات + طفرات |
   | `InvoiceLoyalty::rate/eligibleShare/reversePayment` | `loyalty.ts` | سيناريوهات + طفرات |
   | `CustomerInvoicePreparations::afterPayment/afterIssuedPaid/activate` | `preparation.ts` | سيناريوهات + طفرات |
   | `Vat::enabled/rate/inclusive/rateForEach` | `vat.ts` | سيناريوهات + طفرات |
   | `Ledger::reverse`، `StockLedger::move` بمصدرٍ مسمّى | `ledger.ts`، `stock.ts` | سيناريوهات + طفرات |
   | `CustomerInvoice::paidTotal/effectiveTotal/outstanding/paymentState` | `figures.ts` | سيناريوهات + طفرات |
   | `Search::fold/words/any` | `pure.ts` | 10,334 متّجهًا |
