/** C1 — Illuminate\Support\Arr وdata_get/data_set كما في Laravel 13، على PhpArray */
import { PhpArray, isArr, isObj, type PhpKey, type PhpValue } from './php.js'

export const MISSING = Symbol('missing')
type Maybe = PhpValue | typeof MISSING

/** Arr::get — ‎`key`‎ حرفيًّا أوّلًا ثمّ مقطّعًا بالنقطة */
export function get(array: PhpValue, key: string | null, dflt: Maybe = null): Maybe {
  if (!isArr(array)) return dflt
  if (key === null) return array
  if (array.has(key)) return array.get(key)!
  if (!key.includes('.')) return dflt
  let cur: PhpValue = array
  for (const seg of key.split('.')) {
    if (isArr(cur) && cur.has(seg)) cur = cur.get(seg)!
    else return dflt
  }
  return cur
}
export function has(array: PhpArray, keys: string | string[]): boolean {
  const ks = Array.isArray(keys) ? keys : [keys]
  if (array.size === 0 || ks.length === 0) return false
  return ks.every((k) => {
    if (array.has(k)) return true
    let cur: PhpValue = array
    for (const seg of k.split('.')) {
      if (isArr(cur) && cur.has(seg)) cur = cur.get(seg)!
      else return false
    }
    return true
  })
}
export const hasAny = (array: PhpArray, keys: string[]) =>
  array.size > 0 && keys.length > 0 && keys.some((k) => has(array, k))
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
  let cur = array
  while (parts.length > 1) {
    const next = cur.get(parts.shift()!)
    if (!isArr(next)) return
    cur = next
  }
  cur.delete(parts[0])
}
/** Arr::dot — المصفوفة الفارغة تبقى قيمةً */
export function dot(array: PhpArray): Map<string, PhpValue> {
  const out = new Map<string, PhpValue>()
  const walk = (a: PhpArray, prefix: string) => {
    for (const [k, v] of a.entries()) {
      if (isArr(v) && v.size > 0) walk(v, `${prefix}${k}.`)
      else out.set(`${prefix}${k}`, v)
    }
  }
  walk(array, '')
  return out
}
/** data_get بلا «*» في المسار (مفاتيح القواعد موسّعة قبل ندائها)؛ و«*» الباقية تُجمَع كما في Laravel */
export function dataGet(target: PhpValue, segments: string[], dflt: Maybe): Maybe {
  let cur = target
  for (let i = 0; i < segments.length; i++) {
    let seg = segments[i]
    if (seg === '*') {
      if (!isArr(cur)) return dflt
      const rest = segments.slice(i + 1)
      const items = cur.values().map((v) => {
        const r = dataGet(v, rest, null)
        return r === MISSING ? null : r
      })
      if (!rest.includes('*')) return PhpArray.list(items)
      const out = new PhpArray()
      for (const it of items)
        if (isArr(it))
          for (const [k, v] of it.entries()) typeof k === 'number' ? out.push(v) : out.set(k, v)
      return out
    }
    if (seg === '{first}' || seg === '{last}') {
      const ks: PhpKey[] = isArr(cur) ? cur.keys() : []
      seg = String((seg === '{first}' ? ks[0] : ks[ks.length - 1]) ?? '')
    } else if (seg === '\\*') seg = '*'
    else if (seg === '\\{first}') seg = '{first}'
    else if (seg === '\\{last}') seg = '{last}'
    if (isArr(cur) && cur.has(seg)) cur = cur.get(seg)!
    else return dflt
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
