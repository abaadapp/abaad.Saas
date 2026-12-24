// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { CustomerInvoiceAttachment } from './CustomerInvoiceAttachment.js'
import { R, F, Storage } from '../../render/runtime.js'
import { RealAttachment } from '../../render/attachment.js'

export class InvoiceAttachments {
  static fqcn = 'App\\Support\\InvoiceAttachments'
  static get MAX_FILES(): any {
    return R.once(this, 'MAX_FILES', () => 6)
  }
  static get MAX_KB(): any {
    return R.once(this, 'MAX_KB', () => 10240)
  }
  static get EXTENSIONS(): any {
    return R.once(this, 'EXTENSIONS', () => R.l('jpg', 'jpeg', 'png', 'pdf', 'webp', 'heic'))
  }

  static async discard($paths: any): Promise<any> {
    let $path: any
    L1: for (const [, v1] of R.each($paths)) {
      $path = v1
      await R.call(Storage.disk('local'), 'delete', [$path])
    }
  }

  static async remove($attachment: any): Promise<any> {
    let $path: any
    $path = R.prop($attachment, 'path')
    await R.call($attachment, 'delete', [])
    if (R.t($path)) {
      await R.call(Storage.disk('local'), 'delete', [$path])
    }
  }

  static rules($field: any): any {
    $field = R.s($field)
    return R.m(
      [$field, R.l('nullable', 'array', 'max:' + R.s(InvoiceAttachments.MAX_FILES))],
      [
        R.s($field) + '.*',
        R.l(
          'file',
          'max:' + R.s(InvoiceAttachments.MAX_KB),
          'extensions:' + F.implode(',', InvoiceAttachments.EXTENSIONS),
          new RealAttachment()
        ),
      ]
    )
  }

  static async store($invoice: any, $file: any, $userId: any = null): Promise<any> {
    let $path: any
    if ($userId != null) $userId = R.int($userId)
    $path = await R.call($file, 'store', [
      'customer-invoices/' + R.s(R.prop($invoice, 'business_id')),
      'local',
    ])
    return await CustomerInvoiceAttachment.query().create(
      R.m(
        ['business_id', R.prop($invoice, 'business_id')],
        ['customer_invoice_id', R.prop($invoice, 'id')],
        ['path', $path],
        ['name', R.call($file, 'getClientOriginalName', [])],
        ['mime', R.call($file, 'getClientMimeType', [])],
        ['size', R.call($file, 'getSize', [])],
        ['uploaded_by', $userId]
      )
    )
  }
}
R.register(InvoiceAttachments)
