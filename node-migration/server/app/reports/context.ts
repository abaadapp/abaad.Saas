/** C2 — سياق القراءة: من يقرأ، ومتى، وبأيّ لغة، وبأيّ سقف. ما هو في Laravel حالةٌ عامّة (auth، now، getLocale، $cap) يُمرَّر هنا صراحةً. */
import type { LaravelUser } from '../t4/session.js'
import { run, type Db, type Frag, type Row } from './sql.js'
import { filled, t, type Locale, type T } from './php.js'
import { C } from './constants.js'
import { lexicon } from './lexicon.js'

export type Ctx = {
  db: Db
  bid: number
  locale: Locale
  user: LaravelUser | null
  now: T
  cap: number | null
}
export const q = (c: Ctx, f: Frag): Promise<Row[]> => run(c.db, f)
export const one = async (c: Ctx, f: Frag): Promise<Row> =>
  await run(c.db, f).then((found) => found[0])
/** السقفُ كما يُكتب في LIMIT (PHP_INT_MAX بلا سقف) */
export const capSql = (c: Ctx) => String(c.cap ?? '9223372036854775807')
export const capNum = (c: Ctx) => c.cap ?? Infinity
/** ساعةُ التطبيق الآن، ساذجةً */
export const appNow = (): T => Math.floor(Date.now() / 1000) * 1000 + 4 * 3600 * 1000

/** Demo::ln */
export const ln = (l: Locale, ar: string | null, en: string | null | undefined): string =>
  l === 'en' && filled(en) ? en : String(ar ?? '')
/** Demo::customerLabel */
export const customerLabel = (l: Locale, name: string | null): string =>
  name === null || name === '' || name === 'عميل نقدي' ? t(l, 'عميل نقدي') : name
/** CategoryName::display */
export function categoryName(l: Locale, name: string | null, en: string | null): string {
  const n = String(name ?? '')
  if (l !== 'en') return n
  if (filled(en) && !(/\p{Script=Arabic}/u.test(en) && !/[A-Za-z]/.test(en))) return en
  return lexicon(n) ?? n
}
export const roleLabel = (l: Locale, role: string) =>
  t(l, (C.ROLES as Record<string, string>)[role] ?? role)
