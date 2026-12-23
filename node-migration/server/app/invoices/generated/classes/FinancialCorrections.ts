// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Permissions } from './Permissions.js'
import { Setting } from './Setting.js'
import { R, F } from '../../render/runtime.js'

export class FinancialCorrections {
  static fqcn = 'App\\Support\\FinancialCorrections'
  static get SETTING(): any {
    return R.once(this, 'SETTING', () => 'dual_approval_corrections')
  }

  static async mayDecide($user: any, $row: any): Promise<any> {
    return (
      $user != null &&
      R.t(R.call($row, 'isPending', [])) &&
      R.same(R.int(R.prop($user, 'business_id')), R.int(R.prop($row, 'business_id'))) &&
      !R.same(R.int(R.prop($user, 'id')), R.int(R.prop($row, 'requested_by'))) &&
      R.t(await R.call($user, 'may', [Permissions.FINANCIAL_CORRECTION_APPROVE]))
    )
  }

  static async present($row: any, $viewer: any): Promise<any> {
    return R.m(
      ['id', R.prop($row, 'id')],
      ['kind', R.prop($row, 'kind')],
      ['status', R.prop($row, 'status')],
      ['reason', R.prop($row, 'reason')],
      ['summary', R.prop($row, 'summary')],
      [
        'invoice',
        R.t(R.call($row, 'relationLoaded', ['invoice'])) && R.t(await R.prop($row, 'invoice'))
          ? R.m(
              ['id', R.prop(await R.prop($row, 'invoice'), 'id')],
              ['number', R.prop(await R.prop($row, 'invoice'), 'number')]
            )
          : R.m(
              ['id', R.prop($row, 'customer_invoice_id')],
              ['number', R.at(R.prop($row, 'summary'), 'number') ?? null]
            ),
      ],
      ['requested_by', R.prop(await R.prop($row, 'requester'), 'name')],
      ['requested_at', R.call(F.optional(R.prop($row, 'created_at')), 'format', ['Y-m-d H:i'])],
      ['decided_by', R.prop(await R.prop($row, 'decider'), 'name')],
      ['decided_at', R.call(F.optional(R.prop($row, 'decided_at')), 'format', ['Y-m-d H:i'])],
      ['decision_note', R.prop($row, 'decision_note')],
      ['revision', await R.prop(await R.prop($row, 'revision'), 'revision')],
      [
        'replacement',
        R.t(R.prop($row, 'replacement_invoice_id'))
          ? R.m(['id', R.int(R.prop($row, 'replacement_invoice_id'))])
          : null,
      ],
      [
        'credit_note',
        R.t(R.prop($row, 'customer_credit_note_id'))
          ? R.m(
              ['id', R.int(R.prop($row, 'customer_credit_note_id'))],
              ['number', R.prop(await R.prop($row, 'creditNote'), 'number')]
            )
          : null,
      ],
      ['may_decide', await FinancialCorrections.mayDecide($viewer, $row)],
      [
        'may_withdraw',
        $viewer != null &&
          R.t(R.call($row, 'isPending', [])) &&
          R.same(R.int(R.prop($viewer, 'id')), R.int(R.prop($row, 'requested_by'))),
      ]
    )
  }

  static async required($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return (
      (await R.call(
        R.call(Setting.query().where('business_id', $businessId), 'where', [
          'key',
          FinancialCorrections.SETTING,
        ]),
        'value',
        ['value']
      )) === '1'
    )
  }
}
R.register(FinancialCorrections)
