/** C5 — قراءاتُ الصندوق: الموظّفون، حسابي، المعلَّقات، المدفوعات، الإيصالات، الزبائن، الإعدادات، الجهاز، الكميّات */
import type { LaravelRequest } from '../core/validation/index.js'
import { toJs } from '../core/validation/php.js'
import * as customerRules from '../core/validation/generated/pos_till_customer_controller.js'
import * as posRules from '../core/validation/generated/pos_pos_controller.js'
import { appNow } from '../reports/context.js'
import { fl, fY, his, parse, r3 } from '../reports/php.js'
import { avatarUrl } from '../settings/http.js'
import { diffForHumans } from '../settings/human.js'
import * as P from '../settings/permissions.js'
import { all, first, scalar } from '../settings/rows.js'
import { stamp } from '../console/clock.js'
import { Abort, routeUrl, type Ctx, type Reply } from './http.js'
import { C } from './constants.js'
import * as Activation from './support/activation.js'
import * as Cashier from './support/cashier.js'
import { context, settings as flagSettings, sync, tillRows, type Flagged } from './support/flags.js'
import * as Jobs from './support/print_jobs.js'
import * as R from './support/receipts.js'
import { previousDevice, deviceRow } from './support/terminal.js'
import * as Ticket from './support/ticket.js'
import * as TillStock from './support/till_stock.js'
import { working } from './support/work.js'

const NO_STORE = 'no-store, private'

export async function chooseCashier(c: Ctx): Promise<Reply> {
  const employees = (await Cashier.selectable(c.bid)).map((u) => ({
    id: Number(u.id), name: u.name, role: u.job_title && u.job_title !== '0' ? u.job_title : P.roleLabel(c.locale, u.role), avatar: avatarUrl(u.avatar),
  }))
  return { page: 'Pos/ChooseCashier', props: { employees, currentId: (await Cashier.current(c))?.id ?? null } }
}

export async function me(c: Ctx): Promise<Reply> {
  const u = (await first(`select *, to_char(created_at, 'YYYY-MM-DD') as joined from users where id = $1`, [c.user.id]))!
  const label = P.roleLabel(c.locale, u.role)
  const slips = await all(
    `select l.id, l.basic, l.allowances, l.overtime, l.deductions, l.net, l.paid, to_char(l.paid_at, 'YYYY-MM-DD') as paid_at, r.period::text as period, r.status
       from payroll_lines l join payroll_runs r on r.id = l.payroll_run_id where l.user_id = $1 and r.business_id = $2 and r.status != $3 order by l.id desc limit 12`,
    [c.user.id, c.bid, C.PAYROLL_DRAFT]
  )
  const shown = (await scalar(`select value from settings where business_id = $1 and key = 'staff_sees_performance' limit 1`, [c.bid])) === '1'
  return {
    page: 'Pos/Me',
    props: {
      me: {
        name: u.name, email: u.email, phone: u.phone, avatar: avatarUrl(u.avatar), jobTitle: u.job_title && u.job_title !== '0' ? u.job_title : label, roleLabel: label,
        branch: u.branch, status: u.status, joined: u.joined,
      },
      salary: { basic: fl(u.basic_salary), allowances: fl(u.allowances), monthly: fl(u.basic_salary) + fl(u.allowances) },
      payslips: slips.map((l) => ({
        id: Number(l.id), period: l.period ? fY(c.locale, parse(l.period)) : '—', basic: fl(l.basic), allowances: fl(l.allowances), overtime: fl(l.overtime), deductions: fl(l.deductions),
        net: fl(l.net), paid: Boolean(l.paid), paidAt: l.paid_at, status: l.status,
      })),
      sales: shown ? await mySales(c) : null,
    },
  }
}
/** ما باعه هو — لا طلباتُ المحلّ */
async function mySales(c: Ctx) {
  const today = `ordered_at::date = (now() at time zone 'Asia/Muscat')::date`
  const month = `ordered_at >= date_trunc('month', now() at time zone 'Asia/Muscat') and ordered_at < date_trunc('month', now() at time zone 'Asia/Muscat') + interval '1 month'`
  const r = (await first(
    `select sum(total) filter (where ${today}) as day, count(*) filter (where ${today})::int as days, sum(total) filter (where ${month}) as month, count(*) filter (where ${month})::int as months, count(*)::int as n
       from orders where business_id = $1 and user_id = $2 and is_held = false and status != $3`,
    [c.bid, c.user.id, C.CANCELLED]
  ))!
  return { todayTotal: r3(fl(r.day)), todayCount: r.days, monthTotal: r3(fl(r.month)), monthCount: r.months, allCount: r.n }
}

export const orders = async (c: Ctx): Promise<Reply> => ({ page: 'Pos/Orders', props: { heldOrders: await R.held(c) } })
export const payments = async (c: Ctx): Promise<Reply> => ({ page: 'Pos/Payments', props: { receipts: await R.receipts(c, { limit: 500, today: true }) } })
/** Demo::currentBranchName */
const branchName = async (c: Ctx): Promise<string> => (c.branchId ? await scalar('select name from branches where id = $1', [c.branchId]) : null) ?? c.t('كل الفروع')
export const receipts = async (c: Ctx): Promise<Reply> => ({
  page: 'Pos/Receipts',
  props: { receipts: R.visible(c, await R.receipts(c)), showsAmounts: R.showsAmounts(c), branchName: await branchName(c) },
})
export async function searchReceipts(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const q = queryText(c, request)
  if ([...q].length < 2) return { json: { receipts: [] } }
  return { json: { receipts: R.visible(c, await R.receipts(c, { search: q, limit: 50 })) } }
}
/** ‎trim((string) $request->query('q', ''))‎ */
const queryText = (_c: Ctx, request: LaravelRequest): string => { const v = request.input('q', ''); return typeof v === 'string' ? v.replace(/^[ \n\r\t\v\0]+|[ \n\r\t\v\0]+$/g, '') : v === null ? '' : String(toJs(v)) }
export async function showReceipt(c: Ctx): Promise<Reply> {
  const number = String(c.http.params.number)
  const receipt = (await R.receipts(c, { search: number, limit: 50 })).find((r) => r.number === number)
  if (!receipt) throw new Abort(404)
  return { json: { receipt } }
}

const SOLD = `o.is_held = false and o.status != '${C.CANCELLED}' and o.customer_id = c.id`
const ISSUED = `pi.status = 'صادرة' and pi.customer_id = c.id and pi.business_id = c.business_id`
export async function customers(c: Ctx): Promise<Reply> {
  const s = await flagSettings(c.bid)
  const rows = await all(
    `select c.*,
        (select o.number from orders o where ${SOLD} order by o.ordered_at desc, o.id desc limit 1) as last_invoice,
        (select o.total from orders o where ${SOLD} order by o.ordered_at desc, o.id desc limit 1) as last_invoice_total,
        ((select count(*) from orders o where ${SOLD} and o.business_id = c.business_id)
          + (select count(*) from customer_invoices pi where ${ISSUED} and not exists (select 1 from customer_invoice_orders pl where pl.customer_invoice_id = pi.id)))::int as purchases_count,
        ((select coalesce(sum(o.total), 0) from orders o where ${SOLD} and o.business_id = c.business_id)
          + (select coalesce(sum(pi.total), 0) from customer_invoices pi where ${ISSUED} and not exists (select 1 from customer_invoice_orders pl where pl.customer_invoice_id = pi.id))
          - (select coalesce(sum(pn.amount), 0) from customer_credit_notes pn join customer_invoices pi on pi.id = pn.customer_invoice_id where ${ISSUED} and pn.source = '${C.NOTE_MANUAL}'
              and not exists (select 1 from customer_credit_note_orders pcn join orders pco on pco.id = pcn.order_id where pcn.customer_credit_note_id = pn.id and pco.status = '${C.CANCELLED}'))
          + (select coalesce(sum(pd.amount), 0) from customer_debit_notes pd join customer_invoices pi on pi.id = pd.customer_invoice_id where ${ISSUED})) as purchases_total
       from customers c where c.business_id = $1 and c.deleted_at is null order by c.id`,
    [c.bid]
  )
  return {
    page: 'Pos/Customers',
    props: {
      customers: rows.map((r) => ({
        id: Number(r.id), name: r.name, name_en: r.name_en, label: r.name, phone: r.phone, email: r.email, orders: r.purchases_count, total_spent: r3(fl(r.purchases_total)),
        last_invoice: r.last_invoice, last_invoice_total: r.last_invoice === null ? null : fl(r.last_invoice_total), points: r.points, context: context(r as unknown as Flagged, s),
      })),
    },
  }
}
export async function syncCustomers(c: Ctx, request: LaravelRequest): Promise<Reply> {
  await request.validateSet(customerRules.sync())
  // ترتيبُ المفاتيح وأنواعُها كما في PHP: ‎is_numeric‎ على المفتاح
  const have = new Map<number, string>()
  for (const [k, v] of (request.input('have') as any).entries()) {
    const n = typeof k === 'number' ? k : /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(k) ? Math.trunc(Number(k)) : -1
    if (n >= 0 && n < C.CUSTOMER_BUCKETS) have.set(n, String(v))
  }
  return { json: { business: c.bid, ...sync(await tillRows(c.bid), have) }, flags: { unicode: true, slashes: true }, cache: NO_STORE }
}
export async function tillCustomer(c: Ctx): Promise<Reply> {
  const id = String(c.http.params.customer)
  if (BigInt(id) > 9223372036854775807n) throw new Error('TypeError: int $customer') // كما في Laravel: 500 (معاملُ المتحكّم int)
  const row = (await tillRows(c.bid, id))[0]
  const flags = { unicode: true, slashes: true }
  return row ? { json: { customer: row }, flags, cache: NO_STORE } : { json: { message: c.t('هذا العميل لم يعد موجودًا') }, status: 404, flags, cache: NO_STORE }
}

export async function settings(c: Ctx): Promise<Reply> {
  const rows = await all('select value, key from settings where business_id = $1', [c.bid])
  return { page: 'Pos/Settings', props: { settings: rows.length ? Object.fromEntries(rows.map((r) => [r.key, r.value])) : [], branchName: await branchName(c) } }
}

/** PageController::tillProps */
export async function tillProps(c: Ctx) {
  const ticket = await Ticket.issue(c)
  return { ticket, viewer: { user: c.user.id, cashier: (await Cashier.current(c))?.id ?? null, seesOthers: P.isOwner(c.user) } }
}
export const tillTicket = async (c: Ctx): Promise<Reply> => ({ json: await tillProps(c), flags: { slashes: true }, cache: NO_STORE })

export async function stockFeed(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const scope = TillStock.scope(c.bid, c.activeBranchId)
  const known: Record<string, unknown> = {}
  if (c.http.request.method() === 'POST') for (const k of ['v', 'b', 'h', 'scope']) known[k] = toJs(request.input(k))
  if (known.scope !== undefined && known.scope !== null && known.scope !== scope) return { json: { scope_changed: true, scope }, status: 409 }
  return { json: { ...TillStock.answer(await TillStock.rows(c.bid, c.activeBranchId), known, scope), updated_at: his(appNow()) } }
}
export async function outboxStatus(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const { uuids } = await request.validateSet(posRules.outboxStatus())
  const rows = await all('select client_uuid, number, total from orders where business_id = $1 and client_uuid = any($2)', [c.bid, [...new Set(Object.values(uuids as object).map(String))]])
  return { json: { saved: Object.fromEntries(rows.map((r) => [r.client_uuid, { invoice: r.number, total: r3(fl(r.total)) }])) }, flags: { unicode: true, slashes: true }, cache: NO_STORE }
}

export async function setup(c: Ctx): Promise<Reply> {
  if (c.device || Object.hasOwn(c.session, 'impersonator_id')) return { to: routeUrl('pos.index') }
  const businessName = c.shop.business.name ?? c.t('متجري')
  return working(c, async (x): Promise<Reply> => {
    if (!(await Activation.mayActivate(x, c.user, c.bid))) return { page: 'Pos/DeviceNotActivated', props: { businessName } }
    const previous = await previousDevice(c.cookies, c.bid)
    const branches = await x.q('select id, name from branches where business_id = $1 and deleted_at is null order by id', [c.bid])
    const manager: number[] = []
    for (const b of branches) if (await Activation.newNeedsSettings(x, c.bid, b.id, c.user)) manager.push(b.id)
    const devices = await x.q(
      `select d.*, b.name as branch_name, (select count(*) from pos_peripherals p where p.pos_device_id = d.id and p.active = true and p.type = $2) as printers
         from pos_devices d left join branches b on b.id = d.branch_id and b.deleted_at is null where d.business_id = $1 order by d.id desc`,
      [c.bid, C.PRINTER]
    )
    const now = stamp()
    return {
      page: 'Pos/DeviceSetup',
      props: {
        branches: branches.map((b) => ({ value: b.id, label: b.name })), businessName, canReplace: Activation.mayReplace(c.user), newNeedsManager: manager, previous: previous?.id ?? null,
        devices: devices.map((d) => ({
          id: d.id, name: d.name, branchId: d.branch_id, branch: d.branch_name ?? '—', active: d.status === C.DEVICE_ACTIVE, printers: Number(d.printers),
          lastSeen: d.last_seen_at === null ? null : diffForHumans(d.last_seen_at, now, c.locale), version: Activation.version(deviceRow(d)),
        })),
      },
    }
  })
}

/** صندوقُ هذا المتصفّح — ومن متجر الجلسة وحده */
export const terminal = (c: Ctx) => (c.device && c.device.business_id === c.bid ? c.device : null)
export async function printJobs(c: Ctx): Promise<Reply> {
  const device = terminal(c)
  return working(c, async (x) => {
    const serves = device !== null && (await Jobs.serves(x, device))
    if (!serves) return { json: { designated: false, waiting: 0, awaiting: [] } }
    await Jobs.expireClaims(x, c, device.business_id)
    const waiting = await Jobs.waitingFor(x, device)
    const awaiting: unknown[] = []
    for (const job of await Jobs.awaiting(x, device)) awaiting.push({ id: job.id, number: await Jobs.numberOf(x, job) })
    return { json: { designated: true, waiting, awaiting } }
  })
}
