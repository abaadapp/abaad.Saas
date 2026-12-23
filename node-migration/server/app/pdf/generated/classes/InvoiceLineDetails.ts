// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ProductName } from './ProductName.js'
import { DocumentPaper } from './DocumentPaper.js'
import { R, F } from '../../runtime/index.js'

export class InvoiceLineDetails {
  static fqcn = 'App\\Support\\InvoiceLineDetails'
  static get CUSTOMER(): any {
    return R.once(this, 'CUSTOMER', () => 'customer')
  }
  static get STAFF(): any {
    return R.once(this, 'STAFF', () => 'staff')
  }

  static parents($list: any): any {
    let $byId: any,
      $byGroup: any,
      $firstOfOrderItem: any,
      $i: any,
      $line: any,
      $parents: any,
      $p: any,
      $first: any
    $byId = R.l()
    $byGroup = R.l()
    $firstOfOrderItem = R.l()
    L1: for (const [k1, v1] of R.each($list)) {
      $i = k1
      $line = v1
      if (R.t(R.prop($line, 'id'))) {
        $byId = R.put($byId, [R.int(R.prop($line, 'id'))], R.cp($i))
      }
      if (F.filled(R.call($line, 'getAttribute', ['group']))) {
        $byGroup = R.put($byGroup, [R.s(R.call($line, 'getAttribute', ['group']))], R.cp($i))
      }
    }
    $parents = R.l()
    L2: for (const [k2, v2] of R.each($list)) {
      $i = k2
      $line = v2
      $p = null
      if (
        R.t(R.prop($line, 'parent_item_id')) &&
        R.at($byId, R.int(R.prop($line, 'parent_item_id'))) != null
      ) {
        $p = R.at($byId, R.int(R.prop($line, 'parent_item_id')))
      } else if (
        F.filled(R.call($line, 'getAttribute', ['parent'])) &&
        R.at($byGroup, R.s(R.call($line, 'getAttribute', ['parent']))) != null
      ) {
        $p = R.at($byGroup, R.s(R.call($line, 'getAttribute', ['parent'])))
      } else if (R.t(R.prop($line, 'order_item_id')) && R.prop($line, 'parent_item_id') == null) {
        $first = R.at($firstOfOrderItem, R.int(R.prop($line, 'order_item_id'))) ?? null
        if ($first == null) {
          $firstOfOrderItem = R.put(
            $firstOfOrderItem,
            [R.int(R.prop($line, 'order_item_id'))],
            R.cp($i)
          )
        } else if (R.prop($line, 'product_id') == null) {
          $p = $first
        }
      }
      if ($p != null && !R.same($p, $i) && !(R.at($parents, $p) != null)) {
        $parents = R.put($parents, [$i], R.cp($p))
      }
    }
    return $parents
  }

  static row($line: any, $child: any, $audience: any): any {
    let $details: any, $locale: any, $subs: any, $o: any, $internal: any
    $child = R.t($child)
    $audience = R.s($audience)
    $details = R.arr(R.prop($line, 'details') ?? R.l())
    $locale = R.call(F.app(), 'getLocale', [])
    $subs = R.l()
    if (F.filled(R.at($details, 'note') ?? null)) {
      $subs = R.put(
        $subs,
        [R.NEXT],
        R.m(
          ['label', F.__('ملاحظة المنتج')],
          ['text', R.s(R.at($details, 'note'))],
          ['internal', false]
        )
      )
    }
    L3: for (const [, v3] of R.each(R.arr(R.at($details, 'options') ?? R.l()))) {
      $o = v3
      $internal = R.t(R.at($o, 'internal') ?? false)
      if (R.t($internal) && !R.same($audience, InvoiceLineDetails.STAFF)) {
        continue L3
      }
      $subs = R.put(
        $subs,
        [R.NEXT],
        R.m(
          ['label', R.s(R.at($o, 'label'))],
          ['text', R.s(R.at($o, 'value'))],
          ['internal', $internal]
        )
      )
    }
    return R.m(
      ['item', $line],
      ['child', $child],
      [
        'label',
        ProductName.display(
          R.s(R.prop($line, 'description')),
          R.at($details, 'label_en') ?? null,
          $locale
        ),
      ],
      ['subs', R.cp($subs)],
      [
        'included',
        F.array_map(
          ($a: any): any =>
            R.m(
              [
                'name',
                ProductName.display(R.at($a, 'name') ?? '', R.at($a, 'name_en') ?? null, $locale),
              ],
              ['qty', DocumentPaper.qty(R.at($a, 'quantity') ?? 1)]
            ),
          R.arr(R.at($details, 'included') ?? R.l())
        ),
      ]
    )
  }

  static rows($items: any, $audience: any = InvoiceLineDetails.CUSTOMER): any {
    let $list: any,
      $parents: any,
      $kids: any,
      $child: any,
      $parent: any,
      $rows: any,
      $i: any,
      $line: any,
      $j: any
    $audience = R.s($audience)
    $list = R.call(F.collect($items), 'values', [])
    $parents = InvoiceLineDetails.parents($list)
    $kids = R.l()
    L4: for (const [k4, v4] of R.each($parents)) {
      $child = k4
      $parent = v4
      $kids = R.put($kids, [$parent, R.NEXT], R.cp($child))
    }
    $rows = R.l()
    L5: for (const [k5, v5] of R.each($list)) {
      $i = k5
      $line = v5
      if (R.at($parents, $i) != null) {
        continue L5
      }
      $rows = R.put($rows, [R.NEXT], R.cp(InvoiceLineDetails.row($line, false, $audience)))
      L6: for (const [, v6] of R.each(R.at($kids, $i) ?? R.l())) {
        $j = v6
        $rows = R.put(
          $rows,
          [R.NEXT],
          R.cp(InvoiceLineDetails.row(R.at($list, $j), true, $audience))
        )
      }
    }
    return $rows
  }
}
