// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Controller } from '../../../invoices/generated/classes/Controller.js'
import { Demo } from './Demo.js'
import { Order } from './Order.js'
import { BoutiqueDues } from './BoutiqueDues.js'
import { OrderItem } from './OrderItem.js'
import { BoutiqueSettlement } from '../../../invoices/generated/classes/BoutiqueSettlement.js'
import { BoutiqueReturns } from './BoutiqueReturns.js'
import { BoutiqueReturn } from '../../../invoices/generated/classes/BoutiqueReturn.js'
import { OrderStatus } from './OrderStatus.js'
import { Branch } from '../../../invoices/generated/classes/Branch.js'
import { BranchGoogle } from '../../../invoices/generated/classes/BranchGoogle.js'
import { PdfController } from '../../../invoices/generated/classes/PdfController.js'
import { NotesAndEdits } from './NotesAndEdits.js'
import { Business } from '../../../invoices/generated/classes/Business.js'
import { ShopIdentity } from '../../../invoices/generated/classes/ShopIdentity.js'
import { BoutiqueAccess } from './BoutiqueAccess.js'
import { CollectOnDelivery } from './CollectOnDelivery.js'
import { DeliveryPaper } from '../../../invoices/generated/classes/DeliveryPaper.js'
import { OrderNotice } from './OrderNotice.js'
import { ReviewInvite } from '../../../invoices/generated/classes/ReviewInvite.js'
import { R, F, Carbon, Inertia } from '../../render/runtime.js'

export class PageController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\PageController'

  async boutiquePieces($number: any): Promise<any> {
    let $bid: any, $order: any
    $number = R.s($number)
    $bid = R.int(R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid()))
    $order = await R.call(
      R.call(Order.query().where('business_id', $bid), 'where', ['number', $number]),
      'first',
      []
    )
    return R.t($order) && R.t(await BoutiqueDues.reachableFor($order))
      ? await BoutiqueDues.piecesOf($order)
      : R.l()
  }

  async boutiqueReturns($number: any): Promise<any> {
    let $order: any, $sheets: any, $ask: any
    $number = R.s($number)
    $order = await R.call(
      R.call(Order.query().where('business_id', await Demo.bid()), 'where', ['number', $number]),
      'first',
      []
    )
    if (!R.t($order)) {
      return R.m(
        ['lines', R.l()],
        ['unsettled', R.l()],
        ['maybe_left', R.l()],
        ['awaiting', R.l()],
        ['unchecked', R.l()]
      )
    }
    $sheets = await R.call(
      R.call(
        BoutiqueSettlement.query().where('business_id', R.prop($order, 'business_id')),
        'whereIn',
        [
          'id',
          R.call(
            R.call(OrderItem.query().where('order_id', R.prop($order, 'id')), 'whereNotNull', [
              'boutique_settlement_id',
            ]),
            'select',
            ['boutique_settlement_id']
          ),
        ]
      ),
      'pluck',
      ['number', 'id']
    )
    $ask = await BoutiqueReturns.cancelQuestion($order, R.call(F.auth(), 'user', []))
    return R.m(
      ['lines', R.at($ask, 'lines')],
      ['unsettled', R.at($ask, 'unsettled')],
      ['maybe_left', R.at($ask, 'maybe_left')],
      [
        'awaiting',
        R.call(
          R.call(
            R.call(
              await R.call(
                R.call(
                  R.call(
                    R.call(
                      BoutiqueReturn.query().where('business_id', R.prop($order, 'business_id')),
                      'where',
                      ['order_id', R.prop($order, 'id')]
                    ),
                    'where',
                    ['status', BoutiqueReturn.AWAITING]
                  ),
                  'orderBy',
                  ['id']
                ),
                'get',
                []
              ),
              'map',
              [
                ($n: any): any =>
                  R.m(
                    ['id', R.prop($n, 'id')],
                    ['name', R.prop($n, 'name')],
                    ['quantity', R.int(R.prop($n, 'quantity'))],
                    ['sheet', R.at($sheets, R.prop($n, 'boutique_settlement_id')) ?? null]
                  ),
              ]
            ),
            'values',
            []
          ),
          'all',
          []
        ),
      ],
      [
        'unchecked',
        R.call(
          R.call(
            R.call(await BoutiqueReturns.uncheckedOf($order), 'map', [
              ($c: any): any =>
                R.m(
                  ['id', R.prop($c, 'id')],
                  ['name', R.prop($c, 'name')],
                  ['quantity', R.int(R.prop($c, 'quantity'))]
                ),
            ]),
            'values',
            []
          ),
          'all',
          []
        ),
      ]
    )
  }

  async googleReviewState($number: any): Promise<any> {
    let $order: any, $delivered: any, $branch: any, $linked: any
    $number = R.s($number)
    $order = await R.call(
      R.call(
        R.call(Order.query().where('business_id', await Demo.bid()), 'where', ['is_held', false]),
        'where',
        ['number', $number]
      ),
      'first',
      []
    )
    if (!R.t($order)) {
      return R.m(['show', false], ['reason', null], ['requestedAt', null])
    }
    $delivered = OrderStatus.fulfilled(R.prop($order, 'status'))
    $branch = R.t(R.prop($order, 'branch_id'))
      ? await R.call(Branch.query().where('business_id', await Demo.bid()), 'find', [
          R.prop($order, 'branch_id'),
        ])
      : null
    $linked = $branch != null && (await BranchGoogle.for($branch)) != null
    return R.m(
      ['show', R.t($delivered) && R.t($linked)],
      [
        'reason',
        R.t($delivered) && !R.t($linked) ? F.__('اربط فرع هذا الطلب بخرائط Google أوّلًا.') : null,
      ],
      [
        'requestedAt',
        R.call(F.optional(R.prop($order, 'review_request_sent_at')), 'toIso8601String', []),
      ]
    )
  }

  async invoiceEditState($number: any): Promise<any> {
    let $order: any, $soldOn: any
    $number = R.s($number)
    if (!R.t(await R.call(R.call(F.auth(), 'user', []), 'may', ['order.edit'], true))) {
      return R.m(['can', false], ['reason', null])
    }
    $order = await R.call(
      R.call(
        await R.call(
          R.call(Order.query().where('business_id', await Demo.bid()), 'where', ['is_held', false]),
          'when',
          [
            await Demo.currentBranchId(),
            async ($w: any) => R.call($w, 'where', ['branch_id', await Demo.currentBranchId()]),
          ]
        ),
        'where',
        ['number', $number]
      ),
      'first',
      []
    )
    $soldOn = R.prop($order, 'ordered_at') ?? R.prop($order, 'created_at')
    if (!R.t($soldOn)) {
      return R.m(['can', false], ['reason', null])
    }
    if (R.same(R.prop($order, 'status'), Order.CANCELLED)) {
      return R.m(['can', false], ['reason', F.__('الفاتورة ملغاة — لا تُعدَّل.')])
    }
    return R.t(R.call(Carbon.parse($soldOn), 'isSameDay', [F.now()]))
      ? R.m(['can', true], ['reason', null])
      : R.m(['can', false], ['reason', F.__('تعديل الفاتورة — انتهى يومها')])
  }

  async orderOtherBranch($number: any): Promise<any> {
    let $here: any, $order: any, $branch: any
    $number = R.s($number)
    $here = await Demo.currentBranchId()
    if (!R.t($here)) {
      return null
    }
    $order = await R.call(
      R.call(
        R.call(Order.query().where('business_id', await Demo.bid()), 'where', ['is_held', false]),
        'where',
        ['number', $number]
      ),
      'first',
      []
    )
    if (
      !R.t($order) ||
      R.same(R.int(R.prop($order, 'branch_id')), R.int($here)) ||
      !R.t(R.prop($order, 'branch_id'))
    ) {
      return null
    }
    $branch = await R.call(Branch.query().where('business_id', await Demo.bid()), 'find', [
      R.prop($order, 'branch_id'),
    ])
    return R.t($branch)
      ? R.m(['id', R.int(R.prop($branch, 'id'))], ['name', R.s(R.prop($branch, 'name'))])
      : null
  }

  async orderPaper($number: any): Promise<any> {
    let $order: any, $paper: any
    $number = R.s($number)
    $order = await R.call(
      R.call(
        R.call(Order.query().where('business_id', await Demo.bid()), 'where', ['number', $number]),
        'with',
        ['items']
      ),
      'first',
      []
    )
    if (!R.t($order)) {
      return null
    }
    $paper = await PdfController.saleHtml(R.int(await Demo.bid()), $order)
    return R.m(['html', R.at($paper, 'html')], ['size', R.at($paper, 'paper')])
  }

  async ordersShow($number: any): Promise<any> {
    let $order: any, $invoiceEdit: any, $model: any, $cod: any
    $number = R.s($number)
    $order = await Demo.orderDetails($number)
    F.abort_if(!R.t($order), 404)
    $invoiceEdit = await this.invoiceEditState($number)
    return Inertia.render(
      'Admin/Orders/Show',
      R.m(
        ['order', $order],
        [
          'lineEdit',
          await NotesAndEdits.screen(
            await Demo.bid(),
            R.t(await R.call(R.call(F.auth(), 'user', []), 'may', ['order.edit'], true)),
            R.at($invoiceEdit, 'can'),
            R.same(R.at($order, 'status') ?? null, Order.CANCELLED),
            R.at($order, 'channel') ?? null
          ),
        ],
        [
          'taxInvoice',
          R.m(
            ['registered', R.at(await Demo.vatSettings(), 'number') !== ''],
            ['ready', ShopIdentity.confirmed(await Business.query().find(await Demo.bid()))]
          ),
        ],
        [
          'boutiquePieces',
          await BoutiqueAccess.pieces(
            await this.boutiquePieces($number),
            R.call(F.auth(), 'user', [])
          ),
        ],
        ['boutiqueReturns', await this.boutiqueReturns($number)],
        ['googleReview', await this.googleReviewState($number)],
        ['storeReview', await this.reviewInviteState($number)],
        [
          'collectOnDelivery',
          ($cod = await CollectOnDelivery.offer(
            ($model = await R.call(
              R.call(
                R.call(Order.query().where('business_id', await Demo.bid()), 'where', [
                  'is_held',
                  false,
                ]),
                'where',
                ['number', $number]
              ),
              'first',
              []
            )),
            R.at($order, 'pay_state') ?? null,
            R.call(F.auth(), 'user', [])
          )) == null
            ? null
            : R.add($cod, await CollectOnDelivery.options(R.int(R.prop($model, 'business_id')))),
        ],
        [
          'deliveryNote',
          await DeliveryPaper.paperFor(
            await R.call(
              R.call(Order.query().where('business_id', await Demo.bid()), 'where', [
                'number',
                $number,
              ]),
              'first',
              []
            )
          ),
        ],
        [
          'statusNotice',
          await OrderNotice.state(
            await R.call(
              R.call(
                R.call(Order.query().where('business_id', await Demo.bid()), 'where', [
                  'is_held',
                  false,
                ]),
                'where',
                ['number', $number]
              ),
              'first',
              []
            )
          ),
        ],
        ['paper', await this.orderPaper($number)],
        ['invoiceEdit', $invoiceEdit],
        ['otherBranch', await this.orderOtherBranch($number)]
      )
    )
  }

  async reviewInviteState($number: any): Promise<any> {
    let $order: any, $written: any
    $number = R.s($number)
    $order = await R.call(
      R.call(
        R.call(Order.query().where('business_id', await Demo.bid()), 'where', ['is_held', false]),
        'where',
        ['number', $number]
      ),
      'first',
      []
    )
    $written = await ReviewInvite.written($order)
    return R.m(
      ['show', R.t(ReviewInvite.eligible($order)) && !R.t($written)],
      ['reason', R.t($written) ? F.__('وصل رأيه — في تقييمات العملاء') : null],
      ['written', $written]
    )
  }
}
R.register(PageController)
