<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\CustomerCreditNote;
use App\Support\CustomerInvoices;
use App\Support\OrderStatus;
use App\Support\OrderTransition;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\Support\CarriesCase3Shop;
use Tests\TestCase;

/**
 * إلغاءُ الطلب حدثٌ له سطرُه في السجلّ من الخدمة نفسِها (`OrderCorrection::cancel`) — مرّةً واحدةً من كلّ باب (قرار المالك):
 *
 *   - حذفُ البيعة من المتحكّم: سطرٌ واحد لا اثنان (أُزيل سطرُ المتحكّم الذي كان يكتبه وحدَه) — وسببُه «حذف البيعة» في السطر؛
 *   - نداءٌ مباشرٌ وباب نقل الحالة: سطرُ الإلغاء، وسطرُ «نقل الطلب» حدثٌ آخر (انتقالُ حالة) يكتبه متحكّمُ النقل لا الخدمة؛
 *   - إعادةُ الطلب (النموذج نفسُه، أو إلغاءٌ ثانٍ) لا تكتب سطرًا ثانيًا؛
 *   - إلغاءٌ رُفض، أو رُدّت معاملتُه بعد السطر، لا يكتب شيئًا؛
 *   - وإشعارُ الإلغاء يذكر مبلغَه ورقمَه وفاتورتَه وطلبَه.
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

    public function test_the_direct_path_writes_one_cancellation_line_and_a_second_call_none(): void
    {
        [$invoice, $order] = $this->discounted();
        $this->assertNull($this->c3Cancel($order));
        $this->assertNull($this->c3Cancel($order));

        $lines = $this->cancelLines($order);
        $this->assertCount(1, $lines);
        $this->assertStringContainsString($order->number, $lines[0]);
        $this->assertStringContainsString('120', $lines[0]);
    }

    public function test_the_controller_path_writes_one_line_not_two_and_a_resubmission_writes_none(): void
    {
        [$invoice, $order] = $this->discounted();

        $this->delete(route('admin.orders.destroy', $order->number))->assertSessionHasNoErrors();
        $this->delete(route('admin.orders.destroy', $order->number));

        $this->assertSame(OrderStatus::CANCELLED, $order->fresh()->status);
        $lines = $this->cancelLines($order);
        $this->assertCount(1, $lines, json_encode($lines, JSON_UNESCAPED_UNICODE));
        $this->assertStringContainsString('حذف البيعة', $lines[0]);
        $this->assertSame(0, DB::table('activity_logs')->where('description', 'like', 'حذف البيعة%')->count(), 'the controller no longer writes its own line');
    }

    public function test_the_status_path_writes_one_cancellation_line(): void
    {
        [$invoice, $order] = $this->discounted();
        DB::table('orders')->where('id', $order->id)->update(['status' => OrderStatus::PENDING]);

        $this->assertNull(OrderTransition::apply($order->fresh(), OrderStatus::CANCELLED));

        $this->assertCount(1, $this->cancelLines($order));
    }

    public function test_a_refused_cancellation_writes_no_line(): void
    {
        $invoice = $this->c3Billed([[$this->rose, 4]]);
        $order = $invoice->orders()->firstOrFail();
        // main: إشعارٌ يدويٌّ لا يُعرف طلبُه يمنع إلغاء الطلب
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT]));

        $this->assertNotNull($this->c3Cancel($order), 'refused');
        $this->assertSame([], $this->cancelLines($order));
        $this->assertNotSame(OrderStatus::CANCELLED, $order->fresh()->status);
    }

    public function test_a_rolled_back_cancellation_writes_no_line(): void
    {
        [$invoice, $order] = $this->discounted();
        // استثناءٌ بعد السطر نفسِه (لحظةَ إنشائه): المعاملةُ كلُّها تتراجع بما فيها السطر
        ActivityLog::created(function (ActivityLog $row) {
            if ($row->action === 'deleted') {
                throw new RuntimeException('انقطاعٌ بعد سطر الإلغاء');
            }
        });

        $this->assertSame('انقطاعٌ بعد سطر الإلغاء', $this->c3Cancel($order));
        $this->assertSame([], $this->cancelLines($order));
        $this->assertNotSame(OrderStatus::CANCELLED, $order->fresh()->status);
        $this->assertSame(1, CustomerCreditNote::count(), 'only the discount note: no cancellation note was left');
        $this->assertSame(110.0, $this->c3Book('receivable'));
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
