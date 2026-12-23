/** C9 — RibbonTexts: نصوصُ متجر Ribbon بلغتيه (من ثوابت Laravel) */
import { K } from './constants.js'
export type Texts = Record<string, string>
export const texts = (lang: string): Texts => (lang === 'en' ? K.RibbonTexts.EN : K.RibbonTexts.AR)
export const limitSays = (lang: string) => ({ qty: texts(lang).cartLimitQty.replaceAll(':max', String(K.WebCheckout.MAX_QTY)), lines: texts(lang).cartLimitLines.replaceAll(':max', String(K.WebCheckout.MAX_LINES)) })
export function doorSays(lang: string) { const t = texts(lang); return { 429: t.errBusy, 419: t.errStale, 401: t.errStale, 403: t.errStale, _: t.errServer } }
