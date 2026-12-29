/**
 * C1 — ما يمرّ به المدخل في Laravel قبل المتحكّم، بترتيبه: تفسير PHP للأقواس، ثمّ TrimStrings، ثمّ ConvertEmptyStringsToNull (وسيطان عامّان)،
 * ثمّ NormalizeNumbers (وسيط web لأبعاد: أرقامٌ عربيّة ⇒ لاتينيّة في كلّ حقل، وفواصل الآلاف في حقول المال وحدها).
 */
import { dataSet } from './arr.js'
import { PhpArray, fromBytes, isArr, trim, validUtf8, type PhpValue } from './php.js'

/* ───── تفسير PHP لأسماء الحقول (php_register_variable_ex) ───── */
const MAX_NESTING = 64
const MAX_VARS = 1000
/** يضع `name=value` في المصفوفة كما يفعل PHP بـ‎$_POST/$_GET‎: `a[b][]`، و`a.b`⇒`a_b`، و`a[b` بلا إغلاق ⇒ `a_b` */
export function registerVariable(target: PhpArray, rawName: string, value: PhpValue): void {
  const name = rawName.split('\0')[0].replace(/^ +/, '')
  const br = name.indexOf('[')
  const base = (br < 0 ? name : name.slice(0, br)).replace(/[ .]/g, '_')
  if (base === '') return
  const path: Array<string | null> = [base]
  let i = br
  while (name[i] === '[') {
    if (path.length > MAX_NESTING) return target.delete(base)
    const start = i + 1
    const probe = /[ \t\n\r\v\f]/.test(name[start] ?? '') ? start + 1 : start
    if (name[probe] === ']') {
      path.push(null)
      i = probe + 1
      continue
    }
    const close = name.indexOf(']', probe)
    if (close < 0) {
      // قوسٌ لم يُغلق: في أوّل مقطعٍ يصير جزءًا من الاسم، وبعد مقطعٍ يُسجَّل عند ما سبقه
      if (path.length === 1) path[0] = `${base}_${name.slice(start).replace(/[ .[]/g, '_')}`
      break
    }
    path.push(name.slice(start, close))
    i = close + 1
  }
  let cur = target
  for (let k = 0; k < path.length - 1; k++) {
    const key = path[k]
    let next: PhpValue | undefined = key === null ? undefined : cur.get(key)
    if (!isArr(next)) {
      next = new PhpArray()
      if (key === null) cur.push(next)
      else cur.set(key, next)
    }
    cur = next as PhpArray
  }
  const leaf = path[path.length - 1]
  if (leaf === null) cur.push(value)
  else cur.set(leaf, value)
}
/** urldecode على البايتات: `%zz` تبقى كما هي، و`+` مسافة */
export function urldecode(s: string): string {
  if (!/[%+]/.test(s)) return s
  const b = Buffer.from(s.replace(/\+/g, ' '), 'utf8')
    .toString('latin1')
    .replace(/%([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(Number.parseInt(h, 16)))
  return fromBytes(Buffer.from(b, 'latin1'))
}
/** parse_str / جسم application/x-www-form-urlencoded / نصّ الاستعلام ⇒ مصفوفة PHP */
export function parseStr(raw: string): PhpArray {
  const out = new PhpArray()
  let n = 0
  for (const part of raw.split('&')) {
    if (part === '') continue
    if (++n > MAX_VARS) break
    const eq = part.indexOf('=')
    registerVariable(
      out,
      urldecode(eq < 0 ? part : part.slice(0, eq)),
      eq < 0 ? '' : urldecode(part.slice(eq + 1))
    )
  }
  return out
}

/* ───── TrimStrings + ConvertEmptyStringsToNull ───── */
// Str::trim: ‎\s‎ ليونيكود + INVISIBLE_CHARACTERS + ‎" \n\r\t\v\0"
const W =
  '\\s\\u0085\\t \\u00A0\\u00AD\\u034F\\u061C\\u115F\\u1160\\u17B4\\u17B5\\u180E\\u2000-\\u200F\\u202F\\u205F-\\u2065\\u206A-\\u206F\\u3000\\u2800\\u3164\\uFEFF\\uFFA0\\u{1D159}\\u{1D173}-\\u{1D17A}\\u{E0020}\\n\\r\\v\\0'
const HEAD = new RegExp(`^[${W}]+`, 'u')
const TAIL = new Set<string>()
const inW = new RegExp(`^[${W}]$`, 'u')
const isW = (c: string) => TAIL.has(c) || (inW.test(c) && (TAIL.add(c), true))
export function strTrim(s: string): string {
  if (!validUtf8(s)) return trim(s)
  s = s.replace(HEAD, '')
  // من الآخر حرفًا حرفًا: التعبير النمطيّ `[…]+$` تربيعيٌّ على نصٍّ طويلٍ فيه مسافات
  let e = s.length
  while (e > 0) {
    const lo = s.charCodeAt(e - 1)
    const w = lo >= 0xdc00 && lo <= 0xdfff && e > 1 ? 2 : 1
    if (!isW(s.slice(e - w, e))) break
    e -= w
  }
  return s.slice(0, e)
}
const NEVER_TRIM = new Set(['current_password', 'password', 'password_confirmation'])
/** الوسيطان معًا على حقيبة مدخلات؛ مفتاح الاستثناء بمساره الكامل (`user.password` يُقصّ) */
export function cleanBag(bag: PhpArray, prefix = ''): PhpArray {
  const out = new PhpArray()
  for (const [k, v] of bag.entries()) {
    const key = prefix + k
    if (isArr(v)) out.set(k, cleanBag(v, `${key}.`))
    else if (typeof v === 'string') {
      const t = NEVER_TRIM.has(key) ? v : strTrim(v)
      out.set(k, t === '' ? null : t)
    } else out.set(k, v)
  }
  return out
}

/* ───── NormalizeNumbers ───── */
const DIGITS: Record<string, string> = { '٫': '.', '٬': ',' }
for (let i = 0; i < 10; i++) {
  DIGITS[String.fromCharCode(0x660 + i)] = String(i)
  DIGITS[String.fromCharCode(0x6f0 + i)] = String(i)
}
/** App\Support\Numerals::toAscii */
export const toAscii = (s: string) => s.replace(/[٠-٩۰-۹٫٬]/g, (c) => DIGITS[c])
/** NormalizeNumbers::FIELDS — منسوخةٌ؛ يحرس تطابقها c1/parity (فحص constants) */
export const NUMBER_FIELDS = [
  'price',
  'cost',
  'amount',
  'discount',
  'tax',
  'total',
  'subtotal',
  'delivery_fee',
  'opening_balance',
  'monthly',
  'yearly',
  'monthly_price',
  'yearly_price',
  'semiannual',
  'semiannual_price',
  'setup_fee',
  'free_threshold',
  'fee',
  'paid',
  'unit_price',
  'balance',
  'sellable',
  'damaged',
  'addon_price',
  'min_order',
  'value',
  'salvage_value',
  'paid_now',
  'credit_limit',
  'tax_amount',
  'renewal_price',
  'paid_amount',
  'pay_amount',
  'gross',
  'net',
  'store_delivery_fee',
  'store_free_delivery_over',
  'store_gift_card_price',
  'salary',
  'basic_salary',
  'basic',
  'allowances',
  'deductions',
  'overtime',
  'vat_rate',
  'loyalty_earn_rate',
  'percent',
  'loyalty_redeem_value',
  'loyalty_redeem_percent',
  'loyalty_redeem_min_invoice',
  'loyalty_redeem_points',
  'loyalty_redeem_min',
  'loyalty_redeem_max_pct',
  'loyalty_redeem_max_amount',
  'redeem_discount',
  'expected_total',
  'wastage_percent',
  'threshold',
  'monthly_target',
  'commission_rate',
  'rate_percent',
  'ceiling',
  'quantity',
  'inventory_quantity',
  'supplier_discount',
  'shipping_cost',
  'units_per_purchase_unit',
  'tax_rate',
  'expected_value',
  'whatsapp_pack_price',
  'default_amount',
  'budget',
]
const FIELDS = new Set(NUMBER_FIELDS)
/** NormalizeNumbers::normalize */
export function normalizeNumber(orig: string): string {
  let v = trim(toAscii(orig))
  if (v === '') return v
  v = v.replaceAll('،', ',').replace(/[ \u00a0']/g, '')
  const dots = v.split('.').length - 1
  const commas = v.split(',').length - 1
  if (dots && commas)
    v =
      v.lastIndexOf(',') > v.lastIndexOf('.')
        ? v.replaceAll('.', '').replaceAll(',', '.')
        : v.replaceAll(',', '')
  else if (commas) v = v.replaceAll(',', commas === 1 ? '.' : '')
  else if (dots > 1) {
    const at = v.lastIndexOf('.')
    v = v.slice(0, at).replaceAll('.', '') + v.slice(at)
  }
  return /^-?\d+(\.\d+)?\n?$/.test(v) ? v : orig
}
const untouched = (key: string) => /password|secret|token/i.test(key)
/** وسيط NormalizeNumbers على كلّ أوراق المدخل */
export function normalizeNumbers(input: PhpArray): PhpArray {
  const out = new PhpArray()
  for (const [k, v] of input.entries()) {
    if (isArr(v)) out.set(k, normalizeNumbers(v))
    else if (typeof v === 'string' && v !== '' && !untouched(String(k))) {
      const a = toAscii(v)
      out.set(k, typeof k === 'string' && FIELDS.has(k) ? normalizeNumber(a) : a)
    } else out.set(k, v)
  }
  return out
}

/** array_replace_recursive($a, $b) */
export function replaceRecursive(a: PhpArray, b: PhpArray): PhpArray {
  const out = a.clone()
  for (const [k, v] of b.entries()) {
    const cur = out.get(k)
    out.set(k, isArr(v) && isArr(cur) ? replaceRecursive(cur, v) : v)
  }
  return out
}
export type RawInput = {
  method: string
  json?: boolean
  query?: PhpArray
  body?: PhpArray
  files?: PhpArray
}
/** Request::filterFiles: ما لم يُرفع فيه شيء يُحذف مفتاحُه، والباقي بمفاتيحه */
function filterFiles(files: PhpArray): PhpArray {
  const out = new PhpArray()
  for (const [k, v] of files.entries()) {
    const f = isArr(v) ? filterFiles(v) : v
    if (f !== null && !(isArr(f) && f.size === 0)) out.set(k, f)
  }
  return out
}
/**
 * ‎$request->all()‎ كما يراه المتحكّم: جسمُ الطلب (أو الاستعلام في GET/HEAD) منظَّفًا، ومعه مفاتيح الاستعلام التي لم ترد فيه، وفوقهما الملفّات، ثمّ الأرقام.
 * والوسيط يعيد الناتج بـ‎`$request->merge()`‎ التي تكتب بـdata_set: مفتاحُ JSON فيه نقطة («a.b») يبقى كما هو ويُكتب معه ‎a: {b: …}‎.
 */
export function requestAll({
  method,
  json = false,
  query = new PhpArray(),
  body = new PhpArray(),
  files = new PhpArray(),
}: RawInput): PhpArray {
  const q = cleanBag(query)
  const uploads = filterFiles(files)
  let source: PhpValue = !json && /^(GET|HEAD)$/i.test(method) ? q.clone() : cleanBag(body)
  const all = (): PhpArray => {
    const o = (source as PhpArray).clone()
    for (const [k, v] of q.entries()) if (!o.has(k)) o.set(k, v)
    return replaceRecursive(o, uploads)
  }
  for (const [k, v] of normalizeNumbers(all()).entries())
    source = dataSet(source, String(k).split('.'), v)
  return all()
}
