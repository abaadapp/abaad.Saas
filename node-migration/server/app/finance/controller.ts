/** C7 — متحكّمُ الماليّة والرواتب: كلُّ مسارٍ خلف `merchant` ثمّ فعلِه */
import * as assets from './assets.js'
import * as lines from './bank_lines.js'
import * as banks from './banks.js'
import { bill } from './billing.js'
import * as cheques from './cheques.js'
import * as chart from './chart.js'
import { fin } from './core.js'
import * as journal from './journal.js'
import * as movements from './movements.js'
import * as overview from './overview.js'
import { cancelLink, createLink } from './payment_links.js'
import { paper } from './paper.js'
import * as payroll from './payroll.js'
import * as payments from './payroll_payments.js'
import * as receivables from './receivables.js'
import * as refundNote from './refund_note.js'
import * as returns from './sales_returns.js'
import * as settlements from './settlements.js'
import * as uncollected from './uncollected.js'
import { behind } from '../orders/gate.js'

export default class FinanceController {
  banksIndex = fin(banks.index)
  banksStore = fin(banks.store)
  banksUpdate = fin(banks.update)
  banksPrimary = fin(banks.primary)
  banksDestroy = fin(banks.destroy)
  statement = fin(banks.statement)
  bankImport = fin(lines.importLines, 'bank.reconcile')
  bankRematch = fin(lines.rematch, 'bank.reconcile')
  bankClear = fin(lines.clear, 'bank.reconcile')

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
  summary = fin(overview.summary)
  dues = fin(overview.dues)

  movementsIndex = fin(movements.index)
  transactionPaper = fin(paper)
  movementsStore = fin(movements.store)
  receivablesIndex = fin(receivables.index)
  customerStatement = fin(receivables.statement)
  customerBill = behind(bill)
  customerCredit = fin(receivables.credit)
  chequesIndex = fin(cheques.index)
  chequesClear = fin(cheques.clear)
  chequesUnclear = fin(cheques.unclear)
  chequesBounce = fin(cheques.bounce)
  uncollected = fin(uncollected.index, 'receivables.uncollected.view')

  paymentLinks = fin(settlements.links)
  paymentLinkCreate = behind(createLink)
  paymentLinkCancel = behind(cancelLink)
  settlementCandidates = fin(settlements.candidates)
  customerInvoices = fin(settlements.invoices)
  settlementStore = fin(settlements.store, 'paymob.settle')
  settlementRetry = fin(settlements.retry, 'paymob.settle')
  settlementCancel = fin(settlements.cancel, 'paymob.settle')
  settlementOpenDraft = fin(settlements.openDraft, 'paymob.settle')
  settlementAdd = fin(settlements.addToDraft, 'paymob.settle')
  settlementAddWaiting = fin(settlements.addWaiting, 'paymob.settle')
  settlementRemove = fin(settlements.removeFromDraft, 'paymob.settle')
  settlementDropUnsure = fin(settlements.dropUnsure, 'paymob.settle')
  settlementPost = fin(settlements.postDraft, 'paymob.settle')
  settlementAttribute = fin(settlements.attribute, 'paymob.settle')
  settlementUnattribute = fin(settlements.unattribute, 'paymob.settle')
  paymobRefundStore = fin(settlements.addRefund, 'paymob.settle')
  salesReturns = fin(returns.page)
  refundNote = fin(refundNote.note)
  paymobRefundRemove = fin(settlements.removeRefund, 'paymob.settle')
  paymobStatementCheck = fin(settlements.checkStatement, 'paymob.settle')

  payrollIndex = fin(payroll.index)
  payrollStore = fin(payroll.store)
  payrollUpdateLine = fin(payroll.updateLine)
  payrollAddLine = fin(payroll.addLine)
  payrollDestroyLine = fin(payroll.destroyLine)
  payrollApprove = fin(payroll.approve)
  payrollDestroy = fin(payroll.destroy)
  payrollPayments = fin(payments.payments)
  payrollPay = fin(payments.pay)
  advances = fin(payments.advances)
  advancesStore = fin(payments.grantAdvance)
  endOfService = fin(payments.endOfService)
  endOfServiceSettle = fin(payments.settle)
  rates = fin(payments.rates)
  ratesStore = fin(payments.storeRate)
  ratesUpdate = fin(payments.updateRate)
  ratesDestroy = fin(payments.destroyRate)
}
