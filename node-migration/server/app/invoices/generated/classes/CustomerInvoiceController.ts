// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { BankAccount } from './BankAccount.js'
import { Demo } from './Demo.js'
import { Product } from './Product.js'
import { ProductVariant } from './ProductVariant.js'
import { Addon } from './Addon.js'
import { ProductAddons } from './ProductAddons.js'
import { Boutique } from './Boutique.js'
import { BoutiqueAccess } from './BoutiqueAccess.js'
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { PaidLinksList } from './PaidLinksList.js'
import { Permissions } from './Permissions.js'
import { FinancialCorrections } from './FinancialCorrections.js'
import { FinancialCorrection } from './FinancialCorrection.js'
import { Customers } from './Customers.js'
import { Customer } from './Customer.js'
import { Vat } from './Vat.js'
import { PaymentLinks } from './PaymentLinks.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { InvoiceBranding } from './InvoiceBranding.js'
import { DocumentTemplates } from './DocumentTemplates.js'
import { CustomerInvoicePreparations } from './CustomerInvoicePreparations.js'
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { Money } from './Money.js'
import { DocumentPaper } from './DocumentPaper.js'
import { DocumentRenderer } from './DocumentRenderer.js'
import { PaperSize } from './PaperSize.js'
import { CustomerDebitNote } from './CustomerDebitNote.js'
import { InvoiceDeliveries } from './InvoiceDeliveries.js'
import { Project } from './Project.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { InvoiceLoyalty } from './InvoiceLoyalty.js'
import { CustomerPaymentLink } from './CustomerPaymentLink.js'
import { BoutiqueInvoicePieces } from './BoutiqueInvoicePieces.js'
import { Snapshot } from './Snapshot.js'
import { Version } from './Version.js'
import { Branding } from './Branding.js'
import { Paper } from './Paper.js'
import { CustomerPayment } from './CustomerPayment.js'
import { PrintJobs } from './PrintJobs.js'
import { CustomerInvoiceEdits } from './CustomerInvoiceEdits.js'
import { InvoiceStock } from './InvoiceStock.js'
import { Business } from './Business.js'
import { Quotations } from './Quotations.js'
import { BoutiqueInvoiceDues } from './BoutiqueInvoiceDues.js'
import { CustomerPayments } from './CustomerPayments.js'
import { InvoiceWhatsAppSend } from './InvoiceWhatsAppSend.js'
import { InvoiceLineDetails } from './InvoiceLineDetails.js'
import { CustomerInvoiceRevision } from './CustomerInvoiceRevision.js'
import { CustomerCreditNoteOrder } from './CustomerCreditNoteOrder.js'
import { CreditNoteOrders } from './CreditNoteOrders.js'
import { BoutiquePartialReturns } from './BoutiquePartialReturns.js'
import { R, F, Str, Inertia, Arr } from '../../render/runtime.js'

export class CustomerInvoiceController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\CustomerInvoiceController'
  static get CATALOG_LIMIT(): any {
    return R.once(this, 'CATALOG_LIMIT', () => 500)
  }
  static get PAPER_TYPE(): any {
    return R.once(this, 'PAPER_TYPE', () => 'customer_invoice')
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
}
R.register(CustomerInvoiceController)
