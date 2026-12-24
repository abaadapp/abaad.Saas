// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Permissions } from './Permissions.js'
import { CustomerInvoicePreparations } from './CustomerInvoicePreparations.js'
import { InvoiceAttachments } from './InvoiceAttachments.js'
import { BankAccount } from './BankAccount.js'
import { Demo } from './Demo.js'
import { BoutiqueInvoicePieces } from './BoutiqueInvoicePieces.js'
import { DocumentTemplates } from './DocumentTemplates.js'
import { InvoiceBranding } from './InvoiceBranding.js'
import { Business } from './Business.js'
import { Activity } from './Activity.js'
import { FinancialCorrection } from './FinancialCorrection.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { FinancialCorrections } from './FinancialCorrections.js'
import { Product } from './Product.js'
import { ProductVariant } from './ProductVariant.js'
import { Addon } from './Addon.js'
import { ProductAddons } from './ProductAddons.js'
import { Boutique } from './Boutique.js'
import { BoutiqueAccess } from './BoutiqueAccess.js'
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { CustomerPayments } from './CustomerPayments.js'
import { PaidLinksList } from './PaidLinksList.js'
import { Customers } from './Customers.js'
import { Customer } from './Customer.js'
import { Vat } from './Vat.js'
import { PaymentLinks } from './PaymentLinks.js'
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { BoutiqueAmountCap } from './BoutiqueAmountCap.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { BoutiqueInvoiceDues } from './BoutiqueInvoiceDues.js'
import { CreditNoteOrders } from './CreditNoteOrders.js'
import { Money } from './Money.js'
import { DocumentPaper } from './DocumentPaper.js'
import { DocumentRenderer } from './DocumentRenderer.js'
import { PaperSize } from './PaperSize.js'
import { CustomerDebitNote } from './CustomerDebitNote.js'
import { InvoiceDeliveries } from './InvoiceDeliveries.js'
import { Project } from './Project.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { CustomerInvoiceAttachment } from './CustomerInvoiceAttachment.js'
import { CustomerInvoiceEdits } from './CustomerInvoiceEdits.js'
import { CustomerInvoiceRevision } from './CustomerInvoiceRevision.js'
import { Branch } from './Branch.js'
import { InvoiceLineDetails } from './InvoiceLineDetails.js'
import { Loyalty } from './Loyalty.js'
import { InvoiceLoyalty } from './InvoiceLoyalty.js'
import { CustomerPaymentLink } from './CustomerPaymentLink.js'
import { Snapshot } from './Snapshot.js'
import { Version } from './Version.js'
import { Branding } from './Branding.js'
import { Paper } from './Paper.js'
import { CustomerPayment } from './CustomerPayment.js'
import { PrintJobs } from './PrintJobs.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { WhatsAppAutomation } from './WhatsAppAutomation.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { InvoiceWhatsAppSend } from './InvoiceWhatsAppSend.js'
import { PublicDocument } from './PublicDocument.js'
import { InvoiceStock } from './InvoiceStock.js'
import { Quotations } from './Quotations.js'
import { CustomerCreditNoteOrder } from './CustomerCreditNoteOrder.js'
import { BoutiquePartialReturns } from './BoutiquePartialReturns.js'
import { CustomerFlags } from './CustomerFlags.js'
import {
  R,
  F,
  Rule,
  ValidationException,
  Str,
  Inertia,
  Cache,
  Arr,
  DB,
} from '../../render/runtime.js'
import { Contention } from '../../render/contention.js'

export class CustomerInvoiceController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\CustomerInvoiceController'
  static get PAPER_TYPE(): any {
    return R.once(this, 'PAPER_TYPE', () => 'customer_invoice')
  }
  static get CATALOG_LIMIT(): any {
    return R.once(this, 'CATALOG_LIMIT', () => 500)
  }

  async activatePreparation($id: any): Promise<any> {
    let $invoice: any, $why: any
    F.abort_unless(
      await R.call(
        R.call(F.auth(), 'user', []),
        'may',
        [Permissions.CUSTOMER_PAYMENT_CREATE],
        true
      ),
      403
    )
    $invoice = await this.find($id)
    F.abort_unless(await CustomerInvoicePreparations.on(await this.bid()), 404)
    if (
      R.t(
        ($why = await CustomerInvoicePreparations.activateByHand(
          $invoice,
          R.int(R.call(F.auth(), 'id', []))
        ))
      )
    ) {
      return R.call(
        R.call(F.back(), 'with', ['toast', R.m(['msg', $why], ['type', 'danger'])]),
        'withErrors',
        [R.m(['preparation', $why])]
      )
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('أُرسلت الفاتورة إلى لوحة التجهيز')], ['type', 'success']),
    ])
  }

  alreadyWritten($invoice: any): any {
    return R.call(
      R.call(F.redirect(), 'route', ['admin.customerInvoices.show', R.prop($invoice, 'id')]),
      'with',
      [
        'toast',
        R.m(
          [
            'msg',
            R.t(R.prop($invoice, 'number'))
              ? F.__(
                  'هذا النموذج أُرسل من قبل — الفاتورة :n كُتبت مرّةً واحدة',
                  R.m(['n', R.prop($invoice, 'number')])
                )
              : F.__('هذا النموذج أُرسل من قبل — المسودّة كُتبت مرّةً واحدة'),
          ],
          ['type', 'info']
        ),
      ]
    )
  }

  async attach($request: any, $id: any): Promise<any> {
    let $invoice: any, $file: any
    $invoice = await this.find($id)
    await R.call($request, 'validate', [
      R.add(
        InvoiceAttachments.rules('attachments'),
        R.m([
          'attachments',
          R.l('required', 'array', 'min:1', 'max:' + R.s(InvoiceAttachments.MAX_FILES)),
        ])
      ),
      R.m(
        ['attachments.*.extensions', F.__('الصيغ المدعومة: JPG، PNG، PDF، WEBP، HEIC.')],
        ['attachments.*.max', F.__('أقصى حجم 10 ميجابايت.')]
      ),
      R.m(['attachments', F.__('المرفقات')]),
    ])
    L1: for (const [, v1] of R.each(R.call($request, 'file', ['attachments']))) {
      $file = v1
      await InvoiceAttachments.store($invoice, $file, R.call(F.auth(), 'id', []))
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('أُرفقت المستندات')], ['type', 'success']),
    ])
  }

  async bankAccounts(): Promise<any> {
    return R.call(
      await R.call(
        await R.call(
          R.call(
            R.call(
              R.call(BankAccount.query().where('business_id', await this.bid()), 'where', [
                'active',
                true,
              ]),
              'orderByDesc',
              ['is_primary']
            ),
            'orderBy',
            ['id']
          ),
          'get',
          [R.l('id', 'label', 'bank_name', 'account_name', 'iban', 'is_primary')]
        ),
        'map',
        [
          async ($a: any) =>
            R.m(
              ['id', R.prop($a, 'id')],
              ['name', await R.call($a, 'displayName', [])],
              ['is_primary', R.t(R.prop($a, 'is_primary'))]
            ),
        ]
      ),
      'all',
      []
    )
  }

  async bid(): Promise<any> {
    return R.int(R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid()))
  }

  async boutiquePieces($request: any, $id: any): Promise<any> {
    let $data: any, $n: any
    F.abort_unless(
      await BoutiqueInvoicePieces.reachable(
        R.int(R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? 0)
      ),
      404
    )
    F.abort_if(
      !R.t(
        await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.CUSTOMER_CREDIT_NOTE], true)
      ),
      403,
      F.__(
        'تسجيل حال قطع البوتيك يحتاج صلاحيتين معًا: «:a» و«:b». ينقصك «:a».',
        R.m(
          ['a', F.__(R.at(Permissions.ACTIONS, Permissions.CUSTOMER_CREDIT_NOTE))],
          ['b', F.__(R.at(Permissions.ACTIONS, Permissions.BOUTIQUE_INVOICE_MONEY))]
        )
      )
    )
    $data = await R.call($request, 'validate', [
      R.m(
        ['reason', R.l('required', 'string', 'max:200')],
        ['pieces', R.l('required', 'array', 'max:200')],
        ['pieces.*.returned', R.l('nullable', 'integer', 'min:0', 'max:100000')],
        ['pieces.*.lost', R.l('nullable', 'integer', 'min:0', 'max:100000')]
      ),
      R.l(),
      R.m(
        ['reason', F.__('السبب')],
        ['pieces', F.__('قطع البوتيك')],
        ['pieces.*.returned', F.__('عادت إلى الرف')],
        ['pieces.*.lost', F.__('لن تعود')]
      ),
    ])
    $n = await BoutiqueInvoicePieces.cameBack(
      await this.find($id),
      R.at($data, 'pieces'),
      R.at($data, 'reason')
    )
    if ($n === 0) {
      return R.call(F.back(), 'withErrors', [
        R.m(['pieces', F.__('اكتب كم عاد أو كم لن يعود من قطعةٍ واحدةٍ على الأقلّ.')]),
      ])
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('سُجّل حال القطع')], ['type', 'success']),
    ])
  }

  async branding($request: any): Promise<any> {
    let $data: any, $bid: any, $field: any
    F.abort_unless(
      R.t(await R.call(R.call(F.auth(), 'user', []), 'allows', ['settings'], true)),
      403
    )
    $data = R.cp(
      await R.call($request, 'validate', [
        R.add(
          DocumentTemplates.rules(CustomerInvoiceController.PAPER_TYPE),
          R.m(
            ['display_name', R.l('nullable', 'string', 'max:120')],
            ['language', R.l('nullable', 'string', Rule.in(InvoiceBranding.LANGUAGES))],
            ['logo', R.l('nullable', 'image', 'max:2048')],
            ['remove_logo', R.l('nullable', 'boolean')]
          )
        ),
        R.m(
          ['logo.image', F.__('الشعار صورة — PNG أو JPG أو WEBP')],
          ['logo.max', F.__('أقصى حجمٍ للشعار ٢ ميغابايت')]
        ),
        R.m(
          ['display_name', F.__('اسم المتجر في الفاتورة')],
          ['header', F.__('سطر تحت اسم المتجر')],
          ['footer', F.__('سطر أسفل الفاتورة')]
        ),
      ])
    )
    $bid = await this.bid()
    L2: for (const [, v2] of R.each(F.array_keys(R.cp($data)))) {
      $field = v2
      if (F.str_starts_with($field, 'show_')) {
        $data = R.put($data, [$field], R.cp(R.call($request, 'boolean', [$field])))
      }
    }
    await InvoiceBranding.save($bid, R.cp($data))
    await DocumentTemplates.save($bid, CustomerInvoiceController.PAPER_TYPE, R.cp($data))
    await InvoiceBranding.storeLogo(
      await Business.query().findOrFail($bid),
      R.call($request, 'file', ['logo']),
      R.call($request, 'boolean', ['remove_logo'])
    )
    await Activity.log('settings', 'عدّل هويّة فاتورة العميل')
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('حُفظ تصميم الفاتورة')], ['type', 'success']),
    ])
  }

  async cancel($request: any, $id: any): Promise<any> {
    let $data: any, $invoice: any, $e: any
    F.abort_if(
      !R.t(
        await R.call(
          R.call(F.auth(), 'user', []),
          'may',
          [Permissions.CUSTOMER_INVOICE_CANCEL],
          true
        )
      ),
      403
    )
    $data = await R.call($request, 'validate', [
      R.m(['reason', R.l('required', 'string', 'max:200')]),
      R.l(),
      R.m(['reason', F.__('سبب الإلغاء')]),
    ])
    $invoice = await this.find($id)
    if (
      R.t(
        await R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  FinancialCorrection.query().where('business_id', await this.bid()),
                  'where',
                  ['customer_invoice_id', R.prop($invoice, 'id')]
                ),
                'where',
                ['kind', FinancialCorrection.INVOICE_CANCEL]
              ),
              'where',
              ['status', FinancialCorrection.PENDING]
            ),
            'where',
            ['requested_by', R.call(F.auth(), 'id', [])]
          ),
          'exists',
          []
        )
      )
    ) {
      return R.call(
        R.call(F.redirect(), 'route', ['admin.customerInvoices.show', R.prop($invoice, 'id')]),
        'with',
        [
          'toast',
          R.m(
            [
              'msg',
              F.__(
                'أُرسل إلغاء الفاتورة :n للاعتماد — لا تُلغى حتى يعتمده موظف آخر.',
                R.m(['n', R.prop($invoice, 'number')])
              ),
            ],
            ['type', 'info']
          ),
        ]
      )
    }
    try {
      await CustomerInvoices.cancel($invoice, R.at($data, 'reason'), R.call(F.auth(), 'id', []))
    } catch (err: any) {
      if (R.isA(err, 'App\\Support\\NeedsApproval')) {
        return await this.requestCorrection(
          async () =>
            await FinancialCorrections.requestCancel(
              $invoice,
              R.at($data, 'reason'),
              R.call(F.auth(), 'user', [])
            ),
          $invoice,
          'invoice',
          F.__(
            'أُرسل إلغاء الفاتورة :n للاعتماد — لا تُلغى حتى يعتمده موظف آخر.',
            R.m(['n', R.prop($invoice, 'number')])
          )
        )
      } else if (R.isA(err, 'RuntimeException')) {
        $e = err
        return R.call(
          R.call(F.back(), 'withErrors', [R.m(['invoice', R.call($e, 'getMessage', [])])]),
          'with',
          ['toast', R.m(['msg', R.call($e, 'getMessage', [])], ['type', 'danger'])]
        )
      } else throw err
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('أُلغيت الفاتورة')], ['type', 'success']),
    ])
  }

  async catalogProducts($bid: any): Promise<any> {
    let $products: any,
      $variants: any,
      $all: any,
      $map: any,
      $boutiques: any,
      $seesRate: any,
      $owes: any
    $bid = R.int($bid)
    $products = await R.call(
      R.call(R.call(Product.query().where('business_id', $bid), 'orderBy', ['name']), 'limit', [
        CustomerInvoiceController.CATALOG_LIMIT,
      ]),
      'get',
      [R.l('id', 'business_id', 'boutique_id', 'name', 'name_en', 'sku', 'barcode', 'price')]
    )
    $variants = R.call(
      await R.call(
        R.call(
          R.call(
            R.call(
              R.call(ProductVariant.query().where('business_id', $bid), 'where', ['active', true]),
              'whereIn',
              ['product_id', await R.call($products, 'pluck', ['id'])]
            ),
            'orderBy',
            ['sort_order']
          ),
          'orderBy',
          ['id']
        ),
        'get',
        [R.l('id', 'product_id', 'name', 'name_en', 'price')]
      ),
      'groupBy',
      ['product_id']
    )
    $all = await R.call(
      R.call(Addon.query().where('business_id', $bid), 'orderBy', ['id']),
      'get',
      []
    )
    $map = await ProductAddons.map($bid)
    $boutiques = R.call(
      await R.call(
        R.call(Boutique.query().where('business_id', $bid), 'whereIn', [
          'id',
          R.call(
            R.call(await R.call($products, 'pluck', ['boutique_id']), 'filter', []),
            'unique',
            []
          ),
        ]),
        'get',
        [R.l('id', 'name', 'name_en', 'commission_rate')]
      ),
      'keyBy',
      ['id']
    )
    $seesRate = await BoutiqueAccess.read(R.call(F.auth(), 'user', []))
    $owes = await BoutiqueSwitches.on(R.int($bid), BoutiqueSwitches.INVOICE_DUES)
    return R.call(
      await R.call($products, 'map', [
        async ($p: any) =>
          R.m(
            ['id', R.prop($p, 'id')],
            ['name', R.prop($p, 'name')],
            ['name_en', R.prop($p, 'name_en')],
            R.spread(
              R.t($owes)
                ? R.m(
                    [
                      'boutique',
                      R.t(R.prop($p, 'boutique_id'))
                        ? R.call(
                            await R.call($boutiques, 'get', [R.prop($p, 'boutique_id')]),
                            'label',
                            [],
                            true
                          )
                        : null,
                    ],
                    [
                      'boutique_rate',
                      R.t($seesRate) && R.t(R.call($boutiques, 'has', [R.prop($p, 'boutique_id')]))
                        ? F.round(
                            R.num(
                              R.prop(R.at($boutiques, R.prop($p, 'boutique_id')), 'commission_rate')
                            ),
                            2
                          )
                        : null,
                    ]
                  )
                : R.l()
            ),
            ['sku', R.prop($p, 'sku')],
            ['barcode', R.prop($p, 'barcode')],
            ['price', R.num(R.prop($p, 'price'))],
            [
              'variants',
              R.call(
                R.call(
                  R.call(R.at($variants, R.prop($p, 'id')) ?? F.collect(), 'map', [
                    ($v: any): any =>
                      R.m(
                        ['id', R.prop($v, 'id')],
                        ['name', R.prop($v, 'name')],
                        ['name_en', R.prop($v, 'name_en')],
                        ['price', R.num(R.prop($v, 'price'))]
                      ),
                  ]),
                  'values',
                  []
                ),
                'all',
                []
              ),
            ],
            [
              'addon_ids',
              R.call(
                R.call(
                  R.call(
                    await R.call(await ProductAddons.for($p, $all, $map), 'pluck', ['id']),
                    'map',
                    [($i: any): any => R.int($i)]
                  ),
                  'values',
                  []
                ),
                'all',
                []
              ),
            ]
          ),
      ]),
      'all',
      []
    )
  }

  async collect($invoice: any, $customer: any, $method: any, $data: any): Promise<any> {
    let $total: any, $amount: any
    $method = R.s($method)
    $total = F.round(R.num(R.prop($invoice, 'total')), 3)
    $amount =
      R.at($data, 'paid_amount') != null ? F.round(R.num(R.at($data, 'paid_amount')), 3) : $total
    if (R.cmp($total, 0) <= 0 && !(R.at($data, 'paid_amount') != null)) {
      return null
    }
    if (R.cmp($amount, $total) > 0) {
      R.raise(
        ValidationException.withMessages(
          R.m([
            'paid_amount',
            F.__(
              'المبلغ المدفوع أكبر من إجمالي الفاتورة :n.',
              R.m(['n', F.number_format($total, 3)])
            ),
          ])
        )
      )
    }
    await CustomerPayments.record(
      await this.bid(),
      $customer,
      $amount,
      R.m(
        ['method', $method],
        ['bank_account_id', R.at($data, 'bank_account_id') ?? null],
        ['occurred_at', R.at($data, 'payment_date') ?? R.prop($invoice, 'issued_at')],
        ['external_reference', R.at($data, 'payment_reference') ?? null],
        ['cheque_due_at', R.at($data, 'cheque_due_at') ?? null]
      ),
      R.m([R.prop($invoice, 'id'), $amount]),
      R.call(F.auth(), 'id', []),
      undefined,
      true
    )
  }

  async collectionOf($invoice: any): Promise<any> {
    let $link: any, $collection: any
    $link = R.call(F.request(), 'query', ['link'])
    if (!F.is_string($link) || !R.t(F.ctype_digit($link))) {
      return null
    }
    $collection = await PaidLinksList.detail(R.int($link))
    return R.same(R.at(R.at($collection, 'invoice'), 'id') ?? null, R.prop($invoice, 'id'))
      ? $collection
      : null
  }

  async correctionsOf($invoice: any): Promise<any> {
    let $user: any, $readsAll: any
    $user = R.call(F.auth(), 'user', [])
    $readsAll =
      R.t(await R.call($user, 'may', [Permissions.FINANCIAL_CORRECTION_APPROVE], true)) ||
      R.t(await R.call($user, 'may', [Permissions.CUSTOMER_INVOICE_HISTORY], true))
    return R.call(
      R.call(
        await R.call(
          await R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(
                      FinancialCorrection.query().where(
                        'business_id',
                        R.prop($invoice, 'business_id')
                      ),
                      'where',
                      ['customer_invoice_id', R.prop($invoice, 'id')]
                    ),
                    'when',
                    [
                      !R.t($readsAll),
                      ($q: any): any => R.call($q, 'where', ['requested_by', R.prop($user, 'id')]),
                    ]
                  ),
                  'with',
                  [R.l('requester:id,name', 'decider:id,name', 'revision:id,revision')]
                ),
                'latest',
                ['id']
              ),
              'limit',
              [20]
            ),
            'get',
            []
          ),
          'map',
          [async ($c: any) => await FinancialCorrections.present($c, $user)]
        ),
        'values',
        []
      ),
      'all',
      []
    )
  }

  async create($request: any): Promise<any> {
    let $bid: any
    $bid = await this.bid()
    return Inertia.render(
      'Admin/CustomerInvoices/Create',
      R.m(
        [
          'customers',
          R.call(
            R.call(
              await R.call(
                R.call(Customer.query().where('business_id', $bid), 'orderBy', ['name']),
                'get',
                [
                  R.l(
                    'id',
                    'name',
                    'name_en',
                    'customer_type',
                    'legal_name',
                    'tax_number',
                    'commercial_registration',
                    'phone',
                    'contact_phone',
                    'email',
                    'contact_email',
                    'address',
                    'billing_address',
                    'department',
                    'customer_reference',
                    'contact_person',
                    'payment_terms_days',
                    'allow_credit_sales'
                  ),
                ]
              ),
              'map',
              [
                ($c: any): any =>
                  R.add(
                    R.call($c, 'toArray', []),
                    R.m([
                      'phone_keys',
                      Customers.phoneKeys(R.prop($c, 'phone'), R.prop($c, 'contact_phone')),
                    ])
                  ),
              ]
            ),
            'all',
            []
          ),
        ],
        ['products', await this.catalogProducts($bid)],
        [
          'catalog_truncated',
          R.cmp(
            await R.call(Product.query().where('business_id', $bid), 'count', []),
            CustomerInvoiceController.CATALOG_LIMIT
          ) > 0,
        ],
        [
          'addons',
          R.call(
            R.call(
              await R.call(
                R.call(
                  R.call(
                    R.call(Addon.query().where('business_id', $bid), 'where', ['active', true]),
                    'orderBy',
                    ['name']
                  ),
                  'limit',
                  [CustomerInvoiceController.CATALOG_LIMIT]
                ),
                'get',
                [R.l('id', 'name', 'name_en', 'price')]
              ),
              'map',
              [
                ($a: any): any =>
                  R.m(
                    ['id', R.prop($a, 'id')],
                    ['name', R.prop($a, 'name')],
                    ['name_en', R.prop($a, 'name_en')],
                    ['price', R.num(R.prop($a, 'price'))]
                  ),
              ]
            ),
            'all',
            []
          ),
        ],
        [
          'addons_truncated',
          R.cmp(
            await R.call(
              R.call(Addon.query().where('business_id', $bid), 'where', ['active', true]),
              'count',
              []
            ),
            CustomerInvoiceController.CATALOG_LIMIT
          ) > 0,
        ],
        ['tax_rate', await Vat.rate($bid)],
        ['tax_inclusive', await Vat.inclusive($bid)],
        ['today', R.call(F.now(), 'toDateString', [])],
        ['may', await this.may()],
        ['payment_links_ready', await PaymentLinks.ready($bid)],
        ['form_token', R.s(Str.uuid())],
        ['methods', CustomerInvoices.methods()],
        ['bank_methods', CustomerInvoices.bankMethods()],
        ['bank_accounts', await this.bankAccounts()],
        [
          'new_customer_id',
          await R.call(await R.call($request, 'session', []), 'get', ['new_customer_id']),
        ],
        ['default_customer_id', await InvoiceBranding.defaultCustomerId($bid)],
        [
          'branding',
          R.add(
            await InvoiceBranding.settings($bid),
            await DocumentTemplates.settings($bid, CustomerInvoiceController.PAPER_TYPE)
          ),
        ],
        ['preparation', await CustomerInvoicePreparations.options($bid)]
      )
    )
  }

  async creditNote($request: any, $id: any): Promise<any> {
    let $data: any,
      _t1: any,
      $returnLines: any,
      $invoice: any,
      $requestKey: any,
      $fingerprint: any,
      $written: any,
      $why: any,
      $key: any,
      $lock: any,
      $number: any,
      $items: any,
      $collision: any,
      $note: any,
      $e: any
    F.abort_if(
      !R.t(
        await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.CUSTOMER_CREDIT_NOTE], true)
      ),
      403
    )
    $data = R.cp(
      await R.call($request, 'validate', [
        R.m(
          ['amount', R.l('required_without_all:lines,pieces', 'nullable', 'numeric', 'gt:0')],
          ['tax_amount', R.l('nullable', 'numeric', 'min:0', 'lte:amount')],
          [
            'lines',
            R.l(
              'nullable',
              'array',
              'max:200',
              'prohibited_unless:basis,' + R.s(CustomerCreditNote.RETURN)
            ),
          ],
          ['lines.*.key', R.l('required', 'string', 'max:40')],
          ['lines.*.quantity', R.l('required', 'numeric', 'min:0', 'max:999999')],
          ['lines.*.pieces', R.l('nullable', 'array', 'max:50')],
          ['lines.*.pieces.*.due', R.l('nullable', 'integer')],
          ['lines.*.pieces.*.back', R.l('nullable', 'integer', 'min:0', 'max:999999')],
          ['lines.*.pieces.*.damaged', R.l('nullable', 'integer', 'min:0', 'max:999999')],
          ['lines.*.pieces.*.lost', R.l('nullable', 'integer', 'min:0', 'max:999999')],
          ['reason', R.l('required', 'string', 'max:200')],
          ['basis', R.l('required', Rule.in(CustomerCreditNote.BASES))],
          ['pieces', R.l('nullable', 'array', 'max:200')],
          ['pieces.*.quantity', R.l('nullable', 'numeric', 'min:0', 'max:100000')],
          ['pieces.*.sellable', R.l('nullable', 'numeric', 'min:0', 'max:100000')],
          ['pieces.*.damaged', R.l('nullable', 'numeric', 'min:0', 'max:100000')],
          ['token', R.l('required', 'string', 'max:64')],
          [
            'order_id',
            R.m(
              [R.NEXT, 'nullable'],
              [R.NEXT, 'integer'],
              R.spread(
                R.t(await AccountingPolicies.on(await this.bid(), BoutiqueAmountCap.POLICY))
                  ? R.l()
                  : R.l('prohibited_unless:basis,' + R.s(CustomerCreditNote.RETURN))
              )
            ),
          ]
        ),
        R.m(
          ['tax_amount.lte', F.__('الضريبة جزءٌ من مبلغ الإشعار — لا تفوقه.')],
          ['order_id.prohibited_unless', F.__('يُسمّى الطلبُ في إشعار الإرجاع وحده.')],
          ['lines.prohibited_unless', F.__('البنود المُرجَعة لإشعار إرجاع يدوي وحده.')]
        ),
        R.m(
          ['basis', F.__('سبب الإشعار')],
          ['pieces', F.__('قطع البوتيك المرتجعة')],
          ['pieces.*.quantity', F.__('الكمية المرتجعة')],
          ['pieces.*.sellable', F.__('عاد سليمًا')],
          ['pieces.*.damaged', F.__('تالف أو لن يعود')],
          ['lines', F.__('البنود المُرجَعة')],
          ['lines.*.key', F.__('البند')],
          ['lines.*.quantity', F.__('الكمية المُرجَعة')],
          ['lines.*.pieces', F.__('قطع البوتيك')],
          ['lines.*.pieces.*.due', F.__('قطعة البوتيك')],
          ['lines.*.pieces.*.back', F.__('ما عاد إلى المخزون')],
          ['lines.*.pieces.*.damaged', F.__('ما تلف')],
          ['lines.*.pieces.*.lost', F.__('ما لم يعد')]
        ),
      ])
    )
    $returnLines = R.t(
      (_t1 = F.array_values(
        F.array_filter(
          R.at($data, 'lines') ?? R.l(),
          ($l: any): any => R.num(R.at($l, 'quantity')) > 0
        )
      ))
    )
      ? _t1
      : null
    $data = R.put($data, ['lines'], R.cp($returnLines))
    $invoice = await this.find($id)
    $requestKey = F.trim(R.s(R.at($data, 'token')))
    $fingerprint = CustomerInvoices.creditNoteFingerprint(
      await this.bid(),
      R.int(R.prop($invoice, 'id')),
      R.cp($data)
    )
    if (
      ($written = await CustomerInvoices.writtenByKey(
        await this.bid(),
        $requestKey,
        $fingerprint
      )) != null
    ) {
      return await this.creditNoteWritten($requestKey, $written)
    }
    if (R.same(R.at($data, 'basis'), CustomerCreditNote.RETURN)) {
      if (
        R.t(
          ($why = await BoutiqueInvoiceDues.returnRefusal(
            $invoice,
            R.arr(R.at($data, 'pieces') ?? R.l()),
            R.at($data, 'amount') != null ? R.num(R.at($data, 'amount')) : null
          ))
        )
      ) {
        return R.call(R.call(F.back(), 'withErrors', [R.m(['pieces', $why])]), 'withInput', [])
      }
    }
    $key = 'credit-note:' + R.s(await this.bid()) + ':' + R.s(R.at($data, 'token'))
    $lock = Cache.lock(R.s($key) + ':lock', 30)
    try {
      await R.call($lock, 'block', [10])
      if (R.t(($number = Cache.get($key)))) {
        return R.call(F.back(), 'with', [
          'toast',
          R.m(['msg', F.__('أُصدر إشعار الدائن :n', R.m(['n', $number]))], ['type', 'success']),
        ])
      }
      if (
        R.t(
          await R.call(
            R.call(
              R.call(FinancialCorrection.query().where('business_id', await this.bid()), 'where', [
                'customer_invoice_id',
                R.prop($invoice, 'id'),
              ]),
              'where',
              ['edit_token', FinancialCorrections.creditNoteToken(R.s(R.at($data, 'token')))]
            ),
            'exists',
            []
          )
        )
      ) {
        return R.call(
          R.call(F.redirect(), 'route', ['admin.customerInvoices.show', R.prop($invoice, 'id')]),
          'with',
          [
            'toast',
            R.m(
              [
                'msg',
                F.__(
                  'أُرسل إشعار الدائن على الفاتورة :n للاعتماد — لا يصدر حتى يعتمده موظف آخر.',
                  R.m(['n', R.prop($invoice, 'number')])
                ),
              ],
              ['type', 'info']
            ),
          ]
        )
      }
      $items = R.same(R.at($data, 'basis'), CustomerCreditNote.RETURN)
        ? await BoutiqueInvoiceDues.noteItems($invoice, R.at($data, 'pieces') ?? R.l())
        : R.l()
      $collision = null
      $note = await Contention.attemptOr(
        (
          ($data: any): any =>
          async () =>
            await CustomerInvoices.creditNote(
              $invoice,
              R.num(R.at($data, 'amount') ?? 0),
              R.num(R.at($data, 'tax_amount') ?? 0),
              R.at($data, 'reason'),
              R.call(F.auth(), 'id', []),
              undefined,
              undefined,
              R.at($data, 'basis'),
              R.same($items, R.l()) ? null : $items,
              R.at($data, 'order_id') != null ? R.int(R.at($data, 'order_id')) : null,
              undefined,
              $returnLines,
              R.same(R.at($data, 'basis'), CustomerCreditNote.RETURN)
                ? R.arr(R.at($data, 'pieces') ?? R.l())
                : null,
              $requestKey,
              $fingerprint
            )
        )(R.cp($data)),
        ($e: any): any => {
          $collision = $e
          return null
        }
      )
      if ($note != null) {
        Cache.put($key, R.prop($note, 'number'), R.call(F.now(), 'addDay', []))
      }
    } catch (err: any) {
      if (R.isA(err, 'App\\Support\\NeedsApproval')) {
        return await this.requestCorrection(
          (
            ($data: any): any =>
            async () =>
              await FinancialCorrections.requestCreditNote(
                $invoice,
                R.cp($data),
                R.call(F.auth(), 'user', [])
              )
          )(R.cp($data)),
          $invoice,
          'amount',
          F.__(
            'أُرسل إشعار الدائن على الفاتورة :n للاعتماد — لا يصدر حتى يعتمده موظف آخر.',
            R.m(['n', R.prop($invoice, 'number')])
          )
        )
      } else if (R.isA(err, 'Illuminate\\Contracts\\Cache\\LockTimeoutException')) {
        return R.call(F.back(), 'withErrors', [
          R.m(['amount', F.__('يُصدر هذا الإشعار الآن — انتظر لحظة ثم أعد فتح الفاتورة.')]),
        ])
      } else if (R.isA(err, 'App\\Support\\CreditNoteOrderRefused')) {
        $e = err
        return R.call(F.back(), 'withErrors', [R.m(['order_id', R.call($e, 'getMessage', [])])])
      } else if (R.isA(err, 'RuntimeException')) {
        $e = err
        return R.call(F.back(), 'withErrors', [R.m(['amount', R.call($e, 'getMessage', [])])])
      } else throw err
    } finally {
      await R.call($lock, 'release', [])
    }
    if ($collision != null) {
      if (
        ($written = await CustomerInvoices.writtenByKey(
          await this.bid(),
          $requestKey,
          $fingerprint
        )) == null
      ) {
        R.raise($collision)
      }
      return await this.creditNoteWritten($requestKey, $written)
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(
        ['msg', F.__('أُصدر إشعار الدائن :n', R.m(['n', R.prop($note, 'number')]))],
        ['type', 'success']
      ),
    ])
  }

  async creditNoteOrder($request: any, $note: any): Promise<any> {
    let $data: any, $link: any, $e: any
    F.abort_if(
      !R.t(
        await R.call(
          R.call(F.auth(), 'user', []),
          'may',
          [Permissions.CUSTOMER_CREDIT_NOTE_LINK],
          true
        )
      ),
      403
    )
    $data = await R.call($request, 'validate', [
      R.m(
        ['order_id', R.l('required', 'integer')],
        ['reason', R.l('required', 'string', 'max:200')]
      ),
    ])
    $note = await R.call(
      R.call(CustomerCreditNote.query().where('business_id', await this.bid()), 'whereKey', [
        $note,
      ]),
      'firstOrFail',
      []
    )
    try {
      $link = await CreditNoteOrders.link(
        $note,
        R.int(R.at($data, 'order_id')),
        R.at($data, 'reason'),
        R.call(F.auth(), 'id', [])
      )
    } catch (err: any) {
      if (R.isA(err, 'App\\Support\\CreditNoteOrderRefused')) {
        $e = err
        return R.call(F.back(), 'withErrors', [R.m(['order_id', R.call($e, 'getMessage', [])])])
      } else throw err
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(
        [
          'msg',
          F.__(
            'سُمّي الإشعار :note عن الطلب :order',
            R.m(
              ['note', R.prop($note, 'number')],
              ['order', R.prop(await R.prop($link, 'order'), 'number')]
            )
          ),
        ],
        ['type', 'success']
      ),
    ])
  }

  async creditNoteShow($note: any): Promise<any> {
    let $bid: any
    $bid = await this.bid()
    $note = await R.call(
      R.call(
        R.call(CustomerCreditNote.query().where('business_id', $bid), 'whereKey', [$note]),
        'with',
        ['invoice']
      ),
      'firstOrFail',
      []
    )
    return Inertia.render(
      'Admin/CustomerInvoices/CreditNoteShow',
      R.m(
        [
          'note',
          R.m(
            ['id', R.prop($note, 'id')],
            ['number', R.prop($note, 'number')],
            ['amount', R.num(R.prop($note, 'amount'))],
            ['tax_amount', R.num(R.prop($note, 'tax_amount'))],
            [
              'net',
              F.round(R.num(R.prop($note, 'amount')) - R.num(R.prop($note, 'tax_amount')), 3),
            ],
            ['reason', R.prop($note, 'reason')],
            ['issued_at', R.call(F.optional(R.prop($note, 'issued_at')), 'format', ['Y-m-d'])]
          ),
        ],
        [
          'invoice',
          R.t(await R.prop($note, 'invoice'))
            ? R.m(
                ['id', R.prop(await R.prop($note, 'invoice'), 'id')],
                ['number', R.prop(await R.prop($note, 'invoice'), 'number')],
                ['customer', R.prop(await R.prop($note, 'invoice'), 'customer_name')],
                ['total', R.num(R.prop(await R.prop($note, 'invoice'), 'total'))]
              )
            : null,
        ],
        ['currency', await Money.of($bid)],
        [
          'paper',
          R.m(
            [
              'html',
              await DocumentRenderer.generic(
                $bid,
                'credit_note',
                await DocumentPaper.forCreditNote($note)
              ),
            ],
            ['size', PaperSize.A4],
            ['url', F.route('admin.customerInvoices.creditNotes.pdf', R.prop($note, 'id'))]
          ),
        ]
      )
    )
  }

  async creditNoteWritten($requestKey: any, $same: any): Promise<any> {
    let $number: any
    $requestKey = R.s($requestKey)
    $same = R.t($same)
    if (!R.t($same)) {
      return R.call(F.back(), 'withErrors', [
        R.m([
          'amount',
          F.__('هذا النموذج أصدر إشعارًا بطلبٍ آخر — حدّث الصفحة ثم أعد إصدار الإشعار.'),
        ]),
      ])
    }
    $number = await R.call(
      R.call(CustomerCreditNote.query().where('business_id', await this.bid()), 'where', [
        'request_key',
        $requestKey,
      ]),
      'value',
      ['number']
    )
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('أُصدر إشعار الدائن :n', R.m(['n', $number]))], ['type', 'success']),
    ])
  }

  async debitNoteShow($note: any): Promise<any> {
    let $bid: any
    $bid = await this.bid()
    $note = await R.call(
      R.call(
        R.call(CustomerDebitNote.query().where('business_id', $bid), 'whereKey', [$note]),
        'with',
        ['invoice']
      ),
      'firstOrFail',
      []
    )
    return Inertia.render(
      'Admin/CustomerInvoices/CreditNoteShow',
      R.m(
        ['kind', 'debit'],
        [
          'note',
          R.m(
            ['id', R.prop($note, 'id')],
            ['number', R.prop($note, 'number')],
            ['amount', R.num(R.prop($note, 'amount'))],
            ['tax_amount', R.num(R.prop($note, 'tax_amount'))],
            [
              'net',
              F.round(R.num(R.prop($note, 'amount')) - R.num(R.prop($note, 'tax_amount')), 3),
            ],
            ['reason', R.prop($note, 'reason')],
            ['issued_at', R.call(F.optional(R.prop($note, 'issued_at')), 'format', ['Y-m-d'])]
          ),
        ],
        [
          'invoice',
          R.t(await R.prop($note, 'invoice'))
            ? R.m(
                ['id', R.prop(await R.prop($note, 'invoice'), 'id')],
                ['number', R.prop(await R.prop($note, 'invoice'), 'number')],
                ['customer', R.prop(await R.prop($note, 'invoice'), 'customer_name')],
                ['total', R.num(R.prop(await R.prop($note, 'invoice'), 'total'))]
              )
            : null,
        ],
        ['currency', await Money.of($bid)],
        [
          'paper',
          R.m(
            [
              'html',
              await DocumentRenderer.generic(
                $bid,
                'credit_note',
                await DocumentPaper.forDebitNote($note)
              ),
            ],
            ['size', PaperSize.A4],
            ['url', F.route('admin.customerInvoices.debitNotes.pdf', R.prop($note, 'id'))]
          ),
        ]
      )
    )
  }

  async deliveryPanel($invoice: any): Promise<any> {
    let $left: any
    await R.call($invoice, 'loadMissing', ['items', 'project', 'deliveryNotes.items'])
    $left = await InvoiceDeliveries.remaining($invoice)
    return R.m(
      [
        'project',
        R.t(await R.prop($invoice, 'project'))
          ? R.m(
              ['id', R.prop(await R.prop($invoice, 'project'), 'id')],
              ['name', R.prop(await R.prop($invoice, 'project'), 'name')],
              ['number', R.prop(await R.prop($invoice, 'project'), 'number')]
            )
          : null,
      ],
      [
        'projects',
        R.call(
          R.call(
            await R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(
                      Project.query().where('business_id', R.prop($invoice, 'business_id')),
                      'whereNotIn',
                      ['status', R.l(Project.DONE, Project.CANCELLED)]
                    ),
                    'where',
                    [
                      ($w: any): any =>
                        R.call(R.call($w, 'whereNull', ['customer_id']), 'orWhere', [
                          'customer_id',
                          R.prop($invoice, 'customer_id'),
                        ]),
                    ]
                  ),
                  'orderByDesc',
                  ['id']
                ),
                'limit',
                [100]
              ),
              'get',
              [R.l('id', 'name', 'number')]
            ),
            'map',
            [
              ($p: any): any =>
                R.m(
                  ['id', R.prop($p, 'id')],
                  ['label', R.s(R.prop($p, 'number')) + ' — ' + R.s(R.prop($p, 'name'))]
                ),
            ]
          ),
          'all',
          []
        ),
      ],
      ['can_deliver', R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)],
      [
        'lines',
        R.call(
          R.call(
            R.call(await R.prop($invoice, 'items'), 'map', [
              ($i: any): any =>
                R.m(
                  ['id', R.prop($i, 'id')],
                  ['description', R.prop($i, 'description')],
                  ['quantity', R.num(R.prop($i, 'quantity'))],
                  ['remaining', R.at($left, R.prop($i, 'id')) ?? 0]
                ),
            ]),
            'values',
            []
          ),
          'all',
          []
        ),
      ],
      [
        'notes',
        R.call(
          R.call(
            await R.call(await R.prop($invoice, 'deliveryNotes'), 'map', [
              async ($n: any) =>
                R.m(
                  ['id', R.prop($n, 'id')],
                  ['number', R.prop($n, 'number')],
                  ['status', R.prop($n, 'status')],
                  [
                    'delivered_at',
                    R.call(F.optional(R.prop($n, 'delivered_at')), 'format', ['Y-m-d']),
                  ],
                  ['driver', R.prop($n, 'driver')],
                  ['recipient', R.prop($n, 'recipient')],
                  ['items_count', await R.call(await R.prop($n, 'items'), 'count', [])],
                  ['cancelled', R.same(R.prop($n, 'status'), InvoiceDeliveries.CANCELLED)]
                ),
            ]),
            'values',
            []
          ),
          'all',
          []
        ),
      ],
      ['recipient', R.prop($invoice, 'attention_to')],
      ['address', R.prop($invoice, 'customer_address')]
    )
  }

  async detach($id: any, $attachment: any): Promise<any> {
    let $invoice: any, $row: any
    $invoice = await this.find($id)
    $row = await R.call(
      R.call(CustomerInvoiceAttachment.query().where('business_id', await this.bid()), 'where', [
        'customer_invoice_id',
        R.prop($invoice, 'id'),
      ]),
      'findOrFail',
      [$attachment]
    )
    await InvoiceAttachments.remove($row)
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('حُذف المرفق')], ['type', 'warning']),
    ])
  }

  async edit($id: any): Promise<any> {
    let $bid: any,
      $invoice: any,
      $user: any,
      $kind: any,
      $draft: any,
      $inclusive: any,
      $state: any,
      $staff: any,
      $lines: any
    $bid = await this.bid()
    $invoice = await this.find($id)
    $user = R.call(F.auth(), 'user', [])
    F.abort_unless(await CustomerInvoiceEdits.mayOpen($user, $invoice), 403)
    await R.call($invoice, 'loadMissing', ['orders', 'items'])
    $kind = await CustomerInvoiceEdits.kind($invoice)
    $draft = R.same($kind, CustomerInvoiceRevision.DRAFT)
    $inclusive = R.t($draft)
      ? await Vat.inclusive($bid)
      : await CustomerInvoiceEdits.inclusiveOf($invoice)
    $state = R.t($draft) ? null : await CustomerInvoiceEdits.state($invoice)
    $staff = R.call(await R.prop($invoice, 'items'), 'keyBy', ['id'])
    $lines = R.t($draft)
      ? R.call(
          R.call(
            await R.call(await R.prop($invoice, 'items'), 'map', [
              async ($i: any) =>
                R.m(
                  ['key', 'i' + R.s(R.prop($i, 'id'))],
                  ['item_id', R.prop($i, 'id')],
                  [
                    'parent_key',
                    R.prop($i, 'parent_item_id') != null
                      ? 'i' + R.s(R.prop($i, 'parent_item_id'))
                      : null,
                  ],
                  ['product_id', R.prop($i, 'product_id')],
                  ['addon_id', R.prop($i, 'addon_id')],
                  ['description', R.prop($i, 'description')],
                  ['quantity', R.num(R.prop($i, 'quantity'))],
                  ['unit_price', R.num(R.prop($i, 'unit_price'))],
                  [
                    'discount',
                    F.round(
                      R.num(R.prop($i, 'discount')) - R.num(R.prop($i, 'loyalty_discount')),
                      3
                    ),
                  ],
                  ['tax_rate', R.num(R.prop($i, 'tax_rate'))],
                  ['line_total', R.num(R.prop($i, 'line_total'))],
                  ['details', await this.lineDetails($i)]
                ),
            ]),
            'values',
            []
          ),
          'all',
          []
        )
      : R.call(
          R.call(
            await R.call(F.collect(R.at($state, 'lines')), 'map', [
              async ($l: any) =>
                R.m(
                  ['key', R.at($l, 'key')],
                  ['item_id', R.at($l, 'item_id') ?? null],
                  ['parent_key', R.at($l, 'parent_key') ?? null],
                  ['product_id', R.at($l, 'product_id') ?? null],
                  ['addon_id', R.at($l, 'addon_id') ?? null],
                  ['description', R.at($l, 'description')],
                  ['quantity', R.num(R.at($l, 'quantity'))],
                  ['unit_price', R.num(R.at($l, 'unit_price'))],
                  [
                    'discount',
                    F.round(
                      R.num(R.at($l, 'discount')) - R.num(R.at($l, 'loyalty_discount') ?? 0),
                      3
                    ),
                  ],
                  ['tax_rate', R.num(R.at($l, 'tax_rate'))],
                  ['line_total', R.num(R.at($l, 'line_total'))],
                  [
                    'details',
                    R.at($l, 'item_id') != null && R.t(R.call($staff, 'has', [R.at($l, 'item_id')]))
                      ? await this.lineDetails(await R.call($staff, 'get', [R.at($l, 'item_id')]))
                      : R.l(),
                  ]
                ),
            ]),
            'values',
            []
          ),
          'all',
          []
        )
    return Inertia.render(
      'Admin/CustomerInvoices/Edit',
      R.m(
        [
          'invoice',
          R.m(
            ['id', R.prop($invoice, 'id')],
            ['number', R.prop($invoice, 'number')],
            ['status', R.prop($invoice, 'status')],
            ['state', await R.call($invoice, 'paymentState', [])],
            ['kind', $kind],
            ['revision', R.int(await R.prop($invoice, 'revision'))],
            ['from_order', R.call(await R.prop($invoice, 'orders'), 'isNotEmpty', [])],
            [
              'orders',
              R.call(
                await R.call(await R.prop($invoice, 'orders'), 'pluck', ['number']),
                'all',
                []
              ),
            ],
            ['customer_id', R.prop($invoice, 'customer_id')],
            ['customer', R.prop($invoice, 'customer_name')],
            ['issued_at', R.call(F.optional(R.prop($invoice, 'issued_at')), 'format', ['Y-m-d'])],
            ['due_at', R.call(F.optional(R.prop($invoice, 'due_at')), 'format', ['Y-m-d'])],
            ['payment_terms_days', R.prop($invoice, 'payment_terms_days')],
            ['branch_id', R.prop($invoice, 'branch_id')],
            ['po_number', R.prop($invoice, 'po_number')],
            ['contract_number', R.prop($invoice, 'contract_number')],
            ['external_reference', R.prop($invoice, 'external_reference')],
            ['department', R.prop($invoice, 'department')],
            ['cost_center', R.prop($invoice, 'cost_center')],
            ['attention_to', R.prop($invoice, 'attention_to')],
            ['notes', await R.prop($invoice, 'notes')],
            ['internal_notes', R.prop($invoice, 'internal_notes')],
            ['subtotal', R.num(R.at($state, 'subtotal') ?? R.prop($invoice, 'subtotal'))],
            [
              'discount_total',
              R.num(R.at($state, 'discount_total') ?? R.prop($invoice, 'discount_total')),
            ],
            ['tax_total', R.num(R.at($state, 'tax_total') ?? R.prop($invoice, 'tax_total'))],
            ['total', R.num(R.at($state, 'total') ?? R.prop($invoice, 'total'))],
            ['issued_total', R.num(R.prop($invoice, 'total'))],
            [
              'effective_total',
              R.t($draft)
                ? R.num(R.prop($invoice, 'total'))
                : await R.call($invoice, 'effectiveTotal', []),
            ],
            ['paid', R.t($draft) ? 0 : await R.call($invoice, 'paidTotal', [])],
            ['credited', R.t($draft) ? 0 : await R.call($invoice, 'creditedTotal', [])],
            ['debited', R.t($draft) ? 0 : await R.call($invoice, 'debitedTotal', [])],
            ['outstanding', await R.call($invoice, 'outstanding', [])],
            ['items', $lines],
            [
              'loyalty',
              R.int(R.prop($invoice, 'loyalty_points')) > 0
                ? R.m(
                    ['points', R.int(R.prop($invoice, 'loyalty_points'))],
                    ['discount', F.round(R.num(R.prop($invoice, 'loyalty_discount')), 3)]
                  )
                : null,
            ]
          ),
        ],
        [
          'customers',
          R.call(
            R.call(
              await R.call(
                R.call(Customer.query().where('business_id', $bid), 'orderBy', ['name']),
                'get',
                [R.l('id', 'name', 'name_en', 'phone', 'payment_terms_days')]
              ),
              'map',
              [
                ($c: any): any =>
                  R.call($c, 'only', [R.l('id', 'name', 'name_en', 'phone', 'payment_terms_days')]),
              ]
            ),
            'all',
            []
          ),
        ],
        [
          'branches',
          R.call(
            await R.call(
              await R.call(
                R.call(Branch.query().where('business_id', $bid), 'orderBy', ['name']),
                'get',
                [R.l('id', 'name')]
              ),
              'map',
              [
                async ($b: any) =>
                  R.m(
                    ['id', R.prop($b, 'id')],
                    ['name', R.prop($b, 'name')],
                    ['allowed', R.t(await R.call($user, 'worksAt', [R.prop($b, 'id')], true))]
                  ),
              ]
            ),
            'all',
            []
          ),
        ],
        ['products', await this.catalogProducts($bid)],
        [
          'addons',
          R.call(
            R.call(
              await R.call(
                R.call(
                  R.call(
                    R.call(Addon.query().where('business_id', $bid), 'where', ['active', true]),
                    'orderBy',
                    ['name']
                  ),
                  'limit',
                  [CustomerInvoiceController.CATALOG_LIMIT]
                ),
                'get',
                [R.l('id', 'name', 'name_en', 'price')]
              ),
              'map',
              [
                ($a: any): any =>
                  R.m(
                    ['id', R.prop($a, 'id')],
                    ['name', R.prop($a, 'name')],
                    ['name_en', R.prop($a, 'name_en')],
                    ['price', R.num(R.prop($a, 'price'))]
                  ),
              ]
            ),
            'all',
            []
          ),
        ],
        [
          'tax_rate',
          R.t($draft)
            ? await Vat.rate($bid)
            : R.num(
                (await R.call(
                  R.call(
                    R.call(
                      R.call(await R.call(F.collect($lines), 'pluck', ['tax_rate']), 'countBy', []),
                      'sortDesc',
                      []
                    ),
                    'keys',
                    []
                  ),
                  'first',
                  []
                )) ?? 0
              ),
        ],
        [
          'tax_rates',
          R.t($draft)
            ? null
            : R.call(
                R.call(
                  R.call(
                    R.call(await R.call(F.collect($lines), 'pluck', ['tax_rate']), 'map', [
                      ($r: any): any => R.num($r),
                    ]),
                    'unique',
                    []
                  ),
                  'values',
                  []
                ),
                'all',
                []
              ),
        ],
        ['tax_inclusive', $inclusive],
        ['today', R.call(F.now(), 'toDateString', [])],
        ['edit_token', R.s(Str.uuid())],
        [
          'bases',
          R.call(
            R.call(
              R.call(F.collect(CustomerInvoiceEdits.BASIS_LABELS), 'map', [
                ($label: any, $value: any): any =>
                  R.m(
                    ['value', $value],
                    [
                      'label',
                      F.in_array($value, CustomerInvoiceEdits.OPEN_BASES, true)
                        ? F.__($label)
                        : R.s(F.__($label)) + ' — ' + R.s(F.__('مسار مستقل لم يُفتح بعد')),
                    ],
                    ['disabled', !F.in_array($value, CustomerInvoiceEdits.OPEN_BASES, true)]
                  ),
              ]),
              'values',
              []
            ),
            'all',
            []
          ),
        ],
        ['standing', R.obj(await CustomerInvoiceEdits.standing($invoice))],
        [
          'may',
          R.m(
            [
              'correct_period',
              R.t(await R.call($user, 'may', [Permissions.CUSTOMER_INVOICE_CORRECT_PERIOD], true)),
            ],
            ['owner', Permissions.isOwner($user)],
            [
              'replace',
              !R.t($draft) &&
                R.t(await R.call($user, 'may', [Permissions.CUSTOMER_INVOICE_CANCEL], true)) &&
                R.t(await R.call($user, 'may', [Permissions.CUSTOMER_INVOICE_EDIT_ISSUED], true)),
            ]
          ),
        ]
      )
    )
  }

  async editPreview($request: any, $id: any): Promise<any> {
    let $invoice: any, $user: any, $rules: any, $data: any, $plan: any, $e: any, $labels: any
    $invoice = await this.find($id)
    $user = R.call(F.auth(), 'user', [])
    F.abort_unless(await CustomerInvoiceEdits.mayOpen($user, $invoice), 403)
    $rules = R.cp(CustomerInvoiceEdits.rules())
    $rules = R.put($rules, ['expected_revision'], R.l('nullable', 'integer', 'min:0'))
    $rules = R.put($rules, ['edit_token'], R.l('nullable', 'string', 'max:64'))
    $data = await R.call($request, 'validate', [
      R.cp($rules),
      R.l(),
      CustomerInvoiceEdits.attributes(),
    ])
    try {
      $plan = await CustomerInvoiceEdits.plan($invoice, $data, $user)
    } catch (err: any) {
      if (R.isA(err, 'RuntimeException')) {
        $e = err
        R.raise(ValidationException.withMessages(R.m(['items', R.call($e, 'getMessage', [])])))
      } else throw err
    }
    $labels = Permissions.actionLabels()
    return R.call(F.response(), 'json', [
      R.m(
        ['changed', R.at($plan, 'changed')],
        ['kind', R.at($plan, 'kind')],
        ['changes', R.at($plan, 'changes')],
        ['lines', R.at($plan, 'lines')],
        ['money', R.at($plan, 'money')],
        ['documents', R.at($plan, 'documents')],
        ['stock', R.at($plan, 'stock')],
        ['period', R.at($plan, 'period')],
        ['needs_reason', R.at($plan, 'needs_reason')],
        ['needs_basis', R.at($plan, 'needs_basis')],
        [
          'missing',
          F.array_map(($a: any): any => R.at($labels, $a) ?? $a, R.at($plan, 'missing_actions')),
        ],
        ['blockers', R.at($plan, 'blockers')],
        ['approval', R.at($plan, 'approval')]
      ),
    ])
  }

  async find($id: any): Promise<any> {
    return await R.call(
      R.call(
        R.call(CustomerInvoice.query().where('business_id', await this.bid()), 'whereKey', [$id]),
        'with',
        ['items', 'customer']
      ),
      'firstOrFail',
      []
    )
  }

  async formTwin($token: any): Promise<any> {
    $token = R.s($token)
    return await R.call(
      R.call(CustomerInvoice.query().where('business_id', await this.bid()), 'where', [
        'form_token',
        $token,
      ]),
      'first',
      []
    )
  }

  async issue($id: any): Promise<any> {
    let $invoice: any, $e: any
    F.abort_if(
      !R.t(
        await R.call(
          R.call(F.auth(), 'user', []),
          'may',
          [Permissions.CUSTOMER_INVOICE_ISSUE],
          true
        )
      ),
      403
    )
    try {
      $invoice = await CustomerInvoices.issue(
        await this.find($id),
        R.call(F.auth(), 'id', []),
        R.call(F.request(), 'input', ['stock_decision'])
      )
    } catch (err: any) {
      if (R.isA(err, 'RuntimeException')) {
        $e = err
        return R.call(F.back(), 'withErrors', [R.m(['invoice', R.call($e, 'getMessage', [])])])
      } else throw err
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(
        ['msg', F.__('صدرت الفاتورة :n', R.m(['n', R.prop($invoice, 'number')]))],
        ['type', 'success']
      ),
    ])
  }

  async lineDetails($item: any): Promise<any> {
    return F.array_values(
      F.array_map(
        ($d: any): any =>
          F.trim(
            R.s(R.t(R.at($d, 'label')) ? R.s(R.at($d, 'label')) + ': ' : '') + R.s(R.at($d, 'text'))
          ),
        R.at(
          R.at(await InvoiceLineDetails.rows(F.collect(R.l($item)), InvoiceLineDetails.STAFF), 0),
          'subs'
        ) ?? R.l()
      )
    )
  }

  static async loyaltyOffer($bid: any, $customer: any, $items: any): Promise<any> {
    let $quote: any
    $bid = R.int($bid)
    $quote = await CustomerInvoices.loyaltyQuote($bid, $customer, $items)
    return R.m(
      ['eligible', R.at($quote, 'eligible')],
      ['reason', R.at($quote, 'reason')],
      ['balance', R.at($quote, 'balance')],
      ['points', R.at($quote, 'max_points')],
      ['discount', R.at($quote, 'max_discount')],
      ['percent', Loyalty.percentOf(await Loyalty.rules($bid), R.at($quote, 'max_points'))]
    )
  }

  async loyaltyProps($invoice: any): Promise<any> {
    let $rows: any, $on: any, $waiting: any
    $rows = await InvoiceLoyalty.rows($invoice)
    $on = await InvoiceLoyalty.on(await this.bid())
    $waiting = await R.call(
      R.call(
        R.call(CustomerPaymentLink.query().where('business_id', await this.bid()), 'where', [
          'customer_invoice_id',
          R.prop($invoice, 'id'),
        ]),
        'where',
        ['meta->loyalty', InvoiceLoyalty.PENDING]
      ),
      'exists',
      []
    )
    if (
      R.same($rows, R.l()) &&
      !R.t($waiting) &&
      (!R.t($on) ||
        !R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED) ||
        R.cmp(await R.call($invoice, 'outstanding', []), 0) <= 0 ||
        R.cmp(await InvoiceLoyalty.eligibleShare($invoice), 0) <= 0)
    ) {
      return null
    }
    return R.m(['on', $on], ['rows', $rows], ['waiting', $waiting])
  }

  async may(): Promise<any> {
    let $user: any
    $user = R.call(F.auth(), 'user', [])
    return R.m(
      ['issue', R.t(await R.call($user, 'may', [Permissions.CUSTOMER_INVOICE_ISSUE], true))],
      ['cancel', R.t(await R.call($user, 'may', [Permissions.CUSTOMER_INVOICE_CANCEL], true))],
      ['credit_note', R.t(await R.call($user, 'may', [Permissions.CUSTOMER_CREDIT_NOTE], true))],
      [
        'credit_note_link',
        R.t(await R.call($user, 'may', [Permissions.CUSTOMER_CREDIT_NOTE_LINK], true)),
      ],
      ['brand', R.t(await R.call($user, 'allows', ['settings'], true))],
      ['pay', R.t(await R.call($user, 'may', [Permissions.CUSTOMER_PAYMENT_CREATE], true))],
      ['payment_link', R.t(await R.call($user, 'may', [Permissions.PAYMENT_LINK_CREATE], true))]
    )
  }

  async missingForWaiting($invoice: any): Promise<any> {
    let $user: any, $missing: any, $count: any
    if (!R.t(await BoutiqueInvoicePieces.readsOn($invoice))) {
      return null
    }
    $user = R.call(F.auth(), 'user', [])
    $missing = F.array_values(
      F.array_map(
        ($p: any): any => {
          $p = R.s($p)
          return F.__(R.at(Permissions.ACTIONS, $p))
        },
        await F.array_filter(
          R.l(Permissions.CUSTOMER_CREDIT_NOTE, Permissions.BOUTIQUE_INVOICE_MONEY),
          async ($p: any) => {
            $p = R.s($p)
            return !R.t(await R.call($user, 'may', [$p], true))
          }
        )
      )
    )
    if (
      R.same($missing, R.l()) ||
      !R.t(($count = F.count(await BoutiqueInvoicePieces.waiting($invoice))))
    ) {
      return null
    }
    return R.m(['count', $count], ['missing', $missing])
  }

  static async paper(
    $bid: any,
    $invoice: any,
    $paid: any,
    $outstanding: any,
    $bank: any,
    $override: any = null,
    $options: any = R.l()
  ): Promise<any> {
    let $tpl: any, $brand: any, $snapshot: any, $stamped: any, _t1: any
    $bid = R.int($bid)
    $paid = R.num($paid)
    $outstanding = R.num($outstanding)
    $tpl = await DocumentTemplates.settings($bid, CustomerInvoiceController.PAPER_TYPE, $override)
    $brand = R.cp(await InvoiceBranding.paper($bid))
    if (!R.t(R.at($tpl, 'show_logo'))) {
      R.unset($brand, ['logo'])
    }
    $snapshot = await Snapshot.of($invoice, $bid)
    if (!R.same(($stamped = Snapshot.seller($snapshot)), R.l())) {
      $brand = R.cp(
        R.add(
          F.array_intersect_key(
            F.array_filter(Arr.except($stamped, R.l('name', 'address'))),
            R.cp($brand)
          ),
          $brand
        )
      )
    }
    return F.view(
      R.s(Version.views(R.at($options, 'version') ?? null)) + '.customer-invoice',
      R.m(
        ['invoice', $invoice],
        ['currency', R.t((_t1 = Snapshot.currency($snapshot))) ? _t1 : await Money.of($bid)],
        ['tokens', await Branding.tokens($bid, DocumentRenderer.scale(R.s(R.at($tpl, 'font'))))],
        ['coverImage', await Branding.cover($bid)],
        ['paper', PaperSize.A4],
        ['paperUrl', R.at($options, 'paperUrl') ?? ''],
        ['business', R.cp($brand)],
        ['headerNote', R.at($tpl, 'header')],
        ['footerNote', R.at($tpl, 'footer')],
        ['showNotes', R.t(R.at($tpl, 'show_notes'))],
        ['scale', DocumentRenderer.scale(R.s(R.at($tpl, 'font')))],
        [
          'vatNumber',
          R.t(await Vat.enabled($bid)) && R.t(R.at($tpl, 'show_vat_no'))
            ? R.t(Snapshot.stamped($invoice))
              ? Snapshot.vat($snapshot)
              : await Paper.vatNumber($bid)
            : '',
        ],
        [
          'crNumber',
          R.t(Snapshot.stamped($invoice)) ? Snapshot.cr($snapshot) : await Paper.crNumber($bid),
        ],
        ['paid', $paid],
        ['outstanding', $outstanding],
        ['bank', $bank],
        ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
      )
    )
  }

  async paymentShow($id: any): Promise<any> {
    let $bid: any, $payment: any
    $bid = await this.bid()
    $payment = await R.call(
      R.call(
        R.call(CustomerPayment.query().where('business_id', $bid), 'whereKey', [$id]),
        'with',
        ['customer', 'bankAccount', 'allocations.invoice']
      ),
      'firstOrFail',
      []
    )
    return Inertia.render(
      'Admin/CustomerInvoices/ReceiptShow',
      R.m(
        [
          'receipt',
          R.m(
            ['id', R.prop($payment, 'id')],
            ['number', R.prop($payment, 'number')],
            ['amount', R.num(R.prop($payment, 'amount'))],
            ['allocated', await R.call($payment, 'allocatedTotal', [])],
            ['unallocated', await R.call($payment, 'unallocated', [])],
            ['method', R.prop($payment, 'method')],
            ['bank', R.prop(F.optional(await R.prop($payment, 'bankAccount')), 'name')],
            ['reference', R.prop($payment, 'external_reference')],
            [
              'occurred_at',
              R.call(F.optional(R.prop($payment, 'occurred_at')), 'format', ['Y-m-d']),
            ],
            ['notes', await R.prop($payment, 'notes')],
            ['customer', R.prop(F.optional(await R.prop($payment, 'customer')), 'name')],
            ['customer_id', R.prop($payment, 'customer_id')],
            ['cheque_status', R.prop($payment, 'cheque_status')],
            [
              'cheque_due_at',
              R.t(R.prop($payment, 'cheque_due_at'))
                ? R.s(R.prop($payment, 'cheque_due_at'))
                : null,
            ],
            [
              'cancelled_at',
              R.call(F.optional(R.prop($payment, 'cancelled_at')), 'format', ['Y-m-d']),
            ],
            ['cancellation_reason', R.prop($payment, 'cancellation_reason')],
            [
              'allocations',
              R.call(
                await R.call(await R.prop($payment, 'allocations'), 'map', [
                  async ($a: any) =>
                    R.m(
                      ['id', R.prop($a, 'id')],
                      ['amount', R.num(R.prop($a, 'amount'))],
                      ['invoice_id', R.prop($a, 'customer_invoice_id')],
                      ['invoice', R.prop(F.optional(await R.prop($a, 'invoice')), 'number')]
                    ),
                ]),
                'all',
                []
              ),
            ]
          ),
        ],
        ['currency', await Money.of($bid)],
        [
          'can',
          R.m([
            'cancel',
            R.t(
              await R.call(
                R.call(F.auth(), 'user', []),
                'may',
                [Permissions.CUSTOMER_PAYMENT_CANCEL],
                true
              )
            ),
          ]),
        ],
        [
          'paper',
          R.m(
            [
              'html',
              await DocumentRenderer.generic(
                $bid,
                'customer_receipt',
                await DocumentPaper.forCustomerReceipt($payment)
              ),
            ],
            ['size', PaperSize.A4],
            ['url', F.route('admin.customerPayments.pdf', R.prop($payment, 'id'))]
          ),
        ]
      )
    )
  }

  async preparationProps($invoice: any): Promise<any> {
    let $bid: any, $on: any, $prep: any, $paid: any, $job: any, $manages: any, $closed: any
    $bid = R.int(R.prop($invoice, 'business_id'))
    $on = await CustomerInvoicePreparations.on($bid)
    $prep = await R.prop($invoice, 'preparation')
    if (!R.t($on) && !R.t($prep)) {
      return null
    }
    $paid = await CustomerInvoicePreparations.paid($invoice)
    $job = R.t($prep) ? await PrintJobs.forPreparation($prep) : null
    $manages = R.t(
      await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.CUSTOMER_INVOICE_ISSUE], true)
    )
    $closed =
      R.t($prep) && F.in_array(R.prop($prep, 'status'), CustomerInvoicePreparations.CLOSED, true)
    return R.m(
      ['enabled', $on],
      [
        'attachable',
        R.t($on) &&
          R.t($manages) &&
          !R.t($prep) &&
          F.in_array(
            R.prop($invoice, 'status'),
            R.l(CustomerInvoice.DRAFT, CustomerInvoice.ISSUED),
            true
          ) &&
          !R.t($paid) &&
          !R.t(await R.call($invoice, 'coversOrders', [])),
      ],
      [
        'editable',
        R.t($on) &&
          R.t($manages) &&
          R.t($prep) &&
          !R.t($closed) &&
          !R.same(R.prop($invoice, 'status'), CustomerInvoice.CANCELLED),
      ],
      ['removable', R.t($on) && R.t($manages) && R.t($prep) && !R.t(R.call($prep, 'isActive', []))],
      [
        'activatable',
        R.t($on) &&
          R.t($prep) &&
          !R.t(R.call($prep, 'isActive', [])) &&
          R.t($paid) &&
          R.t(
            await R.call(
              R.call(F.auth(), 'user', []),
              'may',
              [Permissions.CUSTOMER_PAYMENT_CREATE],
              true
            )
          ),
      ],
      ['paid', $paid],
      ['data', R.t($prep) ? await CustomerInvoicePreparations.formData($prep) : null],
      ['active', R.t(R.call($prep, 'isActive', [], true))],
      ['status', R.prop($prep, 'status')],
      ['activated_at', R.call(F.optional(R.prop($prep, 'activated_at')), 'format', ['Y-m-d H:i'])],
      ['activation_source', R.prop($prep, 'activation_source')],
      ['activation_error', R.prop($prep, 'activation_error')],
      [
        'waiting_for',
        R.t($prep) && !R.t(R.call($prep, 'isActive', []))
          ? await CustomerInvoicePreparations.blocker($prep, $invoice)
          : null,
      ],
      ['print', PrintJobs.card($job)],
      ['options', R.t($on) ? await CustomerInvoicePreparations.options($bid) : null]
    )
  }

  async preview($request: any): Promise<any> {
    let $bid: any, $data: any, $customer: any, $items: any, $invoice: any, $pieces: any
    $bid = await this.bid()
    $data = await R.call($request, 'validate', [
      R.add(
        R.add(
          R.m(
            ['customer_id', R.l('nullable', 'integer')],
            ['issued_at', R.l('nullable', 'date')],
            ['due_at', R.l('nullable', 'date')],
            ['payment_terms_days', R.l('nullable', 'integer', 'min:0', 'max:365')],
            ['po_number', R.l('nullable', 'string', 'max:60')],
            ['contract_number', R.l('nullable', 'string', 'max:60')],
            ['external_reference', R.l('nullable', 'string', 'max:60')],
            ['department', R.l('nullable', 'string', 'max:120')],
            ['cost_center', R.l('nullable', 'string', 'max:60')],
            ['attention_to', R.l('nullable', 'string', 'max:120')],
            ['notes', R.l('nullable', 'string', 'max:2000')],
            ['items', R.l('nullable', 'array')],
            ['items.*.product_id', R.l('nullable', 'integer')],
            ['items.*.addon_id', R.l('nullable', 'integer')],
            ['items.*.description', R.l('nullable', 'string', 'max:255')],
            ['items.*.quantity', R.l('nullable', 'numeric')],
            ['items.*.unit_price', R.l('nullable', 'numeric')],
            ['items.*.discount', R.l('nullable', 'numeric', 'min:0')],
            ['items.*.tax_rate', R.l('nullable', 'numeric', 'min:0', 'max:100')],
            ['bank_account_id', R.l('nullable', 'integer')],
            ['redeem_points', R.l('nullable', 'integer', 'min:0')]
          ),
          InvoiceLineDetails.rules()
        ),
        R.m(['lang', R.l('nullable', 'string', Rule.in(InvoiceBranding.LANGUAGES))])
      ),
    ])
    $customer = !!R.t(R.at($data, 'customer_id'))
      ? await R.call(
          R.call(Customer.query().where('business_id', $bid), 'whereKey', [
            R.at($data, 'customer_id'),
          ]),
          'first',
          []
        )
      : null
    $items = F.array_map(
      ($line: any): any => {
        $line = R.cp($line)
        if ((R.at($line, 'tax_rate') ?? null) == null) {
          R.unset($line, ['tax_rate'])
        }
        return $line
      },
      R.at($data, 'items') ?? R.l()
    )
    $items = await InvoiceLineDetails.expand($bid, $items, false)
    $invoice = await CustomerInvoices.draft($bid, $customer, $data, $items)
    return R.call(F.response(), 'json', [
      R.m(
        [
          'loyalty',
          $customer != null
            ? await CustomerInvoiceController.loyaltyOffer($bid, $customer, $items)
            : null,
        ],
        [
          'totals',
          R.m(
            ['subtotal', R.num(R.prop($invoice, 'subtotal'))],
            ['discount', R.num(R.prop($invoice, 'discount_total'))],
            ['tax', R.num(R.prop($invoice, 'tax_total'))],
            ['total', R.num(R.prop($invoice, 'total'))],
            ['loyalty_points', R.int(R.prop($invoice, 'loyalty_points'))],
            ['loyalty_discount', R.num(R.prop($invoice, 'loyalty_discount'))]
          ),
        ],
        R.spread(
          ($pieces = await BoutiqueInvoicePieces.preview(
            $invoice,
            await BoutiqueAccess.read(R.call(F.auth(), 'user', [])),
            true
          )) != null
            ? R.m(['boutique_pieces', $pieces])
            : R.l()
        ),
        [
          'html',
          await InvoiceBranding.render(
            $bid,
            R.at($data, 'lang') ?? null,
            async () =>
              await R.call(
                await CustomerInvoiceController.paper(
                  $bid,
                  $invoice,
                  0,
                  R.num(R.prop($invoice, 'total')),
                  await this.previewBank($bid, R.at($data, 'bank_account_id') ?? null)
                ),
                'render',
                []
              )
          ),
        ]
      ),
    ])
  }

  async previewBank($bid: any, $accountId: any): Promise<any> {
    let $q: any
    $bid = R.int($bid)
    $q = BankAccount.query().where('business_id', $bid)
    return R.t($accountId)
      ? ((await R.call(R.call(R.call($q, 'clone', []), 'whereKey', [$accountId]), 'first', [])) ??
          (await R.call(R.call($q, 'orderBy', ['id']), 'first', [])))
      : await R.call(R.call($q, 'orderBy', ['id']), 'first', [])
  }

  async remind($id: any): Promise<any> {
    let $invoice: any, _t1: any, $phone: any, $text: any
    $invoice = await this.find($id)
    if (R.cmp(await R.call($invoice, 'outstanding', []), 0) <= 0) {
      return R.call(F.back(), 'with', [
        'toast',
        R.m(['msg', F.__('لا مبلغ مستحقًّا على هذه الفاتورة.')], ['type', 'danger']),
      ])
    }
    $phone = WhatsAppPhone.normalize(
      R.t((_t1 = R.prop(await R.prop($invoice, 'customer'), 'contact_phone')))
        ? _t1
        : R.prop(await R.prop($invoice, 'customer'), 'phone')
    )
    if (!R.t($phone)) {
      return R.call(F.back(), 'with', [
        'toast',
        R.m(['msg', F.__('لا رقم واتساب لهذا العميل — أضِفه في صفحته.')], ['type', 'danger']),
      ])
    }
    $text = F.__(
      ':shop — تذكير بفاتورة :number. المبلغ المستحق :amount:due',
      R.m(
        ['shop', await Demo.businessName()],
        ['number', R.prop($invoice, 'number')],
        ['amount', F.number_format(await R.call($invoice, 'outstanding', []), 3)],
        [
          'due',
          R.t(R.prop($invoice, 'due_at'))
            ? '، ' +
              R.s(F.__('تاريخ الاستحقاق ')) +
              R.s(R.call(R.prop($invoice, 'due_at'), 'format', ['Y-m-d']))
            : '',
        ]
      )
    )
    await Activity.log(
      'updated',
      'أعدّ تذكير سداد للفاتورة ' + R.s(R.prop($invoice, 'number')),
      R.m(['subject_id', R.prop($invoice, 'id')], ['subject_type', 'customer_invoice'])
    )
    return R.call(F.back(), 'with', [
      'toast',
      R.m(
        ['msg', F.__('جُهِّز التذكير — افتح واتساب واضغط «إرسال» فيه.')],
        ['type', 'info'],
        [
          'link',
          R.m(
            ['url', 'https://wa.me/' + R.s($phone) + '?text=' + R.s(F.rawurlencode($text))],
            ['label', F.__('فتح واتساب')]
          ),
        ]
      ),
    ])
  }

  async removePreparation($id: any): Promise<any> {
    let $invoice: any
    F.abort_unless(
      await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.CUSTOMER_INVOICE_ISSUE], true),
      403
    )
    $invoice = await this.find($id)
    F.abort_unless(await CustomerInvoicePreparations.on(await this.bid()), 404)
    await CustomerInvoicePreparations.remove($invoice)
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('أُلغي طلب التجهيز')], ['type', 'success']),
    ])
  }

  async replace($request: any, $id: any): Promise<any> {
    let $invoice: any, $user: any, $data: any, $customer: any, $draft: any, $token: any, $e: any
    $invoice = await this.find($id)
    $user = R.call(F.auth(), 'user', [])
    F.abort_unless(
      R.t(await R.call($user, 'may', [Permissions.CUSTOMER_INVOICE_CANCEL], true)) &&
        R.t(await R.call($user, 'may', [Permissions.CUSTOMER_INVOICE_EDIT_ISSUED])),
      403
    )
    $data = await R.call($request, 'validate', [
      R.m(
        ['customer_id', R.l('required', 'integer')],
        ['reason', R.l('required', 'string', 'max:' + R.s(CustomerInvoiceEdits.REASON_MAX))]
      ),
      R.l(),
      R.m(['customer_id', F.__('العميل')], ['reason', F.__('سبب الاستبدال')]),
    ])
    $customer = await R.call(
      R.call(Customer.query().where('business_id', await this.bid()), 'whereKey', [
        R.at($data, 'customer_id'),
      ]),
      'first',
      []
    )
    if (!R.t($customer)) {
      R.raise(
        ValidationException.withMessages(
          R.m(['customer_id', F.__('هذا العميل ليس من عملاء متجرك.')])
        )
      )
    }
    try {
      $draft = await CustomerInvoiceEdits.replace($invoice, $customer, R.at($data, 'reason'), $user)
    } catch (err: any) {
      if (R.isA(err, 'App\\Support\\NeedsApproval')) {
        $token =
          'replace:' +
          R.s(R.prop($invoice, 'id')) +
          ':' +
          R.s(
            await R.call(
              R.call(
                R.call(
                  FinancialCorrection.query().where('business_id', await this.bid()),
                  'where',
                  ['customer_invoice_id', R.prop($invoice, 'id')]
                ),
                'where',
                ['status', '!=', FinancialCorrection.PENDING]
              ),
              'count',
              []
            )
          )
        return await this.requestCorrection(
          async () =>
            await FinancialCorrections.requestReplace(
              $invoice,
              $customer,
              R.at($data, 'reason'),
              $token,
              $user
            ),
          $invoice,
          'replace'
        )
      } else if (R.isA(err, 'Illuminate\\Auth\\Access\\AuthorizationException')) {
        $e = err
        F.abort(403, R.call($e, 'getMessage', []))
      } else if (R.isA(err, 'RuntimeException')) {
        $e = err
        R.raise(ValidationException.withMessages(R.m(['replace', R.call($e, 'getMessage', [])])))
      } else throw err
    }
    return R.call(
      R.call(F.redirect(), 'route', ['admin.customerInvoices.show', R.prop($draft, 'id')]),
      'with',
      [
        'toast',
        R.m(
          [
            'msg',
            F.__(
              'أُلغيت الفاتورة :n وكُتبت بديلتها مسودة للعميل :c — راجعها ثم أصدرها.',
              R.m(['n', R.prop($invoice, 'number')], ['c', R.prop($customer, 'name')])
            ),
          ],
          ['type', 'success']
        ),
      ]
    )
  }

  async requestCorrection(
    $request: any,
    $invoice: any,
    $field: any = 'edit',
    $sent: any = null
  ): Promise<any> {
    let $e: any
    $field = R.s($field)
    if ($sent != null) $sent = R.s($sent)
    try {
      await R.fn($request)()
    } catch (err: any) {
      if (R.isA(err, 'Illuminate\\Auth\\Access\\AuthorizationException')) {
        $e = err
        F.abort(403, R.call($e, 'getMessage', []))
      } else if (R.isA(err, 'RuntimeException')) {
        $e = err
        R.raise(ValidationException.withMessages(R.m([$field, R.call($e, 'getMessage', [])])))
      } else throw err
    }
    return R.call(
      R.call(F.redirect(), 'route', ['admin.customerInvoices.show', R.prop($invoice, 'id')]),
      'with',
      [
        'toast',
        R.m(
          [
            'msg',
            $sent ??
              F.__(
                'أُرسل تصحيح الفاتورة :n للاعتماد — لا يتغيّر شيء حتى يعتمده موظف آخر.',
                R.m(['n', R.prop($invoice, 'number')])
              ),
          ],
          ['type', 'info']
        ),
      ]
    )
  }

  async revisionsOf($invoice: any): Promise<any> {
    let $approvers: any
    if (
      !R.t(
        await R.call(
          R.call(F.auth(), 'user', []),
          'may',
          [Permissions.CUSTOMER_INVOICE_HISTORY],
          true
        )
      )
    ) {
      return null
    }
    $approvers = await R.call(
      await R.call(
        R.call(
          R.call(
            R.call(
              FinancialCorrection.query().where('business_id', R.prop($invoice, 'business_id')),
              'where',
              ['customer_invoice_id', R.prop($invoice, 'id')]
            ),
            'whereNotNull',
            ['customer_invoice_revision_id']
          ),
          'with',
          ['decider:id,name']
        ),
        'get',
        []
      ),
      'mapWithKeys',
      [
        async ($c: any) =>
          R.m([
            R.prop($c, 'customer_invoice_revision_id'),
            R.prop(await R.prop($c, 'decider'), 'name'),
          ]),
      ]
    )
    return R.call(
      await R.call(
        await R.call(
          R.call(R.call($invoice, 'revisions', []), 'with', [
            'author:id,name',
            'creditNote',
            'debitNote',
          ]),
          'get',
          []
        ),
        'map',
        [
          async ($r: any) =>
            R.m(
              ['approved_by', R.at($approvers, R.prop($r, 'id')) ?? null],
              ['revision', await R.prop($r, 'revision')],
              ['kind', R.prop($r, 'kind')],
              [
                'basis',
                R.t(R.prop($r, 'basis'))
                  ? F.__(
                      R.at(CustomerInvoiceEdits.BASIS_LABELS, R.prop($r, 'basis')) ??
                        R.prop($r, 'basis')
                    )
                  : null,
              ],
              ['reason', R.prop($r, 'reason')],
              ['at', R.call(F.optional(R.prop($r, 'created_at')), 'format', ['Y-m-d H:i'])],
              ['by', R.prop(await R.prop($r, 'author'), 'name')],
              ['total_before', R.num(R.prop($r, 'total_before'))],
              ['total_after', R.num(R.prop($r, 'total_after'))],
              ['tax_before', R.num(R.prop($r, 'tax_before'))],
              ['tax_after', R.num(R.prop($r, 'tax_after'))],
              ['paid_at_edit', R.num(R.prop($r, 'paid_at_edit'))],
              ['fields', R.at(R.prop($r, 'changes'), 'fields') ?? R.l()],
              ['lines', R.at(R.prop($r, 'changes'), 'lines') ?? R.l()],
              [
                'customer_credit',
                R.num(R.at(R.at(R.prop($r, 'changes'), 'money'), 'customer_credit') ?? 0),
              ],
              [
                'documents',
                F.array_values(
                  F.array_filter(
                    R.l(
                      R.t(await R.prop($r, 'debitNote'))
                        ? R.m(
                            ['kind', 'debit'],
                            ['number', R.prop(await R.prop($r, 'debitNote'), 'number')],
                            ['amount', R.num(R.prop(await R.prop($r, 'debitNote'), 'amount'))],
                            [
                              'url',
                              F.route(
                                'admin.customerInvoices.debitNotes.show',
                                R.prop(await R.prop($r, 'debitNote'), 'id')
                              ),
                            ]
                          )
                        : null,
                      R.t(await R.prop($r, 'creditNote'))
                        ? R.m(
                            ['kind', 'credit'],
                            ['number', R.prop(await R.prop($r, 'creditNote'), 'number')],
                            ['amount', R.num(R.prop(await R.prop($r, 'creditNote'), 'amount'))],
                            [
                              'url',
                              F.route(
                                'admin.customerInvoices.creditNotes.show',
                                R.prop(await R.prop($r, 'creditNote'), 'id')
                              ),
                            ]
                          )
                        : null
                    )
                  )
                ),
              ]
            ),
        ]
      ),
      'all',
      []
    )
  }

  async row($i: any): Promise<any> {
    let _t1: any, _t2: any
    return R.m(
      ['id', R.prop($i, 'id')],
      ['number', R.prop($i, 'number')],
      [
        'customer',
        R.prop(await R.prop($i, 'customer'), 'name') ?? R.prop($i, 'customer_name') ?? '—',
      ],
      [
        'customer_phone',
        R.t((_t1 = R.prop(await R.prop($i, 'customer'), 'phone')))
          ? _t1
          : R.t((_t2 = R.prop(await R.prop($i, 'customer'), 'contact_phone')))
            ? _t2
            : null,
      ],
      ['customer_id', R.prop($i, 'customer_id')],
      ['status', R.prop($i, 'status')],
      ['state', await R.call($i, 'paymentState', [])],
      ['issued_at', R.call(F.optional(R.prop($i, 'issued_at')), 'format', ['Y-m-d'])],
      ['due_at', R.call(F.optional(R.prop($i, 'due_at')), 'format', ['Y-m-d'])],
      ['total', R.num(R.prop($i, 'total'))],
      ['paid', await R.call($i, 'paidTotal', [])],
      ['outstanding', await R.call($i, 'outstanding', [])],
      ['days_overdue', await R.call($i, 'daysOverdue', [])],
      ['po_number', R.prop($i, 'po_number')]
    )
  }

  async savePreparation($request: any, $id: any): Promise<any> {
    let $invoice: any, $data: any, $effect: any
    F.abort_unless(
      await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.CUSTOMER_INVOICE_ISSUE], true),
      403
    )
    $invoice = await this.find($id)
    F.abort_unless(await CustomerInvoicePreparations.on(await this.bid()), 404)
    R.call($request, 'merge', [
      R.m([
        'preparation',
        F.array_merge(R.arr(R.call($request, 'input', ['preparation'])), R.m(['enabled', true])),
      ]),
    ])
    $data =
      R.at(
        await R.call($request, 'validate', [
          await CustomerInvoicePreparations.rules(await this.bid()),
          R.l(),
          CustomerInvoicePreparations.attributes(),
        ]),
        'preparation'
      ) ?? R.l()
    if (
      !R.t(await R.prop($invoice, 'preparation')) &&
      R.t(await CustomerInvoicePreparations.paid($invoice))
    ) {
      R.raise(
        ValidationException.withMessages(
          R.m(['preparation', F.__('الفاتورة مسدّدة — يُطلب التجهيز لفاتورة لم تُسدَّد بعد.')])
        )
      )
    }
    $effect = R.l()
    await CustomerInvoicePreparations.save($invoice, $data, R.call(F.auth(), 'id', []), $effect)
    return R.call(F.back(), 'with', [
      'toast',
      R.m(
        [
          'msg',
          R.t(R.at($effect, 'reprinted'))
            ? F.__(
                'حُفظ طلب التجهيز — وكُتبت ورقة داخلية جديدة لطابور الصندوق، فالمطبوعة قبل التعديل لم تعد صحيحة.'
              )
            : F.__('حُفظ طلب التجهيز'),
        ],
        ['type', 'success']
      ),
    ])
  }

  async sendWhatsApp($id: any): Promise<any> {
    let $invoice: any,
      $result: any,
      _t1: any,
      $reason: any,
      $toast: any,
      _t2: any,
      $phone: any,
      $url: any
    $invoice = await this.find($id)
    $result = await WhatsAppAutomation.sendInvoiceNow($invoice)
    if (R.at($result, 'state') === 'queued') {
      await Activity.log(
        'updated',
        'أدرج إرسال الفاتورة ' + R.s(R.prop($invoice, 'number')) + ' عبر واتساب',
        R.m(['subject_id', R.prop($invoice, 'id')], ['subject_type', 'customer_invoice'])
      )
      return R.call(F.back(), 'with', [
        'toast',
        R.m(
          [
            'msg',
            F.__(
              'أُدرجت الفاتورة في طابور واتساب — الحالة تظهر أسفل الصفحة ولا تُعدّ مُرسَلةً حتى تخرج.'
            ),
          ],
          ['type', 'success']
        ),
      ])
    }
    if (R.at($result, 'state') === 'duplicate') {
      return R.call(F.back(), 'with', [
        'toast',
        R.m(
          [
            'msg',
            F.__(
              'أُرسلت هذه الفاتورة قبل قليل (:status) — لا تُرسَل مرّتين متتاليتين.',
              R.m(['status', WhatsAppStatus.label(R.s(R.prop(R.at($result, 'message'), 'status')))])
            ),
          ],
          ['type', 'info']
        ),
      ])
    }
    if (R.at($result, 'state') === 'busy') {
      return R.call(F.back(), 'with', [
        'toast',
        R.m(['msg', F.__('طلبُ إرسالٍ لهذه الفاتورة قيد المعالجة — انتظر لحظة.')], ['type', 'info']),
      ])
    }
    $reason =
      R.at($result, 'state') === 'unavailable'
        ? InvoiceWhatsAppSend.reason(R.at($result, 'code'))
        : R.t((_t1 = InvoiceWhatsAppSend.reason(R.at($result, 'code'))))
          ? _t1
          : F.__('تعذّر إدراج الرسالة — لم يُرسَل شيء.')
    $toast = R.m(
      ['msg', R.s($reason) + ' ' + R.s(F.__('لم يُرسَل شيء — يمكنك المشاركة يدويًّا.'))],
      ['type', 'danger']
    )
    $phone = WhatsAppPhone.normalize(
      R.t((_t2 = R.prop(await R.prop($invoice, 'customer'), 'contact_phone')))
        ? _t2
        : R.prop(await R.prop($invoice, 'customer'), 'phone')
    )
    $url = await PublicDocument.url($invoice)
    if (R.t($phone) && R.t($url)) {
      $toast = R.put(
        $toast,
        ['link'],
        R.m(
          [
            'url',
            'https://wa.me/' +
              R.s($phone) +
              '?text=' +
              R.s(
                F.rawurlencode(
                  R.s(await Demo.businessName()) +
                    ' — ' +
                    R.s(F.__('فاتورة')) +
                    ' ' +
                    R.s(R.prop($invoice, 'number')) +
                    ' ' +
                    R.s($url)
                )
              ),
          ],
          ['label', F.__('مشاركة يدويّة عبر واتساب')]
        )
      )
    }
    return R.call(F.back(), 'with', ['toast', R.cp($toast)])
  }

  async show($id: any): Promise<any> {
    let $invoice: any,
      $shown: any,
      $stockQuestion: any,
      $pieces: any,
      $missing: any,
      $corrections: any
    $invoice = await this.find($id)
    $shown = await CustomerInvoiceEdits.correctionsShown($invoice)
    return Inertia.render(
      'Admin/CustomerInvoices/Show',
      R.m(
        ['may', await this.may()],
        R.spread(
          ($stockQuestion = await InvoiceStock.question($invoice)) != null
            ? R.m(['stockQuestion', $stockQuestion])
            : R.l()
        ),
        R.spread(
          R.t(Quotations.hosted(await Business.query().find(R.prop($invoice, 'business_id'))))
            ? R.m(['deliveryPanel', await this.deliveryPanel($invoice)])
            : R.l()
        ),
        [
          'paymentLinks',
          await PaymentLinks.panel(await this.bid(), ($q: any): any =>
            R.call($q, 'where', ['customer_invoice_id', R.prop($invoice, 'id')])
          ),
        ],
        ['paymentLinkFailure', PaymentLinks.failureRow(await PaymentLinks.lastFailure($invoice))],
        ['collection', await this.collectionOf($invoice)],
        [
          'mayOpenReceipts',
          R.t(await R.call(R.call(F.auth(), 'user', []), 'allows', ['finance'], true)),
        ],
        ['preparation', await this.preparationProps($invoice)],
        ['loyalty', await this.loyaltyProps($invoice)],
        R.spread(
          R.t(await BoutiqueInvoiceDues.readsOn($invoice))
            ? R.m(
                ['boutiquePieces', await BoutiqueInvoiceDues.pieces($invoice)],
                [
                  'boutiqueShares',
                  R.t(await BoutiqueAccess.read(R.call(F.auth(), 'user', [])))
                    ? await BoutiqueInvoiceDues.of($invoice)
                    : R.l(),
                ]
              )
            : R.l()
        ),
        R.spread(
          R.t(await BoutiqueInvoicePieces.readsOn($invoice))
            ? R.m([
                'boutiqueWaiting',
                R.t(
                  await R.call(
                    R.call(F.auth(), 'user', []),
                    'may',
                    [Permissions.CUSTOMER_CREDIT_NOTE],
                    true
                  )
                ) &&
                R.t(
                  await R.call(
                    R.call(F.auth(), 'user', []),
                    'may',
                    [Permissions.BOUTIQUE_INVOICE_MONEY],
                    true
                  )
                )
                  ? await BoutiqueInvoicePieces.waiting($invoice)
                  : R.l(),
              ])
            : R.l()
        ),
        R.spread(
          R.same(R.prop($invoice, 'status'), CustomerInvoice.DRAFT) &&
            ($pieces = await BoutiqueInvoicePieces.preview(
              $invoice,
              await BoutiqueAccess.read(R.call(F.auth(), 'user', []))
            )) != null
            ? R.m(['boutiquePiecesPreview', $pieces])
            : R.l()
        ),
        R.spread(
          ($missing = await this.missingForWaiting($invoice)) != null
            ? R.m(['boutiqueWaitingNeeds', $missing])
            : R.l()
        ),
        ['bank_accounts', await this.bankAccounts()],
        ['methods', CustomerPayments.METHODS],
        ['bank_methods', CustomerInvoices.bankMethods()],
        R.spread(
          R.t($shown)
            ? R.m(
                [
                  'mayEdit',
                  R.t(await CustomerInvoiceEdits.mayOpen(R.call(F.auth(), 'user', []), $invoice)) &&
                    R.t(await CustomerInvoiceEdits.on(R.int(R.prop($invoice, 'business_id')))),
                ],
                ['revisions', await this.revisionsOf($invoice)]
              )
            : R.l()
        ),
        R.spread(
          !R.same(($corrections = await this.correctionsOf($invoice)), R.l()) ||
            R.t(await FinancialCorrections.required(R.int(R.prop($invoice, 'business_id'))))
            ? R.m(['corrections', $corrections])
            : R.l()
        ),
        R.spread(
          R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)
            ? R.m(['whatsappSend', await InvoiceWhatsAppSend.panel($invoice)])
            : R.l()
        ),
        [
          'invoice',
          R.add(
            await this.row($invoice),
            R.m(
              R.spread(
                R.t($shown)
                  ? R.m(
                      ['revision', R.int(await R.prop($invoice, 'revision'))],
                      [
                        'debited',
                        R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)
                          ? await R.call($invoice, 'debitedTotal', [])
                          : 0,
                      ],
                      [
                        'effective_total',
                        R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)
                          ? await R.call($invoice, 'effectiveTotal', [])
                          : R.num(R.prop($invoice, 'total')),
                      ],
                      [
                        'replaces',
                        R.t(R.prop($invoice, 'replaces_invoice_id'))
                          ? R.m(
                              ['id', R.int(R.prop($invoice, 'replaces_invoice_id'))],
                              [
                                'number',
                                await R.call(
                                  R.call(
                                    CustomerInvoice.query().where('business_id', await this.bid()),
                                    'whereKey',
                                    [R.prop($invoice, 'replaces_invoice_id')]
                                  ),
                                  'value',
                                  ['number']
                                ),
                              ]
                            )
                          : null,
                      ],
                      [
                        'replaced_by',
                        R.call(
                          R.call(
                            await R.call(
                              R.call(
                                CustomerInvoice.query().where('business_id', await this.bid()),
                                'where',
                                ['replaces_invoice_id', R.prop($invoice, 'id')]
                              ),
                              'get',
                              [R.l('id', 'number', 'status')]
                            ),
                            'map',
                            [
                              ($r: any): any =>
                                R.m(
                                  ['id', R.prop($r, 'id')],
                                  ['number', R.prop($r, 'number')],
                                  ['status', R.prop($r, 'status')]
                                ),
                            ]
                          ),
                          'all',
                          []
                        ),
                      ]
                    )
                  : R.l()
              ),
              ['subtotal', R.num(R.prop($invoice, 'subtotal'))],
              ['discount_total', R.num(R.prop($invoice, 'discount_total'))],
              ['loyalty_points', R.int(R.prop($invoice, 'loyalty_points'))],
              ['loyalty_discount', R.num(R.prop($invoice, 'loyalty_discount'))],
              [
                'loyalty_pending',
                R.int(R.prop($invoice, 'loyalty_points')) > 0 &&
                  R.same(R.prop($invoice, 'status'), CustomerInvoice.DRAFT) &&
                  (await CustomerInvoices.pointsSpent($invoice)) === 0,
              ],
              [
                'loyalty_returned',
                R.int(R.prop($invoice, 'loyalty_points')) > 0
                  ? await CustomerInvoices.pointsReturned($invoice)
                  : 0,
              ],
              ['tax_total', R.num(R.prop($invoice, 'tax_total'))],
              ['notes', await R.prop($invoice, 'notes')],
              ['internal_notes', R.prop($invoice, 'internal_notes')],
              ['contract_number', R.prop($invoice, 'contract_number')],
              ['external_reference', R.prop($invoice, 'external_reference')],
              ['department', R.prop($invoice, 'department')],
              ['cost_center', R.prop($invoice, 'cost_center')],
              ['attention_to', R.prop($invoice, 'attention_to')],
              [
                'orders',
                R.call(
                  await R.call(await R.prop($invoice, 'orders'), 'pluck', ['number']),
                  'all',
                  []
                ),
              ],
              ['cancellation_reason', R.prop($invoice, 'cancellation_reason')],
              [
                'items',
                F.array_map(
                  ($row: any): any =>
                    R.m(
                      ['description', R.at($row, 'label')],
                      ['child', R.at($row, 'child')],
                      [
                        'details',
                        F.array_map(
                          ($d: any): any =>
                            R.m(
                              ['label', R.at($d, 'label')],
                              ['text', R.at($d, 'text')],
                              ['internal', R.at($d, 'internal')]
                            ),
                          R.at($row, 'subs')
                        ),
                      ],
                      ['included', R.at($row, 'included')],
                      ['quantity', R.num(R.prop(R.at($row, 'item'), 'quantity'))],
                      ['unit_price', R.num(R.prop(R.at($row, 'item'), 'unit_price'))],
                      ['discount', R.num(R.prop(R.at($row, 'item'), 'discount'))],
                      ['tax_rate', R.num(R.prop(R.at($row, 'item'), 'tax_rate'))],
                      ['line_total', R.num(R.prop(R.at($row, 'item'), 'line_total'))]
                    ),
                  await InvoiceLineDetails.rows(
                    await R.prop($invoice, 'items'),
                    InvoiceLineDetails.STAFF
                  )
                ),
              ],
              [
                'payments',
                R.call(
                  R.call(
                    await R.call(
                      await R.call(
                        await R.call(
                          R.call(R.call($invoice, 'allocations', []), 'with', ['payment']),
                          'get',
                          []
                        ),
                        'filter',
                        [
                          async ($a: any) =>
                            R.t(await R.prop($a, 'payment')) &&
                            R.prop(await R.prop($a, 'payment'), 'cancelled_at') == null,
                        ]
                      ),
                      'map',
                      [
                        async ($a: any) =>
                          R.m(
                            ['id', R.prop(await R.prop($a, 'payment'), 'id')],
                            ['number', R.prop(await R.prop($a, 'payment'), 'number')],
                            ['amount', R.num(R.prop($a, 'amount'))],
                            ['method', R.prop(await R.prop($a, 'payment'), 'method')],
                            [
                              'at',
                              R.call(
                                F.optional(R.prop(await R.prop($a, 'payment'), 'occurred_at')),
                                'format',
                                ['Y-m-d']
                              ),
                            ]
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
                'may_read_attachments',
                R.t(
                  await R.call(
                    R.call(F.auth(), 'user', []),
                    'may',
                    [Permissions.ATTACHMENT_VIEW],
                    true
                  )
                ),
              ],
              [
                'attachments',
                R.call(
                  await R.call(
                    await R.call(
                      R.call(R.call($invoice, 'attachments', []), 'orderBy', ['id']),
                      'get',
                      []
                    ),
                    'map',
                    [
                      async ($a: any) =>
                        R.m(
                          ['id', R.prop($a, 'id')],
                          ['name', R.prop($a, 'name')],
                          ['size', R.int(R.prop($a, 'size'))],
                          [
                            'url',
                            R.t(
                              await R.call(
                                R.call(F.auth(), 'user', []),
                                'may',
                                [Permissions.ATTACHMENT_VIEW],
                                true
                              )
                            )
                              ? F.route(
                                  'admin.customerInvoices.attachment',
                                  R.l(R.prop($invoice, 'id'), R.prop($a, 'id'))
                                )
                              : null,
                          ]
                        ),
                    ]
                  ),
                  'all',
                  []
                ),
              ],
              [
                'credit_notes',
                R.call(
                  await R.call(
                    await R.call(await R.prop($invoice, 'creditNotes'), 'load', [
                      'orderLink.order',
                    ]),
                    'map',
                    [
                      async ($n: any) =>
                        R.add(
                          R.add(
                            R.m(
                              ['id', R.prop($n, 'id')],
                              ['number', R.prop($n, 'number')],
                              ['amount', R.num(R.prop($n, 'amount'))],
                              ['reason', R.prop($n, 'reason')],
                              [
                                'at',
                                R.call(F.optional(R.prop($n, 'issued_at')), 'format', ['Y-m-d']),
                              ]
                            ),
                            R.t($shown)
                              ? R.m([
                                  'revision',
                                  R.t(R.prop($n, 'revision_id'))
                                    ? R.int(
                                        await R.call(
                                          CustomerInvoiceRevision.query().whereKey(
                                            R.prop($n, 'revision_id')
                                          ),
                                          'value',
                                          ['revision']
                                        )
                                      )
                                    : null,
                                ])
                              : R.l()
                          ),
                          R.m(
                            ['manual', R.same(R.prop($n, 'source'), CustomerInvoices.NOTE_MANUAL)],
                            [
                              'order',
                              R.t(await R.prop($n, 'orderLink'))
                                ? R.m(
                                    [
                                      'number',
                                      R.prop(
                                        await R.prop(await R.prop($n, 'orderLink'), 'order'),
                                        'number'
                                      ),
                                    ],
                                    ['by', R.prop(await R.prop($n, 'orderLink'), 'linked_by_name')],
                                    [
                                      'at',
                                      R.call(
                                        F.optional(
                                          R.prop(await R.prop($n, 'orderLink'), 'created_at')
                                        ),
                                        'format',
                                        ['Y-m-d']
                                      ),
                                    ],
                                    [
                                      'reason',
                                      R.same(
                                        R.prop(await R.prop($n, 'orderLink'), 'mode'),
                                        CustomerCreditNoteOrder.LATER
                                      )
                                        ? R.prop(await R.prop($n, 'orderLink'), 'reason')
                                        : null,
                                    ]
                                  )
                                : null,
                            ]
                          )
                        ),
                    ]
                  ),
                  'all',
                  []
                ),
              ],
              R.spread(
                R.t($shown)
                  ? R.m([
                      'debit_notes',
                      R.call(
                        await R.call(
                          await R.call(
                            R.call(R.call($invoice, 'debitNotes', []), 'orderBy', ['id']),
                            'get',
                            []
                          ),
                          'map',
                          [
                            async ($n: any) =>
                              R.m(
                                ['id', R.prop($n, 'id')],
                                ['number', R.prop($n, 'number')],
                                ['amount', R.num(R.prop($n, 'amount'))],
                                ['reason', R.prop($n, 'reason')],
                                [
                                  'at',
                                  R.call(F.optional(R.prop($n, 'issued_at')), 'format', ['Y-m-d']),
                                ],
                                [
                                  'revision',
                                  R.t(R.prop($n, 'revision_id'))
                                    ? R.int(
                                        await R.call(
                                          CustomerInvoiceRevision.query().whereKey(
                                            R.prop($n, 'revision_id')
                                          ),
                                          'value',
                                          ['revision']
                                        )
                                      )
                                    : null,
                                ]
                              ),
                          ]
                        ),
                        'all',
                        []
                      ),
                    ])
                  : R.l()
              ),
              ['link_orders', await CreditNoteOrders.choices($invoice)],
              R.spread(
                R.t(await InvoiceLoyalty.returnRulesOn(R.int(R.prop($invoice, 'business_id'))))
                  ? R.m(
                      [
                        'return_lines_for_loyalty',
                        R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED) &&
                          R.t(await InvoiceLoyalty.touches($invoice)),
                      ],
                      [
                        'return_lines',
                        R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED) &&
                        (R.t(await InvoiceLoyalty.touches($invoice)) ||
                          R.t(await BoutiquePartialReturns.offered($invoice)))
                          ? await R.fn(async () => {
                              let $returned: any
                              $returned = await CustomerInvoices.returnedQuantities($invoice)
                              return R.call(
                                R.call(
                                  await R.call(
                                    F.collect(
                                      R.at(await CustomerInvoiceEdits.state($invoice), 'lines')
                                    ),
                                    'map',
                                    [
                                      async ($l: any) =>
                                        R.m(
                                          ['key', R.at($l, 'key')],
                                          ['description', R.s(R.at($l, 'description'))],
                                          ['quantity', F.round(R.num(R.at($l, 'quantity')), 3)],
                                          [
                                            'left',
                                            F.round(
                                              R.num(R.at($l, 'quantity')) -
                                                R.num(R.at($returned, R.at($l, 'key')) ?? 0),
                                              3
                                            ),
                                          ],
                                          ['line_total', F.round(R.num(R.at($l, 'line_total')), 3)],
                                          [
                                            'tax_amount',
                                            F.round(R.num(R.at($l, 'tax_amount') ?? 0), 3),
                                          ],
                                          R.spread(
                                            await R.fn(async () => {
                                              let $found: any
                                              $found = await BoutiquePartialReturns.piecesOf(
                                                $invoice,
                                                $l
                                              )
                                              return R.m(
                                                ['refused', R.at($found, 'refused')],
                                                [
                                                  'pieces',
                                                  R.at($found, 'refused') == null
                                                    ? F.array_map(
                                                        ($p: any): any =>
                                                          R.m(
                                                            ['due', R.at($p, 'due')],
                                                            ['name', R.at($p, 'name')],
                                                            ['boutique', R.at($p, 'boutique')],
                                                            ['per_unit', R.at($p, 'per_unit')]
                                                          ),
                                                        R.at($found, 'pieces')
                                                      )
                                                    : R.l(),
                                                ]
                                              )
                                            })()
                                          )
                                        ),
                                    ]
                                  ),
                                  'values',
                                  []
                                ),
                                'all',
                                []
                              )
                            })()
                          : null,
                      ]
                    )
                  : R.l()
              )
            )
          ),
        ],
        [
          'paper',
          R.m(
            [
              'html',
              await InvoiceBranding.render(
                await this.bid(),
                null,
                async () =>
                  await R.call(
                    await CustomerInvoiceController.paper(
                      await this.bid(),
                      $invoice,
                      await R.call($invoice, 'paidTotal', []),
                      await R.call($invoice, 'outstanding', []),
                      await R.call(
                        R.call(
                          BankAccount.query().where('business_id', await this.bid()),
                          'orderBy',
                          ['id']
                        ),
                        'first',
                        []
                      )
                    ),
                    'render',
                    []
                  )
              ),
            ],
            ['size', PaperSize.A4]
          ),
        ]
      )
    )
  }

  async store($request: any): Promise<any> {
    let $data: any,
      $token: any,
      $twin: any,
      $customer: any,
      $method: any,
      $preparation: any,
      $wantsLink: any,
      $uploaded: any,
      $invoice: any,
      $e: any,
      _t1: any,
      $link: any
    $data = R.cp(
      await R.call($request, 'validate', [
        R.add(
          R.m(
            ['customer_id', R.l('required', 'integer')],
            ['issued_at', R.l('nullable', 'date')],
            ['due_at', R.l('nullable', 'date')],
            ['payment_terms_days', R.l('nullable', 'integer', 'min:0', 'max:365')],
            ['po_number', R.l('nullable', 'string', 'max:60')],
            ['contract_number', R.l('nullable', 'string', 'max:60')],
            ['external_reference', R.l('nullable', 'string', 'max:60')],
            ['department', R.l('nullable', 'string', 'max:120')],
            ['cost_center', R.l('nullable', 'string', 'max:60')],
            ['attention_to', R.l('nullable', 'string', 'max:120')],
            ['notes', R.l('nullable', 'string', 'max:2000')],
            ['internal_notes', R.l('nullable', 'string', 'max:2000')],
            ['issue', R.l('nullable', 'boolean')],
            ['payment_link', R.l('nullable', 'boolean')],
            ['form_token', R.l('nullable', 'string', 'max:64')],
            ['redeem_points', R.l('nullable', 'integer', 'min:0')],
            ['redeem_discount', R.l('nullable', 'numeric', 'min:0')],
            ['items', R.l('required', 'array', 'min:1')],
            ['items.*.product_id', R.l('nullable', 'integer')],
            ['items.*.addon_id', R.l('nullable', 'integer', 'prohibits:items.*.product_id')],
            ['items.*.description', R.l('required', 'string', 'max:255')],
            ['items.*.quantity', R.l('required', 'numeric', 'gt:0')],
            ['items.*.unit_price', R.l('required', 'numeric', 'min:0')],
            ['items.*.discount', R.l('nullable', 'numeric', 'min:0')],
            ['items.*.tax_rate', R.l('nullable', 'numeric', 'min:0', 'max:100')],
            R.spread(InvoiceLineDetails.rules()),
            ['payment_method', R.l('required', 'string', Rule.in(CustomerInvoices.methods()))],
            ['paid_amount', R.l('nullable', 'numeric', 'gt:0')],
            ['payment_date', R.l('nullable', 'date')],
            ['payment_reference', R.l('nullable', 'string', 'max:60')],
            ['cheque_due_at', R.l('nullable', 'date')],
            [
              'bank_account_id',
              R.l(
                'nullable',
                'integer',
                R.call(Rule.exists('bank_accounts', 'id'), 'where', [
                  'business_id',
                  await this.bid(),
                ])
              ),
            ]
          ),
          InvoiceAttachments.rules('attachments')
        ),
        R.m(
          ['attachments.*.extensions', F.__('الصيغ المدعومة: JPG، PNG، PDF، WEBP، HEIC.')],
          ['attachments.*.max', F.__('أقصى حجم 10 ميجابايت.')],
          ['attachments.max', F.__('أقصى عدد المرفقات ستة.')]
        ),
        R.m(
          ['customer_id', F.__('العميل')],
          ['items', F.__('بنود الفاتورة')],
          ['bank_account_id', F.__('الحساب البنكي')],
          ['payment_method', F.__('طريقة الدفع')],
          ['paid_amount', F.__('المبلغ المدفوع')],
          ['payment_date', F.__('تاريخ الدفع')],
          ['payment_link', F.__('رابط الدفع')],
          ['form_token', F.__('رمز النموذج')]
        ),
      ])
    )
    $token = F.filled(R.at($data, 'form_token') ?? null) ? R.s(R.at($data, 'form_token')) : null
    if ($token != null && R.t(($twin = await this.formTwin($token)))) {
      return this.alreadyWritten($twin)
    }
    $customer = await R.call(
      R.call(Customer.query().where('business_id', await this.bid()), 'whereKey', [
        R.at($data, 'customer_id'),
      ]),
      'first',
      []
    )
    if (!R.t($customer)) {
      R.raise(
        ValidationException.withMessages(
          R.m(['customer_id', F.__('هذا العميل ليس من عملاء متجرك.')])
        )
      )
    }
    await CustomerFlags.assertSellable(
      $customer,
      await CustomerFlags.settings(await this.bid()),
      null,
      null,
      'customer_id'
    )
    if (
      !!R.t(R.at($data, 'due_at')) &&
      !!R.t(R.at($data, 'issued_at')) &&
      R.cmp(F.strtotime(R.at($data, 'due_at')), F.strtotime(R.at($data, 'issued_at'))) < 0
    ) {
      R.raise(
        ValidationException.withMessages(
          R.m(['due_at', F.__('تاريخ الاستحقاق قبل تاريخ الفاتورة.')])
        )
      )
    }
    $data = R.put(
      $data,
      ['items'],
      R.cp(
        F.array_map(
          ($line: any): any => {
            $line = R.cp($line)
            if ((R.at($line, 'tax_rate') ?? null) == null) {
              R.unset($line, ['tax_rate'])
            }
            return $line
          },
          R.at($data, 'items')
        )
      )
    )
    $method = R.at($data, 'payment_method')
    $preparation = null
    if (
      R.t(await CustomerInvoicePreparations.on(await this.bid())) &&
      R.t(R.call($request, 'boolean', ['preparation.enabled']))
    ) {
      $preparation = R.at(
        await R.call($request, 'validate', [
          await CustomerInvoicePreparations.rules(await this.bid()),
          R.l(),
          CustomerInvoicePreparations.attributes(),
        ]),
        'preparation'
      )
    }
    F.abort_if(
      R.t(R.call($request, 'boolean', ['issue'])) &&
        !R.t(
          await R.call(
            R.call(F.auth(), 'user', []),
            'may',
            [Permissions.CUSTOMER_INVOICE_ISSUE],
            true
          )
        ),
      403
    )
    F.abort_if(
      R.t(R.call($request, 'boolean', ['issue'])) &&
        !R.same($method, CustomerInvoices.CREDIT) &&
        !R.t(
          await R.call(
            R.call(F.auth(), 'user', []),
            'may',
            [Permissions.CUSTOMER_PAYMENT_CREATE],
            true
          )
        ),
      403
    )
    if (!R.same($method, CustomerInvoices.CREDIT) && !R.t(R.call($request, 'boolean', ['issue']))) {
      R.raise(
        ValidationException.withMessages(
          R.m([
            'payment_method',
            F.__('التحصيل يُسجَّل على فاتورةٍ صادرة — أصدر الفاتورة، أو احفظها مسودّةً آجلة.'),
          ])
        )
      )
    }
    $wantsLink = R.call($request, 'boolean', ['payment_link'])
    if (R.t($wantsLink)) {
      F.abort_if(
        !R.t(
          await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.PAYMENT_LINK_CREATE], true)
        ),
        403
      )
      if (!R.t(R.call($request, 'boolean', ['issue']))) {
        R.raise(
          ValidationException.withMessages(
            R.m([
              'payment_link',
              F.__('رابطُ الدفع لفاتورةٍ صادرة — اضغط «إصدار الفاتورة وإنشاء رابط دفع».'),
            ])
          )
        )
      }
      if (!R.same($method, CustomerInvoices.CREDIT)) {
        R.raise(
          ValidationException.withMessages(
            R.m([
              'payment_method',
              F.__(
                'رابطُ الدفع يطلب ما بقي على الفاتورة، و«:m» تُسجَّل تحصيلًا الآن فلا يبقى ما يُطلب. اختر «آجل» لإنشاء الرابط، أو أصدر الفاتورة بلا رابط.',
                R.m(['m', $method])
              ),
            ])
          )
        )
      }
      if (!R.t(await PaymentLinks.ready(await this.bid()))) {
        R.raise(
          ValidationException.withMessages(
            R.m(['payment_link', F.__('أكمل إعداد Paymob أولًا — أو أصدر الفاتورة بلا رابط.')])
          )
        )
      }
    }
    $uploaded = R.l()
    try {
      $invoice = await DB.transaction(
        (
          ($data: any, $preparation: any): any =>
          async () => {
            let $items: any, $invoice: any, $file: any
            $items = await InvoiceLineDetails.expand(await this.bid(), R.at($data, 'items'))
            $invoice = await CustomerInvoices.create(
              await this.bid(),
              $customer,
              R.cp($data),
              $items,
              R.call(F.auth(), 'id', [])
            )
            if ($token != null) {
              await R.call(R.call($invoice, 'forceFill', [R.m(['form_token', $token])]), 'save', [])
            }
            if ($preparation != null) {
              await CustomerInvoicePreparations.save(
                $invoice,
                $preparation,
                R.call(F.auth(), 'id', [])
              )
            }
            L3: for (const [, v3] of R.each(R.call($request, 'file', ['attachments']) ?? R.l())) {
              $file = v3
              $uploaded = R.put(
                $uploaded,
                [R.NEXT],
                R.cp(
                  R.prop(
                    await InvoiceAttachments.store($invoice, $file, R.call(F.auth(), 'id', [])),
                    'path'
                  )
                )
              )
            }
            if (R.t(R.call($request, 'boolean', ['issue']))) {
              $invoice = await CustomerInvoices.issue(
                $invoice,
                R.call(F.auth(), 'id', []),
                R.call($request, 'input', ['stock_decision'])
              )
            }
            if (!R.same($method, CustomerInvoices.CREDIT)) {
              await this.collect($invoice, $customer, $method, R.cp($data))
            }
            return $invoice
          }
        )(R.cp($data), $preparation)
      )
    } catch (err: any) {
      if (R.isA(err, 'Illuminate\\Database\\QueryException')) {
        $e = err
        await InvoiceAttachments.discard(R.cp($uploaded))
        if ($token != null && R.t(($twin = await this.formTwin($token)))) {
          return this.alreadyWritten($twin)
        }
        R.raise($e)
      } else if (R.isA(err, 'RuntimeException')) {
        $e = err
        await InvoiceAttachments.discard(R.cp($uploaded))
        R.raise(ValidationException.withMessages(R.m(['items', R.call($e, 'getMessage', [])])))
      } else {
        $e = err
        await InvoiceAttachments.discard(R.cp($uploaded))
        R.raise($e)
      }
    }
    if (
      R.t($wantsLink) &&
      R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED) &&
      R.cmp(await R.call($invoice, 'outstanding', []), 0) <= 0
    ) {
      return R.call(
        R.call(F.redirect(), 'route', ['admin.customerInvoices.show', R.prop($invoice, 'id')]),
        'with',
        [
          'toast',
          R.m(
            [
              'msg',
              F.__(
                'أُصدرت الفاتورة :n مسدَّدةً بالكامل بنقاط الولاء — لا يُطلب لها رابط دفع.',
                R.m(['n', R.prop($invoice, 'number')])
              ),
            ],
            ['type', 'success']
          ),
        ]
      )
    }
    if (R.t($wantsLink)) {
      try {
        ;((_t1 = await PaymentLinks.forInvoice($invoice, R.call(F.auth(), 'id', []))),
          ($link = R.at(_t1, 0)),
          _t1)
      } catch (err: any) {
        if (R.isA(err, 'RuntimeException')) {
          $e = err
          return R.call(
            R.call(F.redirect(), 'route', ['admin.customerInvoices.show', R.prop($invoice, 'id')]),
            'with',
            [
              'toast',
              R.m(
                [
                  'msg',
                  F.__(
                    'أُصدرت الفاتورة :n — وتعذّر إنشاء رابط الدفع: :why',
                    R.m(['n', R.prop($invoice, 'number')], ['why', R.call($e, 'getMessage', [])])
                  ),
                ],
                ['type', 'warning']
              ),
            ]
          )
        } else throw err
      }
      return R.call(
        R.call(
          R.call(
            R.call(F.redirect(), 'route', ['admin.customerInvoices.show', R.prop($invoice, 'id')]),
            'with',
            [
              'toast',
              R.m(['msg', F.__('تم إصدار الفاتورة وإنشاء رابط الدفع')], ['type', 'success']),
            ]
          ),
          'with',
          [
            'paymentLink',
            await PaymentLinks.row(await R.call($link, 'load', [R.l('customer', 'invoice')])),
          ]
        ),
        'with',
        ['paymentLinkIssued', true]
      )
    }
    return R.call(
      R.call(F.redirect(), 'route', ['admin.customerInvoices.show', R.prop($invoice, 'id')]),
      'with',
      [
        'toast',
        R.m(
          [
            'msg',
            R.t(R.prop($invoice, 'number'))
              ? F.__('أُنشئت الفاتورة :n', R.m(['n', R.prop($invoice, 'number')]))
              : F.__('حُفظت مسودّة الفاتورة'),
          ],
          ['type', 'success']
        ),
      ]
    )
  }

  async update($request: any, $id: any): Promise<any> {
    let $invoice: any, $user: any, $data: any, $revision: any, $e: any, $documents: any
    $invoice = await this.find($id)
    $user = R.call(F.auth(), 'user', [])
    F.abort_unless(await CustomerInvoiceEdits.mayOpen($user, $invoice), 403)
    $data = await R.call($request, 'validate', [
      CustomerInvoiceEdits.rules(),
      R.l(),
      CustomerInvoiceEdits.attributes(),
    ])
    try {
      $revision = await CustomerInvoiceEdits.apply($invoice, $data, $user)
    } catch (err: any) {
      if (R.isA(err, 'App\\Support\\NeedsApproval')) {
        return await this.requestCorrection(
          async () => await FinancialCorrections.request($invoice, $data, $user),
          $invoice
        )
      } else if (R.isA(err, 'Illuminate\\Auth\\Access\\AuthorizationException')) {
        $e = err
        F.abort(403, R.call($e, 'getMessage', []))
      } else if (R.isA(err, 'RuntimeException')) {
        $e = err
        R.raise(ValidationException.withMessages(R.m(['edit', R.call($e, 'getMessage', [])])))
      } else throw err
    }
    $documents = R.call(
      R.call(
        F.collect(
          R.l(
            await R.call(await R.call($revision, 'debitNote', []), 'value', ['number']),
            await R.call(await R.call($revision, 'creditNote', []), 'value', ['number'])
          )
        ),
        'filter',
        []
      ),
      'implode',
      ['، ']
    )
    return R.call(
      R.call(F.redirect(), 'route', ['admin.customerInvoices.show', R.prop($invoice, 'id')]),
      'with',
      [
        'toast',
        R.m(
          [
            'msg',
            R.same(R.prop($invoice, 'status'), CustomerInvoice.DRAFT)
              ? F.__('حُفظ تعديل المسودة')
              : $documents !== ''
                ? F.__(
                    'صُحّحت الفاتورة :n — صدر :d',
                    R.m(['n', R.prop($invoice, 'number')], ['d', $documents])
                  )
                : F.__('حُفظت ملاحظات الفاتورة :n', R.m(['n', R.prop($invoice, 'number')])),
          ],
          ['type', 'success']
        ),
      ]
    )
  }
}
R.register(CustomerInvoiceController)
