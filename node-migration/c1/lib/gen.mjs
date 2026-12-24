// مولّد متّجهات المواضع: لكلّ مجموعة قواعدٍ مجرودة — أساسٌ صالح، ثمّ كلّ حقلٍ بكلّ قيمةٍ تعنيه (حدودها، الغياب، الفراغ، الأنواع الخاطئة، الأرقام العربيّة…)، ثمّ خلائط عشوائيّة
import { V } from './codec.mjs'
import { FILES } from './fixtures.mjs'
const { PhpArray, PhpFloat, fromBytes, strGetcsv } = await V('php.ts')
const list = (...x) => PhpArray.list(x), map = (o) => PhpArray.of(Object.entries(o))
export class F { constructor(path, name = path, error = 0) { this.path = path; this.name = name; this.error = error } toCodec() { return { $file: { path: this.path, name: this.name, ...(this.error ? { error: this.error } : {}) } } } }
const flatRules = (n) => (n === null ? [] : typeof n === 'string' ? (/^(not_)?regex:/.test(n) ? [n] : n.split('|')) : Array.isArray(n) ? n.flatMap(flatRules) : n.db ? [n.db] : 'when' in n ? [...flatRules(n.rules), ...flatRules(n.else)] : n.closure ? [`{${n.closure}}`] : [`{${n.class.split('\\').pop()}}`])
const parse = (r) => { const i = r.indexOf(':'); return i < 0 ? [r, []] : [r.slice(0, i), /^(not_)?regex/.test(r) ? [r.slice(i + 1)] : strGetcsv(r.slice(i + 1))] }
const COMMON = [null, '', '   ', '0', '1', 'abc', 'نصّ عربيّ', '٥', ' 7 ', '1.5', '-1', '1e3', 'true', true, false, 0, 1, 1.5, new PhpFloat(3), list(), list('a'), map({ k: 'v' }), list(list('a')), new F('a.txt')]
const DATES = ['2026-12-23', '2026-12-22', '2026-12-24', '2026-02-30', '23/12/2026', '12/23/2026', 'tomorrow', 'today', 'yesterday', 'not a date', '2026-12-23 11:59', '2026-12-23T12:00', '2026-12', '2026', '1700000000', 20261223, 1700000000, '0000-00-00', '١٢/٢٣', 'now', '9999-12-31']
const MAILS = ['a@example.test', 'c1-990001@example.test', 'c1-990002@example.test', 'C1-990001@example.test', 'admin_a@poc.test', 'x@abaadapp.om', 'bad', 'a@b', 'a..b@c.d', 'محمد@متجر.عمان']
const PHONES = ['91234567', '92345678', '93456789', '+968 91234567', '٩١٢٣٤٥٦٧', '95555555', '9555555', '+971501234567', '501234567', '+91234567', '95-55 5555', '9555555a', '96892345678']
const IDS = ['990001', '990002', '990003', '990004', '990005', '990006', 990001, 990001.5, '999999999', '990001 ', '990001abc', ' 990001', '99999999999999999999']
const FILE = ['a.png', 'big.png', 'a.jpg', 'a.gif', 'a.bmp', 'a.webp', 'a.svg', 'a.heic', 'a.pdf', 'mid.pdf', 'huge.pdf', 'a.docx', 'a.xlsx', 'word.doc', 'book.xls', 'a.txt', 'a.csv', 'empty.png', 'a.zip'].map((f) => new F(f)).concat([new F('a.png', 'x.php'), new F('a.jpg', 'x.PNG'), new F('a.pdf', 'x'), new F('a.png', 'x.PhP '), new F('a.txt', 'x.jpg'), new F('a.csv', 'x.XLSX'), new F('a.jpg', 'up.jpg', 1), new F('a.jpg', 'up.jpg', 3)])
// محتوى غيرُ اسمه: ما ترفضه RealAttachment وما تقبله (صورةٌ بامتداد صورةٍ أخرى)
const DISGUISED = [['a.html', 'a.pdf'], ['a.svg', 'a.pdf'], ['a.svg', 'a.png'], ['x.svg', 'a.jpg'], ['a.pdf', 'a.png'], ['a.pdf', 'a.PDF'], ['a.png', 'a.pdf'], ['a.png', 'a.jpg'], ['a.jpg', 'a.webp'], ['a.webp', 'a.JPEG'], ['a.heic', 'a.png'], ['a.heic', 'a.pdf'], ['a.png', 'a.heic'], ['a.gif', 'a.png'], ['a.txt', 'a.pdf'], ['a.zip', 'a.pdf'], ['a.docx', 'a.pdf'], ['empty.png', 'a.pdf'], ['junk.pdf', 'a.pdf'], ['a.png', 'a'], ['huge.pdf', 'a.png']].filter(([f]) => FILES[f]).map(([f, n]) => new F(f, n))
const step = (s, d) => { const m = /^(-?\d+)(?:\.(\d+))?$/.exec(s ?? ''); if (!m) return []; const f = (m[2] ?? '').length, n = BigInt(m[1] + (m[2] ?? '')) * 10n + BigInt(d), neg = n < 0n, t = String(neg ? -n : n).padStart(f + 2, '0'); return [(neg ? '-' : '') + t.slice(0, -(f + 1)) + '.' + t.slice(-(f + 1))] }
/** طول النصّ المطلوب: لاتينيّ وعربيّ ورمزٌ خارج BMP */
const len = (n) => (n < 0 || n > 20000 ? [] : ['x'.repeat(n), 'ب'.repeat(n), n ? '👍' + 'ب'.repeat(n - 1) : ''])
export function pool(attr, node) {
  const rules = flatRules(node).map(parse), names = new Set(rules.map((r) => r[0])), out = [...COMMON]
  const numeric = ['integer', 'numeric', 'decimal'].some((x) => names.has(x)), array = names.has('array')
  for (const [r, p] of rules) {
    if (['min', 'max', 'size', 'gt', 'lte'].includes(r) && /^-?\d/.test(p[0] ?? '')) {
      const n = Number(p[0])
      if (numeric || names.has('nullable') || names.has('required')) out.push(p[0], ` ${p[0]} `, String(n + 1), String(n - 1), ...step(p[0], 1), ...step(p[0], -1), p[0].replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]), Number.isInteger(n) ? n : new PhpFloat(n), `${n}e0`, '1e1500', '1e999')
      if (!numeric && !array && n <= 5000) out.push(...len(n), ...len(n + 1), ...len(n - 1))
      if (array && Number.isInteger(n) && n >= 0 && n <= 60) out.push(PhpArray.list(Array(n).fill('a')), PhpArray.list(Array(n + 1).fill('a')))
    }
    if (r === 'in') out.push(...p, ...p.map((x) => `${x} `), ...p.map((x) => String(x).toUpperCase()), list(p[0]), list(p[0], 'nope'))
    if (r === 'not_in') out.push(...p)
    if (r === 'digits') out.push('123456', '12345', '1234567', 123456, '١٢٣٤٥٦', '12345a')
    if (r === 'integer' || r === 'numeric') out.push('5.0', '05', '+5', '.5', '5.', '9223372036854775808', '1,000', '1 000')
    if (r === 'decimal') out.push('1.234', '1.2345', '1.', '1.000', 1.234)
    if (['date', 'date_format', 'before', 'after', 'after_or_equal', 'before_or_equal'].includes(r)) out.push(...DATES)
    if (r === 'email' || r === '{PlatformEmailDomain}') out.push(...MAILS)
    if (r === 'exists') out.push(...IDS, list('990001', '990003'))
    if (r === 'unique') out.push('C1 Name 990001', 'C1 Name 990002', 'C1 Name 990003', 'c1 name 990001', 'C1CODE990001', 'C1SKU990001', 'C1SKU990002', 'C1BAR990001', 'c1cap990001', '990001', '990003', list('C1SKU990001'), 'fresh')
    if (r === 'regex' || r === 'not_regex') out.push('#a1B2c3', '#a1B2c3\n', 'link:5', 'intent:9', '2026-12', '2026-1', 'USD', 'usd', 'store.om', 'my_slug1', '12345', '00', '100%', 'a_b', "O'Neil", 'Muscat 5/2', '+968 9123-4567', '1, 2،3')
    if (['file', 'image', 'mimes', 'extensions'].includes(r)) out.push(...FILE)
    if (r === '{RealAttachment}') out.push(...DISGUISED)
    if (r === '{SafeLink}') out.push('/shop', '//evil.example', 'https://x.example', 'javascript:alert(1)', 'mailto:a@b.c')
    if (r === '{PrinterAddress}') out.push('192.168.1.50', '8.8.8.8', 'printer.local', 'fe80::1')
    if (r === '{Password}') out.push('Abcdef12', 'abcdefgh', '12345678', 'Ab1', 'كلمةسر١٢٣٤', 'ABCdef!@#', 'password1')
    if (r.startsWith('{App\\Support\\Customers')) out.push(...PHONES)
    if (r.startsWith('{App\\Support\\Boutiques') || r.includes('boutiqueRule')) out.push(...IDS)
    if (r === '{{inline}}') out.push('https://x.y', 'http://x.y', 'HTTPS://x', '{store_link}', '{رابط_المنتج}', 'https://a b', ...FILE, new F('huge.png'), new F('limit.png'))
    if (r === 'current_password') out.push('c1-Current-9', 'c1-current-9')
    if (r === 'confirmed') out.push('Abcdef12')
    if (r === 'json') out.push('{"a":1}', '[1', '"x"')
  }
  return out
}
const pick = (r, a) => a[Math.floor(r() * a.length)]
/** قيمةٌ يرجَّح قبولها */
export function good(attr, node, r) {
  const rules = flatRules(node).map(parse), g = (n) => rules.find((x) => x[0] === n)?.[1]
  const min = Number(g('min')?.[0] ?? 0), max = Number(g('max')?.[0] ?? 1e9)
  if (g('prohibited')) return undefined
  if (g('in')) return pick(r, g('in'))
  if (g('exists')) return '990001'
  if (g('accepted')) return pick(r, ['1', true, 'on'])
  if (g('declined')) return '0'
  if (g('boolean')) return pick(r, ['0', '1', true, false])
  if (g('image') || g('mimes') || g('extensions') || g('file')) return pick(r, [new F('a.png'), new F('a.jpg'), new F('a.xlsx')])
  if (g('date_format')) return '2026-12-24'
  if (g('date')) return pick(r, ['2026-12-23', '2026-12-25', '2027-01-01'])
  if (g('email')) return 'fresh@example.test'
  if (g('digits')) return '123456'
  if (g('integer') || g('numeric') || g('decimal')) return String(Math.max(min, Math.min(max, Math.ceil(Number(g('gt')?.[0] ?? 0) || 0) + 1)))
  if (g('array')) return undefined
  if (g('current_password')) return 'c1-Current-9'
  if (g('{Password}')) return 'Abcdef12!x'
  if (g('size')) return 'x'.repeat(Number(g('size')[0]))
  const rx = g('regex')?.[0] ?? ''
  if (rx) return pick(r, ['#a1b2c3', 'link:5', '2026-12', 'USD', 'store.om', 'slug1', '12345', '95555555'])
  if (rules.some((x) => x[0].startsWith('{App\\Support\\Customers'))) return '95555555'
  if (g('{SafeLink}')) return '/shop'
  if (g('{PrinterAddress}')) return '192.168.1.50'
  return 'نصّ صالح'.padEnd(Math.min(min, 300), 'x').slice(0, Math.max(1, Math.min(max, 300)))
}
const setAt = (root, path, v) => {
  if (v instanceof PhpArray) v = v.clone() // المجموعة مشتركة بين المتّجهات
  let cur = root
  path.forEach((k, i) => {
    if (i === path.length - 1) { if (v === undefined) cur.delete(k); else cur.set(k, v) } else { let n = cur.get(k); if (!(n instanceof PhpArray)) { n = new PhpArray(); cur.set(k, n) } cur = n }
  })
}
const concrete = (attr, r, n) => attr.split('.').map((s) => (s === '*' ? (r() < 0.93 ? Math.floor(r() * n) : pick(r, ['x', '5', 'a b'])) : s))
export function* vectors(rules, r, { scale = 1, mixes = 30 } = {}) {
  const N = 2
  const base = () => {
    const d = new PhpArray()
    for (const [a, n] of rules) {
      const v = good(a, n, r)
      const stars = a.split('*').length - 1
      if (stars === 0) { if (v === undefined) { if (flatRules(n).includes('array') && !rules.some(([b]) => b.startsWith(`${a}.`))) setAt(d, a.split('.'), new PhpArray()) } else setAt(d, a.split('.'), v) } else for (let i = 0; i < N ** stars; i++) { let k = i; if (v !== undefined) setAt(d, a.split('.').map((s) => { if (s !== '*') return s; const x = k % N; k = Math.floor(k / N); return x }), v) }
    }
    return d
  }
  // قيمٌ يذكرها حقلٌ آخر (required_if:type,x …) تُضاف إلى مجموعة الحقل المذكور
  const extra = new Map()
  for (const [, n] of rules) for (const s of flatRules(n)) { const [k, p] = parse(s); if (/_if$|_unless$|_if_/.test(k)) extra.set(p[0], [...(extra.get(p[0]) ?? []), ...p.slice(1), 'on', '1', '0']) }
  const pools = rules.map(([a, n]) => [a, [...pool(a, n), ...(extra.get(a) ?? [])]])
  yield base(); yield new PhpArray()
  yield PhpArray.of(rules.filter(([a]) => !a.includes('.')).map(([a]) => [a, null]))
  for (const [a, vals] of pools) {
    for (const v of [undefined, ...vals]) {
      if (scale < 1 && r() > scale) continue
      const d = base(); setAt(d, concrete(a, r, N), v); yield d
    }
    if (a.includes('*')) for (const v of [null, '', 'x', list(), list('x'), map({ q: '1' }), list(null), list(list())]) { const d = base(); setAt(d, a.split('.*')[0].split('.'), v); yield d }
  }
  for (let i = 0; i < Math.max(4, mixes * scale); i++) {
    const d = r() < 0.7 ? base() : new PhpArray()
    const n = 1 + Math.floor(r() * Math.min(6, pools.length + 1))
    for (let k = 0; k < n; k++) { const [a, vals] = pick(r, pools); setAt(d, concrete(a, r, r() < 0.1 ? 3 : N), r() < 0.15 ? undefined : pick(r, vals)) }
    if (r() < 0.1) d.set(pick(r, ['a.b', 'x*y', 'extra', '0']), 'v')
    yield d
  }
}
void fromBytes
