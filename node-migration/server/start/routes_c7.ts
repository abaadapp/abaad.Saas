/** C7 — مساراتُ الماليّة والبنك والرواتب. يلزمه في start/routes.ts سطرُ الاستيراد (PROGRESS-C7 §8؛ c7/hooks.py في نسخة الاختبار) */
import config from '@adonisjs/core/services/config'
import { registeredFromManifest, registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/finance/controller.js')
const ROUTES: Parameters<typeof registerFromManifest>[0] = {
  'admin.finance.index': [C, 'banksIndex'],
  'admin.finance.banks.store': [C, 'banksStore'],
  'admin.finance.banks.update': [C, 'banksUpdate'],
  'admin.finance.banks.primary': [C, 'banksPrimary'],
  'admin.finance.banks.destroy': [C, 'banksDestroy'],
  'admin.finance.statement': [C, 'statement'],

  'admin.bank.import': [C, 'bankImport'],
  'admin.bank.rematch': [C, 'bankRematch'],
  'admin.bank.clear': [C, 'bankClear'],

  'admin.finance.chart': [C, 'chartIndex'],
  'admin.finance.chart.store': [C, 'chartStore'],
  'admin.finance.chart.update': [C, 'chartUpdate'],
  'admin.finance.chart.toggle': [C, 'chartToggle'],
  'admin.finance.chart.destroy': [C, 'chartDestroy'],

  'admin.finance.journal': [C, 'journalIndex'],
  'admin.finance.journal.store': [C, 'journalStore'],
  'admin.finance.journal.reverse': [C, 'journalReverse'],

  'admin.finance.assets': [C, 'assetsIndex'],
  'admin.finance.assets.store': [C, 'assetsStore'],
  'admin.finance.assets.categories.destroy': [C, 'assetsHideCategory'],
  'admin.finance.assets.depreciate': [C, 'assetsDepreciate'],
  'admin.finance.assets.dispose': [C, 'assetsDispose'],
  'admin.finance.assets.destroy': [C, 'assetsDestroy'],

  'admin.finance.balanceSheet': [C, 'balanceSheet'],
  'admin.finance.summary': [C, 'summary'],
  'admin.finance.dues': [C, 'dues'],

  'admin.finance.transactions': [C, 'movementsIndex'],
  'admin.finance.store': [C, 'movementsStore'],
  'admin.finance.transactionPaper': [C, 'transactionPaper'],
  'admin.finance.receivables': [C, 'receivablesIndex'],
  'admin.finance.customerStatement': [C, 'customerStatement'],
  'admin.finance.customerCredit': [C, 'customerCredit'],
  'admin.finance.customerBill': [C, 'customerBill'],
  'admin.finance.cheques': [C, 'chequesIndex'],
  'admin.finance.cheques.clear': [C, 'chequesClear'],
  'admin.finance.cheques.unclear': [C, 'chequesUnclear'],
  'admin.finance.cheques.bounce': [C, 'chequesBounce'],
  'admin.finance.uncollected': [C, 'uncollected'],

  // إنشاءُ الرابط وإلغاؤه يكلّمان Paymob بخدمات C6 (invoices/links.ts)
  'admin.finance.paymentLinks': [C, 'paymentLinks'],
  'admin.finance.paymentLinks.store': [C, 'paymentLinkCreate'],
  'admin.finance.paymentLinks.cancel': [C, 'paymentLinkCancel'],
  'admin.finance.paymentLinks.invoices': [C, 'customerInvoices'],
  'admin.finance.paymobSettlements.candidates': [C, 'settlementCandidates'],
  'admin.finance.paymobSettlements.store': [C, 'settlementStore'],
  'admin.finance.paymobSettlements.retry': [C, 'settlementRetry'],
  'admin.finance.paymobSettlements.cancel': [C, 'settlementCancel'],
  'admin.finance.paymobSettlements.drafts.store': [C, 'settlementOpenDraft'],
  'admin.finance.paymobSettlements.items.store': [C, 'settlementAdd'],
  'admin.finance.paymobSettlements.waiting': [C, 'settlementAddWaiting'],
  'admin.finance.paymobSettlements.items.remove': [C, 'settlementRemove'],
  'admin.finance.paymobSettlements.dropUnsure': [C, 'settlementDropUnsure'],
  'admin.finance.paymobSettlements.post': [C, 'settlementPost'],
  'admin.finance.paymobSettlements.attribute': [C, 'settlementAttribute'],
  'admin.finance.paymobSettlementItems.remove': [C, 'settlementUnattribute'],
  'admin.finance.paymobRefunds.store': [C, 'paymobRefundStore'],
  'admin.finance.salesReturns': [C, 'salesReturns'],
  'admin.finance.paymobTreatments.note': [C, 'refundNote'],
  'admin.finance.paymobRefunds.remove': [C, 'paymobRefundRemove'],
  'admin.finance.paymobStatementChecks.store': [C, 'paymobStatementCheck'],

  'admin.payroll.index': [C, 'payrollIndex'],
  'admin.payroll.store': [C, 'payrollStore'],
  'admin.payroll.lines.update': [C, 'payrollUpdateLine'],
  'admin.payroll.lines.add': [C, 'payrollAddLine'],
  'admin.payroll.lines.destroy': [C, 'payrollDestroyLine'],
  'admin.payroll.approve': [C, 'payrollApprove'],
  'admin.payroll.destroy': [C, 'payrollDestroy'],
  'admin.payroll.payments': [C, 'payrollPayments'],
  'admin.payroll.pay': [C, 'payrollPay'],
  'admin.payroll.advances': [C, 'advances'],
  'admin.payroll.advances.store': [C, 'advancesStore'],
  'admin.payroll.eosb': [C, 'endOfService'],
  'admin.payroll.eosb.settle': [C, 'endOfServiceSettle'],
  'admin.payroll.social': [C, 'rates'],
  'admin.payroll.social.store': [C, 'ratesStore'],
  'admin.payroll.social.update': [C, 'ratesUpdate'],
  'admin.payroll.social.destroy': [C, 'ratesDestroy'],
}
registerFromManifest(ROUTES)

// جسمُ multipart يقرؤه محرّكُ التحقّق كما تقرؤه PHP، فلا يسبقه إليه قارئُ الإطار
const manual = config.get<string[]>('bodyparser.multipart.processManually')
for (const { pattern, method, name } of registeredFromManifest())
  if (method !== 'GET' && name in ROUTES) manual.push(pattern)
