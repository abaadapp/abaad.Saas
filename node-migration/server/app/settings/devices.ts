/** C4 — أجهزةُ البيع وملحقاتها: Pos\DeviceController (من لوحة التاجر) وPos\PeripheralController وPrintJobs::release */
import { createHash, timingSafeEqual } from 'node:crypto'
import type { PoolClient } from 'pg'
import type { LaravelRequest } from '../core/validation/index.js'
import * as deviceRules from '../core/validation/generated/pos_device_controller.js'
import * as rules from '../core/validation/generated/pos_peripheral_controller.js'
import { appKey } from '../t4/env.js'
import { decryptLaravelCookie, parseCookies } from '../t4/laravel_cookie.js'
import { logActivity, NOW, randomToken } from './activity.js'
import { branchOptions } from './branches.js'
import { C } from './constants.js'
import { diffForHumans } from './human.js'
import { back, modelNotFound, type Ctx, type Reply } from './http.js'
import {
  all,
  exists,
  first,
  idParam,
  insertRow,
  rowCount,
  saveRow,
  scalar,
  transaction,
} from './rows.js'
import { assess, receiptPrinter } from './till_health.js'

type Row = Record<string, any>
const { PRINTER } = C.PERIPHERALS
const refuse = (msg: string): Reply => back({ msg, type: 'danger' })
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

async function findDevice(c: Ctx, id: unknown): Promise<Row> {
  const row = await first('select * from pos_devices where business_id = $1 and id = $2', [
    c.bid,
    idParam(id),
  ])
  if (!row) throw modelNotFound('PosDevice', id)
  return row
}
const printsPreparations = (c: Ctx): boolean => c.shop.business.customer_invoice_preparation_enabled

// ───── طابور الطباعة ─────
/** ‎PrintJobs::release‎: ورقُ صندوقٍ لم يعد يستلمه يُوجَّه إلى صندوقٍ معيَّنٍ في فرعه، أو يبقى لفرعه كلِّه */
export async function releaseJobs(tx: PoolClient, c: Ctx, device: Row): Promise<void> {
  const jobs = await all(
    "select * from print_jobs where business_id = $1 and status = 'pending' and pos_device_id = $2 order by id",
    [device.business_id, device.id],
    tx
  )
  for (const job of jobs) {
    const eligible = await all(
      `select d.id::int as id, d.name from pos_devices d where d.business_id = $1 and d.status = $2 and d.branch_id = $3
          and exists (select 1 from pos_peripherals p where p.pos_device_id = d.id and p.active and p.type = $4 and p.auto_print_customer_invoices) order by d.id`,
      [job.business_id, C.DEVICE_ACTIVE, job.branch_id, PRINTER],
      tx
    )
    if (eligible.some((d) => d.id === Number(job.pos_device_id))) continue
    const to = eligible[0] ?? null
    const moved = await rowCount(
      `update print_jobs set pos_device_id = $3, updated_at = ${NOW} where id = $1 and status = 'pending' and pos_device_id = $2`,
      [job.id, device.id, to?.id ?? null],
      tx
    )
    if (moved !== 1) continue
    const number = await scalar(
      `select i.number from customer_invoice_preparations p join customer_invoices i on i.id = p.customer_invoice_id and i.business_id = $1 where p.business_id = $1 and p.id = $2`,
      [job.business_id, job.subject_id],
      tx
    )
    const what = to ? `وُجّهت إلى «${to.name}» في فرعها` : 'تنتظر صندوقًا يُعيَّن في فرعها'
    await logActivity(
      tx,
      c,
      'status',
      `ورقة الصندوق${number ? ` للفاتورة ${number}` : ''}: لم يعد صندوق «${device.name}» يستلمها — ${what}`,
      { subjectId: Number(job.subject_id), subjectType: job.subject_type }
    )
  }
}
/** ‎PosTerminal::revoke‎: الرمزُ يصير هاشَ عشوائيّ لا يُعرف أصلُه، والصندوقُ ملغى */
export async function revokeDevice(tx: PoolClient, c: Ctx, device: Row): Promise<void> {
  await saveRow(tx, 'pos_devices', device, {
    status: C.DEVICE_REVOKED,
    token_hash: sha256(randomToken(64)),
  })
  await releaseJobs(tx, c, device)
}

// ───── القراءة ─────
/** ‎PosTerminal::current‎: الجهازُ المفعَّل على هذا المتصفّح. وفي جلسة الدعم كعكةُ الجهاز ليست للمتجر */
async function currentDevice(c: Ctx): Promise<number | null> {
  if (c.impersonator) return null
  const cookies = parseCookies(c.http.request.header('cookie'))
  const [, id, token] =
    /^([^|]*)\|(.*)$/s.exec(
      decryptLaravelCookie(C.POS_COOKIE, cookies[C.POS_COOKIE], appKey) ?? ''
    ) ?? []
  if (token === undefined) return null
  const device = await first('select * from pos_devices where id = $1 and status = $2', [
    idParam(id),
    C.DEVICE_ACTIVE,
  ])
  if (!device) return null
  const [stored, given] = [Buffer.from(device.token_hash), Buffer.from(sha256(token))]
  return stored.length === given.length && timingSafeEqual(stored, given) ? Number(device.id) : null
}
/** ‎BankAccount::displayName‎ */
const bankName = (c: Ctx, a: Row): string =>
  a.label ||
  (a.bank_name
    ? a.iban
      ? `${a.bank_name} ••${a.iban.slice(-4)}`
      : a.bank_name
    : a.account_name || c.t('حساب بنكي'))

/** ‎DeviceController::panelData‎ — تقرؤها أيضًا الإعدادات ← الأجهزة */
export async function devicesData(c: Ctx) {
  const stamp = (column: string) => `to_char(${column}, 'YYYY-MM-DD HH24:MI:SS')`
  const devices = await all(
    `select d.id::int as id, d.name, d.branch_id::int as branch_id, b.name as branch, d.bank_account_id::int as bank_account_id, d.status, u.name as activated_by,
            ${stamp('d.last_seen_at')} as last_seen_at, ${stamp('d.activated_at')} as activated_at, ${stamp(`now() at time zone '${C.APP_TZ}'`)} as now,
            (select count(*)::int from orders o where o.pos_device_id = d.id) as orders, (select count(*)::int from shifts s where s.pos_device_id = d.id) as shifts
       from pos_devices d left join branches b on b.id = d.branch_id and b.deleted_at is null left join users u on u.id = d.activated_by and u.deleted_at is null
      where d.business_id = $1 order by d.id desc`,
    [c.bid]
  )
  const peripherals = await all(
    'select p.*, p.id::int as id, p.pos_device_id::int as pos_device_id from pos_peripherals p where p.pos_device_id = any($1::bigint[]) order by p.id',
    [devices.map((d) => d.id)]
  )
  const accounts = await all(
    'select * from bank_accounts where business_id = $1 order by is_primary desc, id',
    [c.bid]
  )
  const names = new Map(accounts.map((a) => [Number(a.id), bankName(c, a)]))
  const health = assess(devices, peripherals)
  const current = await currentDevice(c)
  const messages = C.TILL_HEALTH.MESSAGES as Record<string, string>
  return {
    customerInvoicePrinting: printsPreparations(c),
    devices: devices.map((d) => {
      const own = peripherals.filter((p) => p.pos_device_id === d.id)
      const receipt = receiptPrinter(own)
      const issues = health.get(d.id) ?? []
      const certain = issues.filter((i) => i.level === C.TILL_HEALTH.CONFIRMED)
      return {
        id: d.id,
        name: d.name,
        branch: d.branch ?? '—',
        branchId: d.branch_id,
        bankAccountId: d.bank_account_id,
        bankAccount: names.get(d.bank_account_id) ?? null,
        status: d.status,
        lastSeen: d.last_seen_at ? diffForHumans(d.last_seen_at, d.now, c.locale) : '—',
        activatedAt: d.activated_at?.slice(0, 10) ?? '—',
        activatedBy: d.activated_by ?? '—',
        isThis: d.id === current,
        erasable: d.status !== C.DEVICE_ACTIVE && d.orders === 0 && d.shifts === 0,
        orders: d.orders,
        shifts: d.shifts,
        // المؤكَّدُ قبل المظنون
        issues: [...certain, ...issues.filter((i) => !certain.includes(i))].map((i) => ({
          ...i,
          message: c.t(messages[i.code]),
        })),
        peripherals: own.map((p) => ({
          id: p.id,
          name: p.name,
          type: p.type,
          connection: p.connection,
          model: p.model,
          address: p.address,
          port: p.port,
          paperWidth: p.paper_width,
          autoPrint: p.auto_print,
          autoPrintWebsite: p.auto_print_website_confirm,
          autoPrintCustomerInvoices: p.auto_print_customer_invoices,
          notes: p.notes,
          active: p.active,
          drivable: (C.PERIPHERALS.DRIVABLE as string[]).includes(p.type),
          receipt: p === receipt,
          isReceipt: p.is_receipt_printer,
        })),
      }
    }),
    branches: await branchOptions(c.bid),
    bankAccounts: accounts.map((a) => ({ value: Number(a.id), label: bankName(c, a) })),
    peripheralTypes: C.PERIPHERALS.TYPES,
    drivableTypes: C.PERIPHERALS.DRIVABLE,
    paperWidths: C.PERIPHERALS.PAPER_WIDTHS,
  }
}
export const index = async (c: Ctx): Promise<Reply> => ({
  page: 'Admin/Devices/Index',
  props: await devicesData(c),
})

// ───── الأجهزة ─────
export async function update(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const device = await findDevice(c, c.http.params.id)
  const data = await request.validateSet(deviceRules.update())
  const refused = (field: string, message: string): Reply => ({
    back: true,
    errors: { [field]: message },
    input: false,
  })
  const branch = await first(
    'select * from branches where business_id = $1 and id = $2 and deleted_at is null',
    [c.bid, data.branch_id]
  )
  if (!branch) return refused('branch_id', c.t('هذا الفرع غير متاح.'))
  const account = data.bank_account_id
    ? await first('select * from bank_accounts where business_id = $1 and id = $2', [
        c.bid,
        data.bank_account_id,
      ])
    : null
  if (data.bank_account_id && !account)
    return refused('bank_account_id', c.t('هذا الحساب البنكي ليس من حسابات متجرك.'))
  const moved = device.branch_id !== branch.id
  if (moved && !request.boolean('confirm_move')) {
    const printers = await scalar(
      'select count(*)::int from pos_peripherals where pos_device_id = $1 and type = $2 and active',
      [device.id, PRINTER]
    )
    const bank = account ? bankName(c, account) : c.t('الحساب الرئيسي')
    return refused(
      'confirm_move',
      c.t(
        'نقل الصندوق إلى «:branch» يُبطل تفعيله. طابعاته المفعّلة (:printers) تبقى بعناوينها على شبكة الفرع القديم، وبنك جهاز الشبكة: :bank. راجعها ثم أكّد النقل.',
        { branch: branch.name, printers, bank }
      )
    )
  }
  await transaction(async (tx) => {
    const next = { name: data.name, branch_id: branch.id, bank_account_id: account?.id ?? null }
    await saveRow(tx, 'pos_devices', device, next)
    if (moved) await revokeDevice(tx, c, { ...device, ...next })
    await logActivity(
      tx,
      c,
      'updated',
      moved
        ? `نقل جهاز ${data.name} إلى فرع ${branch.name} — يلزم إعادة تفعيله`
        : 'عدّل جهاز نقطة بيع: ' + data.name,
      { subjectId: Number(device.id) }
    )
  })
  return moved
    ? back({
        msg: c.t('نُقل الجهاز إلى :branch وأُبطل تفعيله — أعد تفعيله من الجهاز نفسه.', {
          branch: branch.name,
        }),
        type: 'warning',
      })
    : back({ msg: c.t('تم حفظ الجهاز'), type: 'success' })
}
export async function revoke(c: Ctx): Promise<Reply> {
  const device = await findDevice(c, c.http.params.id)
  await transaction(async (tx) => {
    await revokeDevice(tx, c, device)
    await logActivity(tx, c, 'deleted', 'ألغى تفعيل جهاز: ' + device.name, {
      subjectId: Number(device.id),
    })
  })
  return back({ msg: c.t('أُلغي تفعيل الجهاز'), type: 'warning' })
}
export async function destroy(c: Ctx): Promise<Reply> {
  const device = await findDevice(c, c.http.params.id)
  if (device.status === C.DEVICE_ACTIVE)
    return refuse(c.t('هذا الصندوق ما زال مفعَّلًا — ألغِ تفعيله أوّلًا، ثم احذف سجلّه.'))
  const count = (table: string) =>
    scalar(`select count(*)::int from ${table} where pos_device_id = $1`, [device.id])
  const [orders, shifts] = [await count('orders'), await count('shifts')]
  if (orders > 0 || shifts > 0)
    return refuse(
      c.t(
        'على «:name» — الفواتير: :orders · الورديات: :shifts. حذف سجلّه يمحو نسبتَها إليه، فلا يُعرف من أيّ صندوق خرجت. يبقى ملغًى في القائمة.',
        { name: device.name, orders, shifts }
      )
    )
  await transaction(async (tx) => {
    await logActivity(tx, c, 'deleted', 'حذف سجلّ جهاز: ' + device.name, {
      subjectId: Number(device.id),
    })
    await releaseJobs(tx, c, device)
    await tx.query('delete from pos_devices where id = $1', [device.id])
  })
  return back({ msg: c.t('حُذف سجلّ الجهاز'), type: 'warning' })
}

// ───── الملحقات ─────
async function findPeripheral(c: Ctx): Promise<{ device: Row; peripheral: Row }> {
  const { device: deviceId, id } = c.http.params
  const device = await findDevice(c, deviceId)
  const peripheral = await first(
    'select * from pos_peripherals where pos_device_id = $1 and id = $2',
    [device.id, idParam(id)]
  )
  if (!peripheral) throw modelNotFound('PosPeripheral', id)
  return { device, peripheral }
}
async function peripheralData(c: Ctx, request: LaravelRequest): Promise<Row> {
  const networkPrinter =
    request.input('connection') === 'network' && request.input('type') === PRINTER
  const data = await request.validateSet(
    rules.validated({ context: networkPrinter ? 'network-printer' : 'default' })
  )
  data.active =
    request.input('active') === null ? !request.all.has('active') : request.boolean('active')
  if (data.connection !== 'network') Object.assign(data, { address: null, port: null })
  const printer = data.type === PRINTER
  const flag = (name: string) => printer && request.boolean(name)
  data.paper_width = printer ? (data.paper_width ?? 80) : null
  data.auto_print = flag('auto_print')
  data.auto_print_website_confirm = flag('auto_print_website_confirm')
  data.auto_print_customer_invoices = flag('auto_print_customer_invoices') && printsPreparations(c)
  if (!printer || request.all.has('is_receipt_printer'))
    data.is_receipt_printer = flag('is_receipt_printer')
  return data
}
/** صندوقٌ واحد لا تُعيَّن له طابعتا إيصال: الكتابةُ خلف قفل صفّه */
async function claimReceipt(tx: PoolClient, device: Row, data: Row, except: unknown = null) {
  if (data.is_receipt_printer)
    await tx.query(
      `update pos_peripherals set is_receipt_printer = false, updated_at = ${NOW} where pos_device_id = $1 and is_receipt_printer and ($2::bigint is null or id <> $2)`,
      [device.id, except]
    )
}
const lockTill = (tx: PoolClient, device: Row) =>
  tx.query('select id from pos_devices where id = $1 for update', [device.id])

export async function addPeripheral(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const device = await findDevice(c, c.http.params.device)
  const data = await peripheralData(c, request)
  await transaction(async (tx) => {
    await lockTill(tx, device)
    // أوّلُ طابعةٍ للصندوق هي طابعةُ إيصاله
    if (
      data.type === PRINTER &&
      !(await exists(
        'select 1 from pos_peripherals where pos_device_id = $1 and type = $2 limit 1',
        [device.id, PRINTER],
        tx
      ))
    )
      data.is_receipt_printer = true
    await claimReceipt(tx, device, data)
    await insertRow(tx, 'pos_peripherals', {
      is_receipt_printer: false,
      ...data,
      business_id: c.bid,
      pos_device_id: device.id,
    })
    await logActivity(tx, c, 'created', `أضاف ملحقًا: ${data.name} — ${device.name}`, {
      subjectId: Number(device.id),
    })
  })
  return back({ msg: c.t('تمت إضافة الجهاز الملحق'), type: 'success' })
}
export async function updatePeripheral(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const { device, peripheral } = await findPeripheral(c)
  const data = await peripheralData(c, request)
  await transaction(async (tx) => {
    await lockTill(tx, device)
    await claimReceipt(tx, device, data, peripheral.id)
    await saveRow(tx, 'pos_peripherals', peripheral, data)
    await logActivity(tx, c, 'updated', 'عدّل ملحقًا: ' + data.name, { subjectId: Number(device.id) })
    await releaseJobs(tx, c, device)
  })
  return back({ msg: c.t('تم حفظ الجهاز الملحق'), type: 'success' })
}
export async function destroyPeripheral(c: Ctx): Promise<Reply> {
  const { device, peripheral } = await findPeripheral(c)
  await transaction(async (tx) => {
    await tx.query('delete from pos_peripherals where id = $1', [peripheral.id])
    await logActivity(tx, c, 'deleted', 'حذف ملحقًا: ' + peripheral.name, {
      subjectId: Number(device.id),
    })
    await releaseJobs(tx, c, device)
  })
  return back({ msg: c.t('حُذف الجهاز الملحق'), type: 'warning' })
}
