import type { Def } from './define.js'
import subscriptionsExpire from './commands/subscriptions_expire.js'
import paymentLinksExpire from './commands/payment_links_expire.js'
import invoicesReconcilePreparations from './commands/invoices_reconcile_preparations.js'
import invoicesReconcileLoyalty from './commands/invoices_reconcile_loyalty.js'
import payrollOpenDrafts from './commands/payroll_open_drafts.js'
import payrollAccrueExpenses from './commands/payroll_accrue_expenses.js'
import expensesReleasePrepaid from './commands/expenses_release_prepaid.js'
import financePostMissingSales from './commands/finance_post_missing_sales.js'
import { archiveMonthly, archiveWeekly } from './commands/archive_run.js'
import trashPurge from './commands/trash_purge.js'
import { alertsLowStock, alertsSmart, reportDailySummary, reportsEmail } from './commands/mail_reports.js'
import subscriptionsNotify from './commands/subscriptions_notify.js'
import { backfillCollections, backfillSales, postMissingGoodsReceipts, postMissingStockLosses, repairBalance, repairOrderIncome } from './commands/manual_finance.js'
import domainsCheck from './commands/domains_check.js'
import googleSyncReviews from './commands/google_sync_reviews.js'
import storeFulfilPaidIntents from './commands/store_fulfil_paid_intents.js'
import backupRun from './commands/backup_run.js'
import posPrintingWatch from './commands/pos_printing_watch.js'
import cachePruneExpired from './commands/cache_prune_expired.js'
import paymobRefundsSync from './commands/paymob_refunds_sync.js'
import queuePruneFailed from './commands/queue_prune_failed.js'

/** ما نُقل من أوامر Laravel. ما ليس هنا يبقى عند Laravel — انظر c3/inventory.md */
export const COMMANDS: Def[] = [subscriptionsExpire, paymentLinksExpire, invoicesReconcilePreparations, invoicesReconcileLoyalty, payrollOpenDrafts, payrollAccrueExpenses, expensesReleasePrepaid, financePostMissingSales, archiveMonthly, archiveWeekly, trashPurge, alertsLowStock, alertsSmart, reportsEmail, reportDailySummary, subscriptionsNotify, domainsCheck, googleSyncReviews, cachePruneExpired, queuePruneFailed,
  storeFulfilPaidIntents, backupRun, posPrintingWatch,
  // بيدٍ لا في الجدول
  backfillSales, repairOrderIncome, backfillCollections, postMissingStockLosses, postMissingGoodsReceipts, repairBalance, paymobRefundsSync]
