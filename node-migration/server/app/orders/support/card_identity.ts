/** C8 — Store\CardIdentity::reveals وNameTransliterator::toArabic: هل تكشف رسالةُ البطاقة اسمَ مُرسِلٍ طلب إخفاءه أو رقمَه؟ */
import { lower } from '../../core/validation/php.js'
import { NAMES } from '../names.js'
import { western } from './customer_phone.js'

// ───── NameTransliterator ─────
const PREFIXES: [string, string][] = [
  ['abdul', 'عبدال'],
  ['abdel', 'عبدال'],
  ['abdal', 'عبدال'],
  ['al', 'ال'],
  ['el', 'ال'],
]
const chars = (s: string) => [...s]
const bare = (value: string) => (value.startsWith('ال') ? chars(value).slice(2).join('') : value)
function glued(key: string): string | null {
  for (const [latin, arabic] of PREFIXES) {
    const rest = NAMES[key.slice(latin.length)]
    if (key.startsWith(latin) && key.length > latin.length && rest) return arabic + bare(rest)
  }
  return null
}
export const isLatin = (s: string): boolean => /[a-zA-Z]/.test(s) && !/[\u0600-\u06FF]/.test(s)
export function toArabic(name: string): string | null {
  const out: string[] = []
  let prefix = ''
  for (const part of name.split(/[\s-]+/u)) {
    const key = part.replace(/[^a-zA-Z]/g, '').toLowerCase()
    if (key === '') continue
    if (key === 'al' || key === 'el') prefix = 'ال'
    else if (key === 'abdul' || key === 'abd') prefix = 'عبدال'
    else {
      const known = Object.hasOwn(NAMES, key) ? NAMES[key] : null
      const word = known ? prefix + (prefix ? bare(known) : known) : prefix ? null : glued(key)
      if (word === null) return null
      out.push(word)
      prefix = ''
    }
  }
  return out.length && prefix === '' ? out.join(' ') : null
}

// ───── CardIdentity ─────
const PARTICLES = [
  ...['al', 'el', 'bin', 'ben', 'bint', 'ibn', 'abu', 'abo', 'umm', 'om', 'abd', 'abdul'],
  ...['بن', 'بنت', 'ابن', 'ابو', 'ام', 'عبد'],
]
const FROM = 'أإآٱىئؤةáàâäãéèêëíìîïóòôöõúùûüçñ'
const TO = 'ااااييوهaaaaaeeeeiiiiooooouuuucn'
const FOLD = new Map(chars(FROM).map((c, i) => [c, TO[i]]))
const normalise = (text: string): string =>
  chars(lower(text).replace(/[\u064B-\u065F\u0670\u0640\u200C\u200D]/g, ''))
    .map((c) => FOLD.get(c) ?? c)
    .join('')
/** كلماتُ النصّ، وكلُّ كلمةٍ بصورها: كما هي، وبالعربيّة إن كانت لاتينيّة، وبلا «ال» */
function words(text: string): string[][] {
  return normalise(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => {
      const forms = [word]
      const arabic = isLatin(word) ? toArabic(word) : null
      if (arabic !== null) forms.push(normalise(arabic))
      for (const f of [...forms])
        for (const article of ['al', 'el', 'ال'])
          if (f.startsWith(article) && chars(f).length - 2 >= 3)
            forms.push(chars(f).slice(2).join(''))
      return [...new Set(forms)]
    })
}
const meet = (a: string[], b: string[]) => a.some((x) => b.includes(x))
function hasName(message: string, name: string, recipient: string): boolean {
  const said = words(message)
  const mine = words(name)
  if (!said.length || !mine.length) return false
  const together = (i: number) => mine.every((forms, k) => i + k < said.length && meet(said[i + k], forms))
  if (mine.length >= 2 && said.some((_, i) => together(i))) return true
  const theirs = words(recipient).flat()
  return mine.some((all) => {
    const forms = all.filter((f) => chars(f).length >= 3 && !PARTICLES.includes(f))
    return !meet(forms, theirs) && said.some((word) => meet(forms, word))
  })
}
const DIGIT = '[0-9\u0660-\u0669\u06F0-\u06F9]'
const RUN = new RegExp(`${DIGIT}(?:[\\s\\-().\\/]*${DIGIT}){6,}`, 'gu')
const digitsOf = (s: string) => western(s).replace(/[^0-9]+/g, '')
function hasPhone(message: string, phone: string): boolean {
  const digits = digitsOf(phone)
  if (digits.length < 7) return false
  return (message.match(RUN) ?? []).some((run) => digitsOf(run).includes(digits.slice(-8)))
}
export const reveals = (message: string, name: string, phone: string, recipient = ''): boolean =>
  message.trim() !== '' && (hasPhone(message, phone) || hasName(message, name, recipient))
