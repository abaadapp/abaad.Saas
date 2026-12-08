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
use App\Models\FinancialCorrection;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\FinancialCorrections;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * الاعتمادُ الثنائيّ (#196) لا يُسقط من الطلب شيئًا ممّا يعكس مستحقَّ البوتيك (#271).
 *
 * إرجاعُ بند بوتيكٍ على فاتورةٍ بلا طلب يحمل «القطع» (`pieces`). كانت حمولةُ الطلب تحفظ المبلغَ والسببَ
 * والبنودَ ولا القطع، فيصدر الإشعارُ المعتمَد بلا بنوده: يُردّ المالُ للعميل ويبقى مستحقُّ البوتيك.
 * وبعد الإصلاح: تُحفظ القطعُ مع الطلب، وتُسأل ثانيةً عند الاعتماد عن حال اليوم، ويقع كلُّ شيءٍ مرّةً واحدة.
 */
class AnApprovedCreditNoteKeepsItsBoutiquePiecesTest extends TestCase
{
    use RefreshDatabase;
    use TurnsOnAccountingPolicies;

    private Business $shop;

    private User $owner;

    private Customer $hotel;

    private Product $silver;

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
        $lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->silver = Product::create(['business_id' => $this->shop->id, 'name' => 'قطعة فضّة', 'price' => 10, 'cost' => 0, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $lama->id]);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function invoice(array $data = []): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->hotel, $data, [
            ['product_id' => $this->silver->id, 'description' => 'قطعة فضّة', 'quantity' => 10, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id)->fresh();
    }

    private function requested(int $qty = 2): array
    {
        $this->turnOnPolicy($this->shop->id, BoutiqueSwitches::INVOICE_DUES);
        $this->approver = User::create([
            'business_id' => $this->shop->id, 'name' => 'المحاسبة', 'email' => 'acc@approved.om', 'password' => bcrypt('x'), 'role' => 'accountant', 'status' => 'نشط',
            'permissions' => ['dashboard', 'orders', Permissions::FINANCIAL_CORRECTION_APPROVE],
        ]);
        Setting::create(['business_id' => $this->shop->id, 'key' => FinancialCorrections::SETTING, 'value' => '1']);
        $invoice = $this->invoice();
        $line = BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->sole();

        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'عادت قطع', 'basis' => CustomerCreditNote::RETURN, 'token' => 'ap-'.uniqid(), 'amount' => 10 * $qty, 'tax_amount' => 0,
            'pieces' => [$line->customer_invoice_item_id => ['quantity' => $qty, 'sellable' => $qty]],
        ])->assertSessionHasNoErrors();

        return [$invoice, $line, FinancialCorrection::sole()];
    }

    private function approve(FinancialCorrection $row)
    {
        return $this->actingAs($this->approver)->post(route('admin.customerInvoices.corrections.approve', $row->id));
    }

    public function test_the_request_keeps_the_pieces_and_nothing_is_written_before_approval(): void
    {
        [, $line, $row] = $this->requested();

        $this->assertSame(0, CustomerCreditNote::count());
        $this->assertSame(0.0, (float) $line->fresh()->returned_quantity);
        $this->assertSame(2.0, (float) ((array) $row->payload['pieces'])[$line->customer_invoice_item_id]['quantity']);
    }

    public function test_an_approved_return_by_pieces_reverses_the_boutique_due_once_and_refunds_the_customer(): void
    {
        $payable = null;
        [$invoice, $line, $row] = $this->requested();
        $payable = Ledger::balance($this->shop->id, 'boutique_payable');

        $this->approve($row)->assertSessionHasNoErrors();

        $note = CustomerCreditNote::sole();
        $this->assertEqualsWithDelta(20.0, (float) $note->amount, 0.0005);
        $this->assertNotNull($note->items, 'الإشعارُ المعتمَد صدر بلا بنود');
        $this->assertSame(2.0, (float) $line->fresh()->returned_quantity);
        // قطعتان بثمانيةٍ لكلٍّ (عشرةٌ ناقص عمولة ٢٠٪)
        $this->assertEqualsWithDelta($payable - 16.0, Ledger::balance($this->shop->id, 'boutique_payable'), 0.0005);
        $this->assertEqualsWithDelta(20.0, $invoice->fresh()->creditedTotal(), 0.0005);
    }

    public function test_approving_twice_writes_nothing_the_second_time(): void
    {
        [, $line, $row] = $this->requested();
        $this->approve($row)->assertSessionHasNoErrors();
        $payable = Ledger::balance($this->shop->id, 'boutique_payable');

        $this->approve($row);

        $this->assertSame(1, CustomerCreditNote::count());
        $this->assertSame(2.0, (float) $line->fresh()->returned_quantity);
        $this->assertEqualsWithDelta($payable, Ledger::balance($this->shop->id, 'boutique_payable'), 0.0005);
    }

    public function test_an_approval_after_the_pieces_were_returned_elsewhere_is_refused_in_arabic_and_writes_nothing(): void
    {
        [, $line, $row] = $this->requested();
        // رُدّت تسعٌ من العشر في الأثناء بطريقٍ آخر: لا يبقى إلّا واحدةٌ، والطلبُ باثنتين
        $line->forceFill(['returned_quantity' => 9])->save();
        $payable = Ledger::balance($this->shop->id, 'boutique_payable');

        $response = $this->approve($row);

        $response->assertSessionHasErrors('correction');
        $this->assertMatchesRegularExpression('/\p{Arabic}/u', (string) collect(session('errors')?->getBag('default')->all() ?? [])->first());
        $this->assertSame(0, CustomerCreditNote::count());
        $this->assertSame(9.0, (float) $line->fresh()->returned_quantity);
        $this->assertEqualsWithDelta($payable, Ledger::balance($this->shop->id, 'boutique_payable'), 0.0005);
        $this->assertTrue($row->fresh()->isPending() || $row->fresh()->status === FinancialCorrection::STALE);
    }

    public function test_an_approval_never_exceeds_what_the_named_pieces_are_worth(): void
    {
        [, $line, $row] = $this->requested();
        // حمولةٌ عُبث بمبلغها: الفاتورةُ كلُّها بوتيك، فلا يُرجَع منها أكثرُ من قيمة القطع المسمّاة (٢٠)
        $payload = (array) $row->payload;
        $payload['amount'] = 100.0;
        $row->forceFill(['payload' => $payload])->save();

        $this->approve($row)->assertSessionHasErrors('correction');

        $this->assertSame(0, CustomerCreditNote::count());
        $this->assertSame(0.0, (float) $line->fresh()->returned_quantity);
    }
}
