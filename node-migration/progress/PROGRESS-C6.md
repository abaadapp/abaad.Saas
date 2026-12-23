# PROGRESS C6 — فواتير العملاء والعروض والمشاريع والتسليم والتحصيل وروابط الدفع

1. **Updated:** 2026-12-23 18:45 UTC · head: آخر إيداع على `migration/c6-invoices` · عملٌ فعليّ ≈ 3 ساعات (الحاوية توقّفت بين 16:10 و18:30).

2. **Done (verified)** — أمام Laravel الحيّ؛ كلُّ الأعداد من تشغيلٍ فعليّ (`bash c6/run.sh` خرج بصفر، 16:07):

   | ماذا | الإثبات |
   |---|---|
   | `c6/routes.md` — 94 مسارًا مولَّدًا (66 لي، 12 PDF، 16 لـC7) | `node c6/map.mjs --check` |
   | البذور `c6/seed.php` بمسارات Laravel نفسها داخل لقطةٍ تُستعاد؛ وPaymob وهميّ على 127.0.0.1 للنظامين (`c6/stub.mjs`) | تُشغَّل مع كلّ خطوة |
   | الدوالّ: `compute`، `Search::fold/words`، `DocumentPaper::qty`، `round` | 28,346 متّجهًا من PHP، 0 فرق |
   | **34 مسارًا مسجَّلًا بمعالجها**: المشاريع 6، العروض 9، المذكّرات 3، التحصيل 2، الفواتير (القائمة، الإصدار، الإلغاء، إشعار الدائن، تسمية طلبه، عميل جديد، العميل الافتراضيّ) 7، التصحيحات بشخصين 4، رابط الدفع لفاتورة ولعميل 2، إشعار Paymob 1 | 330 سيناريو، 0 فرق: الردّ، والجلسة بعد كلّ خطوة، وكلُّ جدولٍ وعمود، وLiveStamp، وما طُلب من Paymob؛ منها سيناريوهات متزامنة لكلّ قفل |
   | إشعارا Paymob معًا ⇒ تحصيلٌ واحد وقيدٌ واحد | `paymob/إشعاران معًا`، `paymob/ثلاثةٌ معًا` |
   | الصفحات والأبواب: 20 فاعلًا × لغتان | 2,000 مقارنة، 0 فرق؛ `c6/ACCESS-MATRIX.md` |
   | الطفرات (353 في القائمة) | آخرُ تشغيلٍ لكلٍّ منها: 302 (قُتلت 301) + Paymob ‏30 (قُتلت 29) + الروابط 22 (قُتلت 22). الناجيتان: بحثُ هاتفٍ من رقمين (أُضيف سيناريوه ولم تُعَد)، وشرطٌ زائد حُذف. **لم تُشغَّل القائمةُ كلُّها دفعةً واحدة بعد هذه التعديلات.** |

   **`run-all.sh` الكاملة مرّةً (خرجت بـ1):** نجحت 14 خطوة وسقطت اثنتان —
   - `t3c`: ‏1748 من 1752. الأربعةُ تشترط 501 لتحصيلٍ بشيك ولتاريخٍ بصيغةٍ أخرى، وكلاهما منقولٌ الآن. لم أمسّ توقّعها (§7).
   - `auto-get`: ‏501 مسمّى لمسارات PDF الثلاثة؛ ونصُّ صفحة 404 لمعرّفٍ غير رقميّ (لا يبلغ Node خلف nginx)؛ و`/admin/products/{id}` ‏192 فرقًا مقابل 182. هذه الأخيرة ليست من مساراتي: على القاعدة النظيفة 182 بها وبدونها؛ والزيادةُ كلُّها من نصّ صفحة 403/404 المشتركة بلا فرقٍ في الحالة. مصدرُ الصفوف العشرة لم أثبته (المرجَّح بياناتٌ تركتها خطوةٌ سابقة).

3. **In progress · Next:** إعداداتُ Paymob، ثمّ سجلّ المبيعات (6)، ثمّ `store/create/show/preview` (تحتاج `DocumentRenderer` وقوالب Blade)، ثمّ الصفحات العامّة.

4. **Not complete / debt:**
   - **32 مسارًا من نطاقي لم تُنقل**، وأهمُّها إنشاءُ الفاتورة وصفحتُها وتعديلُها والتجهيز والمرفقات وسجلّ المبيعات.
   - PDF (قرار المالك): ثلاثةٌ مسجَّلةٌ بـ501 مسمّى؛ والبقيّة غير مسجَّلة.
   - 501 قابلٌ للوصول، داخل المعاملة أو قبلها فلا أثر — **فهذه الخمسة جزئيّة لا مكتملة:** `customerPayments.store` و`customerInvoices.issue` (تجهيزٌ ينتظر رسالة واتساب، T11)، و`webhooks.paymob` (دفعُ طلب المتجر الإلكترونيّ لـC9؛ ورسالةُ «سُدّدت» لمتجرٍ فُعّل له واتساب)، ورابطا الدفع (501 ما لم يُضبط `ABAAD_PAYMOB_BASE`، عمدًا كي لا يُنشأ رابطٌ حقيقيّ).
   - سطورُ بوتيكٍ على فاتورة، وطلبُ تصحيحٍ من نوع تعديلٍ أو استبدال: 501، وسياساتُها غيرُ متاحةٍ في سجلّ main فلا تُبلَغ.
   - فروقٌ معلَنة: نصُّ خطأ القاعدة (ج٦-١)، وصفحةُ 422 لفترةٍ لا تُقرأ.
   - الخصائص المشتركة في `auto/known-gaps.json` تبقى مستثناة؛ وصفحةُ الخطأ المشتركة من T12 لم تصلني بدمجٍ بعد.

5. **Measured speed:** 34 مسارًا في ≈ 3 ساعات فعليّة، أي ≈ 11 مسارًا في الساعة (منها 25 دقيقة للبيئة والوثائق).

6. **Findings in Laravel** (`docs/LARAVEL-DIFFERENCES.md` § C6):
   - **ماليّ — ج٦-٨:** دفعةُ Paymob حيّة لا تُسجَّل ولا يُترك لها أثرٌ حين تكون الدفاترُ مقفلةً حتى اليوم؛ يُجاب Paymob بـ422. تأكّد حيًّا.
   - **أمنيّ — ج٦-١:** خطأُ القاعدة يُعرض للمستخدم بنصّ SQL وفيه مضيف القاعدة ومنفذها واسمها. تأكّد حيًّا.
   - ج٦-٢ بحثُ المذكّرات لا يصفّي؛ ج٦-٣ مشروعان معًا قد يسقط أحدهما؛ ج٦-٤ `abort(404)` داخل try يصير خطأً فارغًا؛ ج٦-٥ الفاتورة اليدويّة لا تُكتب على فرع؛ ج٦-٦ جوابٌ مضلِّل لإشعارين بمفتاحٍ واحد معًا؛ ج٦-٧ سببُ ردٍّ طويل يُسقط الإشعار بـ500.

7. **Needs from others / questions:**
   - C7: `PaymentLinks` في `invoices/links.ts` و`paymob_api.ts` و`paymob_webhook.ts` — استوردوه لمسارات `/admin/finance/payment-links*`.
   - T3C (صاحبُ `t3c/run.mjs`): الأسطر 155–156 تشترط 501 لما صار منقولًا؛ تحديثُ التوقّع لكم.
   - **سؤال:** `DocumentRenderer` وقوالبُ Blade يحتاجها C6 وC7 وC12 (كلُّ ورقةٍ معروضة في الصفحة). من يملكها؟ سأبدأ بها حين أبلغ صفحة الفاتورة ما لم تُسنَد لغيري.
   - C3: تصديرُ `rules/eligibleShare/earnedAllocations` من `console/support/loyalty.ts` و`activate/queuePaper` من أمر التجهيز يُلغي نسختين صغيرتين عندي (`invoices/loyalty.ts`، `invoices/preparation.ts`).
   - C4 (ومن نسخ مشغّله): `c4/runner.mjs` يقارن الجلسة بعد آخر خطوةٍ وحدها، فوميضُ الخطوات السابقة في السيناريو متعدّد الخطوات لا يُقارَن. أصلحتُه في `c6/runner.mjs`.
   - T3C: `pay` عنده جزئيّ؛ نسختي تحلّ محلّه (السطر في §8).

8. **Hooks needed in shared files** (`c6/hooks.py` يطبّقها في نسخة الاختبار):
   - `server/start/routes.ts`: أضف `import './routes_c6.js'`، واحذف `router.post('/admin/customer-payments', [T3cController, 'pay'])`.
   - `run-all.sh`: خطوة `c6` ← `bash c6/run.sh`، والخادمُ يُشغَّل بـ`ABAAD_PAYMOB_BASE=http://127.0.0.1:$((ABAAD_NODE_PORT+1000))`.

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
   | `CustomerInvoices::issue/cancel/creditNote/postEntry`، `Snapshot::capture` | `issue.ts`، `cancel.ts`، `credit_note.ts` | سيناريوهات + طفرات |
   | `spendPoints/returnPoints/returnPointsByAmount` | `points.ts` | سيناريوهات + طفرات |
   | `FinancialCorrections::*` (الإلغاء والإشعار)، `ManualInvoiceAdjustments::*` | `corrections.ts`، `guards.ts` | سيناريوهات + طفرات |
   | `CreditNoteOrders::assertFits/record/link` | `credit_note.ts` | سيناريوهات + طفرات |
   | `CustomerInvoiceList::*`، `Customers::idsByPhone` | `list.ts` | سيناريوهات + طفرات |
   | `PaymentLinks::create/forInvoice/callback/settle/row`، `QuickLink::create`، `PaymobRefunds::record`، `Paymob::verify` | `links.ts`، `paymob_api.ts`، `paymob_webhook.ts` | سيناريوهات + طفرات |
