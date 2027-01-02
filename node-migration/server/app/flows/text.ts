/** أتمتةُ أحداث واتساب — نصُّ الرسالة: ما يُقبل منه، وملؤُه بقيم الحدث، وصيغتُه قالبًا عند Meta */
import { createHash } from 'node:crypto'
import { EVENTS, type Lang, LIMITS, VARIABLES } from './catalog.js'
import { type Custom, SOURCES, variablesOf } from './sources.js'

type Variables = Record<string, { tokens: [string, string]; sample: [string, string] }>
/** ألفاظُ المتغيّرات المتاحة لأتمتةٍ بعينها: أحداثُ القائمة تعرف متغيّرات الحدث، و«اختر بنفسك» حقولَ قسمه */
export type Words = { names: Map<string, string>; all: Variables; allowed: Set<string> | null }
const words = (all: Variables, allowed: Set<string> | null): Words => ({ names: new Map(Object.entries(all).flatMap(([key, v]) => v.tokens.map((t) => [t, key] as const))), all, allowed })
const READY = words(VARIABLES, null)
export function wordsOf(event: string, conditions?: unknown): Words {
  if (event !== 'custom') return { ...READY, allowed: new Set(EVENTS[event]?.variables ?? []) }
  const { source, to } = conditions as Custom, { name, store, store_link } = VARIABLES
  return words({ ...(to === 'person' && SOURCES[source].person ? { name } : {}), store, store_link, ...variablesOf(source) }, null)
}
const TOKEN = /\{[^{}\n]{1,40}\}/gu
export type Problem = { text: string; replace?: Record<string, string | number> }

/** «{الاسم}» ← ‎{{1}}‎ بترتيب ورودها: قالبُ Meta لا يعرف أسماءنا */
export function compile(body: string, w: Words = READY): { body: string; variables: string[] } {
  const variables: string[] = []
  return { body: body.trim().replace(TOKEN, (t) => { const k = w.names.get(t); if (!k) return t; variables.push(k); return `{{${variables.length}}}` }), variables }
}
/** أوّلُ ما يمنع هذا النصَّ أن يُنشر، أو null */
export function problem(body: string, w: Words): Problem | null {
  const text = body.trim()
  if ([...text].length > LIMITS.body) return { text: 'النص أطول من :max حرف — قصّره.', replace: { max: LIMITS.body } }
  for (const [t] of text.matchAll(TOKEN)) {
    const key = w.names.get(t)
    if (!key) return { text: 'لا نعرف المتغيّر :token — أدرجه من الأزرار.', replace: { token: t } }
    if (w.allowed && !w.allowed.has(key)) return { text: 'المتغيّر :token لا يتوفر في هذا الحدث.', replace: { token: t } }
  }
  const out = compile(text, w).body
  if (/[{}]/.test(out.replace(/\{\{\d+\}\}/g, ''))) return { text: 'في النص قوس { أو } لا نعرفه — احذفه أو أدرج المتغيّر من الأزرار.' }
  if (/^\{\{\d+\}\}/.test(out) || /\{\{\d+\}\}[\s\p{P}]*$/u.test(out)) return { text: 'لا يبدأ النص بمتغيّر ولا ينتهي به — واتساب يرفضه. أضف كلمة قبله وبعده.' }
  if (/\}\}\s*\{\{/.test(out)) return { text: 'بين كل متغيّرين كلمة على الأقل — واتساب يرفض تلاصقهما.' }
  return null
}
/** قيمةٌ واحدة: سطرٌ واحد بلا فراغاتٍ متتالية (شرطُ Meta لقيم القوالب)، ولا تُقرأ فيها أقواسٌ متغيّراتٍ من جديد */
export const clean = (v: unknown): string => String(v ?? '').replace(/\s+/gu, ' ').trim().slice(0, 500)
export type Values = Record<string, string>
/** متغيّرٌ بلا قيمة: لا تخرج رسالةٌ مبتورة. يعيد null فيُتخطّى الإرسال بسببه */
export function fill(body: string, values: Values, w: Words = READY): string | null {
  let whole = true
  const out = body.trim().replace(TOKEN, (t) => { const k = w.names.get(t), v = k ? clean(values[k]) : ''; if (v === '') whole = false; return v })
  return whole ? out : null
}
/** القالبُ يتبدّل بتبدّل نصّه أو غرضه: ما اعتُمد لا يُرسل به نصٌّ آخر */
export const fingerprint = (body: string, purpose: string): string => createHash('sha256').update(`${purpose}\n${body.trim()}`).digest('hex').slice(0, 24)
export const META_LANGUAGE: Record<Lang, string> = { ar: 'ar', en: 'en_US' }
const FOOTER: Record<Lang, string> = { ar: 'لا تريد عروضنا؟ اضغط «إيقاف الرسائل»', en: 'No more offers? Tap “Stop messages”' }
const STOP: Record<Lang, string> = { ar: 'إيقاف الرسائل', en: 'Stop messages' }
/** حمولةُ القالب كما تُرسل للمراجعة. والتسويقيُّ معه زرُّ الإيقاف كقوالب الحملات */
export function template(name: string, body: string, lang: Lang, purpose: string, store: string, w: Words = READY): Record<string, unknown> {
  const c = compile(body, w), marketing = purpose === 'marketing'
  const example = c.variables.map((k) => (k === 'store' && store ? store : w.all[k].sample[lang === 'en' ? 1 : 0]))
  return {
    name, language: META_LANGUAGE[lang], category: marketing ? 'MARKETING' : 'UTILITY', parameter_format: 'POSITIONAL',
    components: [
      { type: 'BODY', text: c.body, ...(example.length ? { example: { body_text: [example] } } : {}) },
      ...(marketing ? [{ type: 'FOOTER', text: FOOTER[lang] }, { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: STOP[lang] }] }] : []),
    ],
  }
}
