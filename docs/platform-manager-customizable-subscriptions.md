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

## النقل إلى Node — لم يُنجز

الإنتاجُ يخدمه Node منذ 2026-12-29 (`migration/integration`). هذا الفرعُ نصفُ Laravel والشاشات المشتركة؛ **دمجُه وحدَه لا يُظهر شيئًا للمالك على الإنتاج**. المطلوب عند جلسة C13:

1. توليدُ المجموعات التي تحمل: `Sectors` `PricingPolicy` `Catalog` `Entitlements` `Agreement` `AgreementEditor` `AddonOrders` `AddonViews` `SignupQuote` `SignupRequests` `SignupDocuments` `SignupFile` `NewMerchantSubscription` `PlatformPaper` `InvoiceSends` `Plan` `User::allows`؛ والجديد: `Modules` `FeatureDependencies` `IntegrationApps` `EcommerceOffer` `PlatformInsights`.
2. المنقولُ يدويًّا: `platform_accounts/support/pricing.ts` و`editor.ts::seal`، و`settings/business.ts` (`featureAllowed` / `limitCap`)، و`t5/plan.ts`، وسؤالُ القسم المقابلُ لـ`User::allows`.
3. المسارات الجديدة: `integrations.*` `trials.*` `businesses.classify` `signup-requests.logo` `signup-requests.convert`.
4. الترحيلُ قبل النصفين معًا، ومقارنةُ C12 وC10.

## ينتظر المالك

- أسعارُ واتساب بزنس وواتساب API وإنستقرام: «حسب الطلب» حتى تُكتب في «التطبيقات التكاملية».
- الاعتمادُ القانونيّ لنصوص شروط الخدمات: بدونه لا تصدر اتفاقيةٌ للتوقيع (سابقٌ لهذا العمل)، ومفتاحُ `signup_agreement_required` مطفأ.
- سعرُ باقة التجارة الإلكترونية: يبدأ بسعر الأساسيّة يومَ الترحيل.
