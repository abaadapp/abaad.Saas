/**
 * C6 — ‎PaymentLinks::row‎: صفُّ رابط الدفع كما تعرضه كلُّ شاشة (الفاتورة، والعميل، و«روابط الدفع»، وبعد إنشائه). نسخةٌ واحدة:
 * `select ${LINK_FIELDS} from customer_payment_links l ${LINK_JOINS} where …` ثمّ ‎linkRow‎. لا تكتب ولا تُنهي منقضيًا.
 */
export type LinkRecord = Record<string, any>
export const LINK_FIELDS = 'l.*, c.name as customer_name, i.number as invoice_number, p.number as payment_number'
/** العميلُ المحذوفُ يبقى اسمُه على رابطه (‎customer()->withTrashed()‎) */
export const LINK_JOINS = 'left join customers c on c.id = l.customer_id left join customer_invoices i on i.id = l.customer_invoice_id left join customer_payments p on p.id = l.customer_payment_id'

const minute = (v: string | null): string | null => v?.slice(0, 16) ?? null
/** ‎(array) $meta[k] !== []‎: مصفوفةٌ أو كائنٌ أو قيمةٌ مفردة */
const some = (v: unknown): boolean => (v !== null && typeof v === 'object' ? Object.keys(v).length > 0 : v !== null && v !== undefined)
export const linkMeta = (v: unknown): LinkRecord => {
  const meta = typeof v === 'string' ? (JSON.parse(v) as unknown) : v
  return meta !== null && typeof meta === 'object' ? (meta as LinkRecord) : {}
}
export function linkRow(l: LinkRecord): LinkRecord {
  const meta = linkMeta(l.meta), id = (v: unknown) => (v === null ? null : Number(v))
  return {
    id: Number(l.id), reference: l.reference, customer: { id: Number(l.customer_id), name: l.customer_name ?? '—' },
    invoice: l.invoice_number === undefined || l.customer_invoice_id === null ? null : { id: id(l.customer_invoice_id), number: l.invoice_number },
    description: l.description, amount: Number(l.amount), currency: l.currency, status: l.status, is_live: Boolean(l.is_live), url: ['pending', 'paid'].includes(l.status) ? l.short_url : null,
    created_at: minute(l.created_at), expires_at: minute(l.expires_at), paid_at: minute(l.paid_at), payment: l.customer_payment_id === null ? null : { id: id(l.customer_payment_id), number: l.payment_number },
    error: l.status === 'paid' ? null : l.error,
    // دفعةٌ ثانيةٌ على الرابط، أو استرجاعٌ أبلغت به Paymob ‏(‎PaymobRefunds::flagged‎)، أو زيادةٌ على باقي الفاتورة
    review: some(meta.extra_transactions) || String(meta.provider_refund ?? '').trim() !== '' || some(meta.provider_refunds) || Number(meta.excess ?? 0) > 0.0005,
  }
}
