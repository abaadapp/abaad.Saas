# PROGRESS C9

## رسائل المنسّق — حُلّت كلُّها، كلٌّ في إيداعه

> **رسالة 22:40:** العوائقُ 1–3 على فرعي منذ مساء 23 بالإيداعات أدناه، وقد صارت في `migration/integration` الآن (تحقّقتُ بـ`merge-base --is-ancestor`). والجديدُ هو السطر 7.

| العائق | الإيداع | الإثبات |
|---|---|---|
| **7. المال: بيعةُ الموقع قد تُقيَّد مرّتين** (سؤالٌ قبل القفل، سابقٌ لـ#472) | `564d1ff41` | حُذف الدفترُ المولَّد كلُّه من فرعي (13 صنفًا: `Ledger` و`Books` و`JournalEntry` …) و`front/native/books.ts` ينادي `recordSale` في **دفتر C3** على وصلة الطلب وداخل معاملته. ‏`node c9/posted_once.mjs` ‏**8 من 8**: وصلتان وأربعٌ من Node، وNode مع Laravel، ومع أمر الليل، ونيّةٌ مدفوعة يكتبها ثلاثةُ أوامر معًا ⇒ طلبٌ واحد وقيداه. **وبالترتيب القديم يسقط** (4 و8 قيودٍ بدل 2). و221 سيناريو شراءٍ بلا فرق على `laravel-ref` المعاد بناؤه من main ‏v6.747 |
| **1. البناءُ يردّ 500 على كلّ صفحة** (مسارُ `manifest/routes.json` في `front/door.ts`) | `2be7a3533` | `node t5/lang_build.mjs`: ‏**31 من 31** (كانت 10) |
| **2. وسيطُ المضيف يبتلع `/my/*`** على مضيف المتجر | `e9a021dae` | سيناريوهات C8 ‏`my/` فوق فرع C8 مركَّبًا مع فرعي: **70 من 70**؛ وبإعادة السطر القديم 43 مختلفة (رقمُك نفسه) |
| **3. وجدتُه وأنا أثبت الأوّل:** صفحاتُ متجر Ribbon على **النسخة المبنيّة** تخرج بوسوم `<script></script>` فارغة — لا سلّةَ ولا دفعَ ولا خطأَ يظهر (برامجُها ملفّاتٌ لا ينسخها `tsc`) | `e92d49f7f` | ‏`node c9/build.mjs` (جديد: يبني ثمّ يقارن المبنيَّ بـLaravel): 348 صفحة 0 فرق، وكانت 96 مختلفة |

- في (7): المصحَّحُ عند `migration/c3-console` وحده؛ ‏`migration/nodejs` ما زال فيه `console/support/books.ts` القديم **بلا القفل**، فليُدمج C3 فيه. و**إلى C5:** فرعُك يحمل نسختي المولَّدة القديمة من `Books.ts` و`WebCheckout.ts`؛ خذ هذا الإيداع.
- `front.mjs --variants` بلا قيمة: أُصلح في `75155e2e1`.
- في (2) لم أترك `/my/*` كلَّها: Laravel يقدّم البوّابةَ على `ribbon.abaadapp.om` وحده، و`/my` على مضيف متجرٍ آخر صفحةُ متجرٍ (404). فما قُيِّد في المانيفست بمضيفٍ بعينه يُترك لصاحبه، وما عداه كما كان. والحالاتُ في `c9/front_paths.mjs` على ثلاثة مضيفات متاجر ونطاقٍ خاصّ.
- **باقٍ للمنسّق — إيصالُ المتجر وكلُّ أوراق C15 على النسخة المبنيّة 500** حتى يُضاف سطرُ C15 §8 إلى `server/adonisrc.ts › metaFiles`: ‏`app/pdf/fonts/*.ttf` و`app/pdf/generated/*.json`. (على المبنيّ: 1484 صفحةً في 38 شكلَ ضبط، والمختلفُ الوحيد هذا الإيصال.)
- **للمنسّق:** صفحةُ 404 العامّة (`exceptions/handler.ts`) بلا ترويسة `Cache-Control: no-cache, private` التي في Laravel، على كلّ عنوانٍ لا مسارَ له.
- **إلى C8:** ردودُ `/my/data` و`/my/points` و`/my/logo` تنقصها ترويساتٌ في Laravel: `x-content-type-options` و`referrer-policy` و`x-frame-options` و`vary` و`x-ratelimit-*`، وكعكتا الجلسة و`XSRF-TOKEN` للزائر. أجسامُها وحالاتُها مطابقة.

---

1. **Updated:** 2026-12-24 07:20 UTC · الرأس: آخرُ إيداعٍ على الفرع.

2. **Done (verified)** — كلُّ مسارات القسم مسجَّلةٌ في Node عدا `/app` (C10). «مطابق» = الردّ، والجلسةُ بعد كلّ خطوة، وكلُّ جدولٍ وعمود، وLiveStamp، والنداءاتُ الخارجيّة:

   | ماذا | الإثبات |
   |---|---|
   | صفحاتُ اللوحة (التسويق، Google، محرّر الموقع، القانونيّة، البحث) | 1100 مقارنة (فاعلون × لغتان × HTML/XHR)، 0 فرق |
   | مصفوفةُ الصلاحيّات: 96 مسارًا × 15 فاعلًا (`c9/matrix.md`) | 1440 قرارًا، 0 فرق |
   | **واجهةُ الزبون** بالمضيف وبـ`/s/{slug}`، **على خادم التطوير وعلى النسخة المبنيّة** | 348 مقارنة **بايتًا ببايت** بترويساتها وكعكاتها وصفّ جلسة الزائر، 0 فرق في الاثنين |
   | Ribbon وأخواتُها في 38 شكلَ ضبط × لغتين (منها إيصالُ المدفوع والنطاقُ الخاصّ؛ والنطاقُ قيس في جولةٍ سابقة بمفتاحه `STOREFRONT_CUSTOM_DOMAINS` مفتوحًا أيضًا، وهذه الجولةُ بالافتراضيّ: مطفأ) | 1484 مقارنة، 0 فرق في الاثنين (الإيصالُ على المبنيّ بسطر `metaFiles` أعلاه) |
   | الكتابات: التسويق وGoogle والمتجر والمحرّر والقانونيّة، **`WebCheckout`** (تسعيرٌ وطلبٌ وبطاقةٌ وكوبونٌ ومخزونٌ وقيودٌ وسباقات)، الحملاتُ والمعاينةُ والتواصل | 709 سيناريو، 0 فرق |
   | رفعُ الصور (متجرٌ وموقع) | 96 رفعًا: النوعُ والمقاسُ والصفوفُ والنسخُ مطابقة؛ البايتاتُ لا (GD ⇄ libvips، الفرق هـ) |
   | **بيعةٌ واحدة في الدفتر** ولو رحّلتها أيدٍ معًا (Node وLaravel وأمرُ الليل) | 8 حالات (`c9/posted_once.mjs`)؛ تسقط بالترتيب القديم |
   | الخدماتُ دالّةً دالّة | 30,060 متّجهًا (منها `strip_tags` و`robotsTxtAllows`)، 0 فرق |

3. **الطفرات** (`c9/run.sh --mutants`):
   | ما طُفِر | قُتل | نجا | لم يُبلَغ |
   |---|---|---|---|
   | المولَّد (`WebCheckout` وما يبلغه، بعد حذف الدفتر منه) | 426 من 486 | 60 | 42 |
   | المكتوبُ بيد — بالسيناريوهات والصفحات (ثلاثُ دفعات) | 1080 من 1139 | 59 | 174 |
   | الملفّاتُ التي تختبرها المتّجهات (`store_parts`، `schedule`، `html`، `storefront` …) | 324 من 325 | 1 | 158 |

   - الصفّان الأخيران يتداخلان: ملفّاتُ المتّجهات تُطفر في الاثنين. **ما نجا أو لم يُبلَغ فيهما معًا ≈ 120 شرطًا، منها 56 في `store_image.ts`** الذي تختبره 96 رفعةً ولا تُطفره أداةٌ بعد. (الأعدادُ قبل آخر سيناريوهات السيل والحذف؛ لم تُعَد الدفعاتُ الثلاث بعدها.)
   - قرأتُ الناجين في المولَّد: حرّاسٌ لا يخالفها مدخل، أو تكلفةٌ يعيد `recost` حسابها، أو أقفالٌ لا يفرّقها تشغيلٌ متتابع (تُقاس بسيناريوهات السباق)، أو بنودُ كاشير وقالبٌ مخصَّص لا يرسلها المتجر.
   - ما كان منها في المال كُتبت له حالة فقُتل: نصيبُ الزبون من الكوبون برقمه أو ببطاقته، ونسبةُ ضريبةٍ لكلّ صنف، وتكلفةُ إضافةٍ من بضاعتها.

4. **Not complete / debt:**
   - `/app` عند C10.
   - إخطارُ البريد في `/website/contact`: إدراجُ مهمّته في `jobs` لم يبلغه سيناريو (إعدادُ البريد في المرجع لا يفتحه)، فهو **غير مُثبت**.
   - ‏`sharp` لازمةٌ لرفع الصور ولم تُضف إلى `package.json` (ملفٌّ مشترك)؛ بغيابها يردّ المساران 501. تنتظر موافقةَ المنسّق كما في C4 §8.
   - ‏`CustomArrangement::readField` في المولَّد يرمي باسمه: يكتب أخطاءه في وسيطٍ بالمرجع. لا يبلغه المتجر (`WebCheckout` لا يمرّر `custom`)؛ من يأخذ `SaleLines` المولَّدة للكاشير ينقله بيده.
   - **`c9/run.sh` كاملًا بعد دمج `nodejs` وC3 وعلى `laravel-ref` من v6.747: كلُّ خطواته ناجحة** من جولةٍ واحدة، و`t5/lang_build` ‏31 من 31.
   - **`run-all.sh` كاملًا (12-24، بمساراتي فوق فرعي): ناجحٌ عدا سيناريو واحد.** ‏t4 ‏71، t4b ‏85، t4c ‏28، t2، t3، t3b، t3c، t3d، t5-0، t5a، t5b، t5lang، auto-fn، auto-get، manifest؛ وt12 يتخطّاه السكربت خارج فتحته. الساقط: ‏`auto-scn › pos/بيعة-نقديّة-صنفان` (بيعُ الكاشير، ليس من مساراتي): صفّا `products` المعدَّلان. أُعيد 3 مرّات فنجح 12 من 12 في كلٍّ منها، **فهو متقطّع وسببُه غيرُ مُثبت** (أظنّه ترتيبَ صفوفٍ تُقرأ بلا `ORDER BY` في الأداة).
   - **للمنسّق:** مع خطّاف C4 الحاليّ (نقلُ `/admin/branches` إلى قسمه) يسقط t4 ‏(66 من 71) وt4b وt4c ‏(27 من 28): العودةُ من تعطيل الحساب و«تذكّرني» وحدها. وبدونه تنجح كلّها. و`c4/hooks.py` لا يطابق سطر `PUT /admin/branches/:id` الجديد في `nodejs` فيمنع الإقلاع («Duplicate route»).

5. **ما كشفته الطفراتُ والنسخةُ المبنيّة من أعطابٍ في Node وأُصلح:** سقفُ الطلبات (throttle) لم يكن يعمل على المضيفات؛ وقتُ تقييم Google بإزاحةٍ (`+04:00`) يُسقط المزامنة بـ500؛ برامجُ السلّة غائبةٌ عن البناء؛ وعطبٌ غيرُ متوقَّع كان يعرض للزبون رسالةً داخليّة ويُخفي السبب عن السجلّ. **وتصحيحٌ لتقريرٍ سابق:** كان عدُّ «غير المبلوغ» يُقرأ من جزءٍ واحد فيظهر صفرًا، والجلسةُ تُقارَن بعد الخطوة الأخيرة وحدها؛ أُصلحا وأُعيد القياس.

6. **Findings in Laravel** (`docs/LARAVEL-DIFFERENCES.md › C9`): (أ) ترتيبُ التقييمات بلا كاسر تعادل؛ (ب) `POST /checkout` بحقلٍ مصفوفة يردّ 500 لا 422 (بلا كتابة)؛ (د) دفعةٌ مقبوضةٌ للاستلام لا يُكتب طلبُها إن أُلغي الاستلام بعدها؛ (ز) زبونان بالرقم نفسه بصيغتين ولا ترتيب: قد يُحسب نصيبُ الكوبون على أحدهما. والبقيّة في الملفّ. لا ثغرةَ.

7. **Needs from others / questions:**
   - **رسالة 15:50:** `store_parts.ts(26)` مُصلَح، و`tsc` نظيف قبل كلّ دفع. والتعادلُ لا يُحاكى: يُقارَن مجموعاتٍ (`c9/pages.mjs › untie`) والقيمُ المختلفة صارمة.
   - **إلى C3:** `WebCheckout::place` و**مسارُ المدفوع و`PaidIntents` قيسا الآن** ‏(أمرُ `store:fulfil-paid-intents` على نيّةٍ مدفوعة: يُكتب الطلبُ، ومرّتين فلا يتكرّر، وبكوبونٍ محجوز، ونفد أو تبدّل السعرُ أو أُطفئ المتجرُ أو أُقفلت الدفاترُ بعد الدفع). **ولم يُقَس عندي webhook نفسُه** الذي يجعل النيّةَ مدفوعة: `server/app/website/front/generated/classes/{WebCheckout,PaidIntents}.ts` داخل `withCtx` (`front/runtime/ctx.ts`).
   - **إلى C15:** أخذتُ مولِّدك المصحَّح (`5de596e9e`) وأعدتُ التوليد: لا فرقَ في الصفحات ولا الكتابات. ما بقي في رقعتي `c9/gen/emitter.patch`: مرجعٌ متداخل (`&$a[$k][0]`)، وأحداثُ النماذج من `booted`، و`Job::dispatch`، وتواقيعُ المتحكّمات، ورميٌ باسمٍ لما أُعلن أنّه لا يُترجَم.
   - `throttle.ts` منسوخٌ عن L-T11 حتى يُدمج. والحملاتُ في موجزي وفي سطر L-T11 معًا: نقلتُها ولم أجدها في فرعه.
   - `merchant()` (C4) لا تنفّذ `plan` و`may:`؛ هما في `website/base.ts › planned`.

8. **Hooks needed in shared files** (`c9/hooks.py` يطبّقها في نسخة الاختبار):
   - `server/start/routes.ts`: `import './routes_c9.js'` — ويضيف وسيطَ خادمٍ (`front/door.ts`) يلتقط مضيفات المتاجر قبل جدول المسارات، ويترك ما قُيِّد بمضيفٍ بعينه لصاحبه.
   - `server/app/manifest/register.ts`: `Closure` و`StoreLivesOnItsSubdomain` في `MIDDLEWARE_EQUIVALENT` (يضبطهما `routes_c9.ts` الآن).
   - `server/adonisrc.ts › metaFiles`: سطرا C15 (الخطوط و`generated/*.json`).
   - `server/package.json`: ‏`sharp`.
   - `run-all.sh`: خطوة `c9` ← `bash c9/run.sh` (بعد خطّافات C4).
   - الإنتاج: `ABAAD_LARAVEL_ENV` يكفي (المجلّداتُ تُشتقّ بجانبه)، أو `ABAAD_STORAGE_DIR` و`ABAAD_PUBLIC_DIR`؛ و`IMAGES_*` لبوّابة الصور و`ABAAD_PDF_*` لمحرّك C15.
   - **لمن يدمج فرعي:** فيه دمجٌ من `migration/c15-pdf` (ومعه T12) و`migration/nodejs` و`migration/c3-console`، فتغييراتُ `run-all.sh` و`setup.sh` و`routes.ts` و`exceptions/handler.ts` و`auto/*` منهما لا منّي.

9. **Ported services** (`server/app/website/`):

   | PHP | TS | متّجهات | طفرات |
   |---|---|---|---|
   | MarketingSettings (group/save)، Cache (DatabaseStore get/put/forget)، CheckPlanFeature | `base.ts` | سيناريوهات | §3 |
   | GooglePlaces، GoogleReviews، BranchGoogle، GoogleBusiness | `google_places.ts` `google_reviews.ts` `google_business.ts` | سيناريوهات | §3 |
   | Seo، SiteAudit | `seo.ts` | 1,060 | §3 |
   | Website\\Domains، ManualDnsProvider | `domains.ts` | 300 + سيناريوهات | §3 |
   | Storefront (slug/serving/serves/path/pricing) | `storefront.ts` | 300 | §3 |
   | OrderWindow، DeliverySchedule، ShopClock | `schedule.ts` | 8,100 | §3 |
   | ProductList، NewArrivals، ShelfOrder، RibbonPicks، RibbonUpsells (الإعداد)، StorePage | `store_lists.ts` | 1,600 | §3 |
   | StoreCollections، StoreTarget، StoreCustomPages، StoreVisualBar، StoreNav، StoreHeader، StoreFooter، StoreMedia (owned/size) | `store_parts.ts` | 13,200 | §3 |
   | StoreContent، ThemePublisher، StoreSeo::save، StoreTerms (نُسخ الشروط) | `store_content.ts` | سيناريوهات | §3 |
   | strip_tags، html_entity_decode، e() | `html.ts` | 6,600 | §3 |
   | Books::recordSale | `front/native/books.ts` ← C3 `console/support/books.ts` | 8 حالات متزامنة + 221 سيناريو | عند C3 |
   | StorefrontController، RibbonController، SitemapController، PublishedSiteController، StoreOldCartBridge، WebsiteContact، WhatsAppCampaigns؛ WebCheckout وما يبلغه (SaleLines، StockLedger، CouponLimits، Boutique*، Paymob، WhatsAppAutomation …) — 288 صنفًا، 1279 دالّة، 31 قالبًا | `front/generated/` (مولَّد: `bash c9/gen/generate.sh`) | سيناريوهات وصفحات | §3 |
