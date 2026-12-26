// C8 — طفراتٌ متكافئة، ودليلُها يُشغَّل لا يُقال: «سُمٌّ» يوضع مكانها فيرمي متى قُرئ ما تتركه الطفرةُ ناقصًا. نجا السمُّ في كلّ سيناريوهات الباب ⇒ لا قارئَ له.
//   node c8/mutate_http.mjs --equivalent     وشاهدُه: السمُّ نفسُه ومعه قراءةٌ واحدة يجب أن يسقط، وإلّا فالسمُّ لا يعمل
/** يحفظ الأصلَ عند الدالّة نفسها ليُكمل ما يزامَن بعده، ويرمي لكلّ قارئٍ سواه */
const venom = (it, key) => `const kept = (Object.getOwnPropertyDescriptor(${it}, 'original')?.get as any)?.kept ?? ${it}.original; kept[${key}] = ${it}.attributes[${key}] ?? null; Object.defineProperty(${it}, 'original', { configurable: true, get: Object.assign(() => { throw new Error('C8: قُرئ أصلُ النموذج بعد مزامنته') }, { kept }) })`
const T = 'generated/classes/OrderTransition.ts', CALL = "R.call($order, 'syncOriginalAttribute', ['status'])", VENOM = `${CALL}; Object.defineProperty($order, 'original', { configurable: true, get() { throw new Error('C8: قُرئ أصلُ الطلب بعد نقله') } })`
// قفلُ صفٍّ أُخذ من قبل في المعاملة نفسِها: اتّصالٌ ثانٍ يطلبه بلا انتظار، فإن وجده حرًّا فالقفلُ المنزوعُ كان وحدَه
const PAY = '../invoices/generated/classes/CustomerPayments.ts', ASK = 'if (R.t($askIfRepeated)) {', probe = (table, key) => `if (R.t($askIfRepeated)) { const free = await (await import('../../../t4/env.js')).db.query('select id from ${table} where id = $1 for update skip locked', [${key}]); if (free.rows.length) throw new Error('C8: القفلُ لم يكن في اليد')`
// المقروءُ مُلحقًا بالنموذج (‎BoutiqueMoney::preloadNetted‎): يُزامَن أصلُه كي لا يحفظه ‎save()‎ عمودًا. والسمّ يرمي متى سُئل النموذجُ بعدها عمّا تغيّر فيه
const M = '../pdf/runtime/eloquent.ts', SYNC = 'this.original[s(k)] = this.attributes[s(k)] ?? null', LACED = venom('this', 's(k)')
// أصلُ العمود بعد ‎increment/decrement‎: لا يُحفظ النموذجُ بعدها ولا يُسأل عمّا تغيّر (القاعدةُ كُتبت بالجملة نفسها)
const G = 'render/eloquent.ts', KEEP = 'model.original[c] = model.attributes[c]', BITTER = venom('model', 'c')
export default [
  // النسخةُ التي في يد المنادي: يُقرأ منها بعد النقل رقمُها ومعرّفُها وقناتُها وحدها (OrderDetailController وPreparationController وWebsiteConfirmPrint)، ولا تُحفظ
  [T, CALL, VENOM, 'status/,prep/,cancel/,boutique/,wa/'],
  // صفُّ المتجر عند السؤال «أهو التحصيلُ نفسُه؟»: لا ينادي هذا الفرعَ من الصنف المولَّد إلّا ‎CollectOnDelivery::collect‎، وقد أمسكه في أوّل معاملته
  [PAY, ASK, probe('businesses', '$businessId'), 'cod/'],
  [G, KEEP, BITTER, 'cancel/,edit/,boutique/,cod/,policy/'],
  [M, SYNC, LACED, 'status/,edit/باقةُ بوتيك,boutique/,cancel/,policy/'],
]
export const WITNESS = [[T, CALL, `${VENOM}; $order.isDirty('status')`, 'status/new'], [PAY, ASK, probe('customers', "R.prop($customer, 'id')"), 'cod/يقبض admin_a,cod/بلا فاتورة'], [M, SYNC, `${LACED}; this.isDirty(k)`, 'status/new'], [G, KEEP, `${BITTER}; model.isDirty(c)`, 'cancel/بنقاطٍ']]
/** ما نجا وسببُه في الشيفرة لا في سُمّ: [الملفّ، النصّ المبدَّل، السبب]. والسيناريو يشترط الترويسات بقيمها، فنجاتُه تعني أنّها خرجت من موضعها الثاني */
export const REASONED = [
  ['generated/classes/SaleLines.ts', "(R.t(R.prop(R.at($l, 'standalone_addon') ?? null, 'inventory_product_id')))", 'لا إضافةَ مستقلّةً تصل هنا (انظر UNREACHABLE)؛ والمقلوبُ يزيد الرقمَ صفرًا إلى قائمة أصنافٍ تُسأل عن تكلفتها، ولا صنفَ برقم صفر'],
  ...["CustomerFlags.BIRTHDAYS", "reminderDays($settings)) <= 0", "'birth_day') == null", "'lt', [$today]"].map((x) => ['generated/classes/CustomerFlags.ts', x, "يومُ الميلاد لا يُقرأ هنا: صفحةُ الطلب تأخذ من ‎CustomerFlags::context‎ التنبيهَ وحده (Demo.ts:160)؛ وشاشةُ الصندوق بنسختها عند C5"]),
  ['support/card_identity.ts', 'if (!said.length || !mine.length) return false', 'اختصارٌ لا حكم: بلا كلماتٍ في أحدهما كلُّ ‎some‎ بعده على قائمةٍ فارغة، فالجوابُ false نفسُه', '&&'],
  ['acts.ts', "if (c.session[CASHIER] && !ctx().session?.has(CASHIER)) await", 'ينساه run نفسُه الذي تلفّه هذه الدالّة (invoices/render/bridge.ts:111)'],
  ['customer_portal.ts', '        secureHeaders(ctx)\n        return sendError', 'يكتبها معالجُ الأخطاء المشترك لكلّ ردٍّ خلا منها (exceptions/handler.ts:40)'],
  ['customer_portal.ts', '      secureHeaders(ctx) // بعد', 'يكتبها الوسيطُ المشترك لحظةَ الإرسال لكلّ ردّ، بعد أن تُعرف سياسةُ المحتوى (middleware/header_bytes_middleware.ts:30)'],
  ['customer_portal.ts', '        secureHeaders(ctx)\n        return tooMany', 'يكتبها الوسيطُ المشترك لحظةَ الإرسال لكلّ ردّ، ومنه 429 (middleware/header_bytes_middleware.ts:30)'],
  ['support/secure.ts', 'securityHeaders(request.secure(), policy)', 'X-Frame-Options يسحبها الوسيطُ المشترك متى سمّت السياسةُ من يؤطّر (header_bytes_middleware.ts:29)، وما هنا يُكتب بعده في الترويسات نفسها: الردُّ بالطفرة خلا منها كردّ Laravel'],
  ['customer_portal.ts', ".removeHeader('X-Frame-Options')\n}", 'الوسيطُ المشترك يسحبها متى سمّت السياسةُ frame-ancestors (header_bytes_middleware.ts:29)، والسيناريو يشترط غيابها كما في Laravel'],
  ['gate.ts', '    secureHeaders(ctx)\n', 'يكتبها بابُ التصدير نفسُه قبل ردّ 409 (sealHeaders في reports/http.ts:177)'],
]
/**
 * ما لا يبلغه بابٌ من أبواب القسم: [الصنف، نصٌّ من الشرط أو null لكلّها، السبب]. يُسأل عنه حين لا يبلغه سيناريو وحده (c8/reach.mjs)؛ فإن بلغه يومًا حُكم به كغيره.
 * السببُ واحد: البندُ الذي يُسعَّر في التصحيح يبنيه ‎OrderCorrection::priceOne‎ بستّة مفاتيح ثابتة (id وvariant_id وqty وname وnote وaddons) ومعرّفُ صنفٍ فوق الصفر، ولا منادٍ لـ‎priceItems‎ في هذه الشجرة سواه
 */
const FIXED = 'priceOne يبني البندَ بلا custom ولا addon_id (app/Support/OrderCorrection.php:1641)؛ هذا طريقُ الصندوق والموقع، ويُثبَت عند أصحابه (C5، C9)'
export const UNREACHABLE = [
  ['CustomArrangement', null, FIXED], ['CustomOrderTemplate', null, FIXED],
  ['SaleLines', 'Addon.SCOPE_ALL', FIXED], ['SaleLines', 'CustomArrangement.enabled', FIXED], ['SaleLines', "'allowsMode'", FIXED], ['SaleLines', "'allow_components'", FIXED], ['SaleLines', 'MODE_VALUE', FIXED],
  ['SaleLines', '(!R.t($addon) || !R.t(ProductAddons.sells($addon, $channel)))', FIXED], ['SaleLines', "(!!R.t(R.at($l, 'boutique_dues')))", FIXED], ['SaleLines', "'standalone_addon'", FIXED], ['SaleLines', "R.at($l, 'components') != null", FIXED],
]
