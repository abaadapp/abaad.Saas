# PROGRESS C15 — PDF ومستندات الطباعة بلا PHP

1. **Updated:** 2026-12-23 15:40 UTC · الرأس: هذا الـcommit · نحو 50 دقيقة عمل فعليّ.
2. **Done (verified)**
   - مولّد Blade/PHP ← TypeScript ‏(`c15/gen/`، `c15/transpile.php`) ومكتبة تشغيله (`server/app/pdf/runtime/`): قوالبُ `documents.v1.*` (30 ملفًّا) وبُناةُ بياناتها (100 صنف، 341 دالّة) مولَّدةٌ من مصدر Laravel نفسه.
   - الطبقة A: `c15/parity.mjs` ‏**646/646 ورقة متطابقة بايتًا ببايت** (14.7 مليون حرف، عربيّ وإنجليزيّ، بذور C2): sale 80 · thermal 80 · delivery 80 · delivery_strip 80 · invoice 80 · purchase 80 · grn 12 · supplier_invoice 80 · credit_note 8 · debit_note 4 · customer_receipt 22 · preview 40.
3. **In progress:** خيارات القالب ونصوص عدائيّة وعروض الأسعار وسندات التسليم. **Next:** قوالب `pdf.*` والتقارير، المنصّة، ثمّ الطبقة B.
4. **Not complete / debt:** لا مسار مسجَّل بعد. لا طفرات بعد. محرّك PDF لم يُبنَ بعد.
5. **Measured speed:** لا رقم موثوقًا بعد (أوّل دفعة فيها كلفة بناء المولّد).
6. **Findings in Laravel:** لا شيء بعد.
7. **Needs from others:** لا شيء.
8. **Hooks needed in shared files:** لا شيء بعد.
9. **Ported services:** تُسرد عند إقفال الدفعة من `generated/classes`.
