<?php

namespace Tests\Feature;

use App\Models\Plan;
use App\Models\Setting;
use App\Support\Billing;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\SubscriptionAddons;
use Tests\TestCase;

/**
 * للباقة اسمٌ عربيٌّ واسمٌ إنجليزيّ اختياريّ؛ والفاتورةُ الجديدة تحمل اسمَ لغتها يومَ إصدارها، وما صدر قبلُ
 * لا يتبدّل اسمُه ولو عُدّلت الباقة. والأسعارُ لا يمسّها شيء.
 *
 * بياناتٌ وهميّةٌ كلُّها.
 */
class APlanIsNamedInArabicAndEnglishTest extends TestCase
{
    use RefreshDatabase;
    use SubscriptionAddons;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->seedPlans();
        $this->launch();
    }

    private function language(string $lang): void
    {
        Setting::updateOrCreate(['business_id' => null, 'key' => 'platform_invoice_language'], ['value' => $lang]);
    }

    public function test_the_migration_fills_the_known_codes_only_where_empty_and_leaves_the_rest(): void
    {
        $basic = $this->plans['basic'];
        $enterprise = $this->plans['enterprise'];
        $other = Plan::create(['name' => 'باقةٌ بلا رمز', 'monthly_price' => 1, 'yearly_price' => 10]);
        $basic->update(['name_en' => null]);
        $enterprise->update(['name_en' => 'Corporate (written by hand)']);
        $prices = Plan::orderBy('id')->get(['id', 'monthly_price', 'yearly_price', 'name', 'capabilities', 'max_branches'])->toArray();

        (require database_path('migrations/2027_01_10_100000_plans_have_an_english_name.php'))->up();

        $this->assertSame('Basic plan', $basic->fresh()->name_en);
        $this->assertSame('Corporate (written by hand)', $enterprise->fresh()->name_en, 'ما كتبه المدير لا يُمسّ');
        $this->assertNull($other->fresh()->name_en, 'ما لا رمزَ له يبقى فارغًا');
        $this->assertSame($prices, Plan::orderBy('id')->get(['id', 'monthly_price', 'yearly_price', 'name', 'capabilities', 'max_branches'])->toArray());
    }

    public function test_the_name_in_a_language_falls_back_to_arabic(): void
    {
        $plan = $this->plans['basic'];
        $plan->update(['name_en' => 'Starter']);

        $this->assertSame('Starter', $plan->nameIn('en'));
        $this->assertSame($plan->name, $plan->nameIn('ar'));
        $plan->update(['name_en' => '  ']);
        $this->assertSame($plan->name, $plan->fresh()->nameIn('en'));
    }

    public function test_a_renewal_carries_the_name_of_the_paper_language(): void
    {
        $this->plans['basic']->update(['name_en' => 'Starter plan']);

        $this->language('en');
        [$shop] = $this->shop();
        $english = Billing::renew($shop, 'monthly')['invoice']->fresh();
        $this->assertSame('Starter plan', $english->paper['quote']['plan']['name'] ?? null);
        $this->assertStringContainsString('Starter plan', $english->paper['quote']['lines'][0]['name']);

        $this->language('ar');
        [$shop2] = $this->shop('basic', 'second@shop.om');
        $arabic = Billing::renew($shop2, 'monthly')['invoice']->fresh();
        $this->assertSame($this->plans['basic']->name, $arabic->paper['quote']['plan']['name']);
        $this->assertStringContainsString($this->plans['basic']->name, $arabic->paper['quote']['lines'][0]['name']);
    }

    public function test_an_upgrade_in_english_names_the_target_plan_in_english(): void
    {
        $this->plans['professional']->update(['name_en' => 'Pro plan']);
        $this->language('en');
        [$shop] = $this->shop();

        $invoice = Billing::upgrade($shop, $this->plans['professional'], 'monthly')['invoice']->fresh();

        $this->assertSame('Pro plan', $invoice->paper['quote']['plan']['name']);
        $this->assertStringContainsString('Pro plan', $invoice->paper['quote']['lines'][0]['name']);
    }

    public function test_a_plan_without_an_english_name_is_written_in_arabic_on_an_english_invoice(): void
    {
        $this->plans['basic']->update(['name_en' => null]);
        $this->language('en');
        [$shop] = $this->shop();

        $invoice = Billing::renew($shop, 'monthly')['invoice']->fresh();

        $this->assertSame('en', $invoice->paper['language']);
        $this->assertSame($this->plans['basic']->name, $invoice->paper['quote']['plan']['name']);
    }

    public function test_an_issued_invoice_keeps_its_wording_when_the_plan_names_change(): void
    {
        $this->plans['basic']->update(['name_en' => 'Starter plan']);
        $this->language('en');
        [$shop] = $this->shop();
        $invoice = Billing::renew($shop, 'monthly')['invoice']->fresh();
        $before = $invoice->paper;

        $this->plans['basic']->update(['name_en' => 'Renamed', 'name' => 'اسمٌ جديد']);

        $this->assertSame($before, $invoice->fresh()->paper);
        $this->assertSame('Starter plan', $invoice->fresh()->paper['quote']['plan']['name']);
    }

    public function test_the_platform_admin_saves_the_english_name_and_prices_stay(): void
    {
        $plan = $this->plans['basic'];
        $monthly = $plan->monthly_price;
        $yearly = $plan->yearly_price;

        $this->actingAs($this->platform)->put(route('super-admin.plans.update', $plan->id), [
            'name' => $plan->name, 'name_en' => ' Basic edition ',
            'monthly_price' => $monthly, 'yearly_price' => $yearly,
        ])->assertSessionHasNoErrors();

        $fresh = $plan->fresh();
        $this->assertSame('Basic edition', $fresh->name_en);
        $this->assertEquals($monthly, $fresh->monthly_price);
        $this->assertEquals($yearly, $fresh->yearly_price);

        $this->actingAs($this->platform)->put(route('super-admin.plans.update', $plan->id), [
            'name' => $plan->name, 'name_en' => str_repeat('x', 101),
            'monthly_price' => $monthly, 'yearly_price' => $yearly,
        ])->assertSessionHasErrors('name_en');

        $this->actingAs($this->platform)->put(route('super-admin.plans.update', $plan->id), [
            'name' => $plan->name, 'name_en' => '', 'monthly_price' => $monthly, 'yearly_price' => $yearly,
        ])->assertSessionHasNoErrors();
        $this->assertNull($plan->fresh()->name_en);
    }

    public function test_a_merchant_cannot_set_the_english_name(): void
    {
        [, $owner] = $this->shop();
        $plan = $this->plans['basic'];

        $this->actingAs($owner)->put(route('super-admin.plans.update', $plan->id), [
            'name' => $plan->name, 'name_en' => 'Hacked',
            'monthly_price' => 1, 'yearly_price' => 1,
        ])->assertForbidden();

        $this->assertNull($plan->fresh()->name_en);
    }
}
