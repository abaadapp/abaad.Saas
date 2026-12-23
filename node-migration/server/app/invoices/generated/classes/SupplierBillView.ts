// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Settlements } from './Settlements.js'
import { JournalEntry } from './JournalEntry.js'
import { SupplierPayments } from './SupplierPayments.js'
import { BankAccount } from './BankAccount.js'
import { SupplierInvoices } from './SupplierInvoices.js'
import { SupplierBillState } from './SupplierBillState.js'
import { R, F, EloquentCollection } from '../../render/runtime.js'

export class SupplierBillView {
  static fqcn = 'App\\Support\\SupplierBillView'

  static async payments($businessId: any, $ids: any): Promise<any> {
    $businessId = R.int($businessId)
    if (R.same($ids, R.l())) {
      return F.collect()
    }
    return R.call(
      await R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  await R.call(
                    R.call(JournalEntry.query().where('business_id', $businessId), 'where', [
                      'sourceable_type',
                      'App\\Models\\SupplierInvoice',
                    ]),
                    'whereIn',
                    ['sourceable_id', $ids]
                  ),
                  'where',
                  ['source', Settlements.SUPPLIER_SOURCE]
                ),
                'whereNull',
                ['reverses_id']
              ),
              'with',
              ['lines.account']
            ),
            'orderBy',
            ['entry_date']
          ),
          'orderBy',
          ['id']
        ),
        'get',
        []
      ),
      'groupBy',
      ['sourceable_id']
    )
  }

  static async rows($businessId: any, $invoices: any): Promise<any> {
    let $payments: any, $banks: any, $bankNames: any
    $businessId = R.int($businessId)
    await R.call(new EloquentCollection(R.call($invoices, 'all', [])), 'load', [
      R.l('branch', 'settlement'),
    ])
    $payments = await SupplierBillView.payments(
      $businessId,
      R.call(await R.call($invoices, 'pluck', ['id']), 'all', [])
    )
    $banks = await SupplierPayments.banksByLeaf($businessId)
    $bankNames = await R.call(
      await R.call(BankAccount.query().where('business_id', $businessId), 'get', []),
      'mapWithKeys',
      [async ($b: any) => R.m([R.prop($b, 'id'), await R.call($b, 'displayName', [])])]
    )
    return R.call(
      await R.call($invoices, 'mapWithKeys', [
        async ($i: any) => {
          let $live: any, $labels: any, $s: any, $owed: any
          $live = R.call(R.at($payments, R.prop($i, 'id')) ?? F.collect(), 'filter', [
            ($e: any): any => R.prop($e, 'reversed_at') == null,
          ])
          $labels = R.call(
            R.call(
              R.call(
                R.call(
                  await R.call($live, 'map', [
                    async ($e: any) => await SupplierPayments.fromLabel($e, $banks),
                  ]),
                  'filter',
                  []
                ),
                'unique',
                []
              ),
              'values',
              []
            ),
            'all',
            []
          )
          if (R.same($labels, R.l())) {
            if (
              R.t(R.prop($i, 'bank_account_id')) &&
              R.at($bankNames, R.prop($i, 'bank_account_id')) != null
            ) {
              $labels = R.l(R.at($bankNames, R.prop($i, 'bank_account_id')))
            } else if (R.prop($i, 'paid_from') === 'cash') {
              $labels = R.l(F.__('الصندوق'))
            }
          }
          $s = await R.prop($i, 'settlement')
          $owed = R.same(R.prop($i, 'approval_status'), SupplierInvoices.APPROVED)
          return R.m([
            R.prop($i, 'id'),
            R.m(
              ['state', await SupplierBillState.of($i)],
              ['nature', R.prop($i, 'purchase_nature')],
              ['branch', R.prop(await R.prop($i, 'branch'), 'name')],
              ['branch_id', R.t(R.prop($i, 'branch_id')) ? R.int(R.prop($i, 'branch_id')) : null],
              ['account', R.same($labels, R.l()) ? null : F.implode(' + ', $labels)],
              ['paid', R.num(R.prop($i, 'paid'))],
              ['remaining', R.t($owed) ? await R.call($i, 'outstanding', []) : 0],
              ['approved_at', R.call(R.prop($i, 'approved_at'), 'format', ['Y-m-d'], true)],
              [
                'last_paid_at',
                await R.call($live, 'max', [
                  ($e: any): any => R.call(R.prop($e, 'entry_date'), 'format', ['Y-m-d'], true),
                ]),
              ],
              [
                'settlement',
                R.t($s)
                  ? R.m(
                      ['id', R.int(R.prop($s, 'id'))],
                      ['month', R.s(R.prop($s, 'month'))],
                      ['sequence', R.int(R.prop($s, 'sequence'))],
                      ['supplementary', R.int(R.prop($s, 'sequence')) > 1]
                    )
                  : null,
              ]
            ),
          ])
        },
      ]),
      'all',
      []
    )
  }
}
R.register(SupplierBillView)
