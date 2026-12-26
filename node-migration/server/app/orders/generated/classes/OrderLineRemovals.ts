// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { OrderLineRemovalLink } from './OrderLineRemovalLink.js'
import { OrderLineRemoval } from './OrderLineRemoval.js'
import { R, F, LogicException, DB, RuntimeException, Box } from '../../render/runtime.js'
import { Contention } from '../../render/contention.js'

export class OrderLineRemovals {
  static fqcn = 'App\\Support\\OrderLineRemovals'
  static get POINTERS(): any {
    return R.once(this, 'POINTERS', () =>
      R.m(
        [
          'order_items',
          R.m(
            [
              'cascade',
              R.m(
                ['order_item_addons', 'order_item_id'],
                ['order_item_components', 'order_item_id']
              ),
            ],
            [
              'links',
              R.m(
                ['boutique_component_dues', 'order_item_id'],
                ['customer_invoice_items', 'order_item_id'],
                ['reviews', 'order_item_id'],
                ['boutique_returns', 'order_item_id'],
                ['order_edits', 'order_item_id'],
                ['boutique_return_nettings', 'order_item_id'],
                ['boutique_piece_checks', 'order_item_id'],
                ['boutique_sheet_holds', 'order_item_id']
              ),
            ]
          ),
        ],
        [
          'order_item_addons',
          R.m(
            ['cascade', R.l()],
            ['links', R.m(['boutique_component_dues', 'order_item_addon_id'])]
          ),
        ]
      )
    )
  }

  static async capture($table: any, $id: any): Promise<any> {
    let $row: any, $children: any, $links: any, $c: any, $l: any
    $table = R.s($table)
    $id = R.int($id)
    if (!(R.at(OrderLineRemovals.POINTERS, $table) != null)) {
      R.raise(new LogicException('' + 'No removal record is defined for ' + R.s($table) + '.'))
    }
    $row = await R.call(R.call(DB.table($table), 'where', ['id', $id]), 'first', [])
    if ($row == null) {
      R.raise(
        new RuntimeException(
          '' + R.s($table) + ' #' + R.s($id) + ' is already gone — nothing to record.'
        )
      )
    }
    $children = R.l()
    $links = R.l()
    $c = new Box($children)
    $l = new Box($links)
    await OrderLineRemovals.follow($table, R.l($id), $c, $l)
    $children = R.prop($c, 'v')
    $links = R.prop($l, 'v')
    return R.m(
      ['table', $table],
      ['id', $id],
      ['row', R.arr($row)],
      ['children', $children],
      ['links', $links]
    )
  }

  static async follow($table: any, $ids: any, $children: any, $links: any): Promise<any> {
    let $pointer: any, $column: any, $rowId: any, $child: any, $rows: any
    $table = R.s($table)
    if (R.same($ids, R.l())) {
      return null
    }
    L1: for (const [k1, v1] of R.each(R.at(R.at(OrderLineRemovals.POINTERS, $table), 'links'))) {
      $pointer = k1
      $column = v1
      L2: for (const [, v2] of R.each(
        await R.call(
          R.call(await R.call(DB.table($pointer), 'whereIn', [$column, $ids]), 'orderBy', ['id']),
          'pluck',
          ['id']
        )
      )) {
        $rowId = v2
        R.setProp(
          $links,
          'v',
          R.put(R.cp(R.prop($links, 'v')), [R.NEXT], R.l($pointer, $column, R.int($rowId)))
        )
      }
    }
    L3: for (const [k3, v3] of R.each(R.at(R.at(OrderLineRemovals.POINTERS, $table), 'cascade'))) {
      $child = k3
      $column = v3
      $rows = R.call(
        R.call(
          await R.call(
            R.call(await R.call(DB.table($child), 'whereIn', [$column, $ids]), 'orderBy', ['id']),
            'get',
            []
          ),
          'map',
          [($r: any): any => R.arr($r)]
        ),
        'all',
        []
      )
      if (R.same($rows, R.l())) {
        continue L3
      }
      R.setProp(
        $children,
        'v',
        R.put(
          R.cp(R.prop($children, 'v')),
          [$child],
          R.cp(F.array_merge(R.at(R.prop($children, 'v'), $child) ?? R.l(), $rows))
        )
      )
      if (R.at(OrderLineRemovals.POINTERS, $child) != null) {
        await OrderLineRemovals.follow(
          $child,
          F.array_map(($r: any): any => R.int(R.at($r, 'id')), $rows),
          $children,
          $links
        )
      }
    }
  }

  static async record(
    $captured: any,
    $order: any,
    $kind: any,
    $edit: any,
    $reason: any
  ): Promise<any> {
    let $removal: any, $table: any, $column: any, $rowId: any
    $kind = R.s($kind)
    $reason = R.s($reason)
    $removal = await Contention.attempt(
      async () => await OrderLineRemovals.write($captured, $order, $kind, $edit, $reason)
    )
    if ($removal == null) {
      R.raise(new RuntimeException(F.__('سُجّلت إزالةُ هذا البند من قبل — لا تُكتب مرّتين.')))
    }
    L4: for (const [, v4] of R.each(R.at($captured, 'links'))) {
      $table = R.at(v4, 0)
      $column = R.at(v4, 1)
      $rowId = R.at(v4, 2)
      await OrderLineRemovalLink.query().create(
        R.m(
          ['order_line_removal_id', R.prop($removal, 'id')],
          ['table_name', $table],
          ['column_name', $column],
          ['row_id', $rowId]
        )
      )
    }
    return $removal
  }

  static async write(
    $captured: any,
    $order: any,
    $kind: any,
    $edit: any,
    $reason: any
  ): Promise<any> {
    $kind = R.s($kind)
    $reason = R.s($reason)
    return await OrderLineRemoval.query().create(
      R.m(
        ['business_id', R.prop($order, 'business_id')],
        ['order_id', R.prop($order, 'id')],
        ['order_edit_id', R.prop($edit, 'id')],
        ['kind', $kind],
        ['removed_table', R.at($captured, 'table')],
        ['removed_id', R.at($captured, 'id')],
        [
          'snapshot',
          R.m(['row', R.at($captured, 'row')], ['children', R.at($captured, 'children')]),
        ],
        ['reason', F.mb_substr($reason, 0, 255)],
        ['user_id', R.prop($edit, 'user_id')],
        ['employee_name', R.prop($edit, 'employee_name')]
      )
    )
  }
}
R.register(OrderLineRemovals)
