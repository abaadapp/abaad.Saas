<?php

namespace App\Console\Commands;

use App\Models\CustomerInvoice;
use App\Models\StockCount;
use App\Support\AccountingPolicies;
use App\Support\InvoiceStock;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * ═══ مطابقةٌ للقراءة وحدها بعد تشغيل `invoice_stock` (#392) ═══
 *
 * لا يكتب شيئًا: استعلاماتُ SELECT فقط. يطبع لكلّ فحصٍ ما وجد، ويخرج بـ1 إن وجد ما يستحقّ النظر:
 *  - `leak`       فاتورةٌ صدرت بعد التشغيل بلا طلب ولا حركةَ مخزون ولا إعفاء (خرجت بضاعتُها بلا خصم).
 *  - `cost-twice` فاتورةٌ لها أكثرُ من قيد تكلفةٍ حيّ.
 *  - `books`      صنفٌ مجموعُ فروعه لا يساوي كمّيّتَه.
 *  - `coverage`   إعفاءٌ يفوق ما غطّاه سطرُ جردٍ، أو مجموعُ إعفاءاته لا يطابق عدّاده.
 *  - `pending`    مسوّداتٌ قديمةٌ تنتظر قرارَ مخزونٍ عند إصدارها (معلومةٌ لا خطأ).
 */
class InvoiceStockReconcile extends Command
{
    protected $signature = 'stock:invoice-reconcile {business : معرّف المتجر}';

    protected $description = 'يقرأ ولا يكتب: فواتيرُ خرجت بلا خصم، وتكلفةٌ مكرّرة، وفروعٌ لا تطابق الإجمالي، وإعفاءاتٌ فوق التغطية';

    public function handle(): int
    {
        $bid = (int) $this->argument('business');
        $found = 0;

        $since = AccountingPolicies::since($bid, InvoiceStock::KEY);
        if ($since === null) {
            $this->info('السياسة مطفأة لهذا المتجر — لا مطابقة للفواتير.');
        } else {
            $leaks = CustomerInvoice::where('business_id', $bid)->where('status', CustomerInvoice::ISSUED)
                ->where('issued_by_at', '>=', $since)
                ->whereNotExists(fn ($q) => $q->from('inventory_movements')->whereColumn('inventory_movements.source_id', 'customer_invoices.id')->where('inventory_movements.source_type', InvoiceStock::SOURCE))
                ->whereNotExists(fn ($q) => $q->from('customer_invoice_stock_exemptions')->whereColumn('customer_invoice_stock_exemptions.customer_invoice_id', 'customer_invoices.id'))
                ->get()->filter(fn ($i) => ! $i->coversOrders() && InvoiceStock::lines($i) !== []);
            $found += $this->report('leak', $leaks->map(fn ($i) => $i->number.' (#'.$i->id.')')->all());
        }

        $twice = DB::table('journal_entries')->where('business_id', $bid)->where('source', InvoiceStock::COST)->whereNull('reverses_id')->whereNull('reversed_at')
            ->where('sourceable_type', CustomerInvoice::class)->select('sourceable_id', DB::raw('count(*) as n'))->groupBy('sourceable_id')->havingRaw('count(*) > 1')->pluck('n', 'sourceable_id');
        $found += $this->report('cost-twice', $twice->map(fn ($n, $id) => "#$id ×$n")->values()->all());

        $books = DB::table('products')->join('branch_stocks', 'branch_stocks.product_id', '=', 'products.id')->where('products.business_id', $bid)
            ->groupBy('products.id', 'products.quantity')->havingRaw('SUM(branch_stocks.quantity) <> products.quantity')
            ->select('products.id', 'products.quantity', DB::raw('SUM(branch_stocks.quantity) as branches'))->get();
        $found += $this->report('books', $books->map(fn ($r) => "#$r->id كمّيّة $r->quantity ≠ فروع $r->branches")->all());

        $bad = [];
        foreach (DB::table('stock_count_lines')->join('stock_counts', 'stock_counts.id', '=', 'stock_count_lines.stock_count_id')->where('stock_counts.business_id', $bid)
            ->get(['stock_count_lines.id', 'stock_count_lines.covered_qty', 'stock_count_lines.exempted_qty']) as $l) {
            $sum = (int) DB::table('customer_invoice_stock_exemptions')->where('stock_count_line_id', $l->id)->sum('quantity');
            if ($l->exempted_qty > $l->covered_qty || $sum !== (int) $l->exempted_qty) {
                $bad[] = "سطر #$l->id تغطية $l->covered_qty إعفاء $l->exempted_qty مجموع الصفوف $sum";
            }
        }
        $found += $this->report('coverage', $bad);

        $pending = 0;
        foreach (StockCount::where('business_id', $bid)->whereNotNull('activated_at')->whereNull('retired_at')->get() as $c) {
            $pending += CustomerInvoice::where('business_id', $bid)->where('status', CustomerInvoice::DRAFT)->where('created_at', '<', $c->started_at)
                ->where(fn ($q) => $c->branch_id === null ? $q : $q->where('branch_id', $c->branch_id))->count();
        }
        $this->line("pending: $pending مسوّدة قديمة بانتظار قرار المخزون عند إصدارها");

        return $found > 0 ? self::FAILURE : self::SUCCESS;
    }

    /** @param list<string> $rows */
    private function report(string $check, array $rows): int
    {
        $this->line($check.': '.count($rows));
        foreach (array_slice($rows, 0, 10) as $r) {
            $this->line('  - '.$r);
        }

        return count($rows);
    }
}
