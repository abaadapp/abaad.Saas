/** C14 — SeasonController: المواسمُ ودوراتُها وأصنافُها وتذكيراتُها وأداؤها */
import { isArr, jsonDecode, jsonEncode, PhpArray } from '../core/validation/php.js'
import { strtotime } from '../core/validation/timelib.js'
import * as V from '../core/validation/generated/admin_season_controller.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { iso8601, parse, ymd, type T } from '../reports/php.js'
import { logActivity } from '../settings/activity.js'
import { back, routeUrl, type Ctx, type Handler, type Reply } from '../settings/http.js'
import { allows } from '../settings/permissions.js'
import { statusAt } from '../t5/round.js'
import { json } from './http.js'
import { all, create, declareCasts, findOrFail, idOf, ids, intParam, NOW, phpInt, pool, run, save, value, type Row } from './support/db.js'
import { DISPLAY, imageUrl } from './support/images.js'
import { queryText } from './support/list.js'
import { acknowledged, clock, current, daysBetween, dueAt, isDue, past, statusOf, today, type Cycle } from './support/season_cycle.js'
import { CHANNELS, hasSales, report } from './support/season_sales.js'

declareCasts('seasons', { active: 'bool', show_in_pos: 'bool', show_on_website: 'bool', repeats: 'bool', starts_at: 'day', ends_at: 'day' })
declareCasts('season_reminders', { active: 'bool', days_before: 'int', remind_at: 'moment', acknowledged_for: 'day' })
const MAX_REMINDERS = 20
const STATUS: Record<string, string> = { upcoming: 'قادم', active: 'نشط', ended: 'منتهي', inactive: 'غير فعّال' }
// التواريخُ نصوصٌ كما في القاعدة: لا تمرّ بـDate ولا بمنطقة العمليّة
const SEASON = `s.*, s.starts_at::text as starts_at, s.ends_at::text as ends_at, s.cycle_overrides::text as overrides`
const REMINDER = `r.*, to_char(r.remind_at, 'YYYY-MM-DD HH24:MI:SS') as remind_at, r.acknowledged_for::text as acknowledged_for`
const read = (row: Row): Row => ({ ...row, cycle_overrides: row.overrides === null ? null : JSON.parse(row.overrides) })

const mine = async (c: Ctx) => {
  const id = idOf(c)
  return read(await findOrFail(pool(c), 'Season', `select ${SEASON} from seasons s where s.business_id = $1 and s.id = $2`, [c.bid, id], id))
}
const remindersOf = (c: Ctx, seasonIds: unknown[]) =>
  all(pool(c), `select ${REMINDER} from season_reminders r where r.season_id = any($1::bigint[]) order by r.id`, [seasonIds])
const reminderOf = (c: Ctx, season: Row) => {
  const id = intParam(c.http.params.reminderId)
  return findOrFail(pool(c), 'SeasonReminder', `select ${REMINDER} from season_reminders r where r.season_id = $1 and r.id = $2`, [season.id, id], id)
}
const label = (c: Ctx, ar: string, en: string | null) => (c.locale === 'en' && en !== null && en.trim() !== '' ? en : ar)
const iso = (t: T | null) => (t === null ? null : iso8601(t))

// ───────── القراءة ─────────
function seasonRow(c: Ctx, s: Row, reminders: Row[], products: number) {
  const day = today(), cycle = current(s, day), status = statusOf(s, day)
  const next = reminders
    .filter((r) => r.active)
    .map((r) => ({ at: dueAt(r, s), message: r.message }))
    .filter((r) => r.at !== null && r.at >= clock())
    .sort((a, b) => a.at! - b.at!)[0]
  return {
    id: Number(s.id), name: s.name, name_en: s.name_en,
    label: label(c, s.name, s.name_en),
    starts_at: ymd(cycle.from), ends_at: ymd(cycle.to),
    anchor_starts_at: s.starts_at, anchor_ends_at: s.ends_at,
    repeats: s.repeats, calendar: s.calendar,
    cycle: cycle.cycle, cycleOverridden: cycle.overridden,
    active: s.active, show_in_pos: s.show_in_pos, show_on_website: s.show_on_website,
    status, statusLabel: c.t(STATUS[status]),
    daysUntil: status === 'upcoming' ? daysBetween(day, cycle.from) : null,
    productsCount: products, remindersCount: reminders.length,
    nextReminder: next ? { at: iso(next.at), message: next.message } : null,
  }
}
/** Seasons::due — ما حلّ من التذكيرات ولم يُقرأ لدورته */
async function alerts(c: Ctx, seasons: Map<number, Row>) {
  const rows = await all(
    pool(c),
    `select ${REMINDER} from season_reminders r join seasons s on s.id = r.season_id
      where r.business_id = $1 and r.active = true and s.active = true and (s.repeats = true or s.ends_at >= $2)`,
    [c.bid, ymd(today())]
  )
  return rows
    .map((r) => ({ r, s: seasons.get(Number(r.season_id))! }))
    .filter(({ r, s }) => isDue(r, s))
    .sort((a, b) => dueAt(a.r, a.s)! - dueAt(b.r, b.s)!)
    .map(({ r, s }) => ({
      id: Number(r.id), seasonId: Number(s.id), season: label(c, s.name, s.name_en), message: r.message,
      days: daysBetween(today(), parse(s.starts_at)), startsAt: s.starts_at, dueAt: iso(dueAt(r, s)),
    }))
}
export const index: Handler = async (c, request) => {
  const raw = request.input('status') === null ? 'all' : queryText(request, 'status')
  const seasons = (
    await all(
      pool(c),
      `select ${SEASON}, (select count(*) from season_product x join products p on p.id = x.product_id and p.deleted_at is null where x.season_id = s.id) as n
         from seasons s where s.business_id = $1 order by s.starts_at desc, s.id desc`,
      [c.bid]
    )
  ).map(read)
  const reminders = await remindersOf(c, seasons.map((s) => s.id))
  const rows = seasons.map((s) => seasonRow(c, s, reminders.filter((r) => r.season_id === s.id), Number(s.n)))
  const count = (status: string) => rows.filter((r) => r.status === status).length
  return {
    page: 'Admin/Seasons/Index',
    props: {
      seasons: rows.filter((r) => raw === 'all' || r.status === raw),
      filter: raw,
      counts: { all: rows.length, ...Object.fromEntries(['upcoming', 'active', 'ended', 'inactive'].map((s) => [s, count(s)])) },
      hijriAvailable: true,
      alerts: await alerts(c, new Map(seasons.map((s) => [Number(s.id), s]))),
    },
  }
}
const productRow = (c: Ctx, p: Row) => ({
  id: Number(p.id), name: p.name, label: label(c, p.name, p.name_en), sku: p.sku,
  image: p.image && p.image !== '0' ? imageUrl(p.image, DISPLAY) : '',
  category: p.cat_name === null ? null : label(c, p.cat_name, p.cat_name_en),
  active: p.active,
  stock_status: statusAt(p.tracks_stock, Number(p.quantity), Number(p.alert_qty)),
})
const PRODUCT = 'p.*, k.name as cat_name, k.name_en as cat_name_en'
const cycleRow = (w: Cycle) => ({ cycle: w.cycle, key: w.key, starts_at: ymd(w.from), ends_at: ymd(w.to), overridden: w.overridden })
export const show: Handler = async (c, request) => {
  const season = await mine(c)
  const reminders = await remindersOf(c, [season.id])
  const products = await all(pool(c), `select ${PRODUCT} from products p join season_product x on x.product_id = p.id left join categories k on k.id = p.category_id where x.season_id = $1 and p.deleted_at is null order by p.name`, [season.id])
  const asked = request.input('channel')
  const channel = CHANNELS.includes(asked as string) ? (asked as string) : null
  const cycles = season.repeats ? past(season) : []
  const want = queryText(request, 'cycle')
  const picked = season.repeats ? (cycles.find((w) => w.cycle === want) ?? cycles[0] ?? current(season)) : null
  const window = {
    from: picked ? ymd(picked.from) : season.starts_at,
    to: picked ? ymd(picked.to) : season.ends_at,
    label: picked ? picked.cycle : season.name,
  }
  return {
    page: 'Admin/Seasons/Show',
    props: {
      season: {
        ...seasonRow(c, season, reminders, products.length),
        products: products.map((p) => productRow(c, p)),
        reminders: reminders.map((r) => ({
          id: Number(r.id), type: r.type, days_before: r.days_before,
          remind_at: r.remind_at === null ? null : iso(parse(r.remind_at)),
          due_at: iso(dueAt(r, season)),
          message: r.message, active: r.active, due: isDue(r, season), acknowledged: acknowledged(r, season),
        })),
      },
      maxReminders: MAX_REMINDERS,
      presets: [7, 14, 30, 60],
      calendars: ['gregorian', 'hijri'],
      hijriAvailable: true,
      cycles: cycles.map(cycleRow),
      cycle: picked ? cycleRow(picked) : null,
      performance: allows(c.user, 'reports') ? { ...(await report(c, season, channel, picked)), window } : null,
    },
  }
}
/** Seasons::pickable — عشرون صنفًا ليست فيه، بالاسمين والرمز والباركود */
export const products: Handler = async (c, request) => {
  const season = await mine(c)
  const needle = queryText(request, 'q').replaceAll('%', '').replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
  const match = needle === '' ? '' : 'and (p.name ilike $3 or p.name_en ilike $3 or p.sku ilike $3 or p.barcode ilike $3)'
  const rows = await all(
    pool(c),
    `select ${PRODUCT} from products p left join categories k on k.id = p.category_id
      where p.business_id = $1 and p.deleted_at is null and p.id not in (select product_id from season_product where season_id = $2) ${match} order by p.name limit 20`,
    [c.bid, season.id, ...(match ? [`%${needle}%`] : [])]
  )
  return json({ products: rows.map((p) => productRow(c, p)) })
}

// ───────── الكتابة ─────────
/** قيمةُ عمود تاريخٍ كما يكتبها Eloquent: العددُ ختمٌ، وغيرُه يفسّره strtotime */
function moment(v: unknown): string | null {
  if (v === null || v === undefined) return null
  const seconds = Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : strtotime(String(v))
  return new Date((Number(seconds) + 4 * 3600) * 1000).toISOString().slice(0, 19).replace('T', ' ')
}
const dayOf = (v: unknown) => moment(v)?.slice(0, 10) ?? null
/** Carbon::parse($v)->toDateString() */
const parsedDay = (v: unknown) => new Date((Number(strtotime(String(v))) + 4 * 3600) * 1000).toISOString().slice(0, 10)

async function fields(request: LaravelRequest): Promise<Row> {
  const flag = (key: string, dflt = false) => (request.all.has(key) ? request.boolean(key) : dflt)
  const data = await request.validateSet(V.validated())
  const repeats = flag('repeats')
  return {
    active: flag('active', true), show_in_pos: flag('show_in_pos', true), show_on_website: flag('show_on_website', true), repeats,
    calendar: repeats && request.input('calendar') === 'hijri' ? 'hijri' : 'gregorian',
    ...data,
    starts_at: dayOf(data.starts_at), ends_at: dayOf(data.ends_at),
  }
}
const success = (c: Ctx, text: string) => back({ msg: c.t(text), type: 'success' })
const refused = (errors: Record<string, string>): Reply => ({ back: true, errors, input: false })
export const store: Handler = async (c, request) => {
  const season = await create(pool(c), 'seasons', { ...(await fields(request)), business_id: c.bid, created_by: c.user.id })
  await logActivity(pool(c), c, 'created', 'أضاف موسمًا: ' + season.name)
  return { to: routeUrl('admin.seasons.show', { id: season.id }), toast: { msg: c.t('تم إنشاء الموسم'), type: 'success' } }
}
export const update: Handler = async (c, request) => {
  const season = await save(pool(c), 'seasons', await mine(c), await fields(request))
  await logActivity(pool(c), c, 'updated', 'عدّل الموسم: ' + season.name)
  return success(c, 'تم تحديث الموسم')
}
export const destroy: Handler = async (c) => {
  const season = await mine(c)
  if (await hasSales(pool(c), season)) return refused({ message: c.t('لا يُحذف موسمٌ له مبيعات منسوبة إليه — أطفئه بدلًا من حذفه ليبقى تقريره.') })
  await run(pool(c), 'delete from seasons where id = $1', [season.id])
  await logActivity(pool(c), c, 'deleted', 'حذف الموسم: ' + season.name)
  return { to: routeUrl('admin.seasons.index'), toast: { msg: c.t('تم حذف الموسم'), type: 'success' } }
}
export const attach: Handler = async (c, request) => {
  const season = await mine(c)
  const data = await request.validateSet(V.attach())
  const chosen = await ids(pool(c), 'select id from products where business_id = $1 and id = any($2::bigint[]) and deleted_at is null', [c.bid, Object.values(data.product_ids).map(phpInt)])
  const already = await ids(pool(c), 'select product_id from season_product where season_id = $1', [season.id])
  const fresh = chosen.filter((id) => !already.includes(id))
  if (fresh.length)
    await run(pool(c), `insert into season_product (season_id, product_id, created_at, updated_at) select $1, x.id, ${NOW}, ${NOW} from unnest($2::bigint[]) with ordinality x(id, n) order by x.n`, [season.id, fresh])
  return success(c, 'أُضيفت الأصناف إلى الموسم')
}
export const detach: Handler = async (c) => {
  const season = await mine(c)
  await run(pool(c), 'delete from season_product where season_id = $1 and product_id = $2', [season.id, intParam(c.http.params.productId)])
  return success(c, 'أُزيل الصنف من الموسم')
}
const timing = (type: string, data: Row) => ({
  type,
  days_before: type === 'relative' ? phpInt(data.days_before) : null,
  remind_at: type === 'fixed' ? moment(data.remind_at) : null,
})
export const storeReminder: Handler = async (c, request) => {
  const season = await mine(c)
  if (Number(await value(pool(c), 'select count(*) from season_reminders where season_id = $1', [season.id])) >= MAX_REMINDERS)
    return refused({ message: c.t('بلغ الموسم أقصى عدد من التذكيرات (:n).', { n: MAX_REMINDERS }) })
  const data = await request.validateSet(V.storeReminder())
  await create(pool(c), 'season_reminders', { ...timing(data.type, data), business_id: c.bid, season_id: season.id, message: data.message, active: true })
  return success(c, 'أُضيف التذكير')
}
export const updateReminder: Handler = async (c, request) => {
  const reminder = await reminderOf(c, await mine(c))
  const data = await request.validateSet(V.updateReminder())
  await save(pool(c), 'season_reminders', reminder, {
    ...(request.all.has('active') ? { active: request.boolean('active') } : {}),
    ...(request.all.has('message') ? { message: data.message } : {}),
    ...(request.all.has('type') ? { ...timing(data.type, data), acknowledged_for: null } : {}),
  })
  return back()
}
export const acknowledgeReminder: Handler = async (c) => {
  const season = await mine(c)
  await save(pool(c), 'season_reminders', await reminderOf(c, season), { acknowledged_for: season.starts_at })
  return back()
}
export const destroyReminder: Handler = async (c) => {
  const reminder = await reminderOf(c, await mine(c))
  await run(pool(c), 'delete from season_reminders where id = $1', [reminder.id])
  return success(c, 'حُذف التذكير')
}
export const updateCycle: Handler = async (c, request) => {
  const season = await mine(c)
  if (!season.repeats) return refused({ cycle: c.t('هذا موسمٌ لمرّةٍ واحدة — عدّل تاريخَه نفسَه.') })
  const data = await request.validateSet(V.updateCycle())
  const stored = season.overrides === null ? null : jsonDecode(season.overrides)
  const fixes = isArr(stored) ? stored.clone() : new PhpArray()
  const reset = request.boolean('reset')
  if (reset) fixes.delete(data.cycle)
  else fixes.set(data.cycle, PhpArray.of([['starts_at', parsedDay(data.starts_at)], ['ends_at', parsedDay(data.ends_at)]]))
  const text = fixes.size ? jsonEncode(fixes) : null
  await save(pool(c), 'seasons', { ...season, cycle_overrides: stored === null ? null : jsonEncode(stored) }, { cycle_overrides: text })
  await logActivity(pool(c), c, 'updated', `صحّح دورة الموسم: ${season.name} — ${data.cycle}`)
  return success(c, reset ? 'أُعيدت الدورة إلى الحساب' : 'صُحّحت هذه الدورة')
}
