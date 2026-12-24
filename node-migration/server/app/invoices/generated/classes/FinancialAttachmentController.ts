// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { CustomerInvoiceAttachment } from './CustomerInvoiceAttachment.js'
import { Permissions } from './Permissions.js'
import { R, F, Storage } from '../../render/runtime.js'
import { SafeAttachment } from '../../render/attachment.js'

export class FinancialAttachmentController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\FinancialAttachmentController'

  async bid(): Promise<any> {
    return R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid())
  }

  async customerInvoice($id: any, $attachment: any): Promise<any> {
    let $row: any
    await this.mustBeAllowed()
    $row = await R.call(
      R.call(CustomerInvoiceAttachment.query().where('business_id', await this.bid()), 'where', [
        'customer_invoice_id',
        $id,
      ]),
      'findOrFail',
      [$attachment]
    )
    return await this.stream(
      R.prop($row, 'path'),
      R.prop($row, 'name'),
      'attachment-' + R.s(R.prop($row, 'id'))
    )
  }

  async mustBeAllowed(): Promise<any> {
    F.abort_if(
      !R.t(await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.ATTACHMENT_VIEW], true)),
      403
    )
  }

  async stream($path: any, $name: any, $fallback: any): Promise<any> {
    let _t1: any
    if ($path != null) $path = R.s($path)
    if ($name != null) $name = R.s($name)
    $fallback = R.s($fallback)
    F.abort_if($path == null || !R.t(await R.call(Storage.disk('local'), 'exists', [$path])), 404)
    return SafeAttachment.respond(
      'local',
      $path,
      R.t((_t1 = $name)) ? _t1 : R.s($fallback) + '.' + R.s(F.pathinfo($path, 4))
    )
  }
}
R.register(FinancialAttachmentController)
