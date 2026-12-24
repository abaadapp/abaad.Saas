// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { CustomerInvoiceRevision } from './CustomerInvoiceRevision.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { R } from '../../runtime/index.js'

export class CustomerInvoiceEdits {
  static fqcn = 'App\\Support\\CustomerInvoiceEdits'
  static get POLICY(): any {
    return R.once(this, 'POLICY', () => 'invoice_corrections')
  }
  static get BASIS_LABELS(): any {
    return R.once(this, 'BASIS_LABELS', () =>
      R.m(
        [CustomerInvoiceRevision.ERROR, 'تصحيح خطأ في الفاتورة'],
        [CustomerInvoiceRevision.RETURN, 'إرجاع أو إلغاء جزئي']
      )
    )
  }

  static async correctionsShown($invoice: any): Promise<any> {
    return (
      R.t(await CustomerInvoiceEdits.on(R.int(R.prop($invoice, 'business_id')))) ||
      R.int(await R.prop($invoice, 'revision')) > 0 ||
      R.prop($invoice, 'replaces_invoice_id') != null ||
      R.t(
        await R.call(
          R.call(
            CustomerInvoice.query().where('business_id', R.prop($invoice, 'business_id')),
            'where',
            ['replaces_invoice_id', R.prop($invoice, 'id')]
          ),
          'exists',
          []
        )
      ) ||
      R.t(await R.call(R.call($invoice, 'debitNotes', []), 'exists', [])) ||
      R.t(
        await R.call(
          R.call(R.call($invoice, 'creditNotes', []), 'whereNotNull', ['revision_id']),
          'exists',
          []
        )
      )
    )
  }

  static async on($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await AccountingPolicies.on($businessId, CustomerInvoiceEdits.POLICY)
  }
}
R.register(CustomerInvoiceEdits)
