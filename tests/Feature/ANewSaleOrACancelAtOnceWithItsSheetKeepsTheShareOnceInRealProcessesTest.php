<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\Books;
use App\Support\BoutiqueReturns;
use App\Support\Boutiques;
use App\Support\BoutiqueSaleAccrual;
use App\Support\BoutiqueSwitches;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\RacesInRealProcesses;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * `boutique_sale_accrual` مشغّلةً (في الاختبار وحده) — وكيلٌ مصنَّفٌ عمولتُه 20٪ — تسابقه عمليّتان حقيقيّتان باتّصالين منفصلين
 * من حاجزٍ زمنيّ واحد، بتأخيراتٍ بين اليدين (0 / 4 / 12 مللي) وبالترتيبين:
 *
 *   ١. بيعةٌ جديدةٌ للبوتيك نفسِه مقابل ورقة تسويةٍ تحمل بنودَه (بنودٌ سابقةٌ قُيّدت يومَ بيعها).
 *   ٢. إلغاءُ طلبٍ قُيّدت حصّتُه مقابل ورقةٍ تحمل بنده.
 *
 * بأيّ ترتيب: ميزانُ المراجعة متوازن، و4190 + 5900 = 2160 دائنًا = مجموعُ الحصص مرّةً واحدة (لا قيدَ مكرّرًا للبند ولا بندًا بلا حصّته)،
 * وقيدُ يوم بيعٍ حيٌّ واحدٌ على الأكثر لكلّ بند، وما حملته ورقةٌ لا يُقيَّد بعدها، ولا جمودَ (40P01). ويُسجَّل خليطُ النتائج (RACE_LOG).
 * (ما كان في `TwoHandsASaleAndASheetOfOneBoutiqueRecogniseTheShareOnceTest` من سباقَي البيع والإلغاء مقابل الورقة جولةٌ واحدة بلا فجوات؛ هذا يُكمله على الدرابة المشتركة.)
 */
class ANewSaleOrACancelAtOnceWithItsSheetKeepsTheShareOnceInRealProcessesTest extends TestCase
{
    use DatabaseTruncation, RacesInRealProcesses, TurnsAccountingPoliciesOn;

    private const POLICIES = [BoutiqueSwitches::SALE_ACCRUAL];

    private const SETTLE = 'try { App\Support\Boutiques::settle(App\Models\Business::findOrFail($ids["shop"]), App\Models\Boutique::findOrFail($ids["boutique"]), $ids["period"]); return "settled"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "sheet refused"; }';

    /** بيعةُ بوتيكٍ تُكتب وتُرحَّل في معاملةٍ واحدة — كما يفعل الصندوق */
    private const SELL = <<<'PHP'
Illuminate\Support\Facades\DB::transaction(function () use ($ids, $hand) {
    $o = App\Models\Order::create(['business_id' => $ids['shop'], 'branch_id' => $ids['branch'], 'number' => 'RACE-'.$hand.'-'.uniqid(), 'status' => 'مكتمل', 'is_held' => false, 'payment_method' => 'نقدي', 'payment_status' => 'مدفوع', 'subtotal' => 100, 'total' => 100, 'ordered_at' => now(), 'user_id' => $ids['owner']]);
    App\Models\OrderItem::create(['order_id' => $o->id, 'product_id' => null, 'name' => 'عطر', 'price' => 50, 'quantity' => 2, 'total' => 100, 'boutique_id' => $ids['boutique'], 'boutique_name' => 'بوتيك لمى', 'boutique_rate' => 20]);
    App\Support\Books::recordSale($o->fresh(['items.addons']));
});
return 'sold';
PHP;

    private const CANCEL = 'auth()->setUser(App\Models\User::findOrFail($ids["owner"])); try { App\Support\OrderCorrection::cancel(App\Models\Order::findOrFail($ids["order"]), "ألغاها", null, null); return "cancelled"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "cancel refused"; }';

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Boutique $lama;

    /** @var list<string> */
    private array $mix = [];

    protected function boutiquesStartUnclassified(): bool
    {
        return true;
    }

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'سباقُ البيع', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'sale@conc.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($this->owner);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true,
            'contract_ref' => 'ع 7', 'accrual_q1' => 'yes', 'accrual_q2' => 'yes', 'accrual_q3' => 'yes', 'accrual_q4' => 'yes', 'accrual_q5' => 'yes', 'accrual_q6' => 'yes',
            'returns_terms' => BoutiqueReturns::TERMS_ALL, 'returns_terms_ref' => 'ع 1']);
        AccountingPolicies::fake(array_map(fn (array $e) => ['available' => true] + $e, AccountingPolicies::REGISTRY));
        DB::table('settings')->insert(['business_id' => $this->shop->id, 'key' => AccountingPolicies::PREFIX.BoutiqueSwitches::SALE_ACCRUAL,
            'value' => now()->subMinute()->startOfSecond()->format('Y-m-d\TH:i:sP'), 'created_at' => now(), 'updated_at' => now()]);
    }

    protected function tearDown(): void
    {
        if ($this->mix !== [] && ($log = getenv('RACE_LOG'))) {
            file_put_contents($log, static::class.'::'.$this->name().' '.json_encode($this->mix, JSON_UNESCAPED_UNICODE)."\n", FILE_APPEND);
        }
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }
        parent::tearDown();
    }

    /** بيعةٌ سابقةٌ من هذه العمليّة: 100.000 بحصّة البوتيك 80.000 (العمولة 20٪ للمتجر) */
    private function sellHere(string $number): Order
    {
        DB::transaction(function () use ($number, &$order) {
            $order = Order::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'number' => $number, 'status' => 'مكتمل', 'is_held' => false, 'payment_method' => 'نقدي', 'payment_status' => 'مدفوع', 'subtotal' => 100, 'total' => 100, 'ordered_at' => now(), 'user_id' => $this->owner->id]);
            OrderItem::create(['order_id' => $order->id, 'product_id' => null, 'name' => 'عطر', 'price' => 50, 'quantity' => 2, 'total' => 100, 'boutique_id' => $this->lama->id, 'boutique_name' => 'بوتيك لمى', 'boutique_rate' => 20]);
            Books::recordSale($order->fresh(['items.addons']));
        });

        return $order;
    }

    /** @return array<string, mixed> */
    private function ids(?Order $order = null): array
    {
        return ['owner' => $this->owner->id, 'branch' => $this->branch->id, 'shop' => $this->shop->id, 'boutique' => $this->lama->id, 'order' => $order?->id, 'period' => now()->format('Y-m')];
    }

    private function net(string $code): float
    {
        foreach (Ledger::trialBalance($this->shop->id)['accounts'] as $a) {
            if ($a['code'] === $code) {
                return round($a['debit'] - $a['credit'], 3) + 0.0;
            }
        }

        return 0.0;
    }

    private function live(): int
    {
        return DB::table('journal_entries')->where('business_id', $this->shop->id)->where('source', BoutiqueSaleAccrual::SOURCE)->whereNull('reverses_id')->whereNull('reversed_at')->count();
    }

    private function assertConsistent(string $state): void
    {
        $t = Ledger::trialBalance((int) $this->shop->id);
        $this->assertTrue($t['balanced'], 'ميزانُ المراجعة مختلّ — '.$state);
        $this->assertSame(0, DB::table('journal_lines')->selectRaw('journal_entry_id')->groupBy('journal_entry_id')->havingRaw('ROUND(SUM(debit) - SUM(credit), 3) <> 0')->get()->count(), 'قيدٌ غير متوازن — '.$state);
        $this->assertEqualsWithDelta(0.0, $this->net('4190') + $this->net('5900') + $this->net('2160'), 0.0005, '4190+5900 ≠ 2160 — '.$state);
        $accruedItems = OrderItem::whereNotNull('boutique_accrued')->count();
        $this->assertLessThanOrEqual($accruedItems, $this->live(), 'قيدُ بيعٍ حيٌّ زائد على البنود المقيَّدة — '.$state);
        $this->assertSame(0, OrderItem::whereNotNull('boutique_accrual_class')->whereNull('boutique_accrued')->count(), 'ختمٌ بلا قيد — '.$state);
        // لا بندَ مقيَّدٌ له قيدُ بيعٍ حيٌّ ثانٍ — قيدٌ لكلّ بند
        $dups = DB::table('journal_lines')->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->where('journal_entries.business_id', $this->shop->id)->where('journal_entries.source', BoutiqueSaleAccrual::SOURCE)
            ->whereNull('journal_entries.reverses_id')->whereNull('journal_entries.reversed_at')->where('journal_lines.debit', '>', 0)
            ->selectRaw('journal_lines.memo, COUNT(*) c')->groupBy('journal_lines.memo')->havingRaw('COUNT(*) > 1')->count();
        $this->assertSame(0, $dups, 'بندٌ قُيّد مرّتين — '.$state);
    }

    /** @return array<string, array{0: float, 1: float}> */
    public static function gaps(): array
    {
        return ['معًا' => [0.0, 0.0], 'الثانية بعد 4 مللي' => [0.0, 0.004], 'الثانية بعد 12 مللي' => [0.0, 0.012], 'الأولى بعد 4 مللي' => [0.004, 0.0], 'الأولى بعد 12 مللي' => [0.012, 0.0],
            'الثانية بعد 30 مللي' => [0.0, 0.030], 'الثانية بعد 60 مللي' => [0.0, 0.060], 'الثانية بعد 120 مللي' => [0.0, 0.120], 'الثانية بعد 250 مللي' => [0.0, 0.250],
            'الأولى بعد 30 مللي' => [0.030, 0.0], 'الأولى بعد 60 مللي' => [0.060, 0.0], 'الأولى بعد 120 مللي' => [0.120, 0.0], 'الأولى بعد 250 مللي' => [0.250, 0.0]];
    }

    #[DataProvider('gaps')]
    public function test_a_new_sale_and_a_sheet_at_once_count_every_share_once(float $saleGap, float $sheetGap): void
    {
        $this->sellHere('PRIOR-1');   // حصّة 80.000 قُيّدت يومَ بيعها

        $outs = $this->raceInProcesses([self::SELL, self::SETTLE], $this->ids(), self::POLICIES, [$saleGap, $sheetGap]);
        $this->assertNotContains('deadlock', $outs);
        $this->assertSame('sold', $outs[0], json_encode($outs));
        $this->assertContains($outs[1], ['settled', 'sheet refused'], json_encode($outs));

        $new = OrderItem::whereHas('order', fn ($q) => $q->where('number', 'like', 'RACE-%'))->sole();
        $carried = $new->boutique_settlement_id !== null;
        $this->mix = [...$outs, $carried ? 'new item carried by the sheet' : 'new item accrued after the sheet', 'sheets='.BoutiqueSettlement::count()];
        $state = json_encode($this->mix, JSON_UNESCAPED_UNICODE);

        // في الحالين: البيعةُ الجديدة إمّا قُيّدت يومَ بيعها وحملتها الورقةُ بعد قيدها، وإمّا قُيّدت ولم تحملها (لورقةٍ تالية)، وإمّا حملتها الورقةُ ولم تُقيَّد (5900 للباقي)
        $this->assertConsistent($state);
        $total = 80.0 + 80.0;
        $this->assertEqualsWithDelta($total, -$this->net('2160'), 0.0005, 'مجموعُ الحصص مرّةً واحدة '.$state);
        $this->assertEqualsWithDelta($total, $this->net('4190') + $this->net('5900'), 0.0005, $state);

        // ثمّ ورقةٌ تالية (إن بقي شيء): الجملةُ لا تتغيّر، ولا يبقى بندٌ بلا ورقة
        try {
            Boutiques::settle($this->shop->fresh(), $this->lama->fresh(), now()->format('Y-m'));
        } catch (\Throwable) {
            // لا شيءَ باقٍ ينتظر ورقة
        }
        $this->assertConsistent('بعد الورقة التالية '.$state);
        $this->assertEqualsWithDelta($total, -$this->net('2160'), 0.0005, 'بعد الورقة التالية '.$state);
        $this->assertSame(0, OrderItem::whereNull('boutique_settlement_id')->count(), 'بندٌ بلا ورقة '.$state);
        $this->assertEqualsWithDelta($total, (float) BoutiqueSettlement::sum('net'), 0.0005, 'ما حملته الورقاتُ حصّتان '.$state);
    }

    #[DataProvider('gaps')]
    public function test_a_cancel_and_a_sheet_at_once_leave_the_share_zero_or_once(float $cancelGap, float $sheetGap): void
    {
        $order = $this->sellHere('ORD-1');
        $this->assertSame(80.0, $this->net('4190'));

        $outs = $this->raceInProcesses([self::CANCEL, self::SETTLE], $this->ids($order), self::POLICIES, [$cancelGap, $sheetGap]);
        $this->assertNotContains('deadlock', $outs);
        $this->assertContains($outs[0], ['cancelled', 'cancel refused'], json_encode($outs));
        $this->assertContains($outs[1], ['settled', 'sheet refused'], json_encode($outs));

        $sheets = BoutiqueSettlement::count();
        $this->mix = [...$outs, 'sheets='.$sheets, 'live='.$this->live()];
        $state = json_encode([...$this->mix, '4190='.$this->net('4190'), '2160='.$this->net('2160'), '5900='.$this->net('5900')], JSON_UNESCAPED_UNICODE);
        $this->assertConsistent($state);

        if ($sheets === 1) {
            // الورقةُ سبقت: حملته وقيدُه باقٍ — الإلغاءُ بعدها إشعارٌ لا يُنقص الدَّين من تلقاء نفسه
            $this->assertEqualsWithDelta(80.0, -$this->net('2160'), 0.0005, $state);
            $this->assertEqualsWithDelta(80.0, (float) BoutiqueSettlement::value('accrued_at_sale'), 0.0005, 'حملت المقيَّدَ ولم تقيّده ثانيةً '.$state);
        } else {
            // الإلغاءُ سبق: عُكس القيدُ ولا ورقة
            $this->assertSame('cancelled', $outs[0], $state);
            $this->assertEqualsWithDelta(0.0, $this->net('2160'), 0.0005, $state);
            $this->assertSame(0, $this->live(), $state);
        }
    }
}
