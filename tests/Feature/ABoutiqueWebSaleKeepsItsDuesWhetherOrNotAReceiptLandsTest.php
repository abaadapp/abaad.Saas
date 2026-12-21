<?php

namespace Tests\Feature;

use App\Models\Addon;
use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\StorePaymentIntent;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Support\RibbonShopAtCheckout;
use Tests\TestCase;

/**
 * بيعُ الموقع بمستحقّ بوتيك فعّال — دفعًا عند الاستلام وببطاقةٍ مثبَّتِ السعر قبل البنك — مع استلامٍ متداخلٍ وبلا.
 *
 * الأساسُ (بلا استلام) أرقامٌ كُتبت من تشغيل main حرفًا (`BASE_*`): المستحقّات ودائنو البوتيك (`boutique_payable`)
 * وتكلفةُ البند وتكلفةُ المبيعات (`cogs`) والمخزون (`inventory`). ومع استلامٍ يتدخّل بعد التسعير وقبل القفل
 * (مستمعُ استعلاماتٍ في الاختبار) لا يتغيّر إلا ما يتبع البطاقة: حصّةُ المحلّ من المكوّنات غير المملوكة.
 */
class ABoutiqueWebSaleKeepsItsDuesWhetherOrNotAReceiptLandsTest extends TestCase
{
    use RefreshDatabase;
    use RibbonShopAtCheckout;

    private Product $bouquet;

    private Product $flower;

    private Product $silver;

    private Product $gold;

    private Addon $goldAddon;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->openRibbon();
        $this->shop->forceFill(['boutiques_enabled' => true, 'boutique_components_enabled' => true])->save();
        $this->settings(['store_max_days' => '7']);
        $this->bankOpens();

        $lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $mk = fn (string $n, float $price, float $cost, ?int $b = null) => Product::create([
            'business_id' => $this->shop->id, 'name' => $n, 'price' => $price, 'cost' => $cost, 'quantity' => 100, 'alert_qty' => 0,
            'active' => true, 'published' => true, 'boutique_id' => $b,
        ]);
        $this->bouquet = $mk('باقة مركّبة', 30, 0);
        $this->flower = $mk('وردة', 2, 1.0);
        $this->silver = $mk('قطعة فضّة', 7, 3, $lama->id);
        $this->gold = $mk('قطعة ذهب', 9, 4, $lama->id);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bouquet->id, 'component_product_id' => $this->flower->id, 'quantity' => 2, 'sort_order' => 1]);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bouquet->id, 'component_product_id' => $this->silver->id, 'quantity' => 1, 'sort_order' => 2]);
        $this->goldAddon = Addon::create(['business_id' => $this->shop->id, 'name' => 'ذهب', 'price' => 9, 'active' => true, 'pos_enabled' => true, 'web_enabled' => true, 'scope' => Addon::SCOPE_ALL, 'inventory_product_id' => $this->gold->id, 'inventory_quantity' => 1]);
    }

    private function items(): array
    {
        return ['items' => [['id' => $this->bouquet->id, 'qty' => 2, 'addons' => [['id' => $this->goldAddon->id, 'qty' => 1]]]]];
    }

    /** الاستلامُ يُودَع في اللحظة التي تسبق قفلَ الرفوف مباشرةً — أيًّا كان ترتيبُ قراءات التسعير */
    private function receiptLands(float $newFlowerCost): void
    {
        $fired = false;
        $id = $this->flower->id;
        DB::beforeExecuting(function ($sql) use (&$fired, $id, $newFlowerCost) {
            $sql = strtolower($sql);
            if (! $fired && DB::transactionLevel() > 0 && str_starts_with($sql, 'select "id" from "products"') && str_contains($sql, 'order by "id"')) {
                $fired = true;
                DB::table('products')->where('id', $id)->update(['cost' => $newFlowerCost]);
            }
        });
    }

    /** @return array<string, mixed> */
    private function written(): array
    {
        return [
            'dues' => BoutiqueComponentDue::orderBy('id')->get()->map(fn ($d) => [$d->source, (float) $d->amount, (float) $d->unit_price])->all(),
            'item_cost' => (float) OrderItem::sole()->cost,
            'addon_cost' => (float) DB::table('order_item_addons')->value('cost'),
            'cogs' => Ledger::balance($this->shop->id, 'cogs'),
            'payable' => Ledger::balance($this->shop->id, 'boutique_payable'),
            'inventory' => Ledger::balance($this->shop->id, 'inventory'),
        ];
    }

    private function cod(?float $receipt): array
    {
        if ($receipt !== null) {
            $this->receiptLands($receipt);
        }
        $this->checkout($this->items())->assertOk();

        return $this->written();
    }

    /** بطاقةٌ: يُفتح الدفع (تثبيتُ الأسعار)، ثمّ يتغيّر سعرُ القطعة، ثمّ يصل الإشعارُ */
    private function card(?float $receipt, bool $boutiquePriceMoves): array
    {
        $this->checkout($this->items() + ['pay' => 'card'])->assertOk();
        $intent = StorePaymentIntent::sole();
        if ($boutiquePriceMoves) {
            $this->silver->update(['price' => 25]);
        }
        if ($receipt !== null) {
            $this->receiptLands($receipt);
        }
        $this->paid($intent);

        return $this->written();
    }

    /** أرقامُ main حرفًا حين لا استلام: وبعد استلامٍ متداخل يتبع البطاقةَ حصّةُ المحلّ وحدَها (وردتان × 0.5 للوحدة، وكمّيّتان) */
    private const BASE = ['dues' => [['recipe', 14.0, 7.0], ['addon', 9.0, 9.0]], 'item_cost' => 9.0, 'addon_cost' => 9.0, 'cogs' => 27.0, 'payable' => 23.0, 'inventory' => -4.0];

    private const AFTER_RECEIPT = ['dues' => [['recipe', 14.0, 7.0], ['addon', 9.0, 9.0]], 'item_cost' => 10.0, 'addon_cost' => 9.0, 'cogs' => 29.0, 'payable' => 23.0, 'inventory' => -6.0];

    public function test_a_cod_sale_without_a_receipt_is_what_main_writes(): void
    {
        $this->assertEquals(self::BASE, $this->cod(null));
    }

    public function test_a_cod_sale_with_a_receipt_moves_only_the_shops_share(): void
    {
        $this->assertEquals(self::AFTER_RECEIPT, $this->cod(1.5));
    }

    public function test_a_card_sale_without_a_receipt_is_what_main_writes(): void
    {
        $this->assertEquals(self::BASE, $this->card(null, false));
    }

    public function test_a_card_sale_keeps_the_dues_pinned_before_the_bank_when_the_boutique_price_moves(): void
    {
        $this->assertEquals(self::BASE, $this->card(null, true));
        $this->assertSame(7.0, (float) $this->silver->fresh()->price - 18.0, 'سعرُ القطعة تحرّك فعلًا بعد فتح الدفع');
    }

    public function test_a_card_sale_pinned_before_the_bank_with_a_receipt_moves_only_the_shops_share(): void
    {
        $this->assertEquals(self::AFTER_RECEIPT, $this->card(1.5, true));
    }
}
