// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { SupplierBillNature } from './SupplierBillNature.js'
import { SupplierBillMode } from './SupplierBillMode.js'
import { SupplierInvoices } from './SupplierInvoices.js'
import { SupplierInvoice } from './SupplierInvoice.js'
import { SupplierBillView } from './SupplierBillView.js'
import { R, F } from '../../render/runtime.js'

export class SupplierBillRows {
  static fqcn = 'App\\Support\\SupplierBillRows'
  static get UNCLASSIFIED(): any {
    return R.once(this, 'UNCLASSIFIED', () => 'unclassified')
  }
  static get PROFIT_NATURES(): any {
    return R.once(this, 'PROFIT_NATURES', () =>
      R.l(SupplierBillNature.OPERATING, SupplierBillNature.DIRECT_NONSTOCK)
    )
  }

  static async active($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return (await SupplierBillMode.chosen($businessId)) != null
  }

  static async exportRows($businessId: any, $period: any): Promise<any> {
    let $invoices: any, $view: any
    $businessId = R.int($businessId)
    $invoices = R.call(
      await R.call(
        R.call(
          R.call(
            R.call(
              R.call($period, 'bound', [
                R.call(
                  R.call(SupplierInvoice.query().where('business_id', $businessId), 'whereIn', [
                    'approval_status',
                    R.l(SupplierInvoices.APPROVED, SupplierInvoices.CANCELLED),
                  ]),
                  'whereNotNull',
                  ['approved_at']
                ),
                'issued_at',
                true,
              ]),
              'with',
              [R.l('supplier:id,name')]
            ),
            'orderByDesc',
            ['issued_at']
          ),
          'orderByDesc',
          ['id']
        ),
        'get',
        []
      ),
      'keyBy',
      ['id']
    )
    $view = await SupplierBillView.rows($businessId, $invoices)
    return R.call(
      await R.call($invoices, 'map', [
        async ($i: any) =>
          R.m(
            ['reference', R.s(R.prop($i, 'supplier_ref'))],
            ['issued_at', R.call(R.prop($i, 'issued_at'), 'format', ['Y-m-d'], true)],
            ['due_at', R.call(R.prop($i, 'due_at'), 'format', ['Y-m-d'], true)],
            ['supplier', R.prop(await R.prop($i, 'supplier'), 'name')],
            ['total', R.num(R.prop($i, 'total'))],
            ['nature', SupplierBillRows.natureLabel(R.prop($i, 'purchase_nature'))],
            ['state', R.at(R.at($view, R.prop($i, 'id')), 'state') ?? null],
            ['branch', R.at(R.at($view, R.prop($i, 'id')), 'branch') ?? null],
            ['account', R.at(R.at($view, R.prop($i, 'id')), 'account') ?? null],
            ['paid', R.num(R.prop($i, 'paid'))],
            ['remaining', R.num(R.at(R.at($view, R.prop($i, 'id')), 'remaining') ?? 0)]
          ),
      ]),
      'values',
      []
    )
  }

  static natureLabel($nature: any): any {
    let _t1: any
    if ($nature != null) $nature = R.s($nature)
    return (
      (_t1 = $nature),
      R.same(_t1, SupplierBillNature.STOCK)
        ? F.__('مشتريات مخزونية')
        : R.same(_t1, SupplierBillNature.OPERATING)
          ? F.__('مصروفات تشغيلية')
          : R.same(_t1, SupplierBillNature.DIRECT_NONSTOCK)
            ? F.__('مشتريات مباشرة غير مخزونية')
            : F.__('غير مصنَّف (مخزون)')
    )
  }

  static async totals($businessId: any, $period: any): Promise<any> {
    let $groups: any,
      $zero: any,
      $byNature: any,
      $g: any,
      $key: any,
      _t1: any,
      $sum: any,
      $profit: any,
      $stock: any
    $businessId = R.int($businessId)
    $groups = await R.call(
      R.call(
        R.call(
          R.call($period, 'bound', [
            R.call(
              R.call(SupplierInvoice.query().where('business_id', $businessId), 'where', [
                'approval_status',
                SupplierInvoices.APPROVED,
              ]),
              'whereNotNull',
              ['approved_at']
            ),
            'issued_at',
            true,
          ]),
          'selectRaw',
          [
            'purchase_nature as n, COUNT(*) as c, COALESCE(SUM(total), 0) as t, COALESCE(SUM(paid), 0) as p, ' +
              'COALESCE(SUM(CASE WHEN total > paid THEN total - paid ELSE 0 END), 0) as o',
          ]
        ),
        'groupBy',
        ['purchase_nature']
      ),
      'get',
      []
    )
    $zero = (): any => R.m(['count', 0], ['total', 0], ['paid', 0], ['outstanding', 0])
    $byNature = R.l()
    L1: for (const [, v1] of R.each($groups)) {
      $g = v1
      $key = F.in_array(R.prop($g, 'n'), SupplierBillNature.SUPPORTED, true)
        ? R.prop($g, 'n')
        : SupplierBillRows.UNCLASSIFIED
      R.at($byNature, $key) ?? ((_t1 = $zero()), ($byNature = R.put($byNature, [$key], _t1)), _t1)
      $byNature = R.put(
        $byNature,
        [$key, 'count'],
        R.add(R.at(R.at($byNature, $key), 'count'), R.int(R.prop($g, 'c')))
      )
      $byNature = R.put(
        $byNature,
        [$key, 'total'],
        R.cp(F.round(R.add(R.at(R.at($byNature, $key), 'total'), R.num(R.prop($g, 't'))), 3))
      )
      $byNature = R.put(
        $byNature,
        [$key, 'paid'],
        R.cp(F.round(R.add(R.at(R.at($byNature, $key), 'paid'), R.num(R.prop($g, 'p'))), 3))
      )
      $byNature = R.put(
        $byNature,
        [$key, 'outstanding'],
        R.cp(F.round(R.add(R.at(R.at($byNature, $key), 'outstanding'), R.num(R.prop($g, 'o'))), 3))
      )
    }
    $sum = (
      ($byNature: any): any =>
      ($keys: any): any => {
        let $out: any, $k: any, $field: any, $v: any
        $out = R.cp($zero())
        L2: for (const [, v2] of R.each($keys)) {
          $k = v2
          L3: for (const [k3, v3] of R.each(R.at($byNature, $k) ?? $zero())) {
            $field = k3
            $v = v3
            $out = R.put(
              $out,
              [$field],
              R.cp(
                $field === 'count'
                  ? R.add(R.at($out, $field), $v)
                  : F.round(R.add(R.at($out, $field), $v), 3)
              )
            )
          }
        }
        return $out
      }
    )(R.cp($byNature))
    $profit = await $sum(SupplierBillRows.PROFIT_NATURES)
    $stock = await $sum(R.l(SupplierBillNature.STOCK, SupplierBillRows.UNCLASSIFIED))
    return R.m(
      ['count', R.add(R.at($profit, 'count'), R.at($stock, 'count'))],
      ['total', F.round(R.add(R.at($profit, 'total'), R.at($stock, 'total')), 3)],
      ['paid', F.round(R.add(R.at($profit, 'paid'), R.at($stock, 'paid')), 3)],
      ['outstanding', F.round(R.add(R.at($profit, 'outstanding'), R.at($stock, 'outstanding')), 3)],
      ['profit', $profit],
      ['stock', $stock],
      ['by_nature', R.cp($byNature)]
    )
  }
}
R.register(SupplierBillRows)
