// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BoutiqueSettlement } from './BoutiqueSettlement.js'
import { JournalEntry } from './JournalEntry.js'
import { Boutique } from './Boutique.js'
import { BoutiqueMoney } from './BoutiqueMoney.js'
import { BoutiquePolicy } from './BoutiquePolicy.js'
import { Order } from './Order.js'
import { SalesChannel } from './SalesChannel.js'
import { OrderItem } from './OrderItem.js'
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { Baisa } from './Baisa.js'
import { BoutiqueInvoiceDues } from './BoutiqueInvoiceDues.js'
import { R, F } from '../../render/runtime.js'

export class Boutiques {
  static fqcn = 'App\\Support\\Boutiques'
  static get OWN(): any {
    return R.once(this, 'OWN', () => 'own')
  }
  static get CONSIGNED_COST(): any {
    return R.once(this, 'CONSIGNED_COST', () => 0)
  }
  static get EXPENSE_TYPE(): any {
    return R.once(this, 'EXPENSE_TYPE', () => 'تسوية بوتيكات')
  }
  static get ACCRUAL(): any {
    return R.once(this, 'ACCRUAL', () => 'استحقاق بوتيك')
  }

  static async accrual($expense: any): Promise<any> {
    let $settlement: any
    $settlement = await R.call(
      R.call(
        BoutiqueSettlement.query().where('business_id', R.prop($expense, 'business_id')),
        'where',
        ['expense_id', R.prop($expense, 'id')]
      ),
      'value',
      ['id']
    )
    if ($settlement == null) {
      return null
    }
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  JournalEntry.query().where('business_id', R.prop($expense, 'business_id')),
                  'where',
                  ['sourceable_type', 'App\\Models\\BoutiqueSettlement']
                ),
                'where',
                ['sourceable_id', $settlement]
              ),
              'where',
              ['source', Boutiques.ACCRUAL]
            ),
            'where',
            ['posted', true]
          ),
          'whereNull',
          ['reverses_id']
        ),
        'whereNull',
        ['reversed_at']
      ),
      'first',
      []
    )
  }

  static async accrued($expense: any): Promise<any> {
    return (
      (await Boutiques.accrual($expense)) != null ||
      R.t(
        await R.call(
          R.call(
            R.call(
              BoutiqueSettlement.query().where('business_id', R.prop($expense, 'business_id')),
              'where',
              ['expense_id', R.prop($expense, 'id')]
            ),
            'where',
            ['accrued_at_sale', '>', 0]
          ),
          'exists',
          []
        )
      )
    )
  }

  static async attribute($businessId: any, $lines: any): Promise<any> {
    let $ids: any,
      $boutiques: any,
      $rule: any,
      $policy: any,
      $out: any,
      $i: any,
      $l: any,
      $b: any,
      $variant: any,
      $agreement: any
    $businessId = R.int($businessId)
    $ids = R.call(
      R.call(
        R.call(
          R.call(F.collect($lines), 'map', [
            ($l: any): any => R.int(R.prop(R.at($l, 'product') ?? null, 'boutique_id') ?? 0),
          ]),
          'filter',
          [($id: any): any => R.cmp($id, 0) > 0]
        ),
        'unique',
        []
      ),
      'values',
      []
    )
    if (R.t(R.call($ids, 'isEmpty', []))) {
      return F.array_fill(0, F.count($lines), null)
    }
    $boutiques = R.call(
      await R.call(
        R.call(Boutique.query().where('business_id', $businessId), 'whereIn', [
          'id',
          R.call($ids, 'all', []),
        ]),
        'get',
        []
      ),
      'keyBy',
      ['id']
    )
    $rule = await BoutiqueMoney.rule($businessId)
    $policy = await BoutiquePolicy.on($businessId)
    $out = R.l()
    L1: for (const [k1, v1] of R.each(F.array_values($lines))) {
      $i = k1
      $l = v1
      $b = await R.call($boutiques, 'get', [
        R.int(R.prop(R.at($l, 'product') ?? null, 'boutique_id') ?? 0),
      ])
      $variant = R.at($l, 'variant') ?? null
      $agreement =
        R.t($policy) && $b != null
          ? await BoutiquePolicy.applying(
              $businessId,
              R.at($l, 'product') ?? null,
              R.t(F.is_object($variant))
                ? R.int(R.prop($variant, 'id'))
                : F.is_numeric($variant)
                  ? R.int($variant)
                  : null
            )
          : null
      $out = R.put(
        $out,
        [$i],
        R.cp(
          $b == null
            ? null
            : R.m(
                ['id', R.int(R.prop($b, 'id'))],
                ['name', R.s(R.prop($b, 'name'))],
                ['rate', F.round(R.num(R.prop($b, 'commission_rate')), 2)],
                [
                  'vat',
                  await BoutiqueMoney.vatInside($businessId, R.at($l, 'product') ?? null, $rule),
                ],
                [
                  'agreed',
                  $agreement == null ? null : F.round(R.num(R.prop($agreement, 'price')), 3),
                ],
                [
                  'agreement',
                  R.prop($agreement, 'id') == null ? null : R.int(R.prop($agreement, 'id')),
                ],
                ['policy', R.t($policy) ? BoutiquePolicy.COLLECTED : null]
              )
        )
      )
    }
    return $out
  }

  static async holds($business: any): Promise<any> {
    if ($business == null) {
      return false
    }
    return (
      R.t(Boutiques.hosts($business)) ||
      R.t(
        await R.call(Boutique.query().where('business_id', R.prop($business, 'id')), 'exists', [])
      )
    )
  }

  static hosts($business: any): any {
    return R.t(R.prop($business, 'boutiques_enabled') ?? false)
  }

  static async options($business: any): Promise<any> {
    if (!R.t(await Boutiques.holds($business))) {
      return R.l()
    }
    return R.call(
      R.call(
        R.call(
          await R.call(
            R.call(
              R.call(Boutique.query().where('business_id', R.prop($business, 'id')), 'orderBy', [
                'name',
              ]),
              'orderBy',
              ['id']
            ),
            'get',
            [R.l('id', 'name', 'name_en', 'active')]
          ),
          'map',
          [
            ($b: any): any =>
              R.m(
                ['value', R.int(R.prop($b, 'id'))],
                ['label', R.call($b, 'label', [])],
                ['active', R.t(R.prop($b, 'active'))]
              ),
          ]
        ),
        'values',
        []
      ),
      'all',
      []
    )
  }

  static async scope($business: any, $raw: any): Promise<any> {
    if (!F.is_string($raw) && !R.t(F.is_int($raw))) {
      return null
    }
    $raw = F.trim(R.s($raw))
    if ($raw === '' || !R.t(await Boutiques.holds($business))) {
      return null
    }
    if (R.same($raw, Boutiques.OWN)) {
      return Boutiques.OWN
    }
    if (!R.t(F.ctype_digit($raw))) {
      return null
    }
    return await R.call(Boutique.query().where('business_id', R.prop($business, 'id')), 'find', [
      R.int($raw),
    ])
  }

  static scopeLabel($scope: any): any {
    return $scope == null
      ? F.__('كل المبيعات')
      : R.same($scope, Boutiques.OWN)
        ? F.__('منتجات المتجر')
        : F.__('بوتيك: :name', R.m(['name', R.call($scope, 'label', [])]))
  }

  static soldLines(
    $businessId: any,
    $scope: any,
    $start: any = null,
    $end: any = null,
    $branchId: any = null,
    $channel: any = null
  ): any {
    let $orders: any
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    if ($channel != null) $channel = R.s($channel)
    $orders = R.call(
      SalesChannel.scope(
        R.call(
          R.call(
            R.call(R.call(Order.query().where('business_id', $businessId), 'sold', []), 'when', [
              $start,
              ($q: any): any => R.call($q, 'where', ['ordered_at', '>=', $start]),
            ]),
            'when',
            [$end, ($q: any): any => R.call($q, 'where', ['ordered_at', '<=', $end])]
          ),
          'when',
          [$branchId, ($q: any): any => R.call($q, 'where', ['branch_id', $branchId])]
        ),
        $channel
      ),
      'select',
      ['id']
    )
    return R.call(R.call(OrderItem.query(), 'whereIn', ['order_items.order_id', $orders]), 'when', [
      R.same($scope, Boutiques.OWN),
      ($q: any): any => R.call($q, 'whereNull', ['order_items.boutique_id']),
      ($q: any): any => R.call($q, 'where', ['order_items.boutique_id', R.prop($scope, 'id')]),
    ])
  }

  static async soldTotals(
    $businessId: any,
    $scope: any,
    $start: any = null,
    $branchId: any = null,
    $channel: any = null,
    $end: any = null
  ): Promise<any> {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    if ($channel != null) $channel = R.s($channel)
    return !R.same($scope, Boutiques.OWN) &&
      R.t(await BoutiqueSwitches.on($businessId, BoutiqueSwitches.LINE_ROUNDING))
      ? await Boutiques.soldTotalsByLine($businessId, $scope, $start, $branchId, $channel, $end)
      : await Boutiques.soldTotalsAsMain($businessId, $scope, $start, $branchId, $channel, $end)
  }

  static async soldTotalsAsMain(
    $businessId: any,
    $scope: any,
    $start: any = null,
    $branchId: any = null,
    $channel: any = null,
    $end: any = null
  ): Promise<any> {
    let $ruled: any,
      $sql: any,
      $n: any,
      $row: any,
      $gross: any,
      $commission: any,
      $ruledVat: any,
      $invoicesRead: any,
      $sold: any,
      $invoiced: any,
      $awaiting: any
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    if ($channel != null) $channel = R.s($channel)
    $ruled = BoutiqueMoney.carriesItsRuleSql()
    $sql = BoutiqueMoney.sql('order_items', true)
    $n = BoutiqueMoney.nettedAlias('order_items')
    $row = await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(
                      R.call(
                        R.call(
                          BoutiqueMoney.joinNetted(
                            Boutiques.soldLines(
                              $businessId,
                              $scope,
                              $start,
                              $end,
                              $branchId,
                              $channel
                            ),
                            $businessId
                          ),
                          'selectRaw',
                          ['COALESCE(SUM(order_items.total), 0) as gross']
                        ),
                        'selectRaw',
                        [
                          '' +
                            'COALESCE(SUM(COALESCE(' +
                            R.s($n) +
                            '.netted_gross_b, 0)), 0) as netted_gross_b',
                        ]
                      ),
                      'selectRaw',
                      [
                        '' +
                          'COALESCE(SUM(CASE WHEN ' +
                          R.s($ruled) +
                          ' THEN 0 ELSE (order_items.total - COALESCE(' +
                          R.s($n) +
                          '.netted_gross_b, 0) / 1000.0) * COALESCE(order_items.boutique_rate, 0) / 100.0 END), 0) as commission',
                      ]
                    ),
                    'selectRaw',
                    [
                      '' +
                        'COALESCE(SUM(CASE WHEN ' +
                        R.s($ruled) +
                        ' THEN ' +
                        R.s(R.at($sql, 'commission')) +
                        ' ELSE 0 END), 0) as ruled_commission_b',
                    ]
                  ),
                  'selectRaw',
                  [
                    '' +
                      'COALESCE(SUM(CASE WHEN ' +
                      R.s($ruled) +
                      ' THEN ' +
                      R.s(R.at($sql, 'vat')) +
                      ' ELSE 0 END), 0) as ruled_vat_b',
                  ]
                ),
                'selectRaw',
                [
                  '' +
                    'COALESCE(SUM(CASE WHEN ' +
                    R.s($ruled) +
                    ' THEN ' +
                    R.s(R.at($sql, 'gross')) +
                    ' - ' +
                    R.s(R.at($sql, 'agreed')) +
                    ' ELSE 0 END), 0) as ruled_adjustment_b',
                ]
              ),
              'selectRaw',
              ['COALESCE(SUM(' + R.s(R.at($sql, 'quantity')) + '), 0) as quantity']
            ),
            'selectRaw',
            ['COUNT(DISTINCT order_items.order_id) as order_count']
          ),
          'selectRaw',
          ['COUNT(*) as line_count']
        ),
        'toBase',
        []
      ),
      'first',
      []
    )
    $gross = F.round(
      R.num(R.prop($row, 'gross')) - R.num(Baisa.toMoney(R.int(R.prop($row, 'netted_gross_b')))),
      3
    )
    $commission = R.same($scope, Boutiques.OWN)
      ? 0
      : F.round(
          R.add(
            F.round(R.num(R.prop($row, 'commission')), 3),
            Baisa.toMoney(R.int(R.prop($row, 'ruled_commission_b')))
          ),
          3
        )
    $ruledVat = R.same($scope, Boutiques.OWN)
      ? 0
      : F.round(
          R.add(
            Baisa.toMoney(R.int(R.prop($row, 'ruled_vat_b'))),
            Baisa.toMoney(R.int(R.prop($row, 'ruled_adjustment_b')))
          ),
          3
        )
    $invoicesRead =
      !R.same($scope, Boutiques.OWN) && R.t(await BoutiqueInvoiceDues.used($businessId))
    $sold =
      !R.t($invoicesRead) || ($channel != null && $channel !== '')
        ? null
        : BoutiqueInvoiceDues.sold(
            $businessId,
            R.int(R.prop($scope, 'id')),
            $start,
            $end,
            $branchId
          )
    $invoiced = $sold == null ? null : await BoutiqueInvoiceDues.totals($sold)
    $awaiting =
      $sold == null
        ? 0
        : R.at(
            await BoutiqueInvoiceDues.totals(
              R.call(
                R.call($sold, 'whereNull', ['boutique_invoice_lines.boutique_settlement_id']),
                'whereNull',
                ['boutique_invoice_lines.collected_at']
              )
            ),
            'net'
          )
    $gross = F.round(R.add($gross, R.at($invoiced, 'gross') ?? 0), 3)
    $commission = F.round(R.add($commission, R.at($invoiced, 'commission') ?? 0), 3)
    return R.add(
      R.m(
        ['gross', $gross],
        ['commission', $commission],
        [
          'net',
          R.same($scope, Boutiques.OWN)
            ? 0
            : F.round(R.num($gross) - R.num($commission) - R.num($ruledVat), 3),
        ],
        [
          'quantity',
          F.round(R.add(R.num(R.prop($row, 'quantity')), R.at($invoiced, 'quantity') ?? 0), 3),
        ],
        ['orders', R.int(R.prop($row, 'order_count'))],
        ['lines', R.add(R.int(R.prop($row, 'line_count')), R.at($invoiced, 'lines') ?? 0)]
      ),
      R.t($invoicesRead)
        ? R.m(['invoices', R.at($invoiced, 'invoices') ?? 0], ['awaiting_net', $awaiting])
        : R.l()
    )
  }

  static async soldTotalsByLine(
    $businessId: any,
    $scope: any,
    $start: any = null,
    $branchId: any = null,
    $channel: any = null,
    $end: any = null
  ): Promise<any> {
    let $sql: any,
      $row: any,
      $gross: any,
      $commission: any,
      $net: any,
      $invoicesRead: any,
      $sold: any,
      $invoiced: any,
      $awaiting: any
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    if ($channel != null) $channel = R.s($channel)
    $sql = BoutiqueMoney.sql('order_items', true)
    $row = await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    BoutiqueMoney.joinNetted(
                      Boutiques.soldLines($businessId, $scope, $start, $end, $branchId, $channel),
                      $businessId
                    ),
                    'selectRaw',
                    ['COALESCE(SUM(' + R.s(R.at($sql, 'gross')) + '), 0) as gross_b']
                  ),
                  'selectRaw',
                  ['COALESCE(SUM(' + R.s(R.at($sql, 'commission')) + '), 0) as commission_b']
                ),
                'selectRaw',
                ['COALESCE(SUM(' + R.s(R.at($sql, 'net')) + '), 0) as net_b']
              ),
              'selectRaw',
              ['COALESCE(SUM(' + R.s(R.at($sql, 'quantity')) + '), 0) as quantity']
            ),
            'selectRaw',
            ['COUNT(DISTINCT order_items.order_id) as order_count']
          ),
          'selectRaw',
          ['COUNT(*) as line_count']
        ),
        'toBase',
        []
      ),
      'first',
      []
    )
    $gross = Baisa.toMoney(R.int(R.prop($row, 'gross_b')))
    $commission = R.same($scope, Boutiques.OWN)
      ? 0
      : Baisa.toMoney(R.int(R.prop($row, 'commission_b')))
    $net = R.same($scope, Boutiques.OWN) ? 0 : Baisa.toMoney(R.int(R.prop($row, 'net_b')))
    $invoicesRead =
      !R.same($scope, Boutiques.OWN) && R.t(await BoutiqueInvoiceDues.used($businessId))
    $sold =
      !R.t($invoicesRead) || ($channel != null && $channel !== '')
        ? null
        : BoutiqueInvoiceDues.sold(
            $businessId,
            R.int(R.prop($scope, 'id')),
            $start,
            $end,
            $branchId
          )
    $invoiced = $sold == null ? null : await BoutiqueInvoiceDues.totals($sold)
    $awaiting =
      $sold == null
        ? 0
        : R.at(
            await BoutiqueInvoiceDues.totals(
              R.call(
                R.call($sold, 'whereNull', ['boutique_invoice_lines.boutique_settlement_id']),
                'whereNull',
                ['boutique_invoice_lines.collected_at']
              )
            ),
            'net'
          )
    $gross = F.round(R.add($gross, R.at($invoiced, 'gross') ?? 0), 3)
    $commission = F.round(R.add($commission, R.at($invoiced, 'commission') ?? 0), 3)
    return R.add(
      R.m(
        ['gross', $gross],
        ['commission', $commission],
        ['net', F.round(R.add($net, R.at($invoiced, 'net') ?? 0), 3)],
        [
          'quantity',
          F.round(R.add(R.num(R.prop($row, 'quantity')), R.at($invoiced, 'quantity') ?? 0), 3),
        ],
        ['orders', R.int(R.prop($row, 'order_count'))],
        ['lines', R.add(R.int(R.prop($row, 'line_count')), R.at($invoiced, 'lines') ?? 0)]
      ),
      R.t($invoicesRead)
        ? R.m(['invoices', R.at($invoiced, 'invoices') ?? 0], ['awaiting_net', $awaiting])
        : R.l()
    )
  }
}
R.register(Boutiques)
