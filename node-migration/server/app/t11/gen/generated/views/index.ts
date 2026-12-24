// مولَّد — لا يُحرَّر بيد.
import instagram__deletion from './instagram__deletion.js'
import documents__v1__customer_invoice from './documents__v1__customer-invoice.js'
import documents__v1__partials__parties from './documents__v1__partials__parties.js'
import documents__v1__partials__figure from './documents__v1__partials__figure.js'
import documents__v1__partials__after_documents from './documents__v1__partials__after-documents.js'
import documents__v1__partials__totals from './documents__v1__partials__totals.js'
import documents__v1__partials__close from './documents__v1__partials__close.js'
import documents__v1__layout from './documents__v1__layout.js'
import documents__v1__partials__qr from './documents__v1__partials__qr.js'
import documents__v1__partials__tokens from './documents__v1__partials__tokens.js'
import documents__v1__partials__cover from './documents__v1__partials__cover.js'
import documents__v1__partials__meta from './documents__v1__partials__meta.js'
import documents__v1__partials__identity from './documents__v1__partials__identity.js'
import documents__v1__partials__docfoot from './documents__v1__partials__docfoot.js'
import documents__v1__partials__webfont from './documents__v1__partials__webfont.js'
import documents__v1__partials__fields from './documents__v1__partials__fields.js'

export const views: Record<string, (env: any, v: any) => Promise<void>> = {
  "instagram.deletion": instagram__deletion,
  "documents.v1.customer-invoice": documents__v1__customer_invoice,
  "documents.v1.partials.parties": documents__v1__partials__parties,
  "documents.v1.partials.figure": documents__v1__partials__figure,
  "documents.v1.partials.after-documents": documents__v1__partials__after_documents,
  "documents.v1.partials.totals": documents__v1__partials__totals,
  "documents.v1.partials.close": documents__v1__partials__close,
  "documents.v1.layout": documents__v1__layout,
  "documents.v1.partials.qr": documents__v1__partials__qr,
  "documents.v1.partials.tokens": documents__v1__partials__tokens,
  "documents.v1.partials.cover": documents__v1__partials__cover,
  "documents.v1.partials.meta": documents__v1__partials__meta,
  "documents.v1.partials.identity": documents__v1__partials__identity,
  "documents.v1.partials.docfoot": documents__v1__partials__docfoot,
  "documents.v1.partials.webfont": documents__v1__partials__webfont,
  "documents.v1.partials.fields": documents__v1__partials__fields,
}
