<?php

namespace Tests\Feature;

use App\Exceptions\BoutiqueKeepsItsHistory;
use App\Models\ActivityLog;
use App\Models\Boutique;
use App\Models\BoutiquePriceAgreement;
use App\Models\BoutiquePriceAgreementEnding;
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
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * إنهاءُ السعر المتّفق عليه، وقواعدُ التعارض، وحلُّ السعر يومًا يومًا (#349).
 *
 * القاعدةُ الواحدة: لا يسري سعرٌ إلّا باتّفاقٍ ساريَ اليوم. فإن انتهى أو أُنهي أو لم يوجد: القطعةُ بسعرها وعمولتها
 * العاديّين — لا يُستعاد سعرٌ قديم. والتاريخُ لا يُمسّ: الإنهاءُ سطرٌ يُضاف، والسعرُ يُحفظ على بند البيع ساعةَ البيع.
 */
class AnAgreedPriceCanBeEndedAndNeverFallsBackToAnOldOneTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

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
        $this->shop = $this->makeShop();
        $this->owner = $this->staff($this->shop, 'admin');
        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك أ', 'commission_rate' => 20, 'active' => true]);
        $this->ring = $this->product($this->shop, $this->boutique);
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::AGREED_PRICE, since: '2027-01-01');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function makeShop(): Business
    {
        $shop = Business::create(['name' => 'متجر '.(++$this->n), 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);

        return $shop;
    }

    private function staff(Business $shop, string $role, ?array $permissions = null, ?string $known = null): User
    {
        $user = User::create(['business_id' => $shop->id, 'name' => 'موظّف '.(++$this->n), 'email' => 'end-'.$this->n.'@abaadapp.om', 'password' => bcrypt('x'), 'role' => $role, 'status' => 'نشط', 'permissions' => $permissions]);
        $user->forceFill(['permissions_known' => $known])->save();

        return $user->fresh();
    }

    private function product(Business $shop, ?Boutique $boutique, string $name = 'خاتم'): Product
    {
        return Product::create(['business_id' => $shop->id, 'name' => $name, 'price' => 12, 'cost' => 0, 'quantity' => 1000, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique?->id]);
    }

    /** يكتب سطرًا بالباب المنخفض (يقبل بداياتٍ ماضية) — قواعدُ التعارض فيه، وقاعدةُ «لا قبل اليوم» في بابِ الشاشة وحده */
    private function line(string $from, ?string $to, float $price, ?Product $product = null, ?int $variant = null): BoutiquePriceAgreement
    {
        return BoutiquePolicy::record((int) $this->shop->id, $this->boutique, ['product_id' => ($product ?? $this->ring)->id, 'variant_id' => $variant, 'price' => $price, 'starts_on' => $from, 'ends_on' => $to, 'reference' => 'م'], $this->owner->id);
    }

    private function end(BoutiquePriceAgreement $a, string $on, string $ref = 'قرار'): BoutiquePriceAgreementEnding
    {
        return BoutiquePolicy::end((int) $this->shop->id, $this->boutique, (int) $a->id, $on, $ref, $this->owner->id);
    }

    private function priceOn(string $day, ?Product $product = null, ?int $variant = null): ?float
    {
        return BoutiquePolicy::agreed((int) $this->shop->id, $product ?? $this->ring, $variant, Carbon::parse($day.' 12:00'));
    }

    private function refused(callable $do, string $field): string
    {
        try {
            $do();
        } catch (ValidationException $e) {
            $this->assertArrayHasKey($field, $e->errors());

            return $e->errors()[$field][0];
        }
        $this->fail('لم يُرفض');
    }

    private function door(User $as, string $name, array $params, array $data = [])
    {
        return $this->actingAs($as)->postJson(route($name, $params), $data);
    }

    private function sell(int $qty = 1): Order
    {
        $this->actingAs($this->owner)->postJson('/pos/checkout', ['items' => [['id' => $this->ring->id, 'name' => 'خاتم', 'qty' => $qty, 'price' => 12]], 'payment_method' => 'نقدي', 'client_uuid' => uniqid('p', true)])->assertOk();

        return Order::latest('id')->firstOrFail();
    }

    private function stamp(Order $o): array
    {
        $i = OrderItem::where('order_id', $o->id)->firstOrFail();

        return [$i->boutique_agreed_price === null ? null : (float) $i->boutique_agreed_price, $i->boutique_policy];
    }

    /* ═══════════ الحلّ يومًا يومًا ═══════════ */

    public function test_the_resolution_timeline_day_by_day(): void
    {
        $this->line('2027-02-01', null, 10);                 // دائم أوّل
        $this->line('2027-02-12', '2027-02-14', 7);          // عرضٌ مؤقّت يغلب داخل نافذته
        $p2 = $this->line('2027-02-20', null, 9);            // دائمٌ أحدثُ يحلّ محلَّ الأوّل من بدايته
        $this->end($p2, '2027-02-25');                        // يسري الإنهاء من 02-25: آخرُ يومٍ له 02-24

        $expect = [
            '2027-01-31' => null,
            '2027-02-01' => 10.0, '2027-02-11' => 10.0,
            '2027-02-12' => 7.0, '2027-02-13' => 7.0, '2027-02-14' => 7.0,
            '2027-02-15' => 10.0, '2027-02-19' => 10.0,
            '2027-02-20' => 9.0, '2027-02-24' => 9.0,
            // وبعد الإنهاء لا شيء: لا يعود الدائمُ الأوّل المُحلُّ محلَّه
            '2027-02-25' => null, '2027-03-30' => null,
        ];
        foreach ($expect as $day => $price) {
            $this->assertSame($price, $this->priceOn($day), $day);
        }
    }

    public function test_a_temporary_offer_inside_a_permanent_one_returns_to_it_and_an_ended_permanent_gives_nothing(): void
    {
        $perm = $this->line('2027-02-01', null, 10);
        $this->line('2027-02-12', '2027-02-14', 7);
        $this->end($perm, '2027-02-13');

        // الدائمُ أُنهي من 02-13: آخرُ يومٍ له 02-12 — والمؤقّتُ يغلب داخل نافذته ثمّ لا شيء
        $this->assertSame([7.0, 7.0, null], [$this->priceOn('2027-02-12'), $this->priceOn('2027-02-14'), $this->priceOn('2027-02-15')]);
        $this->assertSame(10.0, $this->priceOn('2027-02-11'));
        $this->assertNull($this->priceOn('2027-02-16'));
    }

    public function test_a_size_agreement_beats_the_product_wide_one_and_an_ended_size_falls_to_the_product(): void
    {
        $size = ProductVariant::create(['business_id' => $this->shop->id, 'product_id' => $this->ring->id, 'name' => 'كبير', 'price' => 12]);
        $this->line('2027-02-01', null, 10);
        $v = $this->line('2027-02-01', null, 6, variant: $size->id);
        $this->end($v, '2027-02-15');

        $this->assertSame([6.0, 10.0, 10.0], [$this->priceOn('2027-02-14', variant: $size->id), $this->priceOn('2027-02-15', variant: $size->id), $this->priceOn('2027-02-14')]);
    }

    public function test_the_resolution_is_off_with_the_policy_off_or_for_a_product_of_no_boutique(): void
    {
        $this->line('2027-02-01', null, 10);
        $plain = $this->product($this->shop, null, 'عادي');
        $this->assertNull($this->priceOn('2027-02-10', $plain));
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::AGREED_PRICE, on: false);
        $this->assertNull($this->priceOn('2027-02-10'));
    }

    /* ═══════════ قواعد التعارض ═══════════ */

    public function test_two_overlapping_temporary_offers_are_refused_and_adjacent_ones_are_not(): void
    {
        $first = $this->line('2027-02-10', '2027-02-20', 8);
        $this->refused(fn () => $this->line('2027-02-20', '2027-02-25', 7), 'starts_on');   // يوم مشترك
        $this->refused(fn () => $this->line('2027-02-05', '2027-02-10', 7), 'starts_on');
        $this->refused(fn () => $this->line('2027-02-12', '2027-02-14', 7), 'starts_on');   // داخلَه
        $this->refused(fn () => $this->line('2027-02-01', '2027-03-01', 7), 'starts_on');   // يحتويه
        $this->assertSame(1, BoutiquePriceAgreement::count());

        $this->line('2027-02-21', '2027-02-25', 7);     // متجاورٌ لا متقاطع
        $this->assertSame(2, BoutiquePriceAgreement::count());

        // وإنهاءٌ مبكّرٌ يُحرّر ما بعده
        $this->end($first, '2027-02-15');
        $this->line('2027-02-15', '2027-02-18', 6);
        $this->assertSame(3, BoutiquePriceAgreement::count());
    }

    public function test_the_same_start_day_and_kind_is_ambiguous_and_refused(): void
    {
        $this->line('2027-02-10', null, 10);
        $this->refused(fn () => $this->line('2027-02-10', null, 11), 'starts_on');
        $this->line('2027-02-10', '2027-02-12', 7);       // نوعٌ آخر ببداية اليوم نفسه: مؤقّتٌ يغلب داخل نافذته
        $this->assertSame([7.0, 10.0], [$this->priceOn('2027-02-11'), $this->priceOn('2027-02-13')]);
        // ومقاسٌ آخرُ لا يتعارض مع الصنف كلّه
        $size = ProductVariant::create(['business_id' => $this->shop->id, 'product_id' => $this->ring->id, 'name' => 'صغير', 'price' => 12]);
        $this->line('2027-02-10', null, 5, variant: $size->id);
        $this->assertSame(3, BoutiquePriceAgreement::count());
    }

    public function test_the_screen_door_refuses_a_start_before_today_and_the_low_door_does_not(): void
    {
        $this->door($this->owner, 'admin.boutiques.agreements.store', ['id' => $this->boutique->id], ['product_id' => $this->ring->id, 'price' => 9, 'starts_on' => '2027-02-09', 'reference' => 'م'])
            ->assertStatus(422)->assertJsonValidationErrors('starts_on');
        $this->assertSame(0, BoutiquePriceAgreement::count());
        $this->door($this->owner, 'admin.boutiques.agreements.store', ['id' => $this->boutique->id], ['product_id' => $this->ring->id, 'price' => 9, 'starts_on' => '2027-02-10', 'reference' => 'م'])->assertRedirect();
        $this->assertSame(1, BoutiquePriceAgreement::count());
    }

    public function test_the_conflict_messages_are_arabic(): void
    {
        $this->line('2027-02-10', '2027-02-20', 8);
        $msg = $this->refused(fn () => $this->line('2027-02-12', '2027-02-14', 7), 'starts_on');
        $this->assertStringContainsString('يتقاطع هذا العرض المؤقت', $msg);
        $this->assertStringContainsString('2027-02-10', $msg);
    }

    /* ═══════════ بابُ الإنهاء ═══════════ */

    private function agreementNow(): BoutiquePriceAgreement
    {
        return $this->line('2027-02-10', null, 9);
    }

    private function endBody(array $over = []): array
    {
        return $over + ['effective_on' => '2027-02-15', 'reference' => 'قرار 1'];
    }

    private function endUrlParams(BoutiquePriceAgreement $a, ?Boutique $b = null): array
    {
        return ['id' => ($b ?? $this->boutique)->id, 'agreement' => $a->id];
    }

    public function test_the_end_door_writes_one_ending_and_never_touches_the_agreement_row(): void
    {
        $a = $this->agreementNow();
        $before = DB::table('boutique_price_agreements')->where('id', $a->id)->first();

        $this->door($this->owner, 'admin.boutiques.agreements.end', $this->endUrlParams($a), $this->endBody())->assertRedirect();
        $this->assertEquals($before, DB::table('boutique_price_agreements')->where('id', $a->id)->first());
        $ending = BoutiquePriceAgreementEnding::firstOrFail();
        $this->assertSame(['2027-02-15', 'قرار 1', (int) $this->boutique->id, (int) $this->shop->id, (int) $this->owner->id], [$ending->effective_on->toDateString(), $ending->reference, (int) $ending->boutique_id, (int) $ending->business_id, (int) $ending->created_by]);
    }

    public function test_a_double_submit_writes_once_and_a_different_second_ending_is_refused(): void
    {
        $a = $this->agreementNow();
        $this->door($this->owner, 'admin.boutiques.agreements.end', $this->endUrlParams($a), $this->endBody())->assertRedirect();
        $this->door($this->owner, 'admin.boutiques.agreements.end', $this->endUrlParams($a), $this->endBody())->assertRedirect();
        $this->assertSame(1, BoutiquePriceAgreementEnding::count());
        $this->assertSame(1, ActivityLog::where('subject_type', 'boutique')->where('description', 'like', 'إنهاء سعر متفق عليه%')->count());

        $this->door($this->owner, 'admin.boutiques.agreements.end', $this->endUrlParams($a), $this->endBody(['effective_on' => '2027-02-18']))->assertStatus(422)->assertJsonValidationErrors('effective_on');
        $this->assertSame('2027-02-15', BoutiquePriceAgreementEnding::firstOrFail()->effective_on->toDateString());
    }

    public function test_the_database_itself_refuses_a_second_ending_for_one_agreement(): void
    {
        $a = $this->agreementNow();
        $this->end($a, '2027-02-15');
        $this->expectException(QueryException::class);
        DB::table('boutique_price_agreement_endings')->insert([
            'business_id' => $this->shop->id, 'boutique_id' => $this->boutique->id, 'boutique_price_agreement_id' => $a->id,
            'effective_on' => '2027-02-20', 'reference' => 'x', 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    public function test_the_ending_dates_are_validated(): void
    {
        $a = $this->line('2027-02-10', '2027-02-20', 9);   // مؤقّتٌ ينتهي 02-20
        $perm = $this->line('2027-03-01', null, 9);      // دائمٌ لم يبدأ

        $refuse = fn (BoutiquePriceAgreement $x, string $on, string $field = 'effective_on') => $this->door($this->owner, 'admin.boutiques.agreements.end', $this->endUrlParams($x), $this->endBody(['effective_on' => $on]))
            ->assertStatus(422)->assertJsonValidationErrors($field);
        $refuse($a, '2027-02-09');      // قبل اليوم
        $old = $this->line('2027-01-05', null, 4, $this->product($this->shop, $this->boutique, 'سوار'));   // بدأ من زمن: قبل اليوم وبعد بدايته
        $this->refused(fn () => $this->end($old, '2027-02-09'), 'effective_on');
        $refuse($a, '2027-02-10');      // في يوم بدايته
        $refuse($a, '2027-02-21');      // بعد نهايته: لا أثر
        $refuse($perm, '2027-03-01');   // في بدايته
        $refuse($perm, '2027-02-28');   // قبل بدايته
        $this->door($this->owner, 'admin.boutiques.agreements.end', $this->endUrlParams($a), $this->endBody(['effective_on' => '2027-02-20']))->assertRedirect();   // آخرُ يومٍ له 02-19
        $this->door($this->owner, 'admin.boutiques.agreements.end', $this->endUrlParams($perm), $this->endBody(['effective_on' => '2027-03-02']))->assertRedirect();
        $this->door($this->owner, 'admin.boutiques.agreements.end', $this->endUrlParams($perm), ['effective_on' => '2027-03-05'])->assertStatus(422)->assertJsonValidationErrors('reference');
        $this->assertSame(2, BoutiquePriceAgreementEnding::count());
        $this->assertSame([9.0, null], [$this->priceOn('2027-02-19'), $this->priceOn('2027-02-20')]);
    }

    public function test_an_agreement_that_already_expired_cannot_be_ended(): void
    {
        $a = $this->line('2027-01-01', '2027-01-31', 9);
        $this->door($this->owner, 'admin.boutiques.agreements.end', $this->endUrlParams($a), $this->endBody())->assertStatus(422);
        $this->assertSame(0, BoutiquePriceAgreementEnding::count());
    }

    public function test_the_end_door_matrix(): void
    {
        $a = $this->agreementNow();
        $money = ['products', 'expenses', 'finance', 'orders', Permissions::BOUTIQUE_VIEW, Permissions::BOUTIQUE_DUES, Permissions::BOUTIQUE_SETTLE];
        $noAction = $this->staff($this->shop, 'custom', $money, Permissions::ACTIONS_VERSION);
        $noIssue = $this->staff($this->shop, 'custom', ['products', 'orders', Permissions::BOUTIQUE_VIEW, Permissions::BOUTIQUE_DUES, Permissions::BOUTIQUE_AGREEMENTS], Permissions::ACTIONS_VERSION);
        $named = $this->staff($this->shop, 'custom', array_merge($money, [Permissions::BOUTIQUE_AGREEMENTS]), Permissions::ACTIONS_VERSION);
        $manager = $this->staff($this->shop, 'manager', Permissions::SECTIONS);

        foreach ([$noAction, $noIssue, $manager] as $user) {
            $this->door($user, 'admin.boutiques.agreements.end', $this->endUrlParams($a), $this->endBody())->assertForbidden();
        }
        $this->assertSame(0, BoutiquePriceAgreementEnding::count());
        $this->door($named, 'admin.boutiques.agreements.end', $this->endUrlParams($a), $this->endBody())->assertRedirect();
        $this->assertSame(1, BoutiquePriceAgreementEnding::count());
    }

    public function test_the_policy_off_closes_the_end_door_for_everyone(): void
    {
        $a = $this->agreementNow();
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::AGREED_PRICE, on: false);
        $this->door($this->owner, 'admin.boutiques.agreements.end', $this->endUrlParams($a), $this->endBody())->assertNotFound();
        $this->assertSame(0, BoutiquePriceAgreementEnding::count());
    }

    public function test_another_shops_boutique_or_agreement_or_a_foreign_id_is_refused(): void
    {
        $a = $this->agreementNow();
        $foreignShop = $this->makeShop();
        $foreignBoutique = Boutique::create(['business_id' => $foreignShop->id, 'name' => 'بوتيك غ', 'commission_rate' => 20, 'active' => true]);
        $foreignProduct = $this->product($foreignShop, $foreignBoutique, 'قرط');
        $foreign = BoutiquePriceAgreement::create(['business_id' => $foreignShop->id, 'boutique_id' => $foreignBoutique->id, 'product_id' => $foreignProduct->id, 'price' => 5, 'starts_on' => '2027-02-10', 'reference' => 'غ']);
        $other = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك ب', 'commission_rate' => 20, 'active' => true]);

        // بوتيكُ متجرٍ آخر: ٤٠٤
        $this->door($this->owner, 'admin.boutiques.agreements.end', ['id' => $foreignBoutique->id, 'agreement' => $foreign->id], $this->endBody())->assertNotFound();
        // اتفاقُ متجرٍ آخر عبر بوتيكي، واتفاقي عبر بوتيكٍ آخر لي، ومعرّفٌ لا وجودَ له: يُردّ ولا يُكتب شيء
        foreach ([[$this->boutique, $foreign->id], [$other, $a->id], [$this->boutique, 999999]] as [$b, $id]) {
            $this->door($this->owner, 'admin.boutiques.agreements.end', ['id' => $b->id, 'agreement' => $id], $this->endBody())->assertStatus(422)->assertJsonValidationErrors('agreement');
        }
        $this->assertSame(0, BoutiquePriceAgreementEnding::count());
    }

    public function test_an_ending_is_a_line_that_is_never_edited_or_deleted(): void
    {
        $ending = $this->end($this->agreementNow(), '2027-02-15');
        try {
            $ending->update(['effective_on' => '2027-02-20']);
            $this->fail('عُدّل إنهاء');
        } catch (\LogicException) {
            $this->assertSame('2027-02-15', $ending->fresh()->effective_on->toDateString());
        }
        $this->expectException(BoutiqueKeepsItsHistory::class);
        $ending->delete();
    }

    /* ═══════════ ما بيع لا يتغيّر ═══════════ */

    public function test_after_the_end_the_item_is_sold_by_the_normal_path_and_the_earlier_sale_keeps_its_price(): void
    {
        $a = $this->line('2027-02-10', null, 8);
        $first = $this->sell();
        $this->assertSame(8.0, $this->stamp($first)[0]);
        $this->end($a, '2027-02-12');

        Carbon::setTestNow('2027-02-12 10:00:00');
        $after = $this->sell();
        // لا سعرَ متّفقًا عليه: البندُ بالقاعدة القائمة، لا يُستعاد 8
        $this->assertNull($this->stamp($after)[0]);
        // والأوّلُ كما بيع، والاتفاقُ وإنهاؤه باقيان
        $this->assertSame(8.0, $this->stamp($first)[0]);
        $this->assertSame([1, 1], [BoutiquePriceAgreement::count(), BoutiquePriceAgreementEnding::count()]);
    }

    public function test_a_new_price_is_a_new_line_and_sold_items_keep_the_price_they_were_sold_with(): void
    {
        $this->line('2027-02-10', null, 8);
        $first = $this->sell();
        $this->door($this->owner, 'admin.boutiques.agreements.store', ['id' => $this->boutique->id], ['product_id' => $this->ring->id, 'price' => 9, 'starts_on' => '2027-02-15', 'reference' => 'م 2'])->assertRedirect();
        $this->assertSame(2, BoutiquePriceAgreement::count());
        $this->assertSame(8.0, $this->stamp($this->sell())[0]);

        Carbon::setTestNow('2027-02-15 10:00:00');
        $this->assertSame(9.0, $this->stamp($this->sell())[0]);
        $this->assertSame(8.0, $this->stamp($first)[0]);
        // والقديمُ كما كُتب: لم يُعدَّل ولم يُحذف
        $this->assertSame([8.0, 9.0], BoutiquePriceAgreement::orderBy('id')->get()->map(fn ($r) => (float) $r->price)->all());
    }

    /* ═══════════ شاشةُ الصفحة ═══════════ */

    public function test_the_page_lists_the_ending_and_offers_end_only_where_it_still_matters(): void
    {
        $live = $this->line('2027-02-10', null, 8);
        $gone = $this->line('2027-01-01', '2027-01-31', 6);
        $this->end($live, '2027-02-20');

        $rows = collect($this->actingAs($this->owner)->get(route('admin.boutiques.show', $this->boutique->id))->assertOk()->viewData('page')['props']['agreements'])->keyBy('id');
        $this->assertSame(['ending', 'ended'], [$rows[$live->id]['state'], $rows[$gone->id]['state']]);
        $this->assertSame([false, false], [$rows[$live->id]['can_end'], $rows[$gone->id]['can_end']]);
        $this->assertSame(['2027-02-20', 'قرار', $this->owner->name], [$rows[$live->id]['ending']['effective_on'], $rows[$live->id]['ending']['reference'], $rows[$live->id]['ending']['by']]);
        $this->assertSame('2027-02-19', $rows[$live->id]['last_day']);
        $this->assertNull($rows[$gone->id]['ending']);

        $open = $this->line('2027-03-01', null, 7);
        $rows = collect($this->actingAs($this->owner)->get(route('admin.boutiques.show', $this->boutique->id))->viewData('page')['props']['agreements'])->keyBy('id');
        $this->assertSame(['upcoming', true], [$rows[$open->id]['state'], $rows[$open->id]['can_end']]);
    }
}
