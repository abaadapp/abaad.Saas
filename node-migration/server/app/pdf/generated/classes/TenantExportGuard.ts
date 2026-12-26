// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { R, F } from '../../runtime/index.js'

export class TenantExportGuard {
  static fqcn = 'App\\Support\\TenantExportGuard'
  static get VERIFIED(): any {
    return R.once(this, 'VERIFIED', () => 'tenant_export.business_id')
  }
  static get REQUIRED(): any {
    return R.once(this, 'REQUIRED', () =>
      R.l(
        'admin.reports.pdf',
        'admin.reports.xlsx',
        'admin.reports.export.pdf',
        'admin.reports.export.xlsx',
        'admin.reports.export.csv',
        'admin.export.reports',
        'admin.export.products',
        'admin.export.orders',
        'admin.export.customers',
        'admin.export.suppliers',
        'admin.export.transactions',
        'admin.export.inventory',
        'admin.export.expenses',
        'admin.products.xlsx',
        'admin.products.exportPdf',
        'admin.products.export.xlsx',
        'admin.products.export.pdf',
        'admin.customers.xlsx',
        'admin.customers.export.xlsx',
        'admin.customers.export.pdf',
        'admin.suppliers.xlsx',
        'admin.suppliers.export.xlsx',
        'admin.suppliers.export.pdf',
        'admin.orders.xlsx',
        'admin.orders.exportPdf',
        'admin.customerInvoices.sales.xlsx',
        'admin.customerInvoices.sales.csv',
        'admin.customerInvoices.sales.pdf',
        'admin.inventory.xlsx',
        'admin.inventory.exportPdf',
        'admin.expenses.xlsx',
        'admin.expenses.exportPdf',
        'admin.finance.xlsx',
        'admin.finance.pdf',
        'admin.backup.download',
        'admin.backup.latest.download'
      )
    )
  }
  static get DOCUMENTS(): any {
    return R.once(this, 'DOCUMENTS', () =>
      R.l(
        'admin.orders.pdf',
        'admin.orders.receipt',
        'admin.orders.deliveryNote',
        'admin.orders.deliveryNoteThermal',
        'admin.orders.taxInvoice',
        'admin.preparation.receipt',
        'admin.preparation.deliveryNote',
        'admin.preparation.deliveryNoteThermal',
        'admin.preparation.invoiceDeliveryNote',
        'admin.preparation.invoiceInternalPdf',
        'admin.customerInvoices.pdf',
        'admin.customerInvoices.creditNotes.pdf',
        'admin.customerInvoices.debitNotes.pdf',
        'admin.customerInvoices.attachment',
        'admin.quotations.pdf',
        'admin.deliveryNotes.pdf',
        'admin.customerPayments.pdf',
        'admin.customers.statement',
        'admin.finance.customerStatement.pdf',
        'admin.purchases.pdf',
        'admin.purchases.attachment',
        'admin.purchases.receiptFile',
        'admin.purchases.invoices.pdf',
        'admin.purchases.invoices.attachment',
        'admin.inventory.receipts.pdf',
        'admin.inventory.receipts.attachment',
        'admin.expenses.attachment',
        'admin.archives.download',
        'pos.receipt.pdf',
        'pos.printJobs.pdf',
        'pos.receipt.paper'
      )
    )
  }

  static async business(): Promise<any> {
    return await Demo.business(await TenantExportGuard.businessId())
  }

  static async businessId(): Promise<any> {
    let $verified: any
    $verified = await R.call(R.prop(F.request(), 'attributes'), 'get', [TenantExportGuard.VERIFIED])
    return R.t(F.is_int($verified)) ? $verified : await Demo.bid()
  }

  static policyFor($route: any): any {
    if ($route != null) $route = R.s($route)
    return $route == null
      ? null
      : F.in_array($route, TenantExportGuard.REQUIRED, true)
        ? 'required'
        : F.in_array($route, TenantExportGuard.DOCUMENTS, true)
          ? 'documents'
          : null
  }
}
R.register(TenantExportGuard)
