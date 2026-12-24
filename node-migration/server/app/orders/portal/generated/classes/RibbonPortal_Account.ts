// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { SalesRegister } from './SalesRegister.js'
import { Money } from '../../../../website/front/generated/classes/Money.js'
import { PointTransaction } from './PointTransaction.js'
import { Search } from '../../../../website/front/generated/classes/Search.js'
import { CustomerInvoice } from '../../../../website/front/generated/classes/CustomerInvoice.js'
import { SalesChannel } from './SalesChannel.js'
import { Loyalty } from './Loyalty.js'
import { Texts } from './Texts.js'
import { Customer } from '../../../../website/front/generated/classes/Customer.js'
import { CustomerPurchases } from './CustomerPurchases.js'
import { R, F, Carbon } from '../../runtime.js'

export class RibbonPortal_Account {
  static fqcn = 'App\\Support\\RibbonPortal\\Account'
  static get PAGE(): any {
    return R.once(this, 'PAGE', () => 10)
  }
  static get MAX(): any {
    return R.once(this, 'MAX', () => 50)
  }
  static get STATES(): any {
    return R.once(this, 'STATES', () =>
      R.m(
        [SalesRegister.PAID, 'paid'],
        [SalesRegister.PARTIAL, 'partial'],
        [SalesRegister.UNPAID, 'unpaid'],
        [SalesRegister.VOID, 'void']
      )
    )
  }
  customer: any
  lang: any

  constructor($customer: any, $lang: any) {
    $lang = R.s($lang)
    this.customer = $customer
    this.lang = $lang
  }

  day($raw: any): any {
    if ($raw != null) $raw = R.s($raw)
    return F.is_string($raw) &&
      R.t(F.preg_match('/^\\d{4}-\\d{2}-\\d{2}$/', $raw)) &&
      R.t(Carbon.hasFormat($raw, 'Y-m-d'))
      ? R.call(Carbon.createFromFormat('Y-m-d', $raw), 'startOfDay', [])
      : null
  }

  async money($value: any): Promise<any> {
    $value = R.num($value)
    return Money.format($value, await Money.of(R.int(R.prop(this.customer, 'business_id'))))
  }

  static move($p: any): any {
    let $key: any, $starts: any
    $key = R.s(R.prop($p, 'source_key'))
    $starts = ($s: any): any => {
      $s = R.s($s)
      return F.str_starts_with(R.s(R.prop($p, 'note')), $s)
    }
    return R.same(R.prop($p, 'type'), PointTransaction.ADJUST)
      ? 'adjusted'
      : R.t($starts('تصحيح فاتورة'))
        ? 'corrected'
        : R.prop($p, 'type') === 'redeem'
          ? R.t($starts('إلغاء فاتورة')) || R.t($starts('عكس نقاط'))
            ? 'reversed'
            : 'used'
          : F.str_starts_with($key, 'till-return:') ||
              F.str_contains($key, ':redeem:') ||
              R.t($starts('ردّ نقاط'))
            ? 'returned'
            : 'earned'
  }

  async points($offset: any = 0, $limit: any = RibbonPortal_Account.PAGE): Promise<any> {
    let $q: any, $used: any, $earned: any, $p: any, $n: any, _t1: any, $found: any
    $offset = R.int($offset)
    $limit = R.int($limit)
    $q = R.call(
      PointTransaction.query().where('business_id', R.prop(this.customer, 'business_id')),
      'where',
      ['customer_id', R.prop(this.customer, 'id')]
    )
    $earned = R.cp(($used = 0))
    L1: for (const [, v1] of R.each(
      await R.call(R.clone($q), 'get', [R.l('type', 'points', 'source_key', 'note')])
    )) {
      $p = v1
      $n = R.int(R.prop($p, 'points'))
      ;((_t1 = RibbonPortal_Account.move($p)),
        _t1 === 'earned' || _t1 === 'reversed' || _t1 === 'corrected'
          ? ($earned = R.add($earned, $n))
          : _t1 === 'used' || _t1 === 'returned'
            ? ($used = R.num($used) - R.num($n))
            : null)
    }
    $limit = F.max(1, F.min(RibbonPortal_Account.MAX, $limit))
    $found = await R.call(
      R.call(
        R.call(R.call(R.clone($q), 'latest', ['id']), 'offset', [F.max(0, $offset)]),
        'limit',
        [R.add($limit, 1)]
      ),
      'get',
      [R.l('id', 'type', 'points', 'balance_after', 'source_key', 'note', 'created_at')]
    )
    return R.m(
      ['balance', R.int(R.prop(this.customer, 'points'))],
      ['earned', F.max(0, R.cp($earned))],
      ['used', F.max(0, $used)],
      [
        'rows',
        R.call(
          R.call(
            R.call(R.call($found, 'take', [$limit]), 'map', [
              ($p: any): any =>
                R.m(
                  ['key', 'p-' + R.s(R.prop($p, 'id'))],
                  ['move', 'move.' + R.s(RibbonPortal_Account.move($p))],
                  ['points', R.int(R.prop($p, 'points'))],
                  ['after', R.int(R.prop($p, 'balance_after'))],
                  ['at', R.call(R.prop($p, 'created_at'), 'format', ['Y-m-d H:i'], true)]
                ),
            ]),
            'values',
            []
          ),
          'all',
          []
        ),
      ],
      ['more', R.cmp(await R.call($found, 'count', []), $limit) > 0]
    )
  }

  async purchases(
    $filter: any = R.l(),
    $offset: any = 0,
    $limit: any = RibbonPortal_Account.PAGE
  ): Promise<any> {
    let $bid: any,
      $q: any,
      $term: any,
      $like: any,
      $from: any,
      $to: any,
      $found: any,
      $rows: any,
      $covers: any
    $offset = R.int($offset)
    $limit = R.int($limit)
    $bid = R.int(R.prop(this.customer, 'business_id'))
    $q = await SalesRegister.forCustomer($bid, R.int(R.prop(this.customer, 'id')))
    $term = F.trim(F.str_replace(R.l('%', '_', '\\'), '', R.s(R.at($filter, 'q') ?? '')))
    if ($term !== '') {
      $like = Search.like()
      R.call($q, 'where', [
        ($w: any): any =>
          R.call(R.call($w, 'where', ['r.number', $like, '' + '%' + R.s($term) + '%']), 'orWhere', [
            'r.cover_number',
            $like,
            '' + '%' + R.s($term) + '%',
          ]),
      ])
    }
    if (R.t(($from = this.day(R.at($filter, 'from') ?? null)))) {
      R.call($q, 'where', ['r.sold_at', '>=', R.call($from, 'format', ['Y-m-d 00:00:00'])])
    }
    if (R.t(($to = this.day(R.at($filter, 'to') ?? null)))) {
      R.call($q, 'where', [
        'r.sold_at',
        '<',
        R.call(R.call($to, 'addDay', []), 'format', ['Y-m-d 00:00:00']),
      ])
    }
    $limit = F.max(1, F.min(RibbonPortal_Account.MAX, $limit))
    $found = await R.call(
      R.call(R.call(SalesRegister.sorted($q), 'offset', [F.max(0, $offset)]), 'limit', [
        R.add($limit, 1),
      ]),
      'get',
      []
    )
    $rows = R.call($found, 'take', [$limit])
    $covers = await R.call(
      R.call(
        R.call(
          R.call(CustomerInvoice.query().where('business_id', $bid), 'where', [
            'customer_id',
            R.prop(this.customer, 'id'),
          ]),
          'where',
          ['status', CustomerInvoice.ISSUED]
        ),
        'whereIn',
        [
          'id',
          R.call(
            R.call(
              await R.call(R.call($rows, 'where', ['kind', SalesRegister.ORDER]), 'pluck', [
                'cover_id',
              ]),
              'filter',
              []
            ),
            'all',
            []
          ),
        ]
      ),
      'pluck',
      ['number', 'id']
    )
    return R.m(
      [
        'rows',
        R.call(
          R.call(
            await R.call($rows, 'map', [
              async ($r: any) => await this.row($r, R.call($covers, 'all', [])),
            ]),
            'values',
            []
          ),
          'all',
          []
        ),
      ],
      ['more', R.cmp(await R.call($found, 'count', []), $limit) > 0]
    )
  }

  async row($r: any, $covers: any): Promise<any> {
    let $order: any, $at: any, $credited: any, $cover: any
    $order = R.same(R.prop($r, 'kind'), SalesRegister.ORDER)
    $at = R.t(R.prop($r, 'sold_at')) ? Carbon.parse(R.prop($r, 'sold_at')) : null
    $credited = F.round(R.num(R.prop($r, 'credited') ?? 0), 3)
    $cover =
      R.t($order) &&
      R.prop($r, 'cover_id') != null &&
      R.at($covers, R.int(R.prop($r, 'cover_id'))) != null
        ? R.int(R.prop($r, 'cover_id'))
        : null
    return R.m(
      ['key', R.s(R.prop($r, 'kind')) + '-' + R.s(R.int(R.prop($r, 'id')))],
      ['kind', R.prop($r, 'kind')],
      ['id', R.int(R.prop($r, 'id'))],
      ['number', R.s(R.prop($r, 'number'))],
      [
        'what',
        !R.t($order)
          ? 'kind.invoice'
          : R.same(R.prop($r, 'source'), SalesChannel.POS)
            ? 'kind.pos'
            : R.same(R.prop($r, 'source'), SalesChannel.WEBSITE)
              ? 'kind.website'
              : 'kind.order',
      ],
      ['date', R.call($at, 'format', ['Y-m-d'], true)],
      ['time', R.t($order) ? R.call($at, 'format', ['H:i'], true) : null],
      ['amount', await this.money(R.num(R.prop($r, 'amount')))],
      ['credited', R.cmp($credited, 0.0005) > 0 ? await this.money($credited) : null],
      ['state', R.at(RibbonPortal_Account.STATES, R.prop($r, 'pay_state')) ?? 'unpaid'],
      ['cover', $cover != null ? R.m(['id', $cover], ['number', R.s(R.at($covers, $cover))]) : null]
    )
  }

  async rules(): Promise<any> {
    let $r: any, $say: any, $n: any, $lines: any
    $r = await Loyalty.rules(R.int(R.prop(this.customer, 'business_id')))
    $say = ($key: any, $with: any = R.l()): any => {
      $key = R.s($key)
      return Texts.say(this.lang, $key, $with)
    }
    $n = ($v: any): any => {
      $v = R.num($v)
      return F.rtrim(F.rtrim(F.number_format($v, 3, '.', ''), '0'), '.')
    }
    if (!R.t(R.at($r, 'on'))) {
      return R.l($say('rule.off'))
    }
    $lines = R.l()
    if (R.cmp(R.at($r, 'earn_rate'), 0) > 0) {
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.cp(
          $say('rule.earn', R.m(['n', $n(R.at($r, 'earn_rate'))], ['amount', await this.money(1)]))
        )
      )
    }
    if (!R.t(R.at($r, 'redeem'))) {
      return R.m(R.spread($lines), [R.NEXT, $say('rule.noRedeem')])
    }
    $lines = R.put(
      $lines,
      [R.NEXT],
      R.cp(
        R.same(R.at($r, 'mode'), Loyalty.PERCENT)
          ? $say('rule.percent', R.m(['n', R.at($r, 'points')], ['p', $n(R.at($r, 'percent'))]))
          : $say(
              'rule.fixed',
              R.m(['n', R.at($r, 'points')], ['amount', await this.money(R.at($r, 'value'))])
            )
      )
    )
    if (R.cmp(R.at($r, 'min_points'), 0) > 0) {
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.cp($say('rule.minPoints', R.m(['n', R.at($r, 'min_points')])))
      )
    }
    if (R.cmp(R.at($r, 'min_invoice'), 0) > 0) {
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.cp($say('rule.minInvoice', R.m(['amount', await this.money(R.at($r, 'min_invoice'))])))
      )
    }
    if (R.at($r, 'max_pct') != null && R.cmp(R.at($r, 'max_pct'), 100) < 0) {
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.cp($say('rule.maxPct', R.m(['p', $n(R.at($r, 'max_pct'))])))
      )
    }
    if (R.at($r, 'max_amount') != null) {
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.cp($say('rule.maxAmount', R.m(['amount', await this.money(R.at($r, 'max_amount'))])))
      )
    }
    return R.m(R.spread($lines), [R.NEXT, $say('rule.where')])
  }

  async summary(): Promise<any> {
    let $c: any
    $c = await R.call(
      CustomerPurchases.apply(
        R.call(Customer.query().whereKey(R.prop(this.customer, 'id')), 'where', [
          'business_id',
          R.prop(this.customer, 'business_id'),
        ])
      ),
      'firstOrFail',
      []
    )
    return R.m(
      ['name', R.s(R.prop(this.customer, 'name'))],
      ['points', R.int(R.prop(this.customer, 'points'))],
      ['total', await this.money(CustomerPurchases.total($c))],
      ['count', CustomerPurchases.count($c)],
      ['last', R.at(CustomerPurchases.last($c), 'date') ?? null]
    )
  }
}
R.register(RibbonPortal_Account)
