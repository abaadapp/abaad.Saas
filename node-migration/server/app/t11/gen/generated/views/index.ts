// مولَّد — لا يُحرَّر بيد.
import instagram__deletion from './instagram__deletion.js'
import documents__v1__customer_invoice from './documents__v1__customer-invoice.js'
import pdf__platform_agreement from './pdf__platform-agreement.js'
import pdf__platform_document from './pdf__platform-document.js'
import documents__archive__readme from './documents__archive__readme.js'
import emails__new_order from './emails__new-order.js'
import emails__website_lead from './emails__website-lead.js'
import documents__v1__partials__parties from './documents__v1__partials__parties.js'
import documents__v1__partials__figure from './documents__v1__partials__figure.js'
import documents__v1__partials__after_documents from './documents__v1__partials__after-documents.js'
import documents__v1__partials__totals from './documents__v1__partials__totals.js'
import documents__v1__partials__close from './documents__v1__partials__close.js'
import documents__v1__layout from './documents__v1__layout.js'
import pdf__layout from './pdf__layout.js'
import pdf__partials__document_form from './pdf__partials__document-form.js'
import pdf__platform_invoice from './pdf__platform-invoice.js'
import agreements__sections from './agreements__sections.js'
import documents__v1__partials__qr from './documents__v1__partials__qr.js'
import documents__v1__partials__tokens from './documents__v1__partials__tokens.js'
import documents__v1__partials__cover from './documents__v1__partials__cover.js'
import documents__v1__partials__meta from './documents__v1__partials__meta.js'
import documents__v1__partials__identity from './documents__v1__partials__identity.js'
import documents__v1__partials__docfoot from './documents__v1__partials__docfoot.js'
import pdf__partials__style from './pdf__partials__style.js'
import documents__v1__partials__webfont from './documents__v1__partials__webfont.js'
import documents__v1__partials__fields from './documents__v1__partials__fields.js'
import documents__v1__platform_invoice from './documents__v1__platform-invoice.js'
import pdf__signup_quote from './pdf__signup-quote.js'

export const views: Record<string, (env: any, v: any) => Promise<void>> = {
  "instagram.deletion": instagram__deletion,
  "documents.v1.customer-invoice": documents__v1__customer_invoice,
  "pdf.platform-agreement": pdf__platform_agreement,
  "pdf.platform-document": pdf__platform_document,
  "documents.archive.readme": documents__archive__readme,
  "emails.new-order": emails__new_order,
  "emails.website-lead": emails__website_lead,
  "documents.v1.partials.parties": documents__v1__partials__parties,
  "documents.v1.partials.figure": documents__v1__partials__figure,
  "documents.v1.partials.after-documents": documents__v1__partials__after_documents,
  "documents.v1.partials.totals": documents__v1__partials__totals,
  "documents.v1.partials.close": documents__v1__partials__close,
  "documents.v1.layout": documents__v1__layout,
  "pdf.layout": pdf__layout,
  "pdf.partials.document-form": pdf__partials__document_form,
  "pdf.platform-invoice": pdf__platform_invoice,
  "agreements.sections": agreements__sections,
  "documents.v1.partials.qr": documents__v1__partials__qr,
  "documents.v1.partials.tokens": documents__v1__partials__tokens,
  "documents.v1.partials.cover": documents__v1__partials__cover,
  "documents.v1.partials.meta": documents__v1__partials__meta,
  "documents.v1.partials.identity": documents__v1__partials__identity,
  "documents.v1.partials.docfoot": documents__v1__partials__docfoot,
  "pdf.partials.style": pdf__partials__style,
  "documents.v1.partials.webfont": documents__v1__partials__webfont,
  "documents.v1.partials.fields": documents__v1__partials__fields,
  "documents.v1.platform-invoice": documents__v1__platform_invoice,
  "pdf.signup-quote": pdf__signup_quote,
}
