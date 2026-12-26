/**
 * C8 — استيرادُ العملاء (Admin\CustomerImportExportController): رفعُ الملفّ وتحليلُه، ومعاينتُه، وتطبيقُه دفعةً واحدة.
 * ما حُلِّل يعيش في الجلسة بين الخطوات (ImportSession). التصديرُ في customer_export.ts.
 */
import * as rules from '../core/validation/generated/admin_customer_import_export_controller.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { phpInt } from '../products/support/db.js'
import { LIMITS, readSheet, TooLarge, Unreadable, type Sheet } from '../products/support/sheet/index.js'
import { logActivity } from '../settings/activity.js'
import { back, routeUrl, type Ctx, type Reply } from '../settings/http.js'
import { all, first, insertRow, saveRow, transaction } from '../settings/rows.js'
import { amendSession } from '../settings/session.js'
import { db } from '../t4/env.js'
import { forgetPhoneReview } from './support/customer_phone.js'
import { analyze, cell, detectColumns, type Planned } from './support/import_plan.js'
import { phpBool } from './support/php.js'

type Row = Record<string, any>
type Payload = { rows: Planned[]; default_branch_id: number | null; file: string }
type Queryable = Parameters<typeof insertRow>[0]
const KEY = 'customer_import'
const EXTENSIONS = ['csv', 'xls', 'xlsx', 'xlsm']
const toList = (c: Ctx, text: string, type: string, vars?: Row): Reply => ({
  to: routeUrl('admin.customers.index'),
  toast: { msg: c.t(text, vars), type },
})

/** ImportSession::get — وما كان لمتجرٍ أو مستخدمٍ آخر يُنسى */
async function stored(c: Ctx): Promise<Payload | null> {
  const p = c.session[KEY]
  if (!p || typeof p !== 'object') return null
  if (phpInt(p.business_id) === c.bid && phpInt(p.user_id) === Number(c.user.id)) return p
  await amendSession(c.sid, { forget: [KEY] })
  return null
}

export async function upload(c: Ctx, request: LaravelRequest): Promise<Reply> {
  await request.validateSet(rules.upload())
  const file = request.file('file')!
  if (!EXTENSIONS.includes(file.clientExtension().toLowerCase()))
    return back({
      msg: `${c.t('صيغة غير مدعومة. المدعوم:')} ${EXTENSIONS.join('، ')}`,
      type: 'danger',
    })
  const branches = (
    await all('select id, name from branches where business_id = $1 and deleted_at is null', [
      c.bid,
    ])
  ).map((b) => ({ id: Number(b.id), name: String(b.name) }))
  const asked = phpInt(request.input('branch_id'))
  const defaultBranch = branches.some((b) => b.id === asked) ? asked : null
  let sheet: Sheet
  try {
    sheet = readSheet(file.bytes())
  } catch (e) {
    if (e instanceof TooLarge) return back({ msg: c.t(e.message, LIMITS), type: 'danger' })
    if (!(e instanceof Unreadable)) throw e
    return back({ msg: c.t('تعذّر قراءة الملف. تأكد أنه ملف صالح.'), type: 'danger' })
  }
  const data = sheet.rows.filter((r) => r.some((v) => cell(v) !== ''))
  if (!data.length) return back({ msg: c.t('الملف فارغ.'), type: 'warning' })
  const { isHeader, index } = detectColumns(data[0])
  const people = await all(
    'select id, name, phone, language, deleted_at from customers where business_id = $1',
    [c.bid]
  )
  const rows = analyze(isHeader ? data.slice(1) : data, index, {
    t: c.t,
    branches,
    customers: people
      .filter((p) => p.deleted_at === null)
      .map((p) => ({ id: Number(p.id), name: p.name, phone: p.phone, language: p.language })),
    trashed: people.filter((p) => p.deleted_at !== null).map((p) => p.phone),
    defaultBranch,
  })
  await amendSession(c.sid, {
    put: {
      [KEY]: {
        business_id: c.bid,
        user_id: Number(c.user.id),
        rows,
        default_branch_id: defaultBranch,
        file: file.name,
      },
    },
  })
  return { to: routeUrl('admin.customers.import.preview') }
}

const LABELS: Record<string, string> = {
  name: 'الاسم',
  phone: 'الهاتف',
  email: 'البريد',
  address: 'العنوان',
  points: 'النقاط',
  language: 'اللغة',
  birthday: 'تاريخ الميلاد',
}
export async function preview(c: Ctx): Promise<Reply> {
  const p = await stored(c)
  if (!p) return toList(c, 'لا يوجد ملف للمعاينة. ارفع ملفًا أولًا.', 'warning')
  const branch = p.default_branch_id
    ? await first(
        'select name from branches where business_id = $1 and id = $2 and deleted_at is null',
        [c.bid, p.default_branch_id]
      )
    : null
  const count = (...s: string[]) => p.rows.filter((r) => s.includes(r.status)).length
  const updates = p.rows.filter((r) => r.status === 'update')
  return {
    page: 'Admin/Customers/ImportPreview',
    props: {
      rows: p.rows,
      counts: {
        total: p.rows.length,
        new: count('new'),
        update: updates.length,
        skip: count('invalid', 'dup_file'),
      },
      // ما لا يذكره الملفّ لا يُمسّ عند من يُحدَّث
      untouched: updates.length
        ? Object.keys(LABELS)
            .filter((k) => !updates.some((r) => r.stated[k]))
            .map((k) => c.t(LABELS[k]))
        : [],
      defaultBranchName: branch?.name ?? null,
      file: p.file,
    },
  }
}

/** حركةُ النقاط لما زاد أو نقص بالملفّ */
async function notePoints(tx: Queryable, c: Ctx, customer: Row, after: number, file: string) {
  const delta = after - Number(customer.points ?? 0)
  if (delta === 0) return
  await insertRow(tx, 'point_transactions', {
    business_id: c.bid,
    customer_id: customer.id,
    type: delta > 0 ? 'earn' : 'redeem',
    points: delta,
    balance_after: after,
    note: 'استيراد ملف: ' + file,
  })
}
const orNull = (v: string) => (phpBool(v) ? v : null)
async function add(tx: Queryable, c: Ctx, r: Planned, fields: Row, file: string): Promise<void> {
  const id = await insertRow(tx, 'customers', {
    ...fields,
    business_id: c.bid,
    branch_id: r.branchId || null,
  })
  await notePoints(tx, c, { id, points: 0 }, fields.points, file)
}
async function change(
  tx: Queryable,
  c: Ctx,
  r: Planned,
  fields: Row,
  file: string
): Promise<boolean> {
  const customer = await first(
    'select * from customers where business_id = $1 and id = $2 and deleted_at is null',
    [c.bid, r.targetId],
    tx
  )
  if (!customer) return false
  const stated = Object.entries(fields).filter(([k]) =>
    k.startsWith('birth_') ? r.stated.birthday : r.stated[k]
  )
  const changes: Row = Object.fromEntries(stated)
  if (r.branchId) changes.branch_id = r.branchId
  const before = { id: customer.id, points: customer.points }
  await saveRow(tx, 'customers', customer, changes)
  await notePoints(tx, c, before, changes.points ?? Number(before.points), file)
  return true
}
export async function confirm(c: Ctx): Promise<Reply> {
  const p = await stored(c)
  if (!p) return toList(c, 'انتهت الجلسة. أعد رفع الملف.', 'warning')
  const { added, updated } = await transaction(async (tx) => {
    const done = { added: 0, updated: 0 }
    for (const r of p.rows) {
      const fields = {
        name: r.name,
        phone: orNull(r.phone),
        email: orNull(r.email),
        address: orNull(r.address),
        points: r.points,
        language: r.language,
        birth_day: r.birthday?.day ?? null,
        birth_month: r.birthday?.month ?? null,
        birth_year: r.birthday?.year ?? null,
      }
      if (r.status === 'new') {
        await add(tx, c, r, fields, p.file)
        done.added++
      } else if (r.status === 'update' && (await change(tx, c, r, fields, p.file))) done.updated++
    }
    return done
  })
  if (added || updated) await forgetPhoneReview(c.bid)
  await amendSession(c.sid, { forget: [KEY] })
  await logActivity(
    db,
    c,
    'updated',
    `استيراد العملاء من ملف: ${p.file} — أُضيف ${added}، حُدِّث ${updated}`
  )
  return toList(c, 'تم الاستيراد: أُضيف :added عميلًا وحُدِّث :updated', 'success', { added, updated })
}
export async function cancel(c: Ctx): Promise<Reply> {
  await amendSession(c.sid, { forget: [KEY] })
  return toList(c, 'أُلغيت عملية الاستيراد', 'warning')
}
