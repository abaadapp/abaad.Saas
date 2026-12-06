<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use App\Support\AccountingPolicies;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Support\ApprovedPolicyAvailability;
use Tests\TestCase;

/**
 * `boutique_line_rounding` أُتيحت في الكود وحدَها (طلبُ إتاحتها): تُشغَّل من بابها بتأكيد، بلا أن يكتب شيءٌ صفَّها، ويوقفها مقبضُ المنصّة،
 * ولا تُشغَّل لمتجرٍ لم يشغّلها صاحبُه، ولا يحمل التشغيلُ غيرَها. وملفُّ اعتمادها وحدَه يخصّها (`ApprovedPolicyAvailability`).
 */
class TheApprovedLineRoundingPolicyWorksThroughTheRealDoorTest extends TestCase
{
    use RefreshDatabase;

    private const KEY = 'boutique_line_rounding';

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        AccountingPolicies::fake(null);
        $this->shop = Business::create(['name' => 'متجر الباب', 'type' => 'عام', 'status' => 'نشط']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'door@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        AccountingPolicies::fake(null);
        parent::tearDown();
    }

    private function toggle(bool $on)
    {
        return $this->post(route('admin.settings.accountingPolicies.update'), ['key' => self::KEY, 'enabled' => $on ? '1' : '0', 'confirm' => true]);
    }

    public function test_it_is_available_approved_and_off_for_every_shop_until_its_owner_turns_it_on(): void
    {
        $this->assertTrue(AccountingPolicies::available(self::KEY));
        $this->assertContains(self::KEY, ApprovedPolicyAvailability::keys());
        $this->assertFalse(AccountingPolicies::on($this->shop->id, self::KEY));
        $this->assertSame([], DB::table('settings')->where('key', 'like', 'accounting_policy%')->get()->all(), 'لا صفَّ سياسةٍ قبل تشغيل المالك');
        $this->assertSame(['boutique_line_rounding' => true], collect(AccountingPolicies::REGISTRY)->only(self::KEY)->map(fn ($e) => $e['available'])->all());
    }

    public function test_the_owner_turns_it_on_and_off_through_the_door_alone_with_nothing_else_moving(): void
    {
        $row = collect(AccountingPolicies::panel($this->shop->id, $this->owner))->firstWhere('key', self::KEY);
        $this->assertTrue($row['available']);
        $this->assertNull($row['blocked']);

        $this->toggle(true)->assertSessionHasNoErrors();
        $this->assertTrue(AccountingPolicies::on($this->shop->id, self::KEY));
        $rows = DB::table('settings')->where('key', 'like', 'accounting_policy%')->pluck('key')->all();
        $this->assertSame([AccountingPolicies::PREFIX.self::KEY], $rows, 'شغّل البابُ غيرَها');

        $this->toggle(false)->assertSessionHasNoErrors();
        $this->assertFalse(AccountingPolicies::on($this->shop->id, self::KEY));
    }

    public function test_the_platform_kill_switch_stops_it_and_refuses_a_new_turn_on(): void
    {
        $this->toggle(true)->assertSessionHasNoErrors();
        DB::table('settings')->insert(['business_id' => null, 'key' => AccountingPolicies::KILL_PREFIX.self::KEY, 'value' => '0', 'created_at' => now(), 'updated_at' => now()]);
        $this->assertFalse(AccountingPolicies::on($this->shop->id, self::KEY));
        $this->toggle(false)->assertSessionHasNoErrors();
        $this->toggle(true)->assertSessionHasErrors('enabled');
    }

    public function test_a_policy_that_was_not_approved_is_still_refused_even_by_a_forged_request(): void
    {
        foreach (array_keys(AccountingPolicies::REGISTRY) as $key) {
            if (in_array($key, ApprovedPolicyAvailability::keys(), true)) {
                continue;
            }
            $this->post(route('admin.settings.accountingPolicies.update'), ['key' => $key, 'enabled' => '1', 'confirm' => true])->assertSessionHasErrors();
            $this->assertFalse(AccountingPolicies::on($this->shop->id, $key), $key);
        }
    }
}
