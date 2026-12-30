/** C6 — المتحكّمُ الذي تُسجَّل به المسارات (start/routes_c6.ts): كلُّ فعلٍ دالّةٌ في وحدته خلف باب التاجر */
import type { HttpContext } from '@adonisjs/core/http'
import * as treatment from './refund_treatment.js'
import { behind } from '../orders/gate.js'
import { policied } from './boutique.js'
import { cancel } from './cancel.js'
import { convert } from './convert.js'
import * as corrections from './corrections.js'
import { creditNote, linkOrder } from './credit_note.js'
import { defaultCustomer, storeCustomer } from './customers.js'
import * as deliveries from './deliveries.js'
import { issueInvoice } from './issue.js'
import { customerLink, invoiceLink } from './links.js'
import * as list from './list.js'
import * as pages from './pages.js'
import * as payments from './payments.js'
import * as paymob from './paymob_settings.js'
import * as sales from './sales_register.js'
import { webhook } from './paymob_webhook.js'
import * as projects from './projects.js'
import * as quotations from './quotations.js'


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

  deliveriesIndex = behind(deliveries.index)
  deliveriesStore = behind(deliveries.store)
  deliveriesCancel = behind(deliveries.cancel)

  paymentsStore = behind(payments.pay)
  paymentsCancel = behind(payments.cancelPayment)
  paymentsKeepRest = behind(payments.keepRest)
  refundTreat = behind(treatment.treat)
  refundUndo = behind(treatment.undo)
  refundCollect = behind(treatment.collect)
  refundRecognise = behind(treatment.recognise)

  invoicesIndex = behind(list.index)
  invoicesStoreCustomer = behind(storeCustomer)
  invoicesDefaultCustomer = behind(defaultCustomer)
  creditNoteOrder = behind(policied(linkOrder, pages.whole.creditNoteOrder))
  invoicesIssue = behind(policied(issueInvoice, pages.whole.issue))
  invoicesCancel = behind(policied(cancel, pages.whole.cancel))
  invoicesCreditNote = behind(policied(creditNote, pages.whole.creditNote))

  correctionsIndex = behind(corrections.index)
  correctionsApprove = behind(policied(corrections.approve, pages.whole.approve), { throttle: ['financial-correction', 30] })
  correctionsReject = behind(policied(corrections.reject, pages.whole.reject), { throttle: ['financial-correction', 30] })
  correctionsWithdraw = behind(policied(corrections.withdraw, pages.whole.withdraw), { throttle: ['financial-correction', 30] })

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

  invoicesShow = behind(pages.show)
  invoicesCreate = behind(pages.create)
  creditNotesShow = behind(pages.creditNote)
  debitNotesShow = behind(pages.debitNote)
  paymentsShow = behind(pages.receipt)

  invoicesStore = behind(pages.store)
  invoicesPreview = behind(pages.preview)
  invoicesEdit = behind(pages.edit)
  invoicesUpdate = behind(pages.update, { throttle: ['customer-invoice-edit', 30] })
  invoicesEditPreview = behind(pages.editPreview)
  invoicesReplace = behind(pages.replace, { throttle: ['customer-invoice-edit', 30] })
  invoicesBranding = behind(pages.branding)
  invoicesAttach = behind(pages.attach)
  invoicesDetach = behind(pages.detach)
  /** رقمُ المتجر في الرابط يُفحص إن حُمل (‎TenantExportGuard::DOCUMENTS‎) */
  invoicesAttachment = (ctx: HttpContext) => behind(pages.attachment, { export: (ctx.request.qs().expected_business_id ?? '') !== '' })(ctx)
  invoicesBoutiquePieces = behind(pages.boutiquePieces, { may: 'boutique.invoiceMoney' })
  invoicesRemind = behind(pages.remind)
  invoicesWhatsApp = behind(pages.sendWhatsApp, { throttle: ['customer-invoice-whatsapp', 20] })
  preparationSave = behind(pages.savePreparation)
  preparationRemove = behind(pages.removePreparation)
  preparationActivate = behind(pages.activatePreparation)
}
