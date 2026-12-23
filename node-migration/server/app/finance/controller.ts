/** C7 — متحكّمُ الماليّة والرواتب: كلُّ مسارٍ خلف `merchant` ثمّ فعلِه */
import * as assets from './assets.js'
import * as banks from './banks.js'
import * as chart from './chart.js'
import { fin } from './core.js'
import * as journal from './journal.js'
import * as overview from './overview.js'

export default class FinanceController {
  banksIndex = fin(banks.index)
  banksStore = fin(banks.store)
  banksUpdate = fin(banks.update)
  banksPrimary = fin(banks.primary)
  banksDestroy = fin(banks.destroy)
  statement = fin(banks.statement)

  chartIndex = fin(chart.index)
  chartStore = fin(chart.store)
  chartUpdate = fin(chart.update)
  chartToggle = fin(chart.toggle)
  chartDestroy = fin(chart.destroy)

  journalIndex = fin(journal.index)
  journalStore = fin(journal.store)
  journalReverse = fin(journal.reverse, 'journal.reverse')

  assetsIndex = fin(assets.index)
  assetsStore = fin(assets.store)
  assetsHideCategory = fin(assets.hideCategory)
  assetsDepreciate = fin(assets.depreciate)
  assetsDispose = fin(assets.dispose)
  assetsDestroy = fin(assets.destroy)

  balanceSheet = fin(overview.balanceSheet)
}
