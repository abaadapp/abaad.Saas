/** أتمتةُ أحداث واتساب — نصُّ الرسالة: ما يُقبل منه، وملؤُه بقيم الحدث، وصيغتُه قالبًا عند Meta */
import { createHash } from 'node:crypto'
import { EVENTS, type Lang, LIMITS, VARIABLES } from './catalog.js'

const NAMES = new Map(Object.entries(VARIABLES).flatMap(([key, v]) => v.tokens.map((t) => [t, key] as const)))
const TOKEN = /\{[^{}\n]{1,40}\}/gu
export type Problem = { text: string; replace?: Record<string, string | number> }

/** «{الاسم}» ← ‎{{1}}‎ بترتيب ورودها: قالبُ Meta لا يعرف أسماءنا */
export function compile(body: string): { body: string; variables: string[] } {
  const variables: string[] = []
  return { body: body.trim().replace(TOKEN, (t) => { const k = NAMES.get(t); if (!k) return t; variables.push(k); return `{{${variables.length}}}` }), variables }
}
/** أوّلُ ما يمنع هذا النصَّ أن يُنشر، أو null */
export function problem(body: string, event: string): Problem | null {
  const text = body.trim()
  if ([...text].length > LIMITS.body) return { text: 'النص أطول من :max حرف — قصّره.', replace: { max: LIMITS.body } }
  for (const [t] of text.matchAll(TOKEN)) {
    const key = NAMES.get(t)
    if (!key) return { text: 'لا نعرف المتغيّر :token — أدرجه من الأزرار.', replace: { token: t } }
    if (!EVENTS[event].variables.includes(key)) return { text: 'المتغيّر :token لا يتوفر في هذا الحدث.', replace: { token: t } }
  }
  const out = compile(text).body
  if (/[{}]/.test(out.replace(/\{\{\d+\}\}/g, ''))) return { text: 'في النص قوس { أو } لا نعرفه — احذفه أو أدرج المتغيّر من الأزرار.' }
  if (/^\{\{\d+\}\}/.test(out) || /\{\{\d+\}\}[\s\p{P}]*$/u.test(out)) return { text: 'لا يبدأ النص بمتغيّر ولا ينتهي به — واتساب يرفضه. أضف كلمة قبله وبعده.' }
  if (/\}\}\s*\{\{/.test(out)) return { text: 'بين كل متغيّرين كلمة على الأقل — واتساب يرفض تلاصقهما.' }
  return null
}
/** قيمةٌ واحدة: سطرٌ واحد بلا فراغاتٍ متتالية (شرطُ Meta لقيم القوالب)، ولا تُقرأ فيها أقواسٌ متغيّراتٍ من جديد */
export const clean = (v: unknown): string => String(v ?? '').replace(/\s+/gu, ' ').trim().slice(0, 500)
export type Values = Record<string, string>
/** متغيّرٌ بلا قيمة: لا تخرج رسالةٌ مبتورة. يعيد null فيُتخطّى الإرسال بسببه */
export function fill(body: string, values: Values): string | null {
  let whole = true
  const out = body.trim().replace(TOKEN, (t) => { const k = NAMES.get(t), v = k ? clean(values[k]) : ''; if (v === '') whole = false; return v })
  return whole ? out : null
}
export const uses = (body: string, key: string): boolean => compile(body).variables.includes(key)
/** القالبُ يتبدّل بتبدّل نصّه أو غرضه: ما اعتُمد لا يُرسل به نصٌّ آخر */
export const fingerprint = (body: string, purpose: string): string => createHash('sha256').update(`${purpose}\n${body.trim()}`).digest('hex').slice(0, 24)
export const META_LANGUAGE: Record<Lang, string> = { ar: 'ar', en: 'en_US' }
const FOOTER: Record<Lang, string> = { ar: 'لا تريد عروضنا؟ اضغط «إيقاف الرسائل»', en: 'No more offers? Tap “Stop messages”' }
const STOP: Record<Lang, string> = { ar: 'إيقاف الرسائل', en: 'Stop messages' }
/** حمولةُ القالب كما تُرسل للمراجعة. والتسويقيُّ معه زرُّ الإيقاف كقوالب الحملات */
export function template(name: string, body: string, lang: Lang, purpose: string, store: string): Record<string, unknown> {
  const c = compile(body), marketing = purpose === 'marketing'
  const example = c.variables.map((k) => (k === 'store' && store ? store : VARIABLES[k].sample[lang === 'en' ? 1 : 0]))
  return {
    name, language: META_LANGUAGE[lang], category: marketing ? 'MARKETING' : 'UTILITY', parameter_format: 'POSITIONAL',
    components: [
      { type: 'BODY', text: c.body, ...(example.length ? { example: { body_text: [example] } } : {}) },
      ...(marketing ? [{ type: 'FOOTER', text: FOOTER[lang] }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: STOP[lang] }] }] : []),
    ],
  }
}
