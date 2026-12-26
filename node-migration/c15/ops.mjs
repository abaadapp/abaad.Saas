// C15 — العمليّات نفسها على شيفرة Node (تقابل c15/ops.php)
// صنفان باسمٍ واحد: ملفُّ الثاني يحمل مجلّدَه
const FILE = { 'Platform\\PlatformPaper': 'PlatformPaper', 'RibbonPortal\\Paper': 'RibbonPortal_Paper' }
const G = '../server/app/pdf/generated/classes/'
const load = async (n) => (await import(`${G}${n}.ts`))[n]
await import('../server/app/pdf/generated/models.ts')
const { R, F } = await import('../server/app/pdf/runtime/index.ts')
const [PdfController, DocumentRenderer, DocumentPaper] = await Promise.all(['PdfController', 'DocumentRenderer', 'DocumentPaper'].map(load))
const M = Object.fromEntries(await Promise.all(['Order', 'CustomerInvoice', 'PurchaseOrder', 'GoodsReceiptNote', 'SupplierInvoice', 'CustomerCreditNote', 'CustomerDebitNote', 'CustomerPayment', 'Quotation'].map(async (n) => [n, await load(n)])))
const js = (x) => (x === undefined ? null : R.fromJs(x))
const doc = (type, model, f) => async (v) => { const r = await M[model].query().findOrFail(v.id); return DocumentRenderer.generic(v.bid, type, await DocumentPaper[f](r), js(v.tpl), r) }
const WATCH = ['activity_logs', 'document_links', 'platform_attachments', 'platform_documents', 'signup_request_documents', 'invoices']
const { ctx } = await import('../server/app/pdf/runtime/ctx.ts')
const snap = async () => { const o = {}; for (const t of WATCH) o[t] = new Map((await ctx().db.query(`select to_jsonb(t)::text as j, id from ${t} t${t === 'activity_logs' ? ' order by id desc limit 3' : ' order by id'}`)).rows.map((r) => [Number(r.id), r.j])); return o }
const HS = ['content-type', 'content-disposition', 'cache-control', 'x-robots-tag', 'location', 'content-security-policy', 'x-content-type-options']
const { execFileSync } = await import('node:child_process'), { writeFileSync, unlinkSync } = await import('node:fs')
/** بقارئٍ مستقلّ (unzip) لا بكاتبه نفسِه */
function unzipped(b) { const f = `/tmp/c15-${process.pid}.zip`; writeFileSync(f, b); try { return 'zip:' + execFileSync('unzip', ['-Z1', f]).toString().trim().split('\n').map((n) => `\n== ${n}\n${execFileSync('unzip', ['-p', f, n.replace(/[[\]*?]/g, '\\$&')], { maxBuffer: 1e8 })}`).join('') } finally { unlinkSync(f) } }
async function act(v) {
  const was = await snap(), r = ctx().request, name = v.c.split('\\').pop()
  Object.assign(r.cookies, v.cookies ?? {}); Object.assign(r.params, v.params ?? {})
  const args = await Promise.all((v.args ?? []).map(async (a) => (a?.$req ? r : a?.$model ? (await load(a.$model)).query().findOrFail(a.id) : a)))
  let res = await new (await load(v.as ?? name))()[v.m](...args)
  if (res?.name && res.render) res = { getStatusCode: () => 200, getContent: () => res.html, html: await res.render() }
  const h = Object.fromEntries(HS.map((k) => [k, res.headers?.get(k) ?? null]).filter(([, x]) => x)), now = await snap(), db = []
  for (const t of WATCH) for (const [id, j] of now[t]) { const old = was[t].get(id); if (old === j) continue; const a = JSON.parse(j); if (old === undefined) { if (t === 'activity_logs' && was[t].size && id < Math.max(...was[t].keys())) continue; delete a.id; db.push([t, 'new', Object.fromEntries(Object.entries(a).sort(([x], [y]) => (x < y ? -1 : 1)))]) } else { const b = JSON.parse(old); db.push([t, id, Object.fromEntries(Object.entries(a).filter(([k, x]) => JSON.stringify(x) !== JSON.stringify(b[k])))]) } }
  const body = res.getContent()
  const raw = body?.render ? await body.render() : body, text = Buffer.isBuffer(raw) && raw.subarray(0, 4).toString('latin1') === 'PK\x03\x04' ? unzipped(raw) : Buffer.isBuffer(raw) && !raw.equals(Buffer.from(raw.toString())) ? 'bin:' + raw.length : R.s(raw).toString()
  return { status: res.getStatusCode(), headers: h, body: text, jobs: (r.drawn ?? []).map((j) => (j.kind === 'sheet' ? { kind: 'sheet', html: j.html, w: j.preset.width, h: j.preset.height, top: j.preset.top, side: j.preset.side, landscape: j.landscape, header: j.header, context: j.context, locale: j.locale } : { kind: 'strip', html: j.html, widthMm: j.widthMm, locale: j.locale })), db }
}
const { setEngine } = await import('../server/app/pdf/native/pdf.ts')
setEngine(async (j) => { (ctx().request.drawn ??= []).push(j); return Buffer.from('%PDF-') }, (await import('../server/app/pdf/engine/merge.ts')).mergePdf)
const { BigInteger, Carbon } = await import('../server/app/pdf/runtime/index.ts')
const { classOf } = await import('../server/app/pdf/runtime/eloquent.ts')
const { Collection: COLL } = await import('../server/app/pdf/runtime/collection.ts')
const { DB } = await import('../server/app/pdf/runtime/index.ts')
const fill = (c, x) => { const m = new (classOf('App\\Models\\' + c))(); m.forceFill(R.fromJs(x)); return m }
const arg = async (a) => !a || typeof a !== 'object' ? a : a.$req ? ctx().request : a.$new ? fill(a.$new, a.attrs ?? {}) : a.$news ? new COLL(R.l(...a.rows.map((x) => fill(a.$news, x)))) : a.$scope ? (await load('PreparationScope')).of(await classOf('App\\Models\\User').query().find(a.$scope[0]), a.$scope[1]) : a.$table ? DB.table(a.$table)
  : a.$model ? await (async () => { const m = await classOf('App\\Models\\' + a.$model).query().withoutGlobalScopes().findOrFail(a.id); if (a.with) await m.load(R.l(...a.with)); return m })() : a.$big ? BigInteger.of(a.$big) : a.$date ? Carbon.parse(a.$date) : a.$obj ? R.StdClass.of(a.$obj) : a.$rows ? new COLL(R.l(...a.$rows.map((r) => R.StdClass.of(r)))) : a.$query ? classOf('App\\Models\\' + a.$query).query() : a.$period ? (await load('ReportingPeriod'))[a.$period[0]](...a.$period.slice(1).map((x) => R.fromJs(x))) : a.$items ? await classOf('App\\Models\\' + a.$items).query().whereIn('id', R.fromJs(a.ids)).orderBy('id').get() : R.fromJs(a)
const bag = (o) => R.m(...Object.entries(o))
/** كما في flat من ops.php: المحفوظُ برقمه، وغيرُ المحفوظ بحقوله كلِّها */
const flat = (x) => x === undefined ? null : x?.constructor?.name === 'ReportingPeriod' ? R.fromJs({ period: [x.fromDate(), x.toDate(), String(x.label())] }) : x?.constructor?.name === 'PreparationScope' ? R.m(['scope', flat(x.allowed)]) : (typeof x === 'string' || Buffer.isBuffer(x)) && x.toString('latin1').startsWith('%PDF') ? 'pdf' : x && (typeof x.wrap === 'function' || (Object.getPrototypeOf(x) === Object.prototype && !Object.keys(x).length)) ? 'PostgresGrammar' : x?.getStatusCode ? R.m(['status', x.getStatusCode()], ['cd', x.headers.get('Content-Disposition')], ['body', flat(String(x.getContent()))]) : x instanceof BigInteger ? 'big ' + x : x instanceof Carbon ? x.format('Y-m-d H:i:s') : x?.attributes && x.getKey ? !x.exists ? flat(R.m(['new', x.constructor.phpName ?? x.constructor.fqcn.split('\\').pop()], ['attributes', bag(x.attributes)], ['relations', bag(Object.fromEntries(x.rel))])) : `${x.constructor.phpName ?? x.constructor.fqcn.split('\\').pop()}#${x.getKey() ?? ''}` : x instanceof R.PArr ? (() => { const o = new R.PArr(); for (const [k, v] of x) o.set(k, flat(v)); return o })() : x?.all && x.a instanceof R.PArr ? flat(x.a) : x
export const ops = {
  fn: async (v) => {
    const out = []
    for (const [c, m, args, on] of v.calls) {
      if (c === '$sql') { out.push(R.l(...(await ctx().db.query(m)).rows.map((r) => r.x))); continue }
      const K = await load(c.includes('\\') ? FILE[c] ?? c.split('\\').pop() : c), a = await Promise.all(args.map(arg))
      try { let x = await (typeof K[m] === 'function' ? K[m](...a) : m.startsWith('scope') || c.startsWith('Http') ? new K()[m](...a) : (await arg(on))[m](...a)); if (x?.constructor?.name === 'Builder') x = await x.reorder().orderBy('id').pluck('id'); out.push(flat(x)) } catch (e) { if (e.code || !e.kind) throw e; out.push(R.fromJs({ throws: e.kind.split('\\').pop(), message: String(e.message) })) }
    }
    return R.fromJs(out)
  },
  act,
  portal: async (v) => (await load('RibbonPortal_Paper')).html(await M[v.model].query().with('items').findOrFail(v.id)),
  sale: async (v) => PdfController.saleHtml(v.bid, await M.Order.query().with('items').findOrFail(v.id)),
  thermal: async (v) => PdfController.saleHtml(v.bid, await M.Order.query().with('items.addons').findOrFail(v.id), true),
  invoice: async (v) => PdfController.customerInvoiceHtml(v.bid, await M.CustomerInvoice.query().with('items').findOrFail(v.id)),
  preview: async (v) => DocumentRenderer.preview(v.bid, v.type, js(v.tpl), v.thermal ?? false),
  delivery: doc('delivery', 'Order', 'forDelivery'),
  purchase: doc('purchase', 'PurchaseOrder', 'forPurchase'),
  grn: doc('grn', 'GoodsReceiptNote', 'forGrn'),
  supplier_invoice: doc('supplier_invoice', 'SupplierInvoice', 'forSupplierInvoice'),
  credit_note: doc('credit_note', 'CustomerCreditNote', 'forCreditNote'),
  debit_note: doc('credit_note', 'CustomerDebitNote', 'forDebitNote'),
  customer_receipt: doc('customer_receipt', 'CustomerPayment', 'forCustomerReceipt'),
  quotation: doc('quotation', 'Quotation', 'forQuotation'),
  delivery_strip: async (v) => DocumentRenderer.deliveryStrip(v.bid, await M.Order.query().findOrFail(v.id), v.width ?? 80),
}
export { R, F }
