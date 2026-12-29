# مدير المنصّة: القطاعات والباقات والتخصيص والتطبيقات

الفرع: `feature/platform-manager-customizable-subscriptions` — مسوّدة: لا دمج ولا نشر ولا ترحيل على الإنتاج بلا موافقة المالك الصريحة.

## القواعد

| القاعدة | موضعها |
|---|---|
| قطاعٌ واحد: باقاتُه. قطاعان: اشتراكٌ واحد على الباقة المؤشَّر عليها `for_combined` | `Sectors::plansFor` / `assertOffered` |
| `businesses.sector_id` قطاعُ باقتها دائمًا، وما زاد في `business_sectors` | `Sectors::primary` / `sync` |
| نقطةُ البيع تُشترى في الباقتين الأساسيّتين | `Plan::isBasic`، `Agreement::planGives` |
| سعرُ نصف السنة مستقلّ، وفارغًا = ستّة أشهرٍ بسعر الشهر | `Plan::cyclePrices` |
| تغييرُ سعر باقةٍ للاشتراكات الجديدة وحدها؛ والمشتركون يُثبَّت سعرُهم، إلّا بقرارٍ صريح | `PricingPolicy::repricing`، `plan_price_locks` |
| تضييقُ باقةٍ على شركاتٍ بلا اتفاقٍ يُردّ حتى يُؤكَّد | `PlanController::narrows` |
| أقسامُ النظام الخمسة مفتوحةٌ أصلًا، ويُغلق منها لشركةٍ وحدها في القائمة والمسارات | `Addons\Modules`، `User::allows` |
| لا ميزةَ بلا ما تقوم عليه | `Agreements\FeatureDependencies` |
| الحالةُ التقنيّة للتطبيق يقولها الكود؛ ما لم يُبنَ لا يُعرض متاحًا ولا يُباع | `Addons\IntegrationApps` |
| التطبيقُ المدفوع يلزمه اشتراكٌ فعّال؛ وواتساب وإنستقرام لا يُشملان في باقة | `IntegrationApps::assertSubscribed`، `IntegrationAppController::update` |
| التجربةُ على أساسيّة قطاعها، والاهتماماتُ في المسوّدة ولا تفتح شيئًا | `Sectors::trialPlan`، `payload.interests` |
| الترقيةُ في الحساب نفسِه: وثيقةٌ فسدادٌ ففاتورةٌ واحدة، والمدّةُ من يومها | `SignupRequests::startConversion` / `convert` |
| أرقامُ المنصّة من جداولها وحدها، والحالُ مفصولٌ عن حصيلة الفترة | `Platform\PlatformInsights` |

## الترحيل

`2027_01_19_090000_the_platform_sells_by_sector_and_prices_each_cycle.php` — إضافةٌ فقط: أعمدةٌ في `plans` و`plan_policy_prices` و`subscription_addons` و`signup_requests`، وثلاثةُ جداول (`subscription_addon_sectors`، `business_sectors`، `plan_price_locks`). ثمّ `EcommerceOffer::provision`: قطاعٌ وباقةٌ وصفّا تطبيقٍ غيرُ معروضَين للبيع. لا يكتب في `businesses` ولا `subscriptions` ولا `invoices` ولا `subscription_agreements`.

`down()` يمتنع إن كان على الجداول عمل؛ عندها يُرجَع الكودُ وحده، والأعمدةُ الزائدة لا تضرّ الكودَ السابق.

## النقل إلى Node — منجزٌ على فرع `feature/platform-manager-node`

الفرعُ من `migration/integration` ومعه نصفُ Laravel مدموجًا. لا دمجَ ولا نشرَ ولا ترحيلَ على الإنتاج بلا موافقة المالك الصريحة.

**ما صار مولَّدًا من Laravel** (`c16/gen/roots.php`، بابُه `C16Controller.platform`، ومساراتُه في `start/routes_c12.ts › generated`): `IntegrationAppController` و`TrialController` و`SignupRequestController` و`UnifiedAgreementController` كاملةً، و`BusinessAgreementController`، و`PlanController` و`AddonController` (الكتالوج)، و`SectorController::index`، و`BusinessController::classify`، وثمانُ صفحاتٍ من `PageController` (اللوحة، والتقارير ونبضتُها، وملفُّ الشركة وإنشاؤها وتعديلُها، والاشتراكات، والباقات). وحُذفت نسخُها المكتوبةُ بيد.

**ما عُدّل بيد:** `platform_accounts/support/apps.ts` (جديد: سعرُ الدورات والسعرُ المثبَّت، وشروطُ بيع التطبيق، وقطاعاتُ الشركة، وباقةُ التجربة)، و`pricing.ts` و`addon_orders.ts` و`companies.ts` و`signup.ts` (بصمةُ الوثيقة في ملفّ العميل المحتمل)، و`settings/business.ts › closedSections` وسائلوه في `settings/permissions.ts` و`t4/permissions.ts`، و`shell/addons.ts` و`shell/auth.ts`.

**ما زاد في مكتبة المولَّد** (`t11/gen/runtime`): `BelongsToMany::sync`، و`chunkById`، و`withExists`، و`setRawAttributes`، و`startOfQuarter`، والإدراجُ الفارغ، وترميزُ روابط الصفحات، و`DecryptException`. و**القالبُ `hashed`**: كان النموذجُ المولَّد يكتب كلمةَ المرور كما وصلت؛ صار يبصمها عند الحفظ، ولا يدخل النصُّ الصفَّ بحال.

### شروطُ النشر (بيد المالك)

1. الترحيلُ أوّلًا: شيفرةُ Node هذه تقرأ أعمدتَه وجداولَه فتسقط بلاه، والشيفرةُ القائمة لا تتأثّر به. و`deploy/server/full/README.md` يمنع أيَّ ترحيلٍ قبل سبعة أيّامٍ نظيفةٍ من التحويل: لا قبل 2027-01-05.
2. ثمّ حزمةُ Node من هذا الفرع.
3. ولا يُدمج نصفُ Laravel في `main` ما دام Node يخدم (النشرُ التلقائيّ)، ويُنسخ كودُه إلى مجلّد Laravel على الخادم قبل الترحيل لأنّ ملفَّ الترحيل فيه، ولأنّ الرجوعَ إليه يلزمه الكودُ نفسُه.

## ينتظر المالك

- أسعارُ واتساب بزنس وواتساب API وإنستقرام: «حسب الطلب» حتى تُكتب في «التطبيقات التكاملية».
- الاعتمادُ القانونيّ لنصوص شروط الخدمات: بدونه لا تصدر اتفاقيةٌ للتوقيع (سابقٌ لهذا العمل)، ومفتاحُ `signup_agreement_required` مطفأ.
- سعرُ باقة التجارة الإلكترونية: يبدأ بسعر الأساسيّة يومَ الترحيل.
