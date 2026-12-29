<?php

namespace App\Support;

use App\Models\BankAccount;
use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\SupplierInvoice;
use App\Models\SupplierSettlement;
use App\Models\SupplierSettlementPayment;
use App\Models\SupplierSettlementPaymentLine;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * «التسوية الشهريّة» لسندات الموردين: يُجمع فيها سنداتُ الشهر المعتمَدة، ويُسدَّد مستحقُّها في بداية الشهر التالي.
 *
 * ═══ ما هي وما ليست ═══
 *
 * - التسويةُ **تجميعٌ لا قيد**: السندُ قيّد تكلفتَه وذمّتَه عند اعتماده (مخزونًا أو مصروفًا بطبيعته). فلا تنشئ
 *   التسويةُ `Expense` ولا قيدَ تكلفةٍ ثانٍ، واعتمادُها لا يكتب قيدًا أصلًا.
 * - السدادُ منها قيدٌ لكلّ سند: مدين الموردين / دائن الصندوق أو البنك المختار (مصدره «سداد مورّد») — فتبقى
 *   قارئاتُ سدادات الموردين تعمل بلا تغيير. والخصمُ محاسبيٌّ داخل النظام لا تحويلٌ مصرفيّ.
 * - المجاميعُ تُحسب **حيّةً** من السندات؛ ولا يُخزَّن إلّا دورةُ الحياة (مفتوحة|معتمدة) ولقطةُ التجميد عند الاعتماد.
 *   فالمدفوعُ والمستحقّ والحالةُ المعروضة تتبع السنداتِ دائمًا: دفعةٌ مبكّرةٌ مفردة، أو إلغاءُ سند، أو عكسُ دفعة،
 *   كلُّها تظهر في التسوية بلا كتابةٍ عليها.
 *
 * ═══ الشهرُ ولحظةُ الجاهزيّة ═══
 *
 * شهرُ السند من تاريخ إصداره (`YYYY-MM`، تاريخٌ بلا ساعة). وتُصبح التسويةُ جاهزةً للاعتماد حين تبلغ
 * `Asia/Muscat` بدايةَ الشهر التالي (٠٠:٠٠ مسقط = ٢٠:٠٠ UTC من آخر يوم) — لا قبلها.
 *
 * ═══ ترتيبُ الأقفال ═══
 *
 * رفوف ← المتجر ← صفُّ التسوية ← السندات بترتيب المعرّف ← القيود. ولا يُقفل سندٌ قبل المتجر. وكلُّ باب يقفل
 * المتجرَ أوّلًا فتصطفّ الأبوابُ كلُّها عليه؛ وفهرسُ `(business_id, month, sequence)` الفريد حارسٌ ثانٍ.
 */
final class SupplierSettlements
{
    public const TZ = 'Asia/Muscat';

    /** دورةُ الحياة المخزَّنة */
    public const OPEN = 'مفتوحة';

    public const APPROVED = 'معتمدة';

    /** الحالةُ المعروضة (مشتقّة): تُضاف إلى «مفتوحة» و«معتمدة» */
    public const PARTLY_PAID = 'مسدّدة جزئيًا';

    public const PAID = 'مسدّدة';

    public const CANCELLED = 'ملغاة';

    /** بدايةُ الشهر التالي بتوقيت مسقط — لحظةُ جاهزيّة تسوية `$month` (YYYY-MM) */
    public static function readyAt(string $month): Carbon
    {
        return Carbon::createFromFormat('Y-m-d H:i:s', $month.'-01 00:00:00', self::TZ)->addMonth();
    }

    public static function isReady(SupplierSettlement $s): bool
    {
        return now()->gte(self::readyAt($s->month));
    }

    /** اليومُ بتوقيت مسقط — افتراضُ تاريخ السداد */
    public static function today(): Carbon
    {
        return Carbon::parse(now(self::TZ)->toDateString());
    }

    /**
     * تسويةُ شهر السند المفتوحة — تُنشأ إن لم توجد، وتُنشأ تكميليّةٌ إن اعتُمدت تسويةُ ذلك الشهر.
     *
     * تُنادى من `SupplierInvoices::approve` في معاملتها والمتجرُ مقفولٌ؛ فاعتمادُ سندين لشهرٍ واحدٍ معًا أو
     * اعتمادُ سندٍ متأخّرٍ مع اعتماد التسوية يصطفّان، ويستقرّ السندُ في تسويةٍ واحدة لا يضيع ولا يدخل اثنتين.
     * وكتابةُ الصفّ في نقطة حفظ (`Contention::attempt`) فاصطدامُ الفريد لا يُجهض المعاملة على PostgreSQL.
     */
    public static function openFor(SupplierInvoice $invoice): SupplierSettlement
    {
        $bid = (int) $invoice->business_id;
        $month = Carbon::parse($invoice->issued_at)->format('Y-m');

        for ($try = 0; $try < 3; $try++) {
            $latest = SupplierSettlement::where('business_id', $bid)->where('month', $month)
                ->orderByDesc('sequence')->lockForUpdate()->first();

            if ($latest !== null && $latest->status === self::OPEN) {
                return $latest;
            }

            $made = Contention::attempt(fn () => SupplierSettlement::create([
                'business_id' => $bid, 'month' => $month,
                'sequence' => $latest ? (int) $latest->sequence + 1 : 1, 'status' => self::OPEN,
            ]));

            if ($made !== null) {
                return $made;
            }
        }

        throw new RuntimeException(__('تعذّر فتح تسوية هذا الشهر — أعد المحاولة.'));
    }

    /**
     * سنداتُ التسوية الحيّة (المعتمَدة وحدها — الملغى يخرج من المجاميع ويبقى مقروءًا في التفاصيل).
     *
     * @return Collection<int, SupplierInvoice>
     */
    public static function members(SupplierSettlement $s, bool $lock = false): Collection
    {
        $q = SupplierInvoice::where('business_id', $s->business_id)->where('settlement_id', $s->id)
            ->where('approval_status', SupplierInvoices::APPROVED)->orderBy('id');

        return ($lock ? $q->lockForUpdate() : $q->with(['supplier', 'branch']))->get();
    }

    /**
     * @return array{count: int, total: float, paid: float, due: float}
     */
    public static function totals(SupplierSettlement $s): array
    {
        $m = self::members($s);

        return [
            'count' => $m->count(),
            'total' => round((float) $m->sum(fn ($i) => (float) $i->total), 3),
            'paid' => round((float) $m->sum(fn ($i) => min((float) $i->paid, (float) $i->total)), 3),
            'due' => round((float) $m->sum(fn ($i) => $i->outstanding()), 3),
        ];
    }

    /** الحالةُ المعروضة — تُشتقّ ولا تُكتب */
    public static function state(SupplierSettlement $s, ?array $totals = null): string
    {
        if ($s->status !== self::APPROVED) {
            return self::OPEN;
        }

        $t = $totals ?? self::totals($s);

        return match (true) {
            $t['count'] === 0 => self::CANCELLED,
            $t['due'] <= 0.0005 => self::PAID,
            $t['paid'] > 0 => self::PARTLY_PAID,
            default => self::APPROVED,
        };
    }

    public static function enabled(int $businessId): bool
    {
        return SupplierBillMode::hasSettlements($businessId);
    }

    // ─── الاعتماد ───────────────────────────────────────────────────────────────

    /**
     * اعتمادُ التسوية — تجميدُ عضويّتها ومجموعها. لا قيدَ ولا مصروف: الذمّةُ قُيّدت عند اعتماد كلّ سند.
     *
     * @throws AuthorizationException|RuntimeException
     */
    public static function approve(int $businessId, int $settlementId, User $by): SupplierSettlement
    {
        if (! $by->may(Permissions::INVOICE_VIEW) || ! $by->may(Permissions::INVOICE_APPROVE)) {
            throw new AuthorizationException(__('اعتمادُ التسوية يحتاج صلاحية اعتماد السندات.'));
        }

        return DB::transaction(function () use ($businessId, $settlementId, $by) {
            Business::whereKey($businessId)->lockForUpdate()->firstOrFail();
            $s = SupplierSettlement::where('business_id', $businessId)->lockForUpdate()->findOrFail($settlementId);

            if ($s->status === self::APPROVED) {
                throw new RuntimeException(__('هذه التسوية معتمَدةٌ من قبل.'));
            }

            if (! self::isReady($s)) {
                throw new RuntimeException(__('لم يحنْ موعدُ اعتماد هذه التسوية — تُعتمد من بداية الشهر التالي.'));
            }

            $members = self::members($s, true);

            if ($members->isEmpty()) {
                throw new RuntimeException(__('لا سنداتٍ معتمَدةً في هذه التسوية.'));
            }

            $s->update([
                'status' => self::APPROVED,
                'approved_at' => now(),
                'approved_by' => $by->id,
                'approved_total' => round((float) $members->sum(fn ($i) => (float) $i->total), 3),
                'approved_count' => $members->count(),
            ]);

            Activity::log('updated', 'اعتمد تسوية سندات الموردين '.$s->month.($s->sequence > 1 ? ' (تكميليّة '.$s->sequence.')' : '')
                .' — '.$members->count().' سندًا بقيمة '.$s->approved_total, [
                    'subject_id' => $s->id, 'subject_type' => 'supplier_settlement',
                ]);

            return $s->fresh();
        });
    }

    // ─── السداد ─────────────────────────────────────────────────────────────────

    /**
     * التوزيعُ الافتراضيّ للسداد: الأقدمُ أوّلًا — بتاريخ الاستحقاق (الفارغُ آخرًا) فتاريخ الإصدار فالمعرّف.
     * يُرتَّب في PHP لا في SQL: ترتيبُ الفراغ يختلف بين PostgreSQL وSQLite.
     *
     * @param  Collection<int, SupplierInvoice>  $members
     * @return array<int, float> معرّفُ السند ← المبلغ
     */
    public static function allocate(Collection $members, float $amount): array
    {
        $left = round($amount, 3);
        $out = [];

        $ordered = $members->filter(fn (SupplierInvoice $i) => $i->outstanding() > 0.0005 && ! SupplierBillNature::unreceivedStock($i))
            ->sortBy(fn (SupplierInvoice $i) => [
                $i->due_at === null ? 1 : 0,
                $i->due_at?->toDateString() ?? '',
                $i->issued_at->toDateString(),
                (int) $i->id,
            ])->values();

        foreach ($ordered as $i) {
            if ($left <= 0.0005) {
                break;
            }
            $take = round(min($left, $i->outstanding()), 3);
            $out[(int) $i->id] = $take;
            $left = round($left - $take, 3);
        }

        if ($left > 0.0005) {
            throw new RuntimeException(__('المستحقّ القابل للسداد في هذه التسوية :v فقط', [
                'v' => number_format(round($amount - $left, 3), 3),
            ]));
        }

        return $out;
    }

    /**
     * سدادُ المستحقّ كاملًا أو جزءًا — من الصندوق أو من حسابٍ بنكيٍّ بعينه، بتوزيعٍ افتراضيٍّ أو مخصَّص.
     *
     * `$in`: `amount`، `from` (cash|bank)، `bank_account_id`، `request_key` (إلزاميّ)، `paid_at` (اليومُ افتراضًا)،
     * و`allocations` اختياريّ: معرّفُ السند ← المبلغ (مجموعُه = المبلغ، ولا سندَ فوق متبقّيه، وسنداتُ التسوية وحدها).
     *
     * والمفتاحُ يُسأل تحت قفل المتجر: وُجد بالبصمة نفسِها أُجيب بما كُتب (`$replayed`)، وبغيرها رُدّ. ودفعتان بمفتاحين
     * مختلفين على المستحقّ نفسِه تصطفّان على القفل، فالثانيةُ ترى المتبقّي الجديد فتُردّ — لا يُدفع فوق المستحقّ.
     *
     * @param  array<string, mixed>  $in
     *
     * @throws AuthorizationException|RuntimeException
     */
    public static function pay(int $businessId, int $settlementId, array $in, ?User $by, ?bool &$replayed = null, ?OverlapAck $ack = null): SupplierSettlementPayment
    {
        // الاعتمادُ لا يخصم من بنكٍ ولا صندوق — السدادُ فعلٌ مستقلّ بصلاحيّته
        if (! $by?->may(Permissions::INVOICE_PAY)) {
            throw new AuthorizationException(__('السداد يحتاج صلاحية سداد السندات.'));
        }

        $replayed = false;
        $amount = round((float) ($in['amount'] ?? 0), 3);
        if ($amount <= 0) {
            throw new RuntimeException(__('مبلغ السداد يجب أن يكون أكبر من صفر'));
        }

        $key = trim((string) ($in['request_key'] ?? ''));
        if ($key === '' || strlen($key) > 64) {
            throw new RuntimeException(__('حدّث الصفحة ثم أعد تسجيل السداد.'));
        }

        $from = ($in['from'] ?? 'bank') === 'cash' ? 'cash' : 'bank';
        $bank = $from === 'bank' ? SupplierPayments::bankAccount($businessId, $in['bank_account_id'] ?? null) : null;
        $paidAt = isset($in['paid_at']) && $in['paid_at'] !== '' && $in['paid_at'] !== null
            ? Carbon::parse($in['paid_at'])->startOfDay() : self::today();

        $custom = null;
        if (isset($in['allocations']) && is_array($in['allocations']) && $in['allocations'] !== []) {
            $custom = [];
            foreach ($in['allocations'] as $invoiceId => $part) {
                $custom[(int) $invoiceId] = round((float) $part, 3);
            }
            ksort($custom);
        }

        $fingerprint = hash('sha256', implode('|', [
            $businessId, $settlementId, (int) round($amount * 1000), $paidAt->toDateString(), $from,
            $from === 'cash' ? '' : (string) $bank->id,
            $custom === null ? 'oldest' : json_encode($custom),
        ]));

        $out = DB::transaction(function () use ($businessId, $settlementId, $amount, $key, $from, $bank, $paidAt, $custom, $fingerprint, $by, $ack, &$replayed) {
            Business::whereKey($businessId)->lockForUpdate()->firstOrFail();

            $prior = SupplierSettlementPayment::where('business_id', $businessId)->where('request_key', $key)->first();
            if ($prior !== null) {
                if ((int) $prior->settlement_id !== $settlementId || ! hash_equals((string) $prior->request_fingerprint, $fingerprint)) {
                    throw new RuntimeException(__('حدّث الصفحة ثم أعد تسجيل السداد.'));
                }

                $replayed = true;

                return $prior;
            }

            $s = SupplierSettlement::where('business_id', $businessId)->lockForUpdate()->findOrFail($settlementId);

            if ($s->status !== self::APPROVED) {
                throw new RuntimeException(__('لا يُسدَّد من تسويةٍ لم تُعتمد — اعتمدها أوّلًا.'));
            }

            // المتبقّي يُقرأ تحت قفل كلّ سند، بترتيب المعرّف
            $members = self::members($s, true);

            $parts = $custom === null ? self::allocate($members, $amount) : self::checkCustom($members, $custom, $amount);

            $payment = SupplierSettlementPayment::create([
                'business_id' => $businessId, 'settlement_id' => $s->id,
                'request_key' => $key, 'request_fingerprint' => $fingerprint,
                'paid_from' => $from, 'bank_account_id' => $bank?->id,
                'amount' => $amount, 'paid_at' => $paidAt->toDateString(), 'paid_by' => $by?->id,
            ]);

            foreach ($parts as $invoiceId => $part) {
                $invoice = $members->firstWhere('id', $invoiceId);
                $entry = SupplierPayments::postPayment($invoice, $part, $paidAt, $from, $bank?->id, $by,
                    self::lineKey($key, $invoiceId), $fingerprint, $ack);

                SupplierSettlementPaymentLine::create([
                    'payment_id' => $payment->id, 'supplier_invoice_id' => $invoiceId,
                    'journal_entry_id' => $entry->id, 'amount' => $part,
                ]);
            }

            Activity::log('updated', 'سدّد '.$amount.' من تسوية سندات الموردين '.$s->month
                .($bank ? ' من '.$bank->displayName() : ' نقدًا').' على '.count($parts).' سندًا', [
                    'subject_id' => $s->id, 'subject_type' => 'supplier_settlement',
                ]);

            return $payment;
        });

        return $out->fresh();
    }

    /**
     * مفتاحُ قيد السند من مفتاح الدفعة: `<مفتاح>:<معرّف>` ≤ 64. والطويلُ يُختزل بهَشٍّ فلا يتصادم مفتاحان يتشابهان بدايةً.
     */
    public static function lineKey(string $key, int $invoiceId): string
    {
        return (strlen($key) <= 40 ? $key : substr(hash('sha256', $key), 0, 40)).':'.$invoiceId;
    }

    /**
     * التوزيعُ المخصَّص: المجموعُ = المبلغ، ولا سندَ فوق متبقّيه، وسنداتُ التسوية الحيّةُ القابلةُ للسداد وحدها.
     *
     * @param  Collection<int, SupplierInvoice>  $members
     * @param  array<int, float>  $custom
     * @return array<int, float>
     */
    private static function checkCustom(Collection $members, array $custom, float $amount): array
    {
        $sum = 0.0;

        foreach ($custom as $invoiceId => $part) {
            $invoice = $members->firstWhere('id', $invoiceId);

            if ($invoice === null) {
                throw new RuntimeException(__('سندٌ ليس من هذه التسوية في التوزيع.'));
            }
            if ($part <= 0) {
                throw new RuntimeException(__('مبلغُ كلّ سندٍ في التوزيع أكبر من صفر.'));
            }
            if (SupplierBillNature::unreceivedStock($invoice)) {
                throw new RuntimeException(__('بضاعةُ هذا السند لم تُستلم بعد — لا يُسدَّد قبل اعتماد الاستلام (الدفعات المقدَّمة للمورّدين غير مدعومة).'));
            }
            if ($part - $invoice->outstanding() > 0.0005) {
                throw new RuntimeException(__('المستحقّ على السند :n :v فقط', [
                    'n' => $invoice->supplier_ref, 'v' => number_format($invoice->outstanding(), 3),
                ]));
            }
            $sum += $part;
        }

        if (abs(round($sum, 3) - $amount) > 0.0005) {
            throw new RuntimeException(__('مجموعُ التوزيع يجب أن يساوي مبلغ السداد.'));
        }

        return $custom;
    }

    // ─── العكس ──────────────────────────────────────────────────────────────────

    /**
     * عكسُ دفعةٍ على تسوية — قيودُ سنداتها كلُّها بقيودٍ تعكسها، فيعود المتبقّي على كلّ سندٍ وتُشتقّ الحالات.
     *
     * @throws AuthorizationException|RuntimeException
     */
    public static function reversePayment(int $businessId, int $settlementId, int $paymentId, string $reason, ?User $by): SupplierSettlementPayment
    {
        if (! $by?->may(Permissions::INVOICE_PAY) || ! $by->may(Permissions::JOURNAL_REVERSE)) {
            throw new AuthorizationException(__('عكسُ الدفعة يحتاج صلاحيتَي السداد وعكس القيود معًا.'));
        }

        return DB::transaction(function () use ($businessId, $settlementId, $paymentId, $reason, $by) {
            Business::whereKey($businessId)->lockForUpdate()->firstOrFail();
            $s = SupplierSettlement::where('business_id', $businessId)->lockForUpdate()->findOrFail($settlementId);

            $payment = SupplierSettlementPayment::where('business_id', $businessId)->where('settlement_id', $s->id)
                ->lockForUpdate()->findOrFail($paymentId);

            if ($payment->reversed_at !== null) {
                throw new RuntimeException(__('عُكست هذه الدفعة من قبل.'));
            }

            $lines = SupplierSettlementPaymentLine::where('payment_id', $payment->id)->orderBy('supplier_invoice_id')->get();

            $invoices = SupplierInvoice::where('business_id', $businessId)
                ->whereIn('id', $lines->pluck('supplier_invoice_id'))->orderBy('id')->lockForUpdate()->get()->keyBy('id');

            foreach ($lines as $line) {
                $entry = JournalEntry::where('business_id', $businessId)->findOrFail($line->journal_entry_id);
                $reversal = Ledger::reverse($entry, now(), $by->id, __('عكس سداد: ').$reason);

                if (! $reversal) {
                    throw new RuntimeException(__('عُكست هذه الدفعة من قبل.'));
                }

                $invoice = $invoices[$line->supplier_invoice_id];
                $invoice->update(['paid' => round(max(0.0, (float) $invoice->paid - (float) $line->amount), 3)]);
                $invoice->syncStatus();
            }

            $payment->update(['reversed_at' => now(), 'reversed_by' => $by->id]);

            Activity::log('updated', 'عكس دفعة '.$payment->amount.' من تسوية سندات الموردين '.$s->month.' — '.$reason, [
                'subject_id' => $s->id, 'subject_type' => 'supplier_settlement',
            ]);

            return $payment->fresh();
        });
    }

    // ─── العرض (شكلُ الخاصيّات للواجهة لاحقًا) ──────────────────────────────────

    /**
     * @return array<string, mixed>
     */
    public static function row(SupplierSettlement $s): array
    {
        $t = self::totals($s);
        $ready = self::isReady($s);

        return [
            'id' => (int) $s->id,
            'month' => (string) $s->month,
            'sequence' => (int) $s->sequence,
            'supplementary' => (int) $s->sequence > 1,
            'status' => self::state($s, $t),
            'stored_status' => (string) $s->status,
            'ready' => $ready,
            'ready_at' => self::readyAt($s->month)->toIso8601String(),
            'needs_approval' => $s->status === self::OPEN && $ready && $t['count'] > 0,
            'count' => $t['count'],
            'total' => $t['total'],
            'paid' => $t['paid'],
            'due' => $t['due'],
            'approved_at' => $s->approved_at?->toIso8601String(),
            'approved_total' => $s->approved_total !== null ? (float) $s->approved_total : null,
            'approved_count' => $s->approved_count,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function detail(SupplierSettlement $s): array
    {
        $bid = (int) $s->business_id;

        $invoices = SupplierInvoice::where('business_id', $bid)->where('settlement_id', $s->id)
            ->with(['supplier', 'branch'])->orderBy('issued_at')->orderBy('id')->get();

        $live = $invoices->where('approval_status', SupplierInvoices::APPROVED);
        $oldest = self::oldestFirst($live)->pluck('id')->map(fn ($i) => (int) $i)->all();

        $payments = SupplierSettlementPayment::where('business_id', $bid)->where('settlement_id', $s->id)
            ->with(['lines'])->orderBy('id')->get();
        $names = BankAccount::where('business_id', $bid)->get()->mapWithKeys(fn ($b) => [$b->id => $b->displayName()]);

        return self::row($s) + [
            'invoices' => $invoices->map(fn (SupplierInvoice $i) => [
                'id' => (int) $i->id,
                'supplier' => $i->supplier?->name,
                'supplier_ref' => (string) $i->supplier_ref,
                'issued_at' => $i->issued_at?->format('Y-m-d'),
                'due_at' => $i->due_at?->format('Y-m-d'),
                'nature' => $i->purchase_nature,
                'branch' => $i->branch?->name,
                'total' => (float) $i->total,
                'paid' => (float) $i->paid,
                'remaining' => $i->approval_status === SupplierInvoices::APPROVED ? $i->outstanding() : 0.0,
                'cancelled' => $i->approval_status !== SupplierInvoices::APPROVED,
                'status' => (string) $i->status,
                'payable' => $i->approval_status === SupplierInvoices::APPROVED && ! SupplierBillNature::unreceivedStock($i),
            ])->values()->all(),
            // الترتيبُ الافتراضيّ للتوزيع (الأقدم أوّلًا) — تعرضه الشاشةُ قابلًا للتعديل لكلّ سند
            'oldest_first' => $oldest,
            'payments' => $payments->map(fn (SupplierSettlementPayment $p) => [
                'id' => (int) $p->id,
                'paid_at' => $p->paid_at?->format('Y-m-d'),
                'amount' => (float) $p->amount,
                'from' => $p->paid_from === 'cash' ? __('الصندوق') : ($names[$p->bank_account_id] ?? null),
                'reversed' => $p->reversed_at !== null,
                'lines' => $p->lines->map(fn ($l) => [
                    'invoice_id' => (int) $l->supplier_invoice_id, 'amount' => (float) $l->amount, 'entry_id' => (int) $l->journal_entry_id,
                ])->values()->all(),
            ])->values()->all(),
            'banks' => SupplierPayments::bankOptions($bid),
        ];
    }

    /** @param  Collection<int, SupplierInvoice>  $members */
    private static function oldestFirst(Collection $members): Collection
    {
        return $members->sortBy(fn (SupplierInvoice $i) => [
            $i->due_at === null ? 1 : 0, $i->due_at?->toDateString() ?? '', $i->issued_at->toDateString(), (int) $i->id,
        ])->values();
    }
}
