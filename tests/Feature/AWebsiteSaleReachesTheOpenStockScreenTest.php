<?php

namespace Tests\Feature;

use App\Support\LiveStamp;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\RibbonShopAtCheckout;
use Tests\TestCase;

/**
 * بيعُ الموقع بلا موظّفٍ داخل: الزائرُ لا متجرَ له، فيحرّك الختمَ العامّ
 * (`LiveStamp::GLOBAL_LOUD`) — والشاشةُ المفتوحة عند صاحب المتجر تتحدّث به.
 *
 * وأبوابُ اللوحة والصندوق: `AnOpenStockScreenLearnsOfEveryStockDoorTest`.
 */
class AWebsiteSaleReachesTheOpenStockScreenTest extends TestCase
{
    use RefreshDatabase;
    use RibbonShopAtCheckout;

    public function test_a_visitors_order_moves_the_owners_stamp_and_shows_the_new_quantity(): void
    {
        $this->openRibbon();
        LiveStamp::flush();
        $stamp = fn () => $this->actingAs($this->owner)->getJson(route('admin.live.stamp'))->assertOk()->json('v');
        $before = $stamp();
        auth()->logout();

        $this->checkout(['items' => [['id' => $this->rose->id, 'qty' => 2]]])->assertOk();

        $this->assertNotSame($before, $stamp(), 'بيعُ الموقع لم يحرّك ختمًا — فلا تتحدّث شاشةٌ مفتوحة');
        foreach (['admin.inventory.index' => 'inventory', 'admin.products.index' => 'products'] as $route => $rows) {
            $this->actingAs($this->owner)->get(route($route))->assertOk()
                ->assertInertia(fn ($page) => $page->where($rows.'.0.id', $this->rose->id)->where($rows.'.0.qty', 48));
        }
    }
}
