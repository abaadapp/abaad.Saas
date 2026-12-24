# تعديلُ الفاتورة واستبدالُها — ما نُقل ولم يُثبت

**لماذا لم يُثبت:** السياسةُ `invoice_corrections` مكتوبٌ لها `'available' => false` في `app/Support/AccountingPolicies.php` (‏main ‏`aa9ac6794`). فلا يشغّلها متجرٌ ولو كُتب صفُّها، وكلُّ حفظٍ يُردّ قبل الكتابة. الشيفرةُ في Node **مولَّدةٌ** من Laravel (`server/app/invoices/generated/`)، ولم يُنفَّذ مسارُ نجاحها أمام Laravel ولا مرّة. **فلا تُعدّ منقولةً مكتملة.**

## المسارات

| المسار | ما ثبت (والسياسةُ مطفأة) | ما لم يثبت |
|---|---|---|
| `GET customer-invoices/{id}/edit` | الصفحةُ لكلّ حالٍ ولغة، والصلاحيات، وسببُ الإيقاف | الصفحةُ والسياسةُ مشغّلة |
| `POST …/{id}/edit/preview` | الجوابُ وفيه مانعُ السياسة | معاينةٌ بلا مانع |
| `PUT …/{id}` | الرفضُ والتحقّقُ و403 والحدّ | **الحفظُ كلُّه** |
| `POST …/{id}/replace` | الرفضُ والتحقّقُ و403 والحدّ | **الاستبدالُ كلُّه** |
| `POST …/corrections/{id}/approve` | اعتمادُ الإلغاء وإشعار الدائن | اعتمادُ طلب تعديلٍ أو استبدال |
| `POST …/{id}/boutique-pieces` | ‏404 (`boutique_invoice_pieces` مطفأة) | الفعلُ كلُّه |
| `POST …/{id}/credit-note` | بالمبلغ، ويسمّي طلبَه | بالبنود (`loyalty_return_rules`)، وعلى طلب بوتيك (`boutique_order_scoped_notes`) |
| `GET …/debit-notes/{note}` و‎/pdf | العرضُ بصفٍّ مبذور | إشعارُ مدينٍ أصدره تصحيح |

## الدوالُّ التي لم تُنفَّذ بنجاح (`CustomerInvoiceEdits`)

| الدالّة | ما تكتبه — وما يجب أن يُثبت |
|---|---|
| `applyDraft` | المسودّةُ وبنودُها ومراجعةٌ برقمها؛ والتكلفةُ والنقاطُ المختارة تبقى |
| `applyCorrection` | إشعارُ مدينٍ لما زاد ودائنٍ لما نقص **بتاريخ اليوم وقيده وضريبته**؛ والأصلُ لا يُمسّ |
| `correctionLines`، `deltas`، `noteLine` | الفرقُ بالبيسة لكلّ بندٍ ونسبةِ ضريبة |
| `replace` | إلغاءُ الأصل وعكسُ قيده، ومسودّةٌ بديلة لعميلٍ آخر، وربطُهما |
| `FinancialCorrections::request/requestReplace` ثمّ `approve` | لا يتغيّر شيءٌ حتى يعتمد غيرُ صاحبه، والبصمةُ تمنع اعتمادَ فاتورةٍ تبدّلت |
| حركةُ المخزون من داخلها (`InvoiceStock`) | لا يُبلغ: `invoice_stock` مطفأةٌ كذلك |

ومعها قطعُ البوتيك على الفاتورة: `boutique_invoice_dues` و`boutique_invoice_pieces` و`boutique_agreed_price` و`boutique_partial_returns`، كلُّها غيرُ متاحة؛ وفاتورةٌ عليها سطرُ بوتيكٍ تُردّ 501 قبل أيّ كتابة.

## الخطرُ إن فُتحت السياسةُ قبل الإثبات

مسارٌ يكتب **قيودًا وإشعاراتٍ ضريبيّة** بشيفرةٍ مولَّدةٍ لم تُنفَّذ. فإن صارت `available = true` في main:

- **يُضاف حارسٌ في Node:** ‏501 على `PUT` و`replace` واعتمادهما ما دام هذا الملفُّ قائمًا. اليومَ لا حاجةَ إليه: الرفضُ من السياسة نفسِها.
- `bash c6/generate.sh --check` يسقط عند تبدّل السجلّ، فيُنبّه.

## كيف يُثبت، بلا تغيير سياسةٍ في main

1. في **نسخة الاختبار وحدها**: تُجعل `invoice_corrections` متاحةً في سجلّ `laravel-ref` وفي السجلّ المولَّد معًا، ويُكتب صفُّ المتجر. لا يُودَع ذلك. (اختباراتُ Laravel تفعل مثلَه بـ`AccountingPolicies::fake`.)
2. سيناريوهاتٌ بفرق القاعدة كاملًا، من اختباراتٍ قائمة في Laravel: ‏`AnInvoiceIsCorrectedAfterItIsWrittenTest`، `ACorrectedInvoiceIsCollectedOnceTest`، `AFinancialCorrectionWaitsForASecondPersonTest`، `ADraftWithPointsIsEditedWithItsDiscountTest`، `AStopSwitchHaltsCorrectionsAndKeepsWhatWasIssuedTest`، `ACorrectionAndANoteOnOneInvoiceAtOnceBothFinishTest`، `AFiftyPaidThroughPaymobIsCorrectedEndToEndTest`.
3. زيادةٌ ونقصٌ ومختلط؛ بضريبةٍ ونسبتين وبلا ضريبة؛ مدفوعةٌ كلّيًّا وجزئيًّا؛ وعليها رابطٌ أو إشعارٌ أو تجهيز؛ وفي فترةٍ مُقفلةٍ أو قُدّم إقرارُها.
4. متزامنة: تصحيحان معًا، وتصحيحٌ مع إشعارٍ أو تحصيلٍ أو إلغاء.
5. طفراتٌ على `applyDraft` و`applyCorrection` و`replace`.

**لم يبدأ منه شيء.** ينتظر تكليفًا.
