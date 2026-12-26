/**
 * C8 — تحليلُ ملفّ العملاء (CustomerImportExportController::upload وdetectColumns وparseLanguage، وCustomerFlags::parseBirthday):
 * أيُّ عمودٍ لأيّ حقل، وماذا يُصنع بكلّ صفّ. دوالُّ نقيّة: ما تحتاجه من القاعدة يُمرَّر إليها.
 */
import { customerPhoneRefusal } from '../../core/validation/custom_rules.js'
import { str, trim } from '../../core/validation/php.js'
import { daysInMonth } from '../../core/validation/timelib.js'
import type { Cell } from '../../products/support/sheet/index.js'
import { phpInt } from '../../products/support/db.js'
import { western } from './customer_phone.js'
import { isFilterEmail } from './filter_email.js'
import { today } from './php.js'

const lower = (s: string) => s.toLowerCase()
export const cell = (v: Cell | undefined): string => trim(str((v ?? null) as never))
export const normalName = (v: string): string => trim(lower(v))
export const digits = (phone: string): string => phone.replace(/[^0-9]+/g, '')

const ALIASES: Record<string, string[]> = {
  name: ['الاسم', 'اسم', 'العميل', 'name', 'customer'],
  phone: ['الهاتف', 'هاتف', 'الجوال', 'جوال', 'رقم', 'phone', 'mobile'],
  email: ['البريد', 'ايميل', 'الايميل', 'email', 'mail'],
  address: ['العنوان', 'عنوان', 'address'],
  branch: ['الفرع', 'فرع', 'branch'],
  points: ['النقاط', 'نقاط', 'points'],
  language: ['اللغة', 'لغة', 'language', 'lang'],
  birthday: ['تاريخ الميلاد', 'الميلاد', 'ميلاد', 'birthday', 'birth', 'dob'],
}
const FIELDS = Object.keys(ALIASES)
export type Index = Record<string, number | null>
/** ترويسةٌ يُعرف منها أيُّ عمودٍ؛ وإلّا فالأعمدةُ بترتيبها المعتاد (وبلا فرعٍ إن نقصت عن ستّة) */
export function detectColumns(first: Cell[]): { isHeader: boolean; index: Index } {
  const found: Index = {}
  for (const [i, value] of first.entries()) {
    const low = lower(cell(value))
    if (low === '') continue
    for (const key of FIELDS)
      if (!(key in found) && ALIASES[key].some((n) => low.includes(n))) found[key] = i
  }
  if (Object.keys(found).length) {
    const index = Object.fromEntries(FIELDS.map((k) => [k, found[k] ?? null]))
    return { isHeader: true, index: { ...index, name: found.name ?? 0 } }
  }
  const n = first.length
  const at = (i: number) => (n > i ? i : null)
  return {
    isHeader: false,
    index: {
      name: 0,
      phone: at(1),
      email: at(2),
      address: at(3),
      branch: n > 5 ? 4 : null,
      points: n > 5 ? 5 : at(4),
      language: at(6),
      birthday: at(7),
    },
  }
}

const ARABIC = ['ar', 'ara', 'arabic', 'العربية', 'العربيه', 'عربي', 'عربية', 'عربيه', 'ع']
const ENGLISH = ['en', 'eng', 'english', 'الانجليزية', 'الانجليزيه', 'انجليزي', 'انجليزية', 'انجليزيه', 'انكليزي', 'e']
export function parseLanguage(value: string): 'ar' | 'en' | null {
  const v = lower(trim(value)).replace(/[أإآ]/g, 'ا')
  return ARABIC.includes(v) ? 'ar' : ENGLISH.includes(v) ? 'en' : null
}
export type Birthday = { day: number; month: number; year: number | null }
/** ‎null‎ لا شيء، و‎false‎ نصٌّ لا يُفهم */
export function parseBirthday(text: string): Birthday | false | null {
  const v = trim(text.replace(/[٠-٩]/g, western))
  if (v === '') return null
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v)
  const local = iso ? null : /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}))?$/.exec(v)
  if (!iso && !local) return false
  const [day, month, year] = iso
    ? [Number(iso[3]), Number(iso[2]), Number(iso[1])]
    : [Number(local![1]), Number(local![2]), local![3] === undefined ? null : Number(local![3])]
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(2000, month)) return false
  if (year !== null) {
    if (year < 1900 || year > Number(today().slice(0, 4)) || day > daysInMonth(year, month))
      return false
  }
  return { day, month, year }
}

export type Known = { id: number; name: string | null; phone: string | null; language: string | null }
export type World = {
  t: (text: string) => string
  branches: { id: number; name: string }[]
  customers: Known[]
  /** أرقامُ العملاء المحذوفين */
  trashed: (string | null)[]
  defaultBranch: number | null
}
type Status = 'new' | 'update' | 'invalid' | 'dup_file'
export type Planned = {
  name: string
  phone: string
  email: string
  address: string
  points: number
  language: 'ar' | 'en' | null
  birthday: Birthday | null
  branchId: number | null
  branchDisplay: string
  status: Status
  note: string
  targetId: number | null
  stated: Record<string, boolean>
}
const STATED = ['name', 'phone', 'email', 'address', 'points', 'language', 'birthday']

export function analyze(rows: Cell[][], index: Index, w: World): Planned[] {
  const branchByName = new Map(w.branches.map((b) => [normalName(b.name), b.id]))
  const branchName = new Map(w.branches.map((b) => [b.id, b.name]))
  const languageOf = new Map(w.customers.map((c) => [c.id, c.language]))
  const byPhone = new Map<string, number>()
  const byName = new Map<string, number>()
  for (const c of w.customers) {
    const phone = digits(c.phone ?? '')
    const name = normalName(c.name ?? '')
    if (phone !== '' && !byPhone.has(phone)) byPhone.set(phone, c.id)
    if (name !== '' && !byName.has(name)) byName.set(name, c.id)
  }
  const trashed = new Set(w.trashed.map((p) => digits(p ?? '')).filter(Boolean))
  const seen = new Set<string>()

  return rows.map((r): Planned => {
    const at = (k: string): Cell => (index[k] === null ? null : (r[index[k]!] ?? null))
    const get = (k: string) => cell(at(k))
    const [name, phone, email, address] = ['name', 'phone', 'email', 'address'].map(get)
    const language = parseLanguage(get('language'))
    const birthday = parseBirthday(get('birthday'))
    const branch = get('branch')
    const branchId = (branch !== '' && branchByName.get(normalName(branch))) || w.defaultBranch
    const number = digits(phone)
    const known =
      number !== '' ? byPhone.get(number) : name !== '' ? byName.get(normalName(name)) : undefined

    const judge = (): [Status, string, number | null] => {
      const no = (note: string, target: number | null = null): [Status, string, number | null] => [
        'invalid',
        w.t(note),
        target,
      ]
      if (name === '') return no('بدون اسم — يُتجاهل')
      if (email !== '' && !isFilterEmail(email)) return no('بريد غير صالح — يُتجاهل')
      if ([...name].length > 255) return no('الاسم أطول من ٢٥٥ حرفًا — يُتجاهل')
      if (number !== '' && seen.has(number))
        return ['dup_file', w.t('مكرر داخل الملف — يُتجاهل'), null]
      if (number !== '' && trashed.has(number))
        return no('رقمه مسجَّل لعميل محذوف — استعِده من المحذوفات أولًا')
      const target = known ?? null
      if (get('language') !== '' && language === null)
        return no('لغة غير معروفة — اكتب «العربية» أو «English» — يُتجاهل', target)
      if (language === null && (target === null || languageOf.get(target) === null))
        return no('بلا لغة رسائل واتساب — أضف عمود «اللغة» (العربية/English) — يُتجاهل', target)
      if (birthday === false)
        return no('تاريخ ميلاد لا يُفهم — اكتبه «12/03» أو «12/03/1990» — يُتجاهل', target)
      if (target !== null) return ['update', w.t('موجود — سيُحدَّث'), target]
      const why = phone === '' ? null : customerPhoneRefusal(phone)
      if (why !== null) return ['invalid', `${w.t(why)} ${w.t('— يُتجاهل')}`, null]
      return ['new', w.t('سيُضاف'), null]
    }
    const [status, note, targetId] = judge()
    if (number !== '') seen.add(number)
    return {
      name,
      phone,
      email,
      address,
      points: phpInt(at('points') ?? 0),
      language,
      birthday: birthday || null,
      branchId,
      branchDisplay: branchId ? (branchName.get(branchId) ?? '—') : w.t('بدون فرع'),
      status,
      note,
      targetId,
      stated: Object.fromEntries(STATED.map((k) => [k, get(k) !== ''])),
    }
  })
}
