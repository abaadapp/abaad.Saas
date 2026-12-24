// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Permissions } from './Permissions.js'
import { FinancialCorrections } from './FinancialCorrections.js'
import { Demo } from './Demo.js'
import { Refusal } from './Refusal.js'
import { FinancialCorrection } from './FinancialCorrection.js'
import { R, F } from '../../render/runtime.js'

export class FinancialCorrectionController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\FinancialCorrectionController'

  async approve($request: any, $correction: any): Promise<any> {
    let $row: any, $data: any
    F.abort_unless(
      await R.call(R.call($request, 'user', []), 'may', [Permissions.FINANCIAL_CORRECTION_APPROVE]),
      403
    )
    $row = await this.find($correction)
    $data = await R.call($request, 'validate', [
      R.m(['note', R.l('nullable', 'string', 'max:255')]),
      R.l(),
      R.m(['note', F.__('ملاحظة الاعتماد')]),
    ])
    return await this.decide(
      async () =>
        await FinancialCorrections.approve(
          $row,
          R.call($request, 'user', []),
          R.at($data, 'note') ?? null
        ),
      F.__('اعتُمد التصحيح ونُفّذ على الفاتورة.'),
      $row
    )
  }

  async bid(): Promise<any> {
    return R.int(R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid()))
  }

  async decide($act: any, $done: any, $row: any): Promise<any> {
    let $e: any, $why: any
    $done = R.s($done)
    try {
      await R.fn($act)()
    } catch (err: any) {
      if (R.isA(err, 'Illuminate\\Auth\\Access\\AuthorizationException')) {
        $e = err
        F.abort(403, R.call($e, 'getMessage', []))
      } else if (R.isA(err, 'Illuminate\\Validation\\ValidationException')) {
        $e = err
        $why = await R.call(R.call(F.collect(R.call($e, 'errors', [])), 'flatten', []), 'first', [])
        return R.call(R.call(F.back(), 'withErrors', [R.m(['correction', $why])]), 'with', [
          'toast',
          R.m(['msg', $why], ['type', 'danger']),
        ])
      } else if (R.isA(err, 'RuntimeException')) {
        $e = err
        return R.call(
          R.call(F.back(), 'withErrors', [R.m(['correction', Refusal.message($e)])]),
          'with',
          ['toast', R.m(['msg', Refusal.message($e)], ['type', 'danger'])]
        )
      } else throw err
    }
    return R.call(
      R.call(F.redirect(), 'route', [
        'admin.customerInvoices.show',
        R.prop($row, 'customer_invoice_id'),
      ]),
      'with',
      ['toast', R.m(['msg', $done], ['type', 'success'])]
    )
  }

  async find($id: any): Promise<any> {
    return await R.call(
      R.call(FinancialCorrection.query().where('business_id', await this.bid()), 'whereKey', [$id]),
      'firstOrFail',
      []
    )
  }

  async reject($request: any, $correction: any): Promise<any> {
    let $row: any, $data: any
    F.abort_unless(
      await R.call(R.call($request, 'user', []), 'may', [Permissions.FINANCIAL_CORRECTION_APPROVE]),
      403
    )
    $row = await this.find($correction)
    $data = await R.call($request, 'validate', [
      R.m(['reason', R.l('required', 'string', 'min:3', 'max:255')]),
      R.m(['reason.required', F.__('اكتب سبب رفض التصحيح — يراه مقدّم الطلب.')]),
      R.m(['reason', F.__('سبب الرفض')]),
    ])
    return await this.decide(
      async () =>
        await FinancialCorrections.reject(
          $row,
          R.call($request, 'user', []),
          R.at($data, 'reason')
        ),
      F.__('رُفض طلب التصحيح، ولم تتغيّر الفاتورة.'),
      $row
    )
  }

  async withdraw($request: any, $correction: any): Promise<any> {
    let $row: any
    F.abort_unless(
      R.t(
        await R.call(R.call($request, 'user', []), 'may', [
          Permissions.CUSTOMER_INVOICE_EDIT_ISSUED,
        ])
      ) ||
        R.t(
          await R.call(R.call($request, 'user', []), 'may', [
            Permissions.CUSTOMER_INVOICE_EDIT_PAID,
          ])
        ),
      403
    )
    $row = await this.find($correction)
    return await this.decide(
      async () => await FinancialCorrections.withdraw($row, R.call($request, 'user', [])),
      F.__('سُحب طلب التصحيح، ولم تتغيّر الفاتورة.'),
      $row
    )
  }
}
R.register(FinancialCorrectionController)
