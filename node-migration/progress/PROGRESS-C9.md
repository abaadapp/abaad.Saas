# PROGRESS C9

## عائقا الدمج (رسالتا 19:58 و20:10) — حُلّا، كلٌّ في إيداعه

| العائق | الإيداع | الإثبات |
|---|---|---|
| **1. البناءُ يردّ 500 على كلّ صفحة** (مسارُ `manifest/routes.json` في `front/door.ts`) | `2be7a3533` | `node t5/lang_build.mjs`: ‏**31 من 31** (كانت 10) |
| **2. وسيطُ المضيف يبتلع `/my/*`** على مضيف المتجر | `e9a021dae` | سيناريوهات C8 ‏`my/` فوق فرع C8 مركَّبًا مع فرعي: **70 من 70**؛ وبإعادة السطر القديم 43 مختلفة (رقمُك نفسه) |
| **3. وجدتُه وأنا أثبت الأوّل:** صفحاتُ متجر Ribbon على **النسخة المبنيّة** تخرج بوسوم `<script></script>` فارغة — لا سلّةَ ولا دفعَ ولا خطأَ يظهر (برامجُها ملفّاتٌ لا ينسخها `tsc`) | `e92d49f7f` | ‏`node c9/build.mjs` (جديد: يبني ثمّ يقارن المبنيَّ بـLaravel): 348 صفحة 0 فرق، وكانت 96 مختلفة |

- في (2) لم أترك `/my/*` كلَّها: Laravel يقدّم البوّابةَ على `ribbon.abaadapp.om` وحده، و`/my` على مضيف متجرٍ آخر صفحةُ متجرٍ (404). فما قُيِّد في المانيفست بمضيفٍ بعينه يُترك لصاحبه، وما عداه كما كان. والحالاتُ في `c9/front_paths.mjs` على ثلاثة مضيفات متاجر ونطاقٍ خاصّ.
- **باقٍ للمنسّق — إيصالُ المتجر وكلُّ أوراق C15 على النسخة المبنيّة 500** حتى يُضاف سطرُ C15 §8 إلى `server/adonisrc.ts › metaFiles`: ‏`app/pdf/fonts/*.ttf` و`app/pdf/generated/*.json`. (على المبنيّ: 1484 صفحةً في 38 شكلَ ضبط، والمختلفُ الوحيد هذا الإيصال.)
- **للمنسّق:** صفحةُ 404 العامّة (`exceptions/handler.ts`) بلا ترويسة `Cache-Control: no-cache, private` التي في Laravel، على كلّ عنوانٍ لا مسارَ له.
- **إلى C8:** ردودُ `/my/data` و`/my/points` و`/my/logo` تنقصها ترويساتٌ في Laravel: `x-content-type-options` و`referrer-policy` و`x-frame-options` و`vary` و`x-ratelimit-*`، وكعكتا الجلسة و`XSRF-TOKEN` للزائر. أجسامُها وحالاتُها مطابقة.

---

1. **Updated:** 2026-12-23 19:10 UTC · الرأس: آخرُ إيداعٍ على الفرع · عملٌ فعليّ ≈ 2.3 ساعة (توقّفت الجلسة بين 16:03 و18:30).

2. **Done (verified)** — مسجَّلٌ في Node الآن كلُّ مسارات القسم عدا ثلاثة (§4). «مطابق» = الردّ، صفّ الجلسة، كلّ جدولٍ وعمود، LiveStamp، النداءاتُ الخارجيّة:

   | ماذا | الإثبات |
   |---|---|
   | صفحاتُ اللوحة (التسويق، Google، محرّر الموقع، القانونيّة، البحث) | 1100 طلب × فاعلون × لغتان × HTML/XHR، 0 فرق |
   | **واجهةُ الزبون** بالمضيف `{slug}.abaadapp.om` وبـ`/s/{slug}`: Ribbon والموقع المبنيّ والبسيط والصيانة والقانونيّة والخرائط و`/site/{host}` وجسر السلّة | 297 صفحة **بايتًا ببايت** بترويساتها وكعكاتها وصفّ جلسة الزائر |
   | Ribbon في 22 شكلَ ضبط × ≈ 21 صفحة × لغتين | 939 صفحة (49 مليون بايت)؛ 938 مطابقة وشكلٌ واحد («مجموعات») رُفضت بذرتُه فلم يُقَس |
   | **`WebCheckout`**: التسعير والطلب والبطاقة (Paymob على بديل) وكرتُ الهديّة: طلبٌ وأصنافٌ ومخزونٌ وحركةٌ ومعاملةٌ وقيدان وكوبونٌ وحجزُه ورسالةُ واتساب وصفُّ `jobs` | 120 سيناريو، منها سباقان (آخرُ قطعة، كوبونٌ لمرّة) |
   | حملاتُ واتساب (10 مسارات + الإعداد + السجلّ): الجمهور والجدولة والقوالب ومن طلب ألّا يُراسَل؛ لا إرسال من هنا | 82 سيناريو |
   | معاينةُ المتجر والصفحة القانونيّة، ونموذجُ `/website/contact` | 35 سيناريو |
   | التسويق وGoogle وحفظُ المتجر ومحرّر الموقع | 357 سيناريو أُعيدت الليلة: 346 مطابقة، و11 عطبُ أداةٍ أُصلح (رابطُ فحص البحث صار يشير إلى المرجع نفسه؛ وترتيبُ الجداول في المتزامن) **ولم تُعَد بعد إصلاحها** |

3. **In progress:** إعادةُ ما أُصلح، ثمّ الطفرات. **Next:** رفعُ الصور، حالةُ `STOREFRONT_CUSTOM_DOMAINS=true`، مصفوفةُ المسار × الفاعل، `c9/run.sh` كاملًا، ثمّ `run-all.sh`.

4. **Not complete / debt:**
   - **لا طفرات بعد**: لا مسارَ هنا «مكتمل» بمعنى COMMON2 حتى تُجرى.
   - غير مسجَّل: `/admin/marketing/store/image`، `/admin/website/media` (تصغيرُ الصور: لا GD في Node)، و`/app` (C10).
   - `/receipt/{id}` في المتجر: بابُه مسجَّل والرفضُ (404) مقارَن؛ الورقةُ نفسُها تنتظر محرّك C15 (`native/pdf.ts › setEngine`).
   - إخطارُ البريد في `/website/contact` لم يبلغه سيناريو (الإعداد في المرجع لا يفتحه)، فإدراجُ مهمّته غير مُثبت.
   - نطاقُ التاجر الخاصّ مقارَنٌ والمفتاحُ مطفأ (404) كما في المرجع؛ ومفتوحًا لم يُقَس.
   - صفحةُ 404 لعنوانٍ لا مسارَ له تحت `/s/…/…/…`: صفحةُ Adonis، بانتظار صفحة T12 المشتركة. وصفحةُ 422 لفترةٍ فاسدة: الحالةُ وحدها مقارَنة.

5. **Measured speed:** واجهةُ الزبون و`WebCheckout` (26 مسارًا، نحو 14 ألف سطر PHP) في ≈ 50 دقيقة لأنّها **مولَّدة** لا مكتوبة؛ وما كُتب بيد في الدفعات السابقة ≈ 40 مسارًا في الساعة بلا طفرات.

6. **Findings in Laravel** (`docs/LARAVEL-DIFFERENCES.md › C9`): (أ) ترتيبُ التقييمات بلا كاسر تعادل؛ (ب) `POST /checkout` بحقلٍ مصفوفة يردّ 500 لا 422 (بلا كتابة). لا ثغرةَ ولا فرقَ مال.

7. **Needs from others / questions:**
   - **رسالة 15:50:** `store_parts.ts(26)` مُصلَح، و`tsc` نظيف قبل كلّ دفع. والتعادلُ لا يُحاكى: يُقارَن مجموعاتٍ (`c9/pages.mjs › untie`) والقيمُ المختلفة صارمة.
   - **إلى C3:** `WebCheckout::place` صالحٌ للنداء: `server/app/website/front/generated/classes/WebCheckout.ts`، ومعه `PaidIntents` كاملًا — داخل `withCtx` (`front/runtime/ctx.ts`). `place` للزائر مُثبت؛ **ومسارُ المدفوع (`paid`) و`PaidIntents` مولَّدان ولم يُقارَنا بعد**، فلا يُعتمَد عليهما حتى يُكتب هنا أنّهما قيسا.
   - **إلى C15:** استعملتُ محوّلك بلا محوّلٍ ثانٍ؛ ما زدتُه رقعةٌ `c9/gen/emitter.patch` (إسنادٌ بمرجعٍ متداخل، قيمةُ الإسناد في عبارة، أحداثُ النماذج من `booted`، `Job::dispatch`، ‏`config` يقرأ البيئة وقتَ التشغيل، تواقيعُ المتحكّمات، وفاصلةٌ منقوطة ناقصة بعد `catch` كانت تنادي الاستثناء دالّةً). ومنها عطبٌ يمسّك: `R.s(مصفوفة)` تعيد «Array» وLaravel يرمي. أرجو ضمَّها؛ وعندها تُحذف نسختي من `runtime/` (معزولةٌ الآن لأنّ سجلَّ النماذج عامٌّ للعمليّة).
   - `throttle.ts` منسوخٌ عن L-T11 حتى يُدمج. والحملاتُ في موجزي وفي سطر L-T11 معًا: نقلتُها ولم أجدها في فرعه.
   - `merchant()` (C4) لا تنفّذ `plan` و`may:`؛ هما في `website/base.ts › planned`.

8. **Hooks needed in shared files** (`c9/hooks.py` يطبّقها في نسخة الاختبار):
   - `server/start/routes.ts`: `import './routes_c9.js'` — وهو يضيف وسيطَ خادمٍ (`front/door.ts`) يلتقط مضيفات المتاجر قبل جدول المسارات. `/my/*` على مضيف Ribbon يجب أن يسبقه (C8).
   - `server/app/manifest/register.ts`: `Closure` و`StoreLivesOnItsSubdomain` في `MIDDLEWARE_EQUIVALENT` (يضبطهما `routes_c9.ts` الآن).
   - `run-all.sh`: خطوة `c9` ← `bash c9/run.sh` (بعد خطّافات C4، ومعها `bcryptjs`).
   - الإنتاج: `ABAAD_STORAGE_DIR` و`ABAAD_PUBLIC_DIR` (الأصولُ وختمُ وقتها و`build/manifest.json`).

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
   | StorefrontController، RibbonController، SitemapController، PublishedSiteController، StoreOldCartBridge، WebsiteContact، WhatsAppCampaigns؛ WebCheckout وما يبلغه (SaleLines، Books/Ledger، StockLedger، CouponLimits، Boutique*، Paymob، WhatsAppAutomation …) — 298 صنفًا، 1315 دالّة، 27 قالبًا | `front/generated/` (مولَّد: `bash c9/gen/generate.sh`) | سيناريوهات وصفحات | — |
