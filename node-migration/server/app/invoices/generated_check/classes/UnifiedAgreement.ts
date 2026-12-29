// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { PlatformDocument } from './PlatformDocument.js'
import { Invoice } from './Invoice.js'
import { Billing } from './Billing.js'
import { AddonOrder } from './AddonOrder.js'
import { SignupRequestDocument } from './SignupRequestDocument.js'
import { SignupRequests } from './SignupRequests.js'
import { R, F } from '../../render/runtime.js'

export class UnifiedAgreement {
  static fqcn = 'App\\Support\\Agreements\\UnifiedAgreement'
  static get CONSENT_VERSION(): any {
    return R.once(this, 'CONSENT_VERSION', () => 'v1')
  }

  static async addendumOf($invoice: any): Promise<any> {
    let $doc: any, $ids: any
    $doc = await R.call(
      R.call(
        R.call(
          R.call(PlatformDocument.query().where('invoice_id', R.prop($invoice, 'id')), 'where', [
            'kind',
            PlatformDocument.KIND_ADDENDUM,
          ]),
          'where',
          ['status', '<>', PlatformDocument.CANCELLED]
        ),
        'latest',
        ['id']
      ),
      'first',
      []
    )
    if ($doc != null) {
      return $doc
    }
    $ids = R.call(
      R.call(
        R.call(
          await R.call(await UnifiedAgreement.newOrders($invoice), 'pluck', ['id']),
          'sort',
          []
        ),
        'values',
        []
      ),
      'all',
      []
    )
    return R.same($ids, R.l())
      ? null
      : await R.call(
          await R.call(
            R.call(
              R.call(
                R.call(
                  PlatformDocument.query().where(
                    'client_business_id',
                    R.prop($invoice, 'business_id')
                  ),
                  'where',
                  ['kind', PlatformDocument.KIND_ADDENDUM]
                ),
                'where',
                ['status', '<>', PlatformDocument.CANCELLED]
              ),
              'latest',
              ['id']
            ),
            'get',
            []
          ),
          'first',
          [
            ($d: any): any =>
              R.same(
                R.call(
                  R.call(
                    R.call(
                      R.call(F.collect(R.arr(R.prop($d, 'order_ids'))), 'map', [
                        ($i: any): any => R.int($i),
                      ]),
                      'sort',
                      []
                    ),
                    'values',
                    []
                  ),
                  'all',
                  []
                ),
                $ids
              ),
          ]
        )
  }

  static async addendumStale($doc: any): Promise<any> {
    let $invoice: any, $ids: any, $orders: any
    if (R.t(R.prop($doc, 'invoice_id'))) {
      $invoice = await Invoice.query().find(R.prop($doc, 'invoice_id'))
      if ($invoice == null || R.same(R.prop($invoice, 'status'), Billing.CANCELLED)) {
        return true
      }
    }
    $ids = F.array_map('intval', R.arr(R.prop($doc, 'order_ids')))
    if (R.same($ids, R.l())) {
      return (
        R.prop($doc, 'invoice_id') != null &&
        R.prop($doc, 'source_hash') != null &&
        !R.t(
          F.hash_equals(
            R.s(R.prop($doc, 'source_hash')),
            UnifiedAgreement.invoiceHash(await Invoice.query().find(R.prop($doc, 'invoice_id')))
          )
        )
      )
    }
    $orders = await R.call(
      R.call(await AddonOrder.query().whereIn('id', $ids), 'orderBy', ['id']),
      'get',
      []
    )
    return (
      !R.same(await R.call($orders, 'count', []), await F.count($ids)) ||
      R.t(R.call($orders, 'contains', [($o: any): any => R.prop($o, 'status') === 'cancelled'])) ||
      (R.prop($doc, 'source_hash') != null &&
        !R.t(
          F.hash_equals(
            R.s(R.prop($doc, 'source_hash')),
            UnifiedAgreement.ordersHash(R.call($orders, 'all', []))
          )
        ))
    )
  }

  static async cancelIfSuperseded($doc: any): Promise<any> {
    if (!R.t(await UnifiedAgreement.superseded($doc))) {
      return false
    }
    await R.call(
      R.call(PlatformDocument.query().whereKey(R.prop($doc, 'id')), 'where', [
        'status',
        PlatformDocument.SENT,
      ]),
      'update',
      [
        R.m(
          ['status', PlatformDocument.CANCELLED],
          ['cancelled_at', F.now()],
          ['cancel_reason', 'superseded'],
          ['updated_at', F.now()]
        ),
      ]
    )
    await R.call($doc, 'refresh', [])
    return R.same(R.prop($doc, 'status'), PlatformDocument.CANCELLED)
  }

  static async consent($lang: any): Promise<any> {
    $lang = R.s($lang)
    return await UnifiedAgreement.inLanguage($lang === 'en' ? 'en' : 'ar', (): any =>
      F.__(
        'أقرّ بأنني مخوَّلٌ بالتوقيع عن الشركة، وأنني قرأت هذه الاتفاقية كاملةً — الباقة والخدمات والأسعار والمدّة وكلّ الشروط — وأوافق عليها، وأن رسم توقيعي هنا وضغطي «إرسال التوقيع» توقيعٌ مني على هذه الاتفاقية.'
      )
    )
  }

  static async inLanguage($lang: any, $fn: any): Promise<any> {
    let $was: any
    $lang = R.s($lang)
    $was = R.call(F.app(), 'getLocale', [])
    R.call(F.app(), 'setLocale', [$lang === 'en' ? 'en' : 'ar'])
    try {
      return await R.fn($fn)()
    } finally {
      R.call(F.app(), 'setLocale', [$was])
    }
  }

  static invoiceHash($invoice: any): any {
    return $invoice == null
      ? ''
      : F.hash(
          'sha256',
          F.json_encode(
            R.l(
              R.prop($invoice, 'id'),
              R.s(R.prop($invoice, 'amount')),
              R.int(R.prop($invoice, 'plan_id')),
              R.arr(R.at(R.at(R.prop($invoice, 'paper'), 'quote'), 'lines') ?? R.l()),
              R.at(R.at(R.prop($invoice, 'paper'), 'quote'), 'cycle') ?? null
            )
          )
        )
  }

  static async newOrders($invoice: any): Promise<any> {
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(AddonOrder.query().with('addon'), 'where', [
              'invoice_id',
              R.prop($invoice, 'id'),
            ]),
            'where',
            ['kind', 'new']
          ),
          'where',
          ['status', '<>', 'cancelled']
        ),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
  }

  static ordersHash($orders: any): any {
    $orders = R.cp($orders)
    F.usort($orders, ($a: any, $b: any): any => R.cmp(R.prop($a, 'id'), R.prop($b, 'id')))
    return F.hash(
      'sha256',
      F.json_encode(
        F.array_map(
          ($o: any): any =>
            R.l(
              R.prop($o, 'id'),
              R.s(R.prop($o, 'amount')),
              R.prop($o, 'cycle'),
              R.int(R.prop($o, 'quantity'))
            ),
          R.cp($orders)
        )
      )
    )
  }

  static async superseded($doc: any): Promise<any> {
    let $source: any
    if (R.same(R.prop($doc, 'status'), PlatformDocument.SIGNED)) {
      return false
    }
    if (R.same(R.prop($doc, 'kind'), PlatformDocument.KIND_ADDENDUM)) {
      return await UnifiedAgreement.addendumStale($doc)
    }
    if (
      !R.same(R.prop($doc, 'kind'), PlatformDocument.KIND_AGREEMENT) ||
      !R.t(R.prop($doc, 'signup_document_id'))
    ) {
      return false
    }
    $source = await R.call(SignupRequestDocument.query().with('request'), 'find', [
      R.prop($doc, 'signup_document_id'),
    ])
    return (
      $source == null ||
      !R.t(R.prop($source, 'is_current')) ||
      R.prop($source, 'status') !== 'issued' ||
      R.prop(await R.prop($source, 'request'), 'document_status') !== 'issued' ||
      R.same(R.prop(await R.prop($source, 'request'), 'status'), SignupRequests.CANCELLED) ||
      (R.prop($doc, 'source_hash') != null &&
        !R.same(R.prop($source, 'snapshot_hash'), R.prop($doc, 'source_hash')))
    )
  }
}
R.register(UnifiedAgreement)
