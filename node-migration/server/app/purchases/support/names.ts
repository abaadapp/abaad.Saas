/** C11 — LocalName وNameTransliterator: الاسمُ المكتوب باللاتينيّة يُحفظ بالعربيّة إن عُرفت كلُّ كلماته */
import { K } from '../constants.js'
import { phpTrim } from '../ctx.js'

const MAP = K.NAME_MAP as Record<string, string>
const known = (key: string): string | null => (Object.hasOwn(MAP, key) ? MAP[key] : null)
/** «ال» مرّةً واحدة حين يحملها السابقُ والاسمُ معًا */
const join = (prefix: string, name: string) => prefix + (prefix.endsWith('ال') && name.startsWith('ال') ? name.slice(2) : name)
const GLUED: [string, string][] = [
  ['abdul', 'عبدال'],
  ['abdel', 'عبدال'],
  ['abdal', 'عبدال'],
  ['al', 'ال'],
  ['el', 'ال'],
]
export const isLatin = (s: string): boolean => /[a-zA-Z]/.test(s) && !/[\u0600-\u06FF]/.test(s)

export function toArabic(name: string): string | null {
  const out: string[] = []
  let prefix = ''
  // ‎\s‎ بعلامة u في PCRE: مسافاتُ Unicode معها
  for (const token of phpTrim(name).split(/[\s\u0085\u180E]+/u))
    for (const part of token.split('-')) {
      const key = part.replace(/[^a-zA-Z]/g, '').toLowerCase()
      if (key === '') continue
      if (key === 'al' || key === 'el') prefix = 'ال'
      else if (key === 'abdul' || key === 'abd') prefix = 'عبدال'
      else {
        const word = known(key)
        const found = word !== null ? join(prefix, word) : prefix === '' ? glued(key) : null
        if (found === null) return null
        out.push(found)
        prefix = ''
      }
    }
  return !out.length || prefix !== '' ? null : phpTrim(out.join(' '))
}
function glued(key: string): string | null {
  for (const [latin, arabic] of GLUED) {
    const rest = key.startsWith(latin) && key.length > latin.length ? known(key.slice(latin.length)) : null
    if (rest !== null) return join(arabic, rest)
  }
  return null
}

export function localName<T extends Record<string, any>>(data: T): T {
  const input = phpTrim(data.name)
  if (input === '') return data
  const manual = phpTrim(data.name_en)
  return isLatin(input)
    ? { ...data, name: toArabic(input) ?? input, name_en: manual !== '' ? manual : input }
    : { ...data, name: input, name_en: manual !== '' ? manual : null }
}
