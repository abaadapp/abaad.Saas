/** C4 — حفظُ إعدادات النشاط: Admin\SettingController::update */
import type { PoolClient } from 'pg'
import type { LaravelRequest } from '../core/validation/index.js'
import { ValidationException } from '../core/validation/index.js'
import { truthy, type PhpValue } from '../core/validation/php.js'
import * as rules from '../core/validation/generated/admin_setting_controller.js'
import { db } from '../t4/env.js'
import { logActivity, NOW } from './activity.js'
import type { Queryable } from './business.js'
import { C } from './constants.js'
import { back, userOf, type Ctx, type Reply } from './http.js'
import * as P from './permissions.js'
import { all, first, insertRow, saveRow, scalar, transaction } from './rows.js'

const KEYS = C.SETTINGS.KEYS as Record<string, { section: string; label: string }>
const SECTIONS = C.SETTINGS.SECTIONS as Record<string, string>
const PROFILE = C.SETTINGS.PROFILE as Record<string, string>
/** تاريخان يحرسهما فعلٌ مستقلّ عن قسم الإعدادات */
const PERIOD: Record<string, string> = {
  books_closed_through: 'الدفاتر مقفلة حتى',
  vat_filed_through: 'آخر إقرار قُدِّم',
}

export const readSetting = (bid: number, key: string, on?: Queryable): Promise<string | null> =>
  scalar(
    'select value from settings where business_id = $1 and key = $2 order by id limit 1',
    [bid, key],
    on
  )
/** ‎pluck('value', 'key')‎: لا قيدَ تفرّدٍ على الجدول، فإن تكرّر المفتاح غلب آخرُ صفّ — و‎value()‎ أعلاه يأخذ أوّلها */
export async function pluckSettings(
  bid: number,
  keys: string[]
): Promise<Map<string, string | null>> {
  const rows = await all(
    'select key, value from settings where business_id = $1 and key = any($2) order by id',
    [bid, keys]
  )
  return new Map(rows.map((r) => [r.key, r.value]))
}
/** ‎Setting::updateOrCreate‎ */
export async function writeSetting(
  tx: PoolClient,
  bid: number,
  key: string,
  value: unknown
): Promise<void> {
  const row = await first(
    'select * from settings where business_id = $1 and key = $2 order by id limit 1',
    [bid, key],
    tx
  )
  if (row) await saveRow(tx, 'settings', row, { value })
  else await insertRow(tx, 'settings', { business_id: bid, key, value })
}
const periodDates = async (bid: number): Promise<Record<string, string>> => {
  const out: Record<string, string> = {}
  for (const key of Object.keys(PERIOD)) out[key] = (await readSetting(bid, key)) ?? ''
  return out
}
/** ‎FinancialCorrections::approvers‎: من يعتمد تصحيحًا ماليًّا غيرَ هذا المستخدم */
export async function approvers(c: Ctx, except: number | null): Promise<number> {
  const staff = await all(
    `select * from users where business_id = $1 and role <> 'super_admin' and deleted_at is null and (status is null or status <> 'معطل') and ($2::bigint is null or id <> $2)`,
    [c.bid, except]
  )
  return staff.filter((u) => P.may(userOf(u, c.shop), C.PERMISSIONS.FINANCIAL_CORRECTION_APPROVE))
    .length
}

export async function update(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const { bid, t } = c
  let data: Record<string, any>
  try {
    data = await request.validateSet(rules.update())
  } catch (e) {
    if (!(e instanceof ValidationException)) throw e
    // الشاشةُ أقسامٌ وزرُّ الحفظ واحد: الرسالةُ تسمّي القسم الذي فيه الحقل
    const [[key, [why]]] = Object.entries(e.errors)
    const section = t(SECTIONS[KEYS[key]?.section] ?? '')
    return {
      back: true,
      errors: e.errors,
      toast: {
        msg: t('لم يُحفظ شيء — :why والحقلُ في قسم «:section».', { why, section }),
        type: 'danger',
      },
    }
  }

  const datesBefore = await periodDates(bid)
  if (!P.may(c.user, C.PERMISSIONS.BOOKS_CLOSE))
    for (const key of Object.keys(PERIOD))
      if (key in data && String(data[key] ?? '') !== datesBefore[key])
        throw ValidationException.withMessages(
          { [key]: t('ليس لديك صلاحية إقفال الدفاتر وتاريخ آخر إقرار — يبقى التاريخ كما هو.') },
          c.locale
        )

  const dualBefore = (await readSetting(bid, C.DUAL_APPROVAL)) === '1'
  const dual = C.DUAL_APPROVAL in data ? truthy(data[C.DUAL_APPROVAL] as PhpValue) : dualBefore
  const refused = dual === dualBefore ? null : await dualRefusal(c, dual)
  if (refused)
    return {
      back: true,
      errors: { [C.DUAL_APPROVAL]: refused },
      toast: { msg: t('لم يُحفظ شيء — :why', { why: refused }), type: 'danger' },
    }

  const profile = Object.entries(PROFILE).filter(([field]) => field in data)
  await transaction(async (tx) => {
    if (Object.keys(PERIOD).some((k) => k in data))
      await tx.query('select id from businesses where id = $1 for update', [bid])
    if (profile.length)
      await tx.query(
        `update businesses set ${profile.map(([, column], i) => `${column} = $${i + 2}`).join(', ')}, updated_at = ${NOW} where id = $1`,
        [bid, ...profile.map(([field]) => data[field])]
      )
    for (const [key, value] of Object.entries(data))
      if (!(key in PROFILE))
        await writeSetting(tx, bid, key, typeof value === 'boolean' ? (value ? '1' : '0') : value)
  })
  if ('currency' in data) await alignBaseCurrency(bid, String(data.currency ?? ''))
  await logActivity(db, c, 'settings', 'حدّث إعدادات النشاط')
  await logPeriodDates(c, datesBefore, await periodDates(bid))
  if (dual !== dualBefore)
    await logActivity(
      db,
      c,
      'settings',
      dualBefore
        ? 'أطفأ الاعتماد الثنائي للتصحيحات المالية'
        : 'شغّل الاعتماد الثنائي للتصحيحات المالية'
    )
  return back({ msg: t('تم حفظ الإعدادات بنجاح'), type: 'success' })
}

async function dualRefusal(c: Ctx, on: boolean): Promise<string | null> {
  if (!P.isOwner(c.user))
    return c.t('صاحب النشاط وحده يغيّر «:field».', {
      field: c.t('الاعتماد الثنائي للتصحيحات المالية'),
    })
  const others = on ? await approvers(c, c.user.id) : 1
  return others
    ? null
    : c.t(
        'لا يملك «اعتماد تصحيح مالي» موظفٌ نشطٌ غيرك — امنحه لموظف آخر من ملفه أولًا، وإلا بقيت تصحيحاتك المالية بلا من يعتمدها.'
      )
}
/** فتحُ فترةٍ مقفلة يُسجَّل تحذيرًا */
async function logPeriodDates(
  c: Ctx,
  before: Record<string, string>,
  after: Record<string, string>
) {
  for (const [key, label] of Object.entries(PERIOD)) {
    const [was, now] = [before[key], after[key]]
    if (was === now) continue
    const opened = was !== '' && (now === '' || now < was)
    const span = `من ${was || 'بلا تاريخ'} إلى ${now || 'بلا تاريخ'}`
    await logActivity(
      db,
      c,
      'settings',
      opened ? `فتح فترة مقفلة — «${label}» ${span}` : `غيّر «${label}» ${span}`,
      opened ? { color: 'warning' } : {}
    )
  }
}
async function alignBaseCurrency(bid: number, given: string) {
  const code = given.trim().toUpperCase()
  if (!/^[A-Z]{3}$/.test(code)) return
  const base = await first(
    'select * from currencies where business_id = $1 and is_base order by id limit 1',
    [bid]
  )
  if (base === null || base.code === code) return
  const symbol = (C.CURRENCY_SYMBOLS as Record<string, string>)[code] ?? code
  await transaction((tx) => saveRow(tx, 'currencies', base, { code, symbol, name: symbol }))
}
