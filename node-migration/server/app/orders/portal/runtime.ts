/** C8 — مكتبةُ صفحتَي البوّابة المولَّدتين: ما عند C9 (‎website/front/runtime‎)، والكعكةُ كائنًا يحمله الردّ، و‎@csrf‎ */
import * as base from '../../website/front/runtime/index.js'
import { Redirect } from '../../website/front/runtime/ext.js'
import { Response } from '../../website/front/runtime/facades.js'
export * from '../../website/front/runtime/index.js'

const { R } = base
/** ‎Symfony Cookie‎ كما تُبنى هنا: ‎until‎ ثوانٍ، و1 محوٌ لها */
export type Cookie = { name: string; value: string; until: number; path: string; secure: boolean }
const made = (name: any, value: any, until: number, path: any, secure: any): Cookie => ({ name: R.s(name), value: R.s(value), until, path: R.s(path), secure: R.t(secure) })
export const Cookie = {
  SAMESITE_LAX: 'lax',
  create: (name: any, value: any, until: any, path: any, _domain: any, secure: any, ..._rest: any[]): Cookie =>
    made(name, value, typeof until === 'number' ? until : Number(R.call(until, 'getTimestamp', [])), path, secure),
}
export const CookieJar = {
  make: (name: any, value: any, minutes: any, path: any, _domain: any, secure: any, ..._rest: any[]): Cookie =>
    made(name, value, Math.floor(Date.now() / 1000) + Number(minutes) * 60, path, secure),
}
/** ما حمله الردُّ من كعكات: يكتبها البابُ بتعميته */
export const jars = new WeakMap<object, Cookie[]>()
for (const Reply of [Response, Redirect])
  Object.assign(Reply.prototype, {
    withCookie(this: any, cookie: Cookie) {
      // الصنفان مشتركان مع C9، وصفحتاه للبوّابة تقرآن `jar`: كعكتُه (صنفُ Cookie في ext.ts) تُترك له وإلّا لا تُكتب
      if (cookie instanceof base.Cookie) this.jar.push(cookie)
      else jars.set(this, [...(jars.get(this) ?? []), cookie])
      return this
    },
  })
/** ‎Carbon::hasFormat($v, 'Y-m-d')‎ وحدها ما يُسأل */
export const Carbon: any = Object.assign(base.Carbon, {
  hasFormat(value: any, format: any): boolean {
    if (R.s(format) !== 'Y-m-d') throw new Error('hasFormat')
    const text = R.s(value)
    return /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(text)
  },
})
/** ‎Js::from‎ بأعلامه (‎REQUIRED_FLAGS‎ ومنها العربيّةُ كما هي)؛ ونسخةُ المكتبة تُهرّبها. ولا يُعطى هنا إلّا نصٌّ أو مصفوفة */
const FLAGS = 15 | 256
export const Js = {
  from: (x: any) => {
    const inner = (text: any) => base.F.json_encode(text, FLAGS).slice(1, -1)
    return new base.HtmlString(typeof x === 'string' ? `'${inner(x)}'` : `JSON.parse('${inner(base.F.json_encode(x, FLAGS))}')`)
  },
}
/** ‎SiteTexts::__invoke‎: كائنٌ يُنادى كما يُنادى ‎Closure‎، ويُقرأ مفتاحًا كمصفوفة نصوص المتجر */
export const Invokable = {
  of: (x: any): any => Object.assign((key: any, given: any = R.l()) => x.__invoke(key, given), { offsetGet: (k: any) => x.offsetGet(k), offsetExists: (k: any) => x.offsetExists(k) }),
}
export const F = {
  ...base.F,
  csrf_field: () => `<input type="hidden" name="_token" value="${base.F.e(base.F.csrf_token())}" autocomplete="off">`,
} as typeof base.F
