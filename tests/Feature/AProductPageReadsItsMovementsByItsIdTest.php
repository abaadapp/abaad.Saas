<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * صفحةُ الصنف تقرأ حركاتِه بمعرّفه لا باسمه.
 *
 * `PageController::productsShow` كانت تأخذ حركاتِ المتجر كلَّها ثمّ تُرشِّحها
 * بمساواة `product_name`: صنفان بالاسم نفسه يرى كلٌّ منهما حركاتِ الآخر،
 * ومن غيّر اسمَ صنفه اختفت حركاتُه القديمة من صفحته.
 * والحركاتُ التاريخيّةُ بلا `product_id` تبقى ظاهرةً لصنفٍ بالاسم نفسه.
 */
class AProductPageReadsItsMovementsByItsIdTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Business $other;

    private User $owner;

    private Branch $main;

    private Branch $second;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->shop = $this->shop('متجر');
        $this->other = $this->shop('متجر آخر');
        $this->main = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->second = Branch::create(['business_id' => $this->shop->id, 'name' => 'الفرع الثاني']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
    }

    private function shop(string $name): Business
    {
        $b = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $b->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($b->id);

        return $b;
    }

    private function product(Business $b, string $name): Product
    {
        return Product::create(['business_id' => $b->id, 'name' => $name, 'price' => 5, 'cost' => 1, 'quantity' => 10, 'alert_qty' => 0, 'active' => true, 'published' => true]);
    }

    private function move(Business $b, ?Product $p, string $name, string $qty, ?Branch $branch = null): InventoryMovement
    {
        return InventoryMovement::create([
            'business_id' => $b->id, 'branch_id' => $branch?->id, 'product_id' => $p?->id, 'product_name' => $name,
            'type' => 'تعديل يدوي', 'quantity' => $qty, 'employee_name' => 'المالك',
        ]);
    }

    /** @return array<int,string> كميّاتُ الحركات الظاهرة في صفحة الصنف */
    private function shown(Product $p): array
    {
        $props = $this->actingAs($this->owner)->get(route('admin.products.show', $p->id))->assertOk()->viewData('page')['props'];

        return array_column($props['movements'], 'qty');
    }

    public function test_two_products_with_the_same_name_do_not_see_each_others_movements(): void
    {
        $a = $this->product($this->shop, 'وردة');
        $b = $this->product($this->shop, 'وردة');
        $this->move($this->shop, $a, 'وردة', '+1');
        $this->move($this->shop, $b, 'وردة', '+2');

        $this->assertSame(['+1'], $this->shown($a));
        $this->assertSame(['+2'], $this->shown($b));
    }

    public function test_a_renamed_product_keeps_its_old_movements(): void
    {
        $a = $this->product($this->shop, 'الاسم القديم');
        $this->move($this->shop, $a, 'الاسم القديم', '+3');
        $a->update(['name' => 'الاسم الجديد']);
        $this->move($this->shop, $a, 'الاسم الجديد', '-1');

        $this->assertEqualsCanonicalizing(['+3', '-1'], $this->shown($a));
    }

    public function test_another_shops_movements_never_leak(): void
    {
        $mine = $this->product($this->shop, 'وردة');
        $theirs = $this->product($this->other, 'وردة');
        $this->move($this->shop, $mine, 'وردة', '+1');
        $this->move($this->other, $theirs, 'وردة', '+9');
        // حتى لو حمل صفُّ المتجر الآخر معرّفَ صنفي بالخطأ
        $this->move($this->other, $mine, 'وردة', '+8');

        $this->assertSame(['+1'], $this->shown($mine));
    }

    public function test_legacy_movements_without_an_id_stay_visible_by_name(): void
    {
        $a = $this->product($this->shop, 'وردة');
        $this->move($this->shop, $a, 'وردة', '+1');
        $this->move($this->shop, null, 'وردة', '+7');
        $this->move($this->shop, null, 'صنفٌ آخر', '+6');

        $this->assertEqualsCanonicalizing(['+1', '+7'], $this->shown($a));
    }

    public function test_every_branchs_movements_of_the_product_show_and_only_its_own(): void
    {
        $a = $this->product($this->shop, 'وردة');
        $b = $this->product($this->shop, 'زنبق');
        $this->move($this->shop, $a, 'وردة', '+1', $this->main);
        $this->move($this->shop, $a, 'وردة', '+2', $this->second);
        $this->move($this->shop, $b, 'زنبق', '+5', $this->second);

        $this->assertEqualsCanonicalizing(['+1', '+2'], $this->shown($a));
    }

    public function test_the_page_shows_the_six_latest_of_the_product_even_when_the_shop_has_many_others(): void
    {
        $a = $this->product($this->shop, 'وردة');
        $b = $this->product($this->shop, 'زنبق');
        for ($i = 1; $i <= 8; $i++) {
            $this->move($this->shop, $a, 'وردة', '+'.$i);
        }
        $this->move($this->shop, $b, 'زنبق', '+99');

        $this->assertSame(['+8', '+7', '+6', '+5', '+4', '+3'], $this->shown($a));
    }
}
