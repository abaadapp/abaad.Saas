// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
import documents__v1__credit_note from './documents__v1__credit-note.js'
import documents__v1__customer_invoice_thermal from './documents__v1__customer-invoice-thermal.js'
import documents__v1__customer_invoice from './documents__v1__customer-invoice.js'
import documents__v1__customer_receipt from './documents__v1__customer-receipt.js'
import documents__v1__delivery_thermal from './documents__v1__delivery-thermal.js'
import documents__v1__delivery from './documents__v1__delivery.js'
import documents__v1__grn from './documents__v1__grn.js'
import documents__v1__layout from './documents__v1__layout.js'
import documents__v1__platform_invoice from './documents__v1__platform-invoice.js'
import documents__v1__prep_sheet_thermal from './documents__v1__prep-sheet-thermal.js'
import documents__v1__purchase from './documents__v1__purchase.js'
import documents__v1__quotation from './documents__v1__quotation.js'
import documents__v1__sale from './documents__v1__sale.js'
import documents__v1__supplier_invoice from './documents__v1__supplier-invoice.js'
import documents__v1__thermal from './documents__v1__thermal.js'
import pdf__businesses_report from './pdf__businesses-report.js'
import pdf__customer_account_statement from './pdf__customer-account-statement.js'
import pdf__customer_invoice from './pdf__customer-invoice.js'
import pdf__customer_statement from './pdf__customer-statement.js'
import pdf__customers_list from './pdf__customers-list.js'
import pdf__document from './pdf__document.js'
import pdf__expenses_report from './pdf__expenses-report.js'
import pdf__finance_report from './pdf__finance-report.js'
import pdf__inventory_report from './pdf__inventory-report.js'
import pdf__invoice from './pdf__invoice.js'
import pdf__invoices_report from './pdf__invoices-report.js'
import pdf__layout from './pdf__layout.js'
import pdf__orders_report from './pdf__orders-report.js'
import pdf__payment_link_collections from './pdf__payment-link-collections.js'
import pdf__platform_agreement from './pdf__platform-agreement.js'
import pdf__platform_document from './pdf__platform-document.js'
import pdf__platform_invoice from './pdf__platform-invoice.js'
import pdf__platform_report from './pdf__platform-report.js'
import pdf__products_list from './pdf__products-list.js'
import pdf__products_report from './pdf__products-report.js'
import pdf__receipt from './pdf__receipt.js'
import pdf__report from './pdf__report.js'
import pdf__sales_register from './pdf__sales-register.js'
import pdf__sales_report from './pdf__sales-report.js'
import pdf__signup_quote from './pdf__signup-quote.js'
import pdf__suppliers_list from './pdf__suppliers-list.js'
import pdf__tax_invoice from './pdf__tax-invoice.js'
import public__sign from './public__sign.js'
import public__sign_agreement from './public__sign-agreement.js'
import public__review from './public__review.js'
import documents__v1__partials__parties from './documents__v1__partials__parties.js'
import documents__v1__partials__figure from './documents__v1__partials__figure.js'
import documents__v1__partials__items from './documents__v1__partials__items.js'
import documents__v1__partials__totals from './documents__v1__partials__totals.js'
import documents__v1__partials__close from './documents__v1__partials__close.js'
import documents__v1__partials__thermal_tokens from './documents__v1__partials__thermal-tokens.js'
import documents__v1__partials__after_documents from './documents__v1__partials__after-documents.js'
import documents__v1__partials__tokens from './documents__v1__partials__tokens.js'
import documents__v1__partials__cover from './documents__v1__partials__cover.js'
import documents__v1__partials__meta from './documents__v1__partials__meta.js'
import documents__v1__partials__identity from './documents__v1__partials__identity.js'
import documents__v1__partials__docfoot from './documents__v1__partials__docfoot.js'
import documents__v1__partials__qr from './documents__v1__partials__qr.js'
import pdf__partials__qr from './pdf__partials__qr.js'
import pdf__partials__style from './pdf__partials__style.js'
import pdf__partials__document_form from './pdf__partials__document-form.js'
import pdf__partials__strip_style from './pdf__partials__strip-style.js'
import public__partials__document_form from './public__partials__document-form.js'
import agreements__sections from './agreements__sections.js'
import agreements__terms_book from './agreements__terms-book.js'
import documents__v1__partials__webfont from './documents__v1__partials__webfont.js'
import documents__v1__partials__fields from './documents__v1__partials__fields.js'

export const views: Record<string, (env: any, v: any) => Promise<void>> = {
  'documents.v1.credit-note': documents__v1__credit_note,
  'documents.v1.customer-invoice-thermal': documents__v1__customer_invoice_thermal,
  'documents.v1.customer-invoice': documents__v1__customer_invoice,
  'documents.v1.customer-receipt': documents__v1__customer_receipt,
  'documents.v1.delivery-thermal': documents__v1__delivery_thermal,
  'documents.v1.delivery': documents__v1__delivery,
  'documents.v1.grn': documents__v1__grn,
  'documents.v1.layout': documents__v1__layout,
  'documents.v1.platform-invoice': documents__v1__platform_invoice,
  'documents.v1.prep-sheet-thermal': documents__v1__prep_sheet_thermal,
  'documents.v1.purchase': documents__v1__purchase,
  'documents.v1.quotation': documents__v1__quotation,
  'documents.v1.sale': documents__v1__sale,
  'documents.v1.supplier-invoice': documents__v1__supplier_invoice,
  'documents.v1.thermal': documents__v1__thermal,
  'pdf.businesses-report': pdf__businesses_report,
  'pdf.customer-account-statement': pdf__customer_account_statement,
  'pdf.customer-invoice': pdf__customer_invoice,
  'pdf.customer-statement': pdf__customer_statement,
  'pdf.customers-list': pdf__customers_list,
  'pdf.document': pdf__document,
  'pdf.expenses-report': pdf__expenses_report,
  'pdf.finance-report': pdf__finance_report,
  'pdf.inventory-report': pdf__inventory_report,
  'pdf.invoice': pdf__invoice,
  'pdf.invoices-report': pdf__invoices_report,
  'pdf.layout': pdf__layout,
  'pdf.orders-report': pdf__orders_report,
  'pdf.payment-link-collections': pdf__payment_link_collections,
  'pdf.platform-agreement': pdf__platform_agreement,
  'pdf.platform-document': pdf__platform_document,
  'pdf.platform-invoice': pdf__platform_invoice,
  'pdf.platform-report': pdf__platform_report,
  'pdf.products-list': pdf__products_list,
  'pdf.products-report': pdf__products_report,
  'pdf.receipt': pdf__receipt,
  'pdf.report': pdf__report,
  'pdf.sales-register': pdf__sales_register,
  'pdf.sales-report': pdf__sales_report,
  'pdf.signup-quote': pdf__signup_quote,
  'pdf.suppliers-list': pdf__suppliers_list,
  'pdf.tax-invoice': pdf__tax_invoice,
  'public.sign': public__sign,
  'public.sign-agreement': public__sign_agreement,
  'public.review': public__review,
  'documents.v1.partials.parties': documents__v1__partials__parties,
  'documents.v1.partials.figure': documents__v1__partials__figure,
  'documents.v1.partials.items': documents__v1__partials__items,
  'documents.v1.partials.totals': documents__v1__partials__totals,
  'documents.v1.partials.close': documents__v1__partials__close,
  'documents.v1.partials.thermal-tokens': documents__v1__partials__thermal_tokens,
  'documents.v1.partials.after-documents': documents__v1__partials__after_documents,
  'documents.v1.partials.tokens': documents__v1__partials__tokens,
  'documents.v1.partials.cover': documents__v1__partials__cover,
  'documents.v1.partials.meta': documents__v1__partials__meta,
  'documents.v1.partials.identity': documents__v1__partials__identity,
  'documents.v1.partials.docfoot': documents__v1__partials__docfoot,
  'documents.v1.partials.qr': documents__v1__partials__qr,
  'pdf.partials.qr': pdf__partials__qr,
  'pdf.partials.style': pdf__partials__style,
  'pdf.partials.document-form': pdf__partials__document_form,
  'pdf.partials.strip-style': pdf__partials__strip_style,
  'public.partials.document-form': public__partials__document_form,
  'agreements.sections': agreements__sections,
  'agreements.terms-book': agreements__terms_book,
  'documents.v1.partials.webfont': documents__v1__partials__webfont,
  'documents.v1.partials.fields': documents__v1__partials__fields,
}
