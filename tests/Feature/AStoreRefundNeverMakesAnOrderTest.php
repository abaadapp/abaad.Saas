<?php

namespace Tests\Feature;

use App\Models\Coupon;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\PointTransaction;
use App\Models\Setting;
use App\Models\StorePaymentIntent;
use App\Models\Transaction;
use App\Support\Demo;
use App\Support\OrderCorrection;
use App\Support\PaymobRefunds;
use App\Support\Store\Paymob;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\RibbonShopAtCheckout;
use Tests\TestCase;

/**
 * ردٌّ من Paymob على دفعة الموقع لا يُنشئ طلبًا — سبق دفعتَه أو وصل وحده أو تكرّر أو جاء بأجزاء.
 *
 * ═══ العطبُ الذي يحرسه ═══
 *
 * عمليّةُ الردّ تصل ناجحةً بمبلغ الدفعة و`is_refunded` فيها كاذبة، فكانت على نيّةٍ لم تُسجَّل
 * دفعتُها تُنشئ طلبًا مدفوعًا: بيعٌ وقيدٌ ونقاطٌ وباقةٌ تخرج من الرفّ، والمالُ عاد إلى الزبون.
 *
 * وأخوه على روابط الدفع: `APaymobRefundIsNeverBookedAsACollectionTest`.
 */
class AStoreRefundNeverMakesAnOrderTest extends TestCase
{
    use RefreshDatabase;
    use RibbonShopAtCheckout;

    private const PAID = 998877;

    private const REFUND = 998900;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->openRibbon();
        foreach (['loyalty_enabled' => '1', 'loyalty_earn_rate' => '5'] as $key => $value) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $key, 'value' => $value]);
        }
        Http::fake(['oman.paymob.com/*' => $this->opened()]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function intent(array $over = []): StorePaymentIntent
    {
        $this->checkout(['pay' => 'card'] + $over)->assertOk();

        return StorePaymentIntent::latest('id')->firstOrFail();
    }

    private function hook(StorePaymentIntent $intent, array $over = []): void
    {
        $obj = array_replace($this->notice($intent, self::PAID), $over);
        $this->postJson('/webhooks/paymob?hmac='.Paymob::signature($obj, 'hmac_secret_value'), ['obj' => $obj])->assertOk();
    }

    /** الإشعاراتُ بأسمائها — ووقتُ الردّ بعد وقت الدفعة كما يقع */
    private function send(StorePaymentIntent $intent, string ...$notices): void
    {
        $child = ['has_parent_transaction' => true, 'created_at' => '2027-02-10T10:30:00.000000'];
        foreach ($notices as $n) {
            $this->hook($intent, match ($n) {
                'paid' => [],
                'refund' => $child + ['id' => self::REFUND],
                'part' => $child + ['id' => self::REFUND + 1, 'amount_cents' => 5125],
                'rest' => $child + ['id' => self::REFUND + 2, 'amount_cents' => 14875],
                'marked' => ['is_refunded' => true],
                'voided' => ['is_voided' => true],
            });
        }
    }

    /** كلُّ ما يتحرّك ببيعة: الطلبُ والقيدُ والمعاملةُ والرفُّ والنقاط */
    private function world(): array
    {
        $bid = $this->shop->id;

        return [
            'orders' => Order::where('business_id', $bid)->count(),
            'entries' => JournalEntry::where('business_id', $bid)->count(),
            'transactions' => Transaction::where('business_id', $bid)->count(),
            'shelf' => (int) $this->rose->fresh()->quantity,
            'moves' => InventoryMovement::where('business_id', $bid)->count(),
            'points' => (int) PointTransaction::where('business_id', $bid)->sum('points'),
        ];
    }

    private function bell(string $key): ?array
    {
        $this->actingAs($this->owner);

        return collect(Demo::notifications())->firstWhere('key', $key);
    }

    /* ═══════════ الردُّ بلا دفعته ═══════════ */

    #[DataProvider('refundsAlone')]
    public function test_a_refund_alone_sells_nothing(array $notices): void
    {
        $intent = $this->intent();
        $before = $this->world();
        $this->send($intent, ...$notices);

        $intent->refresh();
        $this->assertSame($before, $this->world(), 'ردٌّ وحده حرّك بيعًا');
        $this->assertSame(StorePaymentIntent::PENDING, $intent->status);
        $this->assertNull($intent->provider_transaction_id);
        $this->assertNull($intent->order_id);
        $this->assertNotEmpty($intent->error, 'لا يُقال ما وقع');
        $this->artisan('store:fulfil-paid-intents')->assertSuccessful();
        $this->assertSame($before, $this->world());
    }

    public static function refundsAlone(): array
    {
        return [
            'كاملٌ' => [['refund']],
            'كاملٌ ثلاث مرّات' => [['refund', 'refund', 'refund']],
            'جزئيٌّ' => [['part']],
            'جزآن يكمّلانها' => [['part', 'rest', 'part']],
            'والأصلُ موسومٌ معه' => [['refund', 'marked', 'refund']],
        ];
    }

    public function test_a_refund_on_an_unrecorded_payment_is_said_once_in_the_shops_log(): void
    {
        $intent = $this->intent();
        $this->send($intent, 'refund', 'refund');

        $this->assertSame(1, DB::table('activity_logs')->where('business_id', $this->shop->id)
            ->where('description', 'like', 'أبلغت Paymob بردّ 20.000 OMR%لم يُنشأ طلب')->count());
    }

    public function test_a_refund_that_did_not_happen_is_not_written(): void
    {
        $intent = $this->intent();
        foreach ([['success' => false], ['pending' => true], ['amount_cents' => 0], ['currency' => 'USD'], ['id' => '']] as $broken) {
            $this->hook($intent, $broken + ['id' => self::REFUND, 'has_parent_transaction' => true]);
        }
        $this->assertSame(0, Order::count(), 'ردٌّ بلا رقم عمليّةٍ أو لم يتمّ صار دفعة');
        $this->assertSame(StorePaymentIntent::PENDING, $intent->fresh()->status);
        $this->assertNull($intent->fresh()->gateway_returns);

        // والدفعةُ بعدها تمضي
        $this->send($intent, 'paid');
        $this->assertSame(1, Order::count());
        $this->assertNull($intent->fresh()->refund_status);
    }

    /* ═══════════ رُدّت كلُّها قبل أن يُنشأ طلبُها ═══════════ */

    #[DataProvider('wholeBeforeItsPayment')]
    public function test_money_already_returned_makes_no_order_when_its_payment_notice_arrives(array $notices): void
    {
        $intent = $this->intent();
        $before = $this->world();
        $this->send($intent, ...$notices);

        $intent->refresh();
        $this->assertSame($before, $this->world(), 'خرجت بضاعةٌ على مالٍ عاد');
        $this->assertSame(StorePaymentIntent::PAID, $intent->status);
        $this->assertSame((string) self::PAID, $intent->provider_transaction_id);
        $this->assertSame(StorePaymentIntent::REFUND_SENT, $intent->refund_status);
        $this->artisan('store:fulfil-paid-intents')->assertSuccessful();
        $this->assertSame($before, $this->world(), 'الأمرُ المجدول أنشأ طلبًا لمالٍ عاد');
        $this->assertNull($this->bell('stray-payment-'.$intent->id), 'جرسٌ لمسألةٍ أُغلقت');
    }

    public static function wholeBeforeItsPayment(): array
    {
        return [
            'ردٌّ ثمّ دفعة' => [['refund', 'paid']],
            'مكرّران' => [['refund', 'refund', 'paid', 'paid', 'refund']],
            'جزآن ثمّ الدفعة' => [['part', 'rest', 'paid']],
            'موسومةٌ ثمّ الدفعة' => [['marked', 'paid']],
            'ملغاةٌ ثمّ الدفعة' => [['voided', 'paid']],
            'الردُّ فالوسمُ فالدفعة' => [['refund', 'marked', 'paid', 'marked']],
        ];
    }

    /* ═══════════ ولها طلبٌ قائم ═══════════ */

    #[DataProvider('afterItsOrder')]
    public function test_an_order_already_made_stands_and_its_owner_is_told(array $notices, string $said): void
    {
        $intent = $this->intent();
        $this->send($intent, 'paid');
        $sold = $this->world();
        $this->assertSame([1, 49], [$sold['orders'], $sold['shelf']]);
        $this->send($intent, ...$notices);

        $intent->refresh();
        $this->assertSame($sold, $this->world(), 'إشعارُ ردٍّ حرّك الدفترَ أو الرفّ');
        $this->assertSame(StorePaymentIntent::REFUND_SENT, $intent->refund_status);
        $this->assertStringContainsString($said, (string) $intent->refund_error);
        $this->assertNotNull($this->bell('refunded-order-'.$intent->id), 'خرج المالُ ولم يُقل لصاحب المحلّ');
        $this->assertSame(1, PaymobRefunds::awaiting($this->shop->id)['cases']);
    }

    public static function afterItsOrder(): array
    {
        return [
            'ردٌّ كامل' => [['refund'], 'استُرجعت الدفعةُ'],
            'ردٌّ كاملٌ ووسمُه وتكرارُهما' => [['refund', 'marked', 'refund', 'paid', 'marked'], 'استُرجعت الدفعةُ'],
            'ردٌّ جزئيّ' => [['part'], 'جزء'],
            // الوسمُ لا يقول كم؛ وعمليّةُ الردّ تقول — سبقته أو لحقته
            'جزئيٌّ ثمّ وسمُه' => [['part', 'marked'], 'جزء'],
            'وسمُه ثمّ جزئيّ' => [['marked', 'part'], 'جزء'],
            'جزآن يكمّلانها' => [['part', 'rest'], 'استُرجعت الدفعةُ'],
            'ملغاة' => [['voided'], 'استُرجعت الدفعةُ'],
        ];
    }

    /** رُدّ بعضُها قبل إشعارها: أكثرُ المال مقبوض — فالطلبُ يُنشأ ويُنبَّه، كما لو وصلا بترتيبهما */
    #[DataProvider('partFirst')]
    public function test_a_payment_partly_returned_still_becomes_its_order(array $notices): void
    {
        $intent = $this->intent();
        $this->send($intent, ...$notices);

        $sold = $this->world();
        $this->assertSame([1, 49, 1], [$sold['orders'], $sold['shelf'], Order::count()]);
        $this->assertStringContainsString('جزء', (string) $intent->fresh()->refund_error);
        $this->assertNotNull($this->bell('refunded-order-'.$intent->id));
    }

    public static function partFirst(): array
    {
        return ['جزءٌ ثمّ دفعة' => [['part', 'paid']], 'جزءٌ ووسمٌ ثمّ دفعة' => [['part', 'marked', 'paid', 'part']], 'وسمٌ وجزءٌ ثمّ دفعة' => [['marked', 'part', 'paid']]];
    }

    /** ومن قيل «رُدّت» عن دفعته ثمّ عُرف أنّ المردودَ بعضُها: مالٌ بلا طلب يوقظ صاحبَ المحلّ */
    public function test_a_part_learnt_late_rings_for_the_money_that_has_no_order(): void
    {
        $intent = $this->intent();
        $this->send($intent, 'marked', 'paid', 'part');

        $this->assertSame(0, Order::count());
        $this->assertNotNull($this->bell('stray-payment-'.$intent->id));
    }

    /* ═══════════ ومحاولةٌ قبلها ═══════════ */

    /**
     * أُلغيت محاولتُه الأولى ولم يصل إشعارُها، ثمّ دفع: طلبُه يُنشأ ولا يُقال عن مالِه «رُدّ» — وصل
     * خبرُ تلك المحاولة قبل الدفعة أو بعدها. لا يُردّ مالٌ قبل قبضه.
     */
    #[DataProvider('earlierTry')]
    public function test_an_earlier_try_that_was_returned_never_touches_the_payment_after_it(array $before, array $after): void
    {
        $intent = $this->intent();
        $earlier = ['id' => 7001, 'has_parent_transaction' => true, 'created_at' => '2027-02-10T09:50:00.000000'];
        $tell = fn (array $what) => array_map(fn ($w) => $this->hook($intent, $w === 'child' ? $earlier : ['id' => 7000, 'is_voided' => true]), $what);
        $tell($before);
        $this->send($intent, 'paid');
        $tell($after);

        $this->assertSame(1, Order::count(), 'حُجب طلبُ من دفع');
        $this->assertNull($intent->fresh()->refund_status, 'قيل «رُدّت» عن دفعةٍ قائمة');
        $this->assertNull($this->bell('refunded-order-'.$intent->id));
        $this->assertSame(0, PaymobRefunds::awaiting($this->shop->id)['cases']);

        // وردُّ دفعته هي يُعرف بعد ذلك كلِّه
        $this->send($intent, 'refund');
        $this->assertSame(StorePaymentIntent::REFUND_SENT, $intent->fresh()->refund_status);
    }

    public static function earlierTry(): array
    {
        return [
            'خبرُها كلُّه قبلها' => [['child', 'void'], []],
            'خبرُها كلُّه بعدها' => [[], ['child', 'void']],
            'بعدها مكرّرًا' => [[], ['void', 'child', 'child', 'void']],
            'حولها' => [['child'], ['child', 'void']],
        ];
    }

    /** وخبرُ تلك المحاولة لا يوقف طلبًا ينتظر إعادةَ إنشائه */
    public function test_an_earlier_try_never_stops_a_payment_waiting_for_its_retry(): void
    {
        $intent = $this->intent();
        $this->rose->update(['quantity' => 0]);
        $this->send($intent, 'paid');
        $this->assertSame(0, Order::count());
        // سقط الإنشاءُ بعطبٍ في القاعدة لا لنفاد الصنف
        $this->rose->update(['quantity' => 50]);
        StorePaymentIntent::whereKey($intent->id)->update(['error' => 'SQLSTATE[08006]: Connection failure']);

        $this->hook($intent, ['id' => 7001, 'has_parent_transaction' => true, 'created_at' => '2027-02-10T09:50:00.000000']);
        $this->artisan('store:fulfil-paid-intents')->assertSuccessful();

        $this->assertSame(1, Order::count(), 'مالٌ قُبض وحُجب طلبُه');
        $this->assertNull($intent->fresh()->refund_status);
    }

    /** ووقتٌ لا يُقرأ: الأسلمُ ألّا تخرج بضاعة — ويُقال في السجلّ */
    public function test_a_refund_whose_time_cannot_be_read_stops_the_order_and_is_said(): void
    {
        $intent = $this->intent();
        $this->hook($intent, ['id' => self::REFUND, 'has_parent_transaction' => true, 'created_at' => '']);
        $this->send($intent, 'paid', 'paid');

        $this->assertSame(0, Order::count());
        $this->assertSame(1, DB::table('activity_logs')->where('business_id', $this->shop->id)
            ->where('description', 'like', '%قبل أن يُنشأ طلبُها ('.$intent->reference.') — لم يُنشأ طلب')->count());
    }

    public function test_a_capture_has_a_parent_and_is_still_a_payment(): void
    {
        $intent = $this->intent();
        $this->hook($intent, ['has_parent_transaction' => true, 'is_capture' => true]);

        $this->assertSame(1, Order::count());
        $this->assertSame(StorePaymentIntent::PAID, $intent->fresh()->status);
    }

    /* ═══════════ مرّةً واحدة ═══════════ */

    public function test_after_the_order_is_cancelled_no_repeated_notice_sells_or_returns_again(): void
    {
        $intent = $this->intent();
        $this->send($intent, 'paid', 'refund');
        OrderCorrection::cancel(Order::firstOrFail(), 'استُرجعت الدفعة');
        $cancelled = $this->world();
        $this->assertSame([50, 0], [$cancelled['shelf'], $cancelled['points']]);

        $this->send($intent, 'paid', 'refund', 'marked', 'paid');
        $this->assertSame($cancelled, $this->world());
        $this->assertSame(0, PaymobRefunds::awaiting($this->shop->id)['cases']);
    }

    /** ردٌّ طلبناه نحن يعود إلينا إشعارًا — لا يُكتب مرّتين ولا يُمحى سببُه */
    public function test_our_own_refund_coming_back_changes_nothing(): void
    {
        $intent = $this->intent();
        $intent->forceFill([
            'status' => StorePaymentIntent::PAID, 'provider_transaction_id' => (string) self::PAID, 'paid_at' => now(),
            'refund_status' => StorePaymentIntent::REFUND_SENT, 'refund_error' => 'تبدّل مبلغُ الطلب بعد الدفع',
            'provider_refund_id' => (string) self::REFUND, 'refunded_at' => now()->subHour(),
        ])->save();
        $was = $intent->fresh()->only(['refund_status', 'refund_error', 'provider_refund_id', 'refunded_at']);
        $this->send($intent, 'refund', 'refund');

        $this->assertEquals($was, $intent->fresh()->only(array_keys($was)));
        $this->assertSame(0, Order::count());
    }

    /** سقط إنشاءُ الطلب بعطبٍ ثمّ رُدّت الدفعة: لا يُعاد إنشاؤه */
    public function test_a_payment_waiting_for_a_retry_is_not_retried_once_it_is_returned(): void
    {
        $intent = $this->intent();
        $fault = fn () => $intent->forceFill([
            'status' => StorePaymentIntent::PAID, 'provider_transaction_id' => (string) self::PAID, 'paid_at' => now(),
            'error' => 'SQLSTATE[08006]: Connection failure',
        ])->save();
        $fault();
        $this->send($intent, 'refund', 'paid');
        $this->artisan('store:fulfil-paid-intents')->assertSuccessful();

        $this->assertSame(0, Order::count(), 'أُعيد إنشاءُ طلبٍ لمالٍ عاد');
        $this->assertSame(StorePaymentIntent::REFUND_SENT, $intent->fresh()->refund_status);
    }

    /** وردُّ بعضها لا يمنع الإعادة */
    public function test_a_partly_returned_payment_waiting_for_a_retry_is_still_retried(): void
    {
        $intent = $this->intent();
        $intent->forceFill([
            'status' => StorePaymentIntent::PAID, 'provider_transaction_id' => (string) self::PAID, 'paid_at' => now(),
            'error' => 'SQLSTATE[08006]: Connection failure',
        ])->save();
        $this->send($intent, 'part');
        $this->artisan('store:fulfil-paid-intents')->assertSuccessful();

        $this->assertSame(1, Order::count());
        $this->assertStringContainsString('جزء', (string) $intent->fresh()->refund_error);
    }

    /* ═══════════ وفرصةُ الكوبون ═══════════ */

    public function test_a_whole_return_frees_the_coupon_and_a_part_keeps_it_for_its_order(): void
    {
        Coupon::create(['business_id' => $this->shop->id, 'code' => 'SAVE5', 'type' => 'مبلغ', 'value' => 5, 'min_order' => 0, 'active' => true, 'used_count' => 0, 'max_uses' => 1]);
        $held = fn () => DB::table('coupon_redemptions')->count();

        $first = $this->intent(['promo' => 'SAVE5']);
        $this->assertSame(1, $held());
        $this->hook($first, ['id' => self::REFUND, 'has_parent_transaction' => true]);
        $this->assertSame(0, $held(), 'مالٌ عاد وأمسك فرصةً');

        $second = $this->intent(['promo' => 'SAVE5', 'phone' => '96899110002']);
        $this->send($second, 'part');
        $this->assertSame(1, $held(), 'ضاعت فرصةُ دفعةٍ بقي أكثرُها');
        $this->send($second, 'paid');
        $this->assertSame('15.000', (string) Order::firstOrFail()->total);
    }
}
