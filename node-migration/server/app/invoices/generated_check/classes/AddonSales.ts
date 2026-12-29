// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F, DB } from '../../render/runtime.js'

export class AddonSales {
  static fqcn = 'App\\Support\\AddonSales'
  static get ATTACHED(): any {
    return R.once(this, 'ATTACHED', () => 'attached')
  }
  static get STANDALONE(): any {
    return R.once(this, 'STANDALONE', () => 'standalone')
  }

  static async lines($orders: any): Promise<any> {
    let $ids: any, $attached: any, $standalone: any
    $ids = R.call(R.clone($orders), 'select', ['orders.id'])
    $attached = R.call(
      await R.call(
        R.call(DB.table('order_item_addons'), 'join', [
          'order_items',
          'order_items.id',
          '=',
          'order_item_addons.order_item_id',
        ]),
        'whereIn',
        ['order_items.order_id', $ids]
      ),
      'selectRaw',
      [
        "order_items.order_id as order_id, '" +
          R.s(AddonSales.ATTACHED) +
          "' as source, " +
          'order_item_addons.addon_id as addon_id, order_item_addons.name as name, ' +
          'order_item_addons.name_en as name_en, order_item_addons.quantity as quantity, ' +
          'order_item_addons.total as total, ' +
          'COALESCE(order_item_addons.cost, 0) * order_item_addons.quantity as cost',
      ]
    )
    $standalone = R.call(
      R.call(
        R.call(
          R.call(DB.table('order_items'), 'whereIn', [
            'order_items.order_id',
            R.call(R.clone($orders), 'select', ['orders.id']),
          ]),
          'whereNull',
          ['order_items.product_id']
        ),
        'whereNull',
        ['order_items.custom_details']
      ),
      'selectRaw',
      [
        "order_items.order_id as order_id, '" +
          R.s(AddonSales.STANDALONE) +
          "' as source, " +
          'order_items.standalone_addon_id as addon_id, order_items.name as name, ' +
          'NULL as name_en, order_items.quantity as quantity, order_items.total as total, ' +
          'COALESCE(order_items.cost, 0) * order_items.quantity as cost',
      ]
    )
    return R.call($attached, 'unionAll', [$standalone])
  }

  static async totals($orders: any): Promise<any> {
    let $t: any, $revenue: any, $cost: any
    $t = await R.call(
      R.call(R.call(DB.query(), 'fromSub', [await AddonSales.lines($orders), 'x']), 'selectRaw', [
        'COUNT(*) as uses, COALESCE(SUM(quantity), 0) as quantity, ' +
          'COUNT(DISTINCT order_id) as orders, COALESCE(SUM(total), 0) as revenue, ' +
          'COALESCE(SUM(cost), 0) as cost, ' +
          'COALESCE(SUM(CASE WHEN addon_id IS NULL THEN total ELSE 0 END), 0) as unlinked',
      ]),
      'first',
      []
    )
    $revenue = F.round(R.num(R.prop($t, 'revenue') ?? 0), 3)
    $cost = F.round(R.num(R.prop($t, 'cost') ?? 0), 3)
    return R.m(
      ['uses', R.int(R.prop($t, 'uses') ?? 0)],
      ['quantity', R.int(R.prop($t, 'quantity') ?? 0)],
      ['orders', R.int((await R.prop($t, 'orders')) ?? 0)],
      ['revenue', $revenue],
      ['cost', $cost],
      ['profit', F.round(R.num($revenue) - R.num($cost), 3)],
      ['unlinked', F.round(R.num(R.prop($t, 'unlinked') ?? 0), 3)]
    )
  }
}
R.register(AddonSales)
