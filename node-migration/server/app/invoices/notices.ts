/** C6 — أيُخبَر عميلُ هذا المتجر بواتساب حين يتحرّك تجهيزُ فاتورته؟ */
import { env } from '../console/ctx.js'
/** `config whatsapp.invoice_task_notices_businesses` */
export const noticesOn = (bid: number) => (env('WHATSAPP_INVOICE_TASK_NOTICES_BUSINESSES', '5') ?? '').split(',').map((v) => Math.trunc(Number(v) || 0)).includes(bid)
