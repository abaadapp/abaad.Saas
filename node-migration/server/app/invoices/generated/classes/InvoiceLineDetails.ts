// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { CustomerInvoices } from './CustomerInvoices.js'
import { Product } from './Product.js'
import { ProductVariant } from './ProductVariant.js'
import { Addon } from './Addon.js'
import { ProductAddons } from './ProductAddons.js'
import { DocumentPaper } from './DocumentPaper.js'
import { ProductName } from './ProductName.js'
import { R, F, RuntimeException } from '../../render/runtime.js'

export class InvoiceLineDetails {
  static fqcn = 'App\\Support\\InvoiceLineDetails'
  static get STAFF(): any {
    return R.once(this, 'STAFF', () => 'staff')
  }
  static get CUSTOMER(): any {
    return R.once(this, 'CUSTOMER', () => 'customer')
  }
  static get MAX_OPTIONS(): any {
    return R.once(this, 'MAX_OPTIONS', () => 10)
  }
  static get MAX_ADDONS(): any {
    return R.once(this, 'MAX_ADDONS', () => 20)
  }

  static english($name: any, $nameEn: any, $variant: any, $variantEn: any): any {
    let _t1: any, $label: any, _t2: any
    if ($name != null) $name = R.s($name)
    if ($nameEn != null) $nameEn = R.s($nameEn)
    if ($variant != null) $variant = R.s($variant)
    if ($variantEn != null) $variantEn = R.s($variantEn)
    if (F.blank($nameEn) && F.blank($variantEn)) {
      return null
    }
    $label = F.trim(R.s(R.t((_t1 = $nameEn)) ? _t1 : $name))
    return $variant != null
      ? R.s($label) + ' — ' + F.trim(R.s(R.t((_t2 = $variantEn)) ? _t2 : $variant))
      : $label
  }

  static async expand($businessId: any, $items: any, $strict: any = true): Promise<any> {
    let $productIds: any,
      $variantIds: any,
      $addonIds: any,
      $products: any,
      $variants: any,
      $addons: any,
      $attached: any,
      $catalog: any,
      $map: any,
      $out: any,
      $n: any,
      $line: any,
      $group: any,
      $product: any,
      $details: any,
      $variant: any,
      _t1: any,
      $auto: any,
      $written: any,
      $en: any,
      $a: any,
      $note: any,
      $options: any,
      $children: any,
      $included: any,
      $allowed: any,
      $pick: any,
      $addon: any,
      _t2: any,
      $qty: any,
      _t3: any
    $businessId = R.int($businessId)
    $strict = R.t($strict)
    $items = await CustomerInvoices.addonsFromCatalog($businessId, $items, $strict)
    $productIds = R.call(
      R.call(
        R.call(
          R.call(await R.call(F.collect($items), 'pluck', ['product_id']), 'filter', []),
          'map',
          [($id: any): any => R.int($id)]
        ),
        'unique',
        []
      ),
      'values',
      []
    )
    $variantIds = R.call(
      R.call(
        R.call(
          R.call(await R.call(F.collect($items), 'pluck', ['variant_id']), 'filter', []),
          'map',
          [($id: any): any => R.int($id)]
        ),
        'unique',
        []
      ),
      'values',
      []
    )
    $addonIds = R.call(
      R.call(
        R.call(
          R.call(F.collect($items), 'flatMap', [
            ($l: any): any =>
              F.array_merge(
                R.l(R.int(R.at($l, 'addon_id') ?? 0)),
                F.array_map(
                  ($a: any): any => R.int(R.at($a, 'addon_id') ?? 0),
                  R.arr(R.at($l, 'addons') ?? R.l())
                )
              ),
          ]),
          'filter',
          []
        ),
        'unique',
        []
      ),
      'values',
      []
    )
    $products = R.t(R.call($productIds, 'isEmpty', []))
      ? F.collect()
      : R.call(
          await R.call(
            R.call(Product.query().where('business_id', $businessId), 'whereIn', [
              'id',
              $productIds,
            ]),
            'get',
            [R.l('id', 'business_id', 'name', 'name_en')]
          ),
          'keyBy',
          ['id']
        )
    $variants = R.t(R.call($variantIds, 'isEmpty', []))
      ? F.collect()
      : R.call(
          await R.call(
            R.call(ProductVariant.query().where('business_id', $businessId), 'whereIn', [
              'id',
              $variantIds,
            ]),
            'get',
            [R.l('id', 'product_id', 'name', 'name_en')]
          ),
          'keyBy',
          ['id']
        )
    $addons = R.t(R.call($addonIds, 'isEmpty', []))
      ? F.collect()
      : R.call(
          await R.call(
            R.call(Addon.query().where('business_id', $businessId), 'whereIn', ['id', $addonIds]),
            'get',
            []
          ),
          'keyBy',
          ['id']
        )
    $attached = R.call(F.collect($items), 'contains', [($l: any): any => !!R.t(R.at($l, 'addons'))])
    $catalog = R.t($attached)
      ? await R.call(
          R.call(Addon.query().where('business_id', $businessId), 'orderBy', ['id']),
          'get',
          []
        )
      : F.collect()
    $map = R.t($attached) ? await ProductAddons.map($businessId) : R.l()
    $out = R.l()
    L1: for (const [k1, v1] of R.each(F.array_values($items))) {
      $n = k1
      $line = R.cp(v1)
      $group = 'l' + R.s($n)
      $product = !!R.t(R.at($line, 'product_id'))
        ? await R.call($products, 'get', [R.int(R.at($line, 'product_id'))])
        : null
      $details = R.l()
      $variant = null
      if (!!R.t(R.at($line, 'variant_id'))) {
        $variant = await R.call($variants, 'get', [R.int(R.at($line, 'variant_id'))])
        if (
          !R.t($variant) ||
          !R.t($product) ||
          !R.same(R.int(R.prop($variant, 'product_id')), R.int(R.prop($product, 'id')))
        ) {
          InvoiceLineDetails.refuse($strict, F.__('هذا المقاس ليس من مقاسات هذا الصنف.'))
          $variant = null
        }
      }
      if (R.t($variant)) {
        $details = R.put(
          $details,
          ['variant'],
          R.m(
            ['id', R.int(R.prop($variant, 'id'))],
            ['name', R.s(R.prop($variant, 'name'))],
            ['name_en', R.t((_t1 = R.prop($variant, 'name_en'))) ? _t1 : null]
          )
        )
      }
      if (R.t($product)) {
        $auto =
          F.trim(R.s(R.prop($product, 'name'))) +
          R.s(R.t($variant) ? ' — ' + R.s(R.prop($variant, 'name')) : '')
        $written = F.trim(R.s(R.at($line, 'description') ?? ''))
        if (
          $written === '' ||
          R.same($written, F.trim(R.s(R.prop($product, 'name')))) ||
          R.same($written, $auto)
        ) {
          $line = R.put($line, ['description'], R.cp($auto))
          $en = InvoiceLineDetails.english(
            R.prop($product, 'name'),
            R.prop($product, 'name_en'),
            R.prop($variant, 'name'),
            R.prop($variant, 'name_en')
          )
          if ($en != null) {
            $details = R.put($details, ['label_en'], R.cp($en))
          }
        }
      } else if (
        !!R.t(R.at($line, 'addon_id')) &&
        R.t(($a = await R.call($addons, 'get', [R.int(R.at($line, 'addon_id'))]))) &&
        F.filled(R.prop($a, 'name_en'))
      ) {
        $details = R.put($details, ['label_en'], R.s(R.prop($a, 'name_en')))
      }
      $note = F.trim(R.s(R.at($line, 'note') ?? ''))
      if ($note !== '') {
        $details = R.put($details, ['note'], R.cp($note))
      }
      $options = InvoiceLineDetails.options(R.arr(R.at($line, 'options') ?? R.l()))
      if (!R.same($options, R.l())) {
        $details = R.put($details, ['options'], R.cp($options))
      }
      $children = R.l()
      $included = R.l()
      $allowed = null
      L2: for (const [, v2] of R.each(R.arr(R.at($line, 'addons') ?? R.l()))) {
        $pick = v2
        $addon = await R.call($addons, 'get', [R.int(R.at($pick, 'addon_id') ?? 0)])
        if (!R.t($product)) {
          InvoiceLineDetails.refuse(
            $strict,
            F.__('الإضافةُ مع صنفٍ من الكتالوج — أو أضفها بندًا مستقلًّا.')
          )
          continue L2
        }
        $allowed ??= R.call(
          R.call(
            await R.call(await ProductAddons.for($product, $catalog, $map), 'pluck', ['id']),
            'map',
            [($i: any): any => R.int($i)]
          ),
          'all',
          []
        )
        if (!R.t($addon) || !F.in_array(R.int(R.prop($addon, 'id')), $allowed, true)) {
          InvoiceLineDetails.refuse($strict, F.__('هذه الإضافة لا تُباع مع هذا الصنف.'))
          continue L2
        }
        $qty = F.round(R.t((_t2 = R.num(R.at($pick, 'quantity') ?? 1))) ? _t2 : 1, 3)
        if (!!R.t(R.at($pick, 'included')) && F.round(R.num(R.prop($addon, 'price')), 3) > 0) {
          InvoiceLineDetails.refuse(
            $strict,
            F.__('إضافةٌ بثمنٍ لا تُشمل في سعر الصنف — أضفها بثمنها، أو اكتب على الصنف خصمًا ظاهرًا.')
          )
          continue L2
        }
        if (!!R.t(R.at($pick, 'included'))) {
          $included = R.put(
            $included,
            [R.NEXT],
            R.m(
              ['addon_id', R.int(R.prop($addon, 'id'))],
              ['name', R.s(R.prop($addon, 'name'))],
              ['name_en', R.t((_t3 = R.prop($addon, 'name_en'))) ? _t3 : null],
              ['quantity', $qty]
            )
          )
          continue L2
        }
        $children = R.put(
          $children,
          [R.NEXT],
          R.cp(
            F.array_filter(
              R.m(
                ['product_id', null],
                ['addon_id', R.int(R.prop($addon, 'id'))],
                ['description', R.s(R.prop($addon, 'name'))],
                ['quantity', $qty],
                ['unit_price', F.round(R.num(R.prop($addon, 'price')), 3)],
                ['discount', 0],
                ['tax_rate', R.at($line, 'tax_rate') ?? null],
                [
                  'details',
                  F.filled(R.prop($addon, 'name_en'))
                    ? R.m(['label_en', R.s(R.prop($addon, 'name_en'))])
                    : null,
                ],
                ['parent', $group]
              ),
              ($v: any): any => $v != null
            )
          )
        )
      }
      if (!R.same($included, R.l())) {
        $details = R.put($details, ['included'], R.cp($included))
      }
      R.unset($line, ['variant_id'])
      R.unset($line, ['note'])
      R.unset($line, ['options'])
      R.unset($line, ['addons'])
      $out = R.put(
        $out,
        [R.NEXT],
        R.cp(
          R.add(
            $line,
            R.m(['details', !R.same($details, R.l()) ? $details : null], ['group', $group])
          )
        )
      )
      F.array_push($out, ...R.vals(R.cp($children)))
    }
    return $out
  }

  static options($rows: any): any {
    let $out: any, $row: any, $label: any, $value: any
    $out = R.l()
    L3: for (const [, v3] of R.each($rows)) {
      $row = v3
      $label = F.trim(R.s(R.at($row, 'label') ?? ''))
      $value = F.trim(R.s(R.at($row, 'value') ?? ''))
      if ($value === '') {
        continue L3
      }
      $out = R.put(
        $out,
        [R.NEXT],
        R.m(
          ['label', $label !== '' ? $label : F.__('خيار')],
          ['value', $value],
          ['internal', false]
        )
      )
    }
    return F.array_slice(R.cp($out), 0, InvoiceLineDetails.MAX_OPTIONS)
  }

  static async parents($list: any): Promise<any> {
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
    L4: for (const [k4, v4] of R.each($list)) {
      $i = k4
      $line = v4
      if (R.t(R.prop($line, 'id'))) {
        $byId = R.put($byId, [R.int(R.prop($line, 'id'))], R.cp($i))
      }
      if (F.filled(R.call($line, 'getAttribute', ['group']))) {
        $byGroup = R.put($byGroup, [R.s(R.call($line, 'getAttribute', ['group']))], R.cp($i))
      }
    }
    $parents = R.l()
    L5: for (const [k5, v5] of R.each($list)) {
      $i = k5
      $line = v5
      $p = null
      if (
        R.t(R.prop($line, 'parent_item_id')) &&
        R.at($byId, R.int(R.prop($line, 'parent_item_id'))) != null
      ) {
        $p = R.at($byId, R.int(R.prop($line, 'parent_item_id')))
      } else if (
        F.filled(await R.call($line, 'getAttribute', ['parent'])) &&
        R.at($byGroup, R.s(await R.call($line, 'getAttribute', ['parent']))) != null
      ) {
        $p = R.at($byGroup, R.s(await R.call($line, 'getAttribute', ['parent'])))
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

  static async prepLines($invoice: any): Promise<any> {
    let $out: any, $row: any, $line: any, $k: any, $details: any
    $out = R.l()
    L6: for (const [, v6] of R.each(
      await InvoiceLineDetails.rows(await R.prop($invoice, 'items'), InvoiceLineDetails.STAFF)
    )) {
      $row = v6
      $line = R.at($row, 'item')
      if (R.t(R.at($row, 'child'))) {
        $k = F.array_key_last(R.cp($out))
        if ($k != null) {
          $out = R.put(
            $out,
            [$k, 'addons', R.NEXT],
            R.m(
              ['key', 'line:' + R.s(R.prop($line, 'id'))],
              ['name', R.at($row, 'label')],
              ['qty', DocumentPaper.qty(R.prop($line, 'quantity'))],
              ['checked', null]
            )
          )
          continue L6
        }
      }
      $details = R.arr(R.prop($line, 'details') ?? R.l())
      $out = R.put(
        $out,
        [R.NEXT],
        R.m(
          ['key', 'line:' + R.s(R.prop($line, 'id'))],
          [
            'name',
            R.s(
              R.prop($line, 'addon_id') != null && R.prop($line, 'product_id') == null ? '+ ' : ''
            ) + R.s(R.at($row, 'label')),
          ],
          ['variant', null],
          ['qty', DocumentPaper.qty(R.prop($line, 'quantity'))],
          ['note', R.at($details, 'note') ?? null],
          ['note_label', F.__('ملاحظة المنتج')],
          ['checked', null],
          [
            'addons',
            F.array_map(
              ($a: any): any =>
                R.m(
                  ['key', null],
                  ['name', R.at($a, 'name')],
                  ['qty', R.at($a, 'qty')],
                  ['checked', null]
                ),
              R.at($row, 'included')
            ),
          ],
          ['components', R.l()],
          [
            'options',
            F.array_map(
              ($o: any): any =>
                R.m(
                  ['label', R.s(R.at($o, 'label'))],
                  ['value', R.s(R.at($o, 'value'))],
                  ['internal', R.t(R.at($o, 'internal') ?? false)]
                ),
              R.arr(R.at($details, 'options') ?? R.l())
            ),
          ]
        )
      )
    }
    return $out
  }

  static refuse($strict: any, $message: any): any {
    $strict = R.t($strict)
    $message = R.s($message)
    if (R.t($strict)) {
      R.raise(new RuntimeException($message))
    }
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
    L7: for (const [, v7] of R.each(R.arr(R.at($details, 'options') ?? R.l()))) {
      $o = v7
      $internal = R.t(R.at($o, 'internal') ?? false)
      if (R.t($internal) && !R.same($audience, InvoiceLineDetails.STAFF)) {
        continue L7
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

  static async rows($items: any, $audience: any = InvoiceLineDetails.CUSTOMER): Promise<any> {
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
    $parents = await InvoiceLineDetails.parents($list)
    $kids = R.l()
    L8: for (const [k8, v8] of R.each($parents)) {
      $child = k8
      $parent = v8
      $kids = R.put($kids, [$parent, R.NEXT], R.cp($child))
    }
    $rows = R.l()
    L9: for (const [k9, v9] of R.each($list)) {
      $i = k9
      $line = v9
      if (R.at($parents, $i) != null) {
        continue L9
      }
      $rows = R.put($rows, [R.NEXT], R.cp(InvoiceLineDetails.row($line, false, $audience)))
      L10: for (const [, v10] of R.each(R.at($kids, $i) ?? R.l())) {
        $j = v10
        $rows = R.put(
          $rows,
          [R.NEXT],
          R.cp(InvoiceLineDetails.row(R.at($list, $j), true, $audience))
        )
      }
    }
    return $rows
  }

  static rules(): any {
    return R.m(
      ['items.*.variant_id', R.l('nullable', 'integer')],
      ['items.*.note', R.l('nullable', 'string', 'max:500')],
      ['items.*.options', R.l('nullable', 'array', 'max:' + R.s(InvoiceLineDetails.MAX_OPTIONS))],
      ['items.*.options.*.label', R.l('nullable', 'string', 'max:60')],
      ['items.*.options.*.value', R.l('nullable', 'string', 'max:200')],
      ['items.*.addons', R.l('nullable', 'array', 'max:' + R.s(InvoiceLineDetails.MAX_ADDONS))],
      ['items.*.addons.*.addon_id', R.l('required', 'integer')],
      ['items.*.addons.*.quantity', R.l('nullable', 'numeric', 'gt:0', 'max:9999')],
      ['items.*.addons.*.included', R.l('nullable', 'boolean')]
    )
  }
}
R.register(InvoiceLineDetails)
