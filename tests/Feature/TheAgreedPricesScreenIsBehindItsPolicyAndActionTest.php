<?php

namespace Tests\Feature;

use App\Exceptions\BoutiqueKeepsItsHistory;
use App\Models\ActivityLog;
use App\Models\Boutique;
use App\Models\BoutiquePriceAgreement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiquePolicy;
use App\Support\BoutiqueSwitches;
use App\Support\Ledger;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * شاشةُ الأسعار المتّفق عليها داخل صفحة البوتيك — خلف سياستها وفعلها.
 *
 * مطفأةً: لا مفتاحَ `agreements` في الصفحة لأحد (ولا لصاحب النشاط) والباب ٤٠٤. ومشغّلةً: لصاحب
 * النشاط ولمن سُمّي له الفعلُ مع إذن الإصدار وحدهما. والسطرُ يُضاف ولا يُعدَّل ولا يُحذف، ولا يغيّر
 * ما بيع قبله ولا ما صدر في ورقة.
 */
class TheAgreedPricesScreenIsBehindItsPolicyAndActionTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    /** أقسامُ المال وأفعالُه القائمة — يحملها صاحبُ الفعل ليُقاس الفعلُ وحده */
    private const MONEY = ['products', 'expenses', 'finance', 'orders', Permissions::BOUTIQUE_VIEW, Permissions::BOUTIQUE_DUES, Permissions::BOUTIQUE_SETTLE];

    private Business $shop;

    private User $owner;

    private Boutique $boutique;

    private Product $ring;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = $this->makeShop('متجر');
        $this->owner = $this->staff($this->shop, 'admin');
        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك أ', 'commission_rate' => 20, 'active' => true]);
        $this->ring = $this->product($this->shop, $this->boutique, 'خاتم');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function makeShop(string $name): Business
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);

        return $shop;
    }

    private function staff(Business $shop, string $role, ?array $permissions = null, ?string $known = null): User
    {
        $user = User::create([
            'business_id' => $shop->id, 'name' => 'موظّف '.(++$this->n), 'email' => 'agr-'.$this->n.'@abaadapp.om',
            'password' => bcrypt('x'), 'role' => $role, 'status' => 'نشط', 'permissions' => $permissions,
        ]);
        $user->forceFill(['permissions_known' => $known])->save();

        return $user->fresh();
    }

    private function named(array $extra): User
    {
        return $this->staff($this->shop, 'custom', array_merge(self::MONEY, $extra), Permissions::ACTIONS_VERSION);
    }

    private function product(Business $shop, ?Boutique $boutique, string $name): Product
    {
        return Product::create(['business_id' => $shop->id, 'name' => $name, 'price' => 12, 'cost' => 0, 'quantity' => 1000, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique?->id]);
    }

    private function on(string $from = '2027-02-01'): void
    {
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::AGREED_PRICE, since: $from);
    }

    private function props(User $as): array
    {
        return $this->actingAs($as)->get(route('admin.boutiques.show', $this->boutique->id))->assertOk()->viewData('page')['props'];
    }

    private function body(array $over = []): array
    {
        return $over + ['product_id' => $this->ring->id, 'price' => '9.500', 'starts_on' => '2027-02-10', 'reference' => 'اتفاق 1'];
    }

    private function agree(User $as, array $data, ?Boutique $on = null)
    {
        return $this->actingAs($as)->postJson(route('admin.boutiques.agreements.store', ($on ?? $this->boutique)->id), $data);
    }

    private function rows(): int
    {
        return BoutiquePriceAgreement::count();
    }

    public function test_with_the_policy_off_the_page_carries_no_agreements_for_anyone_and_the_door_is_closed(): void
    {
        foreach ([$this->owner, $this->named([Permissions::BOUTIQUE_AGREEMENTS]), $this->staff($this->shop, 'manager')] as $user) {
            $this->assertArrayNotHasKey('agreements', $this->props($user), $user->role);
        }
        $this->assertSame(404, $this->agree($this->owner, $this->body())->getStatusCode());
        $this->assertSame(404, $this->agree($this->named([Permissions::BOUTIQUE_AGREEMENTS]), $this->body())->getStatusCode());
        $this->assertSame(0, $this->rows());
    }

    public function test_with_the_policy_on_only_the_owner_and_a_named_holder_see_it_and_a_missing_action_is_refused(): void
    {
        $this->on();
        BoutiquePolicy::record((int) $this->shop->id, $this->boutique, ['product_id' => $this->ring->id, 'price' => 9, 'starts_on' => '2027-02-01', 'reference' => 'م-1'], $this->owner->id);

        $this->assertCount(1, $this->props($this->owner)['agreements']);
        $holder = $this->named([Permissions::BOUTIQUE_AGREEMENTS]);
        $this->assertCount(1, $this->props($holder)['agreements']);

        // بلا الفعل: لا مفتاحَ ولا كتابة (٤٠٣) — موظّفٌ قائمٌ بأقسام المال وقسمُه لا يرثه
        $without = $this->named([]);
        $manager = $this->staff($this->shop, 'manager', Permissions::SECTIONS);
        foreach ([$without, $manager] as $user) {
            $this->assertArrayNotHasKey('agreements', $this->props($user), $user->role);
            $this->assertSame(403, $this->agree($user, $this->body())->getStatusCode(), $user->role);
        }
        // وبالفعل بلا إذن الإصدار: لا يُرسم له ولا يكتب
        $noIssue = $this->staff($this->shop, 'custom', ['products', 'expenses', 'finance', 'orders', Permissions::BOUTIQUE_VIEW, Permissions::BOUTIQUE_DUES, Permissions::BOUTIQUE_AGREEMENTS], Permissions::ACTIONS_VERSION);
        $this->assertArrayNotHasKey('agreements', $this->props($noIssue));
        $this->assertSame(403, $this->agree($noIssue, $this->body())->getStatusCode());
        $this->assertSame(1, $this->rows());
    }

    public function test_the_list_is_this_boutiques_and_this_shops_with_its_state_today(): void
    {
        $this->on();
        $other = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك ب', 'commission_rate' => 20, 'active' => true]);
        $otherRing = $this->product($this->shop, $other, 'سوار');
        $foreignShop = $this->makeShop('متجر آخر');
        $foreignBoutique = Boutique::create(['business_id' => $foreignShop->id, 'name' => 'بوتيك ج', 'commission_rate' => 20, 'active' => true]);
        $foreignRing = $this->product($foreignShop, $foreignBoutique, 'قرط');

        $mine = fn (string $from, ?string $to, float $price) => BoutiquePolicy::record((int) $this->shop->id, $this->boutique, ['product_id' => $this->ring->id, 'price' => $price, 'starts_on' => $from, 'ends_on' => $to, 'reference' => 'م'], $this->owner->id);
        $mine('2027-01-01', '2027-01-31', 7);   // انتهى
        $mine('2027-02-01', null, 8);           // ساري
        $mine('2027-03-01', null, 9);           // لم يبدأ
        BoutiquePolicy::record((int) $this->shop->id, $other, ['product_id' => $otherRing->id, 'price' => 5, 'starts_on' => '2027-02-01', 'reference' => 'خ'], $this->owner->id);
        BoutiquePolicy::record((int) $foreignShop->id, $foreignBoutique, ['product_id' => $foreignRing->id, 'price' => 6, 'starts_on' => '2027-02-01', 'reference' => 'غ'], null);

        $rows = $this->props($this->owner)['agreements'];
        // والدائمُ الذي حلّ محلَّه دائمٌ أحدثُ منه يُقال «سينتهي» حتّى آخر يومٍ له، لا «ساري»
        $this->assertSame(['upcoming', 'ending', 'ended'], array_column($rows, 'state'));
        $this->assertSame([null, '2027-02-28', '2027-01-31'], array_column($rows, 'last_day'));
        $this->assertSame([9.0, 8.0, 7.0], array_column($rows, 'price'));
        $this->assertSame(['خاتم'], array_values(array_unique(array_column($rows, 'product'))));
        $this->assertSame($this->owner->name, $rows[0]['by']);
    }

    public function test_a_product_of_another_boutique_shop_or_a_foreign_variant_is_refused_and_nothing_is_written(): void
    {
        $this->on();
        $other = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك ب', 'commission_rate' => 20, 'active' => true]);
        $otherRing = $this->product($this->shop, $other, 'سوار');
        $foreignShop = $this->makeShop('متجر آخر');
        $foreignBoutique = Boutique::create(['business_id' => $foreignShop->id, 'name' => 'بوتيك ج', 'commission_rate' => 20, 'active' => true]);
        $foreignRing = $this->product($foreignShop, $foreignBoutique, 'قرط');
        $variant = ProductVariant::create(['business_id' => $this->shop->id, 'product_id' => $otherRing->id, 'name' => 'كبير', 'price' => 12]);

        $this->agree($this->owner, $this->body(['product_id' => $otherRing->id]))->assertStatus(422)->assertJsonValidationErrors('product_id');
        $this->agree($this->owner, $this->body(['product_id' => $foreignRing->id]))->assertStatus(422)->assertJsonValidationErrors('product_id');
        $this->agree($this->owner, $this->body(['variant_id' => $variant->id]))->assertStatus(422)->assertJsonValidationErrors('variant_id');
        // وبوتيكُ متجرٍ آخر لا يُرى أصلًا (٤٠٤)
        $this->agree($this->owner, $this->body(['product_id' => $foreignRing->id]), $foreignBoutique)->assertNotFound();
        $this->assertSame(0, $this->rows());
    }

    public function test_the_rules_of_the_existing_door_hold(): void
    {
        $this->on();
        $this->agree($this->owner, $this->body(['price' => '0']))->assertStatus(422)->assertJsonValidationErrors('price');
        $this->agree($this->owner, $this->body(['reference' => '']))->assertStatus(422)->assertJsonValidationErrors('reference');
        $this->agree($this->owner, $this->body(['starts_on' => '10/02/2027']))->assertStatus(422)->assertJsonValidationErrors('starts_on');
        $this->agree($this->owner, $this->body(['starts_on' => '2027-02-10', 'ends_on' => '2027-02-01']))->assertStatus(422)->assertJsonValidationErrors('ends_on');
        $this->assertSame(0, $this->rows());

        $this->agree($this->owner, $this->body(['ends_on' => '2027-02-20']))->assertRedirect();
        $row = BoutiquePriceAgreement::firstOrFail();
        $this->assertSame([(int) $this->shop->id, (int) $this->boutique->id, '2027-02-20', $this->owner->id], [(int) $row->business_id, (int) $row->boutique_id, $row->ends_on->toDateString(), (int) $row->created_by]);
    }

    public function test_a_double_submit_writes_one_line(): void
    {
        $this->on();
        $this->agree($this->owner, $this->body())->assertRedirect();
        $this->agree($this->owner, $this->body())->assertRedirect();
        $this->assertSame(1, $this->rows());
        $this->assertSame(1, ActivityLog::where('subject_type', 'boutique')->where('subject_id', $this->boutique->id)->where('action', 'created')->count());
    }

    public function test_a_line_is_never_edited_or_deleted_and_its_end_date_stops_it(): void
    {
        $this->on();
        BoutiquePolicy::record((int) $this->shop->id, $this->boutique, ['product_id' => $this->ring->id, 'price' => 8, 'starts_on' => '2027-02-01', 'ends_on' => '2027-02-12', 'reference' => 'م'], $this->owner->id);
        $row = BoutiquePriceAgreement::firstOrFail();

        $day = fn (string $d) => BoutiquePolicy::agreed((int) $this->shop->id, $this->ring, null, Carbon::parse($d.' 12:00'));
        $this->assertSame([null, 8.0, 8.0, null], [$day('2027-01-31'), $day('2027-02-01'), $day('2027-02-12'), $day('2027-02-13')]);

        $this->expectException(\LogicException::class);
        $row->update(['ends_on' => '2027-02-05']);
    }

    public function test_a_line_cannot_be_deleted(): void
    {
        $this->on();
        $this->agree($this->owner, $this->body())->assertRedirect();
        $this->expectException(BoutiqueKeepsItsHistory::class);
        BoutiquePriceAgreement::firstOrFail()->delete();
    }

    public function test_recording_a_price_changes_nothing_already_sold(): void
    {
        $this->on();
        $this->actingAs($this->owner)->postJson('/pos/checkout', ['items' => [['id' => $this->ring->id, 'name' => 'خاتم', 'qty' => 1, 'price' => 12]], 'payment_method' => 'نقدي', 'client_uuid' => uniqid('p', true)])->assertOk();
        $this->actingAs($this->owner);
        $before = OrderItem::where('order_id', Order::latest('id')->value('id'))->first()->only(['boutique_agreed_price', 'boutique_policy', 'total']);

        // اتفاقٌ يسري من اليوم — واليومُ فيه البيعُ الأوّل — يُسجَّل بعده
        $this->agree($this->owner, $this->body(['starts_on' => '2027-02-10', 'price' => '7']))->assertRedirect();
        $after = OrderItem::where('order_id', Order::latest('id')->value('id'))->first()->only(['boutique_agreed_price', 'boutique_policy', 'total']);
        $this->assertEquals($before, $after);
        $this->assertNull($after['boutique_agreed_price']);

        // وما يُباع بعده يحمله
        $this->postJson('/pos/checkout', ['items' => [['id' => $this->ring->id, 'name' => 'خاتم', 'qty' => 1, 'price' => 12]], 'payment_method' => 'نقدي', 'client_uuid' => uniqid('p', true)])->assertOk();
        $this->assertSame(7.0, (float) OrderItem::where('order_id', Order::latest('id')->value('id'))->value('boutique_agreed_price'));
    }
}
