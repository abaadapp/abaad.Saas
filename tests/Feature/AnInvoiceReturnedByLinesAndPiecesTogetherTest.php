<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\BoutiqueInvoiceReturn;
use App\Models\FinancialCorrection;
use App\Models\PointTransaction;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Boutiques;
use App\Support\FinancialCorrections;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * إرجاعٌ بالبنود وبقطع البوتيك معًا على ورقةٍ صُرفت عليها نقاطُ ولاء وقواعدُ الإرجاع مشغّلة (#292 + #271).
 *
 * كان كلٌّ من الطريقين يردّ الآخر، فلا يُقبل إرجاعُ بند البوتيك أصلًا، ويُخطئ الجمعُ بينهما بخطأ خادم.
 * القاعدة الآن: بنودٌ تسمّي بنودَها وقطعٌ تسمّي قطعَها في إشعارٍ واحد، ومبلغُه مجموعُ ما سُمّي، ولا بندَ ولا
 * قطعةَ ولا كميّةَ ولا مبلغَ يُعدّ مرّتين: بندٌ مُرجَعٌ بالطريقين يُردّ صراحةً، وما رُدّ قبلُ بالقطع يُحسب فلا يُردّ
 * بالبنود ثانيةً.
 */
class AnInvoiceReturnedByLinesAndPiecesTogetherTest extends TestCase
{
    use RefreshDatabase;
    use TurnsOnAccountingPolicies;

    private Business $shop;

    private User $owner;

    private Customer $hotel;

    private Product $silver;

    private Product $rose;

    private Boutique $lama;

    private User $approver;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر المسائل', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'loyalty_enabled' => '1', 'loyalty_earn_rate' => '5'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'open@issues.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111111', 'language' => 'ar', 'allow_credit_sales' => true, 'points' => 2000]);
        $this->lama = $lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->silver = Product::create(['business_id' => $this->shop->id, 'name' => 'قطعة فضّة', 'price' => 10, 'cost' => 0, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $lama->id]);
        $this->rose = Product::create(['business_id' => $this->shop->id, 'name' => 'ورد', 'price' => 5, 'cost' => 1, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function invoice(array $data = [], float $silverQty = 10, float $silverPrice = 10): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->hotel, $data, [
            ['product_id' => $this->silver->id, 'description' => 'قطعة فضّة', 'quantity' => $silverQty, 'unit_price' => $silverPrice],
            ['product_id' => $this->rose->id, 'description' => 'ورد', 'quantity' => 4, 'unit_price' => 5],
        ], $this->owner->id), $this->owner->id)->fresh();
    }

    private function on(): void
    {
        $this->turnOnPolicy($this->shop->id, BoutiqueSwitches::INVOICE_DUES, InvoiceLoyalty::RETURN_RULES);
    }

    private function silverId(CustomerInvoice $invoice): int
    {
        return (int) $invoice->items()->where('product_id', $this->silver->id)->value('id');
    }

    private function key(CustomerInvoice $invoice, string $starts): string
    {
        return (string) collect(CustomerInvoiceEdits::state($invoice->fresh())['lines'])->first(fn ($l) => str_starts_with((string) $l['description'], $starts))['key'];
    }

    private function giveBack(CustomerInvoice $invoice, array $lines, array $pieces, ?string $token = null, ?float $amount = null)
    {
        return $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', array_filter([
            'reason' => 'عادت بعض القطع', 'basis' => CustomerCreditNote::RETURN, 'token' => $token ?? 'lp-'.uniqid(),
            'lines' => $lines ?: null, 'pieces' => $pieces ?: null, 'amount' => $amount, 'tax_amount' => $amount === null ? null : 0,
        ]));
    }

    private function dues(): float
    {
        return Ledger::balance($this->shop->id, 'boutique_payable');
    }

    private function redeemReturned(CustomerInvoice $invoice): int
    {
        return (int) PointTransaction::where('customer_invoice_id', $invoice->id)->where('source_key', 'like', 'cinv:'.$invoice->id.':redeem:%')->sum('points');
    }

    /** ما رُدّ من بنده بكسرِ كمّيّته، كما يُحسب: نصيبُ «كلِّ ما رُدّ حتى الآن» ناقصًا ما قبله — هنا دفعةٌ واحدة */
    private function share(float $value, float $qty, float $of): float
    {
        return abs($qty - $of) < 0.0005 ? round($value, 3) : round($value * $qty / $of, 3);
    }

    public function test_lines_and_pieces_in_one_note_add_up_without_counting_anything_twice(): void
    {
        $this->on();
        $invoice = $this->invoice(['redeem_points' => 1000]);
        $silver = $invoice->items()->find($this->silverId($invoice));
        $rose = $invoice->items()->where('product_id', $this->rose->id)->first();
        $dues = $this->dues();

        $this->giveBack($invoice, [['key' => $this->key($invoice, 'ورد'), 'quantity' => 2]], [$silver->id => ['quantity' => 3, 'sellable' => 3]])->assertSessionHasNoErrors();

        $note = CustomerCreditNote::sole();
        $expected = round($this->share((float) $silver->line_total, 3, 10) + $this->share((float) $rose->line_total, 2, 4), 3);
        $this->assertEqualsWithDelta($expected, (float) $note->amount, 0.0005, 'مبلغُ الإشعار ليس مجموعَ ما سُمّي');
        $keys = array_column($note->items, 'key');
        $this->assertSame(count($keys), count(array_unique($keys)), 'بندٌ مكرّرٌ في الإشعار');
        $this->assertEqualsWithDelta($note->amount, array_sum(array_column($note->items, 'total')), 0.0005);
        $this->assertSame(3.0, (float) BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->sole()->returned_quantity);
        // مستحقُّ البوتيك: ثلاثُ قطعٍ بثمانيةٍ (عمولة ٢٠٪) ناقصًا حصّةَ خصم النقاط من البند
        $this->assertLessThan($dues, $this->dues());
        // والنقاط المصروفة تعود بحصّة ما رُدّ من البندين معًا (قاعدةُ #292)
        $issued = (int) round((float) $invoice->items()->sum('loyalty_discount') * 1000);
        $shareB = (int) round($this->share((float) $silver->loyalty_discount, 3, 10) * 1000) + (int) round($this->share((float) $rose->loyalty_discount, 2, 4) * 1000);
        $this->assertSame(intdiv(1000 * min($shareB, $issued), $issued), $this->redeemReturned($invoice));
    }

    public function test_a_piece_named_in_a_returned_line_and_in_pieces_is_refused_explicitly(): void
    {
        $this->on();
        $invoice = $this->invoice(['redeem_points' => 1000]);
        $silver = $this->silverId($invoice);
        $dues = $this->dues();

        $this->giveBack($invoice, [['key' => 'i'.$silver, 'quantity' => 2]], [$silver => ['quantity' => 2, 'sellable' => 2]])->assertSessionHasErrors();

        $this->assertSame(0, CustomerCreditNote::count());
        $this->assertEqualsWithDelta($dues, $this->dues(), 0.0005);
        $this->assertSame(0.0, (float) BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->sole()->returned_quantity);
    }

    public function test_returns_by_pieces_then_the_rest_never_pass_the_line_and_add_up_to_it_to_the_baisa(): void
    {
        $this->on();
        // سبعٌ بثلاثةٍ وثلاثمئةٍ وثلاثٍ وثلاثين: التقريبُ لا يتجمّع
        $invoice = $this->invoice(['redeem_points' => 1000], 7, 3.333);
        $silver = $invoice->items()->find($this->silverId($invoice));

        foreach ([2, 4] as $n) {
            $this->giveBack($invoice, [], [$silver->id => ['quantity' => $n, 'sellable' => $n]])->assertSessionHasNoErrors();
        }
        // وبقيت واحدة: لا يُرجَع منها اثنتان
        $this->giveBack($invoice, [], [$silver->id => ['quantity' => 2, 'sellable' => 2]])->assertSessionHasErrors();
        $this->assertSame(2, CustomerCreditNote::count());
        $this->giveBack($invoice, [], [$silver->id => ['quantity' => 1, 'sellable' => 1]])->assertSessionHasNoErrors();

        $this->assertEqualsWithDelta((float) $silver->line_total, (float) CustomerCreditNote::sum('amount'), 0.0005, 'مجموعُ الإشعارات لا يساوي البند');
        $this->assertSame(7.0, (float) BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->sole()->returned_quantity);
        // وبعدها لا يُرجَع البندُ بالبنود ثانيةً — ما رُدّ بالقطع يُحسب
        $this->giveBack($invoice, [['key' => 'i'.$silver->id, 'quantity' => 1]], [])->assertSessionHasErrors();
        $this->assertSame(3, CustomerCreditNote::count());
        $this->assertSame($invoice->items()->sum('loyalty_discount') > 0, $this->redeemReturned($invoice) > 0);
    }

    /** @return array<string, array{0: string}> */
    public static function taxModes(): array
    {
        return ['added on top' => ['exclusive'], 'inside the price' => ['inclusive']];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('taxModes')]
    public function test_vat_is_reversed_to_the_baisa_in_both_modes_for_lines_and_pieces_together(string $mode): void
    {
        $this->on();
        foreach (['vat_enabled' => '1', 'vat_rate' => '5', 'tax_mode' => $mode] as $k => $v) {
            Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => $k], ['value' => $v]);
        }
        $invoice = $this->invoice(['redeem_points' => 1000]);
        $silver = $invoice->items()->find($this->silverId($invoice));
        $rose = $invoice->items()->where('product_id', $this->rose->id)->first();
        $payable = Ledger::balance($this->shop->id, 'tax_payable');

        $this->giveBack($invoice, [['key' => $this->key($invoice, 'ورد'), 'quantity' => 1]], [$silver->id => ['quantity' => 4, 'sellable' => 4]])->assertSessionHasNoErrors();

        $note = CustomerCreditNote::sole();
        $tax = round($this->share((float) $silver->tax_amount, 4, 10) + $this->share((float) $rose->tax_amount, 1, 4), 3);
        $this->assertGreaterThan(0, $tax);
        $this->assertEqualsWithDelta($tax, (float) $note->tax_amount, 0.0015, 'ضريبةُ الإشعار ليست مجموعَ ضريبتي ما سُمّي');
        $this->assertEqualsWithDelta($tax, array_sum(array_column($note->items, 'tax')), 0.0005);
        $this->assertEqualsWithDelta($payable - (float) $note->tax_amount, Ledger::balance($this->shop->id, 'tax_payable'), 0.0005, 'ما عُكس من الضريبة المستحقّة ليس ضريبةَ الإشعار');
    }

    /** @return array<string, array{0: float}> */
    public static function commissions(): array
    {
        return ['zero' => [0.0], 'fifteen' => [15.0], 'twenty' => [20.0]];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('commissions')]
    public function test_the_boutique_due_reversed_follows_the_commission_it_was_sold_with(float $rate): void
    {
        $this->on();
        $this->lama->update(['commission_rate' => $rate]);
        $invoice = $this->invoice(['redeem_points' => 0]);
        $silver = $invoice->items()->find($this->silverId($invoice));
        $dues = $this->dues();
        $this->assertGreaterThan(0, $dues);

        $this->giveBack($invoice, [], [$silver->id => ['quantity' => 2, 'sellable' => 2]], null, 20)->assertSessionHasNoErrors();

        $return = BoutiqueInvoiceReturn::sole();
        $this->assertEqualsWithDelta(20.0, (float) $return->gross, 0.0005);
        $this->assertEqualsWithDelta(round(20 * $rate / 100, 3), (float) $return->commission, 0.0005);
        $this->assertEqualsWithDelta(20 - 20 * $rate / 100, (float) $return->net, 0.0005);
        $this->assertEqualsWithDelta($dues - (float) $return->net, $this->dues(), 0.0005);
    }

    public function test_with_dual_approval_the_lines_and_the_pieces_wait_together_and_happen_once(): void
    {
        $this->on();
        $this->approver = User::create([
            'business_id' => $this->shop->id, 'name' => 'المحاسبة', 'email' => 'acc@both.om', 'password' => bcrypt('x'), 'role' => 'accountant', 'status' => 'نشط',
            'permissions' => ['dashboard', 'orders', Permissions::FINANCIAL_CORRECTION_APPROVE],
        ]);
        Setting::create(['business_id' => $this->shop->id, 'key' => FinancialCorrections::SETTING, 'value' => '1']);
        $invoice = $this->invoice(['redeem_points' => 1000]);
        $silver = $this->silverId($invoice);
        $dues = $this->dues();

        $this->giveBack($invoice, [['key' => $this->key($invoice, 'ورد'), 'quantity' => 2]], [$silver => ['quantity' => 3, 'sellable' => 3]])->assertSessionHasNoErrors();
        $row = FinancialCorrection::sole();
        $this->assertSame(0, CustomerCreditNote::count());
        $this->assertEqualsWithDelta($dues, $this->dues(), 0.0005);

        $this->actingAs($this->approver)->post(route('admin.customerInvoices.corrections.approve', $row->id))->assertSessionHasNoErrors();
        $note = CustomerCreditNote::sole();
        $this->assertCount(2, array_filter($note->items, fn ($r) => ($r['change'] ?? null) === 'returned'));
        $this->assertSame(3.0, (float) BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->sole()->returned_quantity);
        $after = [$this->dues(), $this->redeemReturned($invoice)];

        $this->actingAs($this->approver)->post(route('admin.customerInvoices.corrections.approve', $row->id));
        $this->assertSame(1, CustomerCreditNote::count());
        $this->assertEqualsWithDelta($after[0], $this->dues(), 0.0005);
        $this->assertSame($after[1], $this->redeemReturned($invoice));
    }

    public function test_a_piece_its_sheet_already_carried_is_refused_with_lines_too_and_nothing_is_written(): void
    {
        $this->on();
        $invoice = $this->invoice(['redeem_points' => 0]);
        CustomerPayments::record($this->shop->id, $this->hotel, (float) $invoice->total, ['method' => 'نقدي'], [$invoice->id => (float) $invoice->total], $this->owner->id);
        Carbon::setTestNow('2027-03-02 09:00:00');
        Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02');
        $this->assertNotNull(BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->sole()->boutique_settlement_id, 'الضابط: الورقةُ حملت البند');
        $dues = $this->dues();

        $this->giveBack($invoice, [['key' => $this->key($invoice, 'ورد'), 'quantity' => 1]], [$this->silverId($invoice) => ['quantity' => 1, 'sellable' => 1]])->assertSessionHasErrors();

        $this->assertSame(0, CustomerCreditNote::count());
        $this->assertEqualsWithDelta($dues, $this->dues(), 0.0005);
        $this->assertSame(0.0, (float) BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->sole()->returned_quantity);
    }

    public function test_before_its_sheet_the_same_return_is_accepted_and_the_shelf_is_not_moved_twice(): void
    {
        $this->on();
        $invoice = $this->invoice(['redeem_points' => 0]);
        $shelf = (int) $this->silver->fresh()->quantity;

        $this->giveBack($invoice, [['key' => $this->key($invoice, 'ورد'), 'quantity' => 1]], [$this->silverId($invoice) => ['quantity' => 1, 'sellable' => 1]], 'once')->assertSessionHasNoErrors();
        $this->giveBack($invoice, [['key' => $this->key($invoice, 'ورد'), 'quantity' => 1]], [$this->silverId($invoice) => ['quantity' => 1, 'sellable' => 1]], 'once');

        $this->assertSame(1, CustomerCreditNote::count());
        $this->assertSame(1.0, (float) BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->sole()->returned_quantity);
        // وفاتورةٌ بلا طلب لا رفَّ يتحرّك بإشعارها
        $this->assertSame($shelf, (int) $this->silver->fresh()->quantity);
    }

    /* ═══ ما كان مفتوحًا (٥): فاتورةٌ كلُّها بوتيك، ونقاطٌ صُرفت، وقواعدُ الإرجاع مشغّلة ═══ */

    private function boutiqueOnly(): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->hotel, ['redeem_points' => 1000], [
            ['product_id' => $this->silver->id, 'description' => 'قطعة فضّة', 'quantity' => 10, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id)->fresh();
    }

    public function test_a_boutique_only_invoice_with_points_spent_accepts_its_pieces_and_values_them_itself(): void
    {
        $this->on();
        $invoice = $this->boutiqueOnly();
        $this->assertTrue(InvoiceLoyalty::touches($invoice));
        $silver = $invoice->items()->sole();
        $dues = $this->dues();

        // المبلغ يُحسب من القطع المسمّاة، فلا يُكتب
        $this->giveBack($invoice, [], [$silver->id => ['quantity' => 2, 'sellable' => 2]])->assertSessionHasNoErrors();

        $note = CustomerCreditNote::sole();
        $this->assertEqualsWithDelta($this->share((float) $silver->line_total, 2, 10), (float) $note->amount, 0.0005);
        $this->assertSame(CustomerCreditNote::POINTS_BY_LINES, $note->points_rule);
        $this->assertSame(2.0, (float) BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->sole()->returned_quantity);
        $this->assertLessThan($dues, $this->dues());
        $this->assertGreaterThan(0, $this->redeemReturned($invoice), 'لم تعد النقاطُ المصروفة بحصّة ما رُدّ');
    }

    public function test_a_typed_amount_other_than_the_pieces_value_is_refused_when_points_follow_the_items(): void
    {
        $this->on();
        $invoice = $this->boutiqueOnly();
        $silver = $invoice->items()->sole();

        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'عادت', 'basis' => CustomerCreditNote::RETURN, 'token' => 'amt', 'amount' => 10, 'tax_amount' => 0,
            'pieces' => [$silver->id => ['quantity' => 2, 'sellable' => 2]],
        ])->assertSessionHasErrors();

        $this->assertSame(0, CustomerCreditNote::count());
    }

    public function test_lines_together_with_pieces_on_a_boutique_only_invoice_is_a_refusal_never_a_server_error(): void
    {
        $this->on();
        $invoice = $this->boutiqueOnly();
        $silver = $invoice->items()->sole();

        $response = $this->giveBack($invoice, [['key' => 'i'.$silver->id, 'quantity' => 2]], [$silver->id => ['quantity' => 2, 'sellable' => 2]]);

        $this->assertNotSame(500, $response->getStatusCode());
        $response->assertSessionHasErrors();
        $this->assertSame(0, CustomerCreditNote::count());
    }

    public function test_a_line_returned_by_pieces_without_points_cannot_be_returned_again_by_lines(): void
    {
        $this->on();
        $invoice = $this->invoice(['redeem_points' => 0]);
        $silver = $this->silverId($invoice);

        // لا نقاطَ على الورقة: يُرجَع البندُ كلُّه بالقطع بمبلغه المكتوب
        $this->giveBack($invoice, [], [$silver => ['quantity' => 10, 'sellable' => 10]], null, 100)->assertSessionHasNoErrors();
        $this->assertSame(1, CustomerCreditNote::count());

        // ثمّ بالبنود: ما رُدّ بالقطع محسوبٌ فلا يُردّ مرّتين
        $this->giveBack($invoice, [['key' => 'i'.$silver, 'quantity' => 1]], [])->assertSessionHasErrors();
        $this->assertSame(1, CustomerCreditNote::count());
        $this->assertSame(10.0, (float) BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->sole()->returned_quantity);
    }

    public function test_the_merge_itself_refuses_an_item_in_both_lists_and_writes_a_pieces_row_as_a_returned_row(): void
    {
        $merge = new \ReflectionMethod(CustomerInvoices::class, 'mergePieces');
        $line = ['key' => 'i7', 'change' => 'returned', 'total' => 5.0];
        $piece = ['key' => 'i7', 'change' => 'changed', 'description' => 'قطعة', 'quantity_before' => 10.0, 'quantity_after' => 8.0, 'total' => 20.0, 'tax' => 0.0];

        try {
            $merge->invoke(null, [$line], [$piece]);
            $this->fail('عُدّ البندُ مرّتين');
        } catch (\Illuminate\Validation\ValidationException $e) {
            $this->assertArrayHasKey('lines', $e->errors());
        }

        $merged = $merge->invoke(null, [$line], [['key' => 'i8'] + $piece]);
        $this->assertSame(['returned', true, 2.0], [$merged[1]['change'], $merged[1]['piece_item'], $merged[1]['quantity_returned']]);
    }
}
