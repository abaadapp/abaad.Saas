/**
 * T12 — استعلام الطلب كما يراه PHP/Symfony/Laravel، بما فيه المصفوفات (`a[]=1`, `a[k][j]=2`):
 *   - Request::normalizeQueryString = HeaderUtils::parseQuery (اسم المفتاح الأساسيّ يبقى حرفيًّا، والأقواس تُفسَّر بمنطق parse_str) ثمّ ksort للمستوى الأعلى ثمّ http_build_query (RFC3986).
 *   - $request->query(): الحقيبة نفسها بعد TrimStrings وConvertEmptyStringsToNull (النصّ الفارغ null، ويُهمَل عند البناء) وبترتيب الإدخال.
 * «[» بلا «]» في أوّل مقطع يُعالَج كما يفعل PHP/Symfony؛ وبعد مقطعٍ سابق يُسجَّل عند المسار السابق (مقيس على Laravel). لا حالة تُرجِع null الآن؛ بقي التوقيع احتياطًا.
 */
import { rawurlencode } from '../t5/php.js'

export type Ent = [string, string | null | Ent[]]
const isInt = (k: string) => /^(0|-?[1-9]\d*)$/.test(k) && Math.abs(Number(k)) <= Number.MAX_SAFE_INTEGER
const dec = (s: string) => {
  try { return decodeURIComponent(s.replace(/\+/g, ' ')) } catch { return s.replace(/\+/g, ' ') }
}
const laravelTrim = (s: string) => s.replace(/^[\s\uFEFF\u200B\u200E]+|[\s\uFEFF\u200B\u200E]+$/gu, '')

function put(list: Ent[], path: string[], value: string) {
  // path عنصره '' يعني «أضف في النهاية»
  const [head, ...rest] = path
  let key = head
  if (key === '') {
    const ints = list.map((e) => e[0]).filter(isInt).map(Number)
    key = String(ints.length ? Math.max(...ints) + 1 : 0)
  }
  const at = list.findIndex((e) => e[0] === key)
  if (rest.length === 0) {
    if (at >= 0) list[at][1] = value
    else list.push([key, value])
    return
  }
  let child: Ent[]
  if (at >= 0 && Array.isArray(list[at][1])) child = list[at][1] as Ent[]
  else {
    child = []
    if (at >= 0) list[at][1] = child
    else list.push([key, child])
  }
  put(child, rest, value)
}

/** HeaderUtils::parseQuery + parse_str للأقواس. null = أقواس غير متوازنة (غير منقولة) */
export function parseQuery(raw: string, phpBag = false): Ent[] | null {
  const out: Ent[] = []
  for (const part of raw.replace(/^\?/, '').split('&')) {
    if (part === '') continue
    const i = part.indexOf('=')
    let k = dec(i < 0 ? part : part.slice(0, i)).replace(/\0.*$/s, '').replace(/^ +/, '')
    const v = i < 0 ? '' : dec(part.slice(i + 1)).replace(/\0.*$/s, '')
    const b = k.indexOf('[')
    // حقيبة $request->query() تأتي من $_GET: النقطة والمسافة في الاسم الأساسيّ تصيران «_»؛ أمّا العنوان المطبَّع (Symfony) فيُبقيهما
    const base = phpBag ? (b < 0 ? k : k.slice(0, b)).replace(/[. ]/g, '_') : b < 0 ? k : k.slice(0, b)
    if (base === '') continue
    const path: string[] = [base]
    let rest = b < 0 ? '' : k.slice(b)
    while (rest.startsWith('[')) {
      const close = rest.indexOf(']')
      if (close < 0) {
        // «[» بلا «]» أوّل مقطع: PHP يحوّله «_» في الاسم ويُبقي الباقي حرفيًّا؛ Symfony يعيده «[» (العنوان المطبَّع) وحقيبة $_GET تُبقيه «_»
        // بعد مقطعٍ مطابق: يُسجَّل الأمر عند المسار السابق ويُهمَل الباقي (مقيس على Laravel: a[b][c=1 ⇒ a[b]=1)
        if (path.length > 1) { rest = ''; break }
        path[0] = phpBag ? `${path[0]}_${rest.slice(1)}` : `${path[0]}[${rest.slice(1)}`
        rest = ''
        break
      }
      path.push(rest.slice(1, close))
      rest = rest.slice(close + 1)
    }
    put(out, path, v)
  }
  return out
}

/** TrimStrings + ConvertEmptyStringsToNull على كلّ المستويات */
export function clean(list: Ent[]): Ent[] {
  return list.map(([k, v]) => [k, Array.isArray(v) ? clean(v) : ((t) => (t === '' ? null : t))(laravelTrim(v as string))] as Ent)
}

function ksortCmp(a: string, b: string): number {
  const num = (s: string) => /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(s)
  if (isInt(a) && isInt(b)) return Number(a) - Number(b)
  if ((isInt(a) && num(b)) || (num(a) && isInt(b)) || (num(a) && num(b))) return Number(a) - Number(b)
  return Buffer.compare(Buffer.from(a), Buffer.from(b))
}

/** http_build_query(PHP_QUERY_RFC3986): null يُهمَل، والمصفوفات بأقواس مُرمَّزة */
export function buildQuery(list: Ent[], prefix: string | null = null, skipTop: string[] = []): string {
  const parts: string[] = []
  for (const [k, v] of list) {
    if (prefix === null && skipTop.includes(k)) continue
    const key = prefix === null ? rawurlencode(k) : `${prefix}%5B${rawurlencode(k)}%5D`
    if (v === null) continue
    if (Array.isArray(v)) {
      const inner = buildQuery(v, key)
      if (inner !== '') parts.push(inner)
    } else parts.push(`${key}=${rawurlencode(v)}`)
  }
  return parts.join('&')
}

/** Request::normalizeQueryString */
export function normalizeQs(raw: string): string | null {
  const list = parseQuery(raw)
  if (list === null) return null
  list.sort((x, y) => ksortCmp(x[0], y[0]))
  return buildQuery(list)
}

/** قيمة مفتاح علويّ بعد التنظيف: نصّ، أو null إن غاب/فرغ، أو 'array' إن كانت مصفوفة (Laravel يفشل عند (string) عليها ⇒ 500) */
export function scalarOf(list: Ent[], key: string): string | null | 'array' {
  const e = list.find((x) => x[0] === key)
  if (!e) return null
  return Array.isArray(e[1]) ? 'array' : e[1]
}

/** أوراق قيمة مفتاحٍ (مصفوفةً كانت أو لا) بالترتيب — كما يسطّحها Laravel في ارتباطات الاستعلام (Arr::flatten) */
export function leavesOf(list: Ent[], key: string): (string | null)[] {
  const e = list.find((x) => x[0] === key)
  if (!e) return []
  const out: (string | null)[] = []
  const walk = (v: string | null | Ent[]) => { if (Array.isArray(v)) v.forEach((x) => walk(x[1])); else out.push(v) }
  walk(e[1])
  return out
}

/** قيمة PHP للمدخل: مصفوفة مفاتيحها 0..n-1 بالترتيب ⇒ قائمة (JSON []) وإلّا كائن */
export function phpValue(v: string | null | Ent[]): any {
  if (!Array.isArray(v)) return v
  if (v.every(([k], i) => k === String(i))) return v.map(([, x]) => phpValue(x))
  return Object.fromEntries(v.map(([k, x]) => [k, phpValue(x)]))
}
