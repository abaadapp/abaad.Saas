<?php

namespace Tests\Feature;

use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\StorePaymentIntent;
use App\Support\Ledger;
use App\Support\Store\Paymob;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Support\RibbonShopAtCheckout;
use Tests\TestCase;

/**
 * طلبُ الموقع ببطاقة: متى تُلتقط التكلفة؟
 *
 * فتحُ صفحة الدفع (`toCard`) يسعّر بلا قفلٍ ولا يكتب طلبًا ولا لقطةً ولا قيدًا. والطلبُ يُكتب عند تأكيد الدفع
 * (إشعارُ Paymob ← `PaidIntents::fulfil` ← `WebCheckout::place` بقفل الرفوف) — فهناك وحدَها تُلتقط التكلفةُ،
 * وهي بعد القفل (`SaleLines::lockShelves`). ودفعٌ فاشلٌ أو مُلغى لا يكتب شيئًا، وإشعارٌ مكرَّر لا يكتب مرّتين.
 */
class ACardOrderReadsItsCostUnderTheShelfLockTest extends TestCase
{
    use RefreshDatabase;
    use RibbonShopAtCheckout;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->openRibbon();
        $this->settings(['store_max_days' => '7']);
        $this->bankOpens();
    }

    private function open(): StorePaymentIntent
    {
        $this->checkout(['pay' => 'card'])->assertOk();

        return StorePaymentIntent::sole();
    }

    private function notify(StorePaymentIntent $intent, array $over = []): void
    {
        $obj = $over + $this->notice($intent);
        $this->postJson('/webhooks/paymob?hmac='.Paymob::signature($obj, 'hmac_secret_value'), ['obj' => $obj])->assertOk();
    }

    public function test_opening_the_card_page_captures_no_cost_and_writes_nothing(): void
    {
        $entries = JournalEntry::count();
        $this->open();

        $this->assertSame(0, Order::count());
        $this->assertSame(0, OrderItem::count());
        $this->assertSame($entries, JournalEntry::count(), 'فتحُ الدفع كتب قيدًا');
        $this->assertSame(50, (int) $this->rose->fresh()->quantity);
    }

    public function test_the_cost_is_the_card_at_confirmation_not_at_opening(): void
    {
        $intent = $this->open();
        // استلامٌ اعتُمد بين فتح الدفع وتأكيده
        $this->rose->update(['cost' => 12]);

        $this->paid($intent);

        $this->assertEqualsWithDelta(12.0, (float) OrderItem::sole()->cost, 0.0005);
        $this->assertEqualsWithDelta(12.0, Ledger::balance($this->shop->id, 'cogs'), 0.0005);
    }

    public function test_a_receipt_landing_between_the_confirmation_pricing_and_its_lock_is_read(): void
    {
        $intent = $this->open();
        $fired = false;
        $id = $this->rose->id;
        DB::beforeExecuting(function ($sql) use (&$fired, $id) {
            $sql = strtolower($sql);
            if (! $fired && DB::transactionLevel() > 0 && str_starts_with($sql, 'select "id" from "products"') && str_contains($sql, 'order by "id"')) {
                $fired = true;
                DB::table('products')->where('id', $id)->update(['cost' => 12]);
            }
        });

        $this->paid($intent);

        $this->assertTrue($fired, 'لم يقع الاستلامُ المحاكى قبل القفل');
        $this->assertEqualsWithDelta(12.0, (float) OrderItem::sole()->cost, 0.0005, 'اللقطةُ بالبطاقة القديمة');
        $this->assertEqualsWithDelta(12.0, Ledger::balance($this->shop->id, 'cogs'), 0.0005);
        $this->assertEqualsWithDelta(12.0 * 49, (float) $this->rose->fresh()->quantity * 12.0, 0.0005);
    }

    public function test_a_failed_or_voided_payment_writes_no_order_no_cost_and_keeps_the_shelf(): void
    {
        $entries = JournalEntry::count();
        $intent = $this->open();

        $this->notify($intent, ['success' => false, 'error_occured' => true]);
        $this->notify($intent, ['success' => true, 'is_voided' => true]);

        $this->assertSame(0, Order::count());
        $this->assertSame(0, OrderItem::count());
        $this->assertSame($entries, JournalEntry::count(), 'دفعٌ لم يُحتسب كتب قيدًا');
        $this->assertSame(50, (int) $this->rose->fresh()->quantity, 'رفٌّ خُصم لدفعٍ لم يُحتسب');
        $this->assertNull($intent->fresh()->order_id);
    }

    public function test_a_repeated_notice_writes_one_order_and_one_cost_entry(): void
    {
        $intent = $this->open();

        $this->paid($intent);
        $once = [Order::count(), OrderItem::count(), JournalEntry::count(), Ledger::balance($this->shop->id, 'cogs'), (int) $this->rose->fresh()->quantity];
        $this->paid($intent);
        $this->notify($intent->fresh());

        $this->assertSame([1, 1], [$once[0], $once[1]]);
        $this->assertSame($once, [Order::count(), OrderItem::count(), JournalEntry::count(), Ledger::balance($this->shop->id, 'cogs'), (int) $this->rose->fresh()->quantity], 'إشعارٌ مكرَّر كتب مرّةً أخرى');
        $this->assertEqualsWithDelta(8.0, Ledger::balance($this->shop->id, 'cogs'), 0.0005);
    }
}
