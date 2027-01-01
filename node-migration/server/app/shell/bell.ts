/**
 * C10 — جرسُ التاجر: فرعُ المتجر من Demo::buildNotifications وما يجمعه من مصادره، وNotifications (النوع والفرز والحالات).
 * وفرعا مدير المنصّة ومبيعاتها في platform_bell.ts. وأخبارُ رقم واتساب من أصناف C16 ‏(whatsapp_news.ts)، وصناديقُ البيع من C4.
 */
import { dailySummary } from '../console/support/day_figures.js'
import { now as clock } from '../console/clock.js'
import { dueThrough } from '../finance/support/depreciation.js'
import { withP } from '../platform_accounts/support/ctx.js'
import { books } from '../reports/branches.js'
import { allowedBranches } from '../reports/costs.js'
import { seesMoney } from '../reports/dashboard.js'
import { addMonths, endOfMonth, fl, r3, stamp, startOfMonth, ymd, type Locale } from '../reports/php.js'
import { NOW } from '../settings/activity.js'
import { featureAllowed } from '../settings/business.js'
import { C } from '../settings/constants.js'
import { diffForHumans } from '../settings/human.js'
import * as P from '../settings/permissions.js'
import { all, exists, scalar } from '../settings/rows.js'
import { assess } from '../settings/till_health.js'
import { db, K } from '../t4/env.js'
import { dormantCustomers, dormantDays, metricValue, METRICS } from './alert_metrics.js'
import { periodLabel, periodOf } from './archives.js'
import { route } from './auth.js'
import { env } from './config.js'
import { S } from './constants.js'
import { money, reading } from './pages.js'
import { platformNews } from './platform_bell.js'
import { rawRows } from './tenant_tables.js'
import { httpQuery } from './urls.js'
import type { Web } from './web.js'
import { freeReplies, linkedByLink, senderNews, type Home, type SenderNews } from './whatsapp_news.js'

type Row = Record<string, any>
export type Item = {
  key: string
  text: string
  time?: string | null
  icon: string
  color: string
  url: string
  hint?: string
  resolve?: string
  kind?: string
  [state: string]: unknown
}
export type Draft = Omit<Item, 'key'> & { section?: string | null; action?: string | null }
const { MAP, TASK, INFO, AUTO, MANUAL } = S.BELL
const PERMISSION = C.PERMISSIONS
const DAY = `(now() at time zone '${K.APP_TZ}')`
const SOLD = `is_held = false and status <> '${C.ORDER_CANCELLED}'`
const minute = (column: string) => `to_char(${column}, 'YYYY-MM-DD HH24:MI')`

/** Notifications::kindOf — أطولُ بادئةٍ تغلب؛ وما لا بادئةَ له خبرٌ يُخفى بيد */
export function kindOf(item: Pick<Item, 'key' | 'kind' | 'resolve'>): { kind: string; resolve: string } {
  const prefix = Object.keys(MAP)
    .filter((p) => item.key.startsWith(p))
    .reduce((a, b) => ([...b].length > [...a].length ? b : a), '')
  const [kind, resolve] = (MAP as Record<string, string[]>)[prefix] ?? [INFO, MANUAL]
  return { kind: item.kind ?? kind, resolve: item.resolve ?? resolve }
}

/** مديرُ المنصّة وموظّفُ مبيعاتها: جرسُهما ليس جرسَ متجر */
const offMerchants = (u: P.User) => P.isSuperAdmin(u) || u.role === 'platform_sales'
/** Demo::bellDoor */
const doorOf = (w: BellReader) =>
  w.bid || !offMerchants(w.user!)
    ? '/admin/notifications'
    : P.isSuperAdmin(w.user!)
      ? '/super-admin/notifications'
      : '/super-admin/crm/notifications'
/** ما يقرؤه الجرسُ من الطلب. والسجلُّ منه: عطلُ قراءة الرقم يُكتب ولا يُسقط الصفحة */
export type BellReader = Pick<Web, 'user' | 'shop' | 'bid' | 'locale' | 't' | 'supporting' | 'ip'> & {
  session: { get(key: string): any }
  http: { logger: { error(what: object, text: string): void } }
}
/** يجمع التنبيهات بترتيب Laravel (وما لا ORDER BY فيه عنده — البوتيكات وأصنافُ الفروع والتنبيهاتُ المخصّصة — يُرتَّب هنا بالرقم). ‎`unfiltered`‎: كلُّ ما هو قائمٌ بلا نظرٍ إلى من يراه — لمعرفة ما زال سببُه */
class Bell {
  readonly items: Item[] = []
  private readonly dismissed: Set<string>
  private sender?: SenderNews
  private readonly u: P.User
  constructor(
    private readonly w: BellReader,
    private readonly limit: number,
    private readonly unfiltered: boolean,
    dismissed: string[]
  ) {
    this.dismissed = new Set(unfiltered ? [] : dismissed)
    this.u = w.user!
  }
  private add(key: string, { section, action, ...item }: Draft): void {
    if (this.dismissed.has(key)) return
    if (!this.unfiltered && section && !P.allows(this.u, section)) return
    if (!this.unfiltered && action && !P.may(this.u, action)) return
    this.items.push({ key, ...item } as Item)
  }
  private readonly t = (text: string, r?: Row) => this.w.t(text, r)
  private readonly may = (...actions: string[]) =>
    this.unfiltered || actions.every((a) => P.may(this.u, a))
  private rows(sql: string, ...params: unknown[]): Promise<Row[]> {
    return rawRows(db, sql, [this.w.bid, ...params])
  }
  private ago(at: string | null): string | null {
    return at && diffForHumans(at, stamp(reading(this.w).now), this.w.locale)
  }
  private setting(key: string): Promise<string | null> {
    return scalar('select value from settings where business_id = $1 and key = $2 limit 1', [
      this.w.bid,
      key,
    ])
  }

  async collect(): Promise<Item[]> {
    if (offMerchants(this.u)) {
      const [add, ago] = [this.add.bind(this), this.ago.bind(this)]
      await platformNews({ w: this.w, limit: this.limit, add, ago })
      return this.items
    }
    await this.support()
    await this.google()
    await this.whatsapp()
    await this.daily()
    await this.archives()
    await this.receipts()
    await this.monthStart()
    await this.lowStock()
    // ‎(bool) env()‎: كلُّ نصٍّ صدقٌ إلّا هذه
    const off = /^(0|\(?(false|null|empty)\)?)?$/i.test(env('POS_TILL_HEALTH_BELL') ?? '')
    if (!off && this.settingsReader()) await this.tills()
    await this.boutiques()
    if (featureAllowed(this.w.shop, 'enterprise_alerts')) await this.branches()
    await this.dormant()
    await this.custom()
    await this.payments()
    await this.loyalty()
    await this.paidLinks()
    await this.numberNews()
    await this.refundedLinks()
    await this.pendingOrders()
    return this.items
  }
  private settingsReader = () => this.unfiltered || P.allows(this.u, 'settings')

  private async support() {
    const rows = await this.rows(
      `select c.id, extract(epoch from c.last_message_at at time zone '${K.APP_TZ}')::bigint as at, c.last_message_at,
              exists (select 1 from support_messages m where m.conversation_id = c.id and not m.is_internal and m.sender_scope <> 'business'
                and m.id > coalesce((select r.last_read_message_id from support_reads r where r.conversation_id = c.id and r.user_id = $2 limit 1), 0)) as unread
         from support_conversations c where c.business_id = $1 and (${this.u.role === 'admin'} or c.opened_by = $2)
        order by c.last_message_at desc limit $3`,
      this.u.id,
      this.limit
    )
    for (const c of rows)
      if (c.unread)
        this.add(`support-reply-${c.id}-${c.at ?? ''}`, {
          text: this.t('لديك رد جديد من دعم أبعاد'),
          time: this.ago(c.last_message_at),
          icon: 'message-square',
          color: 'info',
          url: route('admin.help.show', { id: c.id }),
        })
  }
  private async google() {
    if (((await this.setting('gbp_alerts_enabled')) ?? '1') !== '1' || this.w.supporting) return
    const threshold = Number.parseInt((await this.setting('gbp_low_rating')) ?? '2', 10) || 0
    const mine = await allowedBranches(reading(this.w))
    const rows = await this.rows(
      `select r.id, r.rating, r.reviewed_at, b.name as branch from google_business_reviews r
         left join branches b on b.id = r.branch_id and b.deleted_at is null
        where r.gone_at is null and r.first_seen_at >= ${DAY} - interval '14 days'
          and r.branch_id in (select id from branches where business_id = $1 and ($2::bigint[] is not null or deleted_at is null) and ($2::bigint[] is null or id = any($2)))
        order by r.reviewed_at desc limit $3`,
      mine,
      this.limit
    )
    for (const r of rows) {
      const n = Number(r.rating)
      const low = n > 0 && n <= threshold
      const text = low ? 'تقييم منخفض ⭐:n على :branch' : 'تقييم Google جديد ⭐:n على :branch'
      this.add(`gbp-review-${r.id}`, {
        text: this.t(text, { n: r.rating, branch: r.branch ?? '—' }),
        time: this.ago(r.reviewed_at),
        section: 'integrations',
        icon: 'star',
        color: low ? 'danger' : 'info',
        url: route('admin.integrations.googleBusiness'),
      })
    }
  }
  /** خبرٌ عن رقم المتجر: لمن يفتح «التكاملات» */
  private number(key: string, text: string, r: Row, time: string | null, color: string, home: Home) {
    this.add(key, {
      text: this.t(text, r),
      time,
      section: 'integrations',
      icon: 'message-circle',
      color,
      // ‎WhatsAppBusinessApp::urlFor‎: خبرٌ عن رقم تطبيق الأعمال يفتح صفحتَه
      url: route(home === 'business' ? 'admin.integrations.whatsapp.business' : 'admin.integrations.whatsapp'),
    })
  }
  private async whatsapp() {
    const report = (e: unknown) => this.w.http.logger.error({ err: e }, 'WhatsAppSender::bell')
    this.sender = await senderNews(this.limit, this.w.bid, ['merchant'], this.w.locale, report)
    for (const b of this.sender.broken)
      this.number(`wa-sender-down-${b.id}`, 'رسائل واتساب متجرك لا تخرج: :why', b, b.since ?? this.t('الآن'), 'danger', b.home)
    for (const r of this.sender.waiting)
      this.number(`wa-sender-wait-${r.id}`, 'رقمك مربوط ولم يصر رقم إرسال متجرك بعد: :why', r, r.at, 'warning', r.home)
    // ردودُه المجانيّة: عند 800 وعند وقوفها، مرّةً لكلٍّ في الشهر
    for (const f of await freeReplies(this.w.bid, this.w.locale, report))
      this.number(`wa-free-${f.id}-${f.month}-${f.spent ? 'spent' : 'near'}`, f.spent ? 'توقفت ردود واتساب المجانية لهذا الشهر — أضف بطاقتك عند Meta لتكمل' : 'استخدمت :used من 1000 رد واتساب مجاني هذا الشهر — أضف بطاقتك عند Meta كي لا تتوقف ردودك', { used: f.used }, this.t('الآن'), f.spent ? 'danger' : 'warning', f.home)
    // وعلّةُ الرقم المعروضةُ تُغني: سببُ ما لم يصل واحد
    if (this.sender.broken.length) return
    const d = await this.delivery()
    if (!d) return
    const { failed, customers, ours, failing } = d
    const text = !failing
      ? this.t(
          'لم تصل :n رسالة واتساب إلى :c عميل — واتساب يعمل، فتحقّق من أرقامهم',
          { n: failed, c: customers }
        )
      : ours
        ? this.t('لم تصل :n رسالة واتساب إلى زبائنك — العطب عندنا ونعالجه', { n: failed })
        : this.t('لم تصل :n رسالة واتساب إلى زبائنك — راجع أرقامهم', { n: failed })
    this.add('wa-delivery', {
      text,
      time: this.t('آخر يوم'),
      section: 'marketing',
      icon: 'message-circle',
      color: failing ? 'danger' : 'warning',
      url: route('admin.marketing.whatsapp.log') + httpQuery({ filter: 'failed' }),
    })
  }
  /** وما هو خبرٌ لا علّة: اعتُمد رقمُه، أو رُبط من رابطٍ أُرسل إليه */
  private async numberNews() {
    for (const r of this.sender!.adopted)
      this.number(`wa-sender-on-${r.id}`, 'رسائل متجرك تخرج الآن من رقمك :phone', { phone: r.phone || '—' }, r.at, 'success', r.home)
    for (const l of await linkedByLink(this.limit, this.w.bid, this.w.locale)) {
      const text = 'رُبط رقم واتساب :phone بمتجرك من رابطٍ أرسله فريق أبعاد — إن لم يكن منك فافصله وراسلنا'
      this.number(`wa-client-link-${l.id}`, text, { phone: l.connected_phone || '—' }, l.at, 'info', l.home)
    }
  }
  /** TillHealth::bellItems — صفٌّ لكلّ صندوقٍ ثبت خللُه (الحكمُ عند C4) */
  private async tills() {
    const devices = await this.rows('select id, branch_id, name, status, activated_at, last_seen_at from pos_devices where business_id = $1 order by id')
    const peripherals = await this.rows('select id, pos_device_id, name, type, connection, address, port, active, auto_print, is_receipt_printer from pos_peripherals where business_id = $1 order by id')
    const { MESSAGES, CONFIRMED } = C.TILL_HEALTH
    for (const [id, issues] of assess(devices, peripherals)) {
      const first = issues.find((i) => i.level === CONFIRMED)
      if (!first) continue
      this.add(`till-printer-${id}`, {
        text: this.t('صندوق «:till»: :what', {
          till: devices.find((d) => d.id === id)?.name ?? '—',
          what: this.t((MESSAGES as Record<string, string>)[first.code]),
        }),
        time: this.t('تنبيه طباعة'),
        section: 'settings',
        icon: 'printer',
        color: 'warning',
        url: route('admin.devices.index'),
      })
    }
  }
  /** WhatsAppHealth::delivery: أسقطت الرسائلُ كلُّها (failing)، أم بعضُ الأرقام وحدَها؟ ‏null لما لا يُنبَّه عليه */
  private async delivery() {
    const { SENT, ARRIVED, FAILED, OURS } = S.BELL.WA
    const rows = await this.rows(
      `select id, recipient_phone, status, error_code,
              case when status = $4 then coalesce(failed_at, created_at) when status = any($3) then coalesce(delivered_at, read_at, sent_at, created_at) else coalesce(sent_at, created_at) end as at
         from whatsapp_messages where business_id = $1 and direction = 'outbound' and created_at >= ${DAY} - interval '24 hours' and status = any($2) order by id`,
      [SENT, ...ARRIVED, FAILED],
      ARRIVED,
      FAILED
    )
    const second = (r: Row) => String(r.at).slice(0, 19)
    const arrived = rows.filter((r) => ARRIVED.includes(r.status))
    const failed = rows
      .filter((r) => r.status === FAILED)
      .sort((a, b) => (second(a) < second(b) ? -1 : second(a) > second(b) ? 1 : a.id - b.id))
    if (!failed.length) return null
    const last = failed.at(-1)!
    const digits = (r: Row) => String(r.recipient_phone ?? '').replace(/\D/g, '')
    const lastOf = new Map(failed.map((r) => [digits(r), r]))
    const customers = [...lastOf].filter(
      ([phone, miss]) => !arrived.some((r) => digits(r) === phone && r.at > miss.at)
    ).length
    const ours = last.error_code !== null && OURS.includes(String(last.error_code).trim())
    const recovered = arrived.some((r) => r.at > last.at)
    const failing = !arrived.length || (!recovered && ours)
    return failing || customers ? { failed: failed.length, customers, ours, failing } : null
  }
  private async daily() {
    if ((await this.setting('notify_daily_summary')) === '0') return
    if (!this.unfiltered && !seesMoney(reading(this.w))) return
    const { w } = this
    const today = clock()
    const sum = await withP(w.user as any, w.ip, w.locale, null, (x) => dailySummary(x, w.bid, today))
    if (sum.orders <= 0 && sum.sales <= 0) return
    const format = await money(w)
    this.add(`daily-${today.toFormat('yyyy-MM-dd')}`, {
      text: this.t('ملخّص اليوم: :sales · :orders طلب · صافي :net', {
        sales: format(sum.sales),
        orders: sum.orders,
        net: format(sum.net),
      }),
      time: this.t('ملخّص اليوم'),
      section: 'dashboard',
      icon: 'bar-chart-3',
      color: 'success',
      url: route('admin.dashboard'),
    })
  }
  private async archives() {
    if (!this.may(PERMISSION.BUSINESS_EXPORT)) return
    const { READY, FAILED } = S.ARCHIVE.STATUS
    const rows = await this.rows(
      `select a.*, (a.expires_at is not null and a.expires_at < ${DAY}) as gone,
              exists (select 1 from journal_entries e where e.business_id = a.business_id and e.entry_date between a.period_start and a.period_end and e.created_at > a.completed_at) as changed
         from business_archives a where a.business_id = $1 and a.status = any($2) order by a.completed_at desc limit 4`,
      [READY, FAILED]
    )
    for (const a of rows) {
      const ready = a.status === READY
      if (ready && (a.storage_path === null || a.gone)) continue
      const weekly = a.archive_type === 'weekly'
      const period = periodLabel(
        this.w.locale as Locale,
        periodOf(a.archive_type, String(a.period_start).slice(0, 10))
      )
      const pick = (week: string, month: string) => this.t(weekly ? week : month, { period })
      const shared = {
        time: this.ago(a.completed_at) ?? '—',
        section: 'settings',
        url: route('admin.settings.index') + httpQuery({ section: 'backup', archive: a.id }),
      }
      this.add(`archive-${a.id}-${a.status}`, {
        text: ready
          ? pick(
              'تم تجهيز الأرشيف الأسبوعي :period — يمكنك تحميله الآن.',
              'تم تجهيز الأرشيف الشهري :period — يمكنك تحميله الآن.'
            )
          : pick(
              'تعذّر تجهيز الأرشيف الأسبوعي :period.',
              'تعذّر تجهيز الأرشيف الشهري :period.'
            ),
        icon: ready ? 'archive' : 'triangle-alert',
        color: ready ? 'success' : 'warning',
        ...shared,
      })
      if (ready && a.changed)
        this.add(`archive-changed-${a.id}`, {
          text: pick(
            'الأرشيف الأسبوعي :period تغيّر بعد تجهيزه — سُجّلت قيود بتاريخ داخله بعد بنائه، فالملف لا يحملها.',
            'الأرشيف الشهري :period تغيّر بعد تجهيزه — سُجّلت قيود بتاريخ داخله بعد بنائه، فالملف لا يحملها.'
          ),
          icon: 'triangle-alert',
          color: 'warning',
          ...shared,
        })
    }
  }
  private async receipts() {
    if (!this.may(PERMISSION.RECEIPT_APPROVE, PERMISSION.RECEIPT_VIEW)) return
    const pending = S.BELL.RECEIPT_PENDING
    const rows = await this.rows(
      `select n.id, n.number, ${minute('n.received_at')} as at, s.name as supplier from goods_receipt_notes n left join suppliers s on s.id = n.supplier_id
        where n.business_id = $1 and n.status = $2 order by n.id limit $3`,
      pending,
      this.limit
    )
    for (const n of rows)
      this.add(`grn-${n.id}`, {
        text: this.t('استلام شحنة بانتظار الاعتماد: :n — :s', {
          n: n.number,
          s: n.supplier ?? this.t('بلا مورّد'),
        }),
        time: n.at?.slice(0, 10) ?? null,
        section: 'inventory',
        icon: 'package-plus',
        color: 'warning',
        url: route('admin.inventory.receipts') + httpQuery({ status: pending }),
      })
  }
  /** تذكيراتُ أوّل الشهر عن الشهر الذي مضى: مسيرتُه، ومن انضمّ أو غادر فيه، وإهلاكُه */
  private async monthStart() {
    const { now } = reading(this.w)
    const from = startOfMonth(addMonths(startOfMonth(now), -1))
    const to = endOfMonth(from)
    const m = ymd(from).slice(0, 7)
    const time = this.t('أول الشهر')
    if (this.may(PERMISSION.PAYROLL_APPROVE)) {
      const [run] = await this.rows(
        'select status from payroll_runs where business_id = $1 and period between $2 and $3 limit 1',
        ymd(from),
        ymd(to)
      )
      const before = 'select 1 from payroll_runs where business_id = $1 and period < $2 limit 1'
      const open =
        run?.status === 'مسودة' || (!run && (await exists(before, [this.w.bid, ymd(from)])))
      const wages = { section: 'employees', time, url: route('admin.payroll.index') }
      if (open) {
        const text = run
          ? 'مسيرة رواتب :m لم تُعتمد بعد — ربح الشهر لا يحمل رواتبه حتى تُعتمد.'
          : 'لم تُفتح مسيرة رواتب :m بعد — ربح الشهر لا يحمل رواتبه حتى تُفتح وتُعتمد.'
        this.add(`month-payroll-${m}-${run ? 'draft' : 'none'}`, {
          text: this.t(text, { m }),
          icon: 'wallet',
          color: 'warning',
          ...wages,
        })
        const staff = (where: string) =>
          this.rows(
            `select id, name, to_char(created_at, 'YYYY-MM-DD') as d from users where business_id = $1 and deleted_at is null and (basic_salary > 0 or allowances > 0) and ${where} order by id limit 5`,
            stamp(from),
            stamp(to)
          )
        for (const e of await staff(
          "status = 'نشط' and created_at > $2::timestamp + interval '1 day - 1 microsecond' and created_at <= $3::timestamp + interval '999999 microseconds'"
        ))
          this.add(`month-joined-${m}-${e.id}`, {
            text: this.t(
              'انضمّ :n في :d — مسيرة :m تحسب له راتب شهر كامل، فراجع سطره قبل الاعتماد.',
              { n: e.name, d: e.d, m }
            ),
            icon: 'user-plus',
            color: 'info',
            ...wages,
          })
        for (const e of await staff("status <> 'نشط' and updated_at between $2 and $3"))
          this.add(`month-left-${m}-${e.id}`, {
            text: this.t(
              'عُطّل حساب :n خلال :m — المسيرة لا تُدرج من عُطّل، فإن كان له مستحقّ عن أيّام عمله فراجعه قبل الاعتماد.',
              { n: e.name, m }
            ),
            icon: 'user-minus',
            color: 'info',
            ...wages,
          })
      }
    }
    const assets = await this.rows(
      "select * from fixed_assets where business_id = $1 and status = 'نشط'"
    )
    const due = assets.reduce(
      (sum, a) =>
        sum +
        dueThrough(
          {
            ...(a as any),
            cost: fl(a.cost),
            salvage_value: fl(a.salvage_value),
            accumulated: fl(a.accumulated),
          },
          ymd(to)
        ),
      0
    )
    if (r3(due) <= 0) return
    const format = await money(this.w)
    this.add(`month-depreciation-${m}`, {
      text: this.t(
        'إهلاك مستحقّ حتى نهاية :m لم يُرحَّل بعد (:a) — ربح الشهر لا يحمله حتى يُرحَّل.',
        { m, a: format(r3(due)) }
      ),
      time,
      section: 'finance',
      icon: 'building-2',
      color: 'warning',
      url: route('admin.finance.assets'),
    })
  }
  private async lowStock() {
    const rows = await this.rows(
      'select id, name, quantity from products where business_id = $1 and tracks_stock = true and quantity < alert_qty and deleted_at is null order by quantity asc limit $2',
      this.limit
    )
    for (const p of rows) {
      const out = Number(p.quantity) <= 0
      const text = out ? 'نفد المخزون: :name (:qty متبقٍ)' : 'مخزون منخفض: :name (:qty متبقٍ)'
      this.add(`low-${p.id}`, {
        text: this.t(text, { name: p.name, qty: p.quantity }),
        time: this.t('تنبيه مخزون'),
        section: 'inventory',
        icon: 'alert-triangle',
        color: out ? 'danger' : 'warning',
        url: route('admin.inventory.index'),
      })
    }
  }
  /** مبيعاتُ بوتيكٍ من شهرٍ مضى بلا كشف تسوية */
  private async boutiques() {
    if (!this.may(PERMISSION.BOUTIQUE_DUES, PERMISSION.BOUTIQUE_SETTLE)) return
    if (!this.w.shop!.business.boutiques_enabled) return
    const rows = await this.rows(
      `select i.boutique_id as id, b.name, to_char(min(o.ordered_at), 'YYYY-MM') as month from order_items i join orders o on o.id = i.order_id
         join boutiques b on b.id = i.boutique_id and b.business_id = $1
        where o.business_id = $1 and o.${SOLD.replace('status', 'o.status')} and o.ordered_at < $2 and i.boutique_settlement_id is null group by i.boutique_id, b.name order by i.boutique_id`,
      stamp(startOfMonth(reading(this.w).now))
    )
    for (const b of rows)
      this.add(`boutique-unsettled-${b.id}`, {
        text: this.t(
          'بوتيك «:name»: مبيعاتٌ من :month لم تُسوَّ بعد — أصدر كشف التسوية للشهر.',
          b
        ),
        time: this.t('تسوية بوتيك'),
        section: 'products',
        icon: 'receipt',
        color: 'warning',
        url: route('admin.boutiques.show', { id: b.id, boutique: b.id }),
      })
  }

  // ───── BranchAlerts ─────
  /** BranchTransfers::covers — صاحبُ النشاط، ومن يعمل في أحد الفروع (أو بلا تحديد) */
  private async covers() {
    if (P.isOwner(this.u)) return () => true
    const rows = await this.rows(
      `select b.id, (select count(*)::int from branch_user where user_id = $2) as assigned,
              exists (select 1 from branch_user p where p.user_id = $2 and p.branch_id = b.id) as mine
         from branches b where b.business_id = $1 and b.deleted_at is null`,
      this.u.id
    )
    const works = new Set(rows.filter((b) => b.mine || b.assigned === 0).map((b) => b.id))
    return (...ids: unknown[]) => ids.some((id) => works.has(id))
  }
  private async branches() {
    const covers = await this.covers()
    const { limit } = this
    const inventory = { section: 'inventory' }
    const supplies = await this.rows(
      "select id, number, branch_name, to_char(created_at, 'YYYY-MM-DD') as at from branch_supply_requests where business_id = $1 and status = 'pending' order by id limit $2",
      limit
    )
    for (const r of supplies)
      this.add(`branch-supply-${r.id}`, {
        text: this.t('طلب تزويد ينتظر الموافقة: :n — :b', { n: r.number, b: r.branch_name }),
        time: r.at,
        action: PERMISSION.TRANSFER_APPROVE,
        icon: 'package-plus',
        color: 'warning',
        url: route('admin.inventory.supply.show', { id: r.id }),
        ...inventory,
      })
    const transfers = await this.rows(
      `select *, to_char(updated_at, 'YYYY-MM-DD') as at, floor(extract(epoch from ${DAY} - dispatched_at) / 86400)::int as days,
              coalesce(dispatched_at < ${DAY} - interval '2 days', false) as late
         from branch_transfers where business_id = $1 and status in ('pending', 'approved', 'preparing', 'in_transit', 'discrepancy') order by id limit $2`,
      limit * 4
    )
    const looks: Record<string, [key: string, text: string, action: string, icon: string, color: string]> = {
      pending: ['approve', 'طلب نقل ينتظر الموافقة: :n (:from ← :to)', PERMISSION.TRANSFER_APPROVE, 'clipboard-check', 'warning'],
      approved: ['dispatch', 'سند نقل ينتظر الإرسال: :n (:from ← :to)', PERMISSION.TRANSFER_DISPATCH, 'truck', 'info'],
      in_transit: ['late', 'سند مرسل لم يُؤكَّد استلامه منذ :d يوم: :n (:from ← :to)', PERMISSION.TRANSFER_RECEIVE, 'clock', 'danger'],
      discrepancy: ['gap', 'فرق بين المرسل والمستلم بانتظار المعالجة: :n (:from ← :to)', PERMISSION.TRANSFER_RESOLVE, 'alert-triangle', 'danger'],
    }
    looks.preparing = looks.approved
    for (const t of transfers) {
      const at: Record<string, unknown[]> = {
        in_transit: [t.to_branch_id],
        discrepancy: [t.from_branch_id, t.to_branch_id],
      }
      if ((t.status === 'in_transit' && !t.late) || !covers(...(at[t.status] ?? [t.from_branch_id])))
        continue
      const [key, text, action, icon, color] = looks[t.status]
      const names = { n: t.number, from: t.from_branch_name, to: t.to_branch_name, d: t.days }
      this.add(`branch-${key}-${t.id}`, {
        text: this.t(text, names),
        action,
        icon,
        color,
        time: t.at,
        url: route('admin.inventory.transfers.show', { id: t.id }),
        ...inventory,
      })
    }
    const rejected = await this.rows(
      `select id, number, decision_reason, to_char(closed_at, 'YYYY-MM-DD') as at from branch_transfers
        where business_id = $1 and status = 'rejected' and requested_by = $2 and closed_at >= ${DAY} - interval '7 days' order by id desc limit $3`,
      this.u.id,
      limit
    )
    for (const t of rejected)
      this.add(`branch-rejected-${t.id}`, {
        text: this.t('رُفض طلب النقل :n: :reason', { n: t.number, reason: t.decision_reason ?? '' }),
        time: t.at,
        icon: 'x-circle',
        color: 'danger',
        url: route('admin.inventory.transfers.show', { id: t.id }),
        ...inventory,
      })
    if (P.may(this.u, PERMISSION.TRANSFER_RESOLVE)) await this.repeatedGaps(covers)
    await this.branchStock(covers)
  }
  private async repeatedGaps(covers: (...ids: unknown[]) => boolean) {
    const rows = await this.rows(
      `select to_branch_id as id, (array_agg(to_branch_name order by id))[1] as name, count(*)::int as n from branch_transfers t
        where business_id = $1 and received_at >= ${DAY} - interval '30 days'
          and exists (select 1 from branch_transfer_lines l where l.branch_transfer_id = t.id and l.received_qty < l.sent_qty)
        group by to_branch_id having count(*) >= 2 order by min(id)`
    )
    for (const b of rows)
      if (covers(b.id))
        this.add(`branch-repeat-${b.id}`, {
          text: this.t('فروقات متكررة في استلام :b: :n سندات خلال 30 يومًا', { b: b.name, n: b.n }),
          time: this.t('تنبيه فروع'),
          section: 'inventory',
          icon: 'alert-octagon',
          color: 'danger',
          url: route('admin.inventory.transfers') + httpQuery({ branch: b.id }),
        })
  }
  private async branchStock(covers: (...ids: unknown[]) => boolean) {
    const names = await this.rows(
      'select id, name from branches where business_id = $1 and deleted_at is null order by id'
    )
    if (names.length < 2) return
    const stock = await books(reading(this.w))
    const products = await this.rows(
      'select id, name, alert_qty from products where business_id = $1 and tracks_stock = true and deleted_at is null order by id'
    )
    let count = 0
    for (const b of names) {
      if (!covers(b.id)) continue
      for (const p of products) {
        const qty = stock.get(p.id)?.get(b.id) ?? 0
        const alert = Math.trunc(fl(p.alert_qty))
        if (qty >= alert) continue
        if (count++ >= this.limit) return
        this.add(`branch-low-${b.id}-${p.id}`, {
          text: this.t('مخزون منخفض في :b: :name (:qty من :alert)', {
            b: b.name,
            name: p.name,
            qty,
            alert,
          }),
          time: this.t('تنبيه فروع'),
          section: 'inventory',
          icon: 'alert-triangle',
          color: qty <= 0 ? 'danger' : 'warning',
          url: route('admin.inventory.index'),
        })
      }
    }
  }

  private async dormant() {
    if ((await this.setting('notify_dormant_customers')) === '0') return
    const c = reading(this.w)
    const rows = await dormantCustomers(c, await dormantDays(this.w.bid))
    for (const r of rows.slice(0, this.limit)) {
      const since = Date.parse(`${String(r.last_at).slice(0, 19).replace(' ', 'T')}Z`)
      this.add(`dormant-${r.id}`, {
        text: this.t('عميل راكد: :name — آخر شراء قبل :days يومًا', {
          name: r.name,
          days: Math.floor((c.now - since) / 86400000),
        }),
        time: String(r.last_at).slice(0, 10),
        section: 'customers',
        icon: 'user-x',
        color: 'warning',
        url: route('admin.customers.show', { id: r.id }),
      })
    }
  }
  private async custom() {
    const rows = await this.rows(
      `select *, coalesce(due_at <= ${DAY}, false) as due, to_char(due_at, 'YYYY-MM-DD') as on_day from custom_alerts where business_id = $1 and active = true order by id`
    )
    const c = reading(this.w)
    const routes = { ...PERMISSION.ROUTES, ...S.BELL.ALERT_ROUTES } as Record<string, string>
    for (const a of rows) {
      const reminder = a.type === 'reminder'
      const value = reminder || !(a.metric in METRICS) ? 0 : await metricValue(c, a.metric)
      const limit = fl(a.threshold)
      if (reminder ? !a.due : a.operator === '>' ? value <= limit : value >= limit) continue
      this.add(`custom-${a.id}`, {
        text: a.message,
        resolve: reminder ? MANUAL : AUTO,
        time: reminder ? a.on_day : this.t('تنبيه مخصّص'),
        section: a.section,
        icon: reminder ? 'bell-ring' : 'target',
        color: a.color || 'warning',
        url: route(routes[a.section] ?? 'admin.dashboard'),
      })
    }
  }
  /** دفعةُ متجرٍ إلكترونيّ بلا طلب، أو رُدَّت وطلبُها قائم */
  private async payments() {
    const orders = { section: 'orders', icon: 'credit-card', url: route('admin.orders.index') }
    const stray = await this.rows(
      `select id, amount, refund_status, ${minute('paid_at')} as at from store_payment_intents where business_id = $1 and status = 'paid' and order_id is null
          and (refund_status is null or refund_status <> 'sent') order by id desc limit $2`,
      this.limit
    )
    for (const s of stray) {
      const owed = ['pending', 'failed'].includes(s.refund_status)
      this.add(`${owed ? 'refund-due' : 'stray-payment'}-${s.id}`, {
        text: owed
          ? this.t('دفعةٌ تحتاج ردًّا للزبون — :amount · لم يُنشأ لها طلب', s)
          : this.t('دفعةٌ وصلت ولم يُنشأ لها طلب — :amount', s),
        ...(owed && {
          hint: this.t('رُدَّها من لوحة Paymob، فالمبلغ الذي وافق عليه الزبون لم يصر طلبًا.'),
        }),
        time: s.at,
        color: 'danger',
        ...orders,
      })
    }
    const refunded = await this.rows(
      `select i.id, ${minute('i.refunded_at')} as at, o.number, o.status from store_payment_intents i left join orders o on o.id = i.order_id
        where i.business_id = $1 and i.order_id is not null and i.refund_status = 'sent' order by i.id desc limit $2`,
      this.limit
    )
    for (const r of refunded)
      if (r.number !== null && r.status !== C.ORDER_CANCELLED)
        this.add(`refunded-order-${r.id}`, {
          text: this.t('استُرجعت دفعةُ الطلب :number — والطلبُ ما زال قائمًا', r),
          hint: this.t('ألغِ الطلب إن لم يُسلَّم — فيعود المخزون وفرصة الكوبون معًا.'),
          time: r.at,
          color: 'warning',
          ...orders,
        })
  }
  private async loyalty() {
    const rows = await this.rows(
      `select id, number, loyalty_review, ${minute('coalesce(ordered_at, created_at)')} as at from orders where business_id = $1 and loyalty_review is not null and status <> $2 order by id desc limit $3`,
      C.ORDER_CANCELLED,
      this.limit
    )
    const format = rows.length ? await money(this.w) : String
    for (const o of rows) {
      const parsed = JSON.parse(o.loyalty_review)
      const r: Row = parsed !== null && typeof parsed === 'object' ? parsed : {}
      const suspected = r.context === 'suspected'
      const text = suspected
        ? 'بيعة :number وصلت بعد انقطاع وأرقامُ خصمها لا تتّبع أيَّ قواعد — لا تُعتمد قبل التحقّق'
        : 'بيعة :number وصلت بعد انقطاع وفيها مخالفةٌ ماليّة تحتاج مراجعة'
      this.add(`loyalty-review-${o.id}`, {
        text: this.t(text, o),
        hint: this.offlineHint(r, (v) => format(fl(v ?? 0))),
        time: o.at,
        section: 'orders',
        icon: 'star',
        color: suspected ? 'danger' : 'warning',
        url: route('admin.orders.show', { number: o.number }),
      })
    }
  }
  private offlineHint(r: Row, m: (v: unknown) => string): string {
    const int = (v: unknown) => Math.trunc(fl(v ?? 0))
    const why = (reason: string): string => {
      switch (reason) {
        case 'program_off':
          return this.t('برنامج النقاط أو الاستبدال مُطفأ حين وصلت فلم تُصرف نقطة.')
        case 'balance_short':
          return this.t('طُلبت :requested نقطة ولم يكفِ رصيد العميل حين وصلت فصُرفت :spent.', {
            requested: int(r.requested_points),
            spent: int(r.spent_points),
          })
        case 'over_cap':
          return this.t('خصم النقاط :discount فوق سقف الاستبدال اليوم :cap.', {
            discount: m(r.discount),
            cap: m(r.cap),
          })
        case 'amount_mismatch':
          return this.t('قُبض عند الصندوق :collected وكُتبت الفاتورة بـ:recorded.', {
            collected: m(r.collected),
            recorded: m(r.recorded),
          })
        default:
          return this.t('خصمٌ بقيمة :gap لم تغطّه نقاط العميل بقواعد اليوم.', { gap: m(r.gap) })
      }
    }
    const causes: Record<string, string> = {
      rules_changed: 'السبب: الشاشة حسبت بقواعد استبدالٍ تغيّرت قبل أن تصل البيعة.',
      suspected:
        'أرقام الشاشة لا تتّبع حتى القواعد التي قالت إنّها حسبت بها — تحقّق من البيعة مع الكاشير قبل اعتمادها.',
      unverified: 'لم تُرسل الشاشة قواعدها (أو تغيّرت الأسعار معها) فلا يُعرف سبب الفرق.',
    }
    const reasons: string[] = [r.reasons ?? ['not_covered']].flat()
    return [
      ...reasons.map(why),
      causes[r.context] ? this.t(causes[r.context]) : '',
      this.t('لم يُغيَّر المبلغ المقبوض ولم يُسجَّل دينٌ على العميل.'),
    ]
      .filter(Boolean)
      .join(' ')
  }
  private linkUrl(invoiceId: unknown): string {
    return invoiceId !== null && (this.unfiltered || P.allows(this.u, 'orders'))
      ? route('admin.customerInvoices.show', { id: invoiceId, invoice: invoiceId })
      : route('admin.finance.paymentLinks')
  }
  private async paidLinks() {
    const rows = await this.rows(
      `select l.id, l.amount, ${minute('l.paid_at')} as at, c.name, i.number as invoice, case when i.id is null then null else l.customer_invoice_id end as invoice_id
         from customer_payment_links l left join customers c on c.id = l.customer_id and c.deleted_at is null left join customer_invoices i on i.id = l.customer_invoice_id
        where l.business_id = $1 and l.status = 'paid' and l.is_live = true and l.paid_at >= ${DAY} - interval '7 days' order by l.paid_at desc limit $2`,
      this.limit
    )
    const format = rows.length ? await money(this.w) : String
    for (const l of rows) {
      const about = { amount: format(fl(l.amount)), name: l.name || '—', invoice: l.invoice }
      const text =
        l.invoice_id !== null
          ? 'وصلت دفعة :amount من :name عبر رابط الدفع — فاتورة :invoice'
          : 'وصلت دفعة :amount من :name عبر رابط الدفع'
      this.add(`link-paid-${l.id}`, {
        text: this.t(text, about),
        time: l.at,
        section: 'finance',
        icon: 'credit-card',
        color: 'success',
        url: this.linkUrl(l.invoice_id),
      })
    }
  }
  /** PaymobRefunds::linkCases — أبلغت البوّابةُ بردٍّ والتحصيلُ عندنا قائم */
  private async refundedLinks() {
    const rows = await this.rows(
      `select l.id, l.amount, l.currency, l.meta, l.customer_invoice_id as invoice_id, c.name, p.number as payment from customer_payment_links l
         join customer_payments p on p.id = l.customer_payment_id and p.business_id = l.business_id
         left join customers c on c.id = l.customer_id and c.business_id = l.business_id
        where l.business_id = $1 and l.status = 'paid' and l.is_live = true and p.cancelled_at is null and l.meta is not null order by l.paid_at desc, l.id desc`
    )
    const cases = rows
      .map((l) => ({ ...l, meta: JSON.parse(l.meta) ?? {} }) as Row)
      .filter((l) => l.meta.provider_refund || Object.keys(l.meta.provider_refunds ?? {}).length)
    const format = cases.length ? await money(this.w) : String
    for (const l of cases.slice(0, this.limit)) {
      const amount = r3(fl(l.amount))
      const back = refundedOf(amount, l.currency, l.meta)
      const about = {
        name: l.name || '—',
        payment: l.payment,
        amount: back === null ? '' : format(back),
        total: format(amount),
      }
      const [text, hint] =
        back === null
          ? [
              'أبلغت Paymob باسترجاعٍ من دفعة :name عبر رابط الدفع — المبلغ يُراجَع في Paymob',
              'لا يُعكس شيءٌ تلقائيًّا. راجع المبلغ في لوحة Paymob قبل التسوية.',
            ]
          : back >= amount
            ? [
                'أبلغت Paymob بردّ :amount كاملًا من دفعة :name عبر رابط الدفع — التحصيل :payment قائمٌ حتى يُسوّى',
                'لا يُعكس شيءٌ تلقائيًّا. الردُّ الكامل يُسوّى بإلغاء التحصيل من المالية.',
              ]
            : [
                'أبلغت Paymob بردّ :amount من :total دفعها :name عبر رابط الدفع — التحصيل :payment قائمٌ حتى يُسوّى',
                'ردٌّ جزئيّ — لا تُلغِ التحصيل كلَّه.',
              ]
      this.add(`link-refund-${l.id}-${Math.round((back ?? 0) * 1000)}`, {
        text: this.t(text, about),
        hint: this.t(hint),
        section: 'finance',
        icon: 'credit-card',
        color: 'warning',
        url: this.linkUrl(l.invoice_id),
      })
    }
  }
  private async pendingOrders() {
    const rows = await this.rows(
      `select number, channel, ${minute('ordered_at')} as at from orders where business_id = $1 and ${SOLD} and status in ('جديد', 'قيد التجهيز') order by id desc limit $2`,
      this.limit
    )
    for (const o of rows) {
      const web = o.channel === S.BELL.WEBSITE
      const text = web
        ? 'طلبٌ جديد من الموقع الإلكتروني: :number'
        : 'طلب :number بانتظار التجهيز'
      this.add(`order-${o.number}`, {
        text: this.t(text, o),
        time: o.at,
        section: 'orders',
        action: web ? PERMISSION.ORDER_WEBSITE_NOTIFY : null,
        icon: web ? 'globe' : 'receipt',
        color: web ? 'success' : 'info',
        url: route('admin.orders.show', { number: o.number }),
      })
    }
  }
}
/** ما ردّته البوّابة: كاملٌ حين أُلغيت، أو مجموعُ ما أبلغت به، أو null حين لم تقل كم */
export function refundedOf(amount: number, currency: string, meta: Row): number | null {
  if (meta.provider_refund === 'voided') return amount
  const minor = Object.values(meta.provider_refunds ?? {}).reduce<number>(
    (sum, v) => sum + Math.trunc(fl(v)),
    0
  )
  const unit = ['OMR', 'KWD', 'BHD'].includes(currency) ? 1000 : 100
  if (minor > 0) return r3(Math.min(amount, minor / unit))
  return meta.provider_refund ? null : 0
}

const describe = (item: Item): Item => ({ ...item, ...kindOf(item) })
async function dismissedKeys(w: BellReader): Promise<string[]> {
  const rows = await all(
    `select notif_key from dismissed_notifications where user_id = $1 and created_at >= ${DAY} - interval '30 days'`,
    [w.user!.id]
  )
  return rows.map((r) => r.notif_key)
}
/** Demo::allNotifications */
export async function allNotifications(w: BellReader): Promise<Item[]> {
  const items = await new Bell(w, 100, false, await dismissedKeys(w)).collect()
  return items.map(describe)
}
const ISO = (column: string) => `to_char(${column}, 'YYYY-MM-DD"T"HH24:MI:SS"+04:00"')`
/** Demo::notificationFeed: ما هو قائمٌ الآن مفروزًا بحالات صاحبه — نشطٌ ومؤجَّلٌ ومنجَز. وما زال سببُه تُغلق حالتُه */
export async function notificationFeed(w: BellReader) {
  const { ROWS, CEILING } = S.BELL
  const items = await new Bell(w, CEILING + 1, false, await dismissedKeys(w)).collect()
  const rows = items.map(describe)
  const open = await all(
    `select *, ${ISO('snooze_until')} as until, ${ISO('done_at')} as finished, coalesce(snooze_until > ${DAY}, false) as snoozing
       from notification_states where user_id = $1 and business_id = $2 and resolved_at is null`,
    [w.user!.id, w.bid]
  )
  const states = new Map(open.map((s) => [s.notif_key, s]))
  await closeGone(w, states, rows)
  const [active, snoozed, done]: Item[][] = [[], [], []]
  for (const row of rows) {
    const s = states.get(row.key)
    if (!s) active.push(row)
    else if (s.done_at !== null && row.resolve === AUTO) {
      // أُنجز ثمّ عاد سببُه: دورةٌ جديدة
      await resolve([s.id])
      active.push(row)
    } else if (s.snoozing) snoozed.push({ ...row, snoozed_until: s.until })
    else if (s.done_at !== null) done.push({ ...row, done_at: s.finished })
    else active.push({ ...row, seen: s.seen_at !== null })
  }
  return { items: active.slice(0, ROWS), count: active.length, snoozed, done, at: doorOf(w) }
}
const resolve = (ids: unknown[]) =>
  db.query(
    `update notification_states set resolved_at = ${NOW}, updated_at = ${NOW} where id = any($1)`,
    [ids]
  )
async function closeGone(w: BellReader, states: Map<string, Row>, rows: Item[]): Promise<void> {
  const shown = new Set(rows.map((r) => r.key))
  const missing = [...states.keys()].filter((k) => !shown.has(k))
  if (!missing.length) return
  const still = new Set((await new Bell(w, 100, true, []).collect()).map((i) => i.key))
  const gone = missing.filter((k) => !still.has(k))
  if (!gone.length) return
  await resolve(gone.map((k) => states.get(k)!.id))
  for (const k of gone) states.delete(k)
}
export { AUTO, TASK }
