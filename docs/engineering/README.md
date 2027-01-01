# الذاكرة الهندسية لأبعاد

تبدأ كل جلسة من `CLAUDE.md` تلقائيًا، وتُحمَّل قواعد كل مجال من `.claude/rules/` وحدها حين تُفتح ملفاته. فلا يُعاد شرح النظام، ولا يمتلئ السياق بما لا يلزم.

| الموضوع | المكان |
|---|---|
| المنتج وفلسفته (PRODUCT) | `docs/engineering/PRODUCT.md` |
| البنية (ARCHITECTURE)، وNode.js وTypeScript | `docs/engineering/ARCHITECTURE.md`، `.claude/rules/node.md` |
| من المهمة إلى المتاجر: المستويات والطابور والإصدارات | `docs/engineering/RELEASE-FLOW.md`، المهارة `abaad-release` |
| الأخطاء والدروس (LESSONS-LEARNED) | `docs/engineering/LESSONS-LEARNED.md` |
| الوكلاء والجلسات (AGENTS) | `AGENTS.md`، `docs/engineering/WORKFLOW.md` |
| الواجهات والهوية البصرية (DESIGN) | `.claude/rules/ui-design.md`، `design-system/DESIGN_SYSTEM.md` |
| الأمان والخصوصية والصلاحيات وعزل التجار (SECURITY) | `.claude/rules/tenancy-security.md` |
| المحاسبة والمالية (ACCOUNTING) | `.claude/rules/accounting.md`، `.claude/rules/boutiques-loyalty.md` |
| المخزون والمشتريات والموردون | `.claude/rules/inventory-purchasing.md` |
| المبيعات ونقاط البيع والطباعة | `.claude/rules/sales-pos-printing.md` |
| الباقات والإضافات والاشتراكات | `.claude/rules/plans.md` |
| تخصيصات التجار ومتجر سعود | `.claude/rules/merchant-customizations.md` |
| التكاملات الخارجية | `.claude/rules/integrations.md` |
| الموقع والمتجر الإلكتروني | `.claude/rules/website-store.md` |
| معايير الاختبار | `.claude/rules/testing.md`، المهارة `verify` |
| معايير الكود والعمل والصلاحيات | `docs/engineering/CODE.md`، `docs/engineering/WORKFLOW.md` |
| الأداء | `docs/engineering/PERFORMANCE.md`، المهارة `abaad-performance` |
| النشر والرجوع (DEPLOYMENT) | `node-migration/deploy/github/README.md`، `.claude/rules/operations.md`؛ و`DEPLOYMENT.md` لـLaravel |
| القرارات السابقة (DECISIONS) | `AI_COMMAND_CENTER/DECISIONS.md` |
| حالة المشروع والمفتوح | `docs/engineering/STATUS.md` |
| الإجراءات الدورية | `docs/engineering/ROUTINES.md` |

## صيانتها

- القاعدة تُكتب إن فرضها الكود أو قرّرها المالك، ومعها دليلها. وما لم يُعتمد يبقى تحت عنوان «Not approved» أو «Open» حتى يُقرَّر.
- تغييرٌ يبدّل قاعدة يعدّل سطرها في الطلب نفسه. ولا تُكتب القاعدة في مكانين: لذلك لا توجد ملفات باسم DESIGN أو SECURITY أو ACCOUNTING، والجدول يدلّ على مكان كلٍّ منها.
- `python3 .claude/skills/verify/scripts/verify.py check` يكشف كل ملف أو اختبار تذكره هذه الوثائق ولم يعد موجودًا. لا يكشف قاعدةً تغيّر معناها: ذلك عمل المراجعة الأسبوعية.
