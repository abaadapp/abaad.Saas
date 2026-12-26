/** C8 — RibbonPortal\Account وأجزاءُ صفحته: المشترياتُ والنقاطُ والقواعد كما يراها العميل (resources/views/portal/ribbon/_*.blade.php) */
import { baseCurrency, format } from '../../reports/money.js'
import { fl, numberFormat, parse, r3, ymd, DAY } from '../../reports/php.js'
import { list, raw, sql, when, type Row } from '../../reports/sql.js'
import { featureAllowed, loadShop } from '../../settings/business.js'
import { all } from '../../settings/rows.js'
import { rulesFrom } from '../../t3/loyalty.js'
import { C } from '../constants.js'
import { row, rows, type Reading } from './ctx.js'
import { ISSUED } from './invoice_sql.js'
import { lastPurchase, PURCHASES, purchasesCount, purchasesTotal } from './purchases.js'
import { forCustomer } from './register.js'

export type Lang = 'ar' | 'en'
export const PAGE = 10
const MOST = 50
export function say(lang: Lang, key: string, vars: Record<string, unknown> = {}): string {
  const text = (C.PORTAL.TEXTS[lang] as Record<string, string>)[key] ?? key
  return Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(`:${k}`, () => String(v)), text)
}
export const e = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
/** يومٌ بصيغة Y-m-d. وما زاد على أيّام شهره (31 فبراير) ينزاح إلى الشهر التالي كما في Carbon، وما خرج عن 1–31 و1–12 يُهمل */
const day = (v: unknown): number | null =>
  typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v) ? parse(v) : null
const within = (limit: number) => Math.max(1, Math.min(MOST, limit))
const STATES: Record<string, string> = {
  [C.REGISTER.PAID]: 'paid',
  [C.REGISTER.PARTIAL]: 'partial',
  [C.REGISTER.UNPAID]: 'unpaid',
  [C.REGISTER.VOID]: 'void',
}
const KINDS: Record<string, string> = { pos: 'kind.pos', website: 'kind.website' }
type Page = { rows: { key: string; html: string }[]; more: boolean }

/** Account::move: ما جرى للنقاط في حركةٍ */
export function move(p: Row): string {
  const starts = (s: string) => String(p.note ?? '').startsWith(s)
  const key = String(p.source_key ?? '')
  if (p.type === 'adjust') return 'adjusted'
  if (starts('تصحيح فاتورة')) return 'corrected'
  if (p.type === 'redeem') return starts('إلغاء فاتورة') || starts('عكس نقاط') ? 'reversed' : 'used'
  return key.startsWith('till-return:') || key.includes(':redeem:') || starts('ردّ نقاط')
    ? 'returned'
    : 'earned'
}

export class Account {
  constructor(
    private readonly r: Reading,
    private readonly customer: Row,
    private readonly lang: Lang
  ) {}
  private t = (key: string, vars?: Record<string, unknown>) => say(this.lang, key, vars)
  private id = () => Number(this.customer.id)
  private async money() {
    const currency = await baseCurrency(this.r)
    return (v: number) => format(this.r, v, currency)
  }

  async purchases(filter: Row, offset: number, limit = PAGE): Promise<Page> {
    const term = String(filter.q ?? '')
      .replace(/[%_\\]/g, '')
      .trim()
    const like = `%${term}%`
    const [from, to] = [day(filter.from), day(filter.to)]
    const size = within(limit)
    const found = await rows(
      this.r,
      sql`select r.* from ${forCustomer(this.r.bid, this.id())} where true${when(
        term !== '',
        () => sql` and (r.number ilike ${like} or r.cover_number ilike ${like})`
      )}${when(from !== null, () => sql` and r.sold_at >= ${`${ymd(from!)} 00:00:00`}`)}${when(
        to !== null,
        () => sql` and r.sold_at < ${`${ymd(to! + DAY)} 00:00:00`}`
      )} order by r.sold_at desc, r.kind asc, r.id desc limit ${raw(String(size + 1))} offset ${Math.max(0, offset)}`
    )
    const shown = found.slice(0, size)
    const covers = shown.filter((x) => x.kind === 'order' && x.cover_id).map((x) => x.cover_id)
    // فاتورةٌ صادرةٌ باسمه هو وحدها تُفتح له
    const numbers = new Map(
      covers.length
        ? (
            await rows(
              this.r,
              sql`select id, number from customer_invoices where business_id = ${this.r.bid} and customer_id = ${this.id()}
                and status = ${ISSUED} and id in (${list(covers)})`
            )
          ).map((x) => [Number(x.id), String(x.number)])
        : []
    )
    const money = await this.money()
    return {
      rows: shown.map((x) => ({ key: `${x.kind}-${x.id}`, html: this.rowHtml(x, numbers, money) })),
      more: found.length > size,
    }
  }
  private rowHtml(x: Row, covers: Map<number, string>, money: (v: number) => string): string {
    const { t } = this
    const order = x.kind === 'order'
    const credited = r3(fl(x.credited))
    const cover = order && x.cover_id ? covers.get(Number(x.cover_id)) : undefined
    const what = order ? (KINDS[x.source] ?? 'kind.order') : 'kind.invoice'
    const state = STATES[x.pay_state] ?? 'unpaid'
    const paper = `/my/paper/${x.kind}/${x.id}`
    const at = x.sold_at === null ? '' : String(x.sold_at)
    return `<li class="row" data-key="${x.kind}-${x.id}" data-testid="portal-row">
    <div class="who">
        <strong class="num" data-testid="portal-number">${e(x.number)}</strong>
        <span class="muted sm">${e(t(what))}${cover === undefined ? '' : ` · ${e(t('cover'))} <span class="num">${e(cover)}</span>`}</span>
    </div>
    <div class="when sm muted"><span class="num">${at.slice(0, 10)}</span>${order && at ? ` <span class="num">${at.slice(11, 16)}</span>` : ''}</div>
    <div class="sum">
        <strong>${e(money(fl(x.amount)))}</strong>
        ${credited > 0.0005 ? `<span class="muted sm">${e(t('credited'))} −${e(money(credited))}</span>` : ''}    </div>
    <span class="state ${state}" data-testid="portal-state">${e(t(`state.${state}`))}</span>
    <div class="acts">
        <a class="btn sm" href="${paper}" data-testid="portal-view">${e(t('view'))}</a>
        <a class="btn sm text" href="${paper}/pdf?download=1" data-testid="portal-pdf">PDF</a>
        ${cover === undefined ? '' : `            <a class="btn sm text" href="/my/paper/invoice/${x.cover_id}" data-testid="portal-cover"><span class="num">${e(cover)}</span></a>\n        `}    </div>
</li>
`
  }

  async summaryHtml(): Promise<string> {
    const { t } = this
    const x = (await row(
      this.r,
      sql`select ${PURCHASES} from customers where business_id = ${this.r.bid} and id = ${this.id()}`
    ))!
    const money = await this.money()
    return `<div class="stats" data-testid="portal-summary">
    <div class="stat hero"><span>${e(t('points'))}</span><strong><span class="num" data-testid="portal-points">${numberFormat(this.customer.points)}</span> <small>${e(t('pointsUnit'))}</small></strong></div>
    <div class="stat"><span>${e(t('totalSpent'))}</span><strong data-testid="portal-total">${e(money(purchasesTotal(x)))}</strong></div>
    <div class="stat"><span>${e(t('purchasesCount'))}</span><strong class="num" data-testid="portal-count">${numberFormat(purchasesCount(x))}</strong></div>
    <div class="stat"><span>${e(t('lastPurchase'))}</span><strong class="num" data-testid="portal-last">${e(lastPurchase(x)?.date ?? t('none'))}</strong></div>
</div>
`
  }

  async points(offset = 0): Promise<Page & { earned: number; used: number }> {
    const mine = 'from point_transactions where business_id = $1 and customer_id = $2'
    const owner = [this.r.bid, this.id()]
    let [earned, used] = [0, 0]
    for (const p of await all(`select type, points, source_key, note ${mine}`, owner)) {
      const kind = move(p)
      if (['earned', 'reversed', 'corrected'].includes(kind)) earned += p.points
      if (['used', 'returned'].includes(kind)) used -= p.points
    }
    const found = await all(
      `select *, to_char(created_at, 'YYYY-MM-DD HH24:MI') as at ${mine} order by id desc limit ${PAGE + 1} offset $3`,
      [...owner, Math.max(0, offset)]
    )
    return {
      earned: Math.max(0, earned),
      used: Math.max(0, used),
      rows: found.slice(0, PAGE).map((p) => ({ key: `p-${p.id}`, html: this.pointHtml(p) })),
      more: found.length > PAGE,
    }
  }
  private pointHtml(p: Row): string {
    const n = Number(p.points)
    return `<li class="pt" data-key="p-${p.id}" data-testid="portal-point">
    <div><strong>${e(this.t(`move.${move(p)}`))}</strong><span class="muted sm num">${p.at ?? ''}</span></div>
    <div class="amt"><strong class="num ${n >= 0 ? 'plus' : 'minus'}">${n > 0 ? '+' : ''}${numberFormat(n)}</strong><span class="muted sm">${e(this.t('balanceAfter'))} <span class="num">${numberFormat(p.balance_after)}</span></span></div>
</li>
`
  }
  /** قواعدُ المتجر بلغة العميل (Loyalty::rules) */
  async rules(): Promise<string[]> {
    const { t } = this
    const keys = Object.keys(C.LOYALTY)
    const found = await all('select key, value from settings where business_id = $1 and key = any($2) order by id', [
      this.r.bid,
      keys,
    ])
    const saved = Object.fromEntries(found.map((s) => [s.key, s.value]))
    const allowed = featureAllowed(await loadShop(this.r.bid), 'loyalty')
    const r = rulesFrom(saved, C.LOYALTY, allowed)
    const money = await this.money()
    const n = (v: number) => v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')
    if (!r.on) return [t('rule.off')]
    const out = r.earn_rate > 0 ? [t('rule.earn', { n: n(r.earn_rate), amount: money(1) })] : []
    if (!r.redeem) return [...out, t('rule.noRedeem')]
    out.push(
      r.mode === 'percent'
        ? t('rule.percent', { n: r.points, p: n(r.percent) })
        : t('rule.fixed', { n: r.points, amount: money(r.value) })
    )
    if (r.min_points > 0) out.push(t('rule.minPoints', { n: r.min_points }))
    if (r.min_invoice > 0) out.push(t('rule.minInvoice', { amount: money(r.min_invoice) }))
    if (r.max_pct !== null && r.max_pct < 100) out.push(t('rule.maxPct', { p: n(r.max_pct) }))
    if (r.max_amount !== null) out.push(t('rule.maxAmount', { amount: money(r.max_amount) }))
    return [...out, t('rule.where')]
  }
  async pointsHtml(): Promise<string> {
    const { t } = this
    const p = await this.points()
    const rules = await this.rules()
    return `<div class="trio">
    <div><span class="muted sm">${e(t('pointsBalance'))}</span><strong class="num" data-testid="portal-balance">${numberFormat(this.customer.points)}</strong></div>
    <div><span class="muted sm">${e(t('pointsEarned'))}</span><strong class="num">${numberFormat(p.earned)}</strong></div>
    <div><span class="muted sm">${e(t('pointsUsed'))}</span><strong class="num">${numberFormat(p.used)}</strong></div>
</div>
<div class="rules" data-testid="portal-rules">
    <strong>${e(t('pointsHow'))}</strong>
    <ul>${rules.map((line) => `<li>${e(line)}</li>`).join('')}</ul>
</div>
<h3>${e(t('pointsHistory'))}</h3>
${p.rows.length ? '' : `    <p class="muted" style="margin:0">${e(t('pointsNone'))}</p>\n`}<ul class="list" id="pts">${p.rows.map((x) => x.html).join('')}</ul>
<button class="btn sm" type="button" id="pts-more" ${p.more ? '' : ' hidden '}>${e(t('more'))}</button>
`
  }
}
