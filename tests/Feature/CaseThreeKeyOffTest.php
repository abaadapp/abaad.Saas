<?php

namespace Tests\Feature;

use App\Models\CustomerCreditNote;
use App\Support\AccountingPolicies;
use App\Support\BilledOrderCancel;
use App\Support\BoutiqueAmountCap;
use App\Support\CreditNoteOrderRefused;
use App\Support\CreditNoteOrders;
use App\Support\CustomerInvoices;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Tests\Support\CarriesCase3Shop;
use Tests\TestCase;

/**
 * المعالجة (ب) للحالة ٣ خلف مفتاحٍ مطفأٍ وغير متاح (`boutique_order_scoped_notes`) — حتى يعتمدها المحاسب.
 * مطفأةً: كلُّ ما يخصّها كما في production اليوم (بصمةُ main في `CaseThreeKeyOffAsMainTest`) — والخصمُ غيرُ المسمّى داخل سقف بنوده العاديّة يصدر
 * (لا يعود رفضُ كلِّ إشعار مبلغٍ كما في d05e70ff)، وإلغاءُ الطلب بعده مردودٌ كما في main (يُحال للمحاسب)، وتسميةُ الطلب لغير الإرجاع مردودة،
 * ولا يبلغ `Ledger::reversePartly` شيءٌ. وتشغيلُه مستحيلٌ من الشاشة والخادم وقاعدة البيانات.
 */
class CaseThreeKeyOffTest extends TestCase
{
    use CarriesCase3Shop;
    use RefreshDatabase;

    private const NAMING_REFUSED = 'يُسمّى الطلبُ في إشعار الإرجاع وحده.';

    private const CANCEL_REFUSED = 'لا يُعرف أي طلب يخص';

    protected function setUp(): void
    {
        parent::setUp();
        $this->case3Shop('متجر الإطفاء', scoped: false);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function mixed(): array
    {
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);   // 80 قطعة + 40 عاديّ

        return [$invoice, $invoice->orders()->firstOrFail()];
    }

    /* ═══ المفتاحُ لا يُشغَّل ═══ */

    public function test_the_key_ships_unavailable_and_off_for_every_shop(): void
    {
        $this->assertFalse(AccountingPolicies::registry()[BoutiqueAmountCap::POLICY]['available']);
        $this->assertFalse(AccountingPolicies::available(BoutiqueAmountCap::POLICY));
        $this->assertFalse(AccountingPolicies::on((int) $this->shop->id, BoutiqueAmountCap::POLICY));
    }

    public function test_it_cannot_be_turned_on_from_the_database(): void
    {
        DB::table('settings')->insert([
            'business_id' => $this->shop->id, 'key' => AccountingPolicies::PREFIX.BoutiqueAmountCap::POLICY,
            'value' => now()->subMinute()->format('Y-m-d\TH:i:sP'), 'created_at' => now(), 'updated_at' => now(),
        ]);

        $this->assertFalse(AccountingPolicies::on((int) $this->shop->id, BoutiqueAmountCap::POLICY), 'a row in the settings table does not open an unavailable key');
        [$invoice, $order] = $this->mixed();
        $this->assertSame([self::NAMING_REFUSED], $this->c3Door($invoice, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id]));
    }

    public function test_it_cannot_be_turned_on_from_the_server(): void
    {
        $this->expectException(ValidationException::class);
        try {
            AccountingPolicies::set((int) $this->shop->id, BoutiqueAmountCap::POLICY, true, $this->owner, true);
        } finally {
            $this->assertFalse(AccountingPolicies::on((int) $this->shop->id, BoutiqueAmountCap::POLICY));
        }
    }

    public function test_it_cannot_be_turned_on_from_the_screen_route(): void
    {
        $this->post(route('admin.settings.accountingPolicies.update'), ['key' => BoutiqueAmountCap::POLICY, 'enabled' => true, 'confirm' => true])->assertSessionHasErrors('enabled');
        $this->assertFalse(AccountingPolicies::on((int) $this->shop->id, BoutiqueAmountCap::POLICY));
    }

    public function test_the_policies_panel_lists_it_as_waiting_for_the_accountant(): void
    {
        $row = collect(AccountingPolicies::panel((int) $this->shop->id, $this->owner))->firstWhere('key', BoutiqueAmountCap::POLICY);
        $this->assertNotNull($row);
        $this->assertFalse($row['available']);
        $this->assertFalse($row['on']);
    }

    /* ═══ والمطفأةُ كما main ═══ */

    public function test_an_unnamed_discount_or_correction_within_the_normal_lines_cap_is_issued_and_over_it_is_refused(): void
    {
        [$invoice] = $this->mixed();

        // لا عودةَ لرفض كلّ إشعار مبلغ (d05e70ff): داخل ما بقي للبنود العاديّة (40) يصدر
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT]));
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::ERROR]));
        $this->assertSame(2, CustomerCreditNote::count());
        $this->assertSame(100.0, round($invoice->fresh()->outstanding(), 3));

        // وفوق سقف البنود العاديّة (بقي 20) مردود: ثمنُ القطعة لا يُمسّ
        $this->assertNotSame([], $this->c3Door($invoice, ['amount' => 20.001, 'basis' => CustomerCreditNote::DISCOUNT]));
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 20, 'basis' => CustomerCreditNote::DISCOUNT]));
    }

    public function test_cancelling_the_order_after_such_a_discount_is_refused_as_on_main(): void
    {
        [$invoice, $order] = $this->mixed();
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT]));
        $entries = DB::table('journal_entries')->count();

        $why = (string) $this->c3Cancel($order);
        $this->assertStringContainsString(self::CANCEL_REFUSED, $why);
        $this->assertSame($entries, DB::table('journal_entries')->count());
        $this->assertNotSame('ملغي', $order->fresh()->status);
    }

    public function test_naming_an_order_on_a_non_return_note_is_refused_at_the_door_and_the_service(): void
    {
        [$invoice, $order] = $this->mixed();

        foreach ([CustomerCreditNote::DISCOUNT, CustomerCreditNote::ERROR] as $basis) {
            $this->assertSame([self::NAMING_REFUSED], $this->c3Door($invoice, ['amount' => 5, 'basis' => $basis, 'order_id' => $order->id]), $basis);
        }
        try {
            CustomerInvoices::creditNote($invoice->fresh(), 5, 0, 'سبب', $this->owner->id, basis: CustomerCreditNote::DISCOUNT, forOrderId: $order->id);
            $this->fail('the service must refuse');
        } catch (CreditNoteOrderRefused $e) {
            $this->assertSame(self::NAMING_REFUSED, $e->getMessage());
        }
        $this->assertSame(0, CustomerCreditNote::count());
        $this->assertSame(0, DB::table('customer_credit_note_orders')->count());
    }

    public function test_the_partial_reversal_is_never_reached_and_the_screen_is_told_nothing_of_it(): void
    {
        [$invoice, $order] = $this->mixed();
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT]));
        $this->c3Cancel($order);
        $this->assertSame([self::NAMING_REFUSED], $this->c3Door($invoice, ['amount' => 5, 'basis' => CustomerCreditNote::ERROR, 'order_id' => $order->id]));

        // لا إشعارَ مسمّى غيرَ إرجاع → لا حصص للعكس الجزئيّ، ولا قيدَ عكسٍ جزئيّ، ولا حجمَ يُعرض للشاشة
        $this->assertNull(BilledOrderCancel::cuts($order->fresh()));
        $this->assertSame([], BoutiqueAmountCap::normalRooms($invoice->fresh()));
        $this->assertArrayNotHasKey('normal_room', (array) collect(CreditNoteOrders::choices($invoice->fresh()))->first());
        $this->assertSame(0, DB::table('journal_entries')->whereNotNull('reverses_id')->count(), 'no reversal entry at all: the cancel was refused');

        // وإلغاءُ طلبٍ بلا إشعار يعكس كاملًا كما كان (لا عكسَ جزئيًّا)
        [$clean, $cleanOrder] = [$this->c3Billed([[$this->bag, 1], [$this->rose, 4]]), null];
        $cleanOrder = $clean->orders()->firstOrFail();
        $this->assertNull($this->c3Cancel($cleanOrder));
        $reversals = DB::table('journal_entries')->whereNotNull('reverses_id')->get();
        $this->assertSame(2, $reversals->count());
        foreach ($reversals as $r) {
            $original = DB::table('journal_entries')->where('id', $r->reverses_id)->first();
            $this->assertSame(
                DB::table('journal_lines')->where('journal_entry_id', $original->id)->sum('debit'),
                DB::table('journal_lines')->where('journal_entry_id', $r->id)->sum('credit'),
                'a full reversal mirrors its original'
            );
        }
    }
}
