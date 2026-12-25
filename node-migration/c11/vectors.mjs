// C11 — الخدماتُ دالّةً دالّة أمام PHP نفسها بمتّجهاتٍ مولَّدة ببذرةٍ ثابتة.   node c11/vectors.mjs [نوع …] [--replay: نواتجُ PHP من التشغيل السابق]
//   C11_SRC=<مجلّد> يقرأ نسخةً مطفَّرة من server/app/purchases
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync, writeSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { mulberry32 } from '../auto/fn-lib.mjs'
import { samples } from './samples.mjs'
import { formats, formulas } from './samples_formats.mjs'
import { limits, named, TAILS, xlsFormulas, xlsxFormulas } from './samples_limits.mjs'
process.env.APP_KEY ??= 'c11'.padEnd(32, '0')
const POC = resolve(import.meta.dirname, '..'), OUT = resolve(POC, 'c11/results/vectors'); mkdirSync(OUT, { recursive: true })
const SRC = process.env.C11_SRC ?? resolve(POC, 'server/app/purchases'), REPLAY = process.argv.includes('--replay')
await import(pathToFileURL(createRequire(resolve(POC, 'server/package.json')).resolve('@poppinss/ts-exec')).href)
// بابُ C4 يقرأ مسارَ التطبيق عند الاستيراد: تطبيقٌ مُنشأٌ بلا إقلاع يكفيه
const { Ignitor } = await import(pathToFileURL(createRequire(resolve(POC, 'server/package.json')).resolve('@adonisjs/core')).href)
await new Ignitor(pathToFileURL(resolve(POC, 'server') + '/')).createApp('console').init()
const M = (f) => import(pathToFileURL(resolve(SRC, f)).href)
const [cell, totals, receipts, settlements, payments, mode, view, names, sheet, imports, theme, runtime, documents, ctx, attachment, plain] = await Promise.all(['support/sheet/cell.js', 'support/totals.js', 'support/goods_receipts.js', 'support/settlements.js', 'support/supplier_payments.js', 'support/bill_mode.js', 'support/bill_view.js', 'support/names.js', 'support/sheet.js', 'import.js', 'paper/theme.js', 'paper/runtime.js', 'paper/documents.js', 'ctx.js', 'support/attachment.js', 'support/plain_text.js'].map(M))
const { trans } = await import(pathToFileURL(resolve(POC, 'server/app/core/validation/translator.js')).href)
const { amount3, round3 } = await import(pathToFileURL(resolve(POC, 'server/app/t3/money.js')).href)
// بذرةٌ من اسم كلّ نوع: إضافةُ نوعٍ لا تبدّل غيره، وتشغيلُ نوعٍ وحده يعطي حالاتِه نفسَها
let next = mulberry32(20261223)
const r = () => next(), int = (n) => Math.floor(r() * n), pick = (a) => a[int(a.length)], times = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const money = (max = 200) => { const k = int(6); return k === 0 ? int(max) : k === 1 ? (int(max * 1000) / 1000) : k === 2 ? (int(max * 2000) + 1) / 2000 : k === 3 ? r() * max : k === 4 ? int(40) / 1000 : int(max * 100) / 100 }
const dec = (v) => Number(v).toFixed(3)
const maybe = (v, p = 0.3) => (r() < p ? null : v)
const day = () => `2026-${String(1 + int(12)).padStart(2, '0')}-${String(1 + int(28)).padStart(2, '0')}`
const orderItem = (id) => { const q = r() < 0.04 ? 0 : 1 + int(60), cost = money(50); return { id, product_id: maybe(1 + int(9), 0.2), cost: dec(cost), quantity: q, received_quantity: int(q + 1), discount: r() < 0.4 ? dec(r() < 0.1 ? 0 : q ? Math.min(cost * q, money(20)) : money(20)) : null } }
const noteLine = (id, items) => { const it = r() < 0.85 ? pick(items) : null; return { id, product_id: maybe(1 + int(9), 0.15), purchase_order_item_id: it?.id ?? null, quantity: dec(int(12)), cost: it ? dec(totals.netUnitCost(Number(it.cost), it.quantity, it.discount === null ? null : Number(it.discount))) : dec(money(50)) } }
const map = (items) => new Map(items.map((i) => [i.id, i]))
const bill = (i) => { const total = money(300); return { id: i + 1, total: dec(total), paid: dec(r() < 0.5 ? 0 : r() < 0.3 ? total : money(total || 1)), due_at: r() < 0.2 ? '2026-06-01' : maybe(day()), issued_at: r() < 0.3 ? '2026-05-01' : day(), approval_status: 'معتمد' } }
const words = ['Saadi', 'alsaadi', 'Balushi', 'Ahmed', 'al-khalid', 'Abdul', 'abd', 'Rahman', 'AlRashid', 'elhassan', 'abdulaziz', 'Omar', 'bin', 'X', '', '-', "O'mar", 'شركة', 'Farms', 'El', 'al', 'nour', 'Al-', 'aziz.', 'abdelkarim', 'ali3', 'سالم Ali', 'Xxahmed', 'Zyomar', 'abdel', 'abdal']
const colors = ['#fff', '#000000', '#E91E63', ' #0f766e ', '#ffeb3b', 'red', '', null, '#12345', '#ABCDEF']
const HEAD = ['الاسم', 'اسم المورد', 'Phone', 'رقم الجوال', 'البريد الإلكتروني', 'E-MAIL', 'مسؤول التواصل', 'ملاحظات', 'notes', 'شيء', '', null, 12, 1.5, true, 'Supplier Name', 'المورّد']
/** ساعةٌ مثبَّتةٌ على الجانبين (clock.mjs): تُقارَن حتى «now» */
const CLOCK = Boolean(process.env.C11_CLOCK)
const DATES = ['2026-12-20', '2026-1-5', '2026-12-20 10:20', '2026-12-20 10:20:30', '2026-12-20T22:30:00Z', '2026-12-20T01:00:00+09:00', '20-12-2026', '12/20/2026', 'tomorrow', 'yesterday noon', '3 December 2026', '@1790000000', '2026-12-20 10:00 PM', 'last monday', '2026-12-20T10:00:00.123456Z', '2026-12-20 EST', '2026-12-20 05:00 Europe/London', '1st January 2027', 'now']
/** صيغةٌ يعرفها PhpSpreadsheet ولا تُحسب في Node: تُعدّ وحدها ولا تُخفى */
const UNPORTED = '«غير محسوبة»', skipped = {}
/** صفوفُ ملفٍّ بنصوصها كما يقرؤها الاستيراد */
const texts = (b) => { try { return sheet.rows(b).map((r) => r.map((v) => (v === null || typeof v === 'boolean' ? v : imports.text(v)))) } catch (e) { return e instanceof sheet.TooLarge ? 'refused: ' + trans('ar', e.message, { rows: '50,000', cols: 100 }) : e instanceof sheet.Unreadable ? 'unreadable' + (process.env.C11_WHY ? ': ' + e.message : '') : 'threw ' + e.message } }
/** النوع: [الحالات، الدالّة، ما يُستثنى سببُه مكتوب] */
const KINDS = {
  compute: [() => times(4000, () => [times(int(6), () => ({ cost: money(), quantity: r() < 0.9 ? int(80) : money(5), ...(r() < 0.3 ? { discount: money(30) } : {}) })), r() < 0.3 ? 0 : money(60) - 5, r() < 0.3 ? 0 : money(30) - 3, pick([0, 5, 15, 7.5, 12.5, 33.333, -2, 0.005])]), (c) => totals.compute(...c)],
  line: [() => times(4000, () => ({ cost: pick([money(), String(money()), null]), quantity: pick([int(90), money(9), String(int(9))]), discount: pick([null, money(), -1, String(money(2))]) })), (c) => totals.line(c)],
  netUnitCost: [() => times(3000, () => [money(), pick([0, 1 + int(50), 1 + int(50)]), pick([null, 0, money(), money(3)])]), (c) => totals.netUnitCost(...c)],
  baseQuantity: [() => times(1500, () => [int(500), pick([null, 0, -1, money(30)])]), (c) => totals.baseQuantity(...c)],
  itemValue: [() => times(3000, () => [orderItem(1), int(70)]), (c) => receipts.itemValue(...c)],
  lineValue: [() => times(1500, () => { const items = times(1 + int(4), (i) => orderItem(i + 1)); return [items, times(1 + int(4), (i) => noteLine(i + 1, items))] }), (c) => c[1].map((l) => receipts.lineValue(l, map(c[0])))],
  received: [() => times(1500, () => times(int(6), (i) => orderItem(i + 1))), (c) => receipts.receivedValueBefore(c)],
  taxShares: [() => times(3000, () => { const items = times(1 + int(4), (i) => orderItem(i + 1)); return [dec(r() < 0.1 ? 0 : money(40)), items, times(1 + int(5), (i) => noteLine(i + 1, items)), r() < 0.08] }), (c) => Object.fromEntries(receipts.taxShares(Number(c[0]), c[3], map(c[1]), c[2]))],
  allocate: [() => times(2500, () => { const m = times(int(7), bill).sort(() => r() - 0.5); return [m, r() < 0.2 ? money(2000) : money(200)] }), (c) => { const a = settlements.allocate(c[0], c[1]); return a.left > 0.0005 ? trans('ar', 'المستحقّ القابل للسداد في هذه التسوية :v فقط', { v: amount3(round3(c[1] - a.left)) }) : Object.fromEntries(a.parts) }],
  lineKey: [() => times(200, () => [pick(['k', 'م', 'ab-'])
    .repeat(int(50)), int(999)]), (c) => settlements.lineKey(...c)],
  fingerprint: [() => times(1500, () => [int(99), int(9999), money(5000), pick(DATES.slice(0, 7)), pick(['cash', 'bank']), pick([null, 3, '7', ''])]), (c) => payments.fingerprint(c[0], c[1], c[2], ctx.parseDate(c[3]), c[4], c[5])],
  mode: [() => [null, '', 'x', '{}', '[]', '1', '"monthly"', '{"mode":"monthly"}', '{"mode":"direct","since":"2026-12-01T00:00:00+04:00"}', '{"mode":"direct","since":5}', '{"mode":"legacy"}', '{"mode":null,"since":"x"}', '["monthly"]'], (c) => mode.parseMode(c)],
  settlementState: [() => times(400, () => [pick(['مفتوحة', 'معتمدة', 'x']), { count: int(3), total: money(), paid: pick([0, money()]), due: pick([0, 0.0005, 0.0006, money()]) }]), (c) => settlements.stateOf(...c)],
  readyAt: [() => times(60, (i) => `${2024 + Math.floor(i / 12)}-${String(1 + (i % 12)).padStart(2, '0')}`), (c) => settlements.readyAt(c).toFormat("yyyy-MM-dd'T'HH:mm:ssZZ")],
  localName: [() => times(3000, () => ({ name: times(1 + int(3), () => pick(words)).join(pick([' ', '  ', '-'])), ...(r() < 0.6 ? { name_en: pick([null, '', ' ', 'Given', 'اسم']) } : {}), phone: '1' })), (c) => names.localName(c)],
  toArabic: [() => times(2000, () => times(int(5), () => pick(words)).join(pick([' ', '\u00a0', '-', ' - ']))), (c) => names.toArabic(c)],
  displayName: [() => times(400, () => ({ label: pick([null, '', '0', 'الجاري']), bank_name: pick([null, '', 'بنك']), iban: pick([null, '', 'OM12', 'OM000123456', '0']), account_name: pick([null, '', 'توفير', '0']) })).flatMap((c) => [c, { __en: c }]), (c, l) => payments.displayName({ __: (s) => trans(l, s) }, c)],
  blade: [() => {
    const V = [null, true, false, 0, 1, -3, 1.5, 0.1 + 0.2, 1 / 3, 1e20, 123456789.123456, '', '0', '0.0', ' ', '\t', 'a', ' 0 ', '5', '1e3', '5kg', '-2.50', 'س', '<b>&"\''], L = [[], {}, [0], ['a', '', 0, null, 'b'], { a: 1 }, { x: '', y: 'ب', z: 0 }], R = [[], [{ n: 'x', due: false }, { n: 'y', due: true }], [{ n: 'x', due: 0 }, { n: 'z', due: 1 }], [{ n: 'x' }], { k: { n: 'x', due: true } }]
    const shop = () => ({ name: pick(['', ' ', 'محل']), name_en: pick(['', 'Shop', null]), type: pick(['', 'ورد', '0']), city: pick(['', 'مسقط', null]), phone: pick(['', '9', ' ']), email: pick(['', 'a@b']), address: pick(['', 'ع']), logo: pick(['', '/storage/l.png', null]) })
    return [...['str', 'bool', 'num', 'int', 'filled', 'or', 'e'].flatMap((o) => V.filter((v) => o !== 'int' || v !== 1e20).map((v) => [o, v])), ...['bool', 'filled', 'count', 'values', 'entries', 'filter'].flatMap((o) => L.map((v) => [o, v])), ...['where', 'whereText', 'contains'].flatMap((o) => R.map((v) => [o, v])),
      ...[['', 'x', 'abc'], ['a', '$&', 'aba'], ['a', '', 'aba'], ['z', 'y', 'abc'], ['.', '-', 'a.b']].map((v) => ['replace', v]), ...['a\nb', 'a\r\nb', 'a\rb', 'a', '', 'س\nص\n'].map((s) => ['split', ['/\r\n|\r|\n/', s]]), ...['٥ سم', '12,5', 'س', ''].flatMap((s) => [['match', ['/^.\\s/u', s]], ['match', ['/^.$/u', s]], ['match', ['/[\\d][\\d.,]*/', s]]]), ['match', ['/^.$/u', '😀']], ['match', ['/^.u/', '😀u']],
      ...times(400, () => ['brand', [r() < 0.05 ? null : shop(), pick(['', ' ', 'OM1'])]])].flatMap((c) => [c, { __en: c }])
  }, (c, l) => { const t = runtime.runtime(l), [o, v] = c, C = t.fn.collect; switch (o) {
    case 'str': case 'bool': case 'num': case 'int': case 'e': return t[o](v)
    case 'filled': return t.fn.filled(v)
    case 'or': return t.or(v, 'بديل')
    case 'count': return t.fn.count(v)
    case 'values': return t.fn.array_values(v)
    case 'entries': return t.entries(v)
    case 'filter': return t.fn.array_filter(t.fn.array_values(v))
    case 'where': return C(v).firstWhere('due', true)?.n ?? null
    case 'whereText': return C(v).firstWhere('n', 'x')?.due ?? null
    case 'contains': return C(v).contains((i) => i.due ?? null)
    case 'replace': return t.fn.str_replace(...v)
    case 'split': return t.fn.preg_split(...v)
    case 'match': return t.fn.preg_match(...v)[0] ?? null
    default: return t.Paper.brand(...v)
  } }],
  state: [() => times(2500, () => [{ approval_status: pick(['ملغاة', 'مرفوض', 'معتمد', 'معتمد', 'معتمد', 'بانتظار الاعتماد']), total: dec(pick([10, 0, 5.001])), paid: dec(pick([0, 0, 10, 5, 5.001, 0.001])), due_at: pick([null, '2026-12-22', '2026-12-23', '2026-12-24']), purchase_nature: pick([null, 'stock', 'operating']) }, pick([null, '2026-11', '2026-12', '2027-01']), '2026-12-23 10:00:00']), (c) => view.stateOf(c[0], c[1], c[2].slice(0, 10))],
  pair: [() => ['الاسم', 'المورد', 'الهاتف', 'الإجمالي', 'لا ترجمةَ له', 'PDF', '', 'سند مورّد', 'أمر شراء'].flatMap((c) => [c, { __en: c }]), (c, l) => runtime.runtime(l).Paper.pair(c)],
  dirOf: [() => times(600, () => [pick(['', '123', 'شركة A', 'A شركة', '٤٥ abc', '— «', 'é', '12 ب', '\u200f1', null]), pick([null, 'ltr'])]).flatMap((c) => [c, { __en: c }]), (c, l) => runtime.runtime(l).Paper.dirOf(...c)],
  tokens: [() => colors.flatMap((a) => colors.map((b) => [a, b, pick([1, 0.9, 1.14])])).concat(times(600, () => ['#' + int(0x1000000).toString(16).padStart(6, '0'), '#' + int(0x1000000).toString(16).padStart(6, '0'), 1]), times(600, () => [...times(2, () => '#' + times(3, () => int(pick([13, 40, 256])).toString(16).padStart(2, '0')).join('')), 1])), (c) => theme.tokens({ primary: c[0], accent: c[1] }, c[2])],
  // بلا توقيعاتِ أنواعٍ أخرى (ARC بـ1a، وJXL بـff0a، وPCX بـ0a00، وPython بـ0d0a في الثالثة، وdBase بـ00؟؟0000): تلك لـsniffMime
  fileKind: [() => {
    const chars = [[97, 98, 32, 10, 13, 0xd8, 0xb3], [7, 8, 11, 12, 27, 0xe9, 128, 133], [0], [127], [1, 6, 14, 24, 31], [0x40, 0xc1, 0x15, 0x25, 0x16, 0x2f, 5, 0xe1, 0xff]], some = () => { const kinds = [chars[0], ...(r() < 0.5 ? [pick(chars)] : []), ...(r() < 0.3 ? [pick(chars)] : [])]; return Buffer.from(times(1 + int(9), () => pick(r() < 0.6 ? kinds[0] : pick(kinds)))) }
    const utf16 = () => { const le = r() < 0.5, b = Buffer.from('\ufeff' + times(int(5), () => pick(['a', 'س', '\n', ...(r() < 0.3 ? ['\x01', '\x7f', '\ufffe', '\0', '\ud83d'] : [])])).join(''), 'utf16le'); return Buffer.concat([le ? b : b.swap16(), Buffer.from(r() < 0.3 ? 'a' : '')]) }
    const utf32 = () => { const le = r() < 0.5, b = Buffer.concat(['\ufeff', ...times(int(4), () => pick(['a', '\n', 'س', '😀', ...(r() < 0.3 ? ['\x01', '\x7f'] : [])]))].map((c) => { const u = Buffer.alloc(4); le ? u.writeUInt32LE(c.codePointAt(0)) : u.writeUInt32BE(c.codePointAt(0)); return u })); return Buffer.concat([b, Buffer.from(r() < 0.3 ? 'a' : '')]) }
    const zeros = () => Buffer.concat([some(), Buffer.alloc(int(4))]), ebcdic = () => Buffer.from(times(1 + int(6), () => pick([...chars[5], 127, 0xc2, 0x81])))
    return [...times(2500, some), ...times(600, zeros), ...times(500, utf16), ...times(300, utf32), ...times(400, ebcdic), ...[65535, 65536, 65537, 70000].flatMap((n) => [Buffer.concat([Buffer.alloc(n, 97), Buffer.from([1])]), Buffer.concat([Buffer.alloc(n - 1, 97), Buffer.from([1, 97])])])].filter((b) => !(b[0] === 0xff && b[1] === 10) && !(b[0] === 10 && b[1] < 6) && !(b[2] === 13 && b[3] === 10) && !(b[0] === 0 && b[2] === 0 && b[3] === 0)).map((b) => b.toString('base64'))
  }, (c) => (plain.isText(Buffer.from(c, 'base64')) ? 'text/plain' : 'application/octet-stream')],
  // ‎(string) $float‎: الحدودُ حول 1e-5 و1e14 و1e15، والنصفُ التامّ في الخانة الخامسة عشرة زوجيًّا وفرديًّا، والصفران
  float14: [() => ['0', '-0', '1', '-1', '0.1', '-0.5', '1.5', '100', '12.30', '0.001', '0.0001', '0.00012', '0.00009', '0.0000999999999999999', '1e-5', '-1.25e-7', '99999999999999', '100000000000000', '123456789012345', '1e14', '1e15', '1e21', '-1e21', '1.5e300', '5e-324', '0.30000000000000004', '99999999999999.5',
    ...times(600, (i) => String((i % 2 ? 1 : -1) * (1e14 + int(8e14 / 10) * 10 + 5))), ...times(600, () => String(int(1e14) / 10 ** int(20))), ...times(300, () => String((int(8192) * 2 + 1) / 2 ** (1 + int(14)))), ...times(300, () => String((16384 * (1 + int(9)) + int(8192) * 2 + 1) / 16384)), ...times(300, (i) => `${i % 2 ? '' : '-'}${1e13 + int(9e12) * 10 + int(10)}.5`), ...times(100, () => `${int(9e12) + 1e12}.75`), ...times(300, () => `${1 + int(9)}.${int(1e13)}e${int(40) - 20}`)],
  (c) => cell.float14(Number(c))],
  quantity: [() => times(500, () => pick([int(99), money(), dec(money()), null, '5.000'])), (c) => documents.quantity(c)],
  detect: [() => times(2500, () => times(1 + int(6), () => pick(HEAD))), (c) => imports.detectColumns(c)],
  sheet: [() => samples(r).map((b) => b.toString('base64')), (c) => { try { return sheet.rows(Buffer.from(c, 'base64')) } catch (e) { return e instanceof sheet.TooLarge ? 'refused: ' + trans('ar', e.message, { rows: '50,000', cols: 100 }) : e instanceof sheet.Unreadable ? 'unreadable' : 'threw ' + e.message } }],
  formats: [() => formats(mulberry32(7)).map((b) => b.toString('base64')), (c) => texts(Buffer.from(c, 'base64'))],
  trailing: [() => { // صيغةٌ تنتهي بفاصلة: في وسائط دالّةٍ أو خارجها، تامّةً أو يسبقها خطأ
    const term = (d) => pick([() => pick(['1', '1.5', 'A1', 'A1:B2', '$A$1', '"a,b"', '"x"', 'TRUE', '#N/A', '{1,2}', 'اسم', 'abc', 'A:A', '-1', '+2', '5%', ' 7 ']), () => (d ? `(${list(d - 1)})` : '3'), () => (d ? `${pick(['SUM', 'sum'])}(${list(d - 1)})` : 'B2')])()
    const list = (d) => times(1 + int(3), () => times(1 + int(2), () => term(d)).join(pick(['+', '-', '*', '&', '=', '<>', '>=', '^']))).join(',')
    return [...['=,', '=,,', '=(,', '=SUM(,', '=SUM(1,,', '=(1),', '=1+,', '=*1,', '=)1,', '=SUM(1,)', '=1,2', '=;,', '=1;,', '=@1,', '=1,)', '=SUM((1,', '=(SUM(1,', '=SUM(1),', '=$,', '=1 2,', '=A1 B2,', '=(1)(2,', '="a"1,', '=PI(),', '=PI(,', '=1**2,', '=*,', '=1+*2,', '=1 (2),', '=5 SUM(1,', '=%,', '=1%%,', '=1<>,', '=(,(,', '=SUM((,', '=SUM(PI(),', '=(),', '=(1)+(),', '=( ),'], ...times(1500, () => '=' + list(int(3)) + pick(['', ...Array(5).fill(','), ', ', '),', '+(1,', '+SUM(1,', '+SUM((2,']))].map((v) => `"${v.replaceAll('"', '""')}",x\n`)
  }, (c) => texts(Buffer.from(c))],
  formulas: [() => formulas(mulberry32(11)), (c) => texts(Buffer.from(c))],
  columnDate: [() => [...DATES.filter((d) => CLOCK || !/now|monday/.test(d)), null, '20261220', 20261220, '1790000000', '2026-02-30', '2026-11-31', '2026-12-20 23:59:59', '2026-1-5 1:2:3', '2024-02-29', '0001-01-01', '9999-12-31', '2026-12-20 24:00:00', '2026-06-31 10:00:00'], (c) => ctx.columnDate(c), 'نسبيّةٌ إلى «الآن»'],
  parseDate: [() => DATES.filter((d) => CLOCK || !/now|monday|tomorrow|yesterday/.test(d)), (c) => { const d = ctx.parseDate(c); return [d.toFormat('yyyy-MM-dd'), d.toFormat('HH:mm:ss'), Math.floor(d.toSeconds())] }],
  limits: [() => limits().map((b) => b.toString('base64')), (c) => { const v = texts(Buffer.from(c, 'base64')); return Array.isArray(v) && v.length > 200 ? [v.length, v[0].length, v[0], v.slice(-3)] : v }],
  named: [() => named(TAILS).map((b) => b.toString('base64')), (c) => texts(Buffer.from(c, 'base64'))],
  xlsFormulas: [() => xlsFormulas(r).map((b) => b.toString('base64')), (c) => texts(Buffer.from(c, 'base64'))],
  xlsxFormulas: [() => xlsxFormulas(r).map((b) => b.toString('base64')), (c) => texts(Buffer.from(c, 'base64'))],
  detect8: [() => {
    const ftyp = (b, at = 4) => Buffer.concat([Buffer.alloc(at), Buffer.from('ftyp' + b), Buffer.alloc(12)]), png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
    return [...['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1', 'avif', 'avis', 'avic', 'isom', 'mp42', 'HEIC'].flatMap((b) => [ftyp(b), ftyp(b, 3), ftyp(b).subarray(0, 12), ftyp(b).subarray(0, 11)]), png, png.subarray(0, 8), png.subarray(0, 24), Buffer.from('ffd8ffe000104a464946', 'hex'), Buffer.from('ffd8', 'hex'), Buffer.from('ffd8ffdb', 'hex'), Buffer.from('RIFF\0\0\0\0WEBPVP8 '), Buffer.from('RIFF\0\0\0\0WAVE'),
      ...['%PDF-1.4\n', '%PDF-', '\n%PDF-1.7', ' %PDF-1.7', '\ufeff%PDF-1.4', 'x\n%PDF-1.4', 'a'.repeat(1000) + '%PDF-1.4', 'a'.repeat(2000) + '%PDF-1.4', '<html>%PDF-1.4', 'GIF89a', '<svg xmlns="http://www.w3.org/2000/svg"/>', '<!DOCTYPE html><p>', '<?xml version="1.0"?><x/>', '', 'x', '{"a":1}', 'BM', 'MZ', 'a'.repeat(9000) + '%PDF-1.4'].map((t) => Buffer.from(t)), ...named([' %PDF-1.4', ' \n%PDF-1.4\n', ',a\n%PDF-1.4,b\n', ',a\n%PDF-1.4,b', 'a'.repeat(300) + '%PDF-1.4'])].map((b) => b.toString('base64'))
  }, (c) => attachment.detect(Buffer.from(c, 'base64'))],
  disposition: [() => { const parts = ['فاتورة', ' ', 'a', 'é', 'ß', '٥', '%', '"', '\\', '/', ';', "'", '(1)', '😀', '商', 'لا', 'ؤ', 'ـ', '،', '\u200f', 'Ł', 'æ', '€', '–', 'َ', 'ی', 'گ', 'Ω', 'Ж', '\u00a0', '+', '*'], all = parts.flatMap((p) => [p + '.pdf', 'x' + p]); return [...all, ...times(1500, () => times(1 + int(6), () => pick(parts)).join('') + pick(['.pdf', '.png', '']))].map((n) => [pick(['inline', 'attachment']), n]) }, (c) => { try { return attachment.disposition(...c) } catch { return 'threw' } }],
}
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? (Object.keys(v).length ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : []) : v)
const want = process.argv.slice(2).filter((a) => !a.startsWith('--')), kinds = Object.entries(KINDS).filter(([k]) => !want.length || want.includes(k))
const built = kinds.map(([k, [make, fn]]) => { next = mulberry32([...k].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 20261223)); return [k, make(), fn] })
if (!REPLAY) { // ستّةٌ معًا: كلُّ نوعٍ عمليّةُ PHP
  const queue = [...built]
  await Promise.all(times(4, async () => { for (let j; (j = queue.shift()); ) await new Promise((ok, no) => {
    writeFileSync(resolve(OUT, j[0] + '.in'), j[1].map((c) => JSON.stringify(c)).join('\n') + '\n')
    const p = spawn('php', [resolve(POC, 'c11/oracle.php'), j[0], resolve(OUT, j[0] + '.in'), resolve(OUT, j[0] + '.out')]); let err = ''
    p.stderr.on('data', (d) => (err += d)); p.stdout.on('data', (d) => (err += d)); p.on('close', (s) => (s ? no(new Error(`${j[0]}: ${err.slice(0, 900)}`)) : ok()))
  }) }))
}
let beat = 0
/** نواتجُ PHP لنوعٍ، ودالّةٌ تقول أين يختلف TS عنها (حتى `most` فرقًا) */
const load = ([k, cases, fn]) => {
  if (!existsSync(resolve(OUT, k + '.out'))) throw new Error('لا نواتجَ لـ' + k)
  const out = readFileSync(resolve(OUT, k + '.out'), 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l)), want = out.map((o) => JSON.stringify(canon(o)))
  let known = null // أيُّ الحالات غيرُ محسوبةٍ أصلًا: طفرةٌ تبدّلها تُكشف
  return (most = Infinity) => {
    const bad = [], unported = new Set()
    for (let i = 0; i < cases.length && bad.length < most; i++) {
      if (most === 1 && Date.now() - beat > 1000) { beat = Date.now(); writeSync(1, '.\n') } // نبضةٌ لـmutate_vectors: بطيءٌ لا عالق
      const c = cases[i], en = c && typeof c === 'object' && '__en' in c, arg = en ? c.__en : c
      let got; try { got = fn(arg, en ? 'en' : 'ar') } catch (e) { got = 'threw ' + e.message }
      if (got === UNPORTED) { unported.add(i); if (known && !known.has(i)) bad.push({ args: arg, php: out[i], ts: got }); continue }
      if (known?.has(i)) { bad.push({ args: arg, php: out[i], ts: got }); continue }
      if (JSON.stringify(canon(JSON.parse(JSON.stringify(got ?? null)))) !== want[i]) bad.push({ args: arg, php: out[i], ts: got })
    }
    if (!known) { known = unported; if (unported.size) skipped[k] = unported.size }
    return bad
  }
}
// طورُ الطفرات (mutate_vectors.mjs): أرقامُها على المدخل، ولكلٍّ سطرٌ: «> رقم» قبلها، ثمّ حكمُها
if (process.argv.includes('--mutants')) {
  const g = globalThis, checks = built.map((b) => { const run = load(b); g.ON = 0; g.HITS.clear(); if (run().length) throw new Error('يختلف قبل الطفرات: ' + b[0]); return [b[0], run, new Set(g.HITS)] })
  g.M = (n) => g.ON === n // ما تبلغه كلُّ طفرةٍ عُرف: تسجيلُه في كلّ نداءٍ يبطئ خمسَ مرّات
  for (const m of JSON.parse(readFileSync(0, 'utf8'))) {
    writeSync(1, `> ${m}\n`)
    const on = checks.filter(([, , hits]) => hits.has(m)); g.ON = m
    const dead = on.find(([, run]) => run(1).length); g.ON = 0
    writeSync(1, `${m} ${dead ? 'killed ' + dead[0] : on.length ? 'survived' : 'untouched'}\n`)
  }
  process.exit(0)
}
let failed = 0, n = 0
for (const [k, cases, fn] of built) {
  const bad = load([k, cases, fn])()
  n += cases.length; if (bad.length) failed++
  for (const b of bad.slice(0, Number(process.env.C11_SHOW ?? 4))) console.log('   ✗', JSON.stringify(b.args).slice(0, process.env.C11_SHOW ? 6000 : 400), '\n     PHP', JSON.stringify(b.php)?.slice(0, 400), '\n     TS ', JSON.stringify(b.ts)?.slice(0, 400))
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c11] ${k} — ${cases.length} متّجهًا، ${bad.length} فرق${skipped[k] ? `، ${skipped[k]} صيغةٌ غير محسوبة` : ''}`)
}
console.log(`${failed ? 'FAIL' : 'PASS'}  [c11] المتّجهات — ${n} في ${built.length} دالّة، ${failed} مختلفة`)
process.exit(failed ? 1 : 0)
