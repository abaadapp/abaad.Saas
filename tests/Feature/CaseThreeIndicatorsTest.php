<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\CustomerPurchases;
use App\Support\Demo;
use App\Support\DocumentEntryMatch;
use App\Support\StandaloneInvoiceSales;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\CarriesCase3Shop;
use Tests\TestCase;

/**
 * مؤشّراتُ ما يراه التاجر بعد خصمٍ مسمّى ثم إلغاء الطلب: كلُّ مؤشّر صحيحٌ بذاته ويطابق مصدرَه (قرار المالك على #382).
 *
 * العطبُ الذي وُجد: بطاقةُ «مبيعات اليوم/الشهر» و`total_spent` للعميل كانتا تنقصان قيدَ الخصم (4900) من طلبٍ أُلغي
 * وصار صفرًا في مبيعات الطلبات، فتُظهران −10.000. والمنشأ من #382: على main لا يبقى إشعارٌ يدويّ حيٌّ على فاتورة طلبٍ ملغى
 * (إلغاؤه يُرفض ما دام عليه إشعارٌ لا يُعرف طلبُه).
 */
class CaseThreeIndicatorsTest extends TestCase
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

    public static function fundings(): array
    {
        return ['unpaid' => [0.0], 'part_paid_50' => [50.0], 'fully_paid_120' => [120.0]];
    }

    private function cards(): array
    {
        $bid = (int) $this->shop->id;
        $month = now()->startOfMonth();
        $customer = CustomerPurchases::apply(Customer::where('id', $this->hotel->id))->first();

        return [
            'today_card' => Demo::dailySummaryFor($bid)['sales'],
            'month_standalone' => StandaloneInvoiceSales::total($bid, $month, $month->copy()->addMonth()),
            'total_spent' => CustomerPurchases::total($customer),
        ];
    }

    #[DataProvider('fundings')]
    public function test_a_cancelled_discounted_order_is_zero_on_the_cards_and_the_customer_total(float $paid): void
    {
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);
        $order = $invoice->orders()->firstOrFail();
        if ($paid > 0) {
            CustomerPayments::record($this->shop->id, $this->hotel, $paid, ['method' => 'نقدي'], [$invoice->id => $paid], $this->owner->id);
        }
        $this->assertSame(120.0, $this->cards()['today_card']);

        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id]));
        $afterDiscount = $this->cards();
        $this->assertSame(110.0, $afterDiscount['today_card'], 'order 120 less the 10 discount');
        $this->assertSame(110.0, $afterDiscount['total_spent']);

        $this->assertNull($this->c3Cancel($order));
        $afterCancel = $this->cards();
        $this->assertSame(0.0, $afterCancel['today_card'], 'a cancelled order is not a negative sale');
        $this->assertSame(0.0, $afterCancel['month_standalone']);
        $this->assertSame(0.0, $afterCancel['total_spent']);
        $this->assertSame([], DocumentEntryMatch::mismatches((int) $this->shop->id));
    }

    public function test_a_discount_on_an_order_that_stays_still_reduces_the_card_and_an_unnamed_note_is_unchanged(): void
    {
        $invoice = $this->c3Billed([[$this->rose, 4]]);
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT]));
        $this->assertSame(35.0, $this->cards()['today_card'], 'main: an unnamed discount on a live order reduces sales');
        $this->assertSame(35.0, $this->cards()['total_spent']);
    }

    public function test_the_cancellation_note_activity_line_says_its_amount_its_invoice_and_its_order(): void
    {
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);
        $order = $invoice->orders()->firstOrFail();
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id]));
        $this->assertNull($this->c3Cancel($order));

        $cancel = CustomerCreditNote::where('source', CustomerInvoices::NOTE_ORDER_CANCELLED)->sole();
        $line = (string) DB::table('activity_logs')->where('subject_id', $cancel->id)->where('subject_type', 'customer_credit_note')->value('description');
        $this->assertStringContainsString($cancel->number, $line);
        $this->assertStringContainsString('110', $line);
        $this->assertStringContainsString($invoice->number, $line);
        $this->assertStringContainsString($order->number, $line);
    }
}
