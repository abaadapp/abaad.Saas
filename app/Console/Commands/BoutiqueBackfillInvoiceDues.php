<?php

namespace App\Console\Commands;

use App\Exceptions\ClosedPeriod;
use App\Models\Account;
use App\Models\ActivityLog;
use App\Models\Boutique;
use App\Models\BoutiqueClassification;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Business;
use App\Models\CustomerInvoice;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Support\Books;
use App\Support\BooksPeriod;
use App\Support\BoutiqueInvoiceDues;
use App\Support\BoutiqueMoney;
use App\Support\Ledger;
use App\Support\Profitability;
use App\Support\Search;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * تصحيحٌ تاريخيّ: مستحقُّ البوتيك الذي لم يُكتب على فواتير عملاءٍ يدويّةٍ صدرت والسياسةُ غيرُ متاحة.
 *
 * ═══ خطّةٌ أوّلًا ═══
 *
 * بلا `--apply` لا يكتب حرفًا: يعرض لكلّ فاتورةٍ وبندٍ النصيبَ والعمولة، وصفَّ اللقطة المقترح، والقيدَ المصحِّح
 * (مدين/دائن برمز الحساب)، والمقارنةَ قبل/بعد (رصيد 2160، صافي ربح الأشهر المتأثّرة، مجموعَ كلّ بوتيك)،
 * ورمزَ تأكيدٍ هو بصمةُ الخطّة. و`--apply` لا يكتب إلّا بالرمز نفسِه — فما يُكتب هو ما رآه المالك والمحاسب حرفًا.
 *
 * ═══ ولا يحسب بنفسه ═══
 *
 * الصفُّ من `BoutiqueInvoiceDues::proposed` (معادلةُ الإصدار نفسُها)، والقيدُ من `BoutiqueInvoiceDues::accrue`
 * (حسابُ عرض البوتيك 4190/5110 كما يقرّره تصنيفُه، لا 5900) — قيدٌ لكلّ بندٍ مرجعُه البند: فالردُّ والإلغاءُ
 * بعده يعكسان من حسابه هو (`BoutiqueInvoiceDues::account`)، والورقةُ لا تقيّده ثانيةً (`accrued_on`).
 *
 * ═══ ولا يُعدّل ما كُتب ═══
 *
 * يضيف صفوفًا وقيودًا فقط. وفاتورةٌ لها لقطةٌ تُتخطّى كلُّها، فالتشغيلُ الثاني لا يكتب شيئًا. والأقفال:
 * المتجرُ ثمّ الفواتيرُ بترتيب معرّفاتها (لا رفوفَ ولا عملاءَ هنا).
 */
class BoutiqueBackfillInvoiceDues extends Command
{
    protected $signature = 'boutique:backfill-invoice-dues
        {business : معرّف المتجر — إلزاميّ}
        {--date= : يومُ القيد المصحِّح: original (يوم الفاتورة) أو today (يوم التصحيح) — قرارٌ محاسبيّ بلا افتراض}
        {--from= : من تاريخ إصدار (Y-m-d)}
        {--to= : إلى تاريخ إصدار (Y-m-d)}
        {--apply : يكتب — وإلّا فعرضٌ فقط}
        {--confirm= : رمزُ الخطّة كما طبعه العرض}
        {--reason= : سببُ التصحيح ومرجعُ اعتماده — إلزاميّ مع --apply}
        {--accept-manual-overlap= : معرّفاتُ قيود يدويّةٍ مشبوهةٍ (مفصولةٌ بفاصلة) راجعها المحاسبُ وقرّر أنّها ليست قيدَ هذه المستحقّات — بلا هذا يُرفض --apply إن وُجد تشابه}
        {--contract-rate=* : «معرّف_البوتيك:النسبة» — نسبةُ العقد يومَ البيع. لازمٌ إن عُدّلت بطاقةُ البوتيك بعد تاريخ فاتورته، ويجب أن تطابق نسبةَ البطاقة (لا تُستنتج ولا تُستبدل)}';

    protected $description = 'تصحيح تاريخي (عرض افتراضيًّا): مستحق البوتيك الناقص على فواتير العملاء اليدوية';

    /** وصفُ القيد المصحِّح — ومصدرُه مصدرُ الاعتراف نفسُه ليعكسه الردُّ من حسابه */
    public const LABEL = 'تصحيح مستحقّ بوتيك تاريخيّ';

    /** حساباتُ المستحقّ والعرض التي يلمسها القيدُ اليدويّ المشبوه */
    private const WATCHED = ['2160', '5900', '4190', '5110'];

    /** مصادرُ القيد اليدويّ: `Ledger::post` يكتب «يدوي» افتراضًا */
    private const MANUAL_SOURCES = ['يدوي', 'manual', 'Manual'];

    /** «قريبٌ»: ضمن 0.100 أو 2٪ (الأكبر) من مبلغٍ في الخطّة */
    private const NEAR_FLOOR = 0.1;

    private const NEAR_RATIO = 0.02;

    private const ACCOUNT_CODES = ['boutique_shares' => '4190', 'consigned_cogs' => '5110'];

    public function handle(): int
    {
        $business = Business::find((int) $this->argument('business'));
        $mode = (string) $this->option('date');

        if ($business === null) {
            $this->error('لا متجرَ بهذا المعرّف.');

            return self::FAILURE;
        }
        if (! in_array($mode, ['original', 'today'], true)) {
            $this->error('--date إلزاميّ: original (يوم الفاتورة) أو today (يوم التصحيح). اختيارُه قرارُ المحاسب المرخّص.');

            return self::FAILURE;
        }

        // العرضُ يقرأ في معاملةٍ تُرجع — وعلى PostgreSQL للقراءة وحدها بحكم القاعدة (كـ`boutiques:old-invoices`)
        $plan = $this->readOnly(fn () => $this->plan((int) $business->id, $mode));
        $this->show($plan);

        if (! $this->option('apply')) {
            $this->newLine();
            $this->info('عرضٌ فقط: لم يُكتب شيء.');

            return self::SUCCESS;
        }

        return $this->apply((int) $business->id, $mode, $plan['token']);
    }

    /**
     * الخطّة: ما سيُكتب ولماذا يُتخطّى ما يُتخطّى — قراءةٌ فقط.
     *
     * @return array<string, mixed>
     */
    public function plan(int $businessId, string $mode): array
    {
        $invoices = CustomerInvoice::query()->where('business_id', $businessId)
            ->whereIn('status', [CustomerInvoice::ISSUED, CustomerInvoice::CANCELLED])
            ->whereDoesntHave('orders')
            ->when($this->option('from'), fn ($q, $d) => $q->where('issued_at', '>=', Carbon::parse($d)->startOfDay()))
            ->when($this->option('to'), fn ($q, $d) => $q->where('issued_at', '<=', Carbon::parse($d)->endOfDay()))
            ->orderBy('id')->get();

        $lines = [];
        $skipped = [];
        $blockers = [];
        $closed = BooksPeriod::closedThrough($businessId);

        if (config('boutiques.recognise') !== BoutiqueInvoiceDues::AT_ISSUE) {
            $blockers[] = 'boutiques.recognise ليس issue: لا يُقيَّد النصيبُ مع الفاتورة.';
        }

        $cards = [];

        foreach ($invoices as $invoice) {
            $proposed = BoutiqueInvoiceDues::proposed($invoice, now());

            if ($proposed === []) {
                continue;
            }

            $why = match (true) {
                $invoice->status === CustomerInvoice::CANCELLED => 'ملغاة',
                BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->exists() => 'لها لقطةٌ من قبل',
                (float) DB::table('customer_credit_notes')->where('customer_invoice_id', $invoice->id)->sum('amount') > 0 => 'عليها إشعارُ دائن',
                ! BoutiqueInvoiceDues::collected((int) $invoice->id) => 'لم يكتمل تحصيلُها',
                default => null,
            };

            if ($why !== null) {
                $skipped[] = ['invoice' => $invoice->number, 'id' => (int) $invoice->id, 'why' => $why, 'lines' => count($proposed)];

                continue;
            }

            $at = $mode === 'original' ? Carbon::parse($invoice->issued_at)->startOfDay() : now()->startOfDay();

            if ($closed !== null && $at->toDateString() <= $closed->toDateString()) {
                $blockers[] = "فاتورة {$invoice->number}: يومُ القيد {$at->toDateString()} في فترةٍ مقفلة حتى {$closed->toDateString()}.";
            }

            foreach ($proposed as $row) {
                $decision = BoutiqueInvoiceDues::debitFor(new BoutiqueInvoiceLine($row), $at);

                if ($decision === null && (float) $row['net'] > 0) {
                    $blockers[] = "بوتيك «{$row['boutique_name']}»: غيرُ مصنَّف يومَ {$at->toDateString()} أو يبيع باسمه — لا حسابَ عرضٍ للقيد. يُصنَّف أوّلًا بقرار المحاسب.";
                }

                $boutiqueId = (int) $row['boutique_id'];
                $cards[$boutiqueId] ??= $this->cardInfo($businessId, $boutiqueId);
                $classInfo = $this->classInfo($businessId, $boutiqueId, $at);

                // للعرض وحده: الصيغةُ نفسُها (`BoutiqueMoney::split`) على الكمّيّة × السعر ناقصًا خصمَ البند — لا تدخل البصمةَ ولا القيد
                $grossB = BoutiqueMoney::gross($row['quantity'], $row['unit_price']);
                $discount = round((float) ($row['discount'] ?? 0), 3);
                $afterB = BoutiqueMoney::split(max(0, $grossB - BoutiqueMoney::baisa($discount)), BoutiqueMoney::rate($row['rate']))['net'];

                $lines[] = [
                    'discount' => $discount,
                    'share_before_discount' => round((float) $row['net'], 3),
                    'share_after_discount' => round($afterB / 1000, 3),
                    'card_rate' => $cards[$boutiqueId]['rate'],
                    'card_modified_at' => $cards[$boutiqueId]['modified_at'],
                    'card_modified_by' => $cards[$boutiqueId]['modified_by'],
                    'class' => $classInfo['class'],
                    'class_source' => $classInfo['source'],
                    'invoice' => $invoice->number,
                    'invoice_id' => (int) $invoice->id,
                    'item_id' => (int) $row['customer_invoice_item_id'],
                    'issued_at' => Carbon::parse($invoice->issued_at)->toDateString(),
                    'entry_date' => $at->toDateString(),
                    'boutique_id' => (int) $row['boutique_id'],
                    'boutique' => (string) $row['boutique_name'],
                    'name' => (string) $row['name'],
                    'quantity' => round((float) $row['quantity'], 3),
                    'unit_price' => round((float) $row['unit_price'], 3),
                    'rate' => round((float) $row['rate'], 2),
                    'gross' => round((float) $row['gross'], 3),
                    'commission' => round((float) $row['commission'], 3),
                    'net' => round((float) $row['net'], 3),
                    'account' => $decision === null ? null : (self::ACCOUNT_CODES[$decision['account']] ?? $decision['account']),
                ];
            }
        }

        $blockers = array_values(array_unique($blockers));
        $overlaps = $this->manualOverlaps($businessId, $lines);
        $holds = array_merge($this->overlapHolds($overlaps, $lines !== []), $this->rateHolds($lines));
        $total = round(array_sum(array_column($lines, 'net')), 3);
        $payable = Ledger::balance($businessId, 'boutique_payable');

        $months = [];
        foreach ($lines as $l) {
            $m = substr($l['entry_date'], 0, 7);
            $months[$m] = round(($months[$m] ?? 0) + $l['net'], 3);
        }
        ksort($months);
        $profit = [];
        foreach ($months as $m => $amount) {
            $start = Carbon::createFromFormat('Y-m-d', $m.'-01')->startOfDay();
            $before = Profitability::summary($businessId, $start, (clone $start)->addMonth())['net_profit'];
            $profit[$m] = ['before' => $before, 'after' => round($before - $amount, 3), 'change' => -$amount];
        }

        $boutiques = [];
        foreach ($lines as $l) {
            $b = &$boutiques[$l['boutique']];
            $b ??= ['lines' => 0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0];
            $b['lines']++;
            foreach (['gross', 'commission', 'net'] as $k) {
                $b[$k] = round($b[$k] + $l[$k], 3);
            }
            unset($b);
        }

        // البصمة: ما سيُكتب وحده — لا ساعةَ ولا رصيد، فالعرضُ والتطبيقُ على الحال نفسِها يتّفقان
        $token = substr(hash('sha256', (string) json_encode([
            $businessId, $mode, $this->option('from'), $this->option('to'),
            array_map(fn ($l) => [$l['item_id'], $l['boutique_id'], $l['entry_date'], $l['gross'], $l['commission'], $l['net'], $l['account']], $lines),
        ])), 0, 16);

        $discountTotal = round(array_sum(array_column($lines, 'discount')), 3);
        $shareAfterTotal = round(array_sum(array_column($lines, 'share_after_discount')), 3);

        return compact('lines', 'skipped', 'blockers', 'holds', 'overlaps', 'discountTotal', 'shareAfterTotal', 'total', 'payable', 'profit', 'boutiques', 'token');
    }

    /**
     * بطاقةُ البوتيك اليوم: نسبتُها وآخرُ تعديلٍ لها — الأحدثُ من `updated_at` وسجلّ النشاط إن وُجد له أثر.
     * (لا سجلَّ تاريخيّ للنسبة نفسِها: كلُّ تعديلٍ للبطاقة يُعدّ تعديلًا للنسبة احتياطًا.)
     *
     * @return array{rate: float, modified_at: ?string, modified_by: string}
     */
    private function cardInfo(int $businessId, int $boutiqueId): array
    {
        $card = Boutique::where('business_id', $businessId)->whereKey($boutiqueId)->first(['id', 'commission_rate', 'updated_at']);
        $log = ActivityLog::where('business_id', $businessId)->where('subject_type', 'boutique')->where('subject_id', $boutiqueId)->max('created_at');
        $updated = $card?->updated_at;
        $logged = $log === null ? null : Carbon::parse($log);
        $latest = collect([$updated, $logged])->filter()->sortDesc()->first();

        return [
            'rate' => round((float) ($card?->commission_rate ?? 0), 2),
            'modified_at' => $latest?->toDateTimeString(),
            'modified_by' => $latest === null ? 'لا أثر' : ($logged !== null && ($updated === null || $logged->gt($updated)) ? 'سجلّ النشاط' : 'updated_at'),
        ];
    }

    /** تصنيفُ البوتيك النافذ يومَ القيد ومصدرُه (سجلّ التصنيف) — للعرض، والقرارُ لـ`BoutiqueInvoiceDues::debitFor` */
    private function classInfo(int $businessId, int $boutiqueId, Carbon $at): array
    {
        $boutique = Boutique::where('business_id', $businessId)->whereKey($boutiqueId)->first(['id', 'accrual_class', 'sold_in_name']);

        if ($boutique?->sold_in_name === 'boutique') {
            return ['class' => 'يبيع باسمه', 'source' => 'بطاقة البوتيك (sold_in_name)'];
        }

        $row = BoutiqueClassification::where('boutique_id', $boutiqueId)->where('effective_from', '<=', $at->toDateString())
            ->orderByDesc('effective_from')->orderByDesc('id')->first(['id', 'accrual_class', 'effective_from']);

        return $row === null
            ? ['class' => Boutique::CLASS_UNCLASSIFIED, 'source' => "لا صفَّ في سجلّ التصنيف حتى {$at->toDateString()}"]
            : ['class' => (string) $row->accrual_class, 'source' => 'سجلّ التصنيف #'.$row->id.' سارٍ من '.Carbon::parse($row->effective_from)->toDateString()];
    }

    /**
     * قيودٌ يدويّةٌ تمسّ 2160/5900/4190/5110 لهذا المتجر منذ أوّل فاتورةٍ في الخطّة، تذكر فاتورةً أو بوتيكًا
     * في الخطّة أو بمبلغٍ قريبٍ من مبلغٍ فيها (بندٍ أو فاتورةٍ أو بوتيكٍ أو المجموع) — احتمالُ تكرارٍ بقيدٍ يدويٍّ سابق.
     *
     * @param  list<array<string, mixed>>  $lines
     * @return array{matches: list<array<string, mixed>>, others: int}
     */
    private function manualOverlaps(int $businessId, array $lines): array
    {
        if ($lines === []) {
            return ['matches' => [], 'others' => 0];
        }

        $accounts = Account::where('business_id', $businessId)->whereIn('code', self::WATCHED)->pluck('code', 'id');
        $since = min(array_column($lines, 'issued_at'));

        $targets = array_column($lines, 'net');
        foreach (collect($lines)->groupBy('invoice_id') as $rows) {
            $targets[] = round($rows->sum('net'), 3);
        }
        foreach (collect($lines)->groupBy('boutique_id') as $rows) {
            $targets[] = round($rows->sum('net'), 3);
        }
        $targets[] = round(array_sum(array_column($lines, 'net')), 3);
        $targets = array_values(array_unique(array_filter($targets, fn ($t) => $t > 0)));

        $numbers = array_values(array_unique(array_column($lines, 'invoice')));
        $names = array_values(array_unique(array_column($lines, 'boutique')));

        // يدويّ، أو مصروفٌ كتبه موظّفٌ بنوعٍ يقع على 5900 — لا مصروفُ ورقةِ تسويةٍ ولا سدادُها (مشروعان بحكم الإصدار)
        $entries = JournalEntry::where('business_id', $businessId)
            ->where(fn ($q) => $q->whereIn('source', self::MANUAL_SOURCES)
                ->orWhere(fn ($q) => $q->where('source', Books::EXPENSE)->where('sourceable_type', Expense::class)
                    ->whereNotIn('sourceable_id', DB::table('boutique_settlements')->whereNotNull('expense_id')->select('expense_id'))
                    ->whereNotIn('sourceable_id', DB::table('boutique_sheet_payments')->whereNotNull('expense_id')->select('expense_id'))))
            ->where('entry_date', '>=', $since)
            ->whereHas('lines', fn ($q) => $q->whereIn('account_id', $accounts->keys()->all()))
            ->with('lines')->orderBy('id')->get();

        $matches = [];
        $others = 0;
        foreach ($entries as $entry) {
            $touch = $entry->lines->whereIn('account_id', $accounts->keys()->all());
            $text = $entry->description."\n".$entry->lines->pluck('memo')->implode("\n");
            $why = [];

            foreach ($numbers as $n) {
                if ($n !== '' && Search::matches((string) $n, $text)) {
                    $why[] = "يذكر الفاتورة {$n}";
                }
            }
            foreach ($names as $n) {
                if ($n !== '' && Search::matches((string) $n, $text)) {
                    $why[] = "يذكر البوتيك «{$n}»";
                }
            }
            foreach ($touch as $l) {
                $amount = max((float) $l->debit, (float) $l->credit);
                foreach ($targets as $t) {
                    if (abs($amount - $t) <= max(self::NEAR_FLOOR, $t * self::NEAR_RATIO)) {
                        $why[] = 'مبلغٌ قريب: '.number_format($amount, 3).' ≈ '.number_format($t, 3);
                        break 2;
                    }
                }
            }

            if ($why === []) {
                $others++;

                continue;
            }

            $matches[] = [
                'id' => (int) $entry->id,
                'number' => (string) $entry->number,
                'date' => Carbon::parse($entry->entry_date)->toDateString(),
                'description' => mb_substr((string) $entry->description, 0, 80),
                'accounts' => $touch->map(fn ($l) => $accounts[$l->account_id])->unique()->sort()->values()->implode('/'),
                'amount' => round((float) $touch->max(fn ($l) => max((float) $l->debit, (float) $l->credit)), 3),
                'reversed' => $entry->reversed_at !== null,
                'why' => array_values(array_unique($why)),
            ];
        }

        return ['matches' => $matches, 'others' => $others];
    }

    /** @return list<int> */
    private function acceptedOverlapIds(): array
    {
        return collect(explode(',', (string) $this->option('accept-manual-overlap')))
            ->map(fn ($v) => (int) trim($v))->filter()->unique()->values()->all();
    }

    /** مطابقاتٌ لم يقبلها المحاسبُ صراحةً بمعرّفها */
    private function overlapHolds(array $overlaps, bool $hasLines): array
    {
        $accepted = $this->acceptedOverlapIds();
        $found = array_column($overlaps['matches'], 'id');
        $holds = [];

        foreach ($overlaps['matches'] as $m) {
            if (! in_array($m['id'], $accepted, true)) {
                $holds[] = "قيدٌ يدويّ محتمل التكرار #{$m['id']} ({$m['number']}) — يُراجَع ثمّ يُمرَّر معرّفُه في --accept-manual-overlap.";
            }
        }
        foreach ($hasLines ? array_diff($accepted, $found) : [] as $id) {
            $holds[] = "--accept-manual-overlap يذكر #{$id} وليس من المطابقات الحاليّة — راجع المعرّفات.";
        }

        return $holds;
    }

    /**
     * بطاقةٌ عُدّلت بعد تاريخ فاتورتها: نسبتُها اليوم قد لا تكون نسبةَ يوم البيع. لا تُستنتج نسبة؛
     * يمرّر المالكُ نسبةَ العقد، ولا تُقبل إلّا إن طابقت نسبةَ البطاقة المستعملة (فلا يتغيّر حسابٌ).
     *
     * @param  list<array<string, mixed>>  $lines
     * @return list<string>
     */
    private function rateHolds(array $lines): array
    {
        $contract = [];
        foreach ((array) $this->option('contract-rate') as $pair) {
            [$id, $rate] = array_pad(explode(':', (string) $pair, 2), 2, null);
            if (is_numeric($id) && is_numeric($rate)) {
                $contract[(int) $id] = round((float) $rate, 2);
            }
        }

        $holds = [];
        foreach (collect($lines)->groupBy('boutique_id') as $id => $rows) {
            $modified = $rows[0]['card_modified_at'];
            if ($modified === null) {
                continue;
            }
            $late = $rows->filter(fn ($l) => Carbon::parse($modified)->gt(Carbon::parse($l['issued_at'])->endOfDay()));
            if ($late->isEmpty()) {
                continue;
            }
            $label = "«{$rows[0]['boutique']}» (#{$id}) عُدّلت بطاقتُه {$modified} بعد تاريخ {$late->count()} بند";
            if (! array_key_exists((int) $id, $contract)) {
                $holds[] = "$label — النسبةُ المستعملة {$rows[0]['rate']}% من البطاقة اليوم؛ مرّر --contract-rate={$id}:<نسبة العقد يوم البيع>.";
            } elseif ($contract[(int) $id] !== round((float) $rows[0]['rate'], 2)) {
                $holds[] = "$label — نسبةُ العقد {$contract[(int) $id]}% تخالف نسبةَ البطاقة {$rows[0]['rate']}%: صحّح البطاقةَ بقرارٍ منفصل أوّلًا (لا تُستبدل النسبة هنا).";
            }
        }

        return $holds;
    }

    /** @param  array<string, mixed>  $plan */
    private function show(array $plan): void
    {
        $this->info('خطّةُ تصحيح مستحقّ البوتيك على فواتير العملاء اليدويّة');
        $this->line('النسبةُ والقاعدةُ من بطاقة البوتيك اليوم (كما يكتبها الإصدار) لا نسبةُ يوم البيع — راجع النسبة وتاريخَ آخر تعديل في كلّ سطر.');
        $this->line('النصيبُ يُحسب قبل خصم البند بتصميم الإصدار؛ أعمدةُ الخصم وما بعده للعرض فقط ولا تدخل القيد.');

        foreach (collect($plan['lines'])->groupBy('invoice') as $number => $rows) {
            $this->newLine();
            $this->line("فاتورة {$number} — صدرت {$rows[0]['issued_at']} — يومُ القيد {$rows[0]['entry_date']}");
            foreach ($rows as $l) {
                $this->line(sprintf('  بند %d · %s · %s · %s × %s · نسبة %s%% · إجماليّ %s · عمولة %s · للبوتيك %s',
                    $l['item_id'], $l['boutique'], $l['name'], $l['quantity'], number_format($l['unit_price'], 3), $l['rate'],
                    number_format($l['gross'], 3), number_format($l['commission'], 3), number_format($l['net'], 3)));
                $this->line(sprintf('    خصمُ البند %s · النصيب قبل الخصم (المقيَّد) %s · لو حُسب بعد الخصم %s (للعرض فقط)',
                    number_format($l['discount'], 3), number_format($l['share_before_discount'], 3), number_format($l['share_after_discount'], 3)));
                $this->line(sprintf('    النسبة %s%% — المصدر: بطاقة البوتيك اليوم — آخر تعديل للبطاقة: %s (%s)',
                    $l['rate'], $l['card_modified_at'] ?? 'غير معروف', $l['card_modified_by']));
                $this->line(sprintf('    التصنيف يومَ القيد: %s — المصدر: %s', $l['class'], $l['class_source']));
                $this->line(sprintf('    صفّ لقطة: boutique_invoice_lines (item %d, piece_key \'\') · قيد: مدين %s %s / دائن 2160 %s',
                    $l['item_id'], $l['account'] ?? '؟', number_format($l['net'], 3), number_format($l['net'], 3)));
            }
        }

        if ($plan['skipped'] !== []) {
            $this->newLine();
            $this->warn('تُتخطّى (لا تُكتب):');
            foreach ($plan['skipped'] as $s) {
                $this->line("  {$s['invoice']} — {$s['why']} ({$s['lines']} بند)");
            }
        }

        $this->newLine();
        $this->line('لكلّ بوتيك:');
        foreach ($plan['boutiques'] as $name => $b) {
            $this->line(sprintf('  %s: %d بند · إجماليّ %s · عمولة %s · للبوتيك %s', $name, $b['lines'],
                number_format($b['gross'], 3), number_format($b['commission'], 3), number_format($b['net'], 3)));
        }

        $this->newLine();
        $this->line(sprintf('رصيد 2160 مستحقّات البوتيكات: قبل %s · بعد %s (+%s)',
            number_format($plan['payable'], 3), number_format($plan['payable'] + $plan['total'], 3), number_format($plan['total'], 3)));
        foreach ($plan['profit'] as $m => $p) {
            $this->line(sprintf('صافي ربح %s: قبل %s · بعد %s (%s)', $m, number_format($p['before'], 3), number_format($p['after'], 3), number_format($p['change'], 3)));
        }
        $this->line(sprintf('المجموع: %d بند في %d فاتورة — %s', count($plan['lines']), collect($plan['lines'])->unique('invoice_id')->count(), number_format($plan['total'], 3)));

        $this->line(sprintf('خصومُ البنود: %s · النصيب قبل الخصم %s · لو بعده %s (فرقٌ للعرض %s)',
            number_format($plan['discountTotal'], 3), number_format($plan['total'], 3), number_format($plan['shareAfterTotal'], 3),
            number_format($plan['total'] - $plan['shareAfterTotal'], 3)));

        if ($plan['overlaps']['matches'] !== []) {
            $this->newLine();
            $this->warn('تحذير: قيودٌ يدويّةٌ قد تكون كتبت هذه المستحقّاتِ من قبل (2160/5900/4190/5110):');
            foreach ($plan['overlaps']['matches'] as $m) {
                $this->line(sprintf('  #%d %s · %s · حسابات %s · %s%s — %s', $m['id'], $m['number'], $m['date'], $m['accounts'],
                    number_format($m['amount'], 3), $m['reversed'] ? ' · معكوس' : '', implode('، ', $m['why'])));
                $this->line('    '.$m['description']);
            }
        }
        if ($plan['overlaps']['others'] > 0) {
            $this->line("قيودٌ يدويّةٌ أخرى تمسّ هذه الحسابات ولا تشبه الخطّة: {$plan['overlaps']['others']}");
        }

        foreach ($plan['blockers'] as $b) {
            $this->error('مانع: '.$b);
        }
        foreach ($plan['holds'] as $h) {
            $this->error('وقف (لا --apply قبل المراجعة): '.$h);
        }

        $this->newLine();
        $this->line('رمزُ الخطّة: '.$plan['token']);
    }

    private function apply(int $businessId, string $mode, string $shown): int
    {
        $reason = trim((string) $this->option('reason'));

        if ((string) $this->option('confirm') !== $shown) {
            $this->error('رمزُ التأكيد لا يطابق هذه الخطّة. شغّل العرض، وراجعه، ومرّر --confirm='.'<الرمز المطبوع>.');

            return self::FAILURE;
        }
        if ($reason === '') {
            $this->error('--reason إلزاميّ مع --apply: سببُ التصحيح ومرجعُ اعتماد المحاسب.');

            return self::FAILURE;
        }

        try {
            $written = DB::transaction(function () use ($businessId, $mode, $reason) {
                // المتجرُ أوّلًا ثمّ الفواتير بترتيبها — ترتيبُ الأقفال الواحد (`BoutiqueInvoiceDues::sync`، `Boutiques::write`)
                Business::whereKey($businessId)->lockForUpdate()->first();

                // وتُقرأ الخطّةُ ثانيةً تحت القفل: ما يُكتب هو ما وُقّع عليه، أو لا شيء
                $plan = $this->plan($businessId, $mode);
                CustomerInvoice::whereIn('id', array_unique(array_column($plan['lines'], 'invoice_id')))->orderBy('id')->lockForUpdate()->pluck('id');
                $plan = $this->plan($businessId, $mode);

                if ($plan['token'] !== (string) $this->option('confirm')) {
                    throw new RuntimeException('تغيّرت الخطّةُ منذ عُرضت — أعد العرض وراجعه.');
                }
                if ($plan['blockers'] !== []) {
                    throw new RuntimeException('موانعُ قائمة: '.implode(' | ', $plan['blockers']));
                }
                if ($plan['holds'] !== []) {
                    throw new RuntimeException('وقفٌ للمراجعة: '.implode(' | ', $plan['holds']));
                }

                $count = 0;
                foreach (collect($plan['lines'])->groupBy('invoice_id') as $invoiceId => $rows) {
                    $invoice = CustomerInvoice::findOrFail($invoiceId);
                    $at = Carbon::parse($rows[0]['entry_date']);
                    $mine = $rows->pluck('item_id')->all();

                    foreach (BoutiqueInvoiceDues::proposed($invoice, now()) as $attributes) {
                        if (! in_array((int) $attributes['customer_invoice_item_id'], $mine, true)) {
                            continue;
                        }
                        $line = BoutiqueInvoiceLine::create(['issued_at' => Carbon::parse($invoice->issued_at)] + $attributes);
                        $entry = BoutiqueInvoiceDues::accrue($line, $invoice, $at, self::LABEL.' ('.mb_substr($reason, 0, 80).') — فاتورة ');

                        if ($entry === null && (float) $line->net > 0) {
                            throw new RuntimeException("لم يُكتب قيدُ البند {$line->customer_invoice_item_id} — لا شيءَ يُكتب.");
                        }
                        $count++;
                    }

                    // يُختم «اكتمل تحصيلُها» الآن: فتحملها ورقةُ الشهر الجاري (`BoutiqueInvoiceDues::ready`) لا شهرٌ صدرت ورقتُه
                    BoutiqueInvoiceDues::sync((int) $invoice->id);
                }

                return $count;
            });
        } catch (ClosedPeriod $e) {
            $this->error('فترةٌ مقفلة: '.$e->getMessage().' — لم يُكتب شيء.');

            return self::FAILURE;
        } catch (RuntimeException $e) {
            $this->error($e->getMessage().' — لم يُكتب شيء.');

            return self::FAILURE;
        }

        $this->info("كُتب {$written} صفّ لقطة و{$written} قيدًا مصحِّحًا (مصدرها «".BoutiqueInvoiceDues::ACCRUAL.'» ووصفها «'.self::LABEL.'»).');

        return self::SUCCESS;
    }

    /** قيودُ هذا التصحيح لمتجر — للعرض والعكس */
    public static function entries(int $businessId)
    {
        return JournalEntry::where('business_id', $businessId)->where('source', BoutiqueInvoiceDues::ACCRUAL)
            ->where('description', 'like', self::LABEL.'%');
    }

    /** يقرأ داخل معاملةٍ تُرجع — فلا يترك العرضُ أثرًا ولو أنشأ ما يقرؤه شيئًا كسولًا */
    private function readOnly(callable $read): mixed
    {
        DB::beginTransaction();
        try {
            if (DB::connection()->getDriverName() === 'pgsql' && DB::transactionLevel() === 1) {
                DB::statement('SET TRANSACTION READ ONLY');
            }

            return $read();
        } finally {
            DB::rollBack();
        }
    }
}
