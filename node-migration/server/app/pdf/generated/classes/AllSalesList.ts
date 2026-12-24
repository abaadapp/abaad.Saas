// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { Order } from './Order.js'
import { OrdersList } from './OrdersList.js'
import { PaidLinksList } from './PaidLinksList.js'
import { PaymentLinks } from './PaymentLinks.js'
import { R, F, DB } from '../../runtime/index.js'

export class AllSalesList {
  static fqcn = 'App\\Support\\Lists\\AllSalesList'
  static get ORDER(): any {
    return R.once(this, 'ORDER', () => 'order')
  }
  static get LINK(): any {
    return R.once(this, 'LINK', () => 'link')
  }
  static get SORTS(): any {
    return R.once(this, 'SORTS', () =>
      R.m(
        ['id', 'code'],
        ['customer', 'customer'],
        ['employee', 'employee'],
        ['items_count', 'items'],
        ['total', 'amount'],
        ['payment', 'payment'],
        ['date', 'sold_at'],
        ['scheduled', 'scheduled']
      )
    )
  }

  static branchCell($r: any): any {
    return !R.same(R.at($r, 'branches'), R.l())
      ? R.s(R.at($r, 'branch')) + ': ' + F.implode('، ', R.at($r, 'branches'))
      : (R.at($r, 'branch') ?? '—')
  }

  static async count($request: any): Promise<any> {
    return await R.call(
      R.call(DB.query(), 'fromSub', [await AllSalesList.union($request), 'u']),
      'count',
      []
    )
  }

  static handoverCell($r: any): any {
    let $h: any
    $h = R.at($r, 'handover')
    return $h == null
      ? '—'
      : !!R.t(R.at($h, 'details'))
        ? R.s(R.at($h, 'label')) + ': ' + F.implode('؛ ', R.at($h, 'details'))
        : R.at($h, 'label')
  }

  static async hydrate($keys: any, $request: any): Promise<any> {
    let $ids: any, $bid: any, $o: any, $orders: any, $links: any, $l: any, $context: any
    $ids = async ($kind: any) => {
      $kind = R.s($kind)
      return R.call(
        R.call(
          R.call(await R.call(R.call($keys, 'where', ['kind', $kind]), 'pluck', ['rid']), 'map', [
            ($id: any): any => R.int($id),
          ]),
          'values',
          []
        ),
        'all',
        []
      )
    }
    $bid = R.int(R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid()))
    $orders = R.same(($o = await $ids(AllSalesList.ORDER)), R.l())
      ? F.collect()
      : R.call(
          await R.call(
            R.call(OrdersList.counted(Order.query().where('business_id', $bid)), 'whereIn', [
              'id',
              $o,
            ]),
            'get',
            []
          ),
          'keyBy',
          ['id']
        )
    $links = F.collect()
    if (!R.same(($l = await $ids(AllSalesList.LINK)), R.l())) {
      $links = R.call(
        await R.call(
          R.call(await PaidLinksList.query($request), 'whereIn', ['l.id', $l]),
          'get',
          []
        ),
        'keyBy',
        ['id']
      )
    }
    $context = await PaidLinksList.context(R.call($links, 'values', []))
    return R.call(
      R.call(
        R.call(
          await R.call($keys, 'map', [
            (
              ($links: any): any =>
              async ($k: any) => {
                let $id: any
                $id = R.int(R.prop($k, 'rid'))
                return R.same(R.prop($k, 'kind'), AllSalesList.ORDER) &&
                  R.t(R.call($orders, 'has', [$id]))
                  ? R.add(
                      R.m(['kind', AllSalesList.ORDER]),
                      await OrdersList.row(R.at($orders, $id))
                    )
                  : R.same(R.prop($k, 'kind'), AllSalesList.LINK) &&
                      R.t(R.call($links, 'has', [$id]))
                    ? R.add(
                        R.m(['kind', AllSalesList.LINK]),
                        await PaidLinksList.row(R.at($links, $id), $context)
                      )
                    : null
              }
            )($links),
          ]),
          'filter',
          []
        ),
        'values',
        []
      ),
      'all',
      []
    )
  }

  static async merges($request: any): Promise<any> {
    let $only: any
    L1: for (const [, v1] of R.each(R.l('channel', 'status', 'payment', 'when'))) {
      $only = v1
      if (R.t(R.call($request, 'filled', [$only]))) {
        return false
      }
    }
    return await PaymentLinks.ready(
      R.int(R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid()))
    )
  }

  static async rows($request: any): Promise<any> {
    return await AllSalesList.hydrate(
      await R.call(await AllSalesList.sorted($request), 'get', []),
      $request
    )
  }

  static async sorted($request: any): Promise<any> {
    let $q: any, $key: any, $column: any
    $q = R.call(
      R.call(DB.query(), 'fromSub', [await AllSalesList.union($request), 'u']),
      'select',
      [R.l('u.kind', 'u.rid')]
    )
    $key = R.s(R.call($request, 'query', ['sort', '']))
    if (R.at(AllSalesList.SORTS, $key) != null) {
      $column = 'u.' + R.s(R.at(AllSalesList.SORTS, $key))
      R.call(
        R.call($q, 'orderByRaw', ['' + 'CASE WHEN ' + R.s($column) + ' IS NULL THEN 1 ELSE 0 END']),
        'orderBy',
        [$column, R.call($request, 'query', ['dir']) === 'asc' ? 'asc' : 'desc']
      )
    }
    return R.call(
      R.call(R.call($q, 'orderByDesc', ['u.sold_at']), 'orderBy', ['u.kind']),
      'orderByDesc',
      ['u.rid']
    )
  }

  static async union($request: any): Promise<any> {
    let $items: any, $orders: any, $links: any
    $items = R.call(R.call(DB.table('order_items'), 'selectRaw', ['COUNT(*)']), 'whereColumn', [
      'order_items.order_id',
      'orders.id',
    ])
    $orders = R.call(
      R.call(R.call(await OrdersList.filtered($request), 'toBase', []), 'select', [
        R.l(
          DB.raw("'" + R.s(AllSalesList.ORDER) + "' AS kind"),
          'orders.id AS rid',
          'orders.ordered_at AS sold_at',
          'orders.total AS amount',
          'orders.customer_name AS customer',
          'orders.number AS code',
          'orders.employee_name AS employee',
          'orders.payment_method AS payment',
          'orders.scheduled_for AS scheduled'
        ),
      ]),
      'selectSub',
      [$items, 'items']
    )
    $links = R.call(await PaidLinksList.filtered($request), 'select', [
      R.l(
        DB.raw("'" + R.s(AllSalesList.LINK) + "' AS kind"),
        'l.id AS rid',
        'l.paid_at AS sold_at',
        'l.amount AS amount',
        'c.name AS customer',
        'p.number AS code',
        'u.name AS employee',
        DB.raw("'Paymob' AS payment"),
        DB.raw('NULL AS scheduled'),
        DB.raw('NULL AS items')
      ),
    ])
    return R.call($orders, 'unionAll', [$links])
  }
}
R.register(AllSalesList)
