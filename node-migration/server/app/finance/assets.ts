/** C7 — الأصول الثابتة والإهلاك: Admin\Finance\FixedAssetController وFixedAsset وAssetCategories */
import * as rules from '../core/validation/generated/admin_finance_fixed_asset_controller.js'
import { flt, num, type Row } from '../console/ctx.js'
import { DateTime, now, parse, stamp } from '../console/clock.js'
import { assertOpen } from '../console/support/ledger.js'
import { trim } from '../core/validation/php.js'
import { amount3, round3 } from '../t3/money.js'
import type { Reply } from '../settings/http.js'
import { ASSET_CATEGORIES } from './constants.js'
import { branchId, carbon, dateColumn, errors, findOrFail, id, jsonUnicode, query, runtimeMessage, toast, today, type F, type X } from './core.js'
import { ensureSystemAccounts, post } from './support/ledger.js'

export const ASSET = 'App\\Models\\FixedAsset'
const LIVE = 'نشط'
const SOURCE = 'أصل ثابت'

// ── FixedAsset
export const monthlyDepreciation = (cost: number, salvage: number, life: number) => (life > 0 ? round3((cost - salvage) / life) : 0)
export type Asset = { status: string; life_months: number; cost: number; salvage_value: number; accumulated: number; purchased_at: string; depreciated_through: string | null }
/** FixedAsset::dueThrough — الأشهرُ كاملةً من شهر الشراء (أو ما بعد آخر شهرٍ أُهلك) حتّى شهر ‎$through‎، ولا يتجاوز الباقي */
export function dueThrough(a: Asset, through: string): number {
  if (a.status !== LIVE || a.life_months <= 0) return 0
  const month = (s: string) => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7))
  const from = a.depreciated_through ? month(a.depreciated_through) + 1 : month(a.purchased_at)
  const months = Math.max(0, month(through) - from + (from <= month(through) ? 1 : 0))
  const remaining = Math.max(0, a.cost - a.salvage_value - a.accumulated)
  return round3(Math.min(months * monthlyDepreciation(a.cost, a.salvage_value, a.life_months), remaining))
}
const assetOf = (r: Row): Asset => ({
  status: r.status,
  life_months: r.life_months,
  cost: num(r.cost),
  salvage_value: num(r.salvage_value),
  accumulated: num(r.accumulated),
  purchased_at: r.purchased_at,
  depreciated_through: r.depreciated_through,
})
const bookValue = (r: Row) => round3(num(r.cost) - num(r.accumulated))

// ── AssetCategories
const HIDDEN = 'asset_categories_hidden'
const kept = (list: unknown[]) => list.map((v) => trim(String(v ?? ''))).filter((v) => v !== '' && v !== '0')
async function hidden(x: X, bid: number): Promise<string[]> {
  let saved: unknown = null
  try {
    saved = JSON.parse((await x.value('select value from settings where business_id = $1 and key = $2 limit 1', [bid, HIDDEN])) ?? 'null')
  } catch {}
  return saved !== null && typeof saved === 'object' ? kept(Object.values(saved)) : []
}
async function remember(x: X, bid: number, list: string[]) {
  const value = jsonUnicode([...new Set(list)])
  const row = await x.one('select * from settings where business_id = $1 and key = $2 limit 1', [bid, HIDDEN])
  if (row) await x.update('settings', row, { value })
  else await x.insert('settings', { business_id: bid, key: HIDDEN, value })
}
export async function categories(x: X, bid: number): Promise<string[]> {
  const used = kept(
    (await x.q(`select category from fixed_assets where business_id = $1 and category is not null and category != '' group by category order by count(*) desc, category asc`, [bid])).map((r) => r.category)
  )
  const off = new Set(await hidden(x, bid))
  return [...new Set([...used, ...ASSET_CATEGORIES])].filter((v) => !off.has(v))
}
async function unhide(x: X, bid: number, category: string | null) {
  const list = await hidden(x, bid)
  const back = kept([category])
  const rest = list.filter((v) => !back.includes(v))
  if (rest.length !== list.length) await remember(x, bid, rest)
}

/** ‎through()‎: شهرُ الطلب ‎YYYY-MM‎ أو الجاري، إلى آخره */
function through(f: F): DateTime {
  const m = /^(\d{4})-(\d{2})$/.exec(query(f, 'month') ?? '')
  const start = m ? now().set({ year: Number(m[1]), month: 1, day: 1 }).plus({ months: Number(m[2]) - 1 }) : now()
  return start.endOf('month')
}
const ymd = (d: DateTime) => d.toFormat('yyyy-MM-dd')

export async function index(f: F): Promise<Reply> {
  const { x, bid } = f
  await ensureSystemAccounts(x, bid)
  const assets = await x.q('select * from fixed_assets where business_id = $1 order by purchased_at desc, id desc', [bid])
  const end = through(f)
  const due = assets.map((a) => dueThrough(assetOf(a), ymd(end)))
  const live = assets.filter((a) => a.status === LIVE)
  const sum = (rows: Row[], of: (r: Row) => number) => round3(rows.reduce((t, r) => t + of(r), 0))
  return {
    page: 'Admin/Finance/Assets',
    props: {
      assets: assets.map((a, i) => ({
        id: a.id,
        name: a.name,
        code: a.code,
        category: a.category,
        purchased_at: a.purchased_at,
        cost: num(a.cost),
        salvage_value: num(a.salvage_value),
        life_months: a.life_months,
        monthly: monthlyDepreciation(num(a.cost), num(a.salvage_value), a.life_months),
        accumulated: num(a.accumulated),
        book_value: bookValue(a),
        depreciated_through: a.depreciated_through?.slice(0, 7) ?? null,
        status: a.status,
        disposed_at: a.disposed_at,
        disposal_amount: a.disposal_amount === null ? null : num(a.disposal_amount),
        due: due[i],
      })),
      summary: {
        count: live.length,
        cost: sum(live, (a) => num(a.cost)),
        accumulated: sum(live, (a) => num(a.accumulated)),
        book_value: sum(live, bookValue),
        due: round3(due.reduce((t, v) => t + v, 0)),
      },
      month: end.toFormat('yyyy-MM'),
      today: today(),
      categories: await categories(x, bid),
    },
  }
}
export async function hideCategory(f: F): Promise<Reply> {
  const data = await f.r.validateSet(rules.hideCategory())
  const category = trim(data.category)
  if (category !== '') await remember(f.x, f.bid, [...(await hidden(f.x, f.bid)), category])
  await f.x.log('updated', `رفع تصنيف الأصول «${category}» من قائمته`)
  return { back: true }
}
export async function store(f: F): Promise<Reply> {
  const { x, bid } = f
  const data = await f.r.validateSet(rules.store())
  const paid = data.paid_from && data.paid_from !== '0' ? (data.paid_from as string) : null
  if (paid) await assertOpen(x, bid, carbon(data.purchased_at))
  const asset = await x.insert('fixed_assets', {
    business_id: bid,
    branch_id: await branchId(f),
    name: data.name,
    code: data.code ?? null,
    category: data.category ?? null,
    purchased_at: dateColumn(data.purchased_at),
    cost: data.cost,
    salvage_value: data.salvage_value ?? 0,
    life_months: data.life_months,
    notes: data.notes ?? null,
  })
  await unhide(x, bid, data.category ?? null)
  if (paid) {
    try {
      await post(x, {
        bid,
        description: f.t('شراء أصل ثابت: ') + asset.name,
        lines: [
          { account: 'fixed_assets', debit: num(asset.cost), memo: asset.name },
          { account: paid, credit: num(asset.cost) },
        ],
        date: parse(asset.purchased_at),
        source: SOURCE,
        branchId: await branchId(f),
        userId: f.uid,
        from: { type: ASSET, id: asset.id, business_id: bid },
      })
    } catch (e) {
      return toast(runtimeMessage(e), 'warning')
    }
  }
  await x.log('created', 'سجّل أصلًا ثابتًا: ' + asset.name)
  return toast(f.t('سُجّل الأصل'))
}
/** قيدٌ واحدٌ للشهر كلّه، والأصلُ لا يُهلك مرّتين: القفلُ على المتجر ثمّ على الأصول */
export async function depreciate(f: F): Promise<Reply> {
  const { x, bid } = f
  const end = through(f)
  let done: { count: number; total: number }
  try {
    done = await x.tx(async () => {
      await x.q('select id from businesses where id = $1 for update', [bid])
      const rows = await x.q(`select * from fixed_assets where business_id = $1 and status = $2 order by id asc for update`, [bid, LIVE])
      const moved: { name: string; due: number }[] = []
      for (const a of rows) {
        const due = dueThrough(assetOf(a), ymd(end))
        if (due <= 0) continue
        await x.q('update fixed_assets set depreciated_through = $2, updated_at = $3 where id = $1', [a.id, ymd(end), stamp()])
        await x.q('update fixed_assets set accumulated = accumulated + $2, updated_at = $3 where id = $1', [a.id, flt(due), stamp()])
        moved.push({ name: a.name, due })
      }
      if (!moved.length) return { count: 0, total: 0 }
      const total = round3(moved.reduce((t, m) => t + m.due, 0))
      await post(x, {
        bid,
        description: f.t('إهلاك شهر :m', { m: end.toFormat('yyyy-MM') }),
        lines: [...moved.map((m) => ({ account: 'depreciation', debit: m.due, memo: m.name })), { account: 'accumulated_depreciation', credit: total }],
        date: end,
        source: 'إهلاك',
        userId: f.uid,
      })
      return { count: moved.length, total }
    })
  } catch (e) {
    return errors({ depreciate: runtimeMessage(e) })
  }
  if (done.count === 0) return toast(f.t('لا إهلاك مستحقّ حتى هذا الشهر'), 'info')
  await x.log('created', `رحّل إهلاك ${end.toFormat('yyyy-MM')} بقيمة ${flt(done.total)}`)
  return toast(f.t('رُحّل إهلاك :n أصلًا بقيمة :v', { n: done.count, v: amount3(done.total) }))
}
export async function dispose(f: F): Promise<Reply> {
  const { x, bid } = f
  await findOrFail(f, 'FixedAsset', id(f))
  const data = await f.r.validateSet(rules.dispose())
  const amount = round3(num(data.amount))
  let asset: Row | null
  try {
    asset = await x.tx(async () => {
      await x.q('select id from businesses where id = $1 for update', [bid])
      const a = await findOrFail(f, 'FixedAsset', id(f), true)
      if (a.status !== LIVE) return null
      const cost = round3(num(a.cost))
      const accumulated = round3(num(a.accumulated))
      const result = round3(amount + accumulated - cost)
      await post(x, {
        bid,
        description: (amount > 0 ? f.t('بيع أصل: ') : f.t('استبعاد أصل: ')) + a.name,
        lines: [
          ...(accumulated > 0 ? [{ account: 'accumulated_depreciation', debit: accumulated, memo: a.name }] : []),
          ...(amount > 0 ? [{ account: data.received_in ?? 'cash', debit: amount }] : []),
          ...(result < 0 ? [{ account: 'other_expenses', debit: Math.abs(result), memo: f.t('خسارة استبعاد أصل') }] : []),
          { account: 'fixed_assets', credit: cost, memo: a.name },
          ...(result > 0 ? [{ account: 'other_income', credit: result, memo: f.t('ربح بيع أصل') }] : []),
        ],
        date: carbon(data.disposed_at),
        source: SOURCE,
        branchId: a.branch_id,
        userId: f.uid,
        from: { type: ASSET, id: a.id, business_id: bid },
      })
      await x.update('fixed_assets', a, { status: amount > 0 ? 'مباع' : 'مستبعد', disposed_at: dateColumn(data.disposed_at), disposal_amount: amount || null }, { disposed_at: 'date', disposal_amount: 'dec3' })
      return a
    })
  } catch (e) {
    return errors({ dispose: runtimeMessage(e) })
  }
  if (!asset) return toast(f.t('الأصل مستبعدٌ أصلًا'), 'info')
  await x.log('updated', 'استبعد الأصل: ' + asset.name, { subjectId: asset.id })
  return toast(f.t('سُجّل استبعاد الأصل'))
}
export async function destroy(f: F): Promise<Reply> {
  const { x } = f
  const a = await findOrFail(f, 'FixedAsset', id(f))
  if (num(a.accumulated) > 0 || (await x.has('select 1 from journal_entries where sourceable_type = $1 and sourceable_id = $2 limit 1', [ASSET, a.id])))
    return toast(f.t('على الأصل قيودٌ في الدفتر — استبعده ولا تحذفه'), 'warning')
  await x.log('deleted', 'حذف الأصل: ' + a.name, { subjectId: a.id })
  await x.q('delete from fixed_assets where id = $1', [a.id])
  return toast(f.t('حُذف الأصل'), 'warning')
}
