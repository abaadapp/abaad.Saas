/** C7 — ملخّصُ الماليّة والمستحقّات والميزانيّة: Admin\Finance\OverviewController */
import { now } from '../console/clock.js'
import { round3 } from '../t3/money.js'
import type { Reply } from '../settings/http.js'
import { carbon, given, query, type F } from './core.js'
import { ensureSystemAccounts, trialBalance } from './support/ledger.js'

export async function balanceSheet(f: F): Promise<Reply> {
  const { x, bid } = f
  await ensureSystemAccounts(x, bid)
  const asked = query(f, 'as_of')
  const through = given(asked) && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? carbon(asked) : now()
  const tb = await trialBalance(x, bid, through)
  const net = (a: { debit: number; credit: number }, debitSide: boolean) => round3(debitSide ? a.debit - a.credit : a.credit - a.debit)
  const of = (type: string) => tb.accounts.filter((a) => a.type === type)
  const group = (type: string, debitSide: boolean) =>
    of(type)
      .map((a) => ({ id: a.id, code: a.code, name: a.name, amount: net(a, debitSide) }))
      .filter((a) => Math.abs(a.amount) >= 0.0005)
  const total = (type: string, debitSide: boolean) => of(type).reduce((t, a) => t + net(a, debitSide), 0)
  const sum = (rows: { amount: number }[]) => round3(rows.reduce((t, a) => t + a.amount, 0))
  const assets = group('أصل', true)
  const liabilities = group('خصم', false)
  const equity = group('حقوق ملكية', false)
  const result = round3(total('إيراد', false) - total('مصروف', true))
  const totalAssets = sum(assets)
  const totalRight = round3(sum(liabilities) + sum(equity) + result)
  return {
    page: 'Admin/Finance/BalanceSheet',
    props: {
      asOf: through.toFormat('yyyy-MM-dd'),
      assets,
      liabilities,
      equity,
      periodResult: result,
      totalAssets,
      totalLiabilities: sum(liabilities),
      totalEquity: round3(sum(equity) + result),
      totalRight,
      balanced: Math.abs(totalAssets - totalRight) < 0.0015,
    },
  }
}
