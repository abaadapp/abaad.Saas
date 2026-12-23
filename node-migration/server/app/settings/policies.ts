/**
 * C4 — السياساتُ المحاسبيّة: AccountingPolicyController وAccountingPolicies::panel/set. المفتاحُ صفُّ إعدادٍ فيه لحظةُ التشغيل وسطرٌ في السجلّ؛
 * لا قيدَ يُكتب ولا مبلغَ يُحسب هنا. وأثرُ كلّ سياسةٍ على ما يصدر بعدها لمسار الدفتر.
 */
import type { PoolClient } from 'pg'
import { ValidationException, type LaravelRequest } from '../core/validation/index.js'
import * as rules from '../core/validation/generated/admin_accounting_policy_controller.js'
import { parsePolicy } from '../console/support/policies.js'
import { NotPorted } from '../t3/sale.js'
import { logActivity, NOW } from './activity.js'
import type { Queryable } from './business.js'
import { C } from './constants.js'
import { Abort, back, type Ctx, type Reply } from './http.js'
import * as P from './permissions.js'
import { all, column, first, scalar, transaction } from './rows.js'

type Policy = {
  label: string
  warning: string
  available: boolean
  depends_on?: string[]
  kill?: string
}
const { PREFIX, KILL_PREFIX, STOCK, STOCK_HOURS, COUNTING, APPROVED } = C.POLICIES
const REGISTRY = C.POLICIES.REGISTRY as Record<string, Policy>
const KEYS = Object.keys(REGISTRY)

/** حالُ سياسات المتجر: ما حُفظ لكلٍّ منها، وما أوقفته المنصّة */
type State = { saved: Map<string, string | null>; killed: Set<string> }
async function load(bid: number, on?: Queryable): Promise<State> {
  const mine = await all(
    'select key, value from settings where business_id = $1 and key like $2 order by id',
    [bid, `${PREFIX}%`],
    on
  )
  const stops = await all(
    'select key, value from settings where business_id is null order by id',
    [],
    on
  )
  const platform = new Map(stops.map((r) => [r.key, r.value]))
  return {
    saved: new Map(mine.map((r) => [r.key.slice(PREFIX.length), parsePolicy(r.value)])),
    killed: new Set(KEYS.filter((k) => platform.get(REGISTRY[k].kill ?? KILL_PREFIX + k) === '0')),
  }
}
/** منذ متى تعمل، أو null: مطفأة أو غير متاحة أو موقوفة */
const since = ({ saved, killed }: State, key: string): string | null =>
  REGISTRY[key].available && !killed.has(key) ? (saved.get(key) ?? null) : null
const waitingFor = (s: State, key: string) =>
  (REGISTRY[key].depends_on ?? []).filter((d) => since(s, d) === null)
const dependentsOn = (s: State, key: string) =>
  KEYS.filter((k) => REGISTRY[k].depends_on?.includes(key) && s.saved.get(k))

function refusal(c: Ctx, key: string, turningOn: boolean, others: string[]): string {
  const policy = c.t(REGISTRY[key].label)
  const names = others.map((k) => c.t(REGISTRY[k].label)).join(c.locale === 'ar' ? '»، «' : '", "')
  return turningOn
    ? c.t(
        'لا تُشغَّل «:policy» قبل «:required»، فهي تعتمد عليها. شغّل «:required» أوّلًا — ولا يُشغَّل شيءٌ تلقائيًّا.',
        { policy, required: names }
      )
    : c.t(
        'لا تُطفأ «:policy» و«:dependent» مشغّلة، فهي تعتمد عليها. أطفئ «:dependent» أوّلًا — ولا يُطفأ شيءٌ تلقائيًّا.',
        { policy, dependent: names }
      )
}
/** ‎StockCounts::activationMissing‎: لا يُخصم المخزونُ بلا جردٍ معتمدٍ حديثٍ لكلّ فرع */
async function countsMissing(c: Ctx): Promise<string[]> {
  const branches = await all(
    'select id, name from branches where business_id = $1 and deleted_at is null order by id',
    [c.bid]
  )
  const out: string[] = []
  for (const b of branches.length ? branches : [{ id: null, name: c.t('المتجر') }]) {
    const statuses = await column(
      `select status from stock_counts where business_id = $1 and branch_id is not distinct from $2 and retired_at is null and activated_at is null
          and started_at >= now() at time zone '${C.APP_TZ}' - interval '${STOCK_HOURS} hours'`,
      [c.bid, b.id]
    )
    if (statuses.includes(COUNTING))
      out.push(c.t('جردُ «:b» لم يُعتمد بعد — راجع الفروق واعتمده.', { b: b.name }))
    else if (!statuses.includes(APPROVED))
      out.push(
        c.t('لا جردَ معتمدًا حديثًا (خلال :h ساعة) لـ«:b» — ابدأ جردًا واعتمده.', {
          b: b.name,
          h: STOCK_HOURS,
        })
      )
  }
  return out
}

/** ‎AccountingPolicies::panel‎ — تقرؤها الإعدادات ← السياسات المحاسبيّة */
export async function policiesPanel(c: Ctx) {
  if (!P.may(c.user, C.PERMISSIONS.ACCOUNTING_POLICY_TOGGLE)) return []
  const s = await load(c.bid)
  const missing = since(s, STOCK) === null ? await countsMissing(c) : []
  const components = c.shop.business.boutique_components_enabled === true
  const note = c.t(
    components
      ? 'تتطلب تفعيل مكوّنات البوتيك في هذا المتجر — وهي مفعّلة.'
      : 'تتطلب تفعيل مكوّنات البوتيك في هذا المتجر — وهي غير مفعّلة الآن، فإن شُغّلت السياسةُ لا يُكتب شيء حتى تُفعَّل.'
  )
  return KEYS.map((key) => {
    const { label, warning, available, depends_on: needs = [] } = REGISTRY[key]
    const at = since(s, key)
    const others = at === null ? waitingFor(s, key) : dependentsOn(s, key)
    const unmet = key === STOCK && at === null ? missing : []
    return {
      key,
      label: c.t(label),
      warning: c.t(warning),
      depends_on: needs.map((d) => ({
        key: d,
        label: c.t(REGISTRY[d].label),
        on: since(s, d) !== null,
      })),
      blocked: others.length
        ? refusal(c, key, at === null, others)
        : unmet.length
          ? unmet.join(' — ')
          : null,
      on: at !== null,
      since: at,
      killed: s.killed.has(key),
      available,
      note: (C.POLICIES.NEEDS_COMPONENTS as string[]).includes(key) ? note : null,
      checklist: unmet,
    }
  })
}

export async function update(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const data = await request.validateSet(rules.update())
  const key: string = data.key
  if (!Object.hasOwn(REGISTRY, key)) throw new Abort(404)
  if (!P.may(c.user, C.PERMISSIONS.ACCOUNTING_POLICY_TOGGLE))
    throw new Abort(
      403,
      c.t('تشغيلُ السياسات المحاسبية وإطفاؤها لصاحب النشاط، أو لمن مُنح ذلك باسمه.')
    )
  const on = request.boolean('enabled')
  const refuse = (message: string) => {
    throw ValidationException.withMessages({ enabled: message }, c.locale)
  }
  if (on && !REGISTRY[key].available)
    refuse(c.t('بانتظار اعتماد المحاسب — لا تُشغَّل هذه السياسة بعد.'))
  const { killed } = await load(c.bid)
  if (on && killed.has(key)) refuse(c.t('أوقفت إدارةُ المنصّة هذه السياسة — لا تُشغَّل الآن.'))
  const running = await transaction((tx) => toggle(tx, c, key, on, refuse))
  return back({
    msg: c.t(
      running
        ? 'شُغّلت السياسة — تسري على ما يصدر من الآن.'
        : 'أُطفئت السياسة — وما صدر وهي مشغّلة يبقى كما صدر.'
    ),
    type: 'success',
  })
}
/** خلف قفل صفّ المتجر: لا يبدّلها اثنان معًا. يعيد أمشغَّلةٌ هي بعده */
async function toggle(
  tx: PoolClient,
  c: Ctx,
  key: string,
  on: boolean,
  refuse: (message: string) => void
): Promise<boolean> {
  await tx.query('select id from businesses where id = $1 for update', [c.bid])
  const row = await first(
    'select id, value from settings where business_id = $1 and key = $2 order by id desc limit 1',
    [c.bid, PREFIX + key],
    tx
  )
  const was = parsePolicy(row?.value)
  if ((was !== null) === on) return on
  const state = await load(c.bid, tx)
  const others = on ? waitingFor(state, key) : dependentsOn(state, key)
  if (others.length) refuse(refusal(c, key, on, others))
  // خصمُ المخزون يلمس جردَه معه: إطفاؤها يُحيله؛ وتشغيلُها يردّه السجلُّ قبل أن يبلغ هنا (غير متاحة)
  if (key === STOCK && on) throw new NotPorted('StockCounts::activate')
  if (key === STOCK)
    await tx.query(
      `update stock_counts set retired_at = ${NOW}, updated_at = ${NOW} where business_id = $1 and activated_at is not null and retired_at is null`,
      [c.bid]
    )
  const at: string | null = on
    ? await scalar(
        `select to_char(now() at time zone '${C.APP_TZ}', 'YYYY-MM-DD"T"HH24:MI:SS') || '+04:00'`,
        [],
        tx
      )
    : null
  const id = row
    ? await scalar(
        `update settings set value = $2, updated_at = ${NOW} where id = $1 returning id`,
        [row.id, at],
        tx
      )
    : await scalar(
        `insert into settings (business_id, key, value, created_at, updated_at) values ($1, $2, $3, ${NOW}, ${NOW}) returning id`,
        [c.bid, PREFIX + key, at],
        tx
      )
  const name = `«${REGISTRY[key].label}» (${key})`
  const what = on
    ? `شغّل السياسة المحاسبية ${name}: كانت مطفأة، وصارت مشغّلة منذ ${at}`
    : `أطفأ السياسة المحاسبية ${name}: كانت مشغّلة منذ ${was}، وصارت مطفأة`
  await logActivity(tx, c, 'settings', what, {
    subjectId: Number(id),
    subjectType: 'App\\Models\\Setting',
  })
  return on
}
