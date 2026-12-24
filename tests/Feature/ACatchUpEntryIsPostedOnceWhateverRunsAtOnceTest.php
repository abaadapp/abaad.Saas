<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderItem;
use App\Models\StockAdjustment;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * ═══ الاستدراكُ يُرحَّل مرّةً — ولو شُغّل الأمرُ بأكثرَ من يدٍ في اللحظة نفسِها ═══
 *
 * `finance:post-missing-stock-losses` و`finance:post-missing-goods-receipts` كانا يسألان «أعرفه الدفتر؟»
 * قبل قفل المتجر — والقفلُ يُؤخذ في `Ledger::post` بعدها. فتشغيلان معًا يقرآن القائمةَ نفسَها ثمّ يكتب كلٌّ
 * قيودَه: الفاقدُ مرّتين والاستلامُ مرّتين، والميزانُ متوازنٌ لا يشي. وهو صنفُ العطب الذي أُصلح في
 * `finance:post-missing-sales` (#472، `ASaleIsPostedOnceWhateverPostsItAtOnceTest`)، وعلاجُه علاجُه.
 *
 * عمليّاتٌ حقيقيّة باتّصالاتٍ مستقلّة — فيُثبَت على PostgreSQL وحدها.
 */
class ACatchUpEntryIsPostedOnceWhateverRunsAtOnceTest extends TestCase
{
    use DatabaseTruncation;
    use RacesInRealProcesses;

    private const LOSSES = 'finance:post-missing-stock-losses';

    private const RECEIPTS = 'finance:post-missing-goods-receipts';

    private Business $shop;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'متجر الاستدراك', 'type' => 'محل ورد', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    /** @return list<int> خمسةُ صفوف فاقدٍ بلا قيد: ٣ و٦ و٩ و١٢ و١٥ */
    private function losses(): array
    {
        return array_map(fn (int $i) => Expense::create([
            'business_id' => $this->shop->id, 'type' => StockAdjustment::STOCKTAKE_LOSS, 'description' => 'فاقد '.$i,
            'amount' => 3 * $i, 'method' => 'قيد داخلي', 'spent_at' => '2026-08-31',
        ])->id, range(1, 5));
    }

    /** @return list<int> أربعةُ أوامر شراءٍ استُلمت بلا قيد، قيمةُ كلٍّ منها ٣٠ */
    private function receipts(): array
    {
        $product = Product::create(['business_id' => $this->shop->id, 'name' => 'خام', 'price' => 10, 'cost' => 6, 'quantity' => 0]);

        return array_map(function (int $i) use ($product) {
            $po = PurchaseOrder::create(['business_id' => $this->shop->id, 'number' => 'PO-'.$i, 'supplier_name' => 'مورّد', 'status' => 'مستلم', 'total' => 30]);
            PurchaseOrderItem::create(['purchase_order_id' => $po->id, 'product_id' => $product->id, 'name' => 'خام', 'quantity' => 5, 'received_quantity' => 5, 'cost' => 6]);

            return $po->id;
        }, range(1, 4));
    }

    private function command(string $name): string
    {
        // يُبطّئ كلَّ قيدٍ داخل معاملته، فيتّسع ما بين السؤال والالتزام: بلا الإصلاح يسقط الاختبارُ كلَّ مرّة لا مصادفةً
        return 'App\Models\JournalEntry::creating(function () { usleep(150000); });'."\n"
            .'Illuminate\Support\Facades\Artisan::call("'.$name.'", ["--business" => $ids["shop"]]);'."\n"
            .'return "ran:".Illuminate\Support\Facades\Artisan::output();';
    }

    /** يدٌ تحمل قفلَ المتجر، تعمل عملَها، وتتمهّل قبل أن تلتزم — والأمرُ يقرأ قائمتَه في الأثناء */
    private function holding(string $work): string
    {
        return 'return Illuminate\Support\Facades\DB::transaction(function () use ($ids) {'."\n"
            .'App\Models\Business::whereKey($ids["shop"])->lockForUpdate()->first();'."\n"
            .$work."\n".'usleep(1500000); return "ran:held"; });';
    }

    /**
     * @param  list<string>  $bodies
     * @param  list<float>  $gaps
     * @return list<string>
     */
    private function race(array $bodies, array $ids = [], array $gaps = []): array
    {
        $outs = $this->raceInProcesses($bodies, ['shop' => $this->shop->id] + $ids, [], $gaps);
        foreach ($outs as $out) {
            $this->assertStringStartsWith('ran:', $out, 'يدٌ لم تُتمّ: '.$out);
        }

        return $outs;
    }

    /** @return array<int, int> عددُ القيود لكلّ صفّ */
    private function entriesOf(string $type): array
    {
        return JournalEntry::where('business_id', $this->shop->id)->where('sourceable_type', $type)
            ->selectRaw('sourceable_id, count(*) as n')->groupBy('sourceable_id')->orderBy('sourceable_id')
            ->pluck('n', 'sourceable_id')->map(fn ($n) => (int) $n)->all();
    }

    /** صافي المخزون في الدفتر (مدين − دائن) */
    private function stock(): float
    {
        return round((float) JournalLine::query()->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->where('accounts.business_id', $this->shop->id)->where('accounts.system_key', 'inventory')
            ->sum(DB::raw('journal_lines.debit - journal_lines.credit')), 3);
    }

    public function test_four_runs_at_once_post_each_loss_once(): void
    {
        $ids = $this->losses();
        $outs = $this->race(array_fill(0, 4, $this->command(self::LOSSES)));

        $this->assertSame(array_fill_keys($ids, 1), $this->entriesOf(Expense::class));
        $this->assertSame(-45.0, $this->stock());
        // وما رحّلته يدٌ لا تعدّه الأخرى: مجموعُ ما قيل «رُحّل» خمسةٌ لا عشرون
        preg_match_all('/رُحّل (\d+) صفًّا/u', implode("\n", $outs), $said);
        $this->assertSame(5, array_sum(array_map('intval', $said[1])));
    }

    public function test_four_runs_at_once_post_each_receipt_once(): void
    {
        $ids = $this->receipts();
        $outs = $this->race(array_fill(0, 4, $this->command(self::RECEIPTS)));

        $this->assertSame(array_fill_keys($ids, 1), $this->entriesOf(PurchaseOrder::class));
        $this->assertSame(120.0, $this->stock());
        preg_match_all('/رُحّل (\d+) أمرًا/u', implode("\n", $outs), $said);
        $this->assertSame(4, array_sum(array_map('intval', $said[1])));
    }

    /** وصفٌّ حُذف وآخرُ عُدّل مبلغُه بعد أن قُرئت القائمة: المحذوفُ لا يُرحَّل، والمعدَّلُ يُرحَّل كما هو الآن */
    public function test_a_loss_deleted_or_changed_while_the_command_waits_is_read_again(): void
    {
        [$gone, $changed] = $ids = $this->losses();
        $outs = $this->race([
            $this->holding('Illuminate\Support\Facades\DB::table("expenses")->where("id", $ids["gone"])->update(["deleted_at" => now()]);'
                .'Illuminate\Support\Facades\DB::table("expenses")->where("id", $ids["changed"])->update(["amount" => 7]);'),
            $this->command(self::LOSSES),
        ], ['gone' => $gone, 'changed' => $changed], [0.0, 0.6]);

        $this->assertStringContainsString('5 صفًّا', $outs[1], 'الضابط: الصفّان في قائمة الأمر');
        $this->assertSame(array_fill_keys(array_slice($ids, 1), 1), $this->entriesOf(Expense::class));
        $this->assertSame(-43.0, $this->stock());
    }

    /** وأمرٌ قُيّد بعضُه من بابٍ آخر بعد أن قُرئت القائمة: يُستدرك الباقي وحدَه */
    public function test_a_receipt_partly_posted_while_the_command_waits_gets_only_the_rest(): void
    {
        [$partly] = $this->receipts();
        $outs = $this->race([
            $this->holding('App\Support\Ledger::post($ids["shop"], "باب آخر", [["account" => "inventory", "debit" => 20.0], ["account" => "goods_received_not_invoiced", "credit" => 20.0]], now(), "x", null, null, App\Models\PurchaseOrder::find($ids["po"]));'),
            $this->command(self::RECEIPTS),
        ], ['po' => $partly], [0.0, 0.6]);

        $this->assertStringContainsString('4 أمرًا بـ120.000', $outs[1], 'الضابط: قرأ الأمرُ قائمتَه قبل التزام اليد الأخرى');
        $this->assertSame(120.0, $this->stock());
        $this->assertStringContainsString('رُحّل 4 أمرًا بـ100.000', $outs[1]);
    }
}
