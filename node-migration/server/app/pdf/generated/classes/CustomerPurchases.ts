// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Order } from './Order.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { R, DB } from '../../runtime/index.js'

export class CustomerPurchases {
  static fqcn = 'App\\Support\\CustomerPurchases'

  static apply($customers: any): any {
    let $sub: any,
      _t1: any,
      $oCount: any,
      $oCountB: any,
      _t2: any,
      $iCount: any,
      $iCountB: any,
      _t3: any,
      $oSum: any,
      $oSumB: any,
      _t4: any,
      $iSum: any,
      $iSumB: any,
      _t5: any,
      $nSum: any,
      $nSumB: any,
      _t6: any,
      $dSum: any,
      $dSumB: any,
      _t7: any,
      $oLast: any,
      $oLastB: any,
      _t8: any,
      $iLast: any,
      $iLastB: any,
      $lastOrder: any,
      $lastInvoice: any
    if (R.prop(R.call($customers, 'getQuery', []), 'columns') == null) {
      R.call($customers, 'select', ['customers.*'])
    }
    $sub = ($q: any): any =>
      R.l('(' + R.s(R.call($q, 'toSql', [])) + ')', R.call($q, 'getBindings', []))
    ;((_t1 = $sub(R.call(CustomerPurchases.orders(), 'selectRaw', ['COUNT(*)']))),
      ($oCount = R.at(_t1, 0)),
      ($oCountB = R.at(_t1, 1)),
      _t1)
    ;((_t2 = $sub(R.call(CustomerPurchases.invoices(), 'selectRaw', ['COUNT(*)']))),
      ($iCount = R.at(_t2, 0)),
      ($iCountB = R.at(_t2, 1)),
      _t2)
    ;((_t3 = $sub(
      R.call(CustomerPurchases.orders(), 'selectRaw', ['COALESCE(SUM(orders.total), 0)'])
    )),
      ($oSum = R.at(_t3, 0)),
      ($oSumB = R.at(_t3, 1)),
      _t3)
    ;((_t4 = $sub(
      R.call(CustomerPurchases.invoices(), 'selectRaw', ['COALESCE(SUM(pi.total), 0)'])
    )),
      ($iSum = R.at(_t4, 0)),
      ($iSumB = R.at(_t4, 1)),
      _t4)
    ;((_t5 = $sub(
      R.call(CustomerPurchases.credits(), 'selectRaw', ['COALESCE(SUM(pn.amount), 0)'])
    )),
      ($nSum = R.at(_t5, 0)),
      ($nSumB = R.at(_t5, 1)),
      _t5)
    ;((_t6 = $sub(
      R.call(CustomerPurchases.debits(), 'selectRaw', ['COALESCE(SUM(pd.amount), 0)'])
    )),
      ($dSum = R.at(_t6, 0)),
      ($dSumB = R.at(_t6, 1)),
      _t6)
    ;((_t7 = $sub(R.call(CustomerPurchases.orders(), 'selectRaw', ['MAX(orders.ordered_at)']))),
      ($oLast = R.at(_t7, 0)),
      ($oLastB = R.at(_t7, 1)),
      _t7)
    ;((_t8 = $sub(
      R.call(CustomerPurchases.invoices(), 'selectRaw', [
        'MAX(' + R.s(CustomerPurchases.invoiceMoment()) + ')',
      ])
    )),
      ($iLast = R.at(_t8, 0)),
      ($iLastB = R.at(_t8, 1)),
      _t8)
    $lastOrder = ($column: any): any => {
      $column = R.s($column)
      return R.call(
        R.call(
          R.call(
            R.call(CustomerPurchases.orders(), 'select', ['' + 'orders.' + R.s($column)]),
            'orderByDesc',
            ['orders.ordered_at']
          ),
          'orderByDesc',
          ['orders.id']
        ),
        'limit',
        [1]
      )
    }
    $lastInvoice = ($column: any): any => {
      $column = R.s($column)
      return R.call(
        R.call(
          R.call(
            R.call(CustomerPurchases.invoices(), 'select', ['' + 'pi.' + R.s($column)]),
            'orderByDesc',
            ['pi.issued_at']
          ),
          'orderByDesc',
          ['pi.id']
        ),
        'limit',
        [1]
      )
    }
    return R.call(
      R.call(
        R.call(
          R.call($customers, 'selectRaw', [
            '' + '(' + R.s($oCount) + ' + ' + R.s($iCount) + ') as purchases_count',
            R.m(R.spread($oCountB), R.spread($iCountB)),
          ]),
          'selectRaw',
          [
            '' +
              '(' +
              R.s($oSum) +
              ' + ' +
              R.s($iSum) +
              ' - ' +
              R.s($nSum) +
              ' + ' +
              R.s($dSum) +
              ') as purchases_total',
            R.m(R.spread($oSumB), R.spread($iSumB), R.spread($nSumB), R.spread($dSumB)),
          ]
        ),
        'selectRaw',
        [
          '' +
            'CASE WHEN ' +
            R.s($iLast) +
            ' IS NULL THEN ' +
            R.s($oLast) +
            ' WHEN ' +
            R.s($oLast) +
            ' IS NULL THEN ' +
            R.s($iLast) +
            ('' +
              ' WHEN ' +
              R.s($iLast) +
              ' >= ' +
              R.s($oLast) +
              ' THEN ' +
              R.s($iLast) +
              ' ELSE ' +
              R.s($oLast) +
              ' END as last_purchase_at'),
          R.m(
            R.spread($iLastB),
            R.spread($oLastB),
            R.spread($oLastB),
            R.spread($iLastB),
            R.spread($iLastB),
            R.spread($oLastB),
            R.spread($iLastB),
            R.spread($oLastB)
          ),
        ]
      ),
      'addSelect',
      [
        R.m(
          ['last_order_id', $lastOrder('id')],
          ['last_order_number', $lastOrder('number')],
          ['last_order_total', $lastOrder('total')],
          ['last_order_at', $lastOrder('ordered_at')],
          ['last_invoice_id', $lastInvoice('id')],
          ['last_invoice_number', $lastInvoice('number')],
          ['last_invoice_amount', $lastInvoice('total')],
          ['last_invoice_on', $lastInvoice('issued_at')]
        ),
      ]
    )
  }

  static credits(): any {
    return R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(DB.table('customer_credit_notes as pn'), 'join', [
                'customer_invoices as pni',
                'pni.id',
                '=',
                'pn.customer_invoice_id',
              ]),
              'where',
              ['pni.status', CustomerInvoice.ISSUED]
            ),
            'where',
            ['pn.source', CustomerInvoices.NOTE_MANUAL]
          ),
          'whereNotExists',
          [
            ($q: any): any =>
              R.call(
                R.call(
                  R.call(
                    R.call(R.call($q, 'selectRaw', ['1']), 'from', [
                      'customer_credit_note_orders as pcn',
                    ]),
                    'join',
                    ['orders as pco', 'pco.id', '=', 'pcn.order_id']
                  ),
                  'whereColumn',
                  ['pcn.customer_credit_note_id', 'pn.id']
                ),
                'where',
                ['pco.status', Order.CANCELLED]
              ),
          ]
        ),
        'whereColumn',
        ['pni.customer_id', 'customers.id']
      ),
      'whereColumn',
      ['pni.business_id', 'customers.business_id']
    )
  }

  static debits(): any {
    return R.call(
      R.call(
        R.call(
          R.call(DB.table('customer_debit_notes as pd'), 'join', [
            'customer_invoices as pdi',
            'pdi.id',
            '=',
            'pd.customer_invoice_id',
          ]),
          'where',
          ['pdi.status', CustomerInvoice.ISSUED]
        ),
        'whereColumn',
        ['pdi.customer_id', 'customers.id']
      ),
      'whereColumn',
      ['pdi.business_id', 'customers.business_id']
    )
  }

  static invoiceMoment(): any {
    return R.call(DB.connection(), 'getDriverName', []) === 'pgsql'
      ? 'CAST(pi.issued_at AS timestamp)'
      : 'pi.issued_at'
  }

  static invoices(): any {
    return R.call(
      R.call(
        R.call(
          R.call(DB.table('customer_invoices as pi'), 'where', [
            'pi.status',
            CustomerInvoice.ISSUED,
          ]),
          'whereColumn',
          ['pi.customer_id', 'customers.id']
        ),
        'whereColumn',
        ['pi.business_id', 'customers.business_id']
      ),
      'whereNotExists',
      [
        ($q: any): any =>
          R.call(
            R.call(R.call($q, 'selectRaw', ['1']), 'from', ['customer_invoice_orders as pl']),
            'whereColumn',
            ['pl.customer_invoice_id', 'pi.id']
          ),
      ]
    )
  }

  static orders(): any {
    return R.call(
      R.call(
        R.call(R.call(Order.query(), 'sold', []), 'whereColumn', [
          'orders.customer_id',
          'customers.id',
        ]),
        'whereColumn',
        ['orders.business_id', 'customers.business_id']
      ),
      'toBase',
      []
    )
  }
}
R.register(CustomerPurchases)
