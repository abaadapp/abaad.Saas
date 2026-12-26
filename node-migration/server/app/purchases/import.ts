/** C11 — استيرادُ الموردين من ملفّ: Admin\SupplierExportController (رفعٌ ← معاينةٌ في الجلسة ← اعتماد) */
import * as rules from '../core/validation/generated/admin_supplier_export_controller.js'
import { isEmail } from '../core/validation/strings.js'
import { float14 } from '../t3/money.js'
import { amendSession } from '../settings/session.js'
import { phpTrim, type Row, type Tx } from './ctx.js'
import { back, routeUrl, type LaravelRequest, type Reply } from './http.js'
import { rows as sheetRows, TooLarge, Unreadable, type Cell } from './support/sheet.js'

const KEY = 'supplier_import'
const EXTENSIONS = ['csv', 'xls', 'xlsx', 'xlsm']
type Field = 'name' | 'phone' | 'email' | 'contact' | 'notes'
const FIELDS: Field[] = ['name', 'phone', 'email', 'contact', 'notes']
const COLUMN: Record<Field, string> = { name: 'name', phone: 'phone', email: 'email', contact: 'contact_person', notes: 'notes' }
const ALIASES: Record<Field, string[]> = {
  name: ['الاسم', 'اسم', 'المورد', 'المورّد', 'name', 'supplier', 'vendor'],
  phone: ['الهاتف', 'هاتف', 'الجوال', 'جوال', 'رقم', 'phone', 'mobile'],
  email: ['البريد', 'ايميل', 'الايميل', 'email', 'mail'],
  contact: ['مسؤول', 'الشخص', 'المسؤول', 'contact'],
  notes: ['ملاحظ', 'notes', 'note'],
}
export const text = (v: Cell | undefined): string => (v === null || v === undefined || v === false ? '' : v === true ? '1' : typeof v === 'number' ? (Number.isSafeInteger(v) && !Object.is(v, -0) ? String(v) : float14(v)) : v)
const lower = (v: string) => phpTrim(v.toLowerCase())
const digits = (v: string) => v.replace(/\D+/g, '')

export type Columns = { isHeader: boolean; index: Record<Field, number | null> }
/** الصفُّ الأوّل رأسٌ متى سمّى عمودًا واحدًا؛ وإلّا فالأعمدةُ بترتيبها */
export function detectColumns(first: Cell[]): Columns {
  const found: Partial<Record<Field, number>> = {}
  first.forEach((cell, i) => {
    const low = phpTrim(text(cell)).toLowerCase()
    if (low === '') return
    for (const field of FIELDS) if (found[field] === undefined && ALIASES[field].some((a) => low.includes(a))) found[field] = i
  })
  const isHeader = Object.keys(found).length > 0
  const at = (field: Field, n: number) => (isHeader ? (found[field] ?? null) : first.length > n ? n : null)
  return { isHeader, index: { name: isHeader ? (found.name ?? 0) : 0, phone: at('phone', 1), email: at('email', 2), contact: at('contact', 3), notes: at('notes', 4) } }
}

type Known = { phone: Map<string, number>; name: Map<string, number> }
/** حكمُ كلّ صفّ: جديدٌ، أو يُحدَّث به قائم، أو مكرَّرٌ في الملفّ، أو لا يصلح */
export function judge(data: Cell[][], { index }: Columns, known: Known, t: (s: string) => string) {
  const seen = new Set<string>()
  return data.map((r) => {
    const get = (f: Field) => (index[f] === null ? '' : phpTrim(text(r[index[f]])))
    const [name, phone, email, contact, notes] = FIELDS.map(get)
    const [np, nn] = [digits(phone), lower(name)]
    const mark = np !== '' ? np : nn !== '' ? 'n:' + nn : null
    let [status, note, targetId]: [string, string, number | null] = ['new', 'سيُضاف', null]
    if (name === '') [status, note] = ['invalid', 'بدون اسم — يُتجاهل']
    else if (email !== '' && !isEmail(email)) [status, note] = ['invalid', 'بريد غير صالح — يُتجاهل']
    else if (mark !== null && seen.has(mark)) [status, note] = ['dup_file', 'مكرر داخل الملف — يُتجاهل']
    else {
      targetId = (np !== '' ? known.phone.get(np) : undefined) ?? (nn !== '' ? known.name.get(nn) : undefined) ?? null
      if (targetId) [status, note] = ['update', 'موجود — سيُحدَّث']
    }
    if (mark !== null) seen.add(mark)
    return { name, phone, email, contact, notes, status, note: t(note), targetId, stated: Object.fromEntries(FIELDS.map((f) => [f, index[f] !== null && get(f) !== ''])) }
  })
}

export async function upload(x: Tx, request: LaravelRequest): Promise<Reply> {
  await request.validateSet(rules.upload())
  const file = request.file('file')!
  const no = (msg: string, type = 'danger') => back({ msg, type })
  if (!EXTENSIONS.includes(file.clientExtension().toLowerCase())) return no(`${x.__('صيغة غير مدعومة. المدعوم:')} ${EXTENSIONS.join('، ')}`)
  let data: Cell[][]
  try {
    data = sheetRows(file.bytes())
  } catch (e) {
    if (e instanceof TooLarge) return no(x.__(e.message, { rows: '50,000', cols: 100 }))
    if (!(e instanceof Unreadable)) throw e
    return no(x.__('تعذّر قراءة الملف. تأكد أنه ملف صالح.'))
  }
  data = data.filter((r) => r.some((v) => phpTrim(text(v)) !== ''))
  if (!data.length) return no(x.__('الملف فارغ.'), 'warning')
  const columns = detectColumns(data[0])
  const known: Known = { phone: new Map(), name: new Map() }
  const remember = (map: Map<string, number>, key: string, id: number) => key !== '' && !map.has(key) && map.set(key, id)
  for (const s of await x.q('select id, name, phone from suppliers where business_id = $1', [x.bid])) {
    remember(known.phone, digits(String(s.phone ?? '')), Number(s.id))
    remember(known.name, lower(String(s.name)), Number(s.id))
  }
  const rows = judge(columns.isHeader ? data.slice(1) : data, columns, known, (s) => x.__(s))
  await amendSession(x.http.sid, { put: { [KEY]: { business_id: x.bid, user_id: x.user.id, rows, file: file.name } } })
  return { to: routeUrl('admin.suppliers.import.preview') }
}

/** ImportSession::get — معاينةُ متجرٍ أو مستخدمٍ آخر تُنسى ولا تُقرأ */
async function pending(x: Tx): Promise<{ rows: Row[]; file: string } | null> {
  const p = x.http.session[KEY]
  if (p === null || typeof p !== 'object') return null
  if (Number(p.business_id ?? 0) === x.bid && Number(p.user_id ?? 0) === Number(x.user.id)) return p
  await amendSession(x.http.sid, { forget: [KEY] })
  return null
}
const home = (msg: string, type: string): Reply => ({ to: routeUrl('admin.suppliers.index'), toast: { msg, type } })

export async function preview(x: Tx): Promise<Reply> {
  const p = await pending(x)
  if (!p) return home(x.__('لا يوجد ملف للمعاينة. ارفع ملفًا أولًا.'), 'warning')
  const count = (...status: string[]) => p.rows.filter((r) => status.includes(r.status)).length
  const updates = p.rows.filter((r) => r.status === 'update')
  const label: Record<Field, string> = { name: 'الاسم', phone: 'الهاتف', email: 'البريد', contact: 'مسؤول التواصل', notes: 'ملاحظات' }
  return {
    page: 'Admin/Suppliers/ImportPreview',
    props: {
      rows: p.rows,
      counts: { total: p.rows.length, new: count('new'), update: updates.length, skip: count('invalid', 'dup_file') },
      untouched: updates.length ? FIELDS.filter((f) => !updates.some((r) => r.stated?.[f])).map((f) => x.__(label[f])) : [],
      file: p.file,
    },
  }
}

export async function confirm(x: Tx): Promise<Reply> {
  const p = await pending(x)
  if (!p) return home(x.__('انتهت الجلسة. أعد رفع الملف.'), 'warning')
  let added = 0
  let updated = 0
  await x.tx(async () => {
    for (const r of p.rows) {
      const fields: Row = Object.fromEntries(FIELDS.map((f) => [COLUMN[f], f === 'name' ? r.name : r[f] && r[f] !== '0' ? r[f] : null]))
      if (r.status === 'new') {
        await x.insert('suppliers', { ...fields, business_id: x.bid })
        added++
      } else if (r.status === 'update' && r.targetId) {
        const supplier = await x.one('select * from suppliers where business_id = $1 and id = $2 limit 1', [x.bid, r.targetId])
        if (!supplier) continue
        // ما لم يقله الملفُّ لا يُمحى به المحفوظ
        for (const f of FIELDS) if (!(r.stated?.[f] ?? true)) delete fields[COLUMN[f]]
        await x.update('suppliers', supplier, fields)
        updated++
      }
    }
  })
  await amendSession(x.http.sid, { forget: [KEY] })
  await x.log('updated', `استيراد الموردين من ملف: ${p.file} — أُضيف ${added}، حُدِّث ${updated}`)
  return home(x.__('تم الاستيراد: أُضيف :added مورّدًا وحُدِّث :updated', { added, updated }), 'success')
}
export async function cancel(x: Tx): Promise<Reply> {
  await amendSession(x.http.sid, { forget: [KEY] })
  return home(x.__('أُلغيت عملية الاستيراد'), 'warning')
}
