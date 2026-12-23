// C8 — متّجهاتُ الخدمات النقيّة: PHP أوّلًا ثمّ TypeScript (auto/fn-parity.mjs::runSpec)
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const at = (f) => `../server/app/orders/support/${f}`
const NAMES = Object.entries(JSON.parse(readFileSync(resolve(import.meta.dirname, '../../server/app/orders/names.ts'), 'utf8').replace(/^[\s\S]*?= /, '')))
const pick = (r, list) => list[Math.floor(r() * list.length)]
const latin = (r) => pick(r, NAMES)[0], arabic = (r) => pick(r, NAMES)[1]
const digits = (r, n) => Array.from({ length: n }, () => Math.floor(r() * 10)).join('')
const east = (s) => s.replace(/\d/g, (d) => String.fromCharCode(0x660 + Number(d)))
const CASE = [(s) => s, (s) => s.toUpperCase(), (s) => s[0]?.toUpperCase() + s.slice(1)]
const PREFIX = ['', '', '', 'al', 'al-', 'Al ', 'el', 'abdul', 'abdul ', 'abdel', 'abd', 'abd al-', 'bin ', 'ال', 'بن ', 'أبو ', 'عبد ']
const SPACES = [' ', '  ', '-', '\t', ' - ', '\u00a0']
const word = (r) => pick(r, PREFIX) + pick(r, CASE)(r() < 0.6 ? latin(r) : r() < 0.7 ? arabic(r) : pick(r, ['zzz', 'x', '٣', "o'neil", 'émile', 'مُحَمَّد', 'الـــعلي', '']))
const name = (r) => Array.from({ length: 1 + Math.floor(r() * 3) }, () => word(r)).join(pick(r, SPACES))
const phone = (r) => pick(r, ['', '', '+', '00', '+968', '00968', '968', '+971', '+290', '+676']) + digits(r, pick(r, [3, 7, 8, 8, 8, 9, 10, 12, 15, 16]))
const spoil = (r, s) => pick(r, [(x) => x, east, (x) => x.replace(/(\d{4})/, '$1 '), (x) => x.replace(/(\d{3})/, '$1-'), (x) => ` ${x} `, (x) => `\u200f${x}`, (x) => x + pick(r, ['a', '.', ')', '/', 'م']), (x) => `(${x}`])(s)
const FIXED = ['', ' ', '+', '()', '91234567', '٩١٢٣٤٥٦٧', '۹۱۲۳۴۵۶۷', '+96891234567', '0096891234567', '96891234567', '968912345678', '+29012345', '+67612345', '+12345678', '+0123456789', '00', 'abc', '9123456', '912345678', '\u00a091234567', '9123\u20094567', '-91234567']
const phones = function* (r, extra) { for (const s of FIXED) yield [s, ...extra(r)]; for (let i = 0; i < 6000; i++) yield [spoil(r, phone(r)), ...extra(r)] }
export default [
  { name: 'c8.phone.problem', php: 'App\\Support\\CustomerPhone::problem', ts: [at('customer_phone.js'), 'problem'], vectors: (r) => phones(r, () => []) },
  { name: 'c8.phone.status', php: 'App\\Support\\CustomerPhone::status', ts: [at('customer_phone.js'), 'status'], vectors: (r) => phones(r, () => [pick(r, [null, '', '91234567', '12']), pick(r, [null, 'عميل نقدي', ' عميل نقدي ', 'سالم'])]) },
  { name: 'c8.names.toArabic', php: 'App\\Support\\NameTransliterator::toArabic', ts: [at('card_identity.js'), 'toArabic'], vectors: function* (r) { for (const [n] of NAMES) yield [n]; for (let i = 0; i < 6000; i++) yield [name(r)] } },
  { name: 'c8.card.reveals', php: 'App\\Support\\Store\\CardIdentity::reveals', ts: [at('card_identity.js'), 'reveals'], vectors: function* (r) {
    for (let i = 0; i < 12000; i++) {
      const who = name(r), num = phone(r), to = r() < 0.4 ? name(r) : ''
      const said = pick(r, [() => who, () => who.split(/\s/)[0], () => name(r), () => spoil(r, num), () => num.slice(-8), () => num.slice(-6), () => '', () => to])()
      yield [`${pick(r, ['', 'كلّ عام وأنتم بخير ', 'With love, '])}${said}${pick(r, ['', ' 🌷', '.', '\n'])}`, who, num, to]
    }
  } },
]
