// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { SalesRegister } from './SalesRegister.js'
import { PdfRows } from './PdfRows.js'
import { TenantExportGuard } from './TenantExportGuard.js'
import { Demo } from './Demo.js'
import { Activity } from './Activity.js'
import { R, F } from '../../runtime/index.js'
import { Pdf } from '../../native/pdf.js'
import { registerTotals } from '../../native/sales_register.js'

export class SalesRegisterController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\SalesRegisterController'

  async pdf($request: any): Promise<any> {
    let $refused: any, $html: any
    if (
      R.t(
        ($refused = PdfRows.refuse(
          await R.call(await SalesRegister.filtered($request), 'count', [])
        ))
      )
    ) {
      return $refused
    }
    $html = await R.call(
      F.view(
        'pdf.sales-register',
        R.m(
          ['business', await TenantExportGuard.business()],
          ['branch', await Demo.scopeName(true)],
          ['rows', await SalesRegister.rows($request)],
          ['totals', await registerTotals(await Demo.bid(), await Demo.currentBranchId())],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر سجلّ عمليات البيع (PDF)')
    return await Pdf.a4($html, 'sales-register-' + R.s(R.call(F.now(), 'format', ['Y-m-d'])))
  }
}
R.register(SalesRegisterController)
