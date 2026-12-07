<?php

namespace Tests\Feature;

use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\StorePaymentIntent;
use App\Support\Books;
use App\Support\Store\Paymob;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use PDOException;
use Tests\Support\PaymobPayouts;
use Tests\TestCase;

/**
 * ═══ دفعةُ موقعٍ قُبض مالُها يُنشأ طلبُها — ولو سقط إنشاؤه أوّلَ مرّةٍ بعطبٍ في القاعدة ═══
 *
 * إشعارُ Paymob يُثبّت الدفعة ثمّ يُنشئ الطلب في معاملةٍ أخرى. وكان سقوطُ الإنشاء بجمودٍ أو
 * انقطاع يترك المالَ مقبوضًا بلا طلبٍ ولا قيد إلى الأبد: الإشعارُ المكرّر ينصرف لأنّ الدفعةَ
 * ثبتت، ولا شيءَ غيرُه يعيده. والآن يعيده الإشعارُ المكرّر و`store:fulfil-paid-intents` —
 * مرّةً واحدة، وفي نصف الساعة الأولى، وما سقط لعطبٍ لا لقرارٍ تجاريّ.
 */
class APaidWebsitePaymentGetsItsOrderAfterADatabaseFaultTest extends TestCase
{
    use PaymobPayouts;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        config([
            'storefront.ribbon_english_checkout_businesses' => [],
            'storefront.ribbon_gift_card_product_businesses' => [],
            'storefront.ribbon_free_gift_card_message_businesses' => [],
        ]);
        [$this->shop, $this->owner, $this->rose] = $this->openShop('paidshop', 'paid-intent@abaadapp.om');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** نيّةُ دفعٍ من الموقع — لم يصل إشعارُها بعد */
    private function checkout(): StorePaymentIntent
    {
        Http::fake(['oman.paymob.com/*' => Http::response(['client_secret' => 'csk_x'], 201)]);
        $this->postJson('/s/'.$this->shop->site_slug.'/checkout', [
            'items' => [['id' => $this->rose->id, 'qty' => 1]],
            'name' => 'زبون', 'phone' => '95000001', 'fulfil' => 'pickup', 'date' => now()->addDays(2)->toDateString(), 'pay' => 'card',
        ])->assertOk();

        return StorePaymentIntent::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    /** إشعارُ Paymob بنجاح الدفعة — بالعمليّة نفسِها كلَّ مرّة */
    private function notice(StorePaymentIntent $intent): void
    {
        $obj = [
            'amount_cents' => 20000, 'created_at' => '2027-02-10T10:00:10.100000', 'currency' => 'OMR',
            'error_occured' => false, 'has_parent_transaction' => false, 'id' => 990000 + $intent->id,
            'integration_id' => 4569876, 'is_3d_secure' => true, 'is_auth' => false, 'is_capture' => false,
            'is_refunded' => false, 'is_standalone_payment' => true, 'is_voided' => false,
            'order' => ['id' => 770000 + $intent->id, 'merchant_order_id' => $intent->reference], 'owner' => 4705,
            'pending' => false, 'source_data' => ['pan' => '2346', 'sub_type' => 'Visa', 'type' => 'card'], 'success' => true,
        ];
        $this->postJson('/webhooks/paymob?hmac='.Paymob::signature($obj, 'hmac_secret_value'), ['obj' => $obj])->assertOk();
    }

    /** إنشاءُ الطلب يسقط أوّلَ مرّةٍ بانقطاع الاتّصال — ثمّ يمضي */
    private function firstPlacingLosesTheConnection(): void
    {
        $failed = false;
        Order::creating(function () use (&$failed) {
            if (! $failed) {
                $failed = true;
                throw new QueryException('pgsql', 'insert into "orders"', [], new PDOException('SQLSTATE[08006]: Connection failure: 7 server closed the connection unexpectedly'));
            }
        });
    }

    private function orders(): int
    {
        return Order::where('business_id', $this->shop->id)->count();
    }

    private function saleEntries(): int
    {
        return JournalEntry::where('business_id', $this->shop->id)->where('source', Books::SALE)->count();
    }

    private function assertOneOrderFor(StorePaymentIntent $intent): void
    {
        $intent->refresh();
        $this->assertSame(1, $this->orders(), 'لا طلبٌ واحدٌ للدفعة');
        $this->assertSame((int) Order::where('business_id', $this->shop->id)->value('id'), (int) $intent->order_id);
        $this->assertNull($intent->error);
        $this->assertSame(1, $this->saleEntries(), 'لا قيدٌ واحدٌ للبيعة');
        $this->assertSame(49.0, (float) $this->rose->fresh()->quantity, 'لم تخرج الباقةُ مرّةً واحدة');
    }

    public function test_a_repeated_notice_places_the_order_a_database_fault_dropped(): void
    {
        $intent = $this->checkout();
        $this->firstPlacingLosesTheConnection();

        $this->notice($intent);
        $this->assertSame(0, $this->orders(), 'الضابط: سقط الإنشاءُ الأوّل');
        $this->assertSame(StorePaymentIntent::PAID, $intent->fresh()->status);
        $this->assertStringStartsWith('SQLSTATE[08006]', (string) $intent->fresh()->error);

        $this->notice($intent);
        $this->notice($intent);

        $this->assertOneOrderFor($intent);
    }

    public function test_the_schedule_places_the_order_a_database_fault_dropped_once(): void
    {
        $intent = $this->checkout();
        $this->firstPlacingLosesTheConnection();
        $this->notice($intent);
        $this->assertSame(0, $this->orders(), 'الضابط: سقط الإنشاءُ الأوّل');

        $this->artisan('store:fulfil-paid-intents')->assertSuccessful();
        $this->artisan('store:fulfil-paid-intents')->assertSuccessful();
        $this->notice($intent);

        $this->assertOneOrderFor($intent);
    }

    public function test_a_business_refusal_stays_for_the_owner_and_is_not_placed_behind_their_back(): void
    {
        $intent = $this->checkout();
        // نفدت الباقةُ بين الدفع والتصديق — قرارُ صاحب المحلّ: يردّ المال أو يجهّز بديلًا
        Product::whereKey($this->rose->id)->update(['quantity' => 0]);

        $this->notice($intent);
        Product::whereKey($this->rose->id)->update(['quantity' => 50]);
        $this->artisan('store:fulfil-paid-intents')->assertSuccessful();
        $this->notice($intent);

        $this->assertSame(0, $this->orders());
        $intent->refresh();
        $this->assertSame(StorePaymentIntent::PAID, $intent->status);
        $this->assertNotNull($intent->error);
        $this->assertStringStartsNotWith('SQLSTATE[', (string) $intent->error);
    }

    public function test_a_payment_being_refunded_or_older_than_half_an_hour_is_not_placed(): void
    {
        $refunding = $this->checkout();
        $this->firstPlacingLosesTheConnection();
        $this->notice($refunding);
        StorePaymentIntent::whereKey($refunding->id)->update(['refund_status' => StorePaymentIntent::REFUND_PENDING]);

        $this->artisan('store:fulfil-paid-intents')->assertSuccessful();
        $this->notice($refunding);
        $this->assertSame(0, $this->orders(), 'أُنشئ طلبٌ لدفعةٍ يُطلب ردُّها');

        StorePaymentIntent::whereKey($refunding->id)->update(['refund_status' => null]);
        Carbon::setTestNow(now()->addMinutes(31));
        $this->artisan('store:fulfil-paid-intents')->assertSuccessful();
        $this->assertSame(0, $this->orders(), 'أُنشئ طلبٌ بعد نصف الساعة — وقد يكون صاحبُ المحلّ ردّ المال بيده');
    }
}
