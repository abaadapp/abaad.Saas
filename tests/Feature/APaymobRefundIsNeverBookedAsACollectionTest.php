<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerPayment;
use App\Models\CustomerPaymentAllocation;
use App\Models\CustomerPaymentLink;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\PaymentGateway;
use App\Models\PointTransaction;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\Paymob\Amount;
use App\Support\PaymobRefunds;
use App\Support\Store\Paymob;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * ردٌّ من Paymob ليس تحصيلًا — ولو وصل قبل إشعار دفعته، أو بدونه، أو تكرّر.
 *
 * ═══ العطبُ الذي يحرسه ═══
 *
 * عمليّةُ الردّ عمليّةٌ جديدة على الطلب نفسِه: ناجحة، ومبلغُها مبلغُ الدفعة إن كان الردُّ كاملًا،
 * و`is_refunded` فيها كاذبة (الوسمُ على الأصل). فعلى رابطٍ لم تُسجَّل دفعتُه كانت تمرّ دفعةً:
 * تحصيلٌ وقيدٌ وتخصيصٌ ونقاطٌ عن مالٍ عاد إلى العميل.
 *
 * ═══ وما يُشترط ═══
 *
 * الردُّ وحده لا يكتب في الدفتر شيئًا. وأيًّا كان ترتيبُ الإشعارات وتكرارُها فالنهايةُ واحدة:
 * تحصيلٌ واحد إن وصلت الدفعة، وردٌّ واحد بمبلغه ينتظر التسوية بيد صاحب المحلّ كما كان.
 */
class APaymobRefundIsNeverBookedAsACollectionTest extends TestCase
{
    use RefreshDatabase;

    private const PAID = 7001;

    private const REFUND = 7002;

    private Business $shop;

    private User $owner;

    private Customer $customer;

    private int $order = 880000;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-10-11 10:00:00');
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'ورود الردّ', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'loyalty_enabled', 'value' => '1']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'loyalty_earn_rate', 'value' => '5']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@refund.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->customer = Customer::create(['business_id' => $this->shop->id, 'name' => 'عميل', 'phone' => '91112222', 'points' => 0]);
        PaymentGateway::create([
            'business_id' => $this->shop->id, 'provider' => PaymentGateway::PAYMOB, 'active' => true,
            'public_key' => 'pk', 'secret_key' => 'sk', 'hmac_secret' => 'hmac-refund',
            'card_integration_id' => '111', 'api_key' => 'api', 'mode' => PaymentGateway::LIVE,
        ]);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function link(array $over = []): CustomerPaymentLink
    {
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->customer, ['issued_at' => '2026-10-10'], [
            ['description' => 'باقة', 'quantity' => 1, 'unit_price' => 20.125, 'tax_rate' => 0],
        ]));

        return CustomerPaymentLink::create($over + [
            'business_id' => $this->shop->id, 'customer_id' => $this->customer->id, 'customer_invoice_id' => $invoice->id,
            'reference' => 'pay-refund-'.++$this->order, 'amount' => 20.125, 'currency' => 'OMR', 'status' => CustomerPaymentLink::PENDING,
            'provider_order_id' => (string) $this->order, 'is_live' => true, 'created_by' => $this->owner->id,
        ]);
    }

    private function obj(CustomerPaymentLink $link, array $over = []): array
    {
        return array_replace([
            'amount_cents' => Amount::toMinor((float) $link->amount, 'OMR'), 'created_at' => '2026-10-11T10:05:00.000000', 'currency' => 'OMR',
            'error_occured' => false, 'has_parent_transaction' => false, 'id' => self::PAID, 'integration_id' => 111,
            'is_3d_secure' => true, 'is_auth' => false, 'is_capture' => false, 'is_refunded' => false,
            'is_standalone_payment' => true, 'is_voided' => false, 'order' => ['id' => (int) $link->provider_order_id, 'merchant_order_id' => null],
            'owner' => 1, 'pending' => false, 'source_data' => ['pan' => '2346', 'sub_type' => 'Visa', 'type' => 'card'],
            'success' => true, 'is_live' => true,
        ], $over);
    }

    /** الإشعاراتُ الأربعة بأسمائها: الدفعة، وعمليّةُ ردّها، والدفعةُ وقد وُسمت، وإلغاؤها */
    private function send(CustomerPaymentLink $link, string ...$notices): void
    {
        foreach ($notices as $n) {
            $obj = $this->obj($link, match ($n) {
                'paid' => [],
                'refund' => ['id' => self::REFUND, 'has_parent_transaction' => true],
                'part' => ['id' => self::REFUND, 'has_parent_transaction' => true, 'amount_cents' => 5125],
                'rest' => ['id' => self::REFUND + 1, 'has_parent_transaction' => true, 'amount_cents' => 15000],
                'marked' => ['is_refunded' => true],
                'voided' => ['is_voided' => true],
            });
            $this->hook($obj);
        }
    }

    private function hook(array $obj): void
    {
        $this->postJson('/webhooks/paymob?hmac='.Paymob::signature($obj, 'hmac-refund'), ['type' => 'TRANSACTION', 'obj' => $obj])->assertOk();
    }

    /** ما في الدفاتر كلُّه — بلا أوقاتٍ ولا أرقام صفوف */
    private function books(): array
    {
        return [
            'payments' => CustomerPayment::where('business_id', $this->shop->id)->orderBy('id')->get(['amount', 'method', 'external_reference', 'cancelled_at'])->toArray(),
            'allocated' => CustomerPaymentAllocation::whereIn('customer_payment_id', CustomerPayment::where('business_id', $this->shop->id)->pluck('id'))->pluck('amount')->map(fn ($a) => (float) $a)->all(),
            'entries' => JournalEntry::where('business_id', $this->shop->id)->count(),
            'clearing' => round(Ledger::balance($this->shop->id, 'paymob_clearing'), 3),
            'receivable' => round(Ledger::balance($this->shop->id, 'receivable'), 3),
            'points' => (int) PointTransaction::where('business_id', $this->shop->id)->sum('points'),
        ];
    }

    private function assertBalanced(): void
    {
        $lines = JournalLine::whereIn('journal_entry_id', JournalEntry::where('business_id', $this->shop->id)->pluck('id'));
        $this->assertSame(
            Amount::toMinor((float) (clone $lines)->sum('debit'), 'OMR'),
            Amount::toMinor((float) (clone $lines)->sum('credit'), 'OMR'),
            'الدفتر لا يتوازن'
        );
    }

    /* ═══════════ الردُّ بلا دفعته ═══════════ */

    #[DataProvider('refundsAlone')]
    public function test_a_refund_whose_payment_was_never_recorded_writes_nothing_in_the_books(array $notices, array $refunds): void
    {
        $link = $this->link();
        $before = $this->books();
        $this->send($link, ...$notices);

        $link->refresh();
        $this->assertSame($before, $this->books(), 'ردٌّ كُتب في الدفاتر');
        $this->assertSame(CustomerPaymentLink::PENDING, $link->status);
        $this->assertNull($link->provider_transaction_id);
        $this->assertNull($link->customer_payment_id);
        $this->assertSame($refunds, (array) (($link->meta ?? [])['provider_refunds'] ?? []));
        $this->assertStringContainsString('لم يُكتب تحصيل', (string) $link->error, 'لا يُقال لصاحب المحلّ ما وقع');
        $this->assertSame(0, PaymobRefunds::awaiting($this->shop->id)['cases'], 'ينتظر تسويةَ مالٍ لم يُقبض');
    }

    public static function refundsAlone(): array
    {
        return [
            'كاملٌ' => [['refund'], [self::REFUND => 20125]],
            'كاملٌ ثلاث مرّات' => [['refund', 'refund', 'refund'], [self::REFUND => 20125]],
            'جزئيٌّ' => [['part'], [self::REFUND => 5125]],
            'جزآن يكمّلان الدفعة' => [['part', 'rest', 'part'], [self::REFUND => 5125, self::REFUND + 1 => 15000]],
        ];
    }

    #[DataProvider('closedStates')]
    public function test_a_link_that_no_longer_waits_does_not_collect_a_refund_either(string $status): void
    {
        $link = $this->link(['status' => $status]);
        $before = $this->books();
        $this->send($link, 'refund');

        $this->assertSame($before, $this->books());
        $this->assertSame($status, $link->fresh()->status);
    }

    public static function closedStates(): array
    {
        return ['ملغى' => [CustomerPaymentLink::CANCELLED], 'منتهٍ' => [CustomerPaymentLink::EXPIRED]];
    }

    public function test_a_refund_that_did_not_happen_is_not_written(): void
    {
        $link = $this->link();
        $before = $this->books();
        foreach ([['success' => false], ['pending' => true], ['amount_cents' => 0], ['currency' => 'USD']] as $broken) {
            $this->hook($this->obj($link, $broken + ['id' => self::REFUND, 'has_parent_transaction' => true]));
        }

        $this->assertSame($before, $this->books());
        $this->assertArrayNotHasKey('provider_refunds', (array) $link->fresh()->meta);
        $this->assertNull($link->fresh()->error, 'ردٌّ لم يتمّ قيل دفعةً رُدّت');
    }

    /* ═══════════ أيُّ ترتيب ═══════════ */

    /** الدفعةُ وردُّها بأيّ ترتيبٍ وتكرار: تحصيلٌ واحد، وردٌّ واحد ينتظر التسوية */
    #[DataProvider('orders')]
    public function test_every_order_of_arrival_ends_the_same(array $notices, ?float $refunded): void
    {
        $link = $this->link();
        $before = $this->books();
        $this->send($link, ...$notices);
        $link->refresh();
        $books = $this->books();

        $this->assertCount(1, $books['payments'], 'التحصيلُ ليس واحدًا');
        $this->assertSame(20.125, (float) $books['payments'][0]['amount']);
        $this->assertSame((string) self::PAID, $books['payments'][0]['external_reference'], 'التحصيلُ بعمليّة الردّ لا الدفعة');
        $this->assertSame([20.125], $books['allocated']);
        $this->assertSame($before['entries'] + 1, $books['entries']);
        $this->assertSame(round($before['clearing'] + 20.125, 3), $books['clearing']);
        $this->assertSame(round($before['receivable'] - 20.125, 3), $books['receivable']);
        $this->assertSame(CustomerPaymentLink::PAID, $link->status);
        $this->assertSame((string) self::PAID, $link->provider_transaction_id);
        $this->assertArrayNotHasKey('extra_transactions', (array) $link->meta, 'الردُّ قُرئ دفعةً ثانية');
        $this->assertNull($link->error);
        $this->assertBalanced();

        $this->assertSame(
            ['amount' => $refunded ?? 0.0, 'cases' => 1, 'unknown' => $refunded === null ? 1 : 0],
            PaymobRefunds::awaiting($this->shop->id)
        );
    }

    public static function orders(): array
    {
        return [
            'دفعةٌ ثمّ ردّ' => [['paid', 'refund'], 20.125],
            'ردٌّ ثمّ دفعة' => [['refund', 'paid'], 20.125],
            'ردٌّ مكرّر حول الدفعة' => [['refund', 'refund', 'paid', 'refund', 'paid'], 20.125],
            'ردٌّ جزئيٌّ ثمّ دفعة' => [['part', 'paid'], 5.125],
            'جزآن يحيطان بالدفعة' => [['part', 'paid', 'rest', 'part'], 20.125],
            'الأصلُ مستردًّا ثمّ الدفعة' => [['marked', 'paid'], null],
            'الدفعةُ ثمّ الأصلُ مستردًّا مرّتين' => [['paid', 'marked', 'marked'], null],
            'الأصلُ ملغًى ثمّ الدفعة' => [['voided', 'paid'], 20.125],
            'الأصلُ مستردًّا فالردُّ فالدفعة' => [['marked', 'refund', 'paid'], 20.125],
            'الردُّ فالأصلُ مستردًّا فالدفعة' => [['refund', 'marked', 'paid', 'marked'], 20.125],
        ];
    }

    /** محاولةٌ أخرى أُلغيت — قبل الدفعة أو بعدها — لا يُقال بها عن الدفعة «رُدّت» */
    #[DataProvider('otherTries')]
    public function test_another_voided_try_says_nothing_about_the_payment(bool $before): void
    {
        $link = $this->link();
        $voided = fn () => $this->hook($this->obj($link, ['id' => 6999, 'is_voided' => true]));
        $before ? $voided() : $this->send($link, 'paid');
        $before ? $this->send($link, 'paid') : $voided();

        $this->assertCount(1, $this->books()['payments']);
        $this->assertArrayNotHasKey('provider_refund', (array) $link->fresh()->meta);
        $this->assertSame(0, PaymobRefunds::awaiting($this->shop->id)['cases']);
    }

    public static function otherTries(): array
    {
        return ['قبلها' => [true], 'بعدها' => [false]];
    }

    /** القبضُ اللاحقُ لإذنٍ سابقٍ له أصلٌ — وهو مالٌ دخل */
    public function test_a_capture_has_a_parent_and_is_still_a_payment(): void
    {
        $link = $this->link();
        $this->hook($this->obj($link, ['has_parent_transaction' => true, 'is_capture' => true]));

        $this->assertCount(1, $this->books()['payments']);
        $this->assertSame(CustomerPaymentLink::PAID, $link->fresh()->status);
    }

    /* ═══════════ الاسترداد مرّةً واحدة ═══════════ */

    public function test_the_refund_is_reversed_once_by_hand_and_no_repeated_notice_collects_again(): void
    {
        $link = $this->link();
        $start = $this->books();
        $this->send($link, 'refund', 'paid');
        CustomerPayments::cancel(CustomerPayment::findOrFail($link->fresh()->customer_payment_id), 'استرجاع عبر Paymob', $this->owner->id);
        $settled = $this->books();

        $this->assertSame($start['clearing'], $settled['clearing']);
        $this->assertSame($start['receivable'], $settled['receivable']);
        $this->assertSame(0, $settled['points']);

        $this->send($link, 'paid', 'refund', 'marked', 'paid');
        $this->assertSame($settled, $this->books(), 'إشعارٌ مكرّرٌ أعاد التحصيلَ أو الردّ');
        $this->assertSame(0, PaymobRefunds::awaiting($this->shop->id)['cases']);
        $this->assertBalanced();
    }

    public function test_a_repeated_notice_writes_its_warning_once(): void
    {
        $link = $this->link();
        $this->send($link, 'refund', 'refund');
        $this->send($link, 'paid');
        $count = fn () => ActivityLog::where('business_id', $this->shop->id)->count();

        $before = $count();
        $this->send($link, 'refund', 'marked');
        $this->assertSame($before + 1, $count(), 'الوسمُ يُقال مرّةً، والردُّ قيل قبلُ');
        $this->send($link, 'marked', 'marked', 'refund');
        $this->assertSame($before + 1, $count());
    }

    public function test_a_test_link_refunded_first_still_never_touches_the_books(): void
    {
        $link = $this->link(['is_live' => false]);
        $before = $this->books();
        foreach ([['id' => self::REFUND, 'has_parent_transaction' => true, 'is_live' => false], ['is_live' => false]] as $over) {
            $this->hook($this->obj($link, $over));
        }

        $this->assertSame($before, $this->books());
        $this->assertSame((string) self::PAID, $link->fresh()->provider_transaction_id);
    }
}
