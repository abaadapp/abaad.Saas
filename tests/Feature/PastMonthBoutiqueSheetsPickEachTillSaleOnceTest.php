<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueReminders;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * مستحقّاتُ الصندوق المؤجّلة (حالُ الإنتاج: 11 بندَ صندوقٍ منسوبةً لبوتيكات 1/2/3 بين سبتمبر ونوفمبر بلا ورقة، صافيها 97.800).
 *
 * كلُّ المفاتيح المحاسبيّة مطفأة (حالُ الإنتاج) — وبمفتاح التقريب بندًا بندًا مرّةً أخرى، فلا يتغيّر الرقم.
 *
 *   - تظهر فيما ينتظر التسوية: جرسُ «لم تُسوَّ بعد»، وعمودُ «ينتظر ورقة» في شاشة البوتيكات لكلّ شهر، وكشفُ الشهر.
 *   - وتُصدَر الآن أوراقُ الشهور الماضية (سبتمبر، أكتوبر، نوفمبر) من بابها، فتأخذ كلَّ بندٍ مرّةً.
 *   - ولا تأخذ ما حملته ورقةٌ صادرة (ورقةُ أكتوبر لبوتيك 1 التي غطّت 10-13 → 10-26)، ولا تُصدَر ثانيةً، ولا يُدفع مرّتين.
 */
class PastMonthBoutiqueSheetsPickEachTillSaleOnceTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    /** @var array<int, Boutique> */
    private array $b = [];

    /** @var array<int, Product> */
    private array $p = [];

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-09-01 09:00:00');
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر المؤجّل', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@deferred.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        foreach ([1 => 10, 2 => 20, 3 => 10] as $n => $rate) {
            $this->b[$n] = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك '.$n, 'commission_rate' => $rate, 'active' => true]);
            $this->p[$n] = Product::create(['business_id' => $this->shop->id, 'name' => 'صنف '.$n, 'price' => 10, 'cost' => 0, 'quantity' => 500, 'alert_qty' => 0,
                'active' => true, 'published' => true, 'boutique_id' => $this->b[$n]->id]);
        }
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function sell(string $at, int $boutique, float $price): void
    {
        Carbon::setTestNow($at);
        // والصندوقُ يبيع بسعر البطاقة: يُضبط قبل البيعة
        $p = $this->p[$boutique];
        $p->update(['price' => $price]);
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $p->id, 'name' => $p->name, 'qty' => 1, 'price' => $price]],
            'payment_method' => 'نقدي',
        ])->assertOk();
    }

    private function settle(int $boutique, string $period)
    {
        return $this->post(route('admin.boutiques.settle', $this->b[$boutique]->id), ['period' => $period]);
    }

    /** @return array<int, float> «ينتظر ورقة» لكلّ بوتيك في شاشة البوتيكات لهذا الشهر (إجماليّ) */
    private function pending(string $period): array
    {
        $out = [];
        $this->get(route('admin.boutiques.index', ['period' => $period]))->assertOk()
            ->assertInertia(function (AssertableInertia $page) use (&$out) {
                foreach ($page->toArray()['props']['boutiques'] as $row) {
                    $out[(int) $row['id']] = (float) $row['pending'];
                }
            });

        return [1 => $out[$this->b[1]->id], 2 => $out[$this->b[2]->id], 3 => $out[$this->b[3]->id]];
    }

    /** @return array{0: int, 1: float} */
    private function unsettled(): array
    {
        $items = OrderItem::whereNotNull('boutique_id')->whereNull('boutique_settlement_id')->get();

        return [$items->count(), round($items->sum('total'), 3)];
    }

    /** @return array<string, array{0: bool}> */
    public static function rounding(): array
    {
        return ['main rounding (production)' => [false], 'line rounding on' => [true]];
    }

    #[DataProvider('rounding')]
    public function test_deferred_till_dues_show_as_unsettled_and_past_month_sheets_pick_each_item_once(bool $byLine): void
    {
        // ورقةُ أكتوبر الصادرة لبوتيك 1: غطّت 10-13 → 10-26
        $this->sell('2026-10-13 11:00:00', 1, 10);
        $this->sell('2026-10-26 18:00:00', 1, 10);
        Carbon::setTestNow('2026-10-26 21:00:00');
        $this->settle(1, '2026-10')->assertSessionHasNoErrors();
        $old = BoutiqueSettlement::where('business_id', $this->shop->id)->firstOrFail();
        $this->assertSame(['2026-10-13', '2026-10-26', 18.0], [Carbon::parse($old->covered_from)->toDateString(), Carbon::parse($old->covered_to)->toDateString(), (float) $old->net]);
        $oldItems = OrderItem::where('boutique_settlement_id', $old->id)->pluck('id')->all();

        // 11 بندًا بلا ورقة — صافيها 97.800
        $this->sell('2026-09-05 10:00:00', 1, 12);    // 10.800
        $this->sell('2026-09-20 10:00:00', 2, 10);    // 8.000
        $this->sell('2026-10-05 10:00:00', 2, 10);    // 8.000
        $this->sell('2026-10-28 10:00:00', 1, 8);     // 7.200 — بعد ورقة أكتوبر
        $this->sell('2026-10-29 10:00:00', 2, 10);    // 8.000
        $this->sell('2026-10-30 10:00:00', 3, 10);    // 9.000
        $this->sell('2026-11-03 10:00:00', 1, 10);    // 9.000
        $this->sell('2026-11-10 10:00:00', 1, 10);    // 9.000
        $this->sell('2026-11-12 10:00:00', 2, 6.75);  // 5.400
        $this->sell('2026-11-15 10:00:00', 3, 10);    // 9.000
        $this->sell('2026-11-25 10:00:00', 3, 16);    // 14.400

        Carbon::setTestNow('2026-12-09 10:00:00');
        if ($byLine) {
            $this->policyOn((int) $this->shop->id, BoutiqueSwitches::LINE_ROUNDING);
        }
        $this->assertSame([11, 112.75], $this->unsettled());

        // ١) تظهر فيما ينتظر التسوية
        $bell = BoutiqueReminders::bellItems((int) $this->shop->id);
        $this->assertSame(['boutique-unsettled-'.$this->b[1]->id, 'boutique-unsettled-'.$this->b[2]->id, 'boutique-unsettled-'.$this->b[3]->id], array_keys($bell));
        $this->assertStringContainsString('2026-09', $bell['boutique-unsettled-'.$this->b[1]->id]['text']);
        $this->assertSame([1 => 12.0, 2 => 10.0, 3 => 0.0], $this->pending('2026-09'));
        $this->assertSame([1 => 8.0, 2 => 20.0, 3 => 10.0], $this->pending('2026-10'), 'أكتوبر لبوتيك 1: ما بعد ورقته وحده');
        $this->assertSame([1 => 20.0, 2 => 6.75, 3 => 26.0], $this->pending('2026-11'));
        $statementNet = 0.0;
        foreach (['2026-09', '2026-10', '2026-11'] as $period) {
            foreach ([1, 2, 3] as $n) {
                $statementNet += Boutiques::statement((int) $this->shop->id, (int) $this->b[$n]->id, $period)['net'];
            }
        }
        $this->assertSame(97.8, round($statementNet, 3), 'الكشوفُ تقول 97.800 قبل الإصدار');

        // ٢) أوراقُ الشهور الماضية تُصدَر الآن من بابها
        $issued = [];
        foreach (['2026-09' => [1, 2], '2026-10' => [1, 2, 3], '2026-11' => [1, 2, 3]] as $period => $who) {
            foreach ($who as $n) {
                $this->settle($n, $period)->assertSessionHasNoErrors();
                $issued[] = BoutiqueSettlement::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
            }
        }
        $this->settle(3, '2026-09')->assertSessionHasErrors('settlement');

        $this->assertCount(8, $issued);
        $this->assertSame(97.8, round(collect($issued)->sum(fn ($s) => (float) $s->net), 3));
        $this->assertSame([10.8, 8.0, 7.2, 16.0, 9.0, 18.0, 5.4, 23.4], collect($issued)->map(fn ($s) => (float) $s->net)->all());
        $this->assertSame(11, OrderItem::whereIn('boutique_settlement_id', collect($issued)->pluck('id'))->count(), 'كلُّ بندٍ مرّةً');
        $this->assertSame([0, 0.0], $this->unsettled());

        // ٣) ورقةُ أكتوبر الجديدة لبوتيك 1 أخذت بند 10-28 وحده؛ والقديمةُ كما هي
        $octNew = $issued[2];
        $this->assertSame([7.2, 1], [(float) $octNew->net, OrderItem::where('boutique_settlement_id', $octNew->id)->count()]);
        $this->assertSame('2026-10-28', Carbon::parse($octNew->covered_from)->toDateString());
        $this->assertSame($oldItems, OrderItem::where('boutique_settlement_id', $old->id)->pluck('id')->all());
        $this->assertSame(18.0, (float) $old->fresh()->net);

        // ٤) ولا ورقةَ ثانية، ولا دفعَ مرّتين
        foreach (['2026-09' => [1, 2], '2026-10' => [1, 2, 3], '2026-11' => [1, 2, 3]] as $period => $who) {
            foreach ($who as $n) {
                $this->settle($n, $period)->assertSessionHasErrors('settlement');
            }
        }
        $this->assertSame(9, BoutiqueSettlement::where('business_id', $this->shop->id)->count());
        $this->assertSame(round(97.8 + 18.0, 3), round((float) Expense::where('business_id', $this->shop->id)->where('type', Boutiques::EXPENSE_TYPE)->sum('amount'), 3));
        $this->assertSame([], BoutiqueReminders::bellItems((int) $this->shop->id));
        $this->assertSame([1 => 0.0, 2 => 0.0, 3 => 0.0], $this->pending('2026-10'));
    }
}
