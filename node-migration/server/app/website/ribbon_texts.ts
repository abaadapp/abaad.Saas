/** C9 — RibbonTexts: نصوصُ متجر Ribbon بلغتيه (من ثوابت Laravel) */
import { K } from './constants.js'
export type Texts = Record<string, string>
export const texts = (lang: string): Texts => (lang === 'en' ? K.RibbonTexts.EN : K.RibbonTexts.AR)
