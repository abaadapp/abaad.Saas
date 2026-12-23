/** C6 — المتحكّمُ الذي تُسجَّل به المسارات (start/routes_c6.ts): كلُّ فعلٍ دالّةٌ في وحدته خلف باب التاجر */
import { NotPorted } from '../t3/sale.js'
import { behind } from '../orders/gate.js'
import { cancel } from './cancel.js'
import { convert } from './convert.js'
import * as corrections from './corrections.js'
import { creditNote, linkOrder } from './credit_note.js'
import { defaultCustomer, storeCustomer } from './customers.js'
import * as deliveries from './deliveries.js'
import { issueInvoice } from './issue.js'
import { customerLink, invoiceLink } from './links.js'
import * as list from './list.js'
import * as payments from './payments.js'
import * as paymob from './paymob_settings.js'
import * as sales from './sales_register.js'
import { webhook } from './paymob_webhook.js'
import * as projects from './projects.js'
import * as quotations from './quotations.js'

/** ورقةُ PDF: بديلُ mPDF قرارُ المالك (docs/PDF-REPLACEMENT-STUDY.md) — لا سجلَّ يُكتب ولا ورقةَ تُدّعى */
const pdf = (what: string) => behind(async () => { throw new NotPorted('PDF: ' + what) })

export default class InvoicesController {
  projectsIndex = behind(projects.index)
  projectsStore = behind(projects.store)
  projectsShow = behind(projects.show)
  projectsUpdate = behind(projects.update)
  projectsDestroy = behind(projects.destroy)
  projectsInvoices = behind(projects.attachInvoice)

  quotationsIndex = behind(quotations.index)
  quotationsCreate = behind(quotations.create)
  quotationsStore = behind(quotations.store)
  quotationsShow = behind(quotations.show)
  quotationsEdit = behind(quotations.edit)
  quotationsUpdate = behind(quotations.update)
  quotationsDestroy = behind(quotations.destroy)
  quotationsStatus = behind(quotations.status)
  quotationsConvert = behind(convert)
  quotationsPdf = pdf('عرض السعر')

  deliveriesIndex = behind(deliveries.index)
  deliveriesStore = behind(deliveries.store)
  deliveriesCancel = behind(deliveries.cancel)
  deliveriesPdf = pdf('مذكّرة التسليم')

  paymentsStore = behind(payments.pay)
  paymentsCancel = behind(payments.cancelPayment)
  paymentsPdf = pdf('سند القبض')

  invoicesIndex = behind(list.index)
  invoicesStoreCustomer = behind(storeCustomer)
  invoicesDefaultCustomer = behind(defaultCustomer)
  creditNoteOrder = behind(linkOrder)
  invoicesIssue = behind(issueInvoice)
  invoicesCancel = behind(cancel)
  invoicesCreditNote = behind(creditNote)

  correctionsIndex = behind(corrections.index)
  correctionsApprove = behind(corrections.approve)
  correctionsReject = behind(corrections.reject)
  correctionsWithdraw = behind(corrections.withdraw)

  paymobWebhook = webhook
  invoicesPaymentLink = behind(invoiceLink)
  customersPaymentLink = behind(customerLink)

  paymobShow = behind(paymob.show)
  paymobSave = behind(paymob.save)

  salesIndex = behind(sales.index)
  salesPos = behind(sales.pos)
  salesWebsite = behind(sales.website)
  salesCsv = behind(sales.csv, { export: true })
  salesXlsx = behind(sales.xlsx, { export: true })
}
