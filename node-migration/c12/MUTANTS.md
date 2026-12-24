# C12 — الطفرات (مولَّد: `node c12/mutants-report.mjs`)

**4306 = 3633 مقتولة + 391 باقية + 282 غير مغطّاة.**

| الصنف | العدد | السبب |
|---|---|---|
| المحقّقُ يسبق الحارس | 53 | قاعدةُ التحقّق نفسُها (min/max/in/exists) ترفض القيمةَ قبل بلوغ الخدمة، في `super_admin_addon_controller` و`super_admin_signup_request_controller` و`support_signup_signup_requests` (`clean`). الحارسُ في الخدمة نسخةٌ من حارس Laravel لمن يناديها من غير هذا الباب. |
| ورقُ PDF/HTML (C15) | 80 | يُحسب للورق المطبوع وحده، ومساراتُه لـC15 وغيرُ مسجَّلةٍ هنا. **يجب أن تُقتل هناك.** |
| كودٌ لا يستدعيه أحد | 6 | `pricing.describe` (وصفُ الإضافة لشاشة التاجر) نُقلت ولا مستدعيَ لها في القسم — تُحذف أو يستعملها صاحبُ شاشة التاجر. |
| ميزةٌ مطفأةٌ في البيئة | 89 | الحذفُ النهائيّ، والبريد، ومفاتيحُ Meta وGoogle غيرُ مضبوطةٍ في بيئة الاختبار، فلا يُبلَغ ما وراءها. **غيرُ مختبَرٍ، لا مكافئ.** |
| **مفتوح** | **445** | لا سببَ مكتوبًا بعد: يُقتل بسيناريو أو يُبرَّر |

| الملفّ | مقتولة | باقية | غير مغطّاة | منها مفتوح |
|---|---|---|---|---|
| controllers/addons.ts | 57 | 4 | 0 | 4 |
| controllers/businesses.ts | 146 | 31 | 38 | 28 |
| controllers/documents.ts | 61 | 5 | 1 | 6 |
| controllers/exports.ts | 11 | 2 | 0 | 2 |
| controllers/files.ts | 68 | 5 | 2 | 7 |
| controllers/pages.ts | 156 | 7 | 1 | 7 |
| controllers/plans.ts | 49 | 2 | 1 | 3 |
| controllers/signup.ts | 26 | 1 | 0 | 1 |
| support/addon_orders.ts | 218 | 43 | 10 | 37 |
| support/agreements.ts | 337 | 69 | 15 | 84 |
| support/billing.ts | 99 | 2 | 0 | 2 |
| support/companies.ts | 44 | 11 | 0 | 11 |
| support/connections.ts | 80 | 21 | 35 | 20 |
| support/crm.ts | 11 | 5 | 2 | 7 |
| support/crypt.ts | 7 | 0 | 0 | 0 |
| support/ctx.ts | 170 | 2 | 14 | 16 |
| support/cycle.ts | 12 | 0 | 2 | 2 |
| support/design.ts | 53 | 3 | 23 | 4 |
| support/documents.ts | 158 | 17 | 1 | 18 |
| support/editor.ts | 311 | 4 | 14 | 18 |
| support/files.ts | 9 | 2 | 0 | 2 |
| support/forms.ts | 145 | 18 | 22 | 40 |
| support/html.ts | 60 | 2 | 0 | 2 |
| support/money.ts | 3 | 0 | 0 | 0 |
| support/paper.ts | 85 | 1 | 3 | 4 |
| support/pricing.ts | 168 | 17 | 9 | 20 |
| support/quote.ts | 213 | 37 | 4 | 12 |
| support/sends.ts | 135 | 7 | 5 | 8 |
| support/signup.ts | 473 | 55 | 15 | 55 |
| support/templates.ts | 41 | 3 | 0 | 3 |
| support/theme.ts | 15 | 0 | 58 | 0 |
| support/views.ts | 212 | 15 | 7 | 22 |

## المفتوحة

| الملفّ:السطر | الحال | الطفرة | النصّ |
|---|---|---|---|
| controllers/addons.ts:26 | باقية | if → true | `e instanceof DomainException` |
| controllers/addons.ts:41 | باقية | 3 → 4 | `3` |
| controllers/addons.ts:86 | باقية | 1 → 2 | `1` |
| controllers/addons.ts:105 | باقية | 1 → 2 | `1` |
| controllers/businesses.ts:32 | باقية | if → true | `r.all.has(f)` |
| controllers/businesses.ts:33 | باقية | if → false | `k in d && str(d[k]) === ''` |
| controllers/businesses.ts:34 | باقية | if → false | `k in d` |
| controllers/businesses.ts:34 | باقية | 10 → 11 | `10` |
| controllers/businesses.ts:71 | باقية | if → true | `email !== owner.email` |
| controllers/businesses.ts:80 | باقية | if → true | `set.password` |
| controllers/businesses.ts:95 | باقية | 1024 → 1025 | `1024` |
| controllers/businesses.ts:96 | باقية | if → true | `!truthy(d.plan_id)` |
| controllers/businesses.ts:98 | باقية | if → true | `name !== ''` |
| controllers/businesses.ts:113 | باقية | if → true | `e instanceof DomainException` |
| controllers/businesses.ts:114 | باقية | if → false | `made === null` |
| controllers/businesses.ts:126 | باقية | if → false | `method !== 'PUT' && method !== 'DELETE'` |
| controllers/businesses.ts:126 | غير مغطّاة | 405 → 406 | `405` |
| controllers/businesses.ts:216 | باقية | if → false | `target.role === 'super_admin'` |
| controllers/businesses.ts:218 | باقية | ?: مقلوب | `target.permissions === null` |
| controllers/businesses.ts:218 | باقية | === → !== | `target.permissions === null` |
| controllers/businesses.ts:235 | باقية | if → true | `'plan_id' in d && Number(d.plan_id ?? 0) !== Number(b.plan_id ?? 0)` |
| controllers/businesses.ts:235 | باقية | && → \|\| | `'plan_id' in d && Number(d.plan_id ?? 0) !== Number(b.plan_id ?? 0)` |
| controllers/businesses.ts:235 | باقية | ?? → يمينها | `d.plan_id ?? 0` |
| controllers/businesses.ts:235 | باقية | 0 → 1 | `0` |
| controllers/businesses.ts:235 | باقية | ?? → يمينها | `b.plan_id ?? 0` |
| controllers/businesses.ts:235 | باقية | 0 → 1 | `0` |
| controllers/businesses.ts:252 | باقية | if → true | `logo \|\| remove` |
| controllers/businesses.ts:254 | باقية | 1024 → 1025 | `1024` |
| controllers/businesses.ts:255 | باقية | if → false | `filled(old) && old !== b.logo` |
| controllers/businesses.ts:255 | باقية | if → true | `filled(old) && old !== b.logo` |
| controllers/businesses.ts:255 | باقية | && → \|\| | `filled(old) && old !== b.logo` |
| controllers/businesses.ts:255 | باقية | !== → === | `old !== b.logo` |
| controllers/documents.ts:20 | باقية | if → false | `problems.length` |
| controllers/documents.ts:26 | باقية | if → false | `problems.length` |
| controllers/documents.ts:26 | غير مغطّاة | ?: مقلوب | `Forms.formOf(t.form)` |
| controllers/documents.ts:38 | باقية | if → true | `e instanceof RuntimeException \|\| e instanceof NotFound` |
| controllers/documents.ts:90 | باقية | if → true | `changed` |
| controllers/documents.ts:97 | باقية | if → false | `x.user!.role !== 'super_admin'` |
| controllers/exports.ts:18 | باقية | + → - | `Date.now() + 60000` |
| controllers/exports.ts:18 | باقية | 60000 → 60001 | `60000` |
| controllers/files.ts:25 | باقية | if → false | `e instanceof ValidationException` |
| controllers/files.ts:79 | باقية | if → true | `e instanceof DomainException` |
| controllers/files.ts:89 | باقية | if → false | `e instanceof DomainException` |
| controllers/files.ts:105 | غير مغطّاة | 0 → 1 | `0` |
| controllers/files.ts:125 | باقية | if → false | `!orders.length` |
| controllers/files.ts:138 | غير مغطّاة | ?? → يمينها | `Files.mimeOf(bytes) ?? 'application/octet-stream'` |
| controllers/files.ts:158 | باقية | if → false | `e instanceof DomainException` |
| controllers/pages.ts:31 | باقية | if → false | `b === null` |
| controllers/pages.ts:56 | باقية | ?? → يمينها | `sectorAsked(options, bag) ?? (options.sectors.length === 1 ? options.sectors[0].id : null)` |
| controllers/pages.ts:71 | باقية | 0 → 1 | `0` |
| controllers/pages.ts:119 | باقية | > → >= | `s.trialing > 0` |
| controllers/pages.ts:151 | باقية | if → true | `q !== ''` |
| controllers/pages.ts:201 | باقية | if → true | `q !== ''` |
| controllers/pages.ts:224 | غير مغطّاة | 0 → 1 | `0` |
| controllers/plans.ts:17 | باقية | if → true | `e instanceof DomainException` |
| controllers/plans.ts:28 | باقية | ?? → يمينها | `d.color ?? 'primary'` |
| controllers/plans.ts:125 | غير مغطّاة | 0 → 1 | `0` |
| controllers/signup.ts:15 | باقية | && → \|\| | `/^\d{1,18}$/.test(String(id)) && /^\d{1,18}$/.test(String(requestId))` |
| support/addon_orders.ts:25 | غير مغطّاة | && → \|\| | `addon.pricing === C.QUOTE && separateIntegration(shop, addon)` |
| support/addon_orders.ts:25 | غير مغطّاة | === → !== | `addon.pricing === C.QUOTE` |
| support/addon_orders.ts:33 | غير مغطّاة | 1 → 2 | `1` |
| support/addon_orders.ts:46 | باقية | if → false | `addon.pricing === C.PAID && !(unit! > 0)` |
| support/addon_orders.ts:46 | باقية | > → >= | `unit! > 0` |
| support/addon_orders.ts:46 | باقية | 0 → 1 | `0` |
| support/addon_orders.ts:52 | باقية | if → false | `open` |
| support/addon_orders.ts:54 | باقية | ?: مقلوب | `unit === null` |
| support/addon_orders.ts:54 | باقية | === → !== | `unit === null` |
| support/addon_orders.ts:54 | باقية | * → / | `unit * quantity` |
| support/addon_orders.ts:61 | غير مغطّاة | ?: مقلوب | `e?.code` |
| support/addon_orders.ts:62 | غير مغطّاة | if → false | `open` |
| support/addon_orders.ts:62 | غير مغطّاة | if → true | `open` |
| support/addon_orders.ts:70 | باقية | > → >= | `Math.abs(price - unit) > 0.0005` |
| support/addon_orders.ts:109 | غير مغطّاة | 1 → 2 | `1` |
| support/addon_orders.ts:148 | باقية | if → false | `Number(invoice.business_id) !== Number(business.id)` |
| support/addon_orders.ts:149 | باقية | if → false | `!C.CYCLES.includes(cycle)` |
| support/addon_orders.ts:150 | باقية | if → false | `frozen === null && (await modeFor(x, business, addon)) === C.INCLUDED` |
| support/addon_orders.ts:150 | باقية | && → \|\| | `frozen === null && (await modeFor(x, business, addon)) === C.INCLUDED` |
| support/addon_orders.ts:150 | باقية | === → !== | `frozen === null` |
| support/addon_orders.ts:150 | غير مغطّاة | === → !== | `(await modeFor(x, business, addon)) === C.INCLUDED` |
| support/addon_orders.ts:152 | باقية | if → false | `quantity < 1 \|\| quantity > C.MAX_QUANTITY \|\| price < 0` |
| support/addon_orders.ts:152 | باقية | \|\| → && | `quantity < 1 \|\| quantity > C.MAX_QUANTITY \|\| price < 0` |
| support/addon_orders.ts:152 | باقية | \|\| → && | `quantity < 1 \|\| quantity > C.MAX_QUANTITY` |
| support/addon_orders.ts:152 | باقية | > → >= | `quantity > C.MAX_QUANTITY` |
| support/addon_orders.ts:155 | باقية | ?: مقلوب | `C.PRICING.includes(frozen)` |
| support/addon_orders.ts:166 | باقية | if → true | `order.invoice_id` |
| support/addon_orders.ts:172 | باقية | if → true | `invoice` |
| support/addon_orders.ts:197 | باقية | if → false | `await findOpen(x, key)` |
| support/addon_orders.ts:201 | باقية | ?? → يمينها | `(await x.value('select pricing from addon_orders where business_addon_id = $1 order by id ` |
| support/addon_orders.ts:208 | باقية | if → false | `err?.code && (await findOpen(x, key))` |
| support/addon_orders.ts:208 | باقية | if → true | `err?.code && (await findOpen(x, key))` |
| support/addon_orders.ts:208 | باقية | && → \|\| | `err?.code && (await findOpen(x, key))` |
| support/addon_orders.ts:237 | غير مغطّاة | 0 → 1 | `0` |
| support/addon_orders.ts:242 | باقية | if → false | `row.cancelled_at !== null` |
| support/addon_orders.ts:243 | باقية | > → >= | `parse(row.ends_at) > now()` |
| support/addon_orders.ts:248 | غير مغطّاة | 0 → 1 | `0` |
| support/agreements.ts:17 | غير مغطّاة | \|\| → && | `U.SPECIAL_TERMS.includes(code) \|\| (await template(x, code)) !== null` |
| support/agreements.ts:17 | غير مغطّاة | !== → === | `(await template(x, code)) !== null` |
| support/agreements.ts:30 | غير مغطّاة | 0 → 1 | `0` |
| support/agreements.ts:30 | غير مغطّاة | 0 → 1 | `0` |
| support/agreements.ts:33 | باقية | && → \|\| | `c !== '' && c !== GENERAL` |
| support/agreements.ts:40 | باقية | if → true | `f && typeof f === 'object' && filled(f.key ?? null)` |
| support/agreements.ts:40 | باقية | && → \|\| | `f && typeof f === 'object' && filled(f.key ?? null)` |
| support/agreements.ts:40 | باقية | && → \|\| | `f && typeof f === 'object'` |
| support/agreements.ts:41 | باقية | if → true | `l && typeof l === 'object' && l.type === 'addon'` |
| support/agreements.ts:41 | باقية | && → \|\| | `l && typeof l === 'object' && l.type === 'addon'` |
| support/agreements.ts:41 | باقية | && → \|\| | `l && typeof l === 'object'` |
| support/agreements.ts:41 | باقية | ?: مقلوب | `filled(l.capability ?? null)` |
| support/agreements.ts:60 | باقية | if → true | `t` |
| support/agreements.ts:73 | غير مغطّاة | 0 → 1 | `0` |
| support/agreements.ts:74 | غير مغطّاة | 0 → 1 | `0` |
| support/agreements.ts:74 | غير مغطّاة | 0 → 1 | `0` |
| support/agreements.ts:75 | غير مغطّاة | 0 → 1 | `0` |
| support/agreements.ts:82 | باقية | ?? → يمينها | `rb.total ?? q.renewal` |
| support/agreements.ts:82 | غير مغطّاة | 0 → 1 | `0` |
| support/agreements.ts:83 | غير مغطّاة | 0 → 1 | `0` |
| support/agreements.ts:88 | باقية | ?? → يمينها | `p.legal_name ?? p.name` |
| support/agreements.ts:102 | باقية | if → true | `t` |
| support/agreements.ts:113 | باقية | if → false | `!t` |
| support/agreements.ts:115 | باقية | if → false | `lang === 'en' && !list(json(t.terms_en)).some((i) => trim(i.b ?? '') !== '')` |
| support/agreements.ts:115 | باقية | === → !== | `lang === 'en'` |
| support/agreements.ts:125 | باقية | && → \|\| | `l && typeof l === 'object'` |
| support/agreements.ts:140 | باقية | 0 → 1 | `0` |
| support/agreements.ts:140 | باقية | < → <= | `i < 3` |
| support/agreements.ts:140 | باقية | 3 → 4 | `3` |
| support/agreements.ts:142 | باقية | if → true | `out` |
| support/agreements.ts:149 | باقية | if → false | `existing` |
| support/agreements.ts:170 | باقية | ?? → يمينها | `(await x.find('signup_requests', given.id)) ?? given` |
| support/agreements.ts:171 | باقية | !== → === | `current !== null` |
| support/agreements.ts:171 | باقية | !== → === | `request.status !== K.SignupRequests.CANCELLED` |
| support/agreements.ts:173 | باقية | if → false | `!stale.length` |
| support/agreements.ts:173 | باقية | 0 → 1 | `0` |
| support/agreements.ts:175 | باقية | if → true | `n > 0` |
| support/agreements.ts:175 | باقية | > → >= | `n > 0` |
| support/agreements.ts:180 | باقية | - → + | `a.id - b.id` |
| support/agreements.ts:182 | باقية | if → false | `i === null` |
| support/agreements.ts:184 | غير مغطّاة | 0 → 1 | `0` |
| support/agreements.ts:187 | باقية | - → + | `a - b` |
| support/agreements.ts:190 | باقية | if → false | `doc.status === DOC.SIGNED` |
| support/agreements.ts:192 | باقية | if → false | `doc.kind !== DOC.KIND_AGREEMENT \|\| !truthy(doc.signup_document_id)` |
| support/agreements.ts:192 | باقية | \|\| → && | `doc.kind !== DOC.KIND_AGREEMENT \|\| !truthy(doc.signup_document_id)` |
| support/agreements.ts:194 | باقية | \|\| → && | `source === null \|\| !source.is_current \|\| source.status !== 'issued'` |
| support/agreements.ts:194 | باقية | \|\| → && | `source === null \|\| !source.is_current` |
| support/agreements.ts:194 | باقية | !== → === | `doc.source_hash !== null` |
| support/agreements.ts:200 | باقية | && → \|\| | `doc.invoice_id !== null && doc.source_hash !== null` |
| support/agreements.ts:200 | باقية | !== → === | `doc.invoice_id !== null` |
| support/agreements.ts:200 | باقية | !== → === | `doc.source_hash !== null` |
| support/agreements.ts:211 | باقية | 0 → 1 | `0` |
| support/agreements.ts:221 | باقية | ?: مقلوب | `filled(a?.capability)` |
| support/agreements.ts:224 | باقية | if → false | `!orders.length` |
| support/agreements.ts:227 | باقية | if → false | `Number(o.business_id) !== Number(business.id)` |
| support/agreements.ts:228 | باقية | if → false | `!['requested', 'invoiced'].includes(o.status)` |
| support/agreements.ts:239 | باقية | if → false | `!(await x.lock('businesses', business.id))` |
| support/agreements.ts:247 | باقية | if → false | `!out` |
| support/agreements.ts:268 | باقية | if → true | `t` |
| support/agreements.ts:280 | باقية | if → true | `invoices.length === 1` |
| support/agreements.ts:289 | باقية | if → true | `doc.invoice_id === null` |
| support/agreements.ts:306 | باقية | > → >= | `Math.abs(num(previous.amount) - num(sub.amount)) > 0.0005` |
| support/agreements.ts:306 | باقية | - → + | `num(previous.amount) - num(sub.amount)` |
| support/agreements.ts:306 | باقية | 0.0005 → 1.0005 | `0.0005` |
| support/agreements.ts:331 | باقية | if → false | `standing && !(await cancelIfSuperseded(x, standing))` |
| support/agreements.ts:336 | باقية | if → false | `!out` |
| support/agreements.ts:342 | باقية | if → false | `!by \|\| !(await consentNeeded(x, invoice))` |
| support/agreements.ts:342 | باقية | \|\| → && | `!by \|\| !(await consentNeeded(x, invoice))` |
| support/agreements.ts:345 | باقية | if → false | `(await invoiceAddendumBlockers(x, invoice)).length` |
| support/agreements.ts:355 | باقية | if → true | `Number(invoice.agreement_document_id ?? 0) !== Number(doc.id)` |
| support/agreements.ts:355 | باقية | ?? → يمينها | `invoice.agreement_document_id ?? 0` |
| support/agreements.ts:355 | باقية | 0 → 1 | `0` |
| support/agreements.ts:359 | غير مغطّاة | 0 → 1 | `0` |
| support/agreements.ts:365 | باقية | if → false | `sub === null \|\| sub.from_plan_id === null` |
| support/agreements.ts:365 | باقية | \|\| → && | `sub === null \|\| sub.from_plan_id === null` |
| support/agreements.ts:371 | باقية | ?? → يمينها | `paper?.quote?.cycle ?? (await subscriptionOf(x, invoice))?.cycle` |
| support/agreements.ts:373 | باقية | ?? → يمينها | `l.quantity ?? 1` |
| support/agreements.ts:373 | غير مغطّاة | 1 → 2 | `1` |
| support/agreements.ts:373 | غير مغطّاة | 0 → 1 | `0` |
| support/agreements.ts:373 | غير مغطّاة | 0 → 1 | `0` |
| support/agreements.ts:374 | باقية | if → false | `!rows.length` |
| support/agreements.ts:383 | باقية | if → true | `t` |
| support/agreements.ts:404 | باقية | && → \|\| | `current !== null && doc.source_hash !== null && doc.source_hash === str(current.snapshot_h` |
| support/agreements.ts:404 | باقية | && → \|\| | `current !== null && doc.source_hash !== null` |
| support/billing.ts:49 | باقية | 0 → 1 | `0` |
| support/billing.ts:82 | باقية | 0 → 1 | `0` |
| support/companies.ts:16 | باقية | if → true | `trim(row.pricing_policy) === ''` |
| support/companies.ts:17 | باقية | if → false | `trim(row.sector_id) === ''` |
| support/companies.ts:17 | باقية | if → true | `trim(row.sector_id) === ''` |
| support/companies.ts:17 | باقية | === → !== | `trim(row.sector_id) === ''` |
| support/companies.ts:18 | باقية | if → false | `!(await sectorFits(x, row.sector_id, row.plan_id ?? null))` |
| support/companies.ts:26 | باقية | \|\| → && | `covered.includes(role) \|\| (await x.exists('select 1 from job_titles where business_id = $1` |
| support/companies.ts:55 | باقية | if → false | `d.subscription_mode === N.TRIAL` |
| support/companies.ts:58 | باقية | 1 → 2 | `1` |
| support/companies.ts:63 | باقية | 150 → 151 | `150` |
| support/companies.ts:70 | باقية | < → <= | `parse(business.created_at) < parse(K.VAT_DEFAULT_OFF_FROM)` |
| support/companies.ts:73 | باقية | < → <= | `parse(b.ends_at).endOf('day') < now()` |
| support/connections.ts:14 | باقية | ?: مقلوب | `v === null \|\| v === ''` |
| support/connections.ts:14 | باقية | \|\| → && | `v === null \|\| v === ''` |
| support/connections.ts:14 | باقية | === → !== | `v === ''` |
| support/connections.ts:14 | باقية | !== → === | `v !== '0'` |
| support/connections.ts:17 | باقية | ?: مقلوب | `['own_app', 'abaad_app'].includes(saved!)` |
| support/connections.ts:37 | باقية | 0 → 1 | `0` |
| support/connections.ts:39 | باقية | \|\| → && | `unlimited \|\| limit <= 0` |
| support/connections.ts:39 | باقية | <= → < | `limit <= 0` |
| support/connections.ts:39 | باقية | 100 → 101 | `100` |
| support/connections.ts:39 | باقية | / → * | `used / limit` |
| support/connections.ts:39 | باقية | 100 → 101 | `100` |
| support/connections.ts:39 | باقية | 0 → 1 | `0` |
| support/connections.ts:52 | باقية | ?: مقلوب | `b.whatsapp_enabled === null` |
| support/connections.ts:52 | باقية | === → !== | `b.whatsapp_enabled === null` |
| support/connections.ts:55 | باقية | && → \|\| | `shared && (await flag(x, 'whatsapp_shared_enabled', true))` |
| support/connections.ts:69 | باقية | 0 → 1 | `0` |
| support/connections.ts:74 | باقية | if → false | `trim(stored) === ''` |
| support/connections.ts:74 | باقية | === → !== | `trim(stored) === ''` |
| support/connections.ts:75 | غير مغطّاة | ?: مقلوب | `key === ''` |
| support/connections.ts:75 | غير مغطّاة | === → !== | `key === ''` |
| support/crm.ts:7 | غير مغطّاة | ?: مقلوب | `truthy(l.business_name)` |
| support/crm.ts:7 | غير مغطّاة | ?: مقلوب | `truthy(l.phone_raw)` |
| support/crm.ts:10 | باقية | 300 → 301 | `300` |
| support/crm.ts:13 | باقية | if → false | `existing` |
| support/crm.ts:14 | باقية | 40 → 41 | `40` |
| support/crm.ts:14 | باقية | 150 → 151 | `150` |
| support/crm.ts:15 | باقية | if → false | `!lead` |
| support/ctx.ts:50 | غير مغطّاة | حذف ! | `!v.length` |
| support/ctx.ts:52 | غير مغطّاة | حذف ! | `!v.length` |
| support/ctx.ts:55 | غير مغطّاة | 1 → 2 | `1` |
| support/ctx.ts:114 | غير مغطّاة | if → false | `this.level > 0` |
| support/ctx.ts:114 | غير مغطّاة | if → true | `this.level > 0` |
| support/ctx.ts:114 | غير مغطّاة | > → >= | `this.level > 0` |
| support/ctx.ts:114 | غير مغطّاة | 0 → 1 | `0` |
| support/ctx.ts:178 | غير مغطّاة | حذف ! | `!Array.isArray(v)` |
| support/ctx.ts:190 | باقية | if → false | `isUnique(e)` |
| support/ctx.ts:191 | غير مغطّاة | 5 → 6 | `5` |
| support/ctx.ts:192 | باقية | 1 → 2 | `1` |
| support/ctx.ts:192 | غير مغطّاة | if → false | `!isUnique(e) \|\| i === times` |
| support/ctx.ts:192 | غير مغطّاة | if → true | `!isUnique(e) \|\| i === times` |
| support/ctx.ts:192 | غير مغطّاة | \|\| → && | `!isUnique(e) \|\| i === times` |
| support/ctx.ts:192 | غير مغطّاة | حذف ! | `!isUnique(e)` |
| support/ctx.ts:192 | غير مغطّاة | === → !== | `i === times` |
| support/cycle.ts:7 | غير مغطّاة | 0 → 1 | `0` |
| support/cycle.ts:7 | غير مغطّاة | 0 → 1 | `0` |
| support/design.ts:15 | باقية | 1 → 2 | `1` |
| support/design.ts:53 | باقية | if → false | `f in put` |
| support/design.ts:55 | باقية | 0 → 1 | `0` |
| support/design.ts:80 | غير مغطّاة | 1 → 2 | `1` |
| support/documents.ts:21 | باقية | 190 → 191 | `190` |
| support/documents.ts:25 | باقية | if → true | `!(await x.exists('select 1 from platform_documents where token = $1', [t]))` |
| support/documents.ts:29 | باقية | < → <= | `parse(d.expires_at) < now()` |
| support/documents.ts:32 | باقية | 90 → 91 | `90` |
| support/documents.ts:37 | باقية | if → false | `doc.kind !== null && doc.status === DOC.SIGNED && Object.keys(changes).some((k) => !DOC.SI` |
| support/documents.ts:37 | باقية | !== → === | `doc.kind !== null` |
| support/documents.ts:44 | باقية | 24 → 25 | `24` |
| support/documents.ts:59 | باقية | if → false | `doc.kind === null \|\| doc.status !== DOC.SENT` |
| support/documents.ts:59 | باقية | \|\| → && | `doc.kind === null \|\| doc.status !== DOC.SENT` |
| support/documents.ts:70 | باقية | 0 → 1 | `0` |
| support/documents.ts:70 | غير مغطّاة | 0 → 1 | `0` |
| support/documents.ts:85 | باقية | if → false | `d.content_hash === null` |
| support/documents.ts:86 | باقية | if → false | `d.kind !== null && !str(d.signature_path).startsWith('documents/' + d.id + '/')` |
| support/documents.ts:86 | باقية | !== → === | `d.kind !== null` |
| support/documents.ts:94 | باقية | > → >= | `parse(b.ends_at) > now()` |
| support/documents.ts:99 | باقية | && → \|\| | `typeof v === 'string' && /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?\|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v` |
| support/documents.ts:125 | باقية | <= → < | `end <= start` |
| support/documents.ts:142 | باقية | 24 → 25 | `24` |
| support/editor.ts:17 | باقية | ?? → يمينها | `included ?? (await includedIn(x, plan))` |
| support/editor.ts:26 | باقية | && → \|\| | `Object.hasOwn(features, key) && typeof features[key] === 'boolean'` |
| support/editor.ts:50 | غير مغطّاة | 2 → 3 | `2` |
| support/editor.ts:59 | غير مغطّاة | 1 → 2 | `1` |
| support/editor.ts:71 | باقية | if → false | `existing` |
| support/editor.ts:72 | باقية | ?: مقلوب | `K.PricingPolicy.POLICIES.includes(business.pricing_policy)` |
| support/editor.ts:107 | غير مغطّاة | > → >= | `h.ends_at > m` |
| support/editor.ts:137 | غير مغطّاة | 0 → 1 | `0` |
| support/editor.ts:137 | غير مغطّاة | 0 → 1 | `0` |
| support/editor.ts:138 | غير مغطّاة | if → false | `(sources[key] ?? A.CUSTOM) === A.PLAN` |
| support/editor.ts:138 | غير مغطّاة | if → true | `(sources[key] ?? A.CUSTOM) === A.PLAN` |
| support/editor.ts:138 | غير مغطّاة | === → !== | `(sources[key] ?? A.CUSTOM) === A.PLAN` |
| support/editor.ts:138 | غير مغطّاة | ?? → يمينها | `sources[key] ?? A.CUSTOM` |
| support/editor.ts:139 | غير مغطّاة | if → false | `(limitSources[key] ?? A.CUSTOM) === A.PLAN` |
| support/editor.ts:139 | غير مغطّاة | if → true | `(limitSources[key] ?? A.CUSTOM) === A.PLAN` |
| support/editor.ts:139 | غير مغطّاة | === → !== | `(limitSources[key] ?? A.CUSTOM) === A.PLAN` |
| support/editor.ts:139 | غير مغطّاة | ?? → يمينها | `limitSources[key] ?? A.CUSTOM` |
| support/editor.ts:162 | غير مغطّاة | === → !== | `value === wasValue` |
| support/files.ts:20 | باقية | if → false | `f` |
| support/files.ts:20 | باقية | if → true | `f` |
| support/forms.ts:21 | باقية | if → false | `(out.highlights ?? null) !== null` |
| support/forms.ts:21 | باقية | if → true | `(out.highlights ?? null) !== null` |
| support/forms.ts:21 | باقية | !== → === | `(out.highlights ?? null) !== null` |
| support/forms.ts:32 | باقية | && → \|\| | `F.INPUTS.includes(p.kind ?? '') && (p.by ?? '') === by` |
| support/forms.ts:33 | غير مغطّاة | === → !== | `p.kind === 'field'` |
| support/forms.ts:34 | غير مغطّاة | === → !== | `(p.kind ?? '') === 'amount'` |
| support/forms.ts:36 | باقية | if → false | `!scalar(v)` |
| support/forms.ts:39 | باقية | && → \|\| | `scalar(i) && /^\d+$/.test(str(i))` |
| support/forms.ts:39 | باقية | < → <= | `Number(str(i)) < count` |
| support/forms.ts:40 | غير مغطّاة | - → + | `a - b` |
| support/forms.ts:43 | غير مغطّاة | if → false | `!isArr(v)` |
| support/forms.ts:43 | غير مغطّاة | if → true | `!isArr(v)` |
| support/forms.ts:46 | غير مغطّاة | ?: مقلوب | `isArr(v[r])` |
| support/forms.ts:47 | غير مغطّاة | ?: مقلوب | `type === 'check'` |
| support/forms.ts:47 | غير مغطّاة | === → !== | `type === 'check'` |
| support/forms.ts:47 | غير مغطّاة | ?: مقلوب | `['1', 1, true, 'on'].includes(cell)` |
| support/forms.ts:47 | غير مغطّاة | 1 → 2 | `1` |
| support/forms.ts:47 | غير مغطّاة | ?: مقلوب | `type === 'pick'` |
| support/forms.ts:47 | غير مغطّاة | === → !== | `type === 'pick'` |
| support/forms.ts:47 | غير مغطّاة | ?: مقلوب | `typeof cell === 'string' && vals(part.picks).includes(cell)` |
| support/forms.ts:47 | غير مغطّاة | && → \|\| | `typeof cell === 'string' && vals(part.picks).includes(cell)` |
| support/forms.ts:47 | غير مغطّاة | === → !== | `typeof cell === 'string'` |
| support/forms.ts:47 | غير مغطّاة | 200 → 201 | `200` |
| support/forms.ts:48 | غير مغطّاة | if → false | `value !== ''` |
| support/forms.ts:48 | غير مغطّاة | if → true | `value !== ''` |
| support/forms.ts:48 | غير مغطّاة | !== → === | `value !== ''` |
| support/forms.ts:51 | غير مغطّاة | ?: مقلوب | `any` |
| support/forms.ts:56 | باقية | if → false | `!Object.hasOwn(input, part.k)` |
| support/forms.ts:58 | باقية | ?: مقلوب | `(part.type ?? 'text') === 'textarea'` |
| support/forms.ts:58 | باقية | === → !== | `(part.type ?? 'text') === 'textarea'` |
| support/forms.ts:58 | باقية | ?? → يمينها | `part.type ?? 'text'` |
| support/forms.ts:58 | غير مغطّاة | 2000 → 2001 | `2000` |
| support/forms.ts:58 | باقية | 500 → 501 | `500` |
| support/forms.ts:58 | غير مغطّاة | ?: مقلوب | `['yes', 'no'].includes(v)` |
| support/forms.ts:59 | باقية | if → true | `value !== null && value.length` |
| support/forms.ts:59 | باقية | && → \|\| | `value !== null && value.length` |
| support/forms.ts:79 | باقية | 1 → 2 | `1` |
| support/forms.ts:86 | باقية | \|\| → && | `h.label !== '' \|\| h.text !== ''` |
| support/forms.ts:98 | باقية | 80 → 81 | `80` |
| support/forms.ts:125 | باقية | ?: مقلوب | `isArr(v)` |
| support/html.ts:37 | باقية | 1 → 2 | `1` |
| support/html.ts:43 | باقية | if → true | `sec.type === 'text'` |
| support/paper.ts:28 | غير مغطّاة | 0 → 1 | `0` |
| support/paper.ts:44 | غير مغطّاة | if → false | `e instanceof DomainException` |
| support/paper.ts:44 | غير مغطّاة | if → true | `e instanceof DomainException` |
| support/paper.ts:55 | باقية | 0 → 1 | `0` |
| support/pricing.ts:25 | باقية | 32 → 33 | `32` |
| support/pricing.ts:25 | باقية | / → * | `t / 32` |
| support/pricing.ts:25 | باقية | 32 → 33 | `32` |
| support/pricing.ts:29 | باقية | 0 → 1 | `0` |
| support/pricing.ts:29 | باقية | < → <= | `i < 5` |
| support/pricing.ts:29 | باقية | 5 → 6 | `5` |
| support/pricing.ts:31 | باقية | if → true | `!(await x.exists('select 1 from subscription_addons where code = $1', [code]))` |
| support/pricing.ts:62 | باقية | ?? → يمينها | `given ?? (await checks(x))` |
| support/pricing.ts:73 | باقية | if → true | `on` |
| support/pricing.ts:79 | باقية | if → false | `monthly <= 0 \|\| yearly <= 0` |
| support/pricing.ts:79 | باقية | \|\| → && | `monthly <= 0 \|\| yearly <= 0` |
| support/pricing.ts:79 | باقية | <= → < | `monthly <= 0` |
| support/pricing.ts:79 | باقية | <= → < | `yearly <= 0` |
| support/pricing.ts:98 | باقية | ?? → يمينها | `(await x.one('select * from sectors where code = $1 limit 1', [K.Sector.CODE_RETAIL])) ?? ` |
| support/pricing.ts:104 | باقية | && → \|\| | `!active.length && !(await x.exists('select 1 from sectors'))` |
| support/pricing.ts:108 | غير مغطّاة | ?: مقلوب | `filled(planId)` |
| support/pricing.ts:109 | غير مغطّاة | ?: مقلوب | `truthy(from)` |
| support/pricing.ts:128 | غير مغطّاة | 0 → 1 | `0` |
| support/pricing.ts:133 | باقية | if → false | `!truthy(plan[meta.column])` |
| support/pricing.ts:134 | باقية | 0 → 1 | `0` |
| support/quote.ts:13 | باقية | 3 → 4 | `3` |
| support/quote.ts:15 | باقية | && → \|\| | `typeof v === 'string' && NUMERIC.test(v)` |
| support/quote.ts:27 | غير مغطّاة | 1 → 2 | `1` |
| support/quote.ts:51 | غير مغطّاة | if → false | `e instanceof DomainException` |
| support/quote.ts:51 | غير مغطّاة | if → true | `e instanceof DomainException` |
| support/quote.ts:58 | غير مغطّاة | 0 → 1 | `0` |
| support/quote.ts:74 | باقية | 0 → 1 | `0` |
| support/quote.ts:80 | باقية | 0 → 1 | `0` |
| support/quote.ts:113 | باقية | 0 → 1 | `0` |
| support/quote.ts:114 | باقية | if → true | `d.type === Q.FIXED` |
| support/quote.ts:121 | باقية | 0 → 1 | `0` |
| support/quote.ts:123 | باقية | 0 → 1 | `0` |
| support/sends.ts:28 | باقية | if → false | `doc.kind === DOC.KIND_ADDENDUM` |
| support/sends.ts:28 | باقية | if → true | `doc.kind === DOC.KIND_ADDENDUM` |
| support/sends.ts:28 | باقية | === → !== | `doc.kind === DOC.KIND_ADDENDUM` |
| support/sends.ts:67 | باقية | ?: مقلوب | `d.signed_at === null` |
| support/sends.ts:67 | باقية | === → !== | `d.signed_at === null` |
| support/sends.ts:67 | باقية | 0 → 1 | `0` |
| support/sends.ts:67 | باقية | 16 → 17 | `16` |
| support/sends.ts:108 | غير مغطّاة | ?: مقلوب | `(await windowOpen(x, b))` |
| support/signup.ts:38 | باقية | if → true | `!(typeof k === 'string' && SECRET.test(k))` |
| support/signup.ts:38 | باقية | === → !== | `typeof k === 'string'` |
| support/signup.ts:38 | باقية | ?: مقلوب | `isArr(v)` |
| support/signup.ts:41 | باقية | ?: مقلوب | `input === null \|\| input === undefined` |
| support/signup.ts:41 | باقية | \|\| → && | `input === null \|\| input === undefined` |
| support/signup.ts:41 | باقية | === → !== | `input === null` |
| support/signup.ts:41 | باقية | === → !== | `input === undefined` |
| support/signup.ts:58 | غير مغطّاة | 0 → 1 | `0` |
| support/signup.ts:60 | غير مغطّاة | 0 → 1 | `0` |
| support/signup.ts:61 | غير مغطّاة | 1 → 2 | `1` |
| support/signup.ts:62 | غير مغطّاة | 0 → 1 | `0` |
| support/signup.ts:75 | باقية | ?? → يمينها | `(await x.lock('signup_requests', id)) ?? x.findOrFail('signup_requests', id)` |
| support/signup.ts:83 | باقية | if → false | `!(e instanceof DomainException)` |
| support/signup.ts:90 | باقية | ?: مقلوب | `clientKey !== null` |
| support/signup.ts:90 | باقية | !== → === | `clientKey !== null` |
| support/signup.ts:91 | باقية | if → false | `dup` |
| support/signup.ts:106 | باقية | && → \|\| | `doc && ['issued', 'outdated'].includes(r.document_status)` |
| support/signup.ts:110 | باقية | if → true | `r.document_status === 'outdated'` |
| support/signup.ts:117 | باقية | 32 → 33 | `32` |
| support/signup.ts:131 | غير مغطّاة | if → false | `e instanceof DomainException` |
| support/signup.ts:131 | غير مغطّاة | if → true | `e instanceof DomainException` |
| support/signup.ts:133 | باقية | 5 → 6 | `5` |
| support/signup.ts:133 | غير مغطّاة | 0 → 1 | `0` |
| support/signup.ts:137 | باقية | 0 → 1 | `0` |
| support/signup.ts:137 | باقية | && → \|\| | `i < 5 && doc === null` |
| support/signup.ts:137 | باقية | < → <= | `i < 5` |
| support/signup.ts:137 | باقية | 5 → 6 | `5` |
| support/signup.ts:138 | باقية | if → false | `doc === null` |
| support/signup.ts:149 | باقية | if → false | `was && was.inputs_hash === hashed && r.document_status === 'issued' && !filled(reason)` |
| support/signup.ts:149 | باقية | === → !== | `r.document_status === 'issued'` |
| support/signup.ts:181 | باقية | if → false | `r.crm_lead_id && (await x.value('select phone from crm_leads where id = $1', [r.crm_lead_i` |
| support/signup.ts:205 | باقية | 0 → 1 | `0` |
| support/signup.ts:257 | باقية | ?? → يمينها | `set.attributes?.[l] ?? {}` |
| support/signup.ts:260 | باقية | if → false | `out === null` |
| support/signup.ts:280 | باقية | ?? → يمينها | `biz.sector_id ?? (await onlySector(x))?.id` |
| support/signup.ts:280 | باقية | ?: مقلوب | `paid` |
| support/signup.ts:286 | باقية | ?: مقلوب | `K.PricingPolicy.POLICIES.includes(terms.policy)` |
| support/signup.ts:291 | باقية | ?: مقلوب | `paid` |
| support/signup.ts:300 | باقية | if → true | `mode === N.GRANT` |
| support/signup.ts:302 | باقية | if → true | `e instanceof DomainException` |
| support/signup.ts:305 | باقية | && → \|\| | `doc && invoice` |
| support/signup.ts:308 | باقية | && → \|\| | `doc && invoice` |
| support/signup.ts:315 | باقية | if → true | `Number(lead.converted_business_id ?? 0) !== Number(business.id)` |
| support/signup.ts:315 | باقية | ?? → يمينها | `lead.converted_business_id ?? 0` |
| support/signup.ts:315 | باقية | 0 → 1 | `0` |
| support/signup.ts:322 | باقية | 0 → 1 | `0` |
| support/signup.ts:332 | باقية | ?? → يمينها | `line.pricing ?? addon.pricing` |
| support/signup.ts:347 | غير مغطّاة | 1 → 2 | `1` |
| support/signup.ts:371 | غير مغطّاة | 0 → 1 | `0` |
| support/signup.ts:392 | باقية | \|\| → && | `p.invoice === null \|\| p.invoice.status !== K.Billing.PAID` |
| support/signup.ts:423 | باقية | if → false | `other` |
| support/signup.ts:424 | باقية | / → * | `Date.now() / 1000` |
| support/signup.ts:424 | باقية | 1000 → 1001 | `1000` |
| support/signup.ts:424 | باقية | 1 → 2 | `1` |
| support/signup.ts:424 | باقية | 47 → 48 | `47` |
| support/templates.ts:20 | باقية | if → false | `needsFee(t) && (t.default_amount ?? null) === null` |
| support/templates.ts:26 | باقية | if → false | `await x.exists('select 1 from platform_document_template_versions where template_id = $1 a` |
| support/templates.ts:41 | باقية | && → \|\| | `l !== '' && l !== '0'` |
| support/views.ts:27 | باقية | if → true | `e instanceof DomainException` |
| support/views.ts:62 | باقية | === → !== | `e.ends_at === null` |
| support/views.ts:88 | غير مغطّاة | && → \|\| | `Number(m.subscription_addon_id) === Number(a.id) && Number(m.plan_id) === Number(p.id) && ` |
| support/views.ts:88 | غير مغطّاة | && → \|\| | `Number(m.subscription_addon_id) === Number(a.id) && Number(m.plan_id) === Number(p.id)` |
| support/views.ts:88 | غير مغطّاة | === → !== | `Number(m.subscription_addon_id) === Number(a.id)` |
| support/views.ts:88 | غير مغطّاة | === → !== | `Number(m.plan_id) === Number(p.id)` |
| support/views.ts:88 | غير مغطّاة | === → !== | `m.mode === mode` |
| support/views.ts:91 | غير مغطّاة | ?: مقلوب | `a.pricing === C.PAID` |
| support/views.ts:91 | غير مغطّاة | === → !== | `a.pricing === C.PAID` |
| support/views.ts:128 | باقية | 0 → 1 | `0` |
| support/views.ts:128 | باقية | && → \|\| | `i.document && request?.paid_at` |
| support/views.ts:135 | باقية | \|\| → && | `v === 'array' \|\| v === null` |
| support/views.ts:137 | باقية | 1 → 2 | `1` |
| support/views.ts:143 | باقية | < → <= | `last < side * 2 + 8` |
| support/views.ts:143 | باقية | * → / | `side * 2` |
| support/views.ts:143 | باقية | 2 → 3 | `2` |
| support/views.ts:143 | باقية | 8 → 9 | `8` |
| support/views.ts:143 | باقية | > → >= | `page > last - near` |
| support/views.ts:164 | باقية | < → <= | `day(b.ends_at)! < today()` |
| support/views.ts:173 | باقية | 1 → 2 | `1` |
| support/views.ts:173 | باقية | 1 → 2 | `1` |
| support/views.ts:175 | باقية | if → true | `L.SORTS.includes(sort)` |
