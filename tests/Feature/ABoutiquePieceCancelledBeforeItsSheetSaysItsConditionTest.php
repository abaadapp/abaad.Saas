<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\BoutiqueReturn;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueDues;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use App\Support\OrderStatus;
use App\Support\OrderTransition;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * حالُ قطعة البوتيك عند إلغاء طلبها — مخزونٌ وحدَه، والمالُ كما هو اليوم.
 *
 * ═══ ما يُحرس ═══
 *
 *   - قطعةٌ منفردةٌ لم تحملها ورقة: السليمةُ تعود إلى الرفّ، والتالفةُ والتي لم تعد
 *     لا تدخله (`BoutiqueReturns::onCancelBeforeSheet`). وكلُّ رصيدٍ في الدفتر —
 *     الذمم والمبيعات والضريبة و2160 و1370 والتكلفة — كما يكتبه الإلغاءُ بلا سؤال.
 *   - وما لم يُسأل عنه سليمٌ: لوحةُ التجهيز وحذفُ البيعة كما كانا.
 *   - قطعةُ المكوّن «تالفة»: خارجَ الرفّ، وقيدُها قيدُ «لم تعد» حرفًا (`BoutiqueDues::DAMAGED`).
 *     والمحاسبُ قد يغيّر المعالجة لاحقًا — هذا الحارسُ يحرس اليوم.
 *   - الإلغاءُ الثاني لا يكتب شيئًا.
 */
class ABoutiquePieceCancelledBeforeItsSheetSaysItsConditionTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Branch $main;

    private Boutique $lama;

    private Product $perfume;

    private Product $silver;

    private Product $bouquet;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->app->setLocale('ar');

        foreach (array_keys((array) config('storefront')) as $key) {
            if (str_starts_with($key, 'ribbon_') && str_ends_with($key, '_businesses')) {
                config(['storefront.'.$key => []]);
            }
        }

        $this->shop = Business::create([
            'name' => 'متجر الحال', 'type' => 'محل ورد', 'status' => 'نشط', 'tier' => 'gold',
            'boutiques_enabled' => true, 'boutique_components_enabled' => true,
        ]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->main = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        // والضريبةُ مفتوحةٌ ليُرى أنّ 2300 لا يتحرّك بالحال
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '1']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_rate', 'value' => '5']);

        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'cond@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($this->owner);

        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->perfume = $this->product('عطر لمى', 50, $this->lama->id);
        $this->silver = $this->product('قطعة فضّة', 7, $this->lama->id);
        $this->bouquet = $this->product('باقة الفضّتين', 25);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bouquet->id, 'component_product_id' => $this->silver->id, 'quantity' => 2, 'wastage_percent' => 0]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══════════ أدوات ═══════════ */

    private function product(string $name, float $price, ?int $boutique = null): Product
    {
        $product = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 0,
            'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->main->id, 'product_id' => $product->id, 'quantity' => 50]);

        return $product;
    }

    private function sell(Product $product, int $qty): Order
    {
        $this->withSession(['current_branch' => $this->main->id])->postJson('/pos/checkout', [
            'items' => [['id' => $product->id, 'name' => $product->name, 'qty' => $qty, 'price' => (float) $product->price]],
            'payment_method' => 'نقدي',
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function line(Order $order): OrderItem
    {
        return OrderItem::where('order_id', $order->id)->firstOrFail();
    }

    private function shelf(Product $p): array
    {
        return [(int) $p->fresh()->quantity, (int) BranchStock::where('branch_id', $this->main->id)->where('product_id', $p->id)->value('quantity')];
    }

    /** كلُّ رصيدٍ يُسأل عنه، وعددُ القيود */
    private function books(): array
    {
        $b = fn (string $k) => Ledger::balance($this->shop->id, $k);

        return [
            'receivable' => $b('receivable'), 'sales' => $b('sales'), 'net_revenue' => Ledger::netRevenue($this->shop->id),
            'tax_payable' => $b('tax_payable'), 'boutique_payable' => $b('boutique_payable'),
            'boutique_receivable' => $b('boutique_receivable'), 'cogs' => $b('cogs'), 'other_expenses' => $b('other_expenses'),
            'entries' => JournalEntry::where('business_id', $this->shop->id)->count(),
        ];
    }

    /** أثرُ إلغاءٍ على الدفتر: ما بعده ناقصًا ما قبله */
    private function delta(array $before, array $after): array
    {
        return array_map(fn ($k) => round($after[$k] - $before[$k], 3), array_combine(array_keys($before), array_keys($before)));
    }

    /** أثرُ إلغاء طلبٍ جديدٍ بلا سؤال — كما اليوم */
    private function todayDelta(Product $product, int $qty): array
    {
        $order = $this->sell($product, $qty);
        $before = $this->books();
        OrderCorrection::cancel($order->fresh(), 'أُلغي');

        return $this->delta($before, $this->books());
    }

    /* ═══════════ القطعةُ المنفردة قبل ورقتها ═══════════ */

    /** @return array<string, array{array<string, int>, int}> */
    public static function conditions(): array
    {
        return [
            'كلّها سليمة' => [['sellable' => 3], 0],
            'تالفة' => [['damaged' => 2], 2],
            'لم تعد' => [['lost' => 3], 3],
            'سليمة وتالفة ولم تعد' => [['sellable' => 1, 'damaged' => 1, 'lost' => 1], 2],
            'التالف وحده والباقي سليم' => [['damaged' => 1], 1],
        ];
    }

    /** @param  array<string, int>  $answer */
    #[DataProvider('conditions')]
    public function test_only_sound_pieces_go_back_on_the_shelf_and_the_money_is_as_today(array $answer, int $off): void
    {
        $today = $this->todayDelta($this->perfume, 3);
        $this->assertSame([50, 50], $this->shelf($this->perfume), 'الإلغاءُ بلا سؤال يردّ كلَّ القطع');

        $order = $this->sell($this->perfume, 3);
        $before = $this->books();
        OrderCorrection::cancel($order->fresh(), 'أُلغي', null, [$this->line($order)->id => $answer]);

        $this->assertSame(OrderStatus::CANCELLED, $order->fresh()->status);
        $this->assertSame([50 - $off, 50 - $off], $this->shelf($this->perfume), 'ما تلف أو لم يعد لا يدخل الرفّ القابل للبيع');
        $this->assertSame($today, $this->delta($before, $this->books()), 'كلُّ رصيدٍ وعددُ القيود كالإلغاء اليوم');
        $this->assertNotEquals(0.0, $today['tax_payable'], 'الضريبةُ مقيَّدةٌ فعلًا — المقارنةُ ليست بين صفرين');
        $this->assertCount(0, BoutiqueReturn::all(), 'لا ورقةَ فلا إشعار');
    }

    public function test_damaged_and_lost_are_named_on_the_stock_movement_that_takes_them_off(): void
    {
        $order = $this->sell($this->perfume, 3);
        OrderCorrection::cancel($order->fresh(), 'أُلغي', null, [$this->line($order)->id => ['damaged' => 1, 'lost' => 1]]);

        $notes = InventoryMovement::where('product_id', $this->perfume->id)->where('quantity', '-1')->pluck('note')->all();
        $this->assertCount(2, $notes);
        $this->assertStringContainsString('مرتجع بوتيك تالف', implode('|', $notes));
        $this->assertStringContainsString('مرتجع بوتيك لم يعد', implode('|', $notes));
    }

    public function test_more_than_were_sold_is_refused_and_nothing_moves(): void
    {
        $order = $this->sell($this->perfume, 2);
        $before = $this->books();

        try {
            OrderCorrection::cancel($order->fresh(), 'خطأ', null, [$this->line($order)->id => ['damaged' => 2, 'lost' => 1]]);
            $this->fail('قُبل ثلاثٌ من اثنتين');
        } catch (ValidationException) {
        }

        $this->assertNotSame(OrderStatus::CANCELLED, $order->fresh()->status);
        $this->assertSame([48, 48], $this->shelf($this->perfume));
        $this->assertSame($before, $this->books());
    }

    public function test_a_second_cancel_writes_nothing(): void
    {
        $order = $this->sell($this->perfume, 3);
        $answer = [$this->line($order)->id => ['damaged' => 1]];
        OrderCorrection::cancel($order->fresh(), 'أُلغي', null, $answer);
        $books = $this->books();
        $moves = InventoryMovement::count();

        OrderCorrection::cancel($order->fresh(), 'مرّة ثانية', null, $answer);
        OrderCorrection::cancel(Order::find($order->id), 'وثالثة', null, [$this->line($order)->id => ['lost' => 3]]);

        $this->assertSame([49, 49], $this->shelf($this->perfume));
        $this->assertSame($books, $this->books());
        $this->assertSame($moves, InventoryMovement::count());
    }

    public function test_the_order_screen_sends_the_condition_and_it_is_kept(): void
    {
        $order = $this->sell($this->perfume, 3);
        DB::table('orders')->where('id', $order->id)->update(['status' => OrderStatus::PREPARING]);

        $this->post(route('admin.orders.status', $order->number), [
            'status' => OrderStatus::CANCELLED,
            'lines' => [$this->line($order)->id => ['sellable' => 1, 'damaged' => 1, 'lost' => 1]],
        ])->assertSessionHasNoErrors();

        $this->assertSame(OrderStatus::CANCELLED, $order->fresh()->status);
        $this->assertSame([48, 48], $this->shelf($this->perfume));
    }

    public function test_the_screen_is_asked_about_unsettled_pieces_until_the_order_is_cancelled(): void
    {
        $order = $this->sell($this->perfume, 2);
        $this->withoutVite();

        $this->get(route('admin.orders.show', $order->number))->assertOk()
            ->assertInertia(fn ($page) => $page->where('boutiqueReturns.unsettled.0.id', $this->line($order)->id)
                ->where('boutiqueReturns.unsettled.0.quantity', 2)
                ->where('boutiqueReturns.lines', []));

        OrderCorrection::cancel($order->fresh(), 'أُلغي');

        $this->get(route('admin.orders.show', $order->number))->assertOk()
            ->assertInertia(fn ($page) => $page->where('boutiqueReturns.unsettled', []));
    }

    public function test_a_door_that_does_not_ask_returns_every_piece_as_today(): void
    {
        $order = $this->sell($this->perfume, 3);
        DB::table('orders')->where('id', $order->id)->update(['status' => OrderStatus::PREPARING]);

        $from = null;
        $this->assertNull(OrderTransition::apply($order->fresh(), OrderStatus::CANCELLED, $from));

        $this->assertSame([50, 50], $this->shelf($this->perfume));
    }

    /* ═══════════ قطعةُ المكوّن: «تالفة» ═══════════ */

    /** مستحقُّ مكوّنات البوتيك لا يُحسب بعد في متجرٍ يحتسب الضريبة — فالباقةُ بلا ضريبة */
    private function noVat(): void
    {
        Setting::where('business_id', $this->shop->id)->where('key', 'vat_enabled')->update(['value' => '0']);
    }

    private function piece(Order $order): int
    {
        return collect(BoutiqueDues::piecesOf($order))->firstWhere('product', $this->silver->name)['id'];
    }

    /** أثرُ إلغاء باقةٍ جديدة بجواب المكوّن */
    private function componentDelta(array $answer): array
    {
        $order = $this->sell($this->bouquet, 1);
        $before = $this->books();
        $shelf = $this->shelf($this->silver);
        OrderCorrection::cancel($order->fresh(), 'أُلغي', [$this->piece($order) => $answer]);

        return [$this->delta($before, $this->books()), array_map(fn ($a, $b) => $a - $b, $this->shelf($this->silver), $shelf), $order];
    }

    public function test_a_damaged_component_stays_off_the_shelf_and_is_booked_exactly_like_one_that_did_not_return(): void
    {
        $this->noVat();
        [$lost, $lostShelf] = $this->componentDelta(['lost' => 2]);
        [$damaged, $damagedShelf, $order] = $this->componentDelta(['damaged' => 2]);

        $this->assertSame([0, 0], $damagedShelf, 'التالفُ لا يعود إلى الرفّ');
        $this->assertSame($lostShelf, $damagedShelf);
        $this->assertSame($lost, $damaged, 'قيدُ التالف قيدُ «لم تعد» حرفًا');
        $this->assertGreaterThan(0, $damaged['other_expenses']);

        $row = BoutiqueComponentDue::where('order_id', $order->id)->whereNotNull('live_key')->sole();
        $this->assertSame([BoutiqueDues::DAMAGED, 2.0], [$row->kept_state, (float) $row->quantity]);
        $this->assertStringContainsString('تالفة', (string) $row->kept_reason);
        $this->assertSame([['id' => $row->id, 'state' => 'damaged']], collect(BoutiqueDues::piecesOf($order))->map(fn ($p) => ['id' => $p['id'], 'state' => $p['state']])->all());
    }

    public function test_returned_damaged_and_unverified_split_and_only_an_explicit_return_brings_damaged_back(): void
    {
        $this->noVat();
        $order = $this->sell($this->bouquet, 2);   // أربعُ فضّات
        OrderCorrection::cancel($order->fresh(), 'أُلغي', [$this->piece($order) => ['returned' => 1, 'damaged' => 2]]);

        $rows = BoutiqueComponentDue::where('order_id', $order->id)->whereNotNull('live_key')->orderBy('id')->get();
        $this->assertSame([[BoutiqueDues::DAMAGED, 2.0], [BoutiqueDues::UNVERIFIED, 1.0]], $rows->map(fn ($r) => [$r->kept_state, (float) $r->quantity])->all());
        $this->assertSame([47, 47], $this->shelf($this->silver), 'عادت واحدةٌ من أربع');

        // تأكيدُ «لن تعود» يمسّ ما لم يُتحقَّق منه وحده — لا التالف
        BoutiqueDues::confirmLost($order, $rows->pluck('id')->all());
        $this->assertSame(BoutiqueDues::DAMAGED, $rows[0]->fresh()->kept_state);
        $this->assertSame(BoutiqueDues::LOST, $rows[1]->fresh()->kept_state);
        $this->assertSame([47, 47], $this->shelf($this->silver));

        // والتالفُ لا يعود إلى الرفّ إلّا بالباب الصريح القائم «عادت إلى الرفّ» — بكمّيّته
        BoutiqueDues::returned($order, 'أُصلحت', [$rows[0]->id => 1]);
        $this->assertSame([48, 48], $this->shelf($this->silver));
        $left = BoutiqueComponentDue::where('order_id', $order->id)->whereNotNull('live_key')->where('kept_state', BoutiqueDues::DAMAGED)->sole();
        $this->assertSame(1.0, (float) $left->quantity, 'وما بقي تالفًا يبقى تالفًا بحاله');
    }

    public function test_an_unverified_component_that_later_came_back_still_returns_once(): void
    {
        $this->noVat();
        $order = $this->sell($this->bouquet, 1);
        OrderCorrection::cancel($order->fresh(), 'أُلغي');
        $this->assertSame([48, 48], $this->shelf($this->silver));

        $this->post(route('admin.orders.boutique-pieces', $order->number), ['action' => 'returned', 'pieces' => [$this->piece($order) => 2]])
            ->assertSessionHasNoErrors();

        $this->assertSame([50, 50], $this->shelf($this->silver));
        $this->assertSame(0.0, Ledger::balance($this->shop->id, 'other_expenses'));
    }

    public function test_the_order_screen_sends_a_damaged_component(): void
    {
        $this->noVat();
        $order = $this->sell($this->bouquet, 1);
        DB::table('orders')->where('id', $order->id)->update(['status' => OrderStatus::PREPARING]);

        $this->post(route('admin.orders.status', $order->number), [
            'status' => OrderStatus::CANCELLED,
            'pieces' => [$this->piece($order) => ['returned' => 1, 'damaged' => 1]],
        ])->assertSessionHasNoErrors();

        $this->assertSame([49, 49], $this->shelf($this->silver));
        $this->assertSame(BoutiqueDues::DAMAGED, BoutiqueComponentDue::where('order_id', $order->id)->whereNotNull('live_key')->value('kept_state'));
    }
}
