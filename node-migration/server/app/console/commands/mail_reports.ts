import { command, OK } from '../define.js'
import { type Ctx, type Row, flt, num } from '../ctx.js'
import { APP_TZ, DateTime, now, stamp } from '../clock.js'
import { chunk } from '../support/eloquent.js'
import { currencyFor, format } from '../support/money.js'
import { roundN } from '../../t5/round.js'
import { send } from '../mail.js'
import { dailySummary, soldBetween } from '../support/day_figures.js'
import { type Alert, dailySummary as dailyPage, lowStock, monthlyReport, smartAlerts } from '../mail_templates.js'

const SOLD = `is_held = false and status <> 'ملغي'`
const eachWithEmail = (x: Ctx, fn: (b: Row) => Promise<void>) => chunk(x, 'select * from businesses where email is not null order by id asc', [], 1000, fn)
/** مطفأٌ صراحةً: الغائبُ يعمل */
const muted = async (x: Ctx, bid: number, key: string) => (await x.one('select value from settings where business_id = $1 and key = $2 limit 1', [bid, key]))?.value === '0'
/** أسماءُ الشهور كما يكتبها Carbon بالعربيّة */
export const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']

/** LowStockAlerts */
export const alertsLowStock = command({
  name: 'alerts:low-stock', description: 'إرسال تنبيهات بريدية لانخفاض المخزون لكل متجر',
  async run(x) {
    let sent = 0
    await eachWithEmail(x, async (b) => {
      if (await muted(x, Number(b.id), 'notify_smart_alerts')) return
      const low = (await x.q('select * from products where business_id = $1 and tracks_stock = true and quantity < alert_qty and deleted_at is null order by quantity asc', [b.id])) as any[]
      if (!low.length) return
      await send(x, b.email, x.__('تنبيه انخفاض المخزون — :business', { business: b.name }), lowStock(x, b.name, low))
      x.line(x.__('✓ :name — :count منتج → :email', { name: b.name, count: low.length, email: b.email }))
      sent++
    })
    x.info(sent ? x.__('تم إرسال :count تنبيه.', { count: sent }) : x.__('لا توجد متاجر بحاجة لتنبيه.'))
    return OK
  },
})

/** Demo::smartAlertsFor — تراجعُ مبيعات الشهر، وثلاثةُ عملاء غابوا ستّين يومًا */
async function smartFor(x: Ctx, bid: number): Promise<Alert[]> {
  const alerts: Alert[] = []
  const sum = async (a: DateTime, b: DateTime) => num((await x.one(`select sum(total) as s from orders where business_id = $1 and ${SOLD} and ordered_at between $2 and $3`, [bid, stamp(a), stamp(b)]))!.s)
  const month = now().startOf('month'), last = month.minus({ months: 1 })
  const cur = await sum(month, month.endOf('month')), prev = await sum(last, last.endOf('month'))
  if (prev > 0) {
    const delta = roundN(((cur - prev) / prev) * 100, 1)
    if (delta < 0) alerts.push({ type: x.__('تراجع المبيعات'), text: x.__('انخفضت مبيعات هذا الشهر بنسبة :pct% مقارنةً بالشهر السابق', { pct: flt(Math.abs(delta)) }), color: 'danger' })
  }
  const cutoff = stamp(now().minus({ days: 60 }))
  const all = await x.q(`select customers.*, (select max(orders.ordered_at) from orders where customers.id = orders.customer_id and ${SOLD.replace('status', 'orders.status')}) as last_sold_at from customers where business_id = $1 and customers.deleted_at is null`, [bid])
  for (const c of all.filter((r) => r.last_sold_at && r.last_sold_at < cutoff).slice(0, 3)) alerts.push({ type: x.__('عميل متعثّر'), text: x.__('العميل «:name» لم يشترِ منذ أكثر من 60 يومًا', { name: c.name }), color: 'info' })
  return alerts
}
/** SmartAlerts */
export const alertsSmart = command({
  name: 'alerts:smart', description: 'إرسال التنبيهات الذكية بالبريد لكل متجر',
  async run(x) {
    let sent = 0
    await eachWithEmail(x, async (b) => {
      if (await muted(x, Number(b.id), 'notify_smart_alerts')) return
      const alerts = await smartFor(x, Number(b.id))
      if (!alerts.length) return
      await send(x, b.email, x.__('تنبيهات ذكية — :business', { business: b.name }), smartAlerts(x, b.name, alerts))
      x.line(x.__('✓ :name — :count تنبيه → :email', { name: b.name, count: alerts.length, email: b.email }))
      sent++
    })
    x.info(sent ? x.__('تم إرسال :count رسالة تنبيهات.', { count: sent }) : x.__('لا توجد تنبيهات لإرسالها.'))
    return OK
  },
})

/** EmailMonthlyReports — الشهرُ السابق ما لم يُسمَّ شهر */
export const reportsEmail = command({
  name: 'reports:email', description: 'إرسال تقرير الأداء الشهري بالبريد لأصحاب المتاجر',
  options: [{ name: 'month', value: true, description: 'شهر بصيغة YYYY-MM (افتراضي: الشهر السابق)' }],
  async run(x, input) {
    const raw = input.value('month'); let start = now().startOf('month').minus({ months: 1 })
    if (raw !== null && raw !== '' && raw !== '0') {
      const m = /^(\d{4})-(0?[1-9]|1[0-2])$/.exec(raw); if (!m) throw new Error(`invalid month: ${raw}`)
      // createFromFormat('Y-m') يُبقي يومَ اليوم: في 31 من الشهر يفيض شهرٌ من 30 إلى الذي يليه — كما في Laravel (LARAVEL-DIFFERENCES C3-6)
      start = DateTime.fromObject({ year: Number(m[1]), month: Number(m[2]), day: 1 }, { zone: APP_TZ }).plus({ days: now().day - 1 }).startOf('month')
    }
    const window = [stamp(start), stamp(start.endOf('month'))], period = `${MONTHS[start.month - 1]} ${start.year}`
    let sent = 0
    await eachWithEmail(x, async (b) => {
      const t = (await x.one(`select sum(total) as s, count(*) as n from orders where business_id = $1 and ${SOLD} and ordered_at between $2 and $3`, [b.id, ...window]))!
      const taken = num(t.s), orders = Number(t.n), sales = (await soldBetween(x, Number(b.id), start, start.plus({ months: 1 }))).gross
      if (orders === 0 && sales <= 0) return
      const top = await x.one(`select name, sum(quantity) as q from order_items where exists (select 1 from orders where order_items.order_id = orders.id and business_id = $1 and ${SOLD} and ordered_at between $2 and $3) group by name order by q desc limit 1`, [b.id, ...window])
      const cur = await currencyFor(x, Number(b.id))
      const stats = [{ label: x.__('إجمالي المبيعات'), value: format(x, sales, cur) }, { label: x.__('عدد الطلبات'), value: String(orders) }, { label: x.__('متوسط قيمة الطلب'), value: format(x, orders ? taken / orders : 0, cur) }, { label: x.__('المنتج الأكثر مبيعًا'), value: top?.name ?? '—' }]
      await send(x, b.email, x.__('تقرير أداء :period — :business', { period, business: b.name }), monthlyReport(x, b.name, period, stats, cur.code))
      x.line(`✓ ${b.name} → ${b.email}`)
      sent++
    })
    x.info(sent ? x.__('تم إرسال :count تقرير عن :period.', { count: sent, period }) : x.__('لا توجد متاجر ذات نشاط لإرسال تقارير.'))
    return OK
  },
})

const DAYS = ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد']
/** DailySummary — متجرٌ لم يبع اليوم لا يُراسَل */
export const reportDailySummary = command({
  name: 'report:daily-summary', description: 'إرسال ملخّص الأداء اليومي بالبريد لأصحاب المتاجر',
  options: [{ name: 'date', value: true, description: 'تاريخ بصيغة YYYY-MM-DD (افتراضي: اليوم)' }],
  async run(x, input) {
    const raw = input.value('date'); let date = now().startOf('day')
    if (raw !== null && raw !== '' && raw !== '0') { date = DateTime.fromFormat(raw, 'yyyy-M-d', { zone: APP_TZ }); if (!date.isValid) throw new Error(`invalid date: ${raw}`) }
    const label = `${DAYS[date.weekday - 1]}، ${date.day} ${MONTHS[date.month - 1]} ${date.year}`
    let sent = 0
    await eachWithEmail(x, async (b) => {
      const bid = Number(b.id)
      if (await muted(x, bid, 'notify_daily_summary')) return
      const d = await dailySummary(x, bid, date)
      if (d.orders === 0 && d.sales <= 0) return
      const cur = await currencyFor(x, bid), money = (v: number) => format(x, v, cur)
      await send(x, b.email, x.__('ملخّص اليوم — :business', { business: b.name }), dailyPage(x, b.name, d, label, money))
      x.line(`✓ ${b.name} — ${money(d.sales)} → ${b.email}`)
      sent++
    })
    x.info(sent ? x.__('تم إرسال :count ملخّص يومي.', { count: sent }) : x.__('لا نشاط اليوم — لم يُرسَل شيء.'))
    return OK
  },
})
