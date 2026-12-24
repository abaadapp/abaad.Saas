/**
 * T5A — __() والقاموس المشترك `translations`: lang/en.json كما هو، يُجهَّز بخطوة البناء `scripts/prepare-lang.mjs` إلى server/lang/en.json
 * ويدخل حزمة البناء (metaFiles) فيجاور الشيفرة في التطوير والإنتاج: `../../lang/en.json` من app/t5/ (أو build/app/t5/). لا يعتمد على t5/data المولَّد.
 * ABAAD_LANG_FILE يتجاوز المسار. غيابه يُسقط الإقلاع (assertLang) ولا يُنتظر أوّل طلب إنجليزيّ.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

let cache: Record<string, string> | null = null
export const langFile = process.env.ABAAD_LANG_FILE ?? resolve(import.meta.dirname, '../../lang/en.json')
const dict = () => (cache ??= JSON.parse(readFileSync(langFile, 'utf8')))
/** يُنادى عند الإقلاع: ملفّ الترجمة الإنجليزيّة غائب ⇒ فشل واضح الآن لا 500 عند أوّل صفحة */
export function assertLang() {
  if (!existsSync(langFile)) throw new Error(`ملفّ الترجمة غائب: ${langFile} — شغّل node scripts/prepare-lang.mjs قبل البناء (انظر README)`)
  if (Object.keys(dict()).length < 1000) throw new Error(`ملفّ الترجمة مبتور: ${langFile}`)
}

/** __($key) — بالإنجليزيّة من القاموس، وبالعربيّة المفتاح نفسه */
export const tr = (locale: string, key: string): string => (locale === 'en' ? (dict()[key] ?? key) : key)
/** خاصّيّة `translations` المشتركة: القاموس كلّه بالإنجليزيّة، وnull بالعربيّة */
export const translations = (locale: string) => (locale === 'en' ? dict() : null)
