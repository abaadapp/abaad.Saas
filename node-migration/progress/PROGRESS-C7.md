# PROGRESS C7 — الماليّة والبنك والرواتب

1. **Updated:** 2026-12-23 15:46 UTC · head: آخر إيداع على `migration/c7-finance` · عملٌ فعليّ ≈ 65 دقيقة.

2. **Done (verified)** — أمام Laravel الحيّ؛ البذورُ يكتبها Laravel بمساراته وخدماته (`c7/seed.mjs`، `seed.php`، `seed-paymob.php`):

   | ماذا | الإثبات |
   |---|---|
   | 65 مسارًا من 73 (`c7/routes.md` مولَّد): الحسابات البنكيّة وكشفها (6)، استيراد الكشف ومطابقته (3)، الشجرة (5)، القيود (3)، الأصول (6)، الميزانيّة والملخّص والمستحقّات (3)، الحركات (2)، الذمم وكشف العميل والائتمان (3)، غير المحصَّل (1)، الشيكات (3)، تسويات Paymob وفواتير العميل (13)، الرواتب (17) | التالي |
   | الكتابات: الردّ، ووميضُ الجلسة، وكلُّ جدولٍ وعمود، وقيودُ الدفتر، وختمُ LiveStamp | 302 سيناريو، 0 ساقط: القيود والبنوك والأصول 97، الرواتب 80، الذمم والشيكات والحركات 52، الكشف 20، Paymob 37، الفترة المقفلة 16. منها 16 متزامنًا |
   | سياساتُ الرواتب الثماني المغلقة في السجلّ، مفتوحةً في نسختين مؤقّتتين (`c7/policies.mjs`) | 34 سيناريو و60 صفحة، 0 فرق |
   | الدوالُّ الصرفة (الرواتب بالبيسة، الجزاء، الحماية الاجتماعيّة، نهاية الخدمة، الإهلاك، أعمدةُ الكشف، قارئُ CSV/XLSX) | 22,030 متّجهًا من PHP في 21 دالّة، 0 فرق |
   | الصلاحيات: مسارٌ × فاعل | `c7/ACCESS-MATRIX.md` (يُعاد توليدُه مع مسارات Paymob) |
   | الصفحات بمرشِّحاتها وفتراتها | `c7/pages.mjs` + `auto/get-parity` |

3. **In progress:** الطفرات (1,954 طفرة مولَّدة، ثلاثة عمّال). **Next:** `c7/run.sh` كاملًا، ثمّ `run-all.sh` مرّةً، ثمّ المساراتُ الثمانية الباقية حين تصل خدماتُها.

4. **Not complete / debt:**
   - 8 مسارات غير مسجَّلة (تبقى عند Laravel): روابط الدفع (الشاشة، الإنشاء، الإلغاء) تنتظر `PaymentLinks` من C6؛ فاتورةٌ مجمّعة `customerBill` تنتظر `CustomerInvoices::issue` من C6؛ ورقةُ الحركة تنتظر `PdfController::saleHtml`؛ ملفّا PDF بقرار المالك؛ وXLSX نقله C2.
   - 501 بالاسم داخل مسارٍ منقول: كشفُ بنكٍ بصيغة XLS أو HTML أو ODS أو SYLK، أو خليّةُ CSV تبدأ بـ«=»، أو معادلةُ XLSX بلا قيمةٍ محفوظة ⇒ **`admin.bank.import` جزئيّ**. ومتجرٌ فيه صفوفُ مستحقّات بوتيك معلّقة في الملخّص والمستحقّات وتحصيل الشيك (سياساتُها غيرُ متاحة فلا تُكتب).
   - استثناءاتُ المقارنة: `auto/known-gaps.json`؛ ومعرّفٌ غير رقميّ في `statement/{id?}` (لا مسارَ له في Node)؛ ونصُّ صفحة 500 حين يسقط النظامان معًا؛ وحقولُ التصحيح في ردّ JSON المرفوض (ليست في الإنتاج)؛ والمتعادلون في فرزٍ بلا كاسر تعادل، وخياراتُ `distinct` بلا ترتيب، تُقارَن مجموعة.
   - `run-all.sh` الكاملة لم تُشغَّل بعد.

5. **Measured speed:** 65 مسارًا و≈ 5,000 سطر PHP (بلا تعليقات) في ≈ 65 دقيقة، منها ≈ 15 للبيئة والقراءة. الطفراتُ خارج الحساب.

6. **Findings in Laravel** (`docs/LARAVEL-DIFFERENCES.md` § C7):
   - **مال — ج٧-١:** سطرٌ يُضاف إلى مسيرة الرواتب لحظةَ اعتمادها يدخلها بلا استحقاقٍ في الدفتر (`addLine` بلا قفل). أُعيد إنتاجُه حيًّا: صافي المسيرة 1499.417 والقيد 1422.417. Node يطابقه.
   - **أمن — ج٧-٢:** خطأُ القاعدة يُعرض للمستخدم بنصّ SQL ومضيف القاعدة (هو ج٦-١). Node لا يعرض الاستعلام ولا الاتّصال.
   - ج٧-٣ كشفُ العميل يعرض التاريخ خامًا وبيومٍ أسبق؛ ج٧-٤ «تاريخ الصرف» في الشيكات فارغٌ دائمًا؛ ج٧-٥ معرّفٌ غير رقميّ ⇒ 500؛ ج٧-٦ إلى ج٧-٨ ترتيبٌ بلا كاسر واستيرادٌ بلا معاملة.

7. **Needs from others / questions:**
   - **المنسّق — تعارضُ ملكيّة:** `CLAIMS.md` يعطي C6 «payment links + Paymob»، وC6 في تقريره يعدّ مسارات `/admin/finance/payment-links*` و`paymob-settlement*` لي. نقلتُ التسويات (`PaymobSettlements` كاملًا، كلُّها في القاعدة)، وتركتُ `PaymentLinks` لـC6 وسأستوردها منه.
   - **كلُّ من يكتب معالجًا:** لا تحجز اتّصالًا للطلب كلّه (`db.connect()` ثمّ ما يقرأ من `db`): المجمّعُ أربعة، فأربعةُ طلباتٍ معًا تُجمّد الخادم. وقع عندي وأصلحتُه (`Lease` في `finance/core.ts`)؛ وفحصُه «storm» في `c7/pages.mjs`.
   - **L-FND:** في `auto/scenario.mjs` و`state.mjs`: (أ) صفوفُ الفرق تُقارَن بموضعها في ملفّ الجدول لا بمفتاحها؛ (ب) الاستعادةُ تترك صفوفًا ميتةً فيتبدّل ترتيبُ استعلامات Laravel بلا `ORDER BY`، وعلاجُه `vacuum full` للجدول المستعاد؛ (ج) وميضُ الطلبات المتزامنة من جلسةٍ واحدة لا يُقارَن؛ (د) ختمُ LiveStamp لا يُقارَن. تعديلاتي في `c7/runner.mjs` بأسبابها.
   - **T3:** `float14` لا تكتب الصيغة الأُسّيّة لما فوق 10^14 (لا أثر في المبالغ).

8. **Hooks needed in shared files** (`c7/hooks.py` يطبّقها في نسخة الاختبار):
   - `server/start/routes.ts`: أضف `import './routes_c7.js'`.
   - `run-all.sh`: خطوة `c7` ← `bash c7/run.sh`.

9. **Ported services** (`server/app/finance/support/`):

   | PHP | TypeScript | الإثبات |
   |---|---|---|
   | `Ledger::reverse/balance/trialBalance`، `Account::balancesFor/balance`، `Books::liveEntriesFor` | `ledger.ts` | سيناريوهات |
   | `Bank::total/syncOpening/transactions/statement/isDeposit`، `BankAccount::displayName`، `Demo::bankLines/reconciliationSummary` | `bank.ts` | سيناريوهات وصفحات |
   | `Receivables::*`، `CustomerInvoice::outstanding/paidTotal/daysOverdue/paymentState` | `receivables.ts` | صفحات + متّجهات |
   | `UncollectedList::*`، `Cheques::*`، `CollectionRows::record`، `Settlements::*` | `../uncollected.ts`، `../cheques.ts`، `../overview.ts` | سيناريوهات وصفحات |
   | `Books::recordMovement/movementOptions/label`، `TransactionsList::filtered/summary/row` | `../movements.ts` | سيناريوهات وصفحات |
   | `PaymobSettlements::*` | `paymob_settlements.ts` | 37 سيناريو |
   | `PayrollMoney`، `PenaltyRules`، `SocialProtection`، `EndOfService`، `EmployeeAdvances`، نماذجُ المسيرة والسلفة | `payroll_rules.ts`، `payroll.ts`، `../payroll*.ts` | متّجهات + سيناريوهات |
   | `FixedAsset::dueThrough/monthlyDepreciation`، `AssetCategories::*` | `depreciation.ts`، `../assets.ts` | متّجهات + سيناريوهات |
   | `Sheet::spreadsheet()->toArray()` (CSV/XLSX) | `sheet.ts` | 2,620 ملفًّا عشوائيًّا |
   | مستعمَلٌ من غيري بلا نسخ: `Ledger::post`، `Books::expenseAccount`، `PayrollDraft::open`، `PayrollAccruals::syncMonth`، `AccountingPolicies` (C3)؛ `ReportingPeriod`، `reportSummary` (C2)؛ التحقّق (C1)؛ الباب والصلاحيات (C4) | — | — |
