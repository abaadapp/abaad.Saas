# T3D — المرتجع الجزئيّ، إلغاء الآجل بفاتورة، ردّ النقاط، الفترات المقفلة، التزامن والطفرات: Laravel ↔ AdonisJS بالبيسة

التاريخ: 2026-12-20 · الفرع: `migration/nodejs` · البيئة: القاعدة المعزولة `abaad_mig` على 127.0.0.1 وحدها، بيانات اصطناعيّة، لا إنتاج ولا نسخ احتياط ولا دمج ولا نشر.
الإعادة: `ABAAD_POC_DB=abaad_mig bash node-migration/t3d/run.sh` (أو `run-all.sh` للكلّ)؛ الطفرات: `ABAAD_POC_DB=abaad_mig node node-migration/t3d/mutate.mjs`.

## النتيجة

| | |
|---|---|
| فحوص T3D | **2,510 من 2,510، 0 فشل** (P الفترات المقفلة 502 · R المرتجع الجزئيّ 1,246 · C إلغاء الآجل بفاتورة 385 · X التزامن 345 · N غير المنقول 32) |
| T3C بعد التعديل | **1,750 / 0** (كان 1,680): حالتان كانتا تتوقّعان 501 لإلغاء طلبٍ مفوتَر صارتا تُقارَنان فعليًّا، وأُضيفت حالات (توزيع التحصيل على استحقاقين، إلغاء بعد أن أنفق العميل نقاطه) فارتفع العدّ؛ لم يسقط فحصٌ قديم |
| الانحدار `run-all.sh` الأخير | T4 71 · T4B 83 · T4C 27 من 28 في جولة المساعد، ثمّ **28/28 في الجولة الكاملة المُعادة** (وخمس مرّات منفردًا)؛ السقوط الواحد كان على طرف Laravel: صفحة ما بعد الحفظ لم تحمل رسائل التحقّق مرّةً واحدة — لم يُحدَّد سببه · T2 نجاح · T3 1,186/0 · T3B 2,775/0 · T3C 1,750/0 · T3D 2,510/0 |
| الطفرات | **40 طفرة: 38 قُتلت، 2 نجت (موثَّقتان)** |
| اختلاف ماليّ غير مفسَّر | **لا يوجد** |

الطريقة طريقة T3C: الطلب نفسه على Laravel ثمّ تُردّ القاعدة ثمّ على AdonisJS، وتُقارَن الصفوف المكتوبة صفًّا صفًّا (FK بالترتيب)، والنصوص الخام، والاستجابة/الوميض، وتقارير الذمم وميزان المراجعة بالبيسة. الثوابت والرسائل من `t3d/oracle.php` (من `__()` في Laravel) لا من نصّ مكتوب.

## ما نُقل
1. **المرتجع الجزئيّ** `PUT /admin/orders/{n}/items/{i}` (إنقاص كمّيّة بند أو حذفه) لبيعة صندوق عاديّة: المخزون والفرع، إعادة الحساب والضريبة بكلّ الأنماط (معطّلة/شاملة/غير شاملة/7.5%)، الكوبون، `transactions`، عكس قيود البيع والتكلفة وإعادة ترحيلها، ردّ النقاط وتسوية رصيد العميل (`TillRedemption::kept` بالقسمة السقفيّة BigInt)، `order_edits` و`order_line_removals` والنشاط. الرفض: يوم البيع انتهى، تغيّر الضريبة، فاتورة عميل (صادرة أو مسودّة)، كمّيّة بلا تغيير، آخر بند، طلب ملغى، بند محذوف/متغيّر من جهاز آخر، رفض الصندوق، دفع عند البيع.
2. **إلغاء بيعة آجلة بفاتورة عميل** `DELETE /admin/orders/{n}` (بلا تحصيل / جزئيّ / كامل): إشعار دائن `CN-nnnnnn` بلا قيد (مصدر «إلغاء طلب»)، المبلغ `min(total, المتبقّي+المحصَّل)`، الفاتورة لا تُمسّ، الفائض رصيدٌ للعميل، رفض `cb_left` حين تتجاوز قيمة الطلب الفاتورة.
3. **الفترات المقفلة** في كلّ باب كتابة منقول: البيع النقديّ (يُحفظ البيع بلا قيد ويُسجَّل نشاط «تعذّر ترحيل»)، الآجل بجزء مدفوع (422 وتراجع كامل)، التحصيل (`errors.amount`)، الإلغاء (وميض خطر + `errors.order`، عند الإقفال ≥ اليوم، ومنع الإلغاء عند إقرار ضريبيّ يشمل يوم البيع)، المرتجع (`errors.quantity`). المقارنة على: الإقفال اليوم/الغد/أمس، الإقرار اليوم/أمس، كلاهما، وتحصيل بتاريخ سابق.
4. **التكرار والتزامن والعزل**: مرتجعان لبند واحد، ضغطتان متتاليتان، مرتجع مع إلغاء، بندان، مرتجع مع بيع على الرفّ نفسه، إلغاءان لطلب مفوتَر، إلغاء مع تحصيل — على (Laravel/Laravel) و(Node/Node) و(Laravel/Node) في المتجرين، مع سلسلة `order_edits` متّصلة بلا فقدان تحديث ومطابقة الذمم في النهاية. متجر آخر 404، أدوار بلا `order.edit` ترفض، CSRF.
5. **ترتيب الأقفال**: يطابق Laravel (الطلب ← البند ← المنتج ← العميل ← المتجر) لا ترتيب «الرفوف ← الكوبون ← المتجر ← المستند ← العميل» في الموجز؛ المطابقة هي الهدف (انظر `docs/LARAVEL-DIFFERENCES.md` ز).

## الطفرات (`t3d/mutate.mjs`)
طفرة نصّيّة واحدة تُطبَّق على `server/app`، يُعاد تشغيل Node، تُعاد البذور، وتُشغَّل المجموعة المعنيّة بفشلٍ سريع (`MUTATE_FAILFAST`)، ثمّ تُستعاد البايتات. نهاية كلّ تشغيل: `git diff --exit-code -- node-migration/server/app` نظيف (تحقّقتُ منه بعد التشغيلين).

| # | الملفّ | الطفرة | الحالة | قتلها / ملاحظة |
|---|---|---|---|---|
| cp1 | `t3d/period.ts` | the closing day itself is treated as open | قُتلت | t3d P (closed periods): P shop 1 — cash sale with books closed through today — the reports (statement, aging, balances, trial balance) are identical t |
| cp2 | `t3d/period.ts` | on equal dates the books message wins over the VAT one | قُتلت | t3d P (closed periods): P shop 1 — credit sale with a part paid now, books and VAT both closed today — same response body, byte for byte |
| cp3 | `t3/sale.ts` | Ledger::post no longer asks whether the period is open | قُتلت | t3d P (closed periods): P shop 1 — cash sale with books closed through today — the reports (statement, aging, balances, trial balance) are identical t |
| cp4 | `t3d/ledger.ts` | a reversal (cancel or return) ignores a closed period | نجت | معادلة: فحص الفترة نفسه يجري عند إعادة الترحيل بالتاريخ ذاته (اليوم) في sale.ts post()، وفي الإلغاء عند cancel.ts:181 |
| cp5 | `t3c/cancel.ts` | a VAT-filed sale can still be cancelled | قُتلت | t3d P (closed periods): P shop 1 — cancelling a sale: VAT filed through today — same toast |
| cp6 | `t3d/period.ts` | the refusal names the closing date instead of the entry date | قُتلت | t3d P (closed periods): P shop 1 — cash sale with books closed through tomorrow — same rows written, column for column |
| cc1 | `t3d/billed.ts` | the credit note carries no tax | قُتلت | t3d C (cancel of an invoiced credit sale): C shop 1 — cancel a credit sale with an invoice, no collection — same rows written, column for column |
| cc2 | `t3d/billed.ts` | no credit note is issued when an invoiced order is cancelled | قُتلت | t3d C (cancel of an invoiced credit sale): C shop 1 — cancel a credit sale with an invoice, no collection — the reports (statement, aging, balances, t |
| cc3 | `t3d/billed.ts` | the invoice may be smaller than the cancelled order | قُتلت | t3d C (cancel of an invoiced credit sale): C shop 1 — the invoice cannot cover the order: refused with a message — same toast |
| cc4 | `t3d/billed.ts` | the invoice tax may be smaller than the order tax | قُتلت | t3d C (cancel of an invoiced credit sale): C shop 1 — the invoice tax cannot cover the order tax — same toast |
| cc5 | `t3d/billed.ts` | the credit-note amount ignores what was already collected | قُتلت | t3d C (cancel of an invoiced credit sale): C shop 1 — cancel after a part payment at the till — the reports (statement, aging, balances, trial balance |
| cc6 | `t3c/cancel.ts` | wrong payment status expected for an invoiced credit sale | قُتلت | t3d C (cancel of an invoiced credit sale): C shop 1 — cancel a credit sale with an invoice, no collection — ported |
| cc7 | `t3c/cancel.ts` | the invoice refusal is not asked again under the shop lock | نجت | سباق فقط: فحص الفاتورة تحت القفل لا يظهر إلا إن تغيّرت الفاتورة بين الفحص الأوّل والقفل (نافذة ميلّي ثوانٍ)؛ لا يُقتل بلا حقن تأخير |
| cx1 | `t3c/cancel.ts` | redeemed points are not given back on cancel | قُتلت | t3c D (cash cancel): D shop 1 — cancelling gives the redeemed points back — same rows written, column for column |
| cx2 | `t3c/cancel.ts` | earned points are taken back even when the customer already spent them | قُتلت | t3c D (cash cancel): D shop 1 — cancelling when the customer already spent the points: only what is left is taken back — same rows written, column for |
| cx3 | `t3c/cancel.ts` | the shelf gets back one unit too few | قُتلت | t3c D (cash cancel): D shop 1 — owner cancels a plain cash sale — same rows written, column for column |
| cx4 | `t3c/cancel.ts` | the coupon use is not released | قُتلت | t3c D (cash cancel): D shop 1 — cancelling frees the coupon use and the redemption — same rows written, column for column |
| cx5 | `t3c/cancel.ts` | the reversal does not flip debit and credit | قُتلت | t3c D (cash cancel): D shop 1 — owner cancels a plain cash sale — the reports (statement, aging, balances, trial balance) are identical to the baisa |
| cx6 | `t3c/cancel.ts` | the correction row has the wrong kind | قُتلت | t3c D (cash cancel): D shop 1 — owner cancels a plain cash sale — same rows written, column for column |
| co1 | `t3c/collect.ts` | allocation is no longer oldest-due-first | قُتلت | t3c B/K (collections): B shop 1 — a collection with no invoice spreads over the oldest due first — same toast |
| co2 | `t3c/collect.ts` | a collection may exceed what the invoice still owes | قُتلت | t3c B/K (collections): B shop 1 — leave-excess keeps the extra as a credit for the customer — same toast |
| co3 | `t3c/collect.ts` | one baisa is left over after each allocation | قُتلت | t3c B/K (collections): B shop 1 — a collection that covers the first-due invoice and part of the next — same toast |
| co4 | `t3c/collect.ts` | the identical-collection warning is dropped | قُتلت | t3c B/K (collections): K shop 1 — a different key with the same details within ten minutes asks first (409 → duplicate) — same toast |
| co5 | `t3c/collect.ts` | the receipt entry has debit and credit flipped | قُتلت | t3c B/K (collections): B shop 1 — partial collection on an overdue invoice — the reports (statement, aging, balances, trial balance) are identical to  |
| rt1 | `t3d/ret.ts` | the product shelf gets back one unit too few | قُتلت | t3d R (partial returns): R shop 1 — return one of four — same rows written, column for column |
| rt2 | `t3d/ret.ts` | stock goes back to the wrong branch | قُتلت | t3d R (partial returns): R shop 2 — return one of four — same status |
| rt3 | `t3d/ret.ts` | redeemed points are not given back on a partial return | قُتلت | t3d R (partial returns): R shop 1 — first return of a redeemed sale pins the basis and gives points back — same rows written, column for column |
| rt4 | `t3d/ret.ts` | points kept are rounded down instead of up | قُتلت | t3d R (partial returns): R shop 1 — first return of a redeemed sale pins the basis and gives points back — same rows written, column for column |
| rt5 | `t3d/ret.ts` | the correction row has the wrong kind | قُتلت | t3d R (partial returns): R shop 1 — return one of four — same rows written, column for column |
| rt6 | `t3d/ret.ts` | an invoiced order can be corrected line by line | قُتلت | t3d R (partial returns): R shop 1 — billed order and an unchanged quantity: the invoice refusal comes first — same error messages |
| rt7 | `t3d/ret.ts` | an old invoice can be corrected | قُتلت | t3d R (partial returns): R shop 1 — the day of the invoice has ended — same toast |
| rt8 | `t3d/ret.ts` | earned points are taken back below zero | قُتلت | t3d R (partial returns): R shop 1 — the customer spent his points: only what he has is taken back — same rows written, column for column |
| rt9 | `t3d/ret.ts` | a line changed by another device is overwritten (lost update) | قُتلت | t3d X (races): X double submit of the same return, both on AdonisJS, shop 1 — written once, no server error |
| rt10 | `t3d/ret.ts` | the last line of an invoice can be deleted | قُتلت | t3d R (partial returns): R shop 1 — deleting the last line is refused — same toast |
| rt11 | `t3d/ret.ts` | tax is rounded to hundredths instead of thousandths | قُتلت | t3d R (partial returns): R shop 1 — return one of four — same toast |
| rt12 | `t3d/ledger.ts` | the re-posted sale entry credits the cash side | قُتلت | t3d R (partial returns): R shop 1 — return one of four — same status |
| rt13 | `t3d/ledger.ts` | the cost entry is not re-posted after a return | قُتلت | t3d R (partial returns): R shop 1 — return one of four — the reports (statement, aging, balances, trial balance) are identical to the baisa |
| rt14 | `t3d/ret.ts` | the customer balance moves the wrong way when points are given back | قُتلت | t3d R (partial returns): R shop 1 — first return of a redeemed sale pins the basis and gives points back — same rows written, column for column |
| rt15 | `t3d/ret.ts` | a draft invoice no longer blocks line corrections (wrong invoice status) | قُتلت | t3d R (partial returns): R shop 1 — a return on an order whose invoice is a draft (compared) — same toast |
| rt16 | `t3d/ret.ts` | the old sale entries are not reversed before re-posting | قُتلت | t3d R (partial returns): R shop 1 — return one of four — the reports (statement, aging, balances, trial balance) are identical to the baisa |

**الناجيتان:**
- `cp4`: فحص الفترة داخل عكس القيود في `ledger.ts` **زائد معنًى**: عكس المرتجع والقيد المُعاد ترحيله بتاريخ اليوم نفسه، وفحص إعادة الترحيل (`sale.ts post()`) يرفض بالنتيجة نفسها؛ والإلغاء له فحصه الخاصّ (`cancel.ts:181`). طفرة معادلة، تبقى كدفاع بالعمق.
- `cc7`: إعادة فحص رفض الفاتورة تحت قفل المتجر لا يظهر أثرها إلّا إن تغيّرت الفاتورة بين الفحص الأوّل والقفل (نافذة ميلّي ثانية) — لا تُقتل بلا حقن تأخير في الخادم؛ لم يُحقن.

أُحكمت اختبارات خلال التقييم لقتل طفرات نجت أوّلًا: `cp6` (تصحيح نصّ الطفرة)، `co1`/`co3` (فاتورة أُنشئت أخيرًا واستحقاقها أوّل + تحصيل يغطّيها وجزءًا من التالية)، `co4` (هدف فريد)، `cx2` (إلغاء بعد إنفاق النقاط)، `rt6` (طلب مفوتَر وكمّيّة بلا تغيير: رفض الفاتورة أوّلًا). وأُصلح فرقٌ مصطنع في الاختبار نفسه (استعادة حالة فاتورة يدويًّا بعد مرتجع أنتجت فرق مطابقة 5.250 مصطنعًا؛ صارت الحالة `keep:'none'`).

## ما بقي 501 (بلا أيّ كتابة، ويُفحَص)
- زيادة الكمّيّة؛ باب `PUT /pos/orders/{n}/items/{i}` (مُسجَّل ويردّ 501)؛ ميزة `order_notes_and_edits_enabled` (تسوية الفرق).
- قواعد ردّ النقاط (`accounting_policy.loyalty_return_rules`)؛ حركات نقاط غير `till-return:%`.
- بنود بمتغيّر/إضافات/مخصّصة/بوتيك/مواسم/وصفات؛ قنوات غير POS؛ طلبات `balance_due` أو `paid_after_sale` ≠ 0؛ تقريب ضريبة قديم؛ حساب بنكيّ؛ Paymob؛ قيود حيّة أخرى للطلب.
- إلغاء طلب مفوتَر فاتورته لها إشعارات دائنة/مدينة أو تحضيرات أو أصناف بوتيك أو `loyalty_points>0`.
- شيك/Paymob/بنك في التحصيل؛ صيغ تاريخ غير ISO في إعدادات الفترة و`occurred_at`/`due_at`.
- جلسة دعم، كاشير مختار، كعكة جهاز الصندوق.

## ما لوحظ في Laravel (موثَّق في `docs/LARAVEL-DIFFERENCES.md`، لم يُصلَح)
- `OrderCorrection.php:60` `setQuantity` لا يستدعي `assertNotFiled` (`:260`) بينما يستدعيه `cancel` (`:1899`) وحارس الإضافة/الاستبدال (`:1536`).
- `TillRedemption.php:175` يقفل العميل قبل المتجر (الدفتر لاحقًا من `OrderCorrection.php:194`) — عكس القاعدة المعتمدة؛ لم يُرصد جمود (نظريّ).
- `CustomerInvoices.php:1655` `onOrderCancelled`: إشعار دائن بلا قيد (`:66`, `:903`)، الفاتورة والتحصيلات تبقى.
- `BooksPeriod.php:111` `assertOpen`: عكس الإلغاء/المرتجع بتاريخ اليوم؛ بيعة نقديّة والدفاتر مقفلة تُحفظ بلا قيد، بينما الآجلة بجزء مدفوع تُرفض كلّها.
- مرتجعان متزامنان: زيادة بعد نقص تُقبل في Laravel (سلسلة متّصلة بلا فقدان).
لا شيء منها خطأ ماليّ مثبَت؛ لا فرق ماليًّا غير مفسَّر بين النظامين.

## تغييرات خارج T3D
- `t3/clean.php`: ينظّف أنشطة `customer_credit_note` وأنشطة تعديل/حذف البند وتعذّر الترحيل.
- `t3c/lib.mjs`: ربط FK الجديدة، وفشل سريع للطفرات. `t3c/run.mjs`: مرشّح `T3C_GROUPS`، تحويل حالة 501 لإلغاء مفوتَر إلى مقارنة، وحالتان جديدتان.
- `t3/sale.ts`: فحص الفترة في `post()`؛ `t3c/cancel.ts` و`collect.ts`: رُفع 501 الفترة المقفلة والفاتورة.
- لم يُلمس `deploy/` ولا `.github/` ولا `t4/env.ts` ولا `boot.php` ولا كود Laravel.

## لم يُتحقَّق منه
- **T4C**: في تشغيل `run-all.sh` الأخير نجح 27 من 28 (فحص `[V-leftovers]` لرسائل التحقّق بالإنجليزيّة: فرق في مفتاح `name`)، وفي أوّل تشغيل كامل وفي إعادة التشغيل المنفرد نجح 28/28. السبب لم يُحدَّد (يُرجَّح أنّه حالة جلسة/لغة متبقّية)؛ لم يُعَد `run-all.sh` كاملًا بعدها.
- الجمود المحتمل من ترتيب الأقفال لم يُختبر عمدًا (Laravel عبر `php -S` أحاديّ الخيط).
- بيع آجل بفاتورة مع ردّ نقاط (`loyalty_points>0` على الفاتورة) أُبقي 501 ولم يُسبَر في Laravel.
- لم تُفحص بيانات الإنتاج ولا أيّ تاجر حقيقيّ.
