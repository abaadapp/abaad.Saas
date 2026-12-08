<?php

namespace App\Console\Commands;

use App\Models\CustomerPaymentLink;
use App\Models\Order;
use App\Models\StorePaymentIntent;
use App\Support\Books;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * ═══ تدقيقٌ للقراءة وحدها: ما مضى من مالٍ بلا قيد، أو كُتب نصفُه، أو مرّتين ═══
 *
 * شرطُ المالك: لا يُمسّ تاريخٌ ولا رصيد. فهذا يقرأ ولا يكتب — في معاملةٍ للقراءة وحدها على
 * PostgreSQL (`PrintingAudit::readOnly`: الكتابةُ تُرفض من القاعدة نفسِها، ومهلةٌ لكلّ استعلام)،
 * و`query_only` على SQLite — ولا يكتب في الكاش ولا في السجلّ. يطبع لكلّ فحصٍ عددَه لكلّ متجر
 * وأقدمَه وأمثلةً بأرقامها. والعلاجُ لا يقع هنا: يُقرَّر لكلّ فحصٍ بيد صاحبه بعد قراءة نتيجته
 * (`MONEY-ONCE-AUDIT.md` §F).
 *
 * الفحوص (أصلُها S1–S6 في `LEDGER-INTEGRITY-STUDY.md` §6):
 *  - `accounts`  حسابُ نظامٍ يردّ الترحيل: مغلق، أو له فروع (S1).
 *  - `no-entry`  بيعةٌ قائمةٌ بقيمة ولا قيدَ لها (S2).
 *  - `twice`     بيعةٌ لها قيدا بيعٍ حيّان (S3).
 *  - `unbalanced` قيدٌ مدينُه لا يساوي دائنَه بالبيسة.
 *  - `paid-no-order` دفعةُ موقعٍ قُبضت ولا طلبَ لها ولا ردّ (S5).
 *  - `link-no-collection` رابطُ دفعٍ حيٌّ مدفوعٌ ولا تحصيلَ له.
 *  - `coupon-count` كوبونٌ عدّادُه غيرُ عددِ استعمالاته المكتوبة.
 *  - `movement-twice` حركتا نقدٍ بمعرّف المتصفّح نفسِه (S6).
 *
 * لا يُشغَّل على الإنتاج إلّا بقرار المالك.
 */
class MoneyOnceAudit extends Command
{
    protected $signature = 'finance:money-once-audit
        {--business= : متجرٌ واحد}
        {--sample=10 : أمثلةٌ لكلّ متجر}';

    protected $description = 'يقرأ ولا يكتب: بيعاتٌ بلا قيد، وقيودٌ مكرّرةٌ أو غيرُ متوازنة، ودفعاتٌ وروابطُ بلا طلبٍ أو تحصيل، وكوبوناتٌ وحركاتٌ مكرّرة';

    public function handle(): int
    {
        $business = $this->option('business') !== null ? (int) $this->option('business') : null;
        $sample = max(1, min(50, (int) $this->option('sample')));

        $found = PrintingAudit::readOnly(fn () => self::collect($business, $sample));

        $total = 0;
        foreach ($found as $check => $rows) {
            $this->line("— {$check}: ".(count($rows) === 0 ? 'لا شيء' : count($rows).' متجر'));
            foreach ($rows as $row) {
                $total += (int) $row['count'];
                $this->line(sprintf('   متجر %d: %d%s%s', $row['business_id'], $row['count'],
                    isset($row['oldest']) ? ' — أقدمها '.$row['oldest'] : '',
                    $row['sample'] === [] ? '' : ' — '.implode('، ', $row['sample'])));
            }
        }

        $this->info($total === 0 ? 'لا شيءَ يُصلَح' : "{$total} حالةً — لم يُكتب شيء؛ العلاجُ بقرارٍ لكلّ فحص");

        return self::SUCCESS;
    }

    /**
     * @return array<string, list<array{business_id: int, count: int, oldest?: string|null, sample: list<string>}>>
     */
    public static function collect(?int $business, int $sample = 10): array
    {
        $shop = fn ($q, string $column = 'business_id') => $business === null ? $q : $q->where($column, $business);
        $group = function ($rows, string $label, ?string $at = null) use ($sample): array {
            return collect($rows)->groupBy('business_id')->map(fn ($g, $bid) => array_filter([
                'business_id' => (int) $bid,
                'count' => $g->count(),
                'oldest' => $at === null ? null : (string) $g->min($at),
                'sample' => $g->take($sample)->map(fn ($r) => (string) $r->{$label})->values()->all(),
            ], fn ($v) => $v !== null))->values()->all();
        };

        $sales = $shop(DB::table('orders as o'), 'o.business_id')
            ->where('o.is_held', false)->where('o.status', '!=', Order::CANCELLED)->where('o.total', '>', 0);

        return [
            'accounts' => $group($shop(DB::table('accounts as a'), 'a.business_id')
                ->whereNotNull('a.system_key')
                ->where(fn ($q) => $q->where('a.active', false)
                    ->orWhereExists(fn ($c) => $c->from('accounts as c')->whereColumn('c.parent_id', 'a.id')))
                ->orderBy('a.id')->get(['a.business_id', 'a.code']), 'code'),

            'no-entry' => $group((clone $sales)
                ->whereNotExists(fn ($e) => $e->from('journal_entries as je')
                    ->where('je.sourceable_type', Order::class)->whereColumn('je.sourceable_id', 'o.id'))
                ->orderBy('o.ordered_at')->get(['o.business_id', 'o.number', 'o.ordered_at']), 'number', 'ordered_at'),

            'twice' => $group($shop(DB::table('journal_entries as je'), 'je.business_id')
                ->join('orders as o', 'o.id', '=', 'je.sourceable_id')
                ->where('je.sourceable_type', Order::class)->where('je.source', Books::SALE)
                ->whereNull('je.reversed_at')->whereNull('je.reverses_id')
                ->groupBy('je.business_id', 'o.number')->havingRaw('count(*) > 1')
                ->orderBy('o.number')->get(['je.business_id', 'o.number']), 'number'),

            'unbalanced' => $group($shop(DB::table('journal_entries as je'), 'je.business_id')
                ->join('journal_lines as l', 'l.journal_entry_id', '=', 'je.id')
                ->groupBy('je.business_id', 'je.id', 'je.number', 'je.entry_date')
                ->havingRaw('round(sum(l.debit) - sum(l.credit), 3) <> 0')
                ->orderBy('je.entry_date')->get(['je.business_id', 'je.number', 'je.entry_date']), 'number', 'entry_date'),

            'paid-no-order' => $group($shop(DB::table('store_payment_intents'))
                ->where('status', StorePaymentIntent::PAID)->whereNull('order_id')->whereNull('refund_status')
                ->orderBy('paid_at')->get(['business_id', 'reference', 'paid_at', 'amount']), 'reference', 'paid_at'),

            'link-no-collection' => $group($shop(DB::table('customer_payment_links'))
                ->where('status', CustomerPaymentLink::PAID)->where('is_live', true)->whereNull('customer_payment_id')
                ->orderBy('id')->get(['business_id', 'reference', 'updated_at']), 'reference', 'updated_at'),

            'coupon-count' => $group($shop(DB::table('coupons as c'), 'c.business_id')
                ->whereRaw('c.used_count <> (select count(*) from coupon_redemptions r where r.coupon_id = c.id and r.order_id is not null)')
                ->orderBy('c.id')->get(['c.business_id', 'c.code']), 'code'),

            'movement-twice' => $group($shop(DB::table('transactions'))
                ->whereNotNull('client_uuid')->whereNull('deleted_at')
                ->groupBy('business_id', 'client_uuid')->havingRaw('count(*) > 1')
                ->orderBy('client_uuid')->get(['business_id', 'client_uuid']), 'client_uuid'),
        ];
    }
}
