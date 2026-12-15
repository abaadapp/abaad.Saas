<?php

namespace Tests\Feature;

use App\Models\CustomerCreditNote;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\CarriesCase3Shop;
use Tests\TestCase;

/**
 * ما دامت المعالجة (ب) غير متاحة لا يُرسل الخادمُ لصفحة الفاتورة شيئًا من خياراتها: لا `normal_room`، ولا قائمةَ طلبٍ لخصمٍ أو تصحيح،
 * ولا تلميحَ بتسمية الطلب في رسائل الرفض. ومشغّلةً (في الاختبار وحده، بسجلٍّ بديل) تُرسل — ضابطٌ إيجابيّ. وواجهتُها: Vitest
 * (`a-discount-names-the-boutique-order-it-was-for.test.tsx` و`boutique-b-options-are-hidden-while-unavailable.test.tsx`).
 */
class CaseThreeKeyHidesItsScreenTest extends TestCase
{
    use CarriesCase3Shop;
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function props($invoice): array
    {
        return $this->get(route('admin.customerInvoices.show', $invoice->id))->assertOk()->viewData('page')['props'];
    }

    public function test_while_the_key_is_off_the_page_sends_no_b_field_and_the_refusals_hint_no_naming(): void
    {
        $this->case3Shop('متجر الإخفاء', scoped: false);
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);
        $props = $this->props($invoice);

        $this->assertNotEmpty($props['invoice']['link_orders'], 'the plain order picker for a return is main\'s and stays');
        foreach ($props['invoice']['link_orders'] as $row) {
            $this->assertSame(['id', 'number', 'room', 'room_tax'], array_keys($row), 'no B field on an order choice');
        }
        $this->assertStringNotContainsString('normal_room', json_encode($props));

        // وما يُردّ لا يلمّح بتسمية الطلب: فوق السقف رسالتُه سقفُ المبلغ لا «سمِّ طلبًا»
        $over = implode(' ', $this->c3Door($invoice, ['amount' => 41, 'basis' => CustomerCreditNote::DISCOUNT]));
        $this->assertNotSame('', $over);
        $this->assertStringNotContainsString('سمِّ في الإشعار طلبًا', $over);
        $this->assertStringNotContainsString('سمِّ الطلب', $over);
    }

    public function test_with_the_key_on_in_tests_the_page_does_send_it(): void
    {
        $this->case3Shop('متجر الإظهار');
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);

        $first = $this->props($invoice)['invoice']['link_orders'][0];
        $this->assertSame(40.0, (float) $first['normal_room']);
    }
}
