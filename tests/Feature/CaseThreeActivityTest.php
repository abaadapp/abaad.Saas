<?php

namespace Tests\Feature;

use App\Models\CustomerCreditNote;
use App\Support\CustomerInvoices;
use App\Support\OrderStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\CarriesCase3Shop;
use Tests\TestCase;

/**
 * سطرُ إشعار الإلغاء يذكر مبلغَه ورقمَه وفاتورتَه وطلبَه، وحذفُ البيعة من المتحكّم يكتب سطرًا واحدًا لا اثنين.
 *
 * (وسطرُ إلغاء الطلب على مستوى الخدمة `OrderCorrection::cancel` — طلبُ المالك — لم يُنفَّذ: يغيّر لقطتين من main
 * (`AShopWithoutBoutiquesKeepsEveryFigureTest` و`ARemovedSaleLineChangesNothingElseTest`) فينتظر قرارَه؛ اقتراحُه في
 * `PROPOSAL-ACTIVITY-AT-SERVICE-LEVEL.patch`.)
 */
class CaseThreeActivityTest extends TestCase
{
    use CarriesCase3Shop;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->case3Shop();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function cancelLines($order): array
    {
        return DB::table('activity_logs')->where('business_id', $this->shop->id)->where('action', 'deleted')
            ->where('subject_type', 'order')->where('subject_id', $order->id)->pluck('description')->all();
    }

    private function discounted(): array
    {
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);
        $order = $invoice->orders()->firstOrFail();
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id]));

        return [$invoice, $order];
    }

    public function test_the_controller_path_writes_one_line_not_two(): void
    {
        [$invoice, $order] = $this->discounted();

        $this->delete(route('admin.orders.destroy', $order->number), ['pieces' => null])->assertSessionHasNoErrors();

        $this->assertSame(OrderStatus::CANCELLED, $order->fresh()->status);
        $lines = $this->cancelLines($order);
        $this->assertCount(1, $lines, json_encode($lines, JSON_UNESCAPED_UNICODE));
        $this->assertStringContainsString('حذف البيعة', $lines[0]);
    }

    public function test_the_cancellation_note_line_carries_its_amount_its_invoice_and_its_order(): void
    {
        [$invoice, $order] = $this->discounted();
        $this->assertNull($this->c3Cancel($order));

        $note = CustomerCreditNote::where('source', CustomerInvoices::NOTE_ORDER_CANCELLED)->sole();
        $line = (string) DB::table('activity_logs')->where('subject_id', $note->id)->where('subject_type', 'customer_credit_note')->value('description');
        foreach ([$note->number, '110', $invoice->number, $order->number] as $needle) {
            $this->assertStringContainsString($needle, $line);
        }
    }
}
