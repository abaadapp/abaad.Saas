<?php

namespace App\Support;

use App\Models\BankAccount;
use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\SupplierInvoice;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * مشترياتُ الموردين في «المصروفات الشهرية» وسدادُها من بنكٍ يُختار — لمتجر سعود وحده.
 *
 * ═══ ولمن ═══
 *
 * قرارُ المالك: لمتجر سعود (RIBBON، `businesses.id = 5`) وحده، بقائمة
 * `storefront.saud_purchases_expense_link_businesses` — لا باسمٍ ولا بواجهة. ومن ليس فيها
 * لا يمرّ بشيءٍ من هنا: سندُه واعتمادُه وسدادُه وشاشاتُه كما كانت حرفًا.
 *
 * ═══ والمشترياتُ لا تُكتب مصروفًا ═══
 *
 * جدولُ `expenses` يقرؤه الربح (`Profitability`، `ReportData`، `CostsAndLosses`) والتنبيهاتُ
 * ومستحقّاتُ المالية. وثمنُ البضاعة دخل المخزونَ يومَ اعتُمد السند، ويخرج تكلفةً للمباع يومَ
 * يُباع — فصفُّ مصروفٍ له يخصمه من الربح مرّتين، وصفُّ «غير مدفوع» له يعدّ دَينَ المورّد
 * مرّتين بجوار حساب الموردين.
 *
 * فالصفُّ في الشاشة **مشتقٌّ من السند المعتمَد** لا مكتوب: يُقرأ منه ومن قيوده كلَّ مرّة. فلا
 * يُعدَّل ولا يُحذف إلّا بما يُعدِّل السندَ نفسَه (إلغاؤه، أو سدادُه، أو عكسُ سداده)، ولا يفترق
 * عنه أبدًا. والمعلَّقُ والمرفوضُ لا يظهران: الذمّةُ تنشأ بالاعتماد وحده.
 *
 * ═══ والمالُ من قيد السداد وحده ═══
 *
 * الاعتمادُ لا يُخرج مالًا (مخزونٌ أو «مستلم بلا فاتورة» مدينًا، والموردون دائنًا —
 * `SupplierInvoices::approve`). والسدادُ قيدٌ ثانٍ بمصدره المعروف «سداد مورّد» — وهو ما يقرؤه
 * سجلُّ سدادات السند و`Settlements::supplierPayments` — دائنُه ورقةُ البنك المختار نفسُها
 * (`Bank::leaf`). فكشفُ ذلك البنك ورصيدُه في «المالية» يقرآنه من الدفتر بلا صفٍّ ثانٍ.
 * وأمرُ الشراء لا يُرحّل شيئًا، فسندٌ على أمرٍ يُخصم مرّةً واحدة.
 *
 * ═══ وترتيبُ الأقفال ═══
 *
 * كما في سائر أبواب السند: صفُّ السند ثمّ صفُّ المتجر (يأخذه `Ledger::post`). بابٌ يعكسه
 * يتعانق مع الاعتماد والإلغاء القائمَين.
 */
final class SaudPurchases
{
    /** اسمُ الفئة في «المصروفات الشهرية» */
    public const CATEGORY = 'مشتريات الموردين';

    /** مصدرُ قيد السداد — هو نفسُه الذي يكتبه `SupplierInvoiceController::pay` */
    public const PAYMENT_SOURCE = Settlements::SUPPLIER_SOURCE;

    /** أمفتوحةٌ لهذا المتجر؟ — من القائمة وحدها */
    public static function allowed(int $businessId): bool
    {
        $list = array_map('intval', (array) config('storefront.saud_purchases_expense_link_businesses', []));

        return in_array($businessId, $list, true);
    }

    /** @return list<array{value: string, label: string, primary: bool}> */
    public static function bankOptions(int $businessId): array
    {
        return SupplierPayments::bankOptions($businessId);
    }

    /** @throws RuntimeException */
    public static function bankAccount(int $businessId, int|string|null $given): BankAccount
    {
        return SupplierPayments::bankAccount($businessId, $given);
    }

    /**
     * الاعتمادُ ومعه البنكُ المختار والسدادُ إن دُفع عنده — غلافٌ قديم على `SupplierPayments::approve`
     * لمتجر القائمة وحده (بابُه قبل أن يصير الصرفُ المباشر لكلّ متجرٍ يختاره).
     *
     * @param  array<string, mixed>  $pay
     *
     * @throws RuntimeException
     */
    public static function approve(SupplierInvoice $invoice, ?User $by, ?string $overrideReason, array $pay = [], ?bool &$replayed = null): SupplierInvoice
    {
        if (! self::allowed((int) $invoice->business_id)) {
            throw new RuntimeException(__('هذا الباب ليس لمتجرك.'));
        }

        return SupplierPayments::approve($invoice, $by, $overrideReason, $pay, $replayed);
    }

    /** @throws RuntimeException */
    public static function pay(SupplierInvoice $invoice, float $amount, Carbon $paidAt, string $from, int|string|null $bankAccountId, ?User $by, ?string $requestKey = null, ?bool &$replayed = null): JournalEntry
    {
        if (! self::allowed((int) $invoice->business_id)) {
            throw new RuntimeException(__('هذا الباب ليس لمتجرك.'));
        }

        return SupplierPayments::pay($invoice, $amount, $paidAt, $from, $bankAccountId, $by, $requestKey, $replayed);
    }

    /** @throws RuntimeException */
    public static function reversePayment(SupplierInvoice $invoice, int $entryId, string $reason, ?User $by): JournalEntry
    {
        if (! self::allowed((int) $invoice->business_id)) {
            throw new RuntimeException(__('هذا الباب ليس لمتجرك.'));
        }

        return SupplierPayments::reversePayment($invoice, $entryId, $reason, $by);
    }

    public static function fingerprint(int $bid, int $invoiceId, float $amount, Carbon $paidAt, string $from, int|string|null $bankAccountId): string
    {
        return SupplierPayments::fingerprint($bid, $invoiceId, $amount, $paidAt, $from, $bankAccountId);
    }

    /** @return list<array{id: int, number: string, at: ?string, amount: float, from: ?string, reversed: bool}> */
    public static function payments(SupplierInvoice $invoice): array
    {
        return SupplierPayments::payments($invoice);
    }

    /**
     * صفوفُ «مشتريات الموردين» في المصروفات الشهرية — مشتقّةٌ من السندات المعتمَدة.
     *
     * بتاريخ السند (`issued_at`) — وهو تاريخُ قيد اعتماده. والملغى يُعرض بحاله ولا يُجمع: أثرُه
     * عُكس، ويبقى ظاهرًا لمن يراجع. والمجاميعُ هنا لا تدخل مجموعَ المصروفات ولا الربح.
     *
     * @return array{category: string, rows: list<array<string, mixed>>, totals: array{count: int, total: float, paid: float, outstanding: float}}
     */
    public static function forExpenses(int $businessId, ReportingPeriod $period, int $limit = 500): array
    {
        $invoices = $period->bound(
            SupplierInvoice::where('business_id', $businessId)
                ->whereIn('approval_status', [SupplierInvoices::APPROVED, SupplierInvoices::CANCELLED])
                ->whereNotNull('approved_at'),
            'issued_at', date: true,
        )->with(['supplier:id,name', 'purchaseOrder:id,number'])
            ->orderByDesc('issued_at')->orderByDesc('id')->limit($limit)->get();

        $banks = SupplierPayments::banksByLeaf($businessId);
        $chosen = BankAccount::where('business_id', $businessId)
            ->whereIn('id', $invoices->pluck('bank_account_id')->filter()->unique())->get()->keyBy('id');

        $entries = JournalEntry::where('business_id', $businessId)
            ->where('sourceable_type', SupplierInvoice::class)
            ->whereIn('sourceable_id', $invoices->pluck('id'))
            ->whereIn('source', ['سند مورّد', self::PAYMENT_SOURCE])
            ->whereNull('reverses_id')
            ->with('lines.account')->orderBy('id')->get()->groupBy('sourceable_id');

        $rows = $invoices->map(function (SupplierInvoice $i) use ($entries, $banks, $chosen) {
            $mine = $entries->get($i->id, collect());
            $approval = $mine->firstWhere('source', 'سند مورّد');
            $paidFrom = $mine->where('source', self::PAYMENT_SOURCE)->whereNull('reversed_at')
                ->map(fn (JournalEntry $e) => SupplierPayments::fromLabel($e, $banks))->filter()->unique()->values()->all();
            $cancelled = $i->approval_status === SupplierInvoices::CANCELLED;

            return [
                'id' => (int) $i->id,
                'reference' => $i->supplier_ref,
                'entry' => $approval?->number,
                'order' => $i->purchaseOrder?->number,
                'supplier' => $i->supplier?->name,
                'issued_at' => optional($i->issued_at)->format('Y-m-d'),
                'due_at' => optional($i->due_at)->format('Y-m-d'),
                'total' => (float) $i->total,
                'paid' => (float) $i->paid,
                'outstanding' => $cancelled ? 0.0 : $i->outstanding(),
                'status' => $cancelled ? SupplierInvoices::CANCELLED : $i->status,
                'cancelled' => $cancelled,
                'overdue' => $i->isOverdue(),
                'bank' => $i->bank_account_id ? $chosen->get($i->bank_account_id)?->displayName() : null,
                'paid_from' => $paidFrom,
                'url' => route('admin.purchases.invoices.show', $i->id),
            ];
        })->values();

        $live = $rows->where('cancelled', false);

        return [
            'category' => self::CATEGORY,
            'rows' => $rows->all(),
            // والمجاميعُ من السندات كلِّها في الفترة — لا من الصفوف المعروضة (حدُّها ٥٠٠)
            'totals' => self::totals($businessId, $period),
        ];
    }

    /**
     * مجموعُ مشتريات الفترة: المعتمَدُ غيرُ الملغى، بتاريخ السند — عددُه وإجماليُّه ومدفوعُه وباقيه.
     *
     * يُعرض في مجاميع المصروفات الشهريّة (قرارُ المالك 2026-12-07) عرضًا وحده: لا يُكتب مصروفًا
     * ولا يقرؤه ربحٌ ولا تكلفة — الثمنُ قُيّد مخزونًا بالاعتماد، ويخرج تكلفةً للمباع مرّةً.
     *
     * @return array{count: int, total: float, paid: float, outstanding: float}
     */
    public static function totals(int $businessId, ReportingPeriod $period): array
    {
        $q = $period->bound(
            SupplierInvoice::where('business_id', $businessId)
                ->where('approval_status', SupplierInvoices::APPROVED)
                ->whereNotNull('approved_at'),
            'issued_at', date: true,
        );
        $total = round((float) (clone $q)->sum('total'), 3);
        $paid = round((float) (clone $q)->sum('paid'), 3);
        // والباقي لكلّ سندٍ على حدة لا يقلّ عن صفر — كما في `SupplierInvoice::outstanding`
        $outstanding = round((float) (clone $q)->selectRaw('COALESCE(SUM(CASE WHEN total > paid THEN total - paid ELSE 0 END), 0) as o')->value('o'), 3);

        return ['count' => (clone $q)->count(), 'total' => $total, 'paid' => $paid, 'outstanding' => $outstanding];
    }
}
