<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\Setting;
use App\Support\BoutiquePartialReturns;
use App\Support\CustomerInvoiceEdits;
use App\Support\InvoiceLoyalty;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\CarriesCase3Shop;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * نقاطُ الولاء على طلبٍ فيه قطعةُ بوتيك — بالمسارات المسموحة بعد #382 (تعويضٌ عن اختبارَين انتقلا إلى صنفٍ بلا بوتيك لإرجاع المبلغ وحده):
 * الإرجاع بالبنود، وإلغاء الطلب، وخصمٌ مسمّى (الحالة ٣). لا صيغةَ نقاطٍ تغيّرت: الأرقامُ من قاعدة الاكتساب نفسِها (٥ نقاط للريال).
 */
class CaseThreePointsTest extends TestCase
{
    use CarriesCase3Shop;
    use RefreshDatabase;
    use TurnsOnAccountingPolicies;

    protected function setUp(): void
    {
        parent::setUp();
        $this->case3Shop();
        foreach (['loyalty_enabled' => '1', 'loyalty_earn_rate' => '5'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function points(): int
    {
        return (int) $this->hotel->fresh()->points;
    }

    private function sold(): array
    {
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);   // 120 → 600 نقطة
        $this->assertSame(600, $this->points());

        return [$invoice, $invoice->orders()->firstOrFail()];
    }

    public function test_cancelling_a_boutique_order_takes_back_all_its_points_once(): void
    {
        [$invoice, $order] = $this->sold();

        $this->assertNull($this->c3Cancel($order));
        $this->assertSame(0, $this->points());

        $this->assertNull($this->c3Cancel($order), 'a second cancel');
        $this->assertSame(0, $this->points());
    }

    public function test_a_named_discount_moves_no_points_and_the_cancel_after_it_takes_back_exactly_what_was_earned(): void
    {
        [$invoice, $order] = $this->sold();
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id]));
        $this->assertSame(600, $this->points(), 'a discount does not reverse earned points');

        $this->assertNull($this->c3Cancel($order));
        // لا −50 ولا ازدواج: ما اكتُسب عن الطلب (600) يُسحب مرّةً
        $this->assertSame(0, $this->points());
    }

    public function test_other_points_of_the_customer_are_never_touched_by_the_cancel_of_a_discounted_order(): void
    {
        [$invoice, $order] = $this->sold();
        Customer::whereKey($this->hotel->id)->increment('points', 1000);
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id]));

        $this->assertNull($this->c3Cancel($order));
        $this->assertSame(1000, $this->points());
    }

    public function test_returning_the_boutique_piece_by_lines_reverses_its_share_of_the_points_and_a_discount_after_it_moves_none(): void
    {
        [$invoice, $order] = $this->sold();
        $key = (string) collect(CustomerInvoiceEdits::state($invoice->fresh())['lines'])->first(fn ($l) => str_starts_with((string) $l['description'], 'حقيبة') && $l['parent_key'] === null)['key'];

        $this->assertSame([], $this->c3Door($invoice, ['basis' => CustomerCreditNote::RETURN, 'lines' => [['key' => $key, 'quantity' => 1, 'pieces' => [['due' => null, 'back' => 1]]]]]));
        // 80 من 120: يبقى ثلثُ النقاط
        $this->assertSame(200, $this->points());

        // وبعد ردّ القطعة لا قطعةَ حيّة على الطلب: الخصمُ يصدر بلا تسمية (وتسميةُ طلبٍ بلا قطعة تُردّ كما في main)
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT]));
        $this->assertSame(200, $this->points());
    }
}
