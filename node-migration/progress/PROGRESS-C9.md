# PROGRESS C9

1. **Updated:** 2026-12-23 15:18 UTC · الرأس: آخرُ إيداعٍ على الفرع · عملٌ فعليّ ≈ 45 دقيقة.

2. **Done (verified)** — الأدوات في `c9/` (البذور من نماذج Laravel، والنداءاتُ الخارجيّة إلى بديلٍ محلّيّ للطرفين وتُقارَن):

   | ماذا | الإثبات |
   |---|---|
   | خدمات متجر Ribbon: `OrderWindow` `DeliverySchedule` `ShopClock` `StoreCollections` `StoreTarget` `StoreCustomPages` `StoreVisualBar` `StoreNav` `StoreHeader` `StoreFooter` `ShelfOrder` `NewArrivals` `RibbonPicks` `RibbonUpsells` `StorePage` `ProductList`، ومعها `Domains::normalize` `Storefront::slug` `SiteAudit` `Seo` | 29,060 متّجهًا من PHP باللغتين (منها ≈ 7,700 رفضًا برسالته)، 0 فرق |
   | التسويق (17 مسارًا): الولاء، الكوبونات، التقييمات، البحث، النطاق، نشر الأصناف، إشعارات واتساب، حفظ المتجر | سيناريوهات الكتابة أدناه؛ والقراءة 476 طلبًا × 18 فاعلًا |
   | ربط Google (20 مسارًا): الخرائط وملفّ الأعمال كاملين | منها 110 سيناريوهات بنداءاتها |
   | نشرُ المتجر: publish/discard/restore | |
   | سيناريوهات الكتابة | 258: الردّ، صفّ الجلسة، كلّ جدولٍ وعمود، LiveStamp، النداءاتُ الخارجيّة — 0 فرق |

3. **In progress:** محرّر الموقع (`/admin/website/*`). **Next:** رفعُ الصور، صفحاتُ المتجر العامّة، `WebCheckout`، الحملات، الطفرات.

4. **Not complete / debt:**
   - لم تُجرَ طفراتٌ بعد: لا مسارَ هنا «مكتمل» بمعنى COMMON2 حتى تُجرى.
   - صفحةُ 422 لرابط فترةٍ غير صالح: الحالةُ مطابقة، ونصُّ الصفحة غير مقارَن (المرجع يعرض صفحة التصحيح).
   - `Log::warning('google.reviews_short')` لا يُكتب في Node.
   - غير مسجَّل بعد: رفعُ صورة المتجر، `GET /admin/marketing/whatsapp` و`/log` (يقرآن `WhatsAppController` — L-T11)، الحملات العشر، `/admin/store/preview`، محرّر الموقع، المتجر العامّ كلّه.

5. **Measured speed:** تُحسب عند إغلاق الدفعة.

6. **Findings in Laravel:** لا شيء بعد.

7. **Needs from others / questions:**
   - `throttle.ts` منسوخٌ عن L-T11 (`server/app/t11/throttle.ts`) لأنّ فرعه لم يدخل القاعدة: يُستبدل باستيرادٍ عند الدمج.
   - الحملات (`/admin/marketing/whatsapp/campaigns*`) في موجزي وفي سطر L-T11 من CLAIMS معًا؛ سأنقل الجمهورَ والجدولة بعد المتجر العامّ ما لم يُقل غير ذلك.
   - `/app` (DashboardController) في موجزي وهو من صفحات الهيكل (C10): أتركه له.
   - `merchant()` في `settings/http.ts` (C4) لا تنفّذ وسيطَي `plan` و`may:`؛ أضفتُهما في `website/base.ts › planned` وهي عامّة يصلح نقلُها إلى المشترك.

8. **Hooks needed in shared files** (`c9/hooks.py` يطبّقها في نسخة الاختبار):
   - `server/start/routes.ts`: `import './routes_c9.js'`
   - `server/app/manifest/register.ts`: أضف `Closure: 'guard'` إلى `MIDDLEWARE_EQUIVALENT` (يضبطه `routes_c9.ts` وقتَ التحميل الآن).
   - `run-all.sh`: خطوة `c9` ← `bash c9/run.sh` (بعد خطّافات C4، ومعها `bcryptjs`).

9. **Ported services** (`server/app/website/`):

   | PHP | TS | متّجهات | طفرات |
   |---|---|---|---|
   | MarketingSettings (group/save)، Cache (DatabaseStore get/put/forget)، CheckPlanFeature | `base.ts` | سيناريوهات | — |
   | GooglePlaces، GoogleReviews، BranchGoogle، GoogleBusiness | `google_places.ts` `google_reviews.ts` `google_business.ts` | سيناريوهات | — |
   | Seo، SiteAudit | `seo.ts` | 1,060 | — |
   | Website\\Domains، ManualDnsProvider | `domains.ts` | 300 + سيناريوهات | — |
   | Storefront (slug/serving/serves/path/pricing) | `storefront.ts` | 300 | — |
   | OrderWindow، DeliverySchedule، ShopClock | `schedule.ts` | 9,900 | — |
   | ProductList، NewArrivals، ShelfOrder، RibbonPicks، RibbonUpsells (الإعداد)، StorePage | `store_lists.ts` | 1,600 | — |
   | StoreCollections، StoreTarget، StoreCustomPages، StoreVisualBar، StoreNav، StoreHeader، StoreFooter، StoreMedia (owned/size) | `store_parts.ts` | 15,900 | — |
   | StoreContent، ThemePublisher، StoreSeo::save، StoreTerms (نُسخ الشروط) | `store_content.ts` | سيناريوهات | — |
   | strip_tags، html_entity_decode، e() | `html.ts` | 600 | — |
