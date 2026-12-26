/** C5 — PageController::index: شاشةُ البيع، وربطُ المتصفّح وحدَه في متجر الفرع الواحد؛ وTillCatalogController::feed */
import type { LaravelRequest } from '../core/validation/index.js'
import { toJs } from '../core/validation/php.js'
import { appNow } from '../reports/context.js'
import { fl, his, numberFormat, startOfDay, type T } from '../reports/php.js'
import { current } from '../reports/seasons.js'
import * as P from '../settings/permissions.js'
import { all, column } from './support/conn.js'
import { routeUrl, type Ctx, type Reply } from './http.js'
import { C } from './constants.js'
import { tillProps } from './reads.js'
import { run as activateTill } from './support/activation.js'
import * as Catalog from './support/catalog.js'
import * as Flags from './support/flags.js'
import { fulfillmentOptions, occasionOptions } from './support/flower.js'
import { options as movementOptions } from './support/movements.js'
import * as Shop from './support/shop.js'
import { previousDevice } from './support/terminal.js'
import * as TillStock from './support/till_stock.js'
import { working, type Work } from './support/work.js'
import { money } from './writes.js'

const { ln } = Shop
/** متصفّحٌ بلا صندوقٍ مفعَّل: يُربط وحدَه بالفرع الوحيد (أوّلُ صندوقٍ في المتجر، أو صندوقُه هو بعد إلغائه)، وإلّا فإلى الإعداد. null = يمضي */
async function claimTill(x: Work, c: Ctx): Promise<Reply | null> {
  if (Object.hasOwn(c.session, 'impersonator_id') || c.device) return null
  const branches = await x.q('select id, name from branches where business_id = $1 and deleted_at is null order by id', [c.bid])
  if (!branches.length) return null
  if (branches.length === 1 && P.allows(c.user, 'pos')) {
    const only = { id: branches[0].id as number, name: branches[0].name as string }
    const previous = await previousDevice(c.cookies, c.bid)
    const first = !(await x.one('select 1 from pos_devices where business_id = $1 limit 1', [c.bid]))
    const revive = previous !== null && previous.status !== C.DEVICE_ACTIVE && previous.branch_id === only.id
    if (first || revive) {
      const { device } = await activateTill(x, c, only, revive ? previous.name : c.t('جهاز :name', { name: c.user.name }), { mode: revive ? null : C.ACTIVATION.NEW })
      await x.log('created', `فُعّل جهاز نقطة بيع تلقائيًّا: ${device.name} — فرع ${only.name} (الفرع الوحيد)`, { subjectId: device.id })
      return { to: routeUrl('pos.index') }
    }
  }
  return { to: routeUrl('pos.setup') }
}

/** Seasons::forPos */
async function seasons(c: Ctx) {
  const day: T = startOfDay(appNow())
  const today = `(now() at time zone 'Asia/Muscat')::date`
  const rows = await all(
    `select id, name, name_en, starts_at::text, ends_at::text, repeats, calendar, cycle_overrides from seasons
      where business_id = $1 and active = true and (repeats = true or (starts_at <= ${today} and ends_at >= ${today})) and show_in_pos = true order by starts_at, id`,
    [c.bid]
  )
  const live = rows.map((s) => ({ s, w: current({ ...s, cycle_overrides: s.cycle_overrides === null ? null : JSON.stringify(s.cycle_overrides) }, day) })).filter(({ w }) => day >= w.from && day <= w.to)
  const links = await all('select l.season_id, l.product_id from products p join season_product l on l.product_id = p.id where l.season_id = any($1) and p.deleted_at is null', [live.map(({ s }) => s.id)])
  return live
    .sort((a, b) => a.w.from - b.w.from)
    .map(({ s }) => ({ id: Number(s.id), name: ln(c, s.name, s.name_en), product_ids: links.filter((l) => String(l.season_id) === String(s.id)).map((l) => Number(l.product_id)) }))
    .filter((s) => s.product_ids.length)
}
/** قوالبُ الطلب المخصّص بلغة الشاشة؛ ومن لم يكتب قالبًا قطّ يُعرض له الأوّلُ بمعرّف صفر */
async function templates(x: Work, c: Ctx) {
  const rows = await x.q('select * from custom_order_templates where business_id = $1 and active = true and deleted_at is null order by sort_order, id', [c.bid])
  if (!rows.length) {
    if (await x.one('select 1 from custom_order_templates where business_id = $1 limit 1', [c.bid])) return []
    const s = C.TEMPLATE_STARTER
    return [{
      id: 0, name: ln(c, s.name, s.name_en), modes: s.modes, default_mode: s.default_mode, base_label: c.t('القيمة الأساسية'), allow_components: s.allow_components, allow_addons: s.allow_addons,
      restockable_default: s.components_restockable_default, fields: [],
    }]
  }
  const fields = await x.q('select * from custom_order_fields where template_id = any($1) and active = true order by sort_order, id', [rows.map((t) => t.id)])
  const options = await x.q('select * from custom_order_field_options where field_id = any($1) and active = true order by sort_order, id', [fields.map((f) => f.id)])
  return rows.map((t) => {
    const modes = JSON.parse(t.modes) as string[]
    const base = ln(c, t.base_label, t.base_label_en)
    return {
      id: t.id, name: ln(c, t.name, t.name_en), modes, default_mode: t.default_mode && t.default_mode !== '0' ? t.default_mode : (modes[0] ?? null), base_label: base !== '' ? base : c.t('القيمة الأساسية'),
      allow_components: t.allow_components, allow_addons: t.allow_addons, restockable_default: t.components_restockable_default,
      fields: fields.filter((f) => f.template_id === t.id).map((f) => ({
        id: f.id, label: ln(c, f.label, f.label_en), type: f.type, required: f.required, internal: f.internal,
        options: options.filter((o) => o.field_id === f.id).map((o) => ({ id: o.id, label: ln(c, o.label, o.label_en) })),
      })),
    }
  })
}
async function activeCoupons(c: Ctx) {
  const say = await money(c)
  const rows = await all(
    `select code, type, value, min_order from coupons where business_id = $1 and active = true
        and (expires_at is null or expires_at >= date_trunc('day', now() at time zone 'Asia/Muscat')) and (max_uses is null or used_count < max_uses) order by id desc`,
    [c.bid]
  )
  return rows.map((k) => ({ code: k.code, min_order: fl(k.min_order), display: k.type === 'نسبة' ? numberFormat(fl(k.value), 2).replaceAll(',', '').replace(/0+$/, '').replace(/\.$/, '') + '%' : say(fl(k.value)) }))
}
/** أيطلب المتصفّحُ خاصّيّةً `optional` بعينها؟ (PropsResolver: لا `only` ⇒ كلُّ الخصائص، و`except` يستثني) */
const asked = (c: Ctx, prop: string): boolean => {
  const list = (n: string) => (c.http.request.header(n) ?? '').split(',').filter((v) => v !== '' && v !== '0')
  if (c.http.request.header('x-inertia-partial-component') !== 'Pos/Index') return false
  const only = list('x-inertia-partial-data')
  return (!only.length || only.some((v) => v === prop || v.startsWith(prop + '.'))) && !list('x-inertia-partial-except').includes(prop)
}

export async function index(c: Ctx): Promise<Reply> {
  return working(c, async (x): Promise<Reply> => {
    const elsewhere = await claimTill(x, c)
    if (elsewhere) return elsewhere
    const device = await Catalog.onDevice(x)
    const scope = TillStock.scope(c.bid, c.activeBranchId)
    const s = await Shop.settingsOf(c.bid)
    const vat = await Shop.vatOf(c.bid, s)
    const flags: Flags.Settings = s
    const products = !device || asked(c, 'products') ? { products: Catalog.plain(await Catalog.tillProducts(x, c)) } : {}
    const till = await tillProps(c)
    const cats = await x.q('select name, name_en from categories where business_id = $1 order by id', [c.bid])
    return {
      page: 'Pos/Index',
      props: {
        ...products,
        catalog: device ? { scope: Catalog.scope(c) } : null,
        stock: device ? { ...TillStock.answer(await TillStock.rows(c.bid, c.activeBranchId), {}, scope), updated_at: his(appNow()) } : null,
        categories: [{ value: 'الكل', label: c.t('الكل') }, ...cats.map((k) => ({ value: k.name, label: Catalog.categoryLabel(c, k.name, k.name_en) }))],
        seasons: await seasons(c),
        customersScope: c.bid,
        till,
        stockScope: scope,
        addons: (await x.q('select * from addons where business_id = $1 order by id', [c.bid])).map((a) => ({
          id: a.id, inventory_product_id: a.inventory_product_id, name: a.name, name_en: a.name_en, label: ln(c, a.name, a.name_en), price: fl(a.price), icon: a.icon, active: Catalog.sellsAtPos(a),
        })),
        addonsLayout: (C.ADDONS_LAYOUT.VALUES as unknown[]).includes(s[C.ADDONS_LAYOUT.KEY]) ? s[C.ADDONS_LAYOUT.KEY] : C.ADDONS_LAYOUT.BAR,
        coupons: await activeCoupons(c),
        customOrder: { templates: Shop.customOrdersOn(s, c.shop) ? await templates(x, c) : [] },
        resumeCart: c.session.resume_cart ?? null,
        settings: {
          ...Shop.tillSettings(Shop.loyaltyRules(s, c.shop)),
          paymentMethods: Shop.paymentMethods(s), creditSale: Shop.creditAllowed(s),
          canOverrideBlock: Flags.isOn(flags, C.FLAGS.MANAGER_OVERRIDE) && P.may(c.user, C.FLAGS.OVERRIDE),
          vat,
        },
        movement: P.may(c.user, C.POS_MOVEMENT) ? { kinds: movementOptions(c), expenseTypes: await column('select name from expense_types where business_id = $1 order by name', [c.bid]) } : null,
        orderOptions: { occasions: await occasionOptions(c), fulfillments: fulfillmentOptions(c), cardMax: C.FLOWER.CARD_MAX },
      },
    }
  })
}

export async function catalogFeed(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const to = Catalog.scope(c)
  const reply = (json: unknown, status = 200): Reply => ({ json, status, flags: Catalog.FEED_FLAGS, cache: 'no-store, private' })
  if (request.input('scope') !== to) return reply({ scope_changed: true, scope: to }, 409)
  return working(c, async (x) => {
    if (!(await Catalog.onDevice(x))) return reply({ off: true, scope: to })
    const known = Object.fromEntries(['t', 'b', 'ih', 'oh', 'deep'].map((k) => [k, toJs(request.input(k))]))
    return reply(await Catalog.answer(x, c, to, known))
  })
}
