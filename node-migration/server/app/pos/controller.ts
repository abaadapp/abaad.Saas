/** C5 — المتحكّمُ الذي تُسجَّل به مساراتُ الصندوق (start/routes_c5.ts) */
import { till } from './http.js'
import * as I from './index_page.js'
import * as E from './order_edit.js'
import * as O from './order_page.js'
import { lock } from './lock.js'
import * as Paper from './paper.js'
import * as R from './reads.js'
import * as S from './sale.js'
import * as W from './writes.js'

export default class PosController {
  index = till(I.index)
  catalogFeed = till(I.catalogFeed, { throttle: [60, 'pos-catalog-feed'] })
  chooseCashier = till(R.chooseCashier)
  me = till(R.me)
  orders = till(R.orders)
  orderDetails = till(O.orderDetails)
  resume = till(O.resume)
  payments = till(R.payments)
  receipts = till(R.receipts)
  searchReceipts = till(R.searchReceipts)
  showReceipt = till(R.showReceipt)
  customers = till(R.customers)
  syncCustomers = till(R.syncCustomers, { throttle: [60, 'pos-till-customers-sync'] })
  tillCustomer = till(R.tillCustomer, { throttle: [240, 'pos-till-customer'] })
  settings = till(R.settings)
  tillTicket = till(R.tillTicket, { throttle: [30, 'pos-till-ticket'] })
  stockFeed = till(R.stockFeed)
  outboxStatus = till(R.outboxStatus, { throttle: [60, 'pos-outbox-status'] })
  setup = till(R.setup)
  printJobs = till(R.printJobs)

  receipt = till(Paper.receipt, { paper: true })
  receiptPaper = till(Paper.receiptPaper, { paper: true })
  jobPaper = till(Paper.jobPaper, { paper: true })
  lock = till(lock, { owner: true })
  checkout = till(S.checkout)
  hold = till(S.hold)
  editItem = till(E.update)
  editAddon = till(E.addon)
  editPayment = till(E.payment)
  addItem = till(E.store)
  replaceItem = till(E.replace)
  noteItem = till(E.note)
  collectBalance = till(E.collect)
  selectCashier = till(W.selectCashier)
  leaveCashier = till(W.leaveCashier)
  switchCurrency = till(W.switchCurrency)
  language = till(W.language)
  activate = till(W.activate)
  storeCustomer = till(W.storeCustomer)
  storeOccasion = till(W.storeOccasion)
  applyCoupon = till(W.applyCoupon)
  discard = till(W.discard)
  storeMovement = till(W.storeMovement)
  claimJob = till(W.claimJob)
  ackJob = till(W.ackJob)
  confirmJob = till(W.confirmJob)
}
