/** C6 — صفحاتُ القراءة المولَّدة من ‎CustomerInvoiceController‎: صفحةُ الفاتورة، ونموذجُ الإنشاء، والإشعاران، والسند */
import { CustomerInvoiceController } from './generated/classes/CustomerInvoiceController.js'
import { page } from './render/bridge.js'
import { ctx } from '../pdf/runtime/ctx.js'

const by = (method: 'show' | 'creditNoteShow' | 'debitNoteShow' | 'paymentShow', param: string) => page(async (_, c) => new CustomerInvoiceController()[method](c.http.params[param]))
export const show = by('show', 'id')
export const creditNote = by('creditNoteShow', 'note')
export const debitNote = by('debitNoteShow', 'note')
export const receipt = by('paymentShow', 'id')
export const create = page(async () => new CustomerInvoiceController().create(ctx().request))
