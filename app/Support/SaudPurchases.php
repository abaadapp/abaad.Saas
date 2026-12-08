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

    /**
     * حساباتُ المتجر البنكيّة النشِطة — خياراتُ «يُخصم من».
     *
     * @return list<array{value: string, label: string, primary: bool}>
     */
    public static function bankOptions(int $businessId): array
    {
        return BankAccount::where('business_id', $businessId)->where('active', true)
            ->orderByDesc('is_primary')->orderBy('id')->get()
            ->map(fn (BankAccount $a) => [
                'value' => (string) $a->id,
                'label' => $a->displayName(),
                'primary' => (bool) $a->is_primary,
            ])->values()->all();
    }

    /**
     * الحسابُ البنكيّ المقصود — من حسابات هذا المتجر وحده، أو الرئيسيُّ النشِط إن لم يُسمَّ.
     *
     * @throws RuntimeException
     */
    public static function bankAccount(int $businessId, int|string|null $given): BankAccount
    {
        $account = ($given !== null && $given !== '')
            ? BankAccount::where('business_id', $businessId)->whereKey($given)->first()
            : BankAccount::where('business_id', $businessId)->where('active', true)
                ->orderByDesc('is_primary')->orderBy('id')->first();

        if (! $account) {
            throw new RuntimeException(($given !== null && $given !== '')
                ? __('هذا الحساب البنكي ليس من حسابات متجرك.')
                : __('لا حساب بنكيًّا للمتجر — أضفه من «المالية» أوّلًا.'));
        }

        return $account;
    }

    /**
     * الاعتمادُ — ومعه البنكُ المختار، والسدادُ إن دُفع عنده.
     *
     * والثلاثةُ في معاملةٍ واحدة: سدادٌ يسقط (فترةٌ مقفلة، بنكٌ بلا ورقة) يُسقط الاعتمادَ معه، فلا
     * يبقى سندٌ «معتمد» ظنّ صاحبُه أنّه دُفع. والاعتمادُ يُقرأ تحت قفل السند ويُردّ ثانيه
     * (`SupplierInvoices::approve`) — فضغطتان لا تُخرجان المالَ مرّتين.
     *
     * و`$pay`: `['now' => bool, 'from' => 'bank'|'cash', 'bank_account_id' => ?int, 'amount' => ?float]`.
     * بلا `now` سندٌ آجل: يُعتمد مستحقًّا ولا يُخصم منه شيء، ويُحفظ البنكُ المختار ليُسدَّد منه لاحقًا.
     *
     * @param  array<string, mixed>  $pay
     *
     * @throws RuntimeException
     */
    public static function approve(SupplierInvoice $invoice, ?User $by, ?string $overrideReason, array $pay = []): SupplierInvoice
    {
        $bid = (int) $invoice->business_id;

        if (! self::allowed($bid)) {
            throw new RuntimeException(__('هذا الباب ليس لمتجرك.'));
        }

        $from = ($pay['from'] ?? 'bank') === 'cash' ? 'cash' : 'bank';
        $now = (bool) ($pay['now'] ?? false);
        $given = $pay['bank_account_id'] ?? null;

        /*
         * والسدادُ عند الاعتماد فعلان لا فعل: الاعتمادُ يُقرّ الدَّين، والسدادُ يُخرج المال. فمن يعتمد
         * ولا يملك السداد (`INVOICE_PAY`) لا يُخرج مالًا من بنكٍ ولا صندوق — يُردّ الطلبُ كلُّه قبل أن
         * يُمسّ شيء، ولا يُعتمد السند صامتًا بلا السداد الذي طُلب معه.
         */
        if ($now && ! $by?->may(Permissions::INVOICE_PAY)) {
            throw new RuntimeException(__('السداد يحتاج صلاحية سداد السندات — اعتمد السند بلا سداد أو اطلبه ممن يملكها.'));
        }

        /*
         * والبنكُ يُسأل قبل أن يُمسّ شيء: حسابٌ ليس للمتجر يُردّ ولا يُعتمد السند.
         * والآجلُ بلا بنكٍ مسمًّى يُعتمد بلا بنك — لا يُشترط حسابٌ بنكيٌّ لإقرار دَين.
         */
        $bank = null;
        if ($from === 'bank' && (($given !== null && $given !== '') || $now)) {
            $bank = self::bankAccount($bid, $given);
        }

        return DB::transaction(function () use ($bid, $invoice, $by, $overrideReason, $bank, $now, $from, $pay) {
            // المتجرُ قبل السند — ترتيبُ الأقفال الواحد (متجر ← مستند) كما في `Ledger::post`
            Business::whereKey($bid)->lockForUpdate()->firstOrFail();

            $approved = SupplierInvoices::approve($invoice, $by, $overrideReason);

            if ($bank) {
                $approved->update(['bank_account_id' => $bank->id]);
            }

            if ($now) {
                $amount = isset($pay['amount']) && $pay['amount'] !== ''
                    ? round((float) $pay['amount'], 3)
                    : $approved->outstanding();

                self::pay($approved, $amount, now(), $from, $bank?->id, $by, $pay['request_key'] ?? null);
            }

            return $approved->fresh();
        });
    }

    /**
     * سدادُ سندٍ معتمَد — كاملًا أو جزءًا، من الصندوق أو من بنكٍ بعينه.
     *
     * وهو بابُ السداد نفسُه (`SupplierInvoiceController::pay`) بقيدِه ومصدرِه، لا آليّةٌ ثانية:
     * الفرقُ أنّ الدائنَ ورقةُ البنك المختار لا ورقةُ الرئيسيّ. والمستحقُّ يُقرأ تحت قفل السند،
     * فضغطتان على «سداد» بالمبلغ كلِّه لا تمرّان معًا.
     *
     * @throws RuntimeException
     */
    public static function pay(SupplierInvoice $invoice, float $amount, Carbon $paidAt, string $from, int|string|null $bankAccountId, ?User $by, ?string $requestKey = null, ?bool &$replayed = null): JournalEntry
    {
        $bid = (int) $invoice->business_id;

        if (! self::allowed($bid)) {
            throw new RuntimeException(__('هذا الباب ليس لمتجرك.'));
        }

        $amount = round($amount, 3);
        if ($amount <= 0) {
            throw new RuntimeException(__('مبلغ السداد يجب أن يكون أكبر من صفر'));
        }

        $requestKey = trim((string) $requestKey);
        $requestKey = $requestKey === '' ? null : $requestKey;
        $fingerprint = self::fingerprint($bid, (int) $invoice->id, $amount, $paidAt, $from, $bankAccountId);
        $replayed = false;

        return DB::transaction(function () use ($bid, $invoice, $amount, $paidAt, $from, $bankAccountId, $by, $requestKey, $fingerprint, &$replayed) {
            /*
             * المتجرُ أوّلًا ثمّ السند — ترتيبُ الأقفال الواحد (`Ledger::post` يطلب المتجر). وكان السندُ
             * يُقفل أوّلًا: فسدادٌ وكاتبٌ يمسك المتجرَ ثمّ السندَ يتقاطعان (deadlock على PostgreSQL).
             */
            Business::whereKey($bid)->lockForUpdate()->firstOrFail();
            $locked = SupplierInvoice::where('business_id', $bid)->with('supplier')
                ->lockForUpdate()->findOrFail($invoice->id);

            /*
             * والمحاولةُ نفسُها تُكتب مرّة — بآليّة main الواحدة لسداد الموردين (#380): المفتاحُ وبصمتُه
             * على القيد (`journal_entries.request_key` فريدٌ لكلّ متجر)، يُسأل عنه تحت القفل نفسِه.
             * فطلبان بالمفتاح نفسِه يصطفّان، ويجد الثاني قيدَ الأوّل فيُجاب به ولا يُكتب شيء. والمفتاحُ
             * نفسُه بمبلغٍ أو يومٍ أو مصدرٍ أو بنكٍ آخر، أو على سندٍ آخر، يُردّ.
             */
            if ($requestKey !== null) {
                $prior = JournalEntry::where('business_id', $bid)->where('request_key', $requestKey)->first();
                if ($prior !== null) {
                    if (! hash_equals((string) $prior->request_fingerprint, $fingerprint)) {
                        throw new RuntimeException(__('حدّث الصفحة ثم أعد تسجيل السداد.'));
                    }

                    $replayed = true;

                    return $prior;
                }
            }

            if ($locked->approval_status !== SupplierInvoices::APPROVED) {
                throw new RuntimeException(__('لا يُسدَّد سندٌ لم يُعتمد — اعتمده أوّلًا.'));
            }

            if ($amount - $locked->outstanding() > 0.0005) {
                throw new RuntimeException(__('المستحقّ على هذا السند :v فقط', [
                    'v' => number_format($locked->outstanding(), 3),
                ]));
            }

            if ($from === 'cash') {
                $credit = 'cash';
                $bankName = null;
            } else {
                $bank = self::bankAccount($bid, $bankAccountId ?? $locked->bank_account_id);
                // ولا يسقط إلى الرئيسيّ بصمت: بنكٌ بلا ورقةٍ يُردّ — انظر `Books::payingLeaf`
                $credit = Bank::leaf($bid, $bank->id)
                    ?? throw new RuntimeException(__('البنك المختار بلا حسابٍ في الدفتر — لا يُرحَّل إلى بنكٍ آخر بصمت. راجع حسابات البنوك.'));
                $bankName = $bank->displayName();
            }

            $entry = Ledger::post(
                $bid,
                __('سداد سند مورّد: ').$locked->supplier_ref,
                [
                    ['account' => 'payable', 'debit' => $amount, 'memo' => $locked->supplier?->name],
                    ['account' => $credit, 'credit' => $amount],
                ],
                $paidAt,
                self::PAYMENT_SOURCE,
                null,
                $by?->id,
                $locked,
            );

            // والمفتاحُ وبصمتُه على القيد نفسِه، في معاملته — كما في باب main (`SupplierInvoiceController::pay`)
            if ($requestKey !== null) {
                $entry->forceFill(['request_key' => $requestKey, 'request_fingerprint' => $fingerprint])->save();
            }

            $locked->update(['paid' => round((float) $locked->paid + $amount, 3)]);
            $locked->syncStatus();

            /*
             * وفي «الحركة الماليّة» خارجٌ يومَ السداد — صفٌّ واحدٌ لقيد السداد نفسِه، في المعاملة
             * نفسِها: لا قيدَ ثانٍ ولا مصروفَ ولا تكلفة. والمسجّلُ بالقيد (`journal_entry_id`) لا يتكرّر.
             */
            $at = $paidAt->copy();
            if ($at->isToday() && $at->format('H:i:s') === '00:00:00') {
                $at = now();
            }
            Transaction::firstOrCreate(
                ['business_id' => $bid, 'kind' => Transaction::SUPPLIER_PAYMENT, 'journal_entry_id' => $entry->id],
                [
                    'reference' => Transaction::nextReference($bid),
                    'description' => mb_substr(__('سداد سند مورّد').' '.$locked->supplier_ref
                        .($locked->supplier?->name ? ' — '.$locked->supplier->name : '')
                        .' — '.__('قيد').' '.$entry->number, 0, 255),
                    'type' => 'مصروف',
                    'method' => $from === 'cash' ? PaymentMethods::CASH : PaymentMethods::TRANSFER,
                    'bank_account_id' => $from === 'cash' ? null : ($bank->id ?? null),
                    'amount' => $amount,
                    'tax_amount' => 0,
                    'employee_name' => $by?->name,
                    'occurred_at' => $at,
                ],
            );

            Activity::log('updated', 'سدّد '.$amount.' على السند '.$locked->supplier_ref
                .($bankName ? ' من '.$bankName : ' نقدًا').' — قيد '.$entry->number, [
                    'subject_id' => $locked->id, 'subject_type' => 'supplier_invoice',
                ]);

            return $entry;
        });
    }

    /**
     * عكسُ دفعةٍ على سند — بقيدٍ يعكسها، لا بمحوها.
     *
     * يعود المالُ إلى البنك الذي خرج منه، ويعود المستحقُّ على السند بقدره، ويبقى القيدان
     * مقروءَين بتاريخيهما. وبعد عكس سداداته كلِّها يُلغى السندُ بالباب القائم (`cancel`).
     *
     * @throws RuntimeException
     */
    public static function reversePayment(SupplierInvoice $invoice, int $entryId, string $reason, ?User $by): JournalEntry
    {
        $bid = (int) $invoice->business_id;

        if (! self::allowed($bid)) {
            throw new RuntimeException(__('هذا الباب ليس لمتجرك.'));
        }

        return DB::transaction(function () use ($bid, $invoice, $entryId, $reason, $by) {
            // المتجرُ قبل السند — كما في `pay`
            Business::whereKey($bid)->lockForUpdate()->firstOrFail();
            $locked = SupplierInvoice::where('business_id', $bid)->lockForUpdate()->findOrFail($invoice->id);

            $entry = JournalEntry::where('business_id', $bid)
                ->where('sourceable_type', SupplierInvoice::class)
                ->where('sourceable_id', $locked->id)
                ->where('source', self::PAYMENT_SOURCE)
                ->whereNull('reverses_id')
                ->whereKey($entryId)->first();

            if (! $entry) {
                throw new RuntimeException(__('هذه الدفعة ليست على هذا السند.'));
            }

            $amount = round((float) $entry->lines()->sum('debit'), 3);
            $reversal = Ledger::reverse($entry, now(), $by?->id, __('عكس سداد: ').$reason);

            if (! $reversal) {
                throw new RuntimeException(__('عُكست هذه الدفعة من قبل.'));
            }

            $locked->update(['paid' => round(max(0.0, (float) $locked->paid - $amount), 3)]);
            $locked->syncStatus();

            Activity::log('updated', 'عكس دفعة '.$amount.' على السند '.$locked->supplier_ref
                .' (قيد '.$entry->number.' ← '.$reversal->number.') — '.$reason, [
                    'subject_id' => $locked->id, 'subject_type' => 'supplier_invoice',
                ]);

            return $reversal;
        });
    }

    /**
     * بصمةُ سداد سعود: بصمةُ باب main نفسُها (متجر، سند، مبلغ، يوم، مصدر) ومعها البنكُ المختار —
     * فالمفتاحُ نفسُه ببنكٍ آخر سدادٌ آخر يُردّ، لا إعادةٌ تُجاب.
     */
    public static function fingerprint(int $bid, int $invoiceId, float $amount, Carbon $paidAt, string $from, int|string|null $bankAccountId): string
    {
        return hash('sha256', implode('|', [
            $bid, $invoiceId, (int) round($amount * 1000), $paidAt->toDateString(), $from,
            $from === 'cash' ? '' : (string) (int) $bankAccountId,
        ]));
    }

    /**
     * سداداتُ السند من الدفتر — ومن أين خرج كلٌّ منها، وهل عُكس.
     *
     * @return list<array{id: int, number: string, at: ?string, amount: float, from: ?string, reversed: bool}>
     */
    public static function payments(SupplierInvoice $invoice): array
    {
        $entries = JournalEntry::where('business_id', $invoice->business_id)
            ->where('sourceable_type', SupplierInvoice::class)
            ->where('sourceable_id', $invoice->id)
            ->where('source', self::PAYMENT_SOURCE)
            ->whereNull('reverses_id')
            ->with('lines.account')
            ->orderBy('entry_date')->orderBy('id')->get();

        $banks = self::banksByLeaf((int) $invoice->business_id);

        return $entries->map(fn (JournalEntry $e) => [
            'id' => (int) $e->id,
            'number' => (string) $e->number,
            'at' => optional($e->entry_date)->format('Y-m-d'),
            'amount' => round((float) $e->lines->sum('debit'), 3),
            'from' => self::fromLabel($e, $banks),
            'reversed' => $e->reversed_at !== null,
        ])->values()->all();
    }

    /**
     * صفوفُ «مشتريات الموردين» في المصروفات الشهرية — مشتقّةٌ من السندات المعتمَدة.
     *
     * بتاريخ السند (`issued_at`) — وهو تاريخُ قيد اعتماده. والملغى يُعرض بحاله ولا يُجمع: أثرُه
     * عُكس، ويبقى ظاهرًا لمن يراجع. والمجاميعُ هنا لا تدخل مجموعَ المصروفات ولا الربح.
     *
     * @return array{category: string, rows: list<array<string, mixed>>, totals: array{count: int, total: float, paid: float, outstanding: float}}
     */
    public static function forExpenses(int $businessId, ReportingPeriod $period): array
    {
        $invoices = $period->bound(
            SupplierInvoice::where('business_id', $businessId)
                ->whereIn('approval_status', [SupplierInvoices::APPROVED, SupplierInvoices::CANCELLED])
                ->whereNotNull('approved_at'),
            'issued_at', date: true,
        )->with(['supplier:id,name', 'purchaseOrder:id,number'])
            ->orderByDesc('issued_at')->orderByDesc('id')->limit(500)->get();

        $banks = self::banksByLeaf($businessId);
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
                ->map(fn (JournalEntry $e) => self::fromLabel($e, $banks))->filter()->unique()->values()->all();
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

    /** ورقةُ كلّ حسابٍ بنكيّ ← اسمُه — لقراءة «من أين خرج» من سطر القيد */
    private static function banksByLeaf(int $businessId): array
    {
        return BankAccount::where('business_id', $businessId)->whereNotNull('account_id')->get()
            ->mapWithKeys(fn (BankAccount $a) => [(int) $a->account_id => $a->displayName()])->all();
    }

    private static function fromLabel(JournalEntry $entry, array $banks): ?string
    {
        $credit = $entry->lines->first(fn ($l) => (float) $l->credit > 0);

        if (! $credit) {
            return null;
        }

        return $banks[(int) $credit->account_id]
            ?? ($credit->account?->system_key === 'cash' ? __('الصندوق') : $credit->account?->name);
    }
}
