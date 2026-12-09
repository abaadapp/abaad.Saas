<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * قائمةُ المنتجات تجد الصنفَ بأيّ اسمٍ حُفظ له — وبرمزه وباركوده — أيًّا كانت لغةُ الشاشة.
 *
 * والأسماءُ كما كتبها التاجر: عربيّة، وإنجليزيّة، ومختلطة، وبأرقامٍ عربيّة.
 * والبحثُ يطبّعها للمطابقة وحدها (`Search::match`) — ولا يمسّ ما حُفظ.
 */
class TheProductsListFindsAProductByEitherNameTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    /** @var array<string, Product> */
    private array $p = [];

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'ورود الكلمات', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => uniqid('o', true).'@words.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);

        $this->p = [
            'large' => $this->product($this->shop, 'باقة ورد Large', sku: 'BQ-1'),
            'bag' => $this->product($this->shop, 'حقيبة ورد', 'Flower Bag', barcode: '6291041500213'),
            'mixed' => $this->product($this->shop, 'Flower Bag ورد', sku: 'FB-3'),
            'mohammed' => $this->product($this->shop, 'محمد ٢'),
            'ahmed' => $this->product($this->shop, 'أحمد'),
            'rose' => $this->product($this->shop, 'ورد', 'Rose', sku: 'X-9'),
            'red' => $this->product($this->shop, 'ورد أحمر'),
        ];

        // متجرٌ آخر بالأسماء نفسها — لا يظهر منه شيء
        $neighbour = Business::create(['name' => 'المتجر الجار', 'status' => 'نشط']);
        $this->product($neighbour, 'حقيبة ورد', 'Flower Bag', barcode: '6291041500213');
        $this->product($neighbour, 'ورد', 'Rose');
    }

    private function product(Business $shop, string $name, ?string $en = null, ?string $sku = null, ?string $barcode = null): Product
    {
        return Product::create([
            'business_id' => $shop->id, 'name' => $name, 'name_en' => $en, 'sku' => $sku, 'barcode' => $barcode,
            'price' => 5, 'cost' => 1, 'quantity' => 3, 'active' => true,
        ]);
    }

    /** @return list<int> معرّفاتُ ما ظهر، بترتيب الشاشة */
    private function found(string $q, string $locale, array $extra = []): array
    {
        $ids = null;
        $this->actingAs($this->owner)->withSession(['locale' => $locale])
            ->get(route('admin.products.index', ['q' => $q] + $extra))
            ->assertOk()
            ->assertInertia(function (Assert $page) use (&$ids) {
                $page->where('products', function ($rows) use (&$ids) {
                    $ids = collect($rows)->pluck('id')->map(fn ($id) => (int) $id)->all();

                    return true;
                });
            });

        return $ids;
    }

    /** @param  list<string>  $keys */
    private function ids(array $keys): array
    {
        return array_map(fn ($k) => $this->p[$k]->id, $keys);
    }

    public function test_either_name_any_order_and_the_common_variants_in_both_interfaces(): void
    {
        $cases = [
            'flower' => ['bag', 'mixed'],
            'FLOWER bag' => ['bag', 'mixed'],
            'حقيبه' => ['bag'],
            'ورد large' => ['large'],
            'large ورد' => ['large'],
            'bag ورد' => ['bag', 'mixed'],
            '2' => ['bag', 'mohammed'], // والباركود فيه 2
            'محمد 2' => ['mohammed'],
            'احمد' => ['ahmed'],
            'احمر' => ['red'],
            'bq' => ['large'],
            'rose' => ['rose'],
            'ورد تغليف' => [],
        ];

        foreach (['ar', 'en'] as $locale) {
            foreach ($cases as $q => $keys) {
                $found = $this->found($q, $locale);
                sort($found);
                $want = $this->ids($keys);
                sort($want);
                $this->assertSame($want, $found, "«{$q}» بواجهة {$locale}");
            }
        }
    }

    public function test_the_exact_code_then_the_exact_name_then_its_start_come_first(): void
    {
        foreach (['ar', 'en'] as $locale) {
            $this->assertSame($this->p['bag']->id, $this->found('6291041500213', $locale)[0], "الباركود التامّ أوّلًا بواجهة {$locale}");
            $this->assertSame($this->ids(['rose', 'red']), array_slice($this->found('ورد', $locale), 0, 2), "الاسم التامّ ثمّ ما يبدأ به بواجهة {$locale}");
        }
    }

    public function test_a_sort_the_merchant_chose_is_kept(): void
    {
        $byName = $this->found('ورد', 'ar', ['sort' => 'name', 'dir' => 'asc']);

        // ترتيبُ المحرّك نفسِه لأسماءٍ عربيّة — لا ترتيبُ PHP
        $this->assertSame(
            Product::whereIn('id', $byName)->orderBy('name')->orderByDesc('id')->pluck('id')->map(fn ($id) => (int) $id)->all(),
            $byName,
        );
    }

    public function test_nothing_typed_is_rewritten_by_searching(): void
    {
        $this->found('ورده 2 flower', 'en');

        foreach ($this->p as $product) {
            $this->assertSame($product->getRawOriginal('name'), Product::whereKey($product->id)->value('name'));
        }
        $this->assertSame('محمد ٢', Product::whereKey($this->p['mohammed']->id)->value('name'));
    }
}
