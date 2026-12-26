// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { CustomerPaymentLink } from './CustomerPaymentLink.js'
import { PaymobSettings } from './PaymobSettings.js'
import { Permissions } from './Permissions.js'
import { PaymobRefunds } from './PaymobRefunds.js'
import { R, F } from '../../render/runtime.js'

export class PaymentLinks {
  static fqcn = 'App\\Support\\PaymentLinks'

  static async doubt($invoice: any): Promise<any> {
    let $failed: any
    $failed = await PaymentLinks.lastFailure($invoice)
    if (
      !R.t($failed) ||
      !R.t(R.at(R.prop($failed, 'meta') ?? R.l(), 'uncertain') ?? false) ||
      R.at(R.prop($failed, 'meta') ?? R.l(), 'replaced_by') != null
    ) {
      return null
    }
    return R.prop($failed, 'expires_at') == null ||
      R.t(R.call(R.prop($failed, 'expires_at'), 'isFuture', []))
      ? $failed
      : null
  }

  static async expireDue($businessId: any = null): Promise<any> {
    if ($businessId != null) $businessId = R.int($businessId)
    return await R.call(
      R.call(
        R.call(
          R.call(
            CustomerPaymentLink.query().where('status', CustomerPaymentLink.PENDING),
            'whereNotNull',
            ['expires_at']
          ),
          'where',
          ['expires_at', '<', F.now()]
        ),
        'when',
        [$businessId != null, ($q: any): any => R.call($q, 'where', ['business_id', $businessId])]
      ),
      'update',
      [R.m(['status', CustomerPaymentLink.EXPIRED], ['updated_at', F.now()])]
    )
  }

  static failureRow($failed: any): any {
    let $uncertain: any
    if (!R.t($failed)) {
      return null
    }
    $uncertain =
      R.t(R.at(R.prop($failed, 'meta') ?? R.l(), 'uncertain') ?? false) &&
      !(R.at(R.prop($failed, 'meta') ?? R.l(), 'replaced_by') != null)
    return R.m(
      ['error', R.prop($failed, 'error')],
      ['at', R.call(F.optional(R.prop($failed, 'created_at')), 'format', ['Y-m-d H:i'])],
      [
        'uncertain',
        R.t($uncertain) &&
          (R.prop($failed, 'expires_at') == null ||
            R.t(R.call(R.prop($failed, 'expires_at'), 'isFuture', []))),
      ],
      ['until', R.call(F.optional(R.prop($failed, 'expires_at')), 'format', ['Y-m-d H:i'])]
    )
  }

  static forInvoice(
    $invoice: any,
    $userId: any = null,
    $amount: any = null,
    $description: any = null,
    $replaceUncertain: any = false,
    $days: any = null
  ): any {
    if ($userId != null) $userId = R.int($userId)
    if ($amount != null) $amount = R.num($amount)
    if ($description != null) $description = R.s($description)
    $replaceUncertain = R.t($replaceUncertain)
    if ($days != null) $days = R.int($days)
    return F.payment_link($invoice)
  }

  static async gateway($businessId: any): Promise<any> {
    let $row: any
    $businessId = R.int($businessId)
    $row = await PaymobSettings.row($businessId)
    return R.call($row, 'linksReady', [], true) === true ? $row : null
  }

  static async lastFailure($invoice: any): Promise<any> {
    let $last: any
    $last = await R.call(
      R.call(
        R.call(
          CustomerPaymentLink.query().where('business_id', R.prop($invoice, 'business_id')),
          'where',
          ['customer_invoice_id', R.prop($invoice, 'id')]
        ),
        'latest',
        ['id']
      ),
      'first',
      []
    )
    return R.t($last) && R.same(R.prop($last, 'status'), CustomerPaymentLink.FAILED) ? $last : null
  }

  static async panel($businessId: any, $scope: any): Promise<any> {
    let $user: any, $query: any
    $businessId = R.int($businessId)
    await PaymentLinks.expireDue($businessId)
    $user = R.call(F.auth(), 'user', [])
    $query = R.call(
      R.call(
        R.call(
          R.call(CustomerPaymentLink.query().where('business_id', $businessId), 'where', [
            'status',
            '!=',
            CustomerPaymentLink.FAILED,
          ]),
          'with',
          [R.l('customer:id,name', 'invoice:id,number', 'payment:id,number')]
        ),
        'latest',
        ['id']
      ),
      'limit',
      [50]
    )
    await R.fn($scope)($query)
    return R.m(
      ['ready', await PaymentLinks.ready($businessId)],
      ['can', R.t(await R.call($user, 'may', [Permissions.PAYMENT_LINK_CREATE], true))],
      [
        'can_cancel',
        R.t(await R.call($user, 'may', [Permissions.CUSTOMER_PAYMENT_CREATE], true)) &&
          R.t(await R.call($user, 'allows', ['finance'], true)),
      ],
      [
        'settings_url',
        R.t((await R.call($user, 'allows', ['integrations'], true)) ?? false)
          ? F.route('admin.integrations.paymob')
          : null,
      ],
      [
        'links',
        R.call(
          await R.call(await R.call($query, 'get', []), 'map', [
            async ($l: any) => await PaymentLinks.row($l),
          ]),
          'all',
          []
        ),
      ]
    )
  }

  static async ready($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return (await PaymentLinks.gateway($businessId)) != null
  }

  static async row($link: any): Promise<any> {
    let $extra: any
    $extra = R.arr(R.at(R.prop($link, 'meta') ?? R.l(), 'extra_transactions') ?? R.l())
    return R.m(
      ['id', R.prop($link, 'id')],
      ['reference', R.prop($link, 'reference')],
      [
        'customer',
        R.m(
          ['id', R.prop($link, 'customer_id')],
          ['name', R.prop(await R.prop($link, 'customer'), 'name') ?? '—']
        ),
      ],
      [
        'invoice',
        R.t(await R.prop($link, 'invoice'))
          ? R.m(
              ['id', R.prop(await R.prop($link, 'invoice'), 'id')],
              ['number', R.prop(await R.prop($link, 'invoice'), 'number')]
            )
          : null,
      ],
      ['description', R.prop($link, 'description')],
      ['amount', R.num(R.prop($link, 'amount'))],
      ['currency', R.prop($link, 'currency')],
      ['status', R.prop($link, 'status')],
      ['is_live', R.t(R.prop($link, 'is_live'))],
      [
        'url',
        F.in_array(
          R.prop($link, 'status'),
          R.l(CustomerPaymentLink.PENDING, CustomerPaymentLink.PAID),
          true
        )
          ? R.prop($link, 'short_url')
          : null,
      ],
      ['created_at', R.call(F.optional(R.prop($link, 'created_at')), 'format', ['Y-m-d H:i'])],
      ['expires_at', R.call(F.optional(R.prop($link, 'expires_at')), 'format', ['Y-m-d H:i'])],
      ['paid_at', R.call(F.optional(R.prop($link, 'paid_at')), 'format', ['Y-m-d H:i'])],
      [
        'payment',
        R.t(await R.prop($link, 'payment'))
          ? R.m(
              ['id', R.prop(await R.prop($link, 'payment'), 'id')],
              ['number', R.prop(await R.prop($link, 'payment'), 'number')]
            )
          : null,
      ],
      [
        'error',
        R.same(R.prop($link, 'status'), CustomerPaymentLink.PAID) ? null : R.prop($link, 'error'),
      ],
      [
        'review',
        !R.same($extra, R.l()) ||
          R.t(PaymobRefunds.flagged(R.arr(R.prop($link, 'meta') ?? R.l()))) ||
          R.num(R.at(R.prop($link, 'meta') ?? R.l(), 'excess') ?? 0) > 0.0005,
      ]
    )
  }
}
R.register(PaymentLinks)
