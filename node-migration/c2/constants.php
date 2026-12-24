<?php

// C2 — ثوابت Laravel التي تقرؤها خدمات التقارير، مولَّدةً من الشيفرة المرجعيّة إلى server/app/reports/constants.ts (لا تُنسخ باليد).
//   php c2/constants.php           يكتب الملفّ      php c2/constants.php --check    يفشل إن اختلف
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{BankStatementLine, BoutiqueReturn, BranchSupplyRequest, BranchTransfer, CustomerInvoice, Expense, Order, Product, Season, StockAdjustment, Transaction, BoutiqueSettlement, CustomerCreditNote, CustomerDebitNote, FixedAsset, SupplierInvoice, BoutiqueInvoiceLine};
use App\Support\{Boutiques, BoutiqueAccess, BoutiqueInvoiceDues, BoutiqueReturns, BoutiqueSwitches, BranchReports, CostsAndLosses, CustomerInvoices, Demo, FlowerOrder, InvoiceStock, Ledger, Lexicon, OrderStatus, Permissions, PlanFeatures, ReportColumns, ReportData, ReportingPeriod, Reports, Roles, SalesChannel, SaudPurchases, SeasonSales, Settlements, StockLedger, StockLosses, SupplierBillMode, SupplierBillNature, SupplierBillState, SupplierInvoices, TenantExportGuard, Vat, Waste, WasteInsights, TillTicket};
use App\Http\Middleware\CheckPlanFeature;
use Illuminate\Support\Carbon;
$c = fn (string $cls, string $name) => (new ReflectionClassConstant($cls, $name))->getValue();
$cal = [];
foreach (['ar', 'en'] as $loc) {
    app()->setLocale($loc); $m = []; $mg = []; $l = []; $d = [];
    for ($i = 1; $i <= 12; $i++) { $m[] = Carbon::create(2025, $i, 1)->translatedFormat('F'); $mg[] = substr(Carbon::create(2025, $i, 1)->translatedFormat('j F'), 2); }
    for ($i = 0; $i < 7; $i++) { $l[] = Carbon::create(2025, 1, 5 + $i)->translatedFormat('l'); $d[] = Carbon::create(2025, 1, 5 + $i)->translatedFormat('D'); }
    if ($m !== $mg) { fwrite(STDERR, "months differ in genitive ($loc)\n"); exit(1); }
    $cal[$loc] = ['F' => $m, 'l' => $l, 'D' => $d];
}
app()->setLocale('ar');
$out = [
    'CAL' => $cal, 'SYMBOLS' => Demo::SYMBOLS, 'AR_MONTHS' => array_values($c(Demo::class, 'AR_MONTHS')), 'RANGES' => Demo::RANGES,
    'REPORTS' => Reports::ALL, 'CATEGORIES' => Reports::CATEGORIES, 'PERIODS' => Reports::PERIODS,
    'FEATURE_OF' => array_filter(collect(Reports::ALL)->mapWithKeys(fn ($r) => [$r['key'] => CheckPlanFeature::featureFor($r['route'])])->all()),
    'FEATURE_LABELS' => collect(PlanFeatures::CAPABILITIES)->map(fn ($x) => $x['label'])->all(), 'EXPORT_FEATURE' => CheckPlanFeature::featureFor('admin.reports.export.csv'), 'SALES_EXPORT_FEATURE' => CheckPlanFeature::featureFor('admin.export.reports'), 'OPEN_EXPORTS' => CheckPlanFeature::OPEN_EXPORTS,
    'LIMIT' => ReportData::LIMIT, 'ROLES' => collect(['super_admin', 'admin', 'manager', 'accountant', 'inventory', 'sales', 'delivery', 'cashier', 'platform_sales'])->mapWithKeys(fn ($r) => [$r => Roles::label($r)])->all(),
    'COLUMNS' => ReportColumns::MAP, 'CARDS' => ReportColumns::CARDS, 'SECTIONS' => ReportColumns::SECTIONS, 'WHEN_SET' => $c(ReportColumns::class, 'WHEN_SET'), 'DASH_WHEN_NULL' => $c(ReportColumns::class, 'DASH_WHEN_NULL'),
    'COST_CATEGORIES' => CostsAndLosses::CATEGORIES, 'COST_BY_KEY' => $c(CostsAndLosses::class, 'BY_KEY'), 'COST_OPERATING' => CostsAndLosses::OPERATING_GROUP, 'COST_LOSSES' => CostsAndLosses::LOSS_GROUP,
    'TRANSFER' => ['LABELS' => BranchTransfer::LABELS, 'OPEN' => BranchTransfer::OPEN, 'MOVING' => BranchTransfer::MOVING, 'FINAL' => BranchTransfer::FINAL, 'IN_TRANSIT' => BranchTransfer::IN_TRANSIT, 'DISCREPANCY' => BranchTransfer::DISCREPANCY, 'RECEIVED' => BranchTransfer::RECEIVED, 'LATE_DAYS' => BranchReports::LATE_DAYS],
    'SUPPLY' => ['PENDING' => BranchSupplyRequest::PENDING, 'APPROVED' => BranchSupplyRequest::APPROVED],
    'STR' => [
        'CANCELLED' => Order::CANCELLED, 'PAID' => Expense::PAID, 'MATCHED' => BankStatementLine::MATCHED, 'STOCKTAKE_GAIN' => StockAdjustment::STOCKTAKE_GAIN, 'STOCKTAKE_LOSS' => StockAdjustment::STOCKTAKE_LOSS,
        'APPROVED' => SupplierInvoices::APPROVED, 'PENDING' => SupplierInvoices::PENDING, 'SUPPLIER_PAYMENT' => Transaction::SUPPLIER_PAYMENT, 'EXPENSE_TYPE' => Ledger::EXPENSE_TYPE, 'REVENUE_TYPE' => Ledger::REVENUE_TYPE,
        'STOCK_LOSS_SOURCE' => StockLosses::SOURCE, 'INV_SOURCE' => CustomerInvoices::SOURCE, 'INV_CREDIT' => CustomerInvoices::SOURCE_CREDIT, 'INV_DEBIT' => CustomerInvoices::SOURCE_DEBIT, 'NOTE_MANUAL' => CustomerInvoices::NOTE_MANUAL,
        'BQ_ACCRUAL' => Boutiques::ACCRUAL, 'BQ_INVOICE_ACCRUAL' => BoutiqueInvoiceDues::ACCRUAL, 'BQ_PIECE_ACCRUAL' => BoutiqueInvoiceDues::PIECE_ACCRUAL, 'BQ_RETURN_SOURCE' => BoutiqueReturns::SOURCE, 'INVOICE_COST' => InvoiceStock::COST, 'OWN' => Boutiques::OWN, 'BQ_LINE' => BoutiqueInvoiceLine::LINE,
        'INVOICE_ISSUED' => CustomerInvoice::ISSUED, 'INVOICE_CANCELLED' => CustomerInvoice::CANCELLED, 'RECIPE' => StockLedger::RECIPE, 'TILL_REVIEW' => TillTicket::REVIEW_SUBJECT, 'VAT_OFF_FROM' => Vat::DEFAULT_OFF_FROM,
        'TRANSFER_VIEW_ALL' => Permissions::TRANSFER_VIEW_ALL, 'BOUTIQUE_DUES' => Permissions::BOUTIQUE_DUES, 'LINE_ROUNDING' => BoutiqueSwitches::LINE_ROUNDING,
    ],
    // قائمتا الطلبات والمصروفات (بند ٦)
    'SALE' => ['UNVERIFIED' => TillTicket::UNVERIFIED, 'CLOSED' => OrderStatus::CLOSED, 'PENDING' => OrderStatus::PENDING, 'WEBSITE' => SalesChannel::WEBSITE, 'UNKNOWN' => SalesChannel::UNKNOWN, 'LINK_SOURCE' => App\Support\Lists\PaidLinksList::SOURCE],
    'BILLS' => [
        'KEY' => SupplierBillMode::KEY, 'MONTHLY' => SupplierBillMode::MONTHLY, 'DIRECT' => SupplierBillMode::DIRECT, 'ENABLED' => (bool) config('storefront.supplier_bill_modes_enabled', true), 'SAUD' => array_map('intval', (array) config('storefront.saud_purchases_expense_link_businesses', [])), 'CATEGORY' => SaudPurchases::CATEGORY,
        'NATURE' => ['STOCK' => SupplierBillNature::STOCK, 'OPERATING' => SupplierBillNature::OPERATING, 'DIRECT' => SupplierBillNature::DIRECT_NONSTOCK], 'PAYMENT_SOURCE' => Settlements::SUPPLIER_SOURCE, 'REJECTED' => SupplierInvoices::REJECTED, 'CANCELLED' => SupplierInvoices::CANCELLED,
        'STATE' => ['DRAFT' => SupplierBillState::DRAFT, 'APPROVED' => SupplierBillState::APPROVED, 'IN_SETTLEMENT' => SupplierBillState::IN_SETTLEMENT, 'DUE' => SupplierBillState::DUE, 'PARTLY_PAID' => SupplierBillState::PARTLY_PAID, 'PAID' => SupplierBillState::PAID, 'CANCELLED' => SupplierBillState::CANCELLED, 'REJECTED' => SupplierBillState::REJECTED],
    ],
    // إحصاءاتُ اللوحة
    'SHORT_MONTHS' => collect(['ar', 'en'])->mapWithKeys(function ($loc) { app()->setLocale($loc); $m = array_map(fn ($i) => Carbon::create(2025, $i, 1)->translatedFormat('M'), range(1, 12)); app()->setLocale('ar'); return [$loc => $m]; })->all(),
    'DASHBOARD' => ['OWED' => CustomerInvoice::outstandingSql(), 'BOUNCED' => App\Support\Cheques::BOUNCED, 'REFUND_SENT' => App\Models\StorePaymentIntent::REFUND_SENT, 'MONEY' => App\Support\Receipts::MONEY, 'CUSTOMER_SIDE' => App\Support\Receipts::CUSTOMER_SIDE, 'PAYMENT_CLASS' => App\Models\CustomerPayment::class],
    // صفحةُ اللوحة: مؤشّراتُها (الأيقونةُ واللون من ناتج catalog نفسِه) وتصنيفُ الهاتف
    'METRICS' => (function () { app()->setLocale('ar'); $look = collect(App\Support\AlertMetrics::catalog(0))->keyBy('key'); return collect(App\Models\CustomAlert::METRICS)->map(fn ($m, $k) => $m + ['icon' => $look[$k]['icon'], 'color' => $look[$k]['color']])->all(); })(),
    'PENDING_STATUSES' => ['جديد', 'قيد التجهيز'], 'PO_RECEIVED' => 'مستلم', 'SECTION_ROUTES' => Permissions::ROUTES, 'ALL_SECTIONS' => Permissions::SECTIONS, 'ALL_ACTIONS' => [...Permissions::actions(), ...Permissions::INBOX_ACTIONS],
    'PHONE' => ['WALK_IN' => FlowerOrder::WALK_IN, 'EIGHT' => $c(App\Support\CustomerPhone::class, 'EIGHT_DIGIT_CODES'), 'COUNTRY' => (string) config('whatsapp.default_country_code', '968'), 'EASTERN' => App\Support\Digits::EASTERN, 'WESTERN' => App\Support\Digits::WESTERN],
    'PAYLINK' => ['PENDING' => App\Models\CustomerPaymentLink::PENDING, 'PAID' => App\Models\CustomerPaymentLink::PAID, 'THREE' => $c(App\Support\Paymob\Amount::class, 'THREE'), 'ZERO' => $c(App\Support\Paymob\Amount::class, 'ZERO')],
    'PAYROLL_VIEW' => Permissions::PAYROLL_VIEW,
    'CLASS' => ['Order' => Order::class, 'Expense' => Expense::class, 'SupplierInvoice' => SupplierInvoice::class, 'FixedAsset' => FixedAsset::class, 'BoutiqueSettlement' => BoutiqueSettlement::class, 'CustomerInvoice' => CustomerInvoice::class, 'CustomerCreditNote' => CustomerCreditNote::class, 'CustomerDebitNote' => CustomerDebitNote::class],
    'TRANSACTION_KINDS' => array_map(fn ($m) => $m['label'], App\Support\Books::MOVEMENTS) + App\Support\Books::AUTOMATIC,
    'BORNE' => BoutiqueReturn::BORNE, 'NETTED' => App\Models\BoutiqueReturnNetting::COUNTED, 'ACTIVITY_SUBJECTS' => BoutiqueAccess::ACTIVITY_SUBJECTS, 'OPEN_TOTALS' => BoutiqueAccess::OPEN_TOTALS, 'WASTE_REASONS' => Waste::all(),
    'FULFILLMENT' => ['PICKUP' => FlowerOrder::PICKUP, 'DELIVERY' => FlowerOrder::DELIVERY],
    'LEXICON' => ['NOUNS' => $c(Lexicon::class, 'NOUNS'), 'ADJECTIVES' => $c(Lexicon::class, 'ADJECTIVES'), 'JOINERS' => $c(Lexicon::class, 'JOINERS'), 'DROPPED' => $c(Lexicon::class, 'DROPPED')],
];
$ts = "/** مولَّد من شيفرة Laravel المرجعيّة: php c2/constants.php — لا يُحرَّر. */\n// prettier-ignore\nexport const C = ".json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR)." as const\n";
$file = dirname(__DIR__).'/server/app/reports/constants.ts';
if (in_array('--check', $argv, true)) { $ok = is_file($file) && file_get_contents($file) === $ts; echo $ok ? "PASS  constants.ts يطابق Laravel\n" : "FAIL  constants.ts قديم\n"; exit($ok ? 0 : 1); }
file_put_contents($file, $ts); echo strlen($ts)." bytes\n";
