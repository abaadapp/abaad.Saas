<?php

namespace Tests\Feature;

use App\Models\Addon;
use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * إعادةُ قراءة التكلفة بعد القفل (`SaleLines::recost`) لا تمسّ مستحقَّ البوتيك.
 *
 * المستحقُّ يُشتقّ من **سعر** قطعة البوتيك (`BoutiqueDues::due`: سعرٌ × كمّيّة) لا من بطاقة التكلفة. فبلا استلامٍ متداخل
 * تُطابق الأرقامُ ما يكتبه main حرفًا (أرقامُ الأساس مكتوبةٌ هنا من تشغيله)، ومع استلامٍ متداخل
 * يتغيّر من تكلفة البند حصّةُ المحلّ من المكوّنات غير المملوكة وحدَها — والمستحقُّ وقيودُه وقيدُ التكلفة الأساس كما هي.
 */
class ASaleCostReReadLeavesBoutiqueDuesAloneTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Product $bouquet;

    private Product $flower;

    private Product $silver;

    private Product $gold;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        $this->shop = Business::create(['name' => 'RIBBON', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الخوير']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'سعود', 'email' => 's@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        $lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $mk = fn (string $n, float $price, float $cost, ?int $b = null) => Product::create([
            'business_id' => $this->shop->id, 'name' => $n, 'price' => $price, 'cost' => $cost, 'quantity' => 100, 'alert_qty' => 0,
            'active' => true, 'published' => true, 'boutique_id' => $b,
        ]);
        $this->bouquet = $mk('باقة', 30, 0);
        $this->flower = $mk('وردة', 2, 1.0);
        $this->silver = $mk('قطعة فضّة', 7, 3, $lama->id);
        $this->gold = $mk('قطعة ذهب', 9, 4, $lama->id);

        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bouquet->id, 'component_product_id' => $this->flower->id, 'quantity' => 2, 'sort_order' => 1]);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bouquet->id, 'component_product_id' => $this->silver->id, 'quantity' => 1, 'sort_order' => 2]);
        $addon = Addon::create(['business_id' => $this->shop->id, 'name' => 'ذهب', 'price' => 9, 'active' => true, 'pos_enabled' => true, 'web_enabled' => true, 'scope' => Addon::SCOPE_ALL, 'inventory_product_id' => $this->gold->id, 'inventory_quantity' => 1]);
        $this->addon = $addon;
    }

    private Addon $addon;

    /** @return array<string, mixed> كلُّ ما يكتبه البيعُ عن البوتيك: المستحقّات واللقطات والأرصدة */
    private function sell(?float $newFlowerCost): array
    {
        if ($newFlowerCost !== null) {
            $fired = false;
            $id = $this->flower->id;
            DB::listen(function ($q) use (&$fired, $id, $newFlowerCost) {
                if (! $fired && DB::transactionLevel() > 0 && str_contains(strtolower($q->sql), 'from "recipe_items"')) {
                    $fired = true;
                    DB::table('products')->where('id', $id)->update(['cost' => $newFlowerCost]);
                }
            });
        }

        $this->actingAs($this->owner)->postJson('/pos/checkout', [
            'items' => [['id' => $this->bouquet->id, 'name' => 'باقة', 'qty' => 2, 'price' => 30, 'addons' => [['addon_id' => $this->addon->id, 'qty' => 1]]]],
            'payment_method' => 'نقدي',
        ])->assertOk();

        return [
            'dues' => BoutiqueComponentDue::orderBy('id')->get()->map(fn ($d) => [$d->source, (float) $d->amount, (float) $d->unit_price])->all(),
            'item_cost' => (float) OrderItem::sole()->cost,
            'addon_cost' => (float) DB::table('order_item_addons')->value('cost'),
            'cogs' => Ledger::balance($this->shop->id, 'cogs'),
            'payable' => Ledger::balance($this->shop->id, 'boutique_payable'),
            'inventory' => Ledger::balance($this->shop->id, 'inventory'),
        ];
    }

    private const BASE = ['dues' => [['recipe', 14.0, 7.0], ['addon', 9.0, 9.0]], 'item_cost' => 9.0, 'addon_cost' => 9.0, 'cogs' => 27.0, 'payable' => 23.0, 'inventory' => -4.0];

    public function test_without_a_receipt_every_boutique_figure_is_what_main_writes(): void
    {
        $this->assertEquals(self::BASE, $this->sell(null));
    }

    public function test_with_a_receipt_only_the_shops_share_of_the_cost_follows_the_card(): void
    {
        $r = $this->sell(1.5);
        fwrite(STDERR, 'RCPT '.json_encode($r)."\n");

        // المستحقّاتُ وسعرُها وحسابُ الدائنين وتكلفةُ الإضافة كما هي بلا مساس
        $this->assertEquals(self::BASE['dues'], $r['dues']);
        $this->assertSame(self::BASE['payable'], $r['payable']);
        $this->assertSame(self::BASE['addon_cost'], $r['addon_cost']);
        // وحصّةُ المحلّ وحدَها: وردتان × 1.5 + مستحقّ 7 = 10 للبند، و10 × 2 + 9 = 29
        $this->assertSame(10.0, $r['item_cost']);
        $this->assertSame(29.0, $r['cogs']);
    }
}
