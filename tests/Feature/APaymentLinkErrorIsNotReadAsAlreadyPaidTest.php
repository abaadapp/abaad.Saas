<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\CustomerPayment;
use App\Models\CustomerPaymentLink;
use App\Models\JournalEntry;
use App\Support\PaymentLinks;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use PDOException;
use Tests\Support\PaymobPayouts;
use Tests\TestCase;

/**
 * ═══ خطأُ قاعدةٍ وقتَ تسجيل دفعة رابط — يصعد، ولا يُقرأ «سُجّلت قبلُ» ═══
 *
 * إشعارُ Paymob بدفعة رابطٍ يُكتب تحصيلًا وقيدًا في معاملة (`PaymentLinks::settle`). وكان كلُّ
 * خطأ قاعدةٍ فيها يُقرأ أنّ إشعارًا سبقَه بالعمليّة نفسِها: فيُردّ على Paymob بنجاحٍ لا تعيد
 * بعده، ويبقى المالُ عندها والرابطُ ينتظر، بلا تحصيلٍ ولا قيد — ولا يعلم أحد.
 *
 * والآن «سُجّلت قبلُ» لا تُقال إلّا حين يحمل صفُّ الرابط العمليّةَ نفسَها. وما سواها يصعد.
 */
class APaymentLinkErrorIsNotReadAsAlreadyPaidTest extends TestCase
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
        [$this->shop, $this->owner, $this->rose] = $this->openShop('linkshop', 'link-errors@abaadapp.om');
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private int $entriesBefore = 0;

    private function pendingLink(): CustomerPaymentLink
    {
        $this->entriesBefore = JournalEntry::where('business_id', $this->shop->id)->count();
        $customer = Customer::create(['business_id' => $this->shop->id, 'name' => 'عميل', 'phone' => '95001234']);

        return CustomerPaymentLink::create([
            'business_id' => $this->shop->id, 'customer_id' => $customer->id, 'reference' => 'pay-errors',
            'amount' => 30, 'currency' => 'OMR', 'status' => CustomerPaymentLink::PENDING, 'provider_link_id' => '1', 'is_live' => true,
        ]);
    }

    /** يسقط تسجيلُ التحصيل بهذا الخطأ لحظةَ يُكتب */
    private function collectionFailsWith(QueryException $e): void
    {
        CustomerPayment::creating(function () use ($e) {
            throw $e;
        });
    }

    private function assertNothingRecorded(CustomerPaymentLink $link): void
    {
        $fresh = $link->fresh();
        $this->assertSame(CustomerPaymentLink::PENDING, $fresh->status, 'قُرئ الرابطُ مدفوعًا');
        $this->assertNull($fresh->provider_transaction_id);
        $this->assertSame(0, CustomerPayment::where('business_id', $this->shop->id)->count());
        $this->assertSame($this->entriesBefore, JournalEntry::where('business_id', $this->shop->id)->count(), 'كُتب قيد');
    }

    public function test_a_database_error_while_recording_a_link_payment_is_raised_not_read_as_already_recorded(): void
    {
        $link = $this->pendingLink();
        $this->collectionFailsWith(new QueryException('pgsql', 'insert into "customer_payments"', [], new PDOException('SQLSTATE[22003]: Numeric value out of range')));

        try {
            PaymentLinks::settle($link, 'TX-ERR');
            $this->fail('قُرئ خطأُ القاعدة «سُجّلت قبلُ» — بقي المالُ في Paymob والرابطُ ينتظر');
        } catch (QueryException $e) {
            $this->assertStringContainsString('22003', $e->getMessage());
        }

        $this->assertNothingRecorded($link);
    }

    public function test_a_unique_clash_that_is_not_this_links_own_notice_is_raised(): void
    {
        $link = $this->pendingLink();
        // العمليّةُ نفسُها على رابطٍ آخر — الفهرسُ الفريدُ يردّ، وهذا الرابطُ لا يحملها
        CustomerPaymentLink::updating(function () {
            throw new UniqueConstraintViolationException('pgsql', 'update "customer_payment_links"', [], new PDOException('SQLSTATE[23505]: Unique violation: 7 ERROR:  duplicate key value violates unique constraint "customer_payment_links_provider_transaction_id_unique"'));
        });

        try {
            PaymentLinks::settle($link, 'TX-CLASH');
            $this->fail('قُرئ تعارضُ الفهرس «سُجّلت قبلُ» والرابطُ لا يحمل العمليّة');
        } catch (UniqueConstraintViolationException) {
            // يصعد بسببه
        }

        $this->assertNothingRecorded($link);
    }

    public function test_the_same_notice_twice_records_one_collection(): void
    {
        $link = $this->pendingLink();

        $first = PaymentLinks::settle($link, 'TX-ONCE');
        $second = PaymentLinks::settle($link->fresh(), 'TX-ONCE');

        $this->assertNotNull($first);
        $this->assertSame($first->id, $second?->id);
        $this->assertSame(CustomerPaymentLink::PAID, $link->fresh()->status);
        $this->assertSame(1, CustomerPayment::where('business_id', $this->shop->id)->count());
    }
}
