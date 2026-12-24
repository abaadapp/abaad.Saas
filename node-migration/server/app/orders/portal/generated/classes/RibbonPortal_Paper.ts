// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Order } from '../../../../website/front/generated/classes/Order.js'
import { CustomerInvoice } from '../../../../website/front/generated/classes/CustomerInvoice.js'
import { R } from '../../runtime.js'

export class RibbonPortal_Paper {
  static fqcn = 'App\\Support\\RibbonPortal\\Paper'

  static async find($customer: any, $kind: any, $id: any): Promise<any> {
    let _t1: any
    $kind = R.s($kind)
    $id = R.int($id)
    return (
      (_t1 = $kind),
      _t1 === 'order'
        ? await R.call(
            R.call(
              R.call(
                R.call(
                  Order.query().where('business_id', R.prop($customer, 'business_id')),
                  'where',
                  ['customer_id', R.prop($customer, 'id')]
                ),
                'where',
                ['is_held', false]
              ),
              'with',
              ['items']
            ),
            'find',
            [$id]
          )
        : _t1 === 'invoice'
          ? await R.call(
              R.call(
                R.call(
                  R.call(
                    CustomerInvoice.query().where('business_id', R.prop($customer, 'business_id')),
                    'where',
                    ['customer_id', R.prop($customer, 'id')]
                  ),
                  'where',
                  ['status', '!=', CustomerInvoice.DRAFT]
                ),
                'with',
                ['items']
              ),
              'find',
              [$id]
            )
          : null
    )
  }

  static number($document: any): any {
    return R.s(R.prop($document, 'number'))
  }
}
R.register(RibbonPortal_Paper)
