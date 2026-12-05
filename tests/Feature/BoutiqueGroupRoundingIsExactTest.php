<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Order;
use App\Models\User;
use App\Support\BoutiqueMoney;
use App\Support\Boutiques;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * قاعدةُ main (جمعُ الصنف ثمّ تقريبُه) بلا كسرٍ عائم: ٧ بنودٍ بسعر ١٫٠٠٥ وعمولة ١٠٪ = ٧٫٠٣٥ × ١٠٪ = ٠٫٧٠٣٥
 * فالنصفُ إلى أعلى ٠٫٧٠٤ — والعائمُ كان يقول ٠٫٧٠٣ (٧٫٠٣٥×١٠÷١٠٠ = ٠٫٧٠٣٤٩٩٩…).
 * والدفترُ = الورقةُ بالبيسة.
 */
class BoutiqueGroupRoundingIsExactTest extends TestCase
{
    use RefreshDatabase;

    private const PERIOD = '2027-02';

    private Business $shop;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@r.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array{0: Boutique, 1: int} */
    private function sevenItems(float $unit, float $rate, int $count = 7): array
    {
        $b = Boutique::create(['business_id' => $this->shop->id, 'name' => 'ب', 'commission_rate' => $rate, 'active' => true]);
        $order = Order::create(['business_id' => $this->shop->id, 'number' => 'R-1', 'status' => 'مكتمل', 'is_held' => false, 'subtotal' => 0, 'total' => 0, 'ordered_at' => now()]);
        $rows = [];
        for ($i = 0; $i < $count; $i++) {
            $rows[] = ['order_id' => $order->id, 'name' => 'ص', 'price' => $unit, 'quantity' => 1, 'total' => $unit, 'boutique_id' => $b->id, 'boutique_rate' => $rate, 'created_at' => now(), 'updated_at' => now()];
        }
        DB::table('order_items')->insert($rows);

        return [$b, $count];
    }

    public function test_the_grouped_rule_rounds_a_half_baisa_up_not_down(): void
    {
        [$b] = $this->sevenItems(1.005, 10);

        $s = Boutiques::statement($this->shop->id, $b->id, self::PERIOD, false);

        $this->assertSame(7.035, $s['gross']);
        $this->assertSame(0.704, $s['commission']);
        $this->assertSame(6.331, $s['net']);
    }

    public function test_the_sheet_and_the_book_equal_to_the_baisa(): void
    {
        [$b] = $this->sevenItems(1.005, 10);

        $sheet = Boutiques::settle($this->shop->fresh(), $b, self::PERIOD);

        $this->assertSame(6.331, round((float) $sheet->net, 3));
        $booked = (float) DB::table('journal_lines as l')->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')->join('accounts as a', 'a.id', '=', 'l.account_id')
            ->where('a.system_key', 'boutique_payable')->where('e.sourceable_id', $sheet->id)
            ->selectRaw('coalesce(sum(l.credit - l.debit), 0) as v')->value('v');
        $this->assertSame(6.331, round($booked, 3));
    }

    public function test_the_per_line_rule_is_exact_per_item(): void
    {
        // قاعدةُ التقريب على البند: ٧ × (١٫٠٠٥ ← عمولة ٠٫١٠١) = ٠٫٧٠٧ وصافٍ ٦٫٣٢٨
        $one = BoutiqueMoney::split(1005, 1000);
        $this->assertSame([101, 904], [$one['commission'], $one['net']]);
        $this->assertSame([707, 6328], [7 * $one['commission'], 7 * $one['net']]);
    }

    /** قاعدةُ main القديمةُ بالعائم — مرجعُ المقارنة وحده */
    private static function oldFloat(float $gross, float $rate): float
    {
        return round($gross * $rate / 100, 3);
    }

    /**
     * الجديدُ = الصحيحُ تمامًا في كلّ حالة، والقديمُ يطابقه إلّا عند نصفِ بيسةٍ بالتمام (وهناك يقع تحته بيسة).
     */
    public function test_old_and_new_differ_only_at_exact_half_baisa_ties(): void
    {
        $rates = [1, 2, 2.5, 5, 7, 7.5, 10, 12, 12.5, 15, 17.5, 20, 22.5, 25, 30, 33, 33.33, 35, 45, 50, 70, 75, 100];
        $ties = $diffs = 0;
        foreach ($rates as $rate) {
            $rh = (int) round($rate * 100);
            for ($g = 0; $g <= 30000; $g++) {
                $exact = intdiv($g * $rh + 5000, 10000) / 1000;
                $new = BoutiqueMoney::groupCommission($g / 1000, $rate);
                $this->assertEqualsWithDelta($exact, $new, 1e-9, "{$g} × {$rate}");
                $tie = ($g * $rh) % 10000 === 5000;
                $ties += $tie ? 1 : 0;
                if (abs(self::oldFloat($g / 1000, $rate) - $new) > 1e-9) {
                    $diffs++;
                    $this->assertTrue($tie, "اختلافٌ خارج نصف البيسة: {$g} × {$rate}");
                    $this->assertEqualsWithDelta(self::oldFloat($g / 1000, $rate) + 0.001, $new, 1e-9);
                }
            }
        }
        $this->assertGreaterThan(0, $diffs);
        $this->assertLessThanOrEqual($ties, $diffs);
    }

    /** لا ضربَ عائمٌ لمالٍ في حسابات البوتيك — القاعدةُ بالبيسات الصحيحة وحدها */
    public function test_no_float_multiplication_of_boutique_money_remains(): void
    {
        foreach (glob(base_path('app/Support/Boutique*.php')) as $file) {
            $this->assertDoesNotMatchRegularExpression('/round\(\s*\$[a-zA-Z_\[\]\'>-]*gross\s*\*\s*\$[a-zA-Z_\[\]\'>-]*rate\s*\/\s*100/', file_get_contents($file), basename($file));
        }
    }
}
