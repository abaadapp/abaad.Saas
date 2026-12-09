<?php

namespace App\Console\Commands;

use App\Exceptions\ClosedPeriod;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Business;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Support\BooksPeriod;
use App\Support\BoutiqueInvoiceDues;
use App\Support\Ledger;
use App\Support\Profitability;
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
        {--reason= : سببُ التصحيح ومرجعُ اعتماده — إلزاميّ مع --apply}';

    protected $description = 'تصحيح تاريخي (عرض افتراضيًّا): مستحق البوتيك الناقص على فواتير العملاء اليدوية';

    /** وصفُ القيد المصحِّح — ومصدرُه مصدرُ الاعتراف نفسُه ليعكسه الردُّ من حسابه */
    public const LABEL = 'تصحيح مستحقّ بوتيك تاريخيّ';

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

                $lines[] = [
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

        return compact('lines', 'skipped', 'blockers', 'total', 'payable', 'profit', 'boutiques', 'token');
    }

    /** @param  array<string, mixed>  $plan */
    private function show(array $plan): void
    {
        $this->info('خطّةُ تصحيح مستحقّ البوتيك على فواتير العملاء اليدويّة');
        $this->line('النسبةُ والقاعدةُ من بطاقة البوتيك اليوم (كما يكتبها الإصدار) — راجع النسبة في كلّ سطر.');

        foreach (collect($plan['lines'])->groupBy('invoice') as $number => $rows) {
            $this->newLine();
            $this->line("فاتورة {$number} — صدرت {$rows[0]['issued_at']} — يومُ القيد {$rows[0]['entry_date']}");
            foreach ($rows as $l) {
                $this->line(sprintf('  بند %d · %s · %s · %s × %s · نسبة %s%% · إجماليّ %s · عمولة %s · للبوتيك %s',
                    $l['item_id'], $l['boutique'], $l['name'], $l['quantity'], number_format($l['unit_price'], 3), $l['rate'],
                    number_format($l['gross'], 3), number_format($l['commission'], 3), number_format($l['net'], 3)));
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

        foreach ($plan['blockers'] as $b) {
            $this->error('مانع: '.$b);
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
