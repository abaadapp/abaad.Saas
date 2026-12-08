<?php

namespace Tests\Feature;

use App\Exceptions\SettlementRefused;
use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\BoutiquePieceCheck;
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
use App\Support\BoutiqueReturns;
use App\Support\Boutiques;
use App\Support\FlowerOrder;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use App\Support\OrderStatus;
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
 *   - قطعةٌ منفردةٌ لم تحملها ورقة، أُلغي طلبُها بعد خروجها من المحلّ (`OrderStatus::LEFT_SHOP`):
 *     السليمةُ وحدها تعود إلى الرفّ، والتالفةُ والتي لم تعد لا تدخله، وما لم يُقل حالُه
 *     «لم يُتحقَّق منه» — خارجَ الرفّ وله صفٌّ يُستلم منه بعدُ مرّةً (`BoutiqueReturns::receiveChecked`).
 *     لا حالَ تُفترض (قرار المالك) — من شاشة الطلب ولوحة التجهيز وحذف البيعة ونداءٍ باليد.
 *   - وقبل خروجها لم تغادر الرفّ: لا سؤال، وتبقى عليه.
 *   - وكلُّ رصيدٍ في الدفتر — الذمم والمبيعات والضريبة و2160 و1370 والتكلفة — كما يكتبه
 *     الإلغاءُ بلا سؤال، والورقةُ لا تحمل الملغى بأيّ حال.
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

    /* ═══════════ القطعةُ المنفردة قبل ورقتها: بعد خروجها ═══════════ */

    /** صفوفُ الحال لطلب: [الحال => الكمّيّة] */
    private function checks(Order $order): array
    {
        return BoutiquePieceCheck::where('order_id', $order->id)->orderBy('id')->get()
            ->groupBy('condition')->map(fn ($g) => (int) $g->sum('quantity'))->sortKeys()->all();
    }

    /**
     * طلبٌ في حالٍ بعينها — وبيعةُ المنضدة تُكتب «مكتمل» فيُختم خروجُها ساعةَ البيع (`Order::hasLeftShop`)؛
     * فحالٌ قبل الخروج هنا طلبٌ لم يخرج قطّ، وختمُه فارغ.
     */
    private function at(Order $order, string $status): Order
    {
        DB::table('orders')->where('id', $order->id)->update(['status' => $status, 'left_shop_at' => OrderStatus::leftShop($status) ? now() : null]);

        return $order->fresh();
    }

    /** @return array<string, array{array<string, int>|null, int, array<string, int>}> */
    public static function afterDelivery(): array
    {
        return [
            'كلّها سليمة' => [['sellable' => 3], 0, []],
            'تالفتان والثالثة لم يُتحقَّق منها' => [['damaged' => 2], 3, ['damaged' => 2, 'unverified' => 1]],
            'لم تعد' => [['lost' => 3], 3, ['lost' => 3]],
            'سليمة وتالفة ولم تعد' => [['sellable' => 1, 'damaged' => 1, 'lost' => 1], 2, ['damaged' => 1, 'lost' => 1]],
            'سليمةٌ والباقي لم يُتحقَّق منه' => [['sellable' => 1], 2, ['unverified' => 2]],
            'بلا جواب — لا سليمة ولا مفقودة' => [null, 3, ['unverified' => 3]],
        ];
    }

    /**
     * بيعةُ المنضدة تُسلَّم ساعةَ بيعها («مكتمل») — فإلغاؤها مرتجعٌ يُسأل عنه.
     *
     * @param  array<string, int>|null  $answer
     * @param  array<string, int>  $rows
     */
    #[DataProvider('afterDelivery')]
    public function test_after_delivery_only_sound_pieces_go_back_and_the_rest_is_recorded_and_the_money_is_as_today(?array $answer, int $off, array $rows): void
    {
        $today = $this->todayDelta($this->perfume, 3);

        $order = $this->sell($this->perfume, 3);
        $this->assertSame(OrderStatus::COMPLETED, $order->status, 'بيعةُ المنضدة «مكتمل»');
        $before = $this->books();
        $shelf = $this->shelf($this->perfume);
        OrderCorrection::cancel($order->fresh(), 'أُلغي', null, $answer === null ? null : [$this->line($order)->id => $answer]);

        $this->assertSame(OrderStatus::CANCELLED, $order->fresh()->status);
        $this->assertSame([$shelf[0] + 3 - $off, $shelf[1] + 3 - $off], $this->shelf($this->perfume), 'السليمةُ وحدها تعود إلى الرفّ');
        $this->assertSame($rows, $this->checks($order));
        $this->assertSame($today, $this->delta($before, $this->books()), 'كلُّ رصيدٍ وعددُ القيود كالإلغاء اليوم');
        $this->assertNotEquals(0.0, $today['tax_payable'], 'الضريبةُ مقيَّدةٌ فعلًا — المقارنةُ ليست بين صفرين');
        $this->assertCount(0, BoutiqueReturn::all(), 'لا ورقةَ فلا إشعار');
    }

    /** @return array<string, array{string}> */
    public static function leftTheShop(): array
    {
        return array_combine(OrderStatus::LEFT_SHOP, array_map(fn ($s) => [$s], OrderStatus::LEFT_SHOP));
    }

    #[DataProvider('leftTheShop')]
    public function test_every_status_after_the_piece_left_the_shop_asks_and_a_missing_answer_is_unverified(string $status): void
    {
        $order = $this->at($this->sell($this->perfume, 2), $status);
        OrderCorrection::cancel($order, 'أُلغي');

        $this->assertSame([48, 48], $this->shelf($this->perfume), 'لا سليمَ افتراضًا');
        $this->assertSame(['unverified' => 2], $this->checks($order));
    }

    /* ═══════════ قبل خروجها: لم تغادر الرفّ ═══════════ */

    /** @return array<string, array{string}> */
    public static function stillInTheShop(): array
    {
        $in = [OrderStatus::PENDING, OrderStatus::CONFIRMED, OrderStatus::PREPARING, OrderStatus::READY];

        return array_combine($in, array_map(fn ($s) => [$s], $in));
    }

    #[DataProvider('stillInTheShop')]
    public function test_before_delivery_no_question_is_needed_and_the_piece_stays_on_the_shelf(string $status): void
    {
        $today = $this->todayDelta($this->perfume, 2);
        $shelf = $this->shelf($this->perfume);
        $order = $this->at($this->sell($this->perfume, 2), $status);
        $before = $this->books();
        OrderCorrection::cancel($order, 'أُلغي');

        $this->assertSame($shelf, $this->shelf($this->perfume), 'لم تغادر الرفّ — فتعود إليه كلُّها');
        $this->assertSame([], $this->checks($order));
        $this->assertSame($today, $this->delta($before, $this->books()));
    }

    public function test_before_delivery_an_explicit_damaged_answer_is_still_kept_off_the_shelf(): void
    {
        $order = $this->at($this->sell($this->perfume, 3), OrderStatus::READY);
        OrderCorrection::cancel($order, 'أُلغي', null, [$this->line($order)->id => ['damaged' => 1]]);

        $this->assertSame([49, 49], $this->shelf($this->perfume), 'ما قيل تالفًا لا يدخل الرفّ، والباقي سليم');
        $this->assertSame(['damaged' => 1], $this->checks($order));
    }

    /* ═══════════ كلُّ الأبواب ═══════════ */

    public function test_the_order_screen_sends_the_condition_after_delivery_and_without_it_records_unverified(): void
    {
        $answered = $this->at($this->sell($this->perfume, 3), OrderStatus::OUT_FOR_DELIVERY);
        $this->post(route('admin.orders.status', $answered->number), [
            'status' => OrderStatus::CANCELLED,
            'lines' => [$this->line($answered)->id => ['sellable' => 1, 'damaged' => 1, 'lost' => 1]],
        ])->assertSessionHasNoErrors();
        $this->assertSame(OrderStatus::CANCELLED, $answered->fresh()->status);
        $this->assertSame(['damaged' => 1, 'lost' => 1], $this->checks($answered));

        $silent = $this->at($this->sell($this->perfume, 2), OrderStatus::DELIVERY_FAILED);
        $this->post(route('admin.orders.status', $silent->number), ['status' => OrderStatus::CANCELLED])->assertSessionHasNoErrors();
        $this->assertSame(['unverified' => 2], $this->checks($silent));
        $this->assertSame([46, 46], $this->shelf($this->perfume));
    }

    private function onBoard(Order $order, string $status): Order
    {
        DB::table('orders')->where('id', $order->id)->update([
            'status' => $status, 'fulfillment_type' => FlowerOrder::DELIVERY, 'scheduled_for' => now(),
            'left_shop_at' => OrderStatus::leftShop($status) ? now() : null,
        ]);

        return $order->fresh();
    }

    public function test_the_preparation_board_sends_the_condition_after_delivery_and_without_it_records_unverified(): void
    {
        $answered = $this->onBoard($this->sell($this->perfume, 3), OrderStatus::OUT_FOR_DELIVERY);
        $this->withSession(['current_branch' => $this->main->id])->post(route('admin.preparation.move', $answered->number), [
            'status' => OrderStatus::CANCELLED,
            'lines' => [$this->line($answered)->id => ['sellable' => 2, 'lost' => 1]],
        ])->assertSessionHasNoErrors();
        $this->assertSame(OrderStatus::CANCELLED, $answered->fresh()->status);
        $this->assertSame(['lost' => 1], $this->checks($answered));

        $silent = $this->onBoard($this->sell($this->perfume, 2), OrderStatus::OUT_FOR_DELIVERY);
        $this->withSession(['current_branch' => $this->main->id])->post(route('admin.preparation.move', $silent->number), ['status' => OrderStatus::CANCELLED])
            ->assertSessionHasNoErrors();
        $this->assertSame(OrderStatus::CANCELLED, $silent->fresh()->status);
        $this->assertSame(['unverified' => 2], $this->checks($silent));
        $this->assertSame([47, 47], $this->shelf($this->perfume));
    }

    public function test_deleting_the_sale_sends_the_condition_and_without_it_records_unverified(): void
    {
        $answered = $this->sell($this->perfume, 3);
        $this->delete(route('admin.orders.destroy', $answered->number), [
            'lines' => [$this->line($answered)->id => ['sellable' => 1, 'damaged' => 2]],
        ])->assertSessionHasNoErrors();
        $this->assertSame(OrderStatus::CANCELLED, $answered->fresh()->status);
        $this->assertSame(['damaged' => 2], $this->checks($answered));

        $silent = $this->sell($this->perfume, 2);
        $this->delete(route('admin.orders.destroy', $silent->number))->assertSessionHasNoErrors();
        $this->assertSame(OrderStatus::CANCELLED, $silent->fresh()->status);
        $this->assertSame(['unverified' => 2], $this->checks($silent));
        $this->assertSame([46, 46], $this->shelf($this->perfume));
    }

    public function test_every_door_is_told_what_to_ask_and_nothing_before_delivery(): void
    {
        $inShop = $this->onBoard($this->sell($this->perfume, 2), OrderStatus::READY);
        $out = $this->onBoard($this->sell($this->perfume, 1), OrderStatus::OUT_FOR_DELIVERY);

        foreach (['admin.orders.cancelQuestion', 'admin.preparation.cancelQuestion'] as $name) {
            $this->withSession(['current_branch' => $this->main->id])->getJson(route($name, $inShop->number))->assertOk()
                ->assertJsonPath('unsettled', [])->assertJsonPath('left_shop', false)
                // ويُعرض بندُه ليقول الموظّفُ إن خرج سابقًا — ولا يُسأل عنه افتراضًا
                ->assertJsonPath('maybe_left.0.id', $this->line($inShop)->id)->assertJsonPath('maybe_left.0.quantity', 2);
            $this->withSession(['current_branch' => $this->main->id])->getJson(route($name, $out->number))->assertOk()
                ->assertJsonPath('unsettled.0.id', $this->line($out)->id)->assertJsonPath('unsettled.0.quantity', 1)
                ->assertJsonPath('left_shop', true)->assertJsonPath('maybe_left', []);
        }

        $this->withoutVite();
        $this->get(route('admin.orders.show', $out->number))->assertOk()
            ->assertInertia(fn ($page) => $page->where('boutiqueReturns.unsettled.0.id', $this->line($out)->id));
        $this->get(route('admin.orders.show', $inShop->number))->assertOk()
            ->assertInertia(fn ($page) => $page->where('boutiqueReturns.unsettled', []));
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
        $this->assertSame([], $this->checks($order));
    }

    public function test_a_second_cancel_writes_nothing(): void
    {
        $order = $this->sell($this->perfume, 3);
        $answer = [$this->line($order)->id => ['sellable' => 2, 'damaged' => 1]];
        OrderCorrection::cancel($order->fresh(), 'أُلغي', null, $answer);
        $books = $this->books();
        $moves = InventoryMovement::count();

        OrderCorrection::cancel($order->fresh(), 'مرّة ثانية', null, $answer);
        OrderCorrection::cancel(Order::find($order->id), 'وثالثة', null, [$this->line($order)->id => ['lost' => 3]]);
        $this->delete(route('admin.orders.destroy', $order->number));

        $this->assertSame([49, 49], $this->shelf($this->perfume));
        $this->assertSame($books, $this->books());
        $this->assertSame($moves, InventoryMovement::count());
        $this->assertSame(['damaged' => 1], $this->checks($order));
    }

    public function test_the_movements_name_each_condition_taken_off_the_shelf(): void
    {
        $order = $this->sell($this->perfume, 3);
        OrderCorrection::cancel($order->fresh(), 'أُلغي', null, [$this->line($order)->id => ['damaged' => 1, 'lost' => 1]]);

        $notes = implode('|', InventoryMovement::where('product_id', $this->perfume->id)->where('quantity', '-1')->pluck('note')->all());
        $this->assertStringContainsString('مرتجع بوتيك تالف', $notes);
        $this->assertStringContainsString('مرتجع بوتيك لم يعد', $notes);
        $this->assertStringContainsString('مرتجع بوتيك لم يُتحقَّق منه', $notes);
    }

    public function test_the_sheet_never_carries_a_cancelled_piece_whatever_its_condition(): void
    {
        $kept = $this->sell($this->perfume, 1);
        $period = Carbon::now()->format('Y-m');
        $sheet = Boutiques::statement($this->shop->id, $this->lama->id, $period);

        foreach ([null, ['sellable' => 1], ['damaged' => 2], ['lost' => 1, 'sellable' => 1]] as $answer) {
            $order = $this->sell($this->perfume, 2);
            OrderCorrection::cancel($order->fresh(), 'أُلغي', null, $answer === null ? null : [$this->line($order)->id => $answer]);
            $this->assertEquals($sheet, Boutiques::statement($this->shop->id, $this->lama->id, $period), 'الورقةُ كما هي بلا الملغى');
        }
        $this->assertNotSame(OrderStatus::CANCELLED, $kept->fresh()->status);
    }

    /* ═══════════ «لم يُتحقَّق منها» تُستلم بعدُ مرّةً ═══════════ */

    /** @return array<string, array{array<string, int>, int}> */
    public static function receivedAs(): array
    {
        return [
            'سليمة' => [['sellable' => 3, 'damaged' => 0, 'lost' => 0], 3],
            'تالفة' => [['sellable' => 0, 'damaged' => 3, 'lost' => 0], 0],
            'لم تعد' => [['sellable' => 0, 'damaged' => 0, 'lost' => 3], 0],
            'مختلطة' => [['sellable' => 1, 'damaged' => 1, 'lost' => 1], 1],
        ];
    }

    /** @param  array<string, int>  $answer */
    #[DataProvider('receivedAs')]
    public function test_an_unverified_piece_is_received_later_once_and_only_sound_goes_on_the_shelf(array $answer, int $back): void
    {
        $order = $this->sell($this->perfume, 3);
        OrderCorrection::cancel($order->fresh(), 'أُلغي');
        $this->assertSame([47, 47], $this->shelf($this->perfume));
        $check = BoutiquePieceCheck::where('order_id', $order->id)->sole();
        $books = $this->books();

        $this->post(route('admin.orders.boutique-checks', $order->number), ['check' => $check->id, 'remaining' => 3] + $answer)->assertSessionHasNoErrors();

        $this->assertSame([47 + $back, 47 + $back], $this->shelf($this->perfume));
        $expected = array_filter($answer);
        ksort($expected);
        $this->assertSame($expected, $this->checks($order), 'كلُّ حالٍ بكمّيّتها');
        $this->assertSame([], BoutiqueReturns::uncheckedOf($order)->all());
        $this->assertSame($books, $this->books(), 'الاستلامُ لا يمسّ مالًا');

        // والثاني يُردّ ولا يكتب
        $moves = InventoryMovement::count();
        $this->post(route('admin.orders.boutique-checks', $order->number), ['check' => $check->id, 'remaining' => 3, 'sellable' => 3, 'damaged' => 0, 'lost' => 0])
            ->assertSessionHasErrors('pieces');
        $this->assertSame([47 + $back, 47 + $back], $this->shelf($this->perfume));
        $this->assertSame($moves, InventoryMovement::count());
    }

    /** بعضُها يُستلم والباقي ينتظر (قرار المالك) — لكن لا صفرَ ولا أكثرَ ممّا ينتظر، ولمن يملك الإلغاء وحده */
    public function test_receiving_names_at_least_one_piece_and_no_more_than_wait_and_is_for_those_who_may_cancel(): void
    {
        $order = $this->sell($this->perfume, 2);
        OrderCorrection::cancel($order->fresh(), 'أُلغي');
        $check = BoutiquePieceCheck::where('order_id', $order->id)->sole();
        $moves = InventoryMovement::count();

        foreach ([['sellable' => 0, 'damaged' => 0, 'lost' => 0], ['sellable' => 2, 'damaged' => 1, 'lost' => 0]] as $wrong) {
            $this->post(route('admin.orders.boutique-checks', $order->number), ['check' => $check->id, 'remaining' => 2] + $wrong)
                ->assertSessionHasErrors('pieces');
        }
        // وبلا ما رآه باقيًا لا يُستلم شيء — به تُردّ النقرةُ الثانية
        $this->post(route('admin.orders.boutique-checks', $order->number), ['check' => $check->id, 'sellable' => 2, 'damaged' => 0, 'lost' => 0])
            ->assertSessionHasErrors('remaining');
        $this->assertSame([BoutiquePieceCheck::UNVERIFIED, 2], [$check->fresh()->condition, (int) $check->fresh()->quantity]);
        $this->assertSame($moves, InventoryMovement::count());

        $cashier = User::create(['business_id' => $this->shop->id, 'name' => 'كاشير', 'email' => 'cash@abaad.om', 'password' => bcrypt('x'), 'role' => 'cashier', 'status' => 'نشط']);
        $this->actingAs($cashier)->post(route('admin.orders.boutique-checks', $order->number), ['check' => $check->id, 'remaining' => 2, 'sellable' => 2, 'damaged' => 0, 'lost' => 0])
            ->assertForbidden();
        $this->assertSame([48, 48], $this->shelf($this->perfume));
    }

    /**
     * استلامٌ جزئيّ: ما استُلم صفوفٌ تسمّي أصلَها وسببَها، والباقي في صفّه ينتظر بكمّيّته.
     * والنقرةُ الثانيةُ بما رآه قبلُ تُردّ ولا تكتب — ثمّ يُستلم الباقي مرّةً واحدة.
     */
    public function test_part_of_the_pieces_is_received_and_the_rest_keeps_waiting_and_nothing_is_received_twice(): void
    {
        $order = $this->sell($this->perfume, 3);
        OrderCorrection::cancel($order->fresh(), 'أُلغي');
        $check = BoutiquePieceCheck::where('order_id', $order->id)->sole();
        $books = $this->books();

        $this->post(route('admin.orders.boutique-checks', $order->number), ['check' => $check->id, 'remaining' => 3, 'sellable' => 1, 'damaged' => 0, 'lost' => 0])
            ->assertSessionHasNoErrors();
        $this->assertSame([48, 48], $this->shelf($this->perfume), 'السليمةُ الواحدةُ وحدها عادت');
        $this->assertSame([BoutiquePieceCheck::UNVERIFIED, 2], [$check->fresh()->condition, (int) $check->fresh()->quantity], 'الباقي ينتظر في صفّه');
        $got = BoutiquePieceCheck::where('order_id', $order->id)->whereKeyNot($check->id)->sole();
        $this->assertSame([BoutiquePieceCheck::SELLABLE, 1, $check->id, 'استُلمت قطعة البوتيك بعد الإلغاء'],
            [$got->condition, (int) $got->quantity, (int) $got->split_from_id, $got->reason], 'المستلَمُ يسمّي أصلَه وسببَه');

        // نقرةٌ ثانيةٌ بما رآه قبلُ (ثلاث) — تُردّ
        $moves = InventoryMovement::count();
        $this->post(route('admin.orders.boutique-checks', $order->number), ['check' => $check->id, 'remaining' => 3, 'sellable' => 1, 'damaged' => 0, 'lost' => 0])
            ->assertSessionHasErrors('pieces');
        $this->assertSame([48, 48], $this->shelf($this->perfume));
        $this->assertSame($moves, InventoryMovement::count());

        // والباقي كلُّه: الصفُّ نفسُه يأخذ أوّلَ حال، والثانيةُ صفٌّ منه
        $this->post(route('admin.orders.boutique-checks', $order->number), ['check' => $check->id, 'remaining' => 2, 'sellable' => 0, 'damaged' => 1, 'lost' => 1])
            ->assertSessionHasNoErrors();
        $this->assertSame(['damaged' => 1, 'lost' => 1, 'sellable' => 1], $this->checks($order));
        $this->assertSame([], BoutiqueReturns::uncheckedOf($order)->all());
        $this->assertSame([48, 48], $this->shelf($this->perfume));
        $this->assertSame($books, $this->books(), 'الاستلامُ لا يمسّ مالًا');
    }

    /** ما يُقسَم من صفٍّ يسمّي أصلَه وسببَ الاستلام — لا أصلَ فارغًا ولا سببَ الإلغاء (علّةُ ترتيب `+`، كما في #388) */
    public function test_a_split_receipt_names_its_origin_and_its_own_reason(): void
    {
        $order = $this->sell($this->perfume, 3);
        OrderCorrection::cancel($order->fresh(), 'أُلغي لسببٍ قديم');
        $check = BoutiquePieceCheck::where('order_id', $order->id)->sole();

        BoutiqueReturns::receiveChecked($check, 1, 1, 1, 'استُلمت كلُّها', 3);

        $rows = BoutiquePieceCheck::where('order_id', $order->id)->orderBy('id')->get();
        $this->assertCount(3, $rows);
        $this->assertNull($rows[0]->split_from_id, 'الأصلُ لا أصلَ له');
        foreach ($rows->slice(1) as $row) {
            $this->assertSame($check->id, (int) $row->split_from_id, 'المقسومُ يسمّي أصلَه');
            $this->assertSame('استُلمت كلُّها', $row->reason, 'وسببَ الاستلام لا سببَ الإلغاء');
        }
    }

    public function test_receiving_in_code_is_once_only(): void
    {
        $order = $this->sell($this->perfume, 2);
        OrderCorrection::cancel($order->fresh(), 'أُلغي');
        $check = BoutiquePieceCheck::where('order_id', $order->id)->sole();

        BoutiqueReturns::receiveChecked($check, 2, 0, 0, 'عادت');
        try {
            BoutiqueReturns::receiveChecked($check, 2, 0, 0, 'مرّة ثانية');
            $this->fail('استُلمت القطعُ مرّتين');
        } catch (SettlementRefused) {
        }

        $this->assertSame([50, 50], $this->shelf($this->perfume));
    }

    public function test_the_order_screen_offers_unverified_pieces_after_the_cancel(): void
    {
        $order = $this->sell($this->perfume, 2);
        OrderCorrection::cancel($order->fresh(), 'أُلغي');
        $check = BoutiquePieceCheck::where('order_id', $order->id)->sole();
        $this->withoutVite();

        $this->get(route('admin.orders.show', $order->number))->assertOk()
            ->assertInertia(fn ($page) => $page->where('boutiqueReturns.unsettled', [])
                ->where('boutiqueReturns.unchecked.0.id', $check->id)->where('boutiqueReturns.unchecked.0.quantity', 2));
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

    public function test_an_unverified_component_can_later_be_confirmed_damaged_and_the_money_does_not_move(): void
    {
        $this->noVat();
        $order = $this->sell($this->bouquet, 1);
        OrderCorrection::cancel($order->fresh(), 'أُلغي');
        $books = $this->books();

        $this->post(route('admin.orders.boutique-pieces', $order->number), ['action' => 'damaged', 'pieces' => [$this->piece($order) => 2]])
            ->assertSessionHasNoErrors();

        $row = BoutiqueComponentDue::where('order_id', $order->id)->whereNotNull('live_key')->sole();
        $this->assertSame(BoutiqueDues::DAMAGED, $row->kept_state);
        $this->assertSame([48, 48], $this->shelf($this->silver), 'التالفُ لا يدخل الرفّ');
        $this->assertSame($books, $this->books(), 'الحالُ وحدها تتغيّر');

        // ومرّةً: ما لم يعد «لم يُتحقَّق منه» لا يُمسّ ثانيةً
        $this->post(route('admin.orders.boutique-pieces', $order->number), ['action' => 'lost', 'pieces' => [$row->id => 2]]);
        $this->assertSame(BoutiqueDues::DAMAGED, $row->fresh()->kept_state);
    }

    /* ═══════════ تعذّر التوصيل ثمّ «جاهز»: الخروجُ لا يُنسى ═══════════ */

    /** طلبٌ لم يخرج، ثمّ خرج مع السائق وتعذّر توصيلُه وعاد «جاهزًا» — بانتقالاتٍ حقيقيّة لا بكتابةٍ مباشرة */
    private function backFromAFailedDelivery(int $qty): Order
    {
        $order = $this->at($this->sell($this->perfume, $qty), OrderStatus::PREPARING);
        foreach ([OrderStatus::READY, OrderStatus::OUT_FOR_DELIVERY, OrderStatus::DELIVERY_FAILED, OrderStatus::READY] as $status) {
            $order->update(['status' => $status]);
        }

        return $order->fresh();
    }

    public function test_an_order_back_from_a_failed_delivery_to_ready_still_asks_and_a_missing_answer_is_unverified(): void
    {
        $order = $this->backFromAFailedDelivery(2);
        $this->assertSame(OrderStatus::READY, $order->status);
        $this->assertNotNull($order->left_shop_at, 'خروجُه مكتوبٌ ولو عاد');
        $this->assertTrue($order->hasLeftShop());

        $question = BoutiqueReturns::cancelQuestion($order, $this->owner);
        $this->assertTrue($question['left_shop']);
        $this->assertSame([2], array_column($question['unsettled'], 'quantity'), 'ويُسأل عن قطعه');

        $this->post(route('admin.orders.status', $order->number), ['status' => OrderStatus::CANCELLED])->assertSessionHasNoErrors();
        $this->assertSame([48, 48], $this->shelf($this->perfume), 'لا سليمَ افتراضًا بعد خروجٍ سابق');
        $this->assertSame(['unverified' => 2], $this->checks($order));
    }

    public function test_a_failed_delivery_itself_is_out_of_the_shop(): void
    {
        $order = $this->at($this->sell($this->perfume, 2), OrderStatus::PREPARING);
        $order->update(['status' => OrderStatus::OUT_FOR_DELIVERY]);
        $order->update(['status' => OrderStatus::DELIVERY_FAILED]);
        OrderCorrection::cancel($order->fresh(), 'أُلغي');

        $this->assertSame([48, 48], $this->shelf($this->perfume));
        $this->assertSame(['unverified' => 2], $this->checks($order));
    }

    /** وما لم يخرج قطّ لا يُختم — «جاهز» من أوّله يعود كلُّه إلى الرفّ كما اليوم */
    public function test_an_order_that_never_left_is_not_stamped(): void
    {
        $order = $this->at($this->sell($this->perfume, 2), OrderStatus::PREPARING);
        $order->update(['status' => OrderStatus::READY]);
        $this->assertNull($order->fresh()->left_shop_at);

        OrderCorrection::cancel($order->fresh(), 'أُلغي');
        $this->assertSame([50, 50], $this->shelf($this->perfume));
        $this->assertSame([], $this->checks($order));
    }

    /* ═══════════ تصحيحُ الكمّيّة في يومها بعد الخروج ═══════════ */

    /** أثرُ تصحيحٍ على الدفتر من 3 إلى 1 — قبل الخروج، أي كما اليوم */
    private function decreaseBeforeExitDelta(): array
    {
        $order = $this->at($this->sell($this->perfume, 3), OrderStatus::READY);
        $before = $this->books();
        OrderCorrection::setQuantity($order, $this->line($order), 1, 'أخطأتُ العدد');

        return $this->delta($before, $this->books());
    }

    /** @return array<string, array{array<string, int>|null, int, array<string, int>}> */
    public static function decreasedAfterExit(): array
    {
        return [
            'بلا جواب — لم يُتحقَّق منهما' => [null, 0, ['unverified' => 2]],
            'سليمة وتالفة' => [['sellable' => 1, 'damaged' => 1], 1, ['damaged' => 1]],
            'سليمتان' => [['sellable' => 2], 2, []],
            'لم تعودا' => [['lost' => 2], 0, ['lost' => 2]],
        ];
    }

    /**
     * @param  array<string, int>|null  $answer
     * @param  array<string, int>  $rows
     */
    #[DataProvider('decreasedAfterExit')]
    public function test_a_same_day_decrease_after_the_piece_left_asks_its_condition_and_the_money_is_as_today(?array $answer, int $back, array $rows): void
    {
        $today = $this->decreaseBeforeExitDelta();
        $shelf = $this->shelf($this->perfume);

        $order = $this->sell($this->perfume, 3);
        $before = $this->books();
        OrderCorrection::setQuantity($order->fresh(), $this->line($order), 1, 'عادت قطعتان', null, null, $answer);

        $this->assertSame([$shelf[0] - 3 + $back, $shelf[1] - 3 + $back], $this->shelf($this->perfume), 'السليمةُ وحدها تعود إلى الرفّ');
        $this->assertSame($rows, $this->checks($order));
        $this->assertSame($today, $this->delta($before, $this->books()), 'المالُ مالُ التصحيح كما اليوم');
        $this->assertNotEquals(0.0, $today['tax_payable']);
    }

    public function test_a_same_day_decrease_before_the_piece_left_needs_no_question(): void
    {
        $order = $this->at($this->sell($this->perfume, 3), OrderStatus::READY);
        $this->assertFalse(BoutiqueReturns::asksOnDecrease($order, $this->line($order)));
        OrderCorrection::setQuantity($order, $this->line($order), 1, 'أخطأتُ العدد');

        $this->assertSame([49, 49], $this->shelf($this->perfume), 'لم تغادر الرفّ — فتعود إليه');
        $this->assertSame([], $this->checks($order));
    }

    public function test_removing_the_line_after_it_left_records_its_pieces_even_though_the_line_is_gone(): void
    {
        $rose = $this->product('وردة', 2);
        $this->withSession(['current_branch' => $this->main->id])->postJson('/pos/checkout', [
            'items' => [
                ['id' => $this->perfume->id, 'name' => $this->perfume->name, 'qty' => 2, 'price' => 50.0],
                ['id' => $rose->id, 'name' => $rose->name, 'qty' => 1, 'price' => 2.0],
            ],
            'payment_method' => 'نقدي',
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $line = OrderItem::where('order_id', $order->id)->where('product_id', $this->perfume->id)->firstOrFail();

        OrderCorrection::setQuantity($order, $line, 0, 'حُذف البند');

        $this->assertNull(OrderItem::find($line->id));
        $row = BoutiquePieceCheck::where('order_id', $order->id)->sole();
        $this->assertSame([BoutiquePieceCheck::UNVERIFIED, 2, $line->id], [$row->condition, (int) $row->quantity, (int) $row->order_item_id]);
        $this->assertSame([48, 48], $this->shelf($this->perfume), 'لا سليمَ افتراضًا');
    }

    public function test_the_correction_door_sends_the_condition_and_more_than_were_removed_is_refused(): void
    {
        $order = $this->sell($this->perfume, 3);
        $line = $this->line($order);
        $moves = InventoryMovement::count();

        $this->put(route('admin.orders.items.update', [$order->number, $line->id]), ['quantity' => 1, 'reason' => 'عادت قطعتان', 'pieces' => ['sellable' => 2, 'damaged' => 1]])
            ->assertSessionHasErrors('pieces');
        $this->assertSame(3, (int) $line->fresh()->quantity, 'لم يُكتب شيء');
        $this->assertSame($moves, InventoryMovement::count());

        $this->put(route('admin.orders.items.update', [$order->number, $line->id]), ['quantity' => 1, 'reason' => 'عادت قطعتان', 'pieces' => ['sellable' => 1, 'damaged' => 1]])
            ->assertSessionHasNoErrors();
        $this->assertSame(1, (int) $line->fresh()->quantity);
        $this->assertSame(['damaged' => 1], $this->checks($order));
        $this->assertSame([48, 48], $this->shelf($this->perfume));
    }

    public function test_the_order_screen_tells_the_correction_dialog_to_ask(): void
    {
        $out = $this->sell($this->perfume, 2);
        $in = $this->at($this->sell($this->perfume, 2), OrderStatus::READY);
        $this->withoutVite();

        $this->get(route('admin.orders.show', $out->number))->assertOk()
            ->assertInertia(fn ($page) => $page->where('order.items.0.asks_condition', true));
        $this->get(route('admin.orders.show', $in->number))->assertOk()
            ->assertInertia(fn ($page) => $page->where('order.items.0.asks_condition', false));
    }

    /* ═══════════ هجرةُ وقت الخروج: لا تُسقط ما لا يُعرف إلّا منها ═══════════ */

    public function test_the_exit_stamp_migration_refuses_to_drop_a_stamp_that_only_it_knows_and_its_list_is_the_codes(): void
    {
        $migration = require database_path('migrations/2026_12_31_110100_an_order_remembers_it_left_the_shop.php');
        $source = (string) file_get_contents(database_path('migrations/2026_12_31_110100_an_order_remembers_it_left_the_shop.php'));
        foreach (OrderStatus::LEFT_SHOP as $status) {
            $this->assertStringContainsString("'{$status}'", $source, 'قائمةُ الهجرة هي قائمةُ الكود');
        }

        $back = $this->backFromAFailedDelivery(1);
        try {
            $migration->down();
            $this->fail('سقط وقتُ خروجِ طلبٍ عاد إلى «جاهز»');
        } catch (\RuntimeException) {
        }
        $this->assertNotNull($back->fresh()->left_shop_at, 'بقي العمودُ وقيمتُه');

        // وما حالُه حالُ خروجٍ يقولها بنفسه — فيسقط العمودُ ويعود
        DB::table('orders')->where('id', $back->id)->update(['status' => OrderStatus::DELIVERED]);
        $migration->down();
        $this->assertFalse(\Illuminate\Support\Facades\Schema::hasColumn('orders', 'left_shop_at'));
        $migration->up();
        $this->assertTrue(\Illuminate\Support\Facades\Schema::hasColumn('orders', 'left_shop_at'));
    }


    /* ═══════════ استبدالُ الصنف بعد الخروج ═══════════ */

    private function lineEditOn(): void
    {
        // بابُ الاستبدال من ميزة «ملاحظات العميل وتعديل الأصناف» (`NotesAndEdits::on`)
        $this->shop->update(['order_notes_and_edits_enabled' => true]);
    }

    /** أثرُ استبدال العطر بوردةٍ على الدفتر — قبل الخروج، أي كما اليوم */
    private function replaceBeforeExitDelta(Product $rose): array
    {
        $this->lineEditOn();
        $order = $this->at($this->sell($this->perfume, 2), OrderStatus::READY);
        $before = $this->books();
        OrderCorrection::replaceLine($order, $this->line($order), ['product_id' => $rose->id, 'qty' => 1], 'استُبدل', 'refunded', 'نقدي');

        return $this->delta($before, $this->books());
    }

    /** @return array<string, array{array<string, int>|null, int, array<string, int>}> */
    public static function replacedAfterExit(): array
    {
        return [
            'بلا جواب — لم يُتحقَّق منهما' => [null, 0, ['unverified' => 2]],
            'سليمة وتالفة' => [['sellable' => 1, 'damaged' => 1], 1, ['damaged' => 1]],
            'سليمتان' => [['sellable' => 2], 2, []],
        ];
    }

    /**
     * @param  array<string, int>|null  $answer
     * @param  array<string, int>  $rows
     */
    #[DataProvider('replacedAfterExit')]
    public function test_replacing_a_piece_that_left_asks_its_condition_and_the_money_is_as_today(?array $answer, int $back, array $rows): void
    {
        $rose = $this->product('وردة', 50);
        $today = $this->replaceBeforeExitDelta($rose);
        $shelf = $this->shelf($this->perfume);

        $order = $this->sell($this->perfume, 2);
        $line = $this->line($order);
        $this->assertTrue(BoutiqueReturns::asksOnDecrease($order, $line));
        $before = $this->books();
        OrderCorrection::replaceLine($order->fresh(), $line, ['product_id' => $rose->id, 'qty' => 1], 'استُبدل', 'refunded', 'نقدي', $answer);

        $this->assertNull(OrderItem::find($line->id), 'القديمُ حُذف');
        $this->assertSame([$shelf[0] - 2 + $back, $shelf[1] - 2 + $back], $this->shelf($this->perfume), 'السليمةُ وحدها تعود إلى الرفّ');
        $this->assertSame($rows, $this->checks($order));
        $this->assertSame($today, $this->delta($before, $this->books()), 'المالُ مالُ الاستبدال كما اليوم');
        $this->assertNotEquals(0.0, $today['tax_payable']);
    }

    public function test_replacing_a_piece_before_it_left_needs_no_question(): void
    {
        $this->lineEditOn();
        $rose = $this->product('وردة', 50);
        $order = $this->at($this->sell($this->perfume, 2), OrderStatus::READY);
        OrderCorrection::replaceLine($order, $this->line($order), ['product_id' => $rose->id, 'qty' => 1], 'استُبدل', 'refunded', 'نقدي');

        $this->assertSame([50, 50], $this->shelf($this->perfume), 'لم تغادر الرفّ — فتعود إليه');
        $this->assertSame([], $this->checks($order));
    }

    public function test_the_replace_door_sends_the_condition_and_more_than_were_replaced_is_refused(): void
    {
        $this->lineEditOn();
        $rose = $this->product('وردة', 50);
        $order = $this->sell($this->perfume, 2);
        $line = $this->line($order);
        $moves = InventoryMovement::count();
        $form = ['product_id' => $rose->id, 'qty' => 1, 'reason' => 'استبدل الزبون', 'settle' => 'refunded', 'payment_method' => 'نقدي'];

        $this->post(route('admin.orders.items.replace', [$order->number, $line->id]), $form + ['pieces' => ['sellable' => 2, 'lost' => 1]])
            ->assertSessionHasErrors(['line' => __('«:name»: السليمُ والتالفُ وما لم يعد أكثرُ من :qty قطعة في الطلب.', ['name' => $line->name, 'qty' => 2])]);
        $this->assertNotNull($line->fresh(), 'لم يُكتب شيء');
        $this->assertSame($moves, InventoryMovement::count());

        $this->post(route('admin.orders.items.replace', [$order->number, $line->id]), $form + ['pieces' => ['sellable' => 1, 'lost' => 1]])
            ->assertSessionHasNoErrors();
        $this->assertNull($line->fresh());
        $this->assertSame(['lost' => 1], $this->checks($order));
        $this->assertSame([49, 49], $this->shelf($this->perfume));
    }

    /* ═══════════ طلبٌ قديمٌ عاد إلى «جاهز» قبل أن يُكتب خروجُه ═══════════ */

    /** لا يُخمَّن له تاريخ: يبقى بلا ختم، وبلا جوابٍ يعود كما اليوم — ومن قال «خرجت سابقًا» سُئل عن حالها */
    public function test_an_old_order_back_to_ready_without_a_stamp_may_be_told_it_left_and_is_then_asked_like_one_that_did(): void
    {
        $silent = $this->at($this->sell($this->perfume, 3), OrderStatus::READY);
        $this->assertNull($silent->left_shop_at, 'لا تاريخَ مخمَّن');
        $this->post(route('admin.orders.status', $silent->number), ['status' => OrderStatus::CANCELLED])->assertSessionHasNoErrors();
        $this->assertSame([50, 50], $this->shelf($this->perfume), 'بلا قولٍ: كما اليوم');
        $this->assertSame([], $this->checks($silent));
        $this->assertNull($silent->fresh()->left_shop_at, 'ولا يُكتب له تاريخٌ بعدُ');

        // «خرجت سابقًا»: الشاشةُ ترسل السليمةَ صراحةً — والباقي لم يُتحقَّق منه
        $told = $this->at($this->sell($this->perfume, 3), OrderStatus::READY);
        $books = $this->books();
        $this->post(route('admin.orders.status', $told->number), [
            'status' => OrderStatus::CANCELLED, 'lines' => [$this->line($told)->id => ['sellable' => 1, 'damaged' => 1, 'lost' => 0]],
        ])->assertSessionHasNoErrors();
        $this->assertSame([48, 48], $this->shelf($this->perfume), 'السليمةُ وحدها عادت');
        $this->assertSame(['damaged' => 1, 'unverified' => 1], $this->checks($told));
        $this->assertNull($told->fresh()->left_shop_at, 'ولا يُكتب له تاريخٌ مخمَّن');
        $delta = $this->delta($books, $this->books());

        $this->assertSame($this->todayDelta($this->perfume, 3), $delta, 'المالُ مالُ الإلغاء كما اليوم');
    }

}
