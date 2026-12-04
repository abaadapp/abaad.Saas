<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Demo;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/** جرسٌ يذكّر بمبيعات بوتيكٍ من شهرٍ مضى لم تُسوَّ — لا يُصدر كشفًا ولا يقيّد شيئًا. */
class ABoutiqueWithOldUnsettledSalesRingsTheBellTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Boutique $boutique;

    private Product $piece;

    private Branch $branch;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'storefront.ribbon_english_checkout_businesses' => [],
            'storefront.ribbon_gift_card_product_businesses' => [],
            'storefront.ribbon_free_gift_card_message_businesses' => [],
        ]);
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        [$this->shop, $this->owner] = $this->makeShop('متجر', 'r@abaad.om', true);
        $this->branch = Branch::where('business_id', $this->shop->id)->firstOrFail();
        $this->actingAs($this->owner);
        $this->post(route('admin.finance.banks.store'), ['bank_name' => 'بنك', 'opening_balance' => 1000, 'opening_date' => '2027-01-01'])->assertSessionHasNoErrors();
        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->piece = Product::create(['business_id' => $this->shop->id, 'name' => 'عطر', 'price' => 50, 'cost' => 30, 'quantity' => 100, 'alert_qty' => 1,
            'active' => true, 'published' => true, 'boutique_id' => $this->boutique->id]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $this->piece->id, 'quantity' => 50]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array{0: Business, 1: User} */
    private function makeShop(string $name, string $email, bool $hosts): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => $hosts]);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        return [$shop, $owner];
    }

    private function sellOn(string $at): void
    {
        Carbon::setTestNow($at);
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $this->piece->id, 'name' => 'عطر', 'qty' => 2, 'price' => 50]], 'payment_method' => 'نقدي',
        ])->assertOk();
        Carbon::setTestNow('2027-02-10 10:00:00');
    }

    private function keys(): array
    {
        return array_column(Demo::notifications(), 'key');
    }

    public function test_a_sale_of_a_past_month_without_its_sheet_rings_the_owner(): void
    {
        $this->sellOn('2027-01-15 11:00:00');

        $this->assertContains('boutique-unsettled-'.$this->boutique->id, $this->keys());
        $row = collect(Demo::notifications())->firstWhere('key', 'boutique-unsettled-'.$this->boutique->id);
        $this->assertStringContainsString('2027-01', $row['text']);
        $this->assertStringContainsString('بوتيك لمى', $row['text']);
    }

    public function test_the_running_month_is_not_reminded(): void
    {
        $this->sellOn('2027-02-05 11:00:00');

        $this->assertNotContains('boutique-unsettled-'.$this->boutique->id, $this->keys());
    }

    public function test_issuing_the_sheet_silences_it_and_the_reminder_itself_writes_nothing(): void
    {
        $this->sellOn('2027-01-15 11:00:00');
        $entries = JournalEntry::count();
        $this->keys();
        $this->assertSame($entries, JournalEntry::count());

        $this->post(route('admin.boutiques.settle', $this->boutique->id), ['period' => '2027-01'])->assertSessionHasNoErrors();

        $this->assertNotContains('boutique-unsettled-'.$this->boutique->id, $this->keys());
    }

    public function test_a_shop_that_does_not_host_boutiques_and_another_shops_sale_never_ring(): void
    {
        [$other, $otherOwner] = $this->makeShop('آخر', 'o@abaad.om', false);
        $this->sellOn('2027-01-15 11:00:00');

        $this->actingAs($otherOwner);
        $this->assertSame([], array_values(array_filter($this->keys(), fn ($k) => str_starts_with($k, 'boutique-unsettled-'))));
    }

    public function test_staff_without_the_issue_action_are_not_reminded(): void
    {
        $this->sellOn('2027-01-15 11:00:00');
        $cashier = User::create(['business_id' => $this->shop->id, 'name' => 'كاشير', 'email' => 'c@abaad.om', 'password' => bcrypt('x'), 'role' => 'cashier', 'status' => 'نشط']);

        $this->actingAs($cashier);
        $this->assertNotContains('boutique-unsettled-'.$this->boutique->id, $this->keys());
    }
}
