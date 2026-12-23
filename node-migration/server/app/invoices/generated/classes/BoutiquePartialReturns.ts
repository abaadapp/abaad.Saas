// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BoutiqueComponentDue } from './BoutiqueComponentDue.js'
import { InvoiceLoyalty } from './InvoiceLoyalty.js'
import { Business } from './Business.js'
import { Boutiques } from './Boutiques.js'
import { CustomerInvoiceEdits } from './CustomerInvoiceEdits.js'
import { Order } from './Order.js'
import { OrderItem } from './OrderItem.js'
import { BoutiqueInvoiceLine } from './BoutiqueInvoiceLine.js'
import { OrderItemAddon } from './OrderItemAddon.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { BoutiqueMoney } from './BoutiqueMoney.js'
import { BoutiqueReturn } from './BoutiqueReturn.js'
import { R, F } from '../../render/runtime.js'

export class BoutiquePartialReturns {
  static fqcn = 'App\\Support\\BoutiquePartialReturns'
  static get NETTING(): any {
    return R.once(this, 'NETTING', () => 'boutique_return_netting')
  }
  static get POLICY(): any {
    return R.once(this, 'POLICY', () => 'boutique_partial_returns')
  }

  static liveDues($invoice: any): any {
    return R.call(
      R.call(
        BoutiqueComponentDue.query().where('business_id', R.prop($invoice, 'business_id')),
        'whereNotNull',
        ['live_key']
      ),
      'whereNull',
      ['kept_reason']
    )
  }

  static nettingOn($policy: any): any {
    return (R.at($policy, BoutiquePartialReturns.NETTING) ?? null) != null
  }

  static async offered($invoice: any): Promise<any> {
    if (
      !R.t(
        BoutiquePartialReturns.returnsOn(
          await BoutiquePartialReturns.policy(R.int(R.prop($invoice, 'business_id')))
        )
      ) ||
      !R.t(await InvoiceLoyalty.returnRulesOn(R.int(R.prop($invoice, 'business_id')))) ||
      !R.t(Boutiques.hosts(await Business.query().find(R.prop($invoice, 'business_id'))))
    ) {
      return false
    }
    return await R.call(
      F.collect(R.at(await CustomerInvoiceEdits.state($invoice), 'lines')),
      'contains',
      [
        async ($l: any) =>
          !R.same(R.at(await BoutiquePartialReturns.piecesOf($invoice, $l), 'pieces'), R.l()),
      ]
    )
  }

  static async pieceCarriers($invoice: any, $orderIds: any): Promise<any> {
    let $sold: any, $standalone: any, $withDues: any, $more: any
    $sold = R.call(
      await R.call(
        R.call(
          R.call(Order.query().where('business_id', R.prop($invoice, 'business_id')), 'whereIn', [
            'id',
            $orderIds,
          ]),
          'sold',
          []
        ),
        'pluck',
        ['id']
      ),
      'all',
      []
    )
    if (R.same($sold, R.l())) {
      return R.l()
    }
    $standalone = await R.call(
      await R.call(
        R.call(
          R.call(
            R.call(OrderItem.query().whereIn('order_id', $sold), 'whereNotNull', ['boutique_id']),
            'where',
            ['quantity', '>', 0]
          ),
          'orderBy',
          ['id']
        ),
        'get',
        []
      ),
      'filter',
      [
        async ($i: any) =>
          R.num(R.prop($i, 'quantity')) - R.num(await BoutiquePartialReturns.returnedBefore($i)) >
          0.0005,
      ]
    )
    $withDues = R.call(
      R.call(
        await R.call(
          R.call(
            R.call(
              R.call(BoutiquePartialReturns.liveDues($invoice), 'whereIn', ['order_id', $sold]),
              'whereNotNull',
              ['order_item_id']
            ),
            'distinct',
            []
          ),
          'pluck',
          ['order_item_id']
        ),
        'map',
        [($id: any): any => R.int($id)]
      ),
      'all',
      []
    )
    $more = await R.call(
      R.call(
        OrderItem.query().whereIn(
          'id',
          F.array_diff(
            $withDues,
            R.call(
              R.call(await R.call($standalone, 'pluck', ['id']), 'map', [
                ($id: any): any => R.int($id),
              ]),
              'all',
              []
            )
          )
        ),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
    return R.call(R.call(R.call($standalone, 'concat', [$more]), 'values', []), 'all', [])
  }

  static async piecesOf($invoice: any, $line: any, $policy: any = null): Promise<any> {
    let $own: any,
      $itemId: any,
      $item: any,
      $pieces: any,
      $isAddonLine: any,
      $rows: any,
      $any: any,
      $addon: any,
      $r: any,
      $unsettled: any
    $own = R.int(R.at($line, 'item_id') ?? 0)
    if (
      R.cmp($own, 0) > 0 &&
      R.t(
        await R.call(
          R.call(
            R.call(
              R.call(
                BoutiqueInvoiceLine.query().where('customer_invoice_id', R.prop($invoice, 'id')),
                'where',
                ['customer_invoice_item_id', $own]
              ),
              'whereNull',
              ['voided_at']
            ),
            'whereRaw',
            ['quantity - returned_quantity > 0']
          ),
          'exists',
          []
        )
      )
    ) {
      return R.m(
        ['pieces', R.l()],
        [
          'refused',
          F.__(
            '«:d» قطعة بوتيك على هذه الفاتورة — تُرجَع من «قطع البوتيك» في الإشعار نفسه: يُسأل عن كل قطعة، ويُعكس مستحق صاحبها بنسبته المحفوظة.',
            R.m(['d', R.at($line, 'description')])
          ),
        ]
      )
    }
    $itemId = R.int(R.at($line, 'order_item_id') ?? 0)
    if ($itemId === 0) {
      return R.m(['pieces', R.l()], ['refused', null])
    }
    $item = await R.call(
      R.call(OrderItem.query().whereKey($itemId), 'whereHas', [
        'order',
        ($q: any): any => R.call($q, 'where', ['business_id', R.prop($invoice, 'business_id')]),
      ]),
      'first',
      []
    )
    if (!R.t($item)) {
      return R.m(['pieces', R.l()], ['refused', null])
    }
    $pieces = R.l()
    $isAddonLine = (R.at($line, 'parent_key') ?? null) != null
    if (!R.t($isAddonLine)) {
      if (R.prop($item, 'boutique_id') != null) {
        $pieces = R.put(
          $pieces,
          [R.NEXT],
          R.m(
            ['due', null],
            ['kind', 'standalone'],
            ['name', R.s(R.prop($item, 'name'))],
            ['boutique', R.prop($item, 'boutique_name')],
            ['per_unit', 1],
            ['settled', R.prop($item, 'boutique_settlement_id') != null]
          )
        )
      }
      $rows = await R.call(
        R.call(
          R.call(
            R.call(BoutiquePartialReturns.liveDues($invoice), 'where', [
              'order_item_id',
              R.prop($item, 'id'),
            ]),
            'whereNull',
            ['order_item_addon_id']
          ),
          'orderBy',
          ['id']
        ),
        'get',
        []
      )
    } else {
      if (!R.t(R.at($line, 'addon_id'))) {
        $any = await R.call(
          R.call(
            R.call(BoutiquePartialReturns.liveDues($invoice), 'where', [
              'order_item_id',
              R.prop($item, 'id'),
            ]),
            'whereNotNull',
            ['order_item_addon_id']
          ),
          'exists',
          []
        )
        return R.m(
          ['pieces', R.l()],
          [
            'refused',
            R.t($any)
              ? F.__(
                  '«:d» سطر إضافات مجمّع فيه قطع بوتيك — لا يُعرف منه أي إضافة رُدّت. أرجِعه بإلغاء طلبه.',
                  R.m(['d', R.at($line, 'description')])
                )
              : null,
          ]
        )
      }
      $addon = await R.call(
        R.call(OrderItemAddon.query().where('order_item_id', R.prop($item, 'id')), 'where', [
          'addon_id',
          R.at($line, 'addon_id'),
        ]),
        'first',
        []
      )
      $rows = R.t($addon)
        ? await R.call(
            R.call(
              R.call(BoutiquePartialReturns.liveDues($invoice), 'where', [
                'order_item_addon_id',
                R.prop($addon, 'id'),
              ]),
              'orderBy',
              ['id']
            ),
            'get',
            []
          )
        : F.collect()
    }
    L1: for (const [, v1] of R.each($rows)) {
      $r = v1
      $pieces = R.put(
        $pieces,
        [R.NEXT],
        R.m(
          ['due', R.int(R.prop($r, 'id'))],
          ['kind', 'component'],
          ['name', R.s(R.prop($r, 'product_name'))],
          ['boutique', R.prop($r, 'boutique_name')],
          ['per_unit', F.round(R.num(R.prop($r, 'unit_quantity')), 3)],
          ['settled', R.prop($r, 'boutique_settlement_id') != null]
        )
      )
    }
    if (R.same($pieces, R.l())) {
      return R.m(['pieces', R.l()], ['refused', null])
    }
    $policy ??= await BoutiquePartialReturns.policy(R.int(R.prop($invoice, 'business_id')))
    if (
      !R.t(BoutiquePartialReturns.returnsOn($policy)) ||
      !R.t(Boutiques.hosts(await Business.query().find(R.prop($invoice, 'business_id'))))
    ) {
      return R.m(
        ['pieces', R.cp($pieces)],
        [
          'refused',
          F.__(
            '«:d» فيه قطعة بوتيك من طلب — لا تُرجَع بإشعار: الإشعار لا يسأل أعادت القطعة إلى الرف، ولا يعكس مستحق صاحبها. أرجِعها بإلغاء طلبها فيُسأل عن كل قطعة.',
            R.m(['d', R.at($line, 'description')])
          ),
        ]
      )
    }
    $unsettled = await R.call(F.collect(R.cp($pieces)), 'first', [
      ($p: any): any => R.at($p, 'kind') === 'standalone' && !R.t(R.at($p, 'settled')),
    ])
    if ($unsettled != null && !R.t(BoutiquePartialReturns.nettingOn($policy))) {
      return R.m(
        ['pieces', R.cp($pieces)],
        [
          'refused',
          F.__(
            '«:d» قطعة بوتيك لم تحملها ورقة تسوية بعد — وخصم مرتجعها من ورقتها القادمة سياسة محاسبية مطفأة لهذا المتجر، فلا تُرجَع بإشعار الآن. أرجِعها بإلغاء طلبها، أو بعد صدور ورقتها.',
            R.m(['d', R.at($line, 'description')])
          ),
        ]
      )
    }
    return R.m(['pieces', R.cp($pieces)], ['refused', null])
  }

  static async policy($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await AccountingPolicies.snapshot(
      $businessId,
      R.l(BoutiquePartialReturns.POLICY, BoutiquePartialReturns.NETTING)
    )
  }

  static async returnedBefore($item: any): Promise<any> {
    let $bid: any, $netted: any, $after: any
    $bid = R.int(
      await R.call(Order.query().whereKey(R.prop($item, 'order_id')), 'value', ['business_id'])
    )
    $netted = R.int(
      R.at(
        R.at(
          await BoutiqueMoney.netted($bid, R.l(R.int(R.prop($item, 'id')))),
          R.int(R.prop($item, 'id'))
        ),
        'quantity'
      ) ?? 0
    )
    $after = R.num(
      await R.call(
        R.call(
          R.call(BoutiqueReturn.query().where('business_id', $bid), 'where', [
            'order_item_id',
            R.prop($item, 'id'),
          ]),
          'where',
          ['source', BoutiqueReturn.CREDIT_NOTE]
        ),
        'sum',
        ['quantity']
      )
    )
    return R.add($netted, R.int(F.round($after)))
  }

  static returnsOn($policy: any): any {
    return (R.at($policy, BoutiquePartialReturns.POLICY) ?? null) != null
  }
}
R.register(BoutiquePartialReturns)
