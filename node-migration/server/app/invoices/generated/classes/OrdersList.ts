// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { Order } from './Order.js'
import { ListFilters } from './ListFilters.js'
import { Sort } from './Sort.js'
import { SaleCells } from './SaleCells.js'
import { SalesChannel } from './SalesChannel.js'
import { FlowerOrder } from './FlowerOrder.js'
import { R, F } from '../../render/runtime.js'

export class OrdersList {
  static fqcn = 'App\\Support\\Lists\\OrdersList'
  static get SORTS(): any {
    return R.once(this, 'SORTS', () =>
      R.m(
        ['id', 'number'],
        ['customer', 'customer_name'],
        ['employee', 'employee_name'],
        ['items_count', 'items_count'],
        ['total', 'total'],
        ['payment', 'payment_method'],
        ['date', 'ordered_at'],
        ['scheduled', 'scheduled_for']
      )
    )
  }

  static counted($q: any): any {
    let $products: any
    $products = ($w: any): any => R.call($w, 'whereNull', ['standalone_addon_id'])
    return R.call(
      R.call(
        R.call($q, 'withCount', [R.m([R.NEXT, 'items'], ['items as product_lines', $products])]),
        'withSum',
        [R.m(['items as pieces', $products]), 'quantity']
      ),
      'withCount',
      [
        R.m([
          'items as addon_lines',
          ($w: any): any => R.call($w, 'whereNotNull', ['standalone_addon_id']),
        ]),
      ]
    )
  }

  static async filtered($request: any): Promise<any> {
    let $q: any
    $q = OrdersList.counted(
      await R.call(
        R.call(
          Order.query().where(
            'business_id',
            R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid())
          ),
          'where',
          ['is_held', false]
        ),
        'when',
        [
          await Demo.currentBranchId(),
          async ($w: any) => R.call($w, 'where', ['branch_id', await Demo.currentBranchId()]),
        ]
      )
    )
    await ListFilters.orders($q, $request)
    return $q
  }

  static async query($request: any): Promise<any> {
    let $q: any
    $q = await OrdersList.filtered($request)
    await Sort.apply($q, $request, OrdersList.SORTS, ($w: any): any =>
      R.call($w, 'orderByDesc', ['ordered_at'])
    )
    R.call($q, 'orderByDesc', ['id'])
    return $q
  }

  static async row($o: any): Promise<any> {
    let _t1: any
    return R.m(
      ['id', R.prop($o, 'number')],
      ['customer', Demo.customerLabel(R.prop($o, 'customer_name'))],
      ['employee', R.call($o, 'sellerForViewer', []) ?? '—'],
      ['confirmation', SaleCells.confirmation($o)],
      ['branch', await R.prop($o, 'branch')],
      ['items_count', R.prop($o, 'items_count')],
      [
        'products',
        SaleCells.products(
          R.int(R.prop($o, 'product_lines') ?? R.prop($o, 'items_count') ?? 0),
          R.num(R.prop($o, 'pieces') ?? 0),
          R.int(R.prop($o, 'addon_lines') ?? 0)
        ),
      ],
      ['total', R.num(R.prop($o, 'total'))],
      ['payment', R.prop($o, 'payment_method')],
      ['status', R.prop($o, 'status')],
      ['channel', R.t((_t1 = R.prop($o, 'channel'))) ? _t1 : SalesChannel.UNKNOWN],
      ['channel_label', SalesChannel.label(R.prop($o, 'channel'))],
      ['date', R.call(F.optional(R.prop($o, 'ordered_at')), 'format', ['Y-m-d H:i']) ?? '—'],
      [
        'scheduled',
        R.call(F.optional(R.prop($o, 'scheduled_for')), 'format', ['Y-m-d H:i']) ?? '—',
      ],
      ['late', R.call($o, 'isLate', [])],
      [
        'fulfillment',
        R.t(R.prop($o, 'fulfillment_type'))
          ? FlowerOrder.fulfillmentLabel(R.prop($o, 'fulfillment_type'))
          : null,
      ],
      [
        'handover',
        SaleCells.handover(
          R.prop($o, 'fulfillment_type'),
          R.prop($o, 'scheduled_for'),
          R.prop($o, 'scheduled_until')
        ),
      ]
    )
  }

  static async rows($request: any): Promise<any> {
    return R.call(
      await R.call(await R.call(await OrdersList.query($request), 'get', []), 'map', [
        async ($o: any) => await OrdersList.row($o),
      ]),
      'all',
      []
    )
  }
}
R.register(OrdersList)
