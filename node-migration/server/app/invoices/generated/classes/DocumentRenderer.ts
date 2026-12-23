// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { CustomerInvoice } from './CustomerInvoice.js'
import { Customer } from './Customer.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { BankAccount } from './BankAccount.js'
import { CustomerInvoiceController } from './CustomerInvoiceController.js'
import { InvoiceBranding } from './InvoiceBranding.js'
import { DocumentTemplates } from './DocumentTemplates.js'
import { Business } from './Business.js'
import { Version } from './Version.js'
import { PaperSize } from './PaperSize.js'
import { Branding } from './Branding.js'
import { DeliveryPaper } from './DeliveryPaper.js'
import { Snapshot } from './Snapshot.js'
import { DocumentPaper } from './DocumentPaper.js'
import { Paper } from './Paper.js'
import { PublicDocument } from './PublicDocument.js'
import { Digits } from './Digits.js'
import { Order } from './Order.js'
import { PurchaseOrder } from './PurchaseOrder.js'
import { GoodsReceiptNote } from './GoodsReceiptNote.js'
import { SupplierInvoice } from './SupplierInvoice.js'
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { CustomerPayment } from './CustomerPayment.js'
import { Money } from './Money.js'
import { OrderItem } from './OrderItem.js'
import { Domains } from './Domains.js'
import { R, F } from '../../render/runtime.js'
import { Pdf } from '../../../pdf/native/pdf.js'

export class DocumentRenderer {
  static fqcn = 'App\\Support\\DocumentRenderer'

  static async customerInvoice($businessId: any, $override: any = null): Promise<any> {
    let $invoice: any
    $businessId = R.int($businessId)
    $invoice =
      (await R.call(
        R.call(
          R.call(CustomerInvoice.query().where('business_id', $businessId), 'with', [
            'items',
            'customer',
          ]),
          'latest',
          ['id']
        ),
        'first',
        []
      )) ??
      (await CustomerInvoices.draft(
        $businessId,
        await R.call(Customer.query().where('business_id', $businessId), 'first', []),
        R.m(
          ['issued_at', R.call(F.now(), 'toDateString', [])],
          ['payment_terms_days', 30],
          ['notes', F.__('يُرجى السداد قبل تاريخ الاستحقاق.')]
        ),
        R.l(
          R.m(
            ['description', F.__('بند تجريبي')],
            ['quantity', 2],
            ['unit_price', 75],
            ['discount', 0]
          )
        )
      ))
    return await InvoiceBranding.render(
      $businessId,
      null,
      async () =>
        await R.call(
          await CustomerInvoiceController.paper(
            $businessId,
            $invoice,
            R.t(R.prop($invoice, 'exists')) ? await R.call($invoice, 'paidTotal', []) : 0,
            R.t(R.prop($invoice, 'exists'))
              ? await R.call($invoice, 'outstanding', [])
              : R.num(R.prop($invoice, 'total')),
            await R.call(
              R.call(BankAccount.query().where('business_id', $businessId), 'orderBy', ['id']),
              'first',
              []
            ),
            $override
          ),
          'render',
          []
        )
    )
  }

  static async customerInvoiceStrip($businessId: any, $paper: any, $width: any): Promise<any> {
    let $tpl: any, $business: any
    $businessId = R.int($businessId)
    $width = R.int($width)
    $tpl = await DocumentTemplates.settings($businessId, 'sale')
    $business = await Business.query().find($businessId)
    return await DocumentRenderer.html(
      F.view(
        R.s(Version.views(null)) + '.customer-invoice-thermal',
        R.m(
          ['doc', $paper],
          ['paper', R.cmp($width, 60) <= 0 ? PaperSize.T58 : PaperSize.T80],
          ['width', $width],
          [
            'tokens',
            await Branding.tokens(
              $businessId,
              DocumentRenderer.scale(R.s(R.at($tpl, 'font') ?? ''))
            ),
          ],
          [
            'shop',
            R.m(
              ['name', R.prop($business, 'name') ?? null],
              ['phone', R.prop($business, 'phone') ?? null]
            ),
          ],
          [
            'logo',
            R.t(R.at($tpl, 'show_logo') ?? true) ? await InvoiceBranding.logo($businessId) : null,
          ]
        )
      )
    )
  }

  static async deliveryStrip(
    $businessId: any,
    $order: any,
    $width: any,
    $labels: any = R.l()
  ): Promise<any> {
    let $tpl: any, $business: any
    $businessId = R.int($businessId)
    $width = R.int($width)
    $tpl = await DocumentTemplates.settings($businessId, 'delivery')
    $business = await R.prop($order, 'business')
    return await DocumentRenderer.html(
      F.view(
        R.s(Version.views(null)) + '.delivery-thermal',
        R.m(
          [
            'note',
            R.add(
              F.array_intersect_key($labels, F.array_flip(R.l('number_label', 'date_label'))),
              await DeliveryPaper.forRecipient($order)
            ),
          ],
          ['tpl', $tpl],
          ['paper', R.cmp($width, 60) <= 0 ? PaperSize.T58 : PaperSize.T80],
          ['width', $width],
          [
            'tokens',
            await Branding.tokens($businessId, DocumentRenderer.scale(R.s(R.at($tpl, 'font')))),
          ],
          [
            'shop',
            R.add(
              F.array_filter(Snapshot.seller(await Snapshot.of($order, $businessId))),
              R.m(
                ['name', R.prop($business, 'name') ?? null],
                ['phone', R.prop($business, 'phone') ?? null]
              )
            ),
          ],
          [
            'logo',
            R.t(R.at($tpl, 'show_logo') ?? true) ? await InvoiceBranding.logo($businessId) : null,
          ]
        )
      )
    )
  }

  static async generic(
    $businessId: any,
    $type: any,
    $doc: any,
    $override: any = null,
    $source: any = null,
    $version: any = null
  ): Promise<any> {
    let $tpl: any, $business: any, $scale: any
    $businessId = R.int($businessId)
    $type = R.s($type)
    if ($version != null) $version = R.s($version)
    $tpl = await DocumentTemplates.settings($businessId, $type, $override)
    $business = await DocumentPaper.business($businessId)
    $scale = DocumentRenderer.scale(R.s(R.at($tpl, 'font')))
    if (!R.t(R.at($tpl, 'show_logo') ?? false) && $business != null) {
      $business = R.call(
        await R.call(
          F.collect(R.l('name', 'type', 'city', 'phone', 'email', 'address')),
          'mapWithKeys',
          [
            (
              ($business: any): any =>
              async ($k: any) => {
                $k = R.s($k)
                return R.m([$k, (await R.propd($business, $k)) ?? ''])
              }
            )($business),
          ]
        ),
        'all',
        []
      )
    }
    return await DocumentRenderer.html(
      F.view(
        R.s(Version.views($version)) + '.' + R.s(DocumentRenderer.template($type)),
        R.m(
          ['paper', PaperSize.A4],
          ['tokens', await Branding.tokens($businessId, $scale)],
          ['coverImage', await Branding.cover($businessId)],
          ['doc', $doc],
          ['tpl', $tpl],
          ['business', $business],
          ['headerNote', F.trim(R.s(R.at($tpl, 'header') ?? ''))],
          ['scale', $scale],
          ['vatNumber', await Paper.vatNumber($businessId)],
          ['crNumber', await Paper.crNumber($businessId)],
          ['paperUrl', $type === 'delivery' ? ((await PublicDocument.url($source)) ?? '') : ''],
          ['showPrices', R.t(R.at($tpl, 'show_prices') ?? true)],
          [
            'showParties',
            R.t(R.at($tpl, 'show_customer') ?? false) || R.t(R.at($tpl, 'show_supplier') ?? false),
          ]
        )
      )
    )
  }

  static async html($view: any): Promise<any> {
    return R.s(Digits.western(await R.call($view, 'render', [])))
  }

  static async latestOrSample($businessId: any, $type: any): Promise<any> {
    let _t1: any, $record: any, _t2: any
    $businessId = R.int($businessId)
    $type = R.s($type)
    $record =
      ((_t1 = $type),
      _t1 === 'delivery'
        ? await R.call(
            R.call(
              R.call(
                R.call(Order.query().where('business_id', $businessId), 'where', [
                  'is_held',
                  false,
                ]),
                'with',
                ['items']
              ),
              'latest',
              ['id']
            ),
            'first',
            []
          )
        : _t1 === 'purchase'
          ? await R.call(
              R.call(
                R.call(PurchaseOrder.query().where('business_id', $businessId), 'with', [
                  'items',
                  'supplier',
                ]),
                'latest',
                ['id']
              ),
              'first',
              []
            )
          : _t1 === 'grn'
            ? await R.call(
                R.call(
                  R.call(GoodsReceiptNote.query().where('business_id', $businessId), 'with', [
                    'items',
                    'supplier',
                    'branch',
                    'purchaseOrder',
                  ]),
                  'latest',
                  ['id']
                ),
                'first',
                []
              )
            : _t1 === 'supplier_invoice'
              ? await R.call(
                  R.call(
                    R.call(SupplierInvoice.query().where('business_id', $businessId), 'with', [
                      'supplier',
                      'purchaseOrder',
                    ]),
                    'latest',
                    ['id']
                  ),
                  'first',
                  []
                )
              : _t1 === 'credit_note'
                ? await R.call(
                    R.call(
                      R.call(CustomerCreditNote.query().where('business_id', $businessId), 'with', [
                        'invoice',
                      ]),
                      'latest',
                      ['id']
                    ),
                    'first',
                    []
                  )
                : _t1 === 'customer_receipt'
                  ? await R.call(
                      R.call(
                        R.call(CustomerPayment.query().where('business_id', $businessId), 'with', [
                          'customer',
                          'bankAccount',
                          'allocations.invoice',
                        ]),
                        'latest',
                        ['id']
                      ),
                      'first',
                      []
                    )
                  : null)
    if ($record == null) {
      return await DocumentPaper.sample($businessId, $type)
    }
    return (
      (_t2 = $type),
      _t2 === 'delivery'
        ? await DocumentPaper.forDelivery($record)
        : _t2 === 'purchase'
          ? await DocumentPaper.forPurchase($record)
          : _t2 === 'grn'
            ? await DocumentPaper.forGrn($record)
            : _t2 === 'supplier_invoice'
              ? await DocumentPaper.forSupplierInvoice($record)
              : _t2 === 'credit_note'
                ? await DocumentPaper.forCreditNote($record)
                : _t2 === 'customer_receipt'
                  ? await DocumentPaper.forCustomerReceipt($record)
                  : R.unmatched()
    )
  }

  static async legacy($businessId: any, $values: any): Promise<any> {
    let $out: any, $field: any, $value: any
    $businessId = R.int($businessId)
    $out = R.l()
    L1: for (const [k1, v1] of R.each($values)) {
      $field = k1
      $value = v1
      $out = R.put($out, [$field === 'paper' ? 'paper' : 'tpl_' + R.s($field)], R.cp($value))
    }
    $out = R.put($out, ['vat_number'], R.cp(await Paper.vatNumber($businessId)))
    return $out
  }

  static async pdf($html: any, $name: any, $context: any = null): Promise<any> {
    $html = R.s($html)
    $name = R.s($name)
    if ($context != null) $context = R.s($context)
    return await Pdf.sheet($html, $name, PaperSize.A4, false, null, $context)
  }

  static async prepSheetStrip($businessId: any, $sheet: any, $width: any): Promise<any> {
    let $tpl: any, $business: any
    $businessId = R.int($businessId)
    $width = R.int($width)
    $tpl = await DocumentTemplates.settings($businessId, 'sale')
    $business = await Business.query().find($businessId)
    return await DocumentRenderer.html(
      F.view(
        R.s(Version.views(null)) + '.prep-sheet-thermal',
        R.m(
          ['sheet', $sheet],
          ['paper', R.cmp($width, 60) <= 0 ? PaperSize.T58 : PaperSize.T80],
          ['width', $width],
          [
            'tokens',
            await Branding.tokens(
              $businessId,
              DocumentRenderer.scale(R.s(R.at($tpl, 'font') ?? ''))
            ),
          ],
          ['shop', R.m(['name', R.prop($business, 'name') ?? null])],
          [
            'logo',
            R.t(R.at($tpl, 'show_logo') ?? true) ? await InvoiceBranding.logo($businessId) : null,
          ]
        )
      )
    )
  }

  static async preview(
    $businessId: any,
    $type: any,
    $override: any = null,
    $thermal: any = false
  ): Promise<any> {
    $businessId = R.int($businessId)
    $type = R.s($type)
    $thermal = R.t($thermal)
    if ($type === 'sale') {
      return await DocumentRenderer.sale($businessId, $override, $thermal)
    }
    if (R.same($type, CustomerInvoiceController.PAPER_TYPE)) {
      return await DocumentRenderer.customerInvoice($businessId, $override)
    }
    return await DocumentRenderer.generic(
      $businessId,
      $type,
      await DocumentRenderer.latestOrSample($businessId, $type),
      $override
    )
  }

  static async sale($businessId: any, $override: any = null, $thermal: any = false): Promise<any> {
    let $values: any, $order: any, $paper: any
    $businessId = R.int($businessId)
    $thermal = R.t($thermal)
    $values = await DocumentTemplates.settings($businessId, 'sale', $override)
    if (!R.t($thermal)) {
      $order =
        (await R.call(
          R.call(
            R.call(
              R.call(Order.query().where('business_id', $businessId), 'where', ['is_held', false]),
              'with',
              ['items', 'customerInvoices']
            ),
            'latest',
            ['id']
          ),
          'first',
          []
        )) ?? (await DocumentRenderer.sampleOrder($businessId))
      return await DocumentRenderer.saleSheet(
        $businessId,
        $order,
        $values,
        R.m(['paper', R.s(R.at($values, 'paper') ?? PaperSize.A4)])
      )
    }
    $paper = R.s(R.at($values, 'strip') ?? PaperSize.T80)
    $order = await DocumentRenderer.sampleOrder($businessId)
    return await DocumentRenderer.saleStrip(
      $businessId,
      $order,
      $values,
      DocumentRenderer.stripWidth($paper)
    )
  }

  static async saleSheet(
    $businessId: any,
    $order: any,
    $values: any,
    $extra: any = R.l()
  ): Promise<any> {
    let $scale: any, $snapshot: any, $seller: any
    $businessId = R.int($businessId)
    $values = DocumentRenderer.speak($values)
    $scale = DocumentRenderer.scale(R.s(R.at($values, 'font')))
    $snapshot = await Snapshot.of($order, $businessId)
    return await DocumentRenderer.html(
      F.view(
        R.s(Version.views(R.at($extra, 'version') ?? null)) + '.sale',
        R.m(
          [
            'doc',
            await DocumentPaper.forSale(
              $order,
              R.m(['customerTax', R.at($extra, 'customerTax') ?? null])
            ),
          ],
          ['tpl', $values],
          ['paper', R.at($extra, 'paper') ?? R.at($values, 'paper') ?? PaperSize.A4],
          ['tokens', await Branding.tokens($businessId, $scale)],
          ['coverImage', await Branding.cover($businessId)],
          [
            'business',
            !R.same(($seller = Snapshot.seller($snapshot)), R.l())
              ? R.add($seller, R.m(['logo', R.s((await InvoiceBranding.logo($businessId)) ?? '')]))
              : await DocumentPaper.business($businessId),
          ],
          ['headerNote', F.trim(R.s(R.at($values, 'header') ?? ''))],
          ['scale', $scale],
          [
            'vatNumber',
            R.t(Snapshot.stamped($order))
              ? Snapshot.vat($snapshot)
              : await Paper.vatNumber($businessId),
          ],
          [
            'crNumber',
            R.t(Snapshot.stamped($order))
              ? Snapshot.cr($snapshot)
              : await Paper.crNumber($businessId),
          ],
          ['qr', R.at($extra, 'qr') ?? null],
          ['paperUrl', R.at($extra, 'paperUrl') ?? ''],
          ['googleReview', R.at($extra, 'googleReview') ?? null],
          ['taxInvoice', R.t(R.at($extra, 'taxInvoice') ?? false)],
          ['generatedAt', R.at($extra, 'generatedAt') ?? null]
        )
      )
    )
  }

  static async saleStrip(
    $businessId: any,
    $order: any,
    $values: any,
    $width: any,
    $extra: any = R.l()
  ): Promise<any> {
    let $snapshot: any, _t1: any
    $businessId = R.int($businessId)
    $width = R.int($width)
    $values = DocumentRenderer.speak($values)
    $snapshot = await Snapshot.of($order, $businessId)
    return await DocumentRenderer.html(
      F.view(
        R.s(Version.views(R.at($extra, 'version') ?? null)) + '.thermal',
        R.m(
          ['order', $order],
          [
            'currency',
            R.t((_t1 = Snapshot.currency($snapshot))) ? _t1 : await Money.of($businessId),
          ],
          ['seller', Snapshot.seller($snapshot)],
          ['logo', await InvoiceBranding.logo($businessId)],
          ['paper', R.cmp($width, 60) <= 0 ? PaperSize.T58 : PaperSize.T80],
          ['tpl', await DocumentRenderer.legacy($businessId, $values)],
          [
            'tokens',
            await Branding.tokens($businessId, DocumentRenderer.scale(R.s(R.at($values, 'font')))),
          ],
          ['width', $width],
          ['qr', R.at($extra, 'qr') ?? null],
          ['paperUrl', R.at($extra, 'paperUrl') ?? ''],
          ['customerTax', R.at($extra, 'customerTax') ?? null],
          ['googleReview', R.at($extra, 'googleReview') ?? null],
          [
            'website',
            R.t(R.at($values, 'show_website') ?? false)
              ? await DocumentRenderer.website($businessId)
              : '',
          ]
        )
      )
    )
  }

  static async sampleOrder($businessId: any): Promise<any> {
    let $order: any
    $businessId = R.int($businessId)
    $order = new Order(
      R.m(
        ['business_id', $businessId],
        ['number', 'INV-000123'],
        ['customer_name', F.__('زبون تجريبي')],
        ['employee_name', F.__('موظف المبيعات')],
        ['branch', F.__('الفرع الرئيسي')],
        ['payment_method', 'نقدي'],
        ['payment_status', 'مدفوع'],
        ['subtotal', 13.5],
        ['discount', 0],
        ['tax', 0],
        ['delivery_fee', 0],
        ['total', 13.5],
        ['ordered_at', F.now()]
      )
    )
    R.call($order, 'setRelation', [
      'items',
      F.collect(
        R.l(
          new OrderItem(
            R.m(['name', F.__('باقة ورد')], ['price', 4.5], ['quantity', 1], ['total', 4.5])
          ),
          new OrderItem(
            R.m(['name', F.__('صندوق هدايا')], ['price', 4.5], ['quantity', 2], ['total', 9])
          )
        )
      ),
    ])
    R.call($order, 'setRelation', ['business', await DocumentPaper.business($businessId)])
    return $order
  }

  static scale($font: any): any {
    let _t1: any
    $font = R.s($font)
    return ((_t1 = $font), _t1 === 'صغير' ? 0.9 : _t1 === 'كبير' ? 1.14 : 1)
  }

  static speak($values: any): any {
    let $header: any, $footer: any
    $values = R.cp($values)
    if (R.call(F.app(), 'getLocale', []) !== 'en') {
      return $values
    }
    $header = F.trim(R.s(R.at($values, 'header_en') ?? ''))
    $footer = F.trim(R.s(R.at($values, 'footer_en') ?? ''))
    if ($header !== '') {
      $values = R.put($values, ['header'], R.cp($header))
    }
    if ($footer !== '') {
      $values = R.put($values, ['footer'], R.cp($footer))
    }
    return $values
  }

  static stripWidth($paper: any): any {
    $paper = R.s($paper)
    return $paper === '58mm' ? 58 : 80
  }

  static template($type: any): any {
    let _t1: any
    $type = R.s($type)
    return (
      (_t1 = $type),
      _t1 === 'sale'
        ? 'sale'
        : _t1 === 'customer_invoice'
          ? 'customer-invoice'
          : _t1 === 'delivery'
            ? 'delivery'
            : _t1 === 'purchase'
              ? 'purchase'
              : _t1 === 'grn'
                ? 'grn'
                : _t1 === 'supplier_invoice'
                  ? 'supplier-invoice'
                  : _t1 === 'credit_note'
                    ? 'credit-note'
                    : _t1 === 'customer_receipt'
                      ? 'customer-receipt'
                      : _t1 === 'quotation'
                        ? 'quotation'
                        : 'sale'
    )
  }

  static async website($businessId: any): Promise<any> {
    let $url: any
    $businessId = R.int($businessId)
    $url = await Domains.canonical(
      $businessId,
      await R.call(Business.query().whereKey($businessId), 'value', ['site_slug'])
    )
    return R.t($url) ? F.rtrim(R.s(F.preg_replace('#^https?://#', '', $url)), '/') : ''
  }
}
R.register(DocumentRenderer)
