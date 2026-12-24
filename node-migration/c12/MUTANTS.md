# C12 — الطفرات (مولَّد: `node c12/mutants-report.mjs`)

**4516 = 4269 مقتولة + 191 باقية + 56 غير مغطّاة.** مبرَّرةٌ كتابةً: 240 · غيرُ مختبَرة: 7 · مفتوحة: 0.

| الصنف | العدد | المعنى |
|---|---|---|
| المحقّقُ يسبق الحارس | 42 | قاعدةُ التحقّق ترفض القيمةَ قبل بلوغ السطر؛ الحارسُ نسخةٌ من حارس Laravel لمن يناديه من غير هذا الباب |
| حارسٌ مكرّر | 40 | حارسٌ آخر في الطريق نفسِه يردّ الجوابَ نفسَه، فإزالةُ أحدهما لا تُرى |
| مكافئ | 85 | لا مدخلَ يفرّق بين الأصل والطفرة |
| لحظةٌ بعينها | 5 | لا يفترقان إلّا إن وقع الطلبُ في الميلّي ثانية نفسِها من الحدّ |
| لا يظهر إلّا في سباق | 24 | فرعُ التزاحم أو التصادم العشوائيّ؛ جولةُ الطفرات تسلسليّة، والسباقُ له سيناريوهاتُه المتزامنة أو عطلُه المزروع |
| قيمةٌ بديلةٌ لا تُطلب | 44 | الطرفُ الأيسرُ لا يكون فارغًا على أيّ طريقٍ يبلغ السطر (عمودٌ إلزاميّ، أو مفتاحٌ يكتبه التنظيفُ دائمًا) |
| غيرُ مختبَر: ميزةٌ مطفأة | 7 | الحذفُ النهائيّ والبريدُ والطابورُ المتزامن غيرُ مشغَّلةٍ في المرجع. **دَينٌ لا تبرير** |
| غيرُ مختبَر: ينتظر C16 | 0 | الصفحةُ 501 ما دام في القاعدة خطُّ واتساب. **دَينٌ لا تبرير** |
| **مفتوح** | **0** | لا سببَ مكتوبًا |

| الملفّ | مقتولة | باقية | غير مغطّاة | منها مفتوح |
|---|---|---|---|---|
| controllers/addons.ts | 61 | 0 | 0 | 0 |
| controllers/businesses.ts | 203 | 13 | 3 | 0 |
| controllers/documents.ts | 63 | 5 | 1 | 0 |
| controllers/exports.ts | 11 | 2 | 0 | 0 |
| controllers/files.ts | 80 | 1 | 1 | 0 |
| controllers/pages.ts | 171 | 2 | 0 | 0 |
| controllers/plans.ts | 51 | 1 | 0 | 0 |
| controllers/sectors.ts | 12 | 0 | 0 | 0 |
| controllers/settings.ts | 37 | 2 | 0 | 0 |
| controllers/signup.ts | 41 | 1 | 1 | 0 |
| controllers/users.ts | 60 | 0 | 0 | 0 |
| support/addon_orders.ts | 236 | 29 | 6 | 0 |
| support/agreements.ts | 396 | 27 | 6 | 0 |
| support/archive.ts | 16 | 1 | 1 | 0 |
| support/billing.ts | 93 | 1 | 0 | 0 |
| support/companies.ts | 47 | 8 | 0 | 0 |
| support/connections.ts | 36 | 0 | 0 | 0 |
| support/crm.ts | 18 | 2 | 0 | 0 |
| support/crypt.ts | 7 | 0 | 0 | 0 |
| support/ctx.ts | 188 | 3 | 11 | 0 |
| support/cycle.ts | 13 | 0 | 1 | 0 |
| support/design.ts | 73 | 5 | 1 | 0 |
| support/documents.ts | 161 | 14 | 1 | 0 |
| support/editor.ts | 324 | 3 | 2 | 0 |
| support/files.ts | 10 | 1 | 0 | 0 |
| support/forms.ts | 180 | 3 | 0 | 0 |
| support/html.ts | 60 | 2 | 0 | 0 |
| support/impersonation.ts | 2 | 0 | 0 | 0 |
| support/money.ts | 3 | 0 | 0 | 0 |
| support/paper.ts | 86 | 2 | 1 | 0 |
| support/pricing.ts | 173 | 12 | 3 | 0 |
| support/purge.ts | 142 | 5 | 7 | 0 |
| support/quote.ts | 248 | 2 | 4 | 0 |
| support/sample.ts | 5 | 0 | 0 | 0 |
| support/sends.ts | 139 | 1 | 0 | 0 |
| support/signup.ts | 509 | 32 | 6 | 0 |
| support/switches.ts | 10 | 0 | 0 | 0 |
| support/templates.ts | 43 | 1 | 0 | 0 |
| support/theme.ts | 15 | 0 | 0 | 0 |
| support/views.ts | 231 | 3 | 0 | 0 |
| support/whatsapp.ts | 15 | 7 | 0 | 0 |

## المفتوحة

لا شيء.

## المحقّقُ يسبق الحارس

| الملفّ:السطر | الحال | الطفرة | النصّ | السبب |
|---|---|---|---|---|
| support/addon_orders.ts:41 | باقية | if → false | `!C.CYCLES.includes(cycle)` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:43 | باقية | if → false | `quantity < 1 \|\| quantity > C.MAX_QUANTITY` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:43 | باقية | \|\| → && | `quantity < 1 \|\| quantity > C.MAX_QUANTITY` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:72 | باقية | if → false | `price < 0` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:79 | باقية | 500 → 501 | `500` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:106 | باقية | if → false | `!items.length \|\| items.length > 20` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:106 | باقية | \|\| → && | `!items.length \|\| items.length > 20` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:106 | باقية | > → >= | `items.length > 20` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:106 | باقية | 20 → 21 | `20` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:217 | باقية | if → false | `mbLen(trim(why)) < 5` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:219 | باقية | if → false | `quantity < 1 \|\| quantity > C.MAX_QUANTITY` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:219 | باقية | \|\| → && | `quantity < 1 \|\| quantity > C.MAX_QUANTITY` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:220 | باقية | if → false | `!filled(endsAt)` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:226 | باقية | 255 → 256 | `255` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:231 | باقية | if → false | `mbLen(trim(why)) < 5` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/addon_orders.ts:233 | باقية | 255 → 256 | `255` | `super_admin_addon_controller`: cycle in، quantity 1–50، unit_price ≥ 0، note ≤ 500، reason 5–255، ends_at مطلوب، items 1–20 |
| support/companies.ts:17 | باقية | if → false | `trim(row.sector_id) === ''` | المتحكّمان يحدّدان القطاعَ ويفحصان ملاءمتَه للباقة قبل الإنشاء |
| support/companies.ts:17 | باقية | if → true | `trim(row.sector_id) === ''` | المتحكّمان يحدّدان القطاعَ ويفحصان ملاءمتَه للباقة قبل الإنشاء |
| support/companies.ts:17 | باقية | === → !== | `trim(row.sector_id) === ''` | المتحكّمان يحدّدان القطاعَ ويفحصان ملاءمتَه للباقة قبل الإنشاء |
| support/companies.ts:18 | باقية | if → false | `!(await sectorFits(x, row.sector_id, row.plan_id ?? null))` | المتحكّمان يحدّدان القطاعَ ويفحصان ملاءمتَه للباقة قبل الإنشاء |
| support/companies.ts:55 | باقية | if → false | `d.subscription_mode === N.TRIAL` | المحقّقُ يرفض دورةً أو إضافاتٍ مع التجربة (سيناريو «تجربةٌ أُرسلت معها دورة») |
| support/crm.ts:10 | باقية | 300 → 301 | `300` | سببُ المرحلة لا يمرّره القسمُ أطولَ من 255 |
| support/design.ts:68 | باقية | if → false | `!D.FIELDS.includes(k)` | المحقّقُ لا يُبقي إلّا حقولَ التصميم |
| support/documents.ts:21 | باقية | 190 → 191 | `190` | `client.*` max:190 و`days` max:90 |
| support/documents.ts:32 | باقية | 90 → 91 | `90` | `client.*` max:190 و`days` max:90 |
| support/pricing.ts:73 | باقية | if → false | `monthly <= 0 \|\| yearly <= 0` | `planPrice`: min:0.001 |
| support/pricing.ts:73 | باقية | \|\| → && | `monthly <= 0 \|\| yearly <= 0` | `planPrice`: min:0.001 |
| support/pricing.ts:73 | باقية | <= → < | `monthly <= 0` | `planPrice`: min:0.001 |
| support/pricing.ts:73 | باقية | <= → < | `yearly <= 0` | `planPrice`: min:0.001 |
| support/quote.ts:50 | باقية | if → false | `planPrice < 0` | pricing.plan_price min:0 |
| support/signup.ts:43 | باقية | ?: مقلوب | `input === null \|\| input === undefined` | المتحكّمُ يشترط payload مصفوفةً |
| support/signup.ts:43 | باقية | \|\| → && | `input === null \|\| input === undefined` | المتحكّمُ يشترط payload مصفوفةً |
| support/signup.ts:43 | باقية | === → !== | `input === null` | المتحكّمُ يشترط payload مصفوفةً |
| support/signup.ts:43 | باقية | === → !== | `input === undefined` | المتحكّمُ يشترط payload مصفوفةً |
| support/signup.ts:221 | باقية | 40 → 41 | `40` | `super_admin_signup_request_controller`: method ≤ 40، reference ≤ 80، reason 3–255 |
| support/signup.ts:221 | باقية | 80 → 81 | `80` | `super_admin_signup_request_controller`: method ≤ 40، reference ≤ 80، reason 3–255 |
| support/signup.ts:233 | باقية | if → false | `mbLen(trim(reason)) < 3` | `super_admin_signup_request_controller`: method ≤ 40، reference ≤ 80، reason 3–255 |
| support/signup.ts:236 | باقية | 255 → 256 | `255` | `super_admin_signup_request_controller`: method ≤ 40، reference ≤ 80، reason 3–255 |
| support/signup.ts:249 | باقية | if → false | `trim(method) === ''` | `super_admin_signup_request_controller`: method ≤ 40، reference ≤ 80، reason 3–255 |
| support/signup.ts:250 | باقية | 40 → 41 | `40` | `super_admin_signup_request_controller`: method ≤ 40، reference ≤ 80، reason 3–255 |
| support/signup.ts:250 | باقية | 80 → 81 | `80` | `super_admin_signup_request_controller`: method ≤ 40، reference ≤ 80، reason 3–255 |
| support/signup.ts:250 | باقية | 255 → 256 | `255` | `super_admin_signup_request_controller`: method ≤ 40، reference ≤ 80، reason 3–255 |

## حارسٌ مكرّر

| الملفّ:السطر | الحال | الطفرة | النصّ | السبب |
|---|---|---|---|---|
| controllers/documents.ts:20 | باقية | if → false | `problems.length` | `Forms.problems` و`Templates.problems` متتاليان بالمفتاح والنصّ نفسيهما |
| controllers/documents.ts:26 | باقية | if → false | `problems.length` | `Forms.problems` و`Templates.problems` متتاليان بالمفتاح والنصّ نفسيهما |
| controllers/documents.ts:26 | غير مغطّاة | ?: مقلوب | `Forms.formOf(t.form)` | `Forms.problems` و`Templates.problems` متتاليان بالمفتاح والنصّ نفسيهما |
| controllers/documents.ts:92 | باقية | if → true | `changed` | `recordVersion` يتجاوز الإصدارَ المسجَّل بنفسه |
| controllers/documents.ts:99 | باقية | if → false | `x.user!.role !== 'super_admin'` | حارسُ المسار (role:super_admin) قبله؛ والأدوارُ كلُّها في roles.md |
| controllers/files.ts:146 | باقية | if → false | `!orders.length` | `addendumBlockers` يقول الجملةَ نفسَها لقائمةٍ فارغة |
| controllers/signup.ts:50 | باقية | <= → < | `num(quote.total) <= 0` | `PlatformPaper` يعدّ ما مجموعُه صفرٌ معفًى بنفسه (total <= 0) |
| support/addon_orders.ts:53 | باقية | if → false | `open` | القفلُ والفهرسُ الفريد open_key: الفحصُ قبل الكتابة وبعد التصادم يعيدان الطلبَ نفسَه |
| support/addon_orders.ts:63 | باقية | if → false | `open` | القفلُ والفهرسُ الفريد open_key: الفحصُ قبل الكتابة وبعد التصادم يعيدان الطلبَ نفسَه |
| support/addon_orders.ts:198 | باقية | if → false | `await findOpen(x, key)` | الفحصُ تحت القفل وفحصُ التصادم بعده يقولان الجملةَ نفسَها |
| support/addon_orders.ts:209 | باقية | if → false | `err?.code && (await findOpen(x, key))` | الفحصُ تحت القفل وفحصُ التصادم بعده يقولان الجملةَ نفسَها |
| support/agreements.ts:41 | باقية | ?: مقلوب | `filled(l.capability ?? null)` | قدرةُ الإضافة تدخل قائمةَ الخدمات من ميزات العرض (quote.features) في السطر السابق |
| support/agreements.ts:149 | باقية | if → false | `existing` | الفهرسُ الفريد ثمّ `live()` يعيدان الاتفاقيّةَ نفسَها |
| support/agreements.ts:190 | باقية | if → false | `doc.status === DOC.SIGNED` | `cancelIfSuperseded` لا يلغي إلّا status = sent في الاستعلام نفسِه |
| support/agreements.ts:224 | باقية | if → false | `!orders.length` | المتحكّمُ يصفّي طلباتِ الشركة المفتوحةَ قبله ويقول الجملةَ نفسَها |
| support/agreements.ts:227 | باقية | if → false | `Number(o.business_id) !== Number(business.id)` | المتحكّمُ يصفّي طلباتِ الشركة المفتوحةَ قبله ويقول الجملةَ نفسَها |
| support/agreements.ts:228 | باقية | if → false | `!['requested', 'invoiced'].includes(o.status)` | المتحكّمُ يصفّي طلباتِ الشركة المفتوحةَ قبله ويقول الجملةَ نفسَها |
| support/agreements.ts:289 | باقية | if → true | `doc.invoice_id === null` | الاستعلامُ نفسُه `where invoice_id is null` |
| support/agreements.ts:342 | باقية | if → false | `!by \|\| !(await consentNeeded(x, invoice))` | الحارسان متتاليان، و`invoiceAddendum` يرفض بعدهما فيُلتقط |
| support/agreements.ts:342 | باقية | \|\| → && | `!by \|\| !(await consentNeeded(x, invoice))` | الحارسان متتاليان، و`invoiceAddendum` يرفض بعدهما فيُلتقط |
| support/agreements.ts:345 | باقية | if → false | `(await invoiceAddendumBlockers(x, invoice)).length` | الحارسان متتاليان، و`invoiceAddendum` يرفض بعدهما فيُلتقط |
| support/documents.ts:37 | باقية | if → false | `doc.kind !== null && doc.status === DOC.SIGNED && Object.keys(changes).some((k) => !DOC.SI` | لا بابَ في القسم يعدّل موقّعًا: كلُّ منادٍ يشترط sent قبله |
| support/documents.ts:37 | باقية | !== → === | `doc.kind !== null` | لا بابَ في القسم يعدّل موقّعًا: كلُّ منادٍ يشترط sent قبله |
| support/documents.ts:59 | باقية | if → false | `doc.kind === null \|\| doc.status !== DOC.SENT` | المتحكّمُ (relink) يفحص النوعَ والحالَ قبله |
| support/documents.ts:59 | باقية | \|\| → && | `doc.kind === null \|\| doc.status !== DOC.SENT` | المتحكّمُ (relink) يفحص النوعَ والحالَ قبله |
| support/documents.ts:85 | باقية | if → false | `d.content_hash === null` | مقارنةُ البصمة بعدهما ترفض الحالَ نفسَها (المسارُ داخلٌ في البصمة) |
| support/documents.ts:86 | باقية | if → false | `d.kind !== null && !str(d.signature_path).startsWith('documents/' + d.id + '/')` | مقارنةُ البصمة بعدهما ترفض الحالَ نفسَها (المسارُ داخلٌ في البصمة) |
| support/documents.ts:86 | باقية | !== → === | `d.kind !== null` | مقارنةُ البصمة بعدهما ترفض الحالَ نفسَها (المسارُ داخلٌ في البصمة) |
| support/pricing.ts:102 | غير مغطّاة | ?: مقلوب | `filled(planId)` | المتحكّمان يرفضان غيابَ القطاع قبله حين يتعدّد |
| support/pricing.ts:103 | غير مغطّاة | ?: مقلوب | `truthy(from)` | المتحكّمان يرفضان غيابَ القطاع قبله حين يتعدّد |
| support/purge.ts:103 | باقية | if → false | `iv.length !== IV \|\| len.length !== 4` | توقيعُ الأرشيف يُفحص قبل الفكّ، والمقطوعُ يُردّ به |
| support/purge.ts:103 | باقية | \|\| → && | `iv.length !== IV \|\| len.length !== 4` | توقيعُ الأرشيف يُفحص قبل الفكّ، والمقطوعُ يُردّ به |
| support/signup.ts:93 | باقية | ?: مقلوب | `clientKey !== null` | الفهرسُ الفريد client_key ثمّ `byKey` يعيدان الطلبَ نفسَه |
| support/signup.ts:93 | باقية | !== → === | `clientKey !== null` | الفهرسُ الفريد client_key ثمّ `byKey` يعيدان الطلبَ نفسَه |
| support/signup.ts:94 | باقية | if → false | `dup` | الفهرسُ الفريد client_key ثمّ `byKey` يعيدان الطلبَ نفسَه |
| support/signup.ts:101 | باقية | ?? → يمينها | `(await byKey()) ?? unkept()` | الفهرسُ الفريد client_key ثمّ `byKey` يعيدان الطلبَ نفسَه |
| support/signup.ts:264 | باقية | if → false | `out.invoice` | `Billing.markPaid` أرشف الفاتورةَ نفسَها بعد الإيداع، والثانيةُ تجد النسخةَ وتعود — كما في Laravel |
| support/signup.ts:304 | باقية | if → true | `mode === N.GRANT` | ما بقي التجربةُ، و`Companies.start` يعود فورًا لها |
| support/templates.ts:26 | باقية | if → false | `await x.exists('select 1 from platform_document_template_versions where template_id = $1 a` | الفهرسُ الفريد (قالب، إصدار)، ولا يُنادى إلّا بإصدارٍ جديد |
| support/whatsapp.ts:54 | باقية | if → true | `e instanceof ValidationException` | غيرُ خطأ التحقّق لا `bag` له فيسقط الطلبُ 500 على الوجهين |

## مكافئ

| الملفّ:السطر | الحال | الطفرة | النصّ | السبب |
|---|---|---|---|---|
| controllers/businesses.ts:31 | باقية | if → false | `k in d && str(d[k]) === ''` | ConvertEmptyStringsToNull يجعل الفارغَ null قبله |
| controllers/businesses.ts:32 | باقية | if → false | `k in d` | العمودُ من نوع date: يقصّ الوقتَ إن بقي |
| controllers/businesses.ts:32 | باقية | 10 → 11 | `10` | العمودُ من نوع date: يقصّ الوقتَ إن بقي |
| controllers/businesses.ts:96 | باقية | if → true | `name !== ''` | باقةٌ بلا اسمٍ لا توجد (name إلزاميّ) فالبحثُ عنها لا يجد شيئًا |
| controllers/businesses.ts:235 | باقية | 0 → 1 | `0` | لا يفرّق إلّا بين «بلا باقة» والباقة 1 حين تتغيّر، وما وراءه فحصُ سقوفِ باقةٍ مقصودةٍ لا يتجاوزها متجرٌ بلا باقة |
| controllers/businesses.ts:235 | باقية | 0 → 1 | `0` | لا يفرّق إلّا بين «بلا باقة» والباقة 1 حين تتغيّر، وما وراءه فحصُ سقوفِ باقةٍ مقصودةٍ لا يتجاوزها متجرٌ بلا باقة |
| controllers/businesses.ts:276 | باقية | 60 → 61 | `60` | 600 ثانية: عشرُ دقائق على القسمتين |
| controllers/documents.ts:40 | باقية | if → true | `(e as any)?.severity` | لا خطأَ غيرَ خطأ القاعدة ينفلت من الإصدار في هذا الطريق |
| controllers/exports.ts:18 | باقية | + → - | `Date.now() + 60000` | Max-Age=60 في الكعكة نفسِها يغلب Expires (RFC 6265 §5.3)، وفرقُ الميلّي ثانية يُقصّ |
| controllers/exports.ts:18 | باقية | 60000 → 60001 | `60000` | Max-Age=60 في الكعكة نفسِها يغلب Expires (RFC 6265 §5.3)، وفرقُ الميلّي ثانية يُقصّ |
| controllers/pages.ts:164 | باقية | if → true | `q !== ''` | `ilike '%%'` يطابق كلَّ صفّ: رقمُ الطلب والاسمُ غيرُ فارغين |
| controllers/plans.ts:126 | باقية | 0 → 1 | `0` | صفرٌ أو واحد: لا يفترقان إلّا لمتجرٍ بلا باقةٍ يُنقل إلى الباقة 1 وهو فوق سقوفها، ومتجرٌ بلا باقةٍ لا اشتراكَ جاريًا له يُعدَّل |
| controllers/settings.ts:43 | باقية | if → true | `current && !current.startsWith('data:')` | حذفُ مسارٍ فارغٍ أو `data:` من القرص لا يمسّ ملفًّا (`Files.remove` لا يخرج من الجذر ولا يشكو من غائب) |
| controllers/settings.ts:43 | باقية | && → \|\| | `current && !current.startsWith('data:')` | حذفُ مسارٍ فارغٍ أو `data:` من القرص لا يمسّ ملفًّا (`Files.remove` لا يخرج من الجذر ولا يشكو من غائب) |
| support/addon_orders.ts:55 | باقية | ?: مقلوب | `unit === null` | قيمةٌ وسيطة: `approve` يعيد حسابَ المبلغ في المعاملة نفسها ولا يخرج غيرُه |
| support/addon_orders.ts:55 | باقية | === → !== | `unit === null` | قيمةٌ وسيطة: `approve` يعيد حسابَ المبلغ في المعاملة نفسها ولا يخرج غيرُه |
| support/addon_orders.ts:55 | باقية | * → / | `unit * quantity` | قيمةٌ وسيطة: `approve` يعيد حسابَ المبلغ في المعاملة نفسها ولا يخرج غيرُه |
| support/addon_orders.ts:149 | باقية | if → false | `Number(invoice.business_id) !== Number(business.id)` | المنادي الوحيد (إنشاءُ الشركة) يمرّر فاتورةً أصدرها للتوّ لهذه الشركة |
| support/addon_orders.ts:151 | باقية | if → false | `frozen === null && (await modeFor(x, business, addon)) === C.INCLUDED` | المنادي الوحيد يمرّر `line.pricing ?? addon.pricing` فلا يكون null |
| support/addon_orders.ts:151 | غير مغطّاة | === → !== | `(await modeFor(x, business, addon)) === C.INCLUDED` | المنادي الوحيد يمرّر `line.pricing ?? addon.pricing` فلا يكون null |
| support/addon_orders.ts:167 | باقية | if → true | `order.invoice_id` | قفلُ رقمٍ فارغٍ يعيد null، ومفتاحٌ أجنبيٌّ يمنع فاتورةً ضائعة |
| support/addon_orders.ts:173 | باقية | if → true | `invoice` | قفلُ رقمٍ فارغٍ يعيد null، ومفتاحٌ أجنبيٌّ يمنع فاتورةً ضائعة |
| support/agreements.ts:17 | غير مغطّاة | \|\| → && | `U.SPECIAL_TERMS.includes(code) \|\| (await template(x, code)) !== null` | كلُّ رمزٍ في SPECIAL_TERMS له قالبٌ مبذور، فالطرفُ الثاني لا يُسأل إلّا لغيرها ونتيجتُه تُصفّى في withTerms |
| support/agreements.ts:17 | غير مغطّاة | !== → === | `(await template(x, code)) !== null` | كلُّ رمزٍ في SPECIAL_TERMS له قالبٌ مبذور، فالطرفُ الثاني لا يُسأل إلّا لغيرها ونتيجتُه تُصفّى في withTerms |
| support/agreements.ts:60 | باقية | if → true | `t` | الرموزُ خرجت من withTerms/blockers فلكلٍّ قالبُه |
| support/agreements.ts:125 | باقية | && → \|\| | `l && typeof l === 'object'` | سقوفُ العرض يكتبها النظامُ كائناتٍ دائمًا |
| support/agreements.ts:180 | باقية | - → + | `a.id - b.id` | المعرّفاتُ تصل مرتَّبةً من `order by id`، والمقارَنُ يمرّ بالترتيب نفسِه على الطرفين |
| support/agreements.ts:182 | باقية | if → false | `i === null` | فاتورةٌ غائبةٌ تُردّ في السطر السابق من addendumStale |
| support/agreements.ts:187 | باقية | - → + | `a - b` | المعرّفاتُ تصل مرتَّبةً من `order by id`، والمقارَنُ يمرّ بالترتيب نفسِه على الطرفين |
| support/agreements.ts:239 | باقية | if → false | `!(await x.lock('businesses', business.id))` | المتحكّمُ وجد الشركةَ قبله (findOrFail) |
| support/agreements.ts:268 | باقية | if → true | `t` | الرموزُ خرجت من withTerms/blockers فلكلٍّ قالبُه |
| support/agreements.ts:280 | باقية | if → true | `invoices.length === 1` | لا فاتورة: `find(undefined)` يعيد null؛ وفاتورتان: `sameIds` يرفض |
| support/agreements.ts:306 | باقية | > → >= | `Math.abs(num(previous.amount) - num(sub.amount)) > 0.0005` | المبالغُ بثلاث منازل: لا فرقَ يساوي نصفَ بيسة |
| support/agreements.ts:355 | باقية | if → true | `Number(invoice.agreement_document_id ?? 0) !== Number(doc.id)` | ربطُ المربوط يكتب القيمَ نفسَها |
| support/agreements.ts:355 | باقية | ?? → يمينها | `invoice.agreement_document_id ?? 0` | ربطُ المربوط يكتب القيمَ نفسَها |
| support/agreements.ts:355 | باقية | 0 → 1 | `0` | ربطُ المربوط يكتب القيمَ نفسَها |
| support/agreements.ts:365 | باقية | if → false | `sub === null \|\| sub.from_plan_id === null` | باقةٌ سابقةٌ فارغة: فرقُ القدرات حينئذٍ لا يُصفّى منه إلّا ما له قالب، ولا فرقَ في تغيّر السعر وحدَه |
| support/agreements.ts:365 | باقية | \|\| → && | `sub === null \|\| sub.from_plan_id === null` | باقةٌ سابقةٌ فارغة: فرقُ القدرات حينئذٍ لا يُصفّى منه إلّا ما له قالب، ولا فرقَ في تغيّر السعر وحدَه |
| support/agreements.ts:383 | باقية | if → true | `t` | الرموزُ خرجت من withTerms/blockers فلكلٍّ قالبُه |
| support/archive.ts:59 | باقية | 32 → 33 | `32` | رمزُ المعاينة لا يُطبع في الورقة |
| support/billing.ts:78 | باقية | if → true | `paid.status === B.PAID` | المعاملةُ قبله إمّا جعلتها مدفوعةً وإمّا رمت |
| support/companies.ts:26 | باقية | \|\| → && | `covered.includes(role) \|\| (await x.exists('select 1 from job_titles where business_id = $1` | متجرٌ جديدٌ لا وظائفَ له: الطرفان خطأٌ معًا |
| support/ctx.ts:203 | باقية | > → >= | `BigInt(v) > 9223372036854775807n` | رقمٌ يساوي الحدَّ بعينه: 500 أو 404 ولا صفَّ به |
| support/design.ts:30 | باقية | if → true | `has('public', path) && size('public', path) <= PB.INLINE_MAX` | الخطأُ يُلتقط فتعود الورقةُ بلا شعارٍ كما في الأصل؛ والمساواةُ ملفٌّ بطول 1048576 بايتًا بعينه |
| support/design.ts:30 | باقية | && → \|\| | `has('public', path) && size('public', path) <= PB.INLINE_MAX` | الخطأُ يُلتقط فتعود الورقةُ بلا شعارٍ كما في الأصل؛ والمساواةُ ملفٌّ بطول 1048576 بايتًا بعينه |
| support/design.ts:30 | باقية | <= → < | `size('public', path) <= PB.INLINE_MAX` | الخطأُ يُلتقط فتعود الورقةُ بلا شعارٍ كما في الأصل؛ والمساواةُ ملفٌّ بطول 1048576 بايتًا بعينه |
| support/design.ts:53 | باقية | if → false | `f in put` | العمودُ نصّيّ: '0' وfalse يُكتبان ويُقرآن سواء |
| support/documents.ts:44 | باقية | 24 → 25 | `24` | رقمٌ مؤقّتٌ يُستبدل في المعاملة نفسِها |
| support/documents.ts:70 | باقية | 0 → 1 | `0` | موقَّعٌ ضاع توقيعُه لا تطابق بصمتُه ما كُتب عند التوقيع بأيّ حشو |
| support/documents.ts:70 | غير مغطّاة | 0 → 1 | `0` | موقَّعٌ ضاع توقيعُه لا تطابق بصمتُه ما كُتب عند التوقيع بأيّ حشو |
| support/documents.ts:99 | باقية | && → \|\| | `typeof v === 'string' && /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?\|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v` | النمطُ لا يطابق نصَّ null ولا مصفوفةٍ ولا كائن مما يقبله المحقّق |
| support/documents.ts:142 | باقية | 24 → 25 | `24` | رقمٌ مؤقّتٌ يُستبدل في المعاملة نفسِها |
| support/editor.ts:71 | باقية | if → false | `existing` | لا يُنادى إلّا لمتجرٍ أُنشئ للتوّ أو تحقّق المنادي من غياب اتفاقه |
| support/editor.ts:72 | باقية | ?: مقلوب | `K.PricingPolicy.POLICIES.includes(business.pricing_policy)` | السياسةُ التي يعيدها forNewMerchant هي المكتوبةُ على المتجر والإطلاقُ مطفأ |
| support/editor.ts:107 | باقية | > → >= | `h.ends_at > m` | تاريخان متساويان: أيُّهما أُخذ هو نفسُه |
| support/files.ts:20 | باقية | if → true | `f` | المسارُ من القاعدة ولا يخرج من الجذر |
| support/forms.ts:41 | باقية | if → false | `!isArr(v)` | القيمةُ الغائبةُ تُقرأ فارغةً في الفرعين |
| support/forms.ts:54 | باقية | if → false | `!Object.hasOwn(input, part.k)` | القيمةُ الغائبةُ تُقرأ فارغةً في الفرعين |
| support/forms.ts:123 | باقية | ?: مقلوب | `isArr(v)` | `normalize` يبني المفاتيحَ بترتيبٍ واحد فالفرزُ بعده لا يغيّر |
| support/html.ts:37 | باقية | 1 → 2 | `1` | جداولُ الاتفاقية عمودان فأكثر |
| support/html.ts:43 | باقية | if → true | `sec.type === 'text'` | آخرُ الأنواع: لا نوعَ غيرُه يبلغه |
| support/paper.ts:44 | باقية | if → false | `e instanceof DomainException` | السببُ الوحيدُ المسمّى داخلَه (البنودُ لا تساوي المبلغ) لا يقع: المبلغُ يُحسب من البنود نفسِها |
| support/pricing.ts:92 | باقية | ?? → يمينها | `(await x.one('select * from sectors where code = $1 limit 1', [K.Sector.CODE_RETAIL])) ?? ` | قطاعُ البيع مبذورٌ في الترحيل دائمًا |
| support/purge.ts:80 | غير مغطّاة | 0 → 1 | `0` | مفتاحٌ ليس base64: قصيرٌ على الوجهين فيُردّ |
| support/purge.ts:92 | باقية | 0 → 1 | `0` | لا تُقرأ قطعةٌ طولُها صفر |
| support/purge.ts:92 | غير مغطّاة | 0 → 1 | `0` | لا تُقرأ قطعةٌ طولُها صفر |
| support/purge.ts:96 | باقية | < → <= | `at < end` | قطعةٌ فارغةٌ لا تغيّر البصمة |
| support/purge.ts:130 | باقية | !== → === | `sha !== ''` | النسختان متطابقتان: يُنزَّل المحتوى نفسُه من أيّهما |
| support/quote.ts:15 | باقية | && → \|\| | `typeof v === 'string' && NUMERIC.test(v)` | المحقّقُ (numeric) لا يُبقي غيرَ رقمٍ أو نصٍّ رقميّ |
| support/quote.ts:51 | غير مغطّاة | if → false | `e instanceof DomainException` | قراءةٌ وحدَها: لا ترمي إلّا سببًا مسمّى |
| support/quote.ts:51 | غير مغطّاة | if → true | `e instanceof DomainException` | قراءةٌ وحدَها: لا ترمي إلّا سببًا مسمّى |
| support/signup.ts:85 | باقية | if → false | `!(e instanceof DomainException)` | التسعيرُ قراءةٌ وحدَها: لا يرمي إلّا سببًا مسمّى |
| support/signup.ts:134 | باقية | if → true | `e instanceof DomainException` | التسعيرُ قراءةٌ وحدَها: لا يرمي إلّا سببًا مسمّى |
| support/signup.ts:284 | باقية | ?? → يمينها | `biz.sector_id ?? (await onlySector(x))?.id` | الشرطان يعيدان القيمةَ نفسَها: باقةُ الشروط هي باقةُ الطلب، والقطاعُ يُفحص بها بعده |
| support/signup.ts:284 | باقية | ?: مقلوب | `paid` | الشرطان يعيدان القيمةَ نفسَها: باقةُ الشروط هي باقةُ الطلب، والقطاعُ يُفحص بها بعده |
| support/signup.ts:295 | باقية | ?: مقلوب | `paid` | دورةُ العرض هي دورةُ الطلب، وبنودُه الأوّلُ للباقة |
| support/signup.ts:309 | باقية | && → \|\| | `doc && invoice` | الوثيقةُ تُحمَّل والفاتورةُ تُصدر معًا (paid) أو لا شيء |
| support/signup.ts:312 | باقية | && → \|\| | `doc && invoice` | الوثيقةُ تُحمَّل والفاتورةُ تُصدر معًا (paid) أو لا شيء |
| support/signup.ts:319 | باقية | if → true | `Number(lead.converted_business_id ?? 0) !== Number(business.id)` | شركةٌ أُنشئت للتوّ لا يكون العميلُ محوَّلًا إليها |
| support/signup.ts:319 | باقية | ?? → يمينها | `lead.converted_business_id ?? 0` | شركةٌ أُنشئت للتوّ لا يكون العميلُ محوَّلًا إليها |
| support/views.ts:173 | باقية | 1 → 2 | `1` | الإشارةُ وحدَها تُقرأ في الفرز |
| support/views.ts:173 | باقية | 1 → 2 | `1` | الإشارةُ وحدَها تُقرأ في الفرز |
| support/views.ts:175 | باقية | if → true | `L.SORTS.includes(sort)` | عمودٌ مجهولٌ يساوي بين الصفوف كلِّها والفرزُ مستقرّ |
| support/whatsapp.ts:43 | باقية | if → true | `shop && !QUIET.has(table)` | متجرٌ صفرٌ ختمُه مفتاحُ المنصّة نفسُه، وما يُبنى باسم المتجر يمسّ جداولَ مسموعةً دائمًا |
| support/whatsapp.ts:43 | باقية | && → \|\| | `shop && !QUIET.has(table)` | متجرٌ صفرٌ ختمُه مفتاحُ المنصّة نفسُه، وما يُبنى باسم المتجر يمسّ جداولَ مسموعةً دائمًا |

## لحظةٌ بعينها

| الملفّ:السطر | الحال | الطفرة | النصّ | السبب |
|---|---|---|---|---|
| support/addon_orders.ts:244 | باقية | > → >= | `parse(row.ends_at) > now()` | منتصفُ الليل بعينه |
| support/companies.ts:70 | باقية | < → <= | `parse(business.created_at) < parse(K.VAT_DEFAULT_OFF_FROM)` | الحدُّ بعينه |
| support/companies.ts:73 | باقية | < → <= | `parse(b.ends_at).endOf('day') < now()` | الحدُّ بعينه |
| support/sends.ts:84 | باقية | > → >= | `parse(l.whatsapp_window_at) > now().minus({ hours: 24 })` | انتهاءُ النافذة أو الرمز |
| support/signup.ts:407 | باقية | > → >= | `parse(lead.whatsapp_window_at) > now().minus({ hours: 24 })` | انتهاءُ النافذة |

## لا يظهر إلّا في سباق

| الملفّ:السطر | الحال | الطفرة | النصّ | السبب |
|---|---|---|---|---|
| controllers/businesses.ts:272 | باقية | 100000 → 100001 | `100000` | رمزٌ عشوائيٌّ من ستّة أرقام: يُقارَن شكلُه وبصمتُه لا قيمتُه |
| controllers/businesses.ts:272 | باقية | 1000000 → 1000001 | `1000000` | رمزٌ عشوائيٌّ من ستّة أرقام: يُقارَن شكلُه وبصمتُه لا قيمتُه |
| controllers/businesses.ts:282 | باقية | if → false | `n !== 1` | صندوقٌ يطبع الورقةَ بين القراءة والإلغاء |
| support/addon_orders.ts:62 | باقية | ?: مقلوب | `e?.code` | تصادمُ open_key |
| support/agreements.ts:175 | باقية | if → true | `n > 0` | `stale` غيرُ فارغةٍ قبله: صفرٌ فقط إن وُقّعت بينهما |
| support/agreements.ts:175 | باقية | > → >= | `n > 0` | `stale` غيرُ فارغةٍ قبله: صفرٌ فقط إن وُقّعت بينهما |
| support/crm.ts:15 | باقية | if → true | `!other` | تصادمٌ ثمّ عثورٌ على السابق |
| support/ctx.ts:119 | باقية | if → false | `this.level > 0` | مقاعدُ الوصلات و«بعد الإيداع»: تُقاس بالسيناريوهات المتزامنة (ثماني صفحاتٍ معًا، خمسةُ سداداتٍ معًا) وقد كشفت العطلَ أصلًا |
| support/ctx.ts:119 | باقية | 0 → 1 | `0` | مقاعدُ الوصلات و«بعد الإيداع»: تُقاس بالسيناريوهات المتزامنة (ثماني صفحاتٍ معًا، خمسةُ سداداتٍ معًا) وقد كشفت العطلَ أصلًا |
| support/ctx.ts:197 | غير مغطّاة | 1 → 2 | `1` | مقاعدُ الوصلات و«بعد الإيداع»: تُقاس بالسيناريوهات المتزامنة (ثماني صفحاتٍ معًا، خمسةُ سداداتٍ معًا) وقد كشفت العطلَ أصلًا |
| support/ctx.ts:197 | غير مغطّاة | - → + | `Number(db.options.max ?? 10) - 1` | مقاعدُ الوصلات و«بعد الإيداع»: تُقاس بالسيناريوهات المتزامنة (ثماني صفحاتٍ معًا، خمسةُ سداداتٍ معًا) وقد كشفت العطلَ أصلًا |
| support/ctx.ts:197 | غير مغطّاة | ?? → يمينها | `db.options.max ?? 10` | مقاعدُ الوصلات و«بعد الإيداع»: تُقاس بالسيناريوهات المتزامنة (ثماني صفحاتٍ معًا، خمسةُ سداداتٍ معًا) وقد كشفت العطلَ أصلًا |
| support/ctx.ts:197 | غير مغطّاة | 10 → 11 | `10` | مقاعدُ الوصلات و«بعد الإيداع»: تُقاس بالسيناريوهات المتزامنة (ثماني صفحاتٍ معًا، خمسةُ سداداتٍ معًا) وقد كشفت العطلَ أصلًا |
| support/ctx.ts:197 | غير مغطّاة | 1 → 2 | `1` | مقاعدُ الوصلات و«بعد الإيداع»: تُقاس بالسيناريوهات المتزامنة (ثماني صفحاتٍ معًا، خمسةُ سداداتٍ معًا) وقد كشفت العطلَ أصلًا |
| support/ctx.ts:198 | غير مغطّاة | 0 → 1 | `0` | مقاعدُ الوصلات و«بعد الإيداع»: تُقاس بالسيناريوهات المتزامنة (ثماني صفحاتٍ معًا، خمسةُ سداداتٍ معًا) وقد كشفت العطلَ أصلًا |
| support/documents.ts:25 | باقية | if → true | `!(await x.exists('select 1 from platform_documents where token = $1', [t]))` | رمزٌ عشوائيٌّ من 32 يتكرّر |
| support/pricing.ts:19 | باقية | 32 → 33 | `32` | رمزٌ عشوائيّ: يُقارَن شكلُه لا قيمتُه، وتكرارُه لا يقع |
| support/pricing.ts:19 | باقية | / → * | `t / 32` | رمزٌ عشوائيّ: يُقارَن شكلُه لا قيمتُه، وتكرارُه لا يقع |
| support/pricing.ts:19 | باقية | 32 → 33 | `32` | رمزٌ عشوائيّ: يُقارَن شكلُه لا قيمتُه، وتكرارُه لا يقع |
| support/pricing.ts:23 | باقية | 0 → 1 | `0` | رمزٌ عشوائيّ: يُقارَن شكلُه لا قيمتُه، وتكرارُه لا يقع |
| support/pricing.ts:23 | باقية | < → <= | `i < 5` | رمزٌ عشوائيّ: يُقارَن شكلُه لا قيمتُه، وتكرارُه لا يقع |
| support/pricing.ts:23 | باقية | 5 → 6 | `5` | رمزٌ عشوائيّ: يُقارَن شكلُه لا قيمتُه، وتكرارُه لا يقع |
| support/pricing.ts:25 | باقية | if → true | `!(await x.exists('select 1 from subscription_addons where code = $1', [code]))` | رمزٌ عشوائيّ: يُقارَن شكلُه لا قيمتُه، وتكرارُه لا يقع |
| support/signup.ts:120 | باقية | 32 → 33 | `32` | عشوائيّ: يُقارَن شكلُه |

## قيمةٌ بديلةٌ لا تُطلب

| الملفّ:السطر | الحال | الطفرة | النصّ | السبب |
|---|---|---|---|---|
| controllers/businesses.ts:275 | باقية | 5 → 6 | `5` | المتغيّرُ مكتوبٌ في `.env` و`.env.example` |
| controllers/files.ts:159 | غير مغطّاة | ?? → يمينها | `Files.mimeOf(bytes) ?? 'application/octet-stream'` | الرفعُ لا يقبل إلّا الأنواعَ التي يعرفها mimeOf |
| controllers/signup.ts:38 | غير مغطّاة | ?: مقلوب | `truthy(doc.pdf_error)` | `SignupDocuments::archive` يكتب السببَ دائمًا مع failed |
| support/addon_orders.ts:25 | غير مغطّاة | && → \|\| | `addon.pricing === C.QUOTE && separateIntegration(shop, addon)` | تناديها شاشةُ التاجر عند C10 وحدها (`shell/addons.ts`) وتُقاس هناك |
| support/addon_orders.ts:34 | غير مغطّاة | 1 → 2 | `1` | كلُّ منادٍ يمرّر العدد |
| support/addon_orders.ts:110 | غير مغطّاة | 1 → 2 | `1` | المتحكّمُ يضع 1 قبله |
| support/addon_orders.ts:238 | غير مغطّاة | 0 → 1 | `0` | طلبٌ بمبلغٍ له فاتورة، وطلبٌ يُفعَّل له سعر |
| support/addon_orders.ts:249 | غير مغطّاة | 0 → 1 | `0` | طلبٌ بمبلغٍ له فاتورة، وطلبٌ يُفعَّل له سعر |
| support/agreements.ts:30 | غير مغطّاة | 0 → 1 | `0` | version إلزاميّ |
| support/agreements.ts:184 | غير مغطّاة | 0 → 1 | `0` | فاتورةُ الترقية لها باقة |
| support/agreements.ts:359 | غير مغطّاة | 0 → 1 | `0` | سطورُ الورقة تُكتب بوحدتها ومجموعها |
| support/agreements.ts:373 | غير مغطّاة | 0 → 1 | `0` | سطورُ الورقة تُكتب بوحدتها ومجموعها |
| support/archive.ts:28 | غير مغطّاة | ?? → يمينها | `e?.message ?? String(e)` | كلُّ ما يُرمى Error |
| support/ctx.ts:50 | غير مغطّاة | حذف ! | `!v.length` | فرعُ النوع (مصفوفةٌ أو true) في أداةٍ عامّة لا يمرّ به القسم |
| support/ctx.ts:52 | غير مغطّاة | حذف ! | `!v.length` | فرعُ النوع (مصفوفةٌ أو true) في أداةٍ عامّة لا يمرّ به القسم |
| support/ctx.ts:55 | غير مغطّاة | 1 → 2 | `1` | فرعُ النوع (مصفوفةٌ أو true) في أداةٍ عامّة لا يمرّ به القسم |
| support/ctx.ts:183 | غير مغطّاة | حذف ! | `!Array.isArray(v)` | لا مصفوفةَ تُكتب عمودًا بغير cast |
| support/ctx.ts:209 | غير مغطّاة | 5 → 6 | `5` | المنادي الوحيد يمرّر 3 |
| support/cycle.ts:7 | غير مغطّاة | 0 → 1 | `0` | رقمٌ يطابق النمط وليس بعده عدد |
| support/design.ts:80 | غير مغطّاة | 1 → 2 | `1` | الخطُّ يُطبَّع قبله إلى واحدٍ من الثلاثة |
| support/editor.ts:50 | غير مغطّاة | 2 → 3 | `2` | سقفٌ مخصَّصٌ له قيمة، وversion إلزاميّ |
| support/editor.ts:59 | غير مغطّاة | 1 → 2 | `1` | سقفٌ مخصَّصٌ له قيمة، وversion إلزاميّ |
| support/paper.ts:28 | غير مغطّاة | 0 → 1 | `0` | سطرٌ غيرُ متكرّر، ولقطةٌ بلا إصدار: لا يكتبهما القسم |
| support/paper.ts:55 | باقية | 0 → 1 | `0` | سطرٌ غيرُ متكرّر، ولقطةٌ بلا إصدار: لا يكتبهما القسم |
| support/pricing.ts:122 | غير مغطّاة | 0 → 1 | `0` | المتجرُ موجود |
| support/purge.ts:76 | غير مغطّاة | 32 → 33 | `32` | ثابتٌ يُقرأ عند تحميل الوحدة فلا تبلغه الزراعة؛ وصحّتُه أنّ أرشيفًا كتبه Laravel يُفكّ هنا بايتًا بايتًا (`config/server.mjs`) |
| support/purge.ts:76 | غير مغطّاة | 16 → 17 | `16` | ثابتٌ يُقرأ عند تحميل الوحدة فلا تبلغه الزراعة؛ وصحّتُه أنّ أرشيفًا كتبه Laravel يُفكّ هنا بايتًا بايتًا (`config/server.mjs`) |
| support/purge.ts:76 | غير مغطّاة | 32 → 33 | `32` | ثابتٌ يُقرأ عند تحميل الوحدة فلا تبلغه الزراعة؛ وصحّتُه أنّ أرشيفًا كتبه Laravel يُفكّ هنا بايتًا بايتًا (`config/server.mjs`) |
| support/purge.ts:76 | غير مغطّاة | 1048576 → 1048577 | `1048576` | ثابتٌ يُقرأ عند تحميل الوحدة فلا تبلغه الزراعة؛ وصحّتُه أنّ أرشيفًا كتبه Laravel يُفكّ هنا بايتًا بايتًا (`config/server.mjs`) |
| support/quote.ts:27 | غير مغطّاة | 1 → 2 | `1` | custom_lines.*.quantity وaddons.*.addon_id مطلوبان |
| support/quote.ts:58 | غير مغطّاة | 0 → 1 | `0` | custom_lines.*.quantity وaddons.*.addon_id مطلوبان |
| support/signup.ts:60 | غير مغطّاة | 0 → 1 | `0` | التنظيفُ (`clean`) يكتب المفتاحَ دائمًا، أو العمودُ إلزاميّ |
| support/signup.ts:62 | غير مغطّاة | 0 → 1 | `0` | التنظيفُ (`clean`) يكتب المفتاحَ دائمًا، أو العمودُ إلزاميّ |
| support/signup.ts:63 | غير مغطّاة | 1 → 2 | `1` | التنظيفُ (`clean`) يكتب المفتاحَ دائمًا، أو العمودُ إلزاميّ |
| support/signup.ts:64 | غير مغطّاة | 0 → 1 | `0` | التنظيفُ (`clean`) يكتب المفتاحَ دائمًا، أو العمودُ إلزاميّ |
| support/signup.ts:208 | باقية | 0 → 1 | `0` | التنظيفُ (`clean`) يكتب المفتاحَ دائمًا، أو العمودُ إلزاميّ |
| support/signup.ts:260 | باقية | ?? → يمينها | `set.attributes?.[l] ?? {}` | للقاعدة أسماؤها دائمًا |
| support/signup.ts:319 | باقية | 0 → 1 | `0` | التنظيفُ (`clean`) يكتب المفتاحَ دائمًا، أو العمودُ إلزاميّ |
| support/signup.ts:351 | غير مغطّاة | 1 → 2 | `1` | التنظيفُ (`clean`) يكتب المفتاحَ دائمًا، أو العمودُ إلزاميّ |
| support/signup.ts:375 | غير مغطّاة | 0 → 1 | `0` | التنظيفُ (`clean`) يكتب المفتاحَ دائمًا، أو العمودُ إلزاميّ |
| support/whatsapp.ts:44 | باقية | if → true | `!shop && LOUD.has(table)` | كلُّ فعلٍ يكتب من هذا الباب (متجرٌ تجريبيّ) يمسّ `orders` فيُسمع على كلّ حال |
| support/whatsapp.ts:44 | باقية | && → \|\| | `!shop && LOUD.has(table)` | كلُّ فعلٍ يكتب من هذا الباب (متجرٌ تجريبيّ) يمسّ `orders` فيُسمع على كلّ حال |
| support/whatsapp.ts:51 | باقية | if → false | `!(r instanceof Redirect) \|\| !r.isBack` | ردٌّ لا صفحةَ ولا عودة: لا يكتبه أحدُ المتحكّمات الثلاثة، والحارسُ يرفع صوتَه إن وقع |
| support/whatsapp.ts:51 | باقية | \|\| → && | `!(r instanceof Redirect) \|\| !r.isBack` | ردٌّ لا صفحةَ ولا عودة: لا يكتبه أحدُ المتحكّمات الثلاثة، والحارسُ يرفع صوتَه إن وقع |

## غيرُ مختبَر: ميزةٌ مطفأة

| الملفّ:السطر | الحال | الطفرة | النصّ | السبب |
|---|---|---|---|---|
| controllers/businesses.ts:152 | باقية | if → true | `!purgeEnabled()` | مسارُ الحذف النهائيّ أو البريد |
| controllers/businesses.ts:157 | غير مغطّاة | if → false | `e instanceof RuntimeException` | مسارُ الحذف النهائيّ أو البريد |
| controllers/businesses.ts:157 | غير مغطّاة | if → true | `e instanceof RuntimeException` | مسارُ الحذف النهائيّ أو البريد |
| controllers/businesses.ts:162 | باقية | if → true | `e?.code` | مسارُ الحذف النهائيّ أو البريد |
| controllers/businesses.ts:170 | غير مغطّاة | 0 → 1 | `0` | مسارُ الحذف النهائيّ أو البريد |
| controllers/pages.ts:106 | باقية | if → true | `!purgeEnabled()` | صفحةُ سجلّ الحذف |
| support/purge.ts:56 | غير مغطّاة | 0 → 1 | `0` | عددُ عمّال الطابور يُسأل عنه الجهاز، ولا عاملَ دائمًا في بيئة الاختبار |

