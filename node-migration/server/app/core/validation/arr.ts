/** C1 — Illuminate\Support\Arr وdata_get/data_set كما في Laravel 13، على PhpArray */
import { PhpArray, PhpError, isArr, isObj, type PhpKey, type PhpValue } from './php.js'

export const MISSING = Symbol('missing')
type Maybe = PhpValue | typeof MISSING

/** يمشي المقاطع واحدًا واحدًا؛ MISSING عند أوّل غائب */
function walk(array: PhpValue, segments: string[]): Maybe {
  let cur = array
  for (const segment of segments) {
    if (!isArr(cur) || !cur.has(segment)) return MISSING
    cur = cur.get(segment)!
  }
  return cur
}
/** Arr::get — المفتاح حرفيًّا أوّلًا ثمّ مقطّعًا بالنقطة */
export function get(array: PhpArray, key: string, fallback: Maybe = null): Maybe {
  if (array.has(key)) return array.get(key)!
  const found = walk(array, key.split('.'))
  return found === MISSING ? fallback : found
}
export const has = (array: PhpArray, key: string) => get(array, key, MISSING) !== MISSING
export const hasAny = (array: PhpArray, keys: string[]) => keys.some((key) => has(array, key))
export function set(array: PhpArray, key: string, value: PhpValue): void {
  const keys = key.split('.')
  let cur = array
  for (const k of keys.slice(0, -1)) {
    let next = cur.get(k)
    if (!isArr(next)) {
      next = new PhpArray()
      cur.set(k, next)
    }
    cur = next as PhpArray
  }
  cur.set(keys[keys.length - 1], value)
}
export function forget(array: PhpArray, key: string): void {
  if (array.has(key)) return array.delete(key)
  const parts = key.split('.')
  const last = parts.pop()!
  const parent = walk(array, parts)
  if (isArr(parent as PhpValue)) (parent as PhpArray).delete(last)
}
/** Arr::dot — المصفوفة الفارغة تبقى قيمةً */
export function dot(array: PhpArray): Map<string, PhpValue> {
  const out = new Map<string, PhpValue>()
  const flatten = (a: PhpArray, prefix: string) => {
    for (const [k, v] of a.entries()) {
      if (isArr(v) && v.size > 0) flatten(v, `${prefix}${k}.`)
      else out.set(`${prefix}${k}`, v)
    }
  }
  flatten(array, '')
  return out
}
/**
 * data_get لمفتاحٍ وُسّعت نجماته. والمقطعان ‎{first}‎ و‎{last}‎ لهما معنًى خاصّ فيها
 * ولو جاءا مفتاحين من المدخل نفسه.
 */
export function dataGet(target: PhpArray, segments: string[]): Maybe {
  let cur: Maybe = target
  for (const segment of segments) {
    let at: PhpKey | undefined = segment
    if (segment === '{first}' || segment === '{last}') {
      if (cur === MISSING) return MISSING
      if (!isArr(cur) && !isObj(cur))
        throw new PhpError(
          'InvalidArgumentException',
          'Items cannot be represented by a scalar value.'
        )
      const keys = isArr(cur) ? cur.keys() : []
      at = segment === '{first}' ? keys[0] : keys.at(-1)
    }
    cur = walk(cur as PhpValue, [String(at ?? '')])
  }
  return cur
}
/** data_set(…, overwrite: true) — يعدّل في مكانه ويعيد الهدف (قد يصير مصفوفةً إن كان قيمةً مفردة) */
export function dataSet(target: PhpValue, segments: string[], value: PhpValue): PhpValue {
  const [seg, ...rest] = segments
  // كائن (ملفٌّ مرفوع): PHP يضع خاصّيّةً عليه ولا يصير مصفوفة، فلا مفتاح تحته
  if (isObj(target) && seg !== '*') return target
  if (seg === '*') {
    const t = isArr(target) ? target : new PhpArray()
    for (const k of t.keys()) t.set(k, rest.length ? dataSet(t.get(k)!, rest, value) : value)
    return t
  }
  const t = isArr(target) ? target : new PhpArray()
  if (rest.length)
    t.set(
      seg,
      dataSet(t.has(seg) ? t.get(seg)! : isArr(target) ? new PhpArray() : null, rest, value)
    )
  else t.set(seg, value)
  return t
}
