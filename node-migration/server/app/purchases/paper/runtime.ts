/** C11 — ما تحتاجه القوالبُ المولَّدة (views.ts) من PHP ومن أصناف المستندات: دوالُّ لغةٍ، وPaper وTheme وPaperSize، ومحيطُ Blade (الأقسام والحلقات والمكدّسات) */
import { trans } from '../../core/validation/translator.js'
import { float14 } from '../../t3/money.js'
import { roundN } from '../../t5/round.js'
import { ln } from '../../t5/shared.js'
import { phpTrim } from '../ctx.js'
import * as Theme from './theme.js'
import { VIEWS } from './views.js'

type Vars = Record<string, any>
const str = (v: unknown): string => (v === null || v === undefined || v === false ? '' : v === true ? '1' : typeof v === 'number' ? float14(v) : String(v))
const bool = (v: unknown): boolean =>
  !(v === null || v === undefined || v === false || v === '' || v === '0' || v === 0 || (Array.isArray(v) && !v.length) || (typeof v === 'object' && v !== null && !Array.isArray(v) && !Object.keys(v).length))
const num = (v: unknown): number => (typeof v === 'number' ? v : Number.parseFloat(str(v)) || 0)
const entities: Record<string, string> = { '&': '&amp;', '"': '&quot;', "'": '&#039;', '<': '&lt;', '>': '&gt;' }
const e = (v: unknown): string => str(v).replace(/[&"'<>]/g, (c) => entities[c])
/** filled(): النصُّ الذي كلُّه مسافاتٌ فارغ */
const filled = (v: unknown): boolean =>
  typeof v === 'number' || typeof v === 'boolean' ? true : typeof v === 'string' ? phpTrim(v) !== '' : bool(v)
class Collection {
  constructor(private readonly items: any[]) {}
  firstWhere = (key: string, value: unknown) => this.items.find((i) => (typeof value === 'boolean' ? bool(i?.[key]) === value : i?.[key] === value)) ?? null
  contains = (test: (item: any) => unknown) => this.items.some((i) => bool(test(i)))
}

const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/u
const LTR = /[A-Za-z\u00C0-\u024F]/u
const DIGIT = /[\u0660-\u0669\u06F0-\u06F9]/u
const paper = (locale: string) => {
  const rtl = () => locale !== 'en'
  return {
    rtl,
    /** اتّجاهُ أوّل حرفٍ ذي اتّجاه؛ والرقمُ محايد */
    dirOf(text: unknown, neutral: string | null = null): string {
      for (const c of str(text)) {
        if (DIGIT.test(c)) continue
        if (RTL.test(c)) return 'rtl'
        if (LTR.test(c)) return 'ltr'
      }
      return neutral ?? (rtl() ? 'rtl' : 'ltr')
    },
    /** التسميةُ بلغة الورقة وتحتها اللغةُ الأخرى */
    pair(key: string): [string, string] {
      const [first, second] = rtl() ? [trans('ar', key), trans('en', key)] : [trans('en', key), trans('ar', key)]
      return [first, first === second ? '' : second]
    },
    brand(business: Vars | null, vatNumber = '') {
      const get = (k: string) => phpTrim(str(business?.[k]))
      const t = (s: string) => trans(locale, s)
      const vat = phpTrim(vatNumber)
      const legal = vat !== '' ? [`${t('الرقم الضريبي')}: ${vat}`] : []
      const contact = [get('address'), get('phone') !== '' ? `${t('هاتف')}: ${get('phone')}` : '', get('email')].filter((l) => l !== '')
      const name = ln(locale, get('name'), get('name_en'))
      return {
        name: name !== '' ? name : t('نظام Abad POS'),
        sub: [get('type'), get('city')].filter(bool).join(' — '),
        logo: get('logo') !== '' ? get('logo') : null,
        lines: [...contact, ...legal],
        contact: contact.filter((l) => !legal.includes(l)),
        legal,
      }
    },
  }
}

export function runtime(locale: string) {
  return {
    str,
    bool,
    num,
    int: (v: unknown) => Math.trunc(num(v)),
    e,
    or: (a: unknown, b: unknown) => (bool(a) ? a : b),
    at: (base: any, key: string | number) => (base === null || base === undefined ? null : (base[key] ?? null)),
    entries: (v: any): [string | number, any][] => (Array.isArray(v) ? v.map((x, i) => [i, x]) : Object.entries(v ?? {})),
    Paper: paper(locale),
    Theme,
    PaperSize: Theme.PaperSize,
    fn: {
      __: (key: string) => trans(locale, key),
      array_filter: (a: any[], test?: (v: any) => unknown) => (a ?? []).filter((v) => bool(test ? test(v) : v)),
      array_merge: (...lists: any[][]) => lists.flat(),
      array_slice: (a: any[], from: number, length?: number) => a.slice(from, length === undefined ? undefined : from + length),
      array_values: (a: any) => (Array.isArray(a) ? a : Object.values(a ?? {})),
      ceil: (v: unknown) => Math.ceil(num(v)),
      collect: (a: any) => new Collection(Array.isArray(a) ? a : Object.values(a ?? {})),
      count: (a: any) => (Array.isArray(a) ? a.length : Object.keys(a ?? {}).length),
      filled,
      in_array: (v: unknown, a: unknown[]) => a.includes(v),
      is_string: (v: unknown) => typeof v === 'string',
      preg_match: (re: string, s: string) => regex(re).exec(s) ?? [],
      preg_split: (re: string, s: unknown) => str(s).split(regex(re)),
      round: (v: unknown, n = 0) => roundN(num(v), n),
      str_replace: (from: string, to: string, s: unknown) => (from === '' ? str(s) : str(s).replaceAll(from, () => to)),
      strip_tags: (s: string) => s.replace(/<[^>]*>/g, ''),
      trim: phpTrim,
    },
  }
}
const regex = (re: string) => new RegExp(re.slice(1, re.lastIndexOf('/')), re.slice(re.lastIndexOf('/') + 1).includes('u') ? 'u' : '')

/** ‎$__env‎: Illuminate\View\Factory */
class Env {
  private buffers: string[] = ['']
  private readonly sections: Record<string, string> = {}
  private readonly pushes: Record<string, string> = {}
  private readonly open: string[] = []
  private readonly loops: { count: number; index: number; iteration: number; first: boolean; last: boolean }[] = []
  constructor(private readonly rt: ReturnType<typeof runtime>) {}
  out(text: string) {
    this.buffers[this.buffers.length - 1] += text
  }
  private close = () => this.buffers.pop()!
  render(view: string, vars: Vars): string {
    this.buffers.push('')
    ;(VIEWS as Record<string, (env: Env, rt: unknown, v: Vars) => void>)[view](this, this.rt, vars)
    return this.close().replace(/^[ \t\n\r\0\x0B]+/, '')
  }
  make(view: string, data: Vars, vars: Vars = {}) {
    return { render: () => this.render(view, { ...vars, ...data }) }
  }
  startSection(name: string, content?: unknown) {
    if (content !== undefined) this.sections[name] ??= e(content)
    else {
      this.buffers.push('')
      this.open.push(name)
    }
  }
  stopSection() {
    this.sections[this.open.pop()!] ??= this.close()
  }
  yieldContent(name: string) {
    return this.sections[name] ?? ''
  }
  startPush(name: string) {
    this.buffers.push('')
    this.open.push(name)
  }
  stopPush() {
    const name = this.open.pop()!
    this.pushes[name] = (this.pushes[name] ?? '') + this.close()
  }
  yieldPushContent(name: string) {
    return this.pushes[name] ?? ''
  }
  addLoop(list: any) {
    this.loops.push({ count: this.rt.fn.count(list), index: -1, iteration: 0, first: false, last: false })
  }
  incrementLoopIndices() {
    const l = this.loops.at(-1)!
    l.index++
    l.iteration++
    l.first = l.iteration === 1
    l.last = l.iteration === l.count
  }
  getLastLoop() {
    return this.loops.at(-1) ?? null
  }
  popLoop() {
    this.loops.pop()
  }
}
const EASTERN = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'
/** Digits::western */
export const western = (s: string) => s.replace(/[٠-٩۰-۹]/g, (d) => String(EASTERN.indexOf(d) % 10))
export const draw = (view: string, locale: string, vars: Vars): string => western(new Env(runtime(locale)).render(view, vars))
