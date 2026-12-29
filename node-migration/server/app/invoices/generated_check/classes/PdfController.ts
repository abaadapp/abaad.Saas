// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { BusinessesList } from './BusinessesList.js'
import { PdfRows } from './PdfRows.js'
import { Activity } from './Activity.js'
import { Demo } from './Demo.js'
import { Paper } from './Paper.js'
import { TenantExportGuard } from './TenantExportGuard.js'
import { Customer } from './Customer.js'
import { Receivables } from './Receivables.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { BankAccount } from './BankAccount.js'
import { PublicDocument } from './PublicDocument.js'
import { CustomerInvoiceController } from './CustomerInvoiceController.js'
import { InvoiceBranding } from './InvoiceBranding.js'
import { SalesRegister } from './SalesRegister.js'
import { ExpensesList } from './ExpensesList.js'
import { Expense } from './Expense.js'
import { ListFilters } from './ListFilters.js'
import { ExpenseTotals } from './ExpenseTotals.js'
import { SupplierBillRows } from './SupplierBillRows.js'
import { TransactionsList } from './TransactionsList.js'
import { InventoryList } from './InventoryList.js'
import { PlatformInvoicesList } from './PlatformInvoicesList.js'
import { Order } from './Order.js'
import { PaidLinksList } from './PaidLinksList.js'
import { AllSalesList } from './AllSalesList.js'
import { OrdersList } from './OrdersList.js'
import { OrderStatus } from './OrderStatus.js'
import { Invoice } from './Invoice.js'
import { PlatformPaper } from './PlatformPaper.js'
import { Setting } from './Setting.js'
import { SignupRequestDocument } from './SignupRequestDocument.js'
import { ProductsList } from './ProductsList.js'
import { DocumentTemplates } from './DocumentTemplates.js'
import { PaperSize } from './PaperSize.js'
import { EInvoice } from './EInvoice.js'
import { GoogleReviews } from './GoogleReviews.js'
import { DocumentRenderer } from './DocumentRenderer.js'
import { Reports } from './Reports.js'
import { SalesChannel } from './SalesChannel.js'
import { PosTerminal } from './PosTerminal.js'
import { PosPeripheral } from './PosPeripheral.js'
import { Business } from './Business.js'
import { ShopIdentity } from './ShopIdentity.js'
import { R, F } from '../../render/runtime.js'
import { Pdf } from '../../../pdf/native/pdf.js'

export class PdfController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\PdfController'

  async businessesReport(): Promise<any> {
    let $refused: any, $businesses: any, $html: any
    if (
      R.t(
        ($refused = PdfRows.refuse(
          await R.call(R.call(await BusinessesList.query(F.request()), 'reorder', []), 'count', [])
        ))
      )
    ) {
      return $refused
    }
    $businesses = await BusinessesList.rows(F.request())
    $html = await R.call(
      F.view(
        'pdf.businesses-report',
        R.m(['businesses', $businesses], ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])])
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر الشركات (PDF)')
    return await this.pdf($html, 'businesses-report-' + R.s(R.call(F.now(), 'format', ['Y-m-d'])))
  }

  static async context($number: any, $businessId: any): Promise<any> {
    let $shop: any
    if ($number != null) $number = R.s($number)
    $businessId = R.int($businessId)
    $shop = R.at(await Paper.brand(await Demo.business($businessId)), 'name')
    return F.trim(F.trim(R.s($number)) + ' · ' + R.s($shop), ' ·')
  }

  async customerAccountStatement($request: any, $customer: any): Promise<any> {
    let $bid: any, $from: any, $to: any, $html: any
    $bid = await TenantExportGuard.businessId()
    $customer = await R.call(
      R.call(Customer.query().where('business_id', $bid), 'whereKey', [$customer]),
      'firstOrFail',
      []
    )
    $from = R.call($request, 'date', ['from']) ?? R.call(F.now(), 'startOfYear', [])
    $to = R.call($request, 'date', ['to']) ?? R.call(F.now(), 'endOfDay', [])
    $html = await R.call(
      F.view(
        'pdf.customer-account-statement',
        R.m(
          ['customer', $customer],
          ['business', await Demo.business($bid)],
          [
            'statement',
            await Receivables.statement($bid, R.int(R.prop($customer, 'id')), $from, $to),
          ],
          ['from', R.call($from, 'format', ['Y-m-d'])],
          ['to', R.call($to, 'format', ['Y-m-d'])],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log(
      'report',
      'صدّر كشف حساب العميل: ' + R.s(R.prop($customer, 'name')),
      R.m(['subject_id', R.prop($customer, 'id')])
    )
    return await this.pdf($html, 'customer-account-' + R.s(R.prop($customer, 'id')))
  }

  async customerInvoice($id: any): Promise<any> {
    let $bid: any, $invoice: any, $pdf: any
    $bid = await TenantExportGuard.businessId()
    $invoice = await R.call(
      R.call(
        R.call(CustomerInvoice.query().where('business_id', $bid), 'whereKey', [$id]),
        'with',
        ['items']
      ),
      'firstOrFail',
      []
    )
    $pdf = await PdfController.customerInvoicePdf($bid, $invoice)
    await Activity.log(
      'report',
      'صدّر فاتورة عميل: ' + R.s(R.prop($invoice, 'number')),
      R.m(['subject_id', R.prop($invoice, 'id')])
    )
    return $pdf
  }

  static async customerInvoiceHtml($bid: any, $invoice: any): Promise<any> {
    $bid = R.int($bid)
    await R.call($invoice, 'loadMissing', ['items'])
    return await InvoiceBranding.render(
      $bid,
      null,
      async () =>
        await R.call(
          await CustomerInvoiceController.paper(
            $bid,
            $invoice,
            await R.call($invoice, 'paidTotal', []),
            await R.call($invoice, 'outstanding', []),
            await R.call(
              R.call(BankAccount.query().where('business_id', $bid), 'orderBy', ['id']),
              'first',
              []
            ),
            null,
            R.m(['paperUrl', (await PublicDocument.url($invoice)) ?? ''])
          ),
          'render',
          []
        )
    )
  }

  static async customerInvoicePdf($bid: any, $invoice: any): Promise<any> {
    $bid = R.int($bid)
    return await Pdf.a4(
      await PdfController.customerInvoiceHtml($bid, $invoice),
      'customer-invoice-' + R.s(R.prop($invoice, 'number'))
    )
  }

  async customerStatement($id: any): Promise<any> {
    let $bid: any, $customer: any, $rows: any, $totals: any, $html: any
    $bid = await TenantExportGuard.businessId()
    $customer = await R.call(Customer.query().where('business_id', $bid), 'findOrFail', [$id])
    $rows = F.array_reverse(await SalesRegister.customerRows($bid, R.int(R.prop($customer, 'id'))))
    $totals = await SalesRegister.customerTotals($bid, R.int(R.prop($customer, 'id')))
    $html = await R.call(
      F.view(
        'pdf.customer-statement',
        R.m(
          ['customer', $customer],
          ['rows', $rows],
          ['totalSpent', R.at($totals, 'sales')],
          ['collected', R.at($totals, 'collected')],
          ['outstanding', R.at($totals, 'outstanding')],
          ['business', await Demo.business($bid)],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log(
      'report',
      'صدّر كشف حساب العميل: ' + R.s(R.prop($customer, 'name')),
      R.m(['subject_id', R.prop($customer, 'id')])
    )
    return await this.pdf(
      $html,
      'statement-' + R.s(R.prop($customer, 'id')) + '-' + R.s(R.call(F.now(), 'format', ['Y-m-d']))
    )
  }

  async expensesReport(): Promise<any> {
    let $refused: any, $expenses: any, $plain: any, $paid: any, $html: any
    if (
      R.t(
        ($refused = PdfRows.refuse(
          await R.call(await ExpensesList.filtered(F.request()), 'count', [])
        ))
      )
    ) {
      return $refused
    }
    $expenses = await ExpensesList.rows(F.request())
    $plain = F.array_filter($expenses, ($e: any): any => !R.t(R.at($e, 'payroll')))
    $paid = F.array_sum(
      F.array_map(
        ($e: any): any =>
          R.same(R.at($e, 'status'), Expense.PAID) ? R.num(R.at($e, 'amount')) : 0,
        $plain
      )
    )
    $html = await R.call(
      F.view(
        'pdf.expenses-report',
        R.m(
          ['business', await TenantExportGuard.business()],
          ['branch', await Demo.scopeName(false)],
          ['expenses', $expenses],
          ['total', $paid],
          ['unpaid', R.num(F.array_sum(F.array_column($plain, 'amount'))) - R.num($paid)],
          [
            'periodTotals',
            await ExpenseTotals.exportLines(
              await ExpenseTotals.of(
                await TenantExportGuard.businessId(),
                await ListFilters.expensePeriod(F.request()),
                R.call(F.auth(), 'user', [])
              )
            ),
          ],
          [
            'supplierRows',
            R.t(await SupplierBillRows.active(await TenantExportGuard.businessId())) &&
            R.t(ExpensesList.billsInFile(F.request()))
              ? R.call(
                  await SupplierBillRows.exportRows(
                    await TenantExportGuard.businessId(),
                    await ListFilters.expensePeriod(F.request())
                  ),
                  'all',
                  []
                )
              : null,
          ],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر المصروفات (PDF)')
    return await this.pdf($html, 'expenses-report-' + R.s(R.call(F.now(), 'format', ['Y-m-d'])))
  }

  async financeReport(): Promise<any> {
    let $request: any, $refused: any, $summary: any, $period: any, $html: any
    $request = F.request()
    if (
      R.t(
        ($refused = PdfRows.refuse(
          await R.call(await TransactionsList.filtered($request), 'count', [])
        ))
      )
    ) {
      return $refused
    }
    $summary = await TransactionsList.summary(await TransactionsList.filtered($request))
    $period = await TransactionsList.period($request)
    $html = await R.call(
      F.view(
        'pdf.finance-report',
        R.m(
          ['business', await TenantExportGuard.business()],
          ['branch', await Demo.scopeName(false)],
          [
            'stats',
            R.l(
              R.m(['label', 'الدخل'], ['value', await Demo.moneyBase(R.at($summary, 'in'))]),
              R.m(['label', 'المصروف'], ['value', await Demo.moneyBase(R.at($summary, 'out'))]),
              R.m(
                ['label', 'التحويلات'],
                ['value', await Demo.moneyBase(R.at($summary, 'transfers'))]
              )
            ),
          ],
          [
            'payments',
            !F.in_array(R.prop($period, 'kind'), R.l('all', 'custom'), true)
              ? await Demo.paymentMethods($period)
              : R.l(),
          ],
          [
            'transactions',
            F.array_map(
              ($t: any): any => R.add(R.m(['id', R.at($t, 'reference')]), $t),
              await TransactionsList.rows($request)
            ),
          ],
          ['rangeLabel', R.call($period, 'label', [])],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر التقرير المالي (PDF)')
    return await this.pdf(
      $html,
      F.implode(
        '-',
        R.m([R.NEXT, 'finance-report'], R.spread(R.call($period, 'fileParts', [])), [
          R.NEXT,
          R.call(F.now(), 'format', ['Y-m-d']),
        ])
      )
    )
  }

  async inventoryReport(): Promise<any> {
    let $inventory: any, $refused: any, $html: any
    $inventory = await InventoryList.rows(F.request())
    if (R.t(($refused = PdfRows.refuse(F.count($inventory))))) {
      return $refused
    }
    $html = await R.call(
      F.view(
        'pdf.inventory-report',
        R.m(
          ['business', await TenantExportGuard.business()],
          ['branch', await Demo.scopeName(true)],
          ['inventory', $inventory],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر جرد المخزون (PDF)')
    return await this.pdf($html, 'inventory-report-' + R.s(R.call(F.now(), 'format', ['Y-m-d'])))
  }

  async invoicesReport(): Promise<any> {
    let $invoices: any, $refused: any, $html: any
    $invoices = await PlatformInvoicesList.rows(F.request())
    if (R.t(($refused = PdfRows.refuse(F.count($invoices))))) {
      return $refused
    }
    $html = await R.call(
      F.view(
        'pdf.invoices-report',
        R.m(
          ['invoices', $invoices],
          [
            'total',
            F.array_sum(F.array_map(($i: any): any => R.num(R.at($i, 'amount')), $invoices)),
          ],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر فواتير الاشتراكات (PDF)')
    return await this.pdf($html, 'invoices-report-' + R.s(R.call(F.now(), 'format', ['Y-m-d'])))
  }

  async orderReceipt($number: any): Promise<any> {
    let $bid: any, $order: any
    $bid = await TenantExportGuard.businessId()
    $order = await R.call(
      R.call(
        R.call(Order.query().where('business_id', $bid), 'where', ['number', $number]),
        'with',
        ['items']
      ),
      'firstOrFail',
      []
    )
    return await PdfController.salePdf($bid, $order)
  }

  async orderThermal($number: any): Promise<any> {
    let $bid: any, $order: any
    $bid = await TenantExportGuard.businessId()
    $order = await R.call(
      R.call(
        R.call(Order.query().where('business_id', $bid), 'where', ['number', $number]),
        'with',
        ['items.addons']
      ),
      'firstOrFail',
      []
    )
    return await PdfController.thermal($bid, $order)
  }

  async ordersReport(): Promise<any> {
    let $merged: any, $refused: any, $rows: any, $orders: any, $html: any
    if (R.t(PaidLinksList.chosen(F.request()))) {
      return await this.paidLinksReport()
    }
    $merged = await AllSalesList.merges(F.request())
    if (
      R.t(
        ($refused = PdfRows.refuse(
          R.t($merged)
            ? await AllSalesList.count(F.request())
            : await R.call(await OrdersList.filtered(F.request()), 'count', [])
        ))
      )
    ) {
      return $refused
    }
    $rows = R.t($merged) ? await AllSalesList.rows(F.request()) : await OrdersList.rows(F.request())
    $orders = F.array_values(
      F.array_filter($rows, ($r: any): any =>
        R.same(R.at($r, 'kind') ?? AllSalesList.ORDER, AllSalesList.ORDER)
      )
    )
    $html = await R.call(
      F.view(
        'pdf.orders-report',
        R.m(
          ['business', await TenantExportGuard.business()],
          ['branch', await Demo.scopeName(true)],
          ['rows', $rows],
          ['ordersCount', F.count($orders)],
          [
            'total',
            F.array_sum(
              F.array_map(
                ($o: any): any =>
                  R.same(R.at($o, 'status'), OrderStatus.CANCELLED) ? 0 : R.num(R.at($o, 'total')),
                $orders
              )
            ),
          ],
          ['links', R.t($merged) ? await PaidLinksList.totals(F.request()) : null],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر قائمة الطلبات (PDF)')
    return await this.pdf($html, 'orders-report-' + R.s(R.call(F.now(), 'format', ['Y-m-d'])))
  }

  async paidLinksReport(): Promise<any> {
    let $refused: any, $html: any
    if (
      R.t(
        ($refused = PdfRows.refuse(
          await R.call(await PaidLinksList.filtered(F.request()), 'count', [])
        ))
      )
    ) {
      return $refused
    }
    $html = await R.call(
      F.view(
        'pdf.payment-link-collections',
        R.m(
          ['business', await TenantExportGuard.business()],
          ['branch', await Demo.scopeName(true)],
          ['rows', await PaidLinksList.rows(F.request())],
          ['totals', await PaidLinksList.totals(F.request())],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر تحصيلات روابط الدفع (PDF)')
    return await this.pdf(
      $html,
      'payment-link-collections-' + R.s(R.call(F.now(), 'format', ['Y-m-d']))
    )
  }

  async pdf($html: any, $name: any): Promise<any> {
    $html = R.s($html)
    $name = R.s($name)
    return await Pdf.a4($html, $name)
  }

  async platformInvoice($number: any): Promise<any> {
    let $invoice: any,
      $paper: any,
      $settings: any,
      $document: any,
      $quote: any,
      _t1: any,
      $html: any
    $invoice = await R.call(
      R.call(Invoice.query().where('number', $number), 'with', ['business', 'plan']),
      'firstOrFail',
      []
    )
    if (R.t(($paper = await PlatformPaper.forInvoice($invoice)))) {
      return await PlatformPaper.pdf(
        R.at($paper, 0),
        R.at($paper, 1),
        R.l(),
        'invoice-' + R.s(R.prop($invoice, 'number'))
      )
    }
    $settings = await R.call(
      R.call(Setting.query().whereNull('business_id'), 'whereIn', [
        'key',
        R.l('app_name', 'company', 'official_email', 'phone', 'website'),
      ]),
      'pluck',
      ['value', 'key']
    )
    $document = R.t(R.prop($invoice, 'signup_document_id'))
      ? await SignupRequestDocument.query().find(R.prop($invoice, 'signup_document_id'))
      : null
    $quote = R.at(R.prop($document, 'snapshot'), 'quote') ?? null
    $html = await R.call(
      F.view(
        'pdf.platform-invoice',
        R.m(
          ['invoice', $invoice],
          ['quote', $quote],
          [
            'lines',
            R.t($quote)
              ? F.array_values(
                  F.array_filter(
                    R.arr(R.at($quote, 'lines')),
                    ($l: any): any => (R.at($l, 'type') ?? '') !== 'discount'
                  )
                )
              : R.l(),
          ],
          ['documentNumber', R.prop($document, 'number')],
          [
            'platform',
            R.m(
              [
                'app_name',
                R.t((_t1 = F.trim(R.s(await R.call($settings, 'get', ['app_name'])))))
                  ? _t1
                  : F.__('أبعاد'),
              ],
              ['company', F.trim(R.s(await R.call($settings, 'get', ['company'])))],
              ['email', F.trim(R.s(await R.call($settings, 'get', ['official_email'])))],
              ['phone', F.trim(R.s(await R.call($settings, 'get', ['phone'])))],
              ['website', F.trim(R.s(await R.call($settings, 'get', ['website'])))]
            ),
          ]
        )
      ),
      'render',
      []
    )
    return await Pdf.a4($html, 'invoice-' + R.s(R.prop($invoice, 'number')))
  }

  async platformReport(): Promise<any> {
    let $businesses: any, $html: any
    $businesses = R.cp(await Demo.businessPerformance())
    F.usort($businesses, ($a: any, $b: any): any => R.cmp(R.at($b, 'sales'), R.at($a, 'sales')))
    $html = await R.call(
      F.view(
        'pdf.platform-report',
        R.m(
          ['stats', await Demo.superStats()],
          ['revenueSeries', await Demo.revenueSeries()],
          ['growthSeries', await Demo.businessesGrowthSeries()],
          ['planDistribution', await Demo.planDistribution()],
          ['topBusinesses', F.array_slice(R.cp($businesses), 0, 8)],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر تقرير أداء المنصة (PDF)', R.m(['business_id', null]))
    return await this.pdf($html, 'platform-report-' + R.s(R.call(F.now(), 'format', ['Y-m-d'])))
  }

  async productsReport(): Promise<any> {
    let $refused: any, $products: any, $html: any
    if (
      R.t(
        ($refused = PdfRows.refuse(
          await R.call(R.call(await ProductsList.query(F.request()), 'reorder', []), 'count', [])
        ))
      )
    ) {
      return $refused
    }
    $products = await ProductsList.rows(F.request())
    $html = await R.call(
      F.view(
        'pdf.products-report',
        R.m(
          ['business', await TenantExportGuard.business()],
          ['branch', await Demo.scopeName(false)],
          ['products', $products],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر قائمة المنتجات (PDF)')
    return await this.pdf($html, 'products-report-' + R.s(R.call(F.now(), 'format', ['Y-m-d'])))
  }

  static async receiptWidth($bid: any): Promise<any> {
    $bid = R.int($bid)
    return await PdfController.stripWidth(
      R.s(R.at(await DocumentTemplates.settings($bid, 'sale'), 'strip') ?? PaperSize.T80)
    )
  }

  static async saleHtml($bid: any, $order: any, $thermal: any = false): Promise<any> {
    let $values: any, $paper: any, $width: any, $extra: any
    $bid = R.int($bid)
    $thermal = R.t($thermal)
    $values = await DocumentTemplates.settings($bid, 'sale')
    $paper = R.t($thermal)
      ? R.s(R.at($values, 'strip') ?? PaperSize.T80)
      : R.s(R.at($values, 'paper') ?? PaperSize.A4)
    $width = R.t($thermal) ? await PdfController.stripWidth($paper) : 0
    $extra = R.m(
      ['qr', EInvoice.forOrder($order, await Demo.vatSettings($bid), await Demo.business($bid))],
      ['paperUrl', (await PublicDocument.url($order)) ?? ''],
      [
        'customerTax',
        R.t(R.prop($order, 'customer_id'))
          ? R.prop(
              F.optional(await Customer.query().find(R.prop($order, 'customer_id'))),
              'tax_number'
            )
          : null,
      ],
      ['googleReview', await GoogleReviews.onReceipt($bid, R.prop($order, 'branch_id'))]
    )
    return R.m(
      ['paper', R.t($thermal) ? (R.cmp($width, 60) <= 0 ? PaperSize.T58 : PaperSize.T80) : $paper],
      [
        'html',
        R.t($thermal)
          ? await DocumentRenderer.saleStrip($bid, $order, $values, $width, $extra)
          : await DocumentRenderer.saleSheet(
              $bid,
              $order,
              $values,
              R.add($extra, R.m(['paper', $paper]))
            ),
      ]
    )
  }

  static async salePdf($bid: any, $order: any): Promise<any> {
    let _t1: any, $html: any, $paper: any
    $bid = R.int($bid)
    ;((_t1 = await PdfController.saleHtml($bid, $order)),
      ($html = R.at(_t1, 'html')),
      ($paper = R.at(_t1, 'paper')),
      _t1)
    return await Pdf.sheet(
      $html,
      'invoice-' + R.s(R.prop($order, 'number')),
      $paper,
      undefined,
      undefined,
      await PdfController.context(R.prop($order, 'number'), $bid)
    )
  }

  async salesReport(): Promise<any> {
    let $range: any, $report: any, $html: any
    $range = await Reports.period('sales', R.call(F.request(), 'query', []))
    $report = await Reports.salesReport(
      $range,
      R.call(F.request(), 'query', ['channel']),
      R.call(F.request(), 'query', ['boutique'])
    )
    $html = await R.call(
      F.view(
        'pdf.sales-report',
        R.m(
          ['business', await TenantExportGuard.business()],
          ['branch', R.at($report, 'branchName')],
          [
            'channel',
            R.at($report, 'channel') == null
              ? F.__('كل القنوات')
              : SalesChannel.label(R.at($report, 'channel')),
          ],
          ['stats', Reports.rowsFor($report)],
          [
            'scope',
            !R.same(R.at($report, 'boutiques'), R.l()) ? R.at($report, 'boutiqueLabel') : null,
          ],
          ['salesSeries', R.at($report, 'salesSeries')],
          [
            'payments',
            R.at($report, 'boutique') == null
              ? await Demo.paymentBreakdown(
                  $range,
                  R.at($report, 'channel'),
                  R.at($report, 'branchId')
                )
              : null,
          ],
          ['topProducts', R.at($report, 'topSellingProducts')],
          ['rangeLabel', R.call($range, 'label', [])],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
        )
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر تقرير المبيعات (PDF)')
    return await this.pdf(
      $html,
      F.implode(
        '-',
        R.m(
          [R.NEXT, 'sales-report'],
          R.spread(R.call($range, 'fileParts', [])),
          R.spread(
            R.t(R.prop($range, 'preset')) ? R.l(R.call(F.now(), 'format', ['Y-m-d'])) : R.l()
          )
        )
      )
    )
  }

  static async stripWidth($paper: any): Promise<any> {
    let $terminal: any, _t1: any
    $paper = R.s($paper)
    $terminal = R.prop(
      await PosPeripheral.receiptAmong(
        (await R.call(
          R.call(
            R.call(await PosTerminal.current(), 'peripherals', [], true),
            'where',
            ['active', true],
            true
          ),
          'get',
          [],
          true
        )) ?? R.l()
      ),
      'paper_width'
    )
    return R.int(R.t((_t1 = $terminal)) ? _t1 : $paper === '58mm' ? 58 : 80)
  }

  async taxInvoice($number: any): Promise<any> {
    let $bid: any, $order: any, $vat: any, $business: any, $values: any, $sheet: any, $html: any
    $bid = await TenantExportGuard.businessId()
    $order = await R.call(
      R.call(
        R.call(Order.query().where('business_id', $bid), 'where', ['number', $number]),
        'with',
        ['items']
      ),
      'firstOrFail',
      []
    )
    if (!R.t(ShopIdentity.confirmed(await Business.query().find($bid)))) {
      F.abort(
        409,
        F.__(
          'لم يُسمَّ متجرك بعد — والفاتورة الضريبية تحمل اسمه. أتمّ تهيئة المتجر من «الإعدادات ‹ تهيئة المتجر» ثمّ أصدِرها.'
        )
      )
    }
    $vat = await Demo.vatSettings()
    $business = await Demo.business($bid)
    $values = await DocumentTemplates.settings($bid, 'sale')
    $sheet = R.t(PaperSize.isStrip(R.s(R.at($values, 'paper') ?? '')))
      ? PaperSize.A4
      : R.s(R.at($values, 'paper'))
    $html = await DocumentRenderer.saleSheet(
      $bid,
      $order,
      $values,
      R.m(
        ['taxInvoice', true],
        ['paper', $sheet],
        [
          'customerTax',
          R.t(R.prop($order, 'customer_id'))
            ? R.prop(
                F.optional(await Customer.query().find(R.prop($order, 'customer_id'))),
                'tax_number'
              )
            : null,
        ],
        ['qr', EInvoice.forOrder($order, $vat, $business)],
        ['paperUrl', (await PublicDocument.url($order)) ?? ''],
        ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])]
      )
    )
    await Activity.log(
      'report',
      'أصدر فاتورة ضريبية للطلب: ' + R.s(R.prop($order, 'number')),
      R.m(['subject_id', R.prop($order, 'id')])
    )
    return await Pdf.sheet(
      $html,
      'tax-invoice-' + R.s(R.prop($order, 'number')),
      $sheet,
      undefined,
      undefined,
      await PdfController.context(R.prop($order, 'number'), $bid)
    )
  }

  static async thermal($bid: any, $order: any): Promise<any> {
    let _t1: any, $html: any, $paper: any
    $bid = R.int($bid)
    ;((_t1 = await PdfController.saleHtml($bid, $order, true)),
      ($html = R.at(_t1, 'html')),
      ($paper = R.at(_t1, 'paper')),
      _t1)
    return await Pdf.strip(
      $html,
      'receipt-' + R.s(R.prop($order, 'number')),
      await PdfController.stripWidth($paper)
    )
  }
}
R.register(PdfController)
