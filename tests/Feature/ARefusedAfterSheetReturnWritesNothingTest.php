<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueInvoiceReturn;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueInvoiceDues;
use App\Support\BoutiqueReturns;
use App\Support\Boutiques;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\Support\InvoiceDuesOn;
use Tests\TestCase;

/**
 * مرتجعُ بند فاتورةٍ حملته ورقةُ بوتيك مردودٌ — قبل أن يُكتب شيء، من كلّ باب.
 *
 * ═══ لماذا ═══
 *
 * مرتجعُ ما بعد الورقة إشعارٌ في `boutique_returns`، و`order_id` فيها إلزاميٌّ كما في main،
 * وبندُ فاتورة العميل لا طلبَ له. فموضعُه قرارُ المالك: جدولٌ إضافيٌّ جديد، أو إرخاءُ القيد عن
 * عمودٍ قديم. وإلى أن يقرّر لا تمسّ هجرةٌ من السلسلة ذلك الجدول، ويُردّ الطريقُ: لا إشعار، ولا
 * إلغاء، ولا مرتجع، ولا قيد، ولا ذمّة، ولا نقاط، ولا مخزون.
 *
 * وما لم تحمله ورقةٌ من الفاتورة نفسِها يُردّ ويُنقص كما كان، والخصمُ والسعرُ ليسا إرجاعًا.
 */
class ARefusedAfterSheetReturnWritesNothingTest extends TestCase
{
    use RefreshDatabase, InvoiceDuesOn;

    private Business $shop;

    private User $owner;

    private Branch $main;

    private Boutique $lama;

    private Boutique $reem;

    private Product $silver;

    private Product $scent;

    private Product $mine;

    private Customer $company;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر الردّ', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->main = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'refused@test.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true, 'returns_terms' => BoutiqueReturns::TERMS_ALL, 'returns_terms_ref' => 'ع 1']);
        $this->reem = Boutique::create(['business_id' => $this->shop->id, 'name' => 'ريم', 'commission_rate' => 10, 'active' => true]);
        $this->silver = $this->product('فضّة', 6, $this->lama);
        $this->scent = $this->product('عطر', 10, $this->reem);
        $this->mine = $this->product('باقة', 20);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, ?Boutique $of = null): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 0, 'quantity' => 500, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $of?->id]);
    }

    /** فاتورةٌ فيها فضّةُ لمى (×2) وعطرُ ريم وباقةُ المتجر — وورقةُ لمى تحمل الفضّة، والعطرُ لم تحمله ورقة */
    private function carried(bool $paid = true): CustomerInvoice
    {
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->company, ['branch_id' => $this->main->id], array_map(
            fn ($l) => ['product_id' => $l[0]->id, 'description' => $l[0]->name, 'quantity' => $l[1], 'unit_price' => (float) $l[0]->price],
            [[$this->silver, 2], [$this->scent, 1], [$this->mine, 1]],
        ), $this->owner->id), $this->owner->id);
        CustomerPayments::record($this->shop->id, $this->company, 42, ['method' => 'نقدي'], [$invoice->id => 42], $this->owner->id);

        Carbon::setTestNow('2027-03-02 09:00:00');
        $sheet = Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02');
        if ($paid) {
            $this->post("/admin/expenses/{$sheet->expense_id}/paid", ['method' => 'نقدي'])->assertSessionHasNoErrors();
        }
        Carbon::setTestNow('2027-03-05 10:00:00');

        $this->assertNotNull($this->line($invoice, $this->silver)->boutique_settlement_id, 'الضابط: الورقةُ حملت الفضّة');
        $this->assertNull($this->line($invoice, $this->scent)->boutique_settlement_id, 'الضابط: والعطرُ لم تحمله ورقة');

        return $invoice;
    }

    private function line(CustomerInvoice $invoice, Product $p): BoutiqueInvoiceLine
    {
        return BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->where('product_id', $p->id)->sole();
    }

    private function item(CustomerInvoice $invoice, Product $p): int
    {
        return (int) $invoice->items()->where('product_id', $p->id)->value('id');
    }

    /** كلُّ ما قد يكتبه مرتجعٌ أو إلغاء */
    private function state(CustomerInvoice $invoice): array
    {
        $bal = fn (string $k) => round(Ledger::balance($this->shop->id, $k), 3) + 0.0;

        return [
            'notes' => CustomerCreditNote::where('business_id', $this->shop->id)->count(),
            'status' => $invoice->fresh()->status,
            'after_sheet_notes' => BoutiqueReturn::where('business_id', $this->shop->id)->count(),
            'line_returns' => BoutiqueInvoiceReturn::where('business_id', $this->shop->id)->count(),
            'lines' => BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->orderBy('id')->get(['returned_quantity', 'returned_net', 'voided_at', 'boutique_settlement_id'])->toArray(),
            'entries' => JournalEntry::where('business_id', $this->shop->id)->count(),
            '2160' => $bal('boutique_payable'), '1370' => $bal('boutique_receivable'), 'receivable' => $bal('receivable'), 'sales' => $bal('sales'),
            'points' => (int) $this->company->fresh()->points,
            'stock' => Product::where('business_id', $this->shop->id)->orderBy('id')->pluck('quantity')->all(),
            'sheets' => BoutiqueSettlement::where('business_id', $this->shop->id)->orderBy('id')->get(['gross', 'net', 'expense_id'])->toArray(),
        ];
    }

    public function test_a_return_note_naming_a_piece_its_sheet_carries_is_refused_from_the_door_and_the_service_and_writes_nothing(): void
    {
        foreach ([true, false] as $paid) {
            DB::beginTransaction();
            $invoice = $this->carried($paid);
            $before = $this->state($invoice);
            $pieces = [$this->item($invoice, $this->silver) => ['quantity' => 1, 'sellable' => 1], $this->item($invoice, $this->scent) => ['quantity' => 0]];

            $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['amount' => 6, 'reason' => 'عادت', 'basis' => CustomerCreditNote::RETURN, 'pieces' => $pieces, 'token' => 'door-'.(int) $paid])
                ->assertSessionHasErrors();
            $this->assertStringContainsString('ينتظر قرار المالك', implode(' ', session('errors')->all()));
            $this->assertSame($before, $this->state($invoice), 'كتب البابُ شيئًا قبل الردّ — ورقةٌ '.($paid ? 'سُدّدت' : 'لم تُسدَّد'));

            try {
                CustomerInvoices::creditNote($invoice->fresh(), 6, 0.0, 'عادت', $this->owner->id,
                    items: BoutiqueInvoiceDues::noteItems($invoice, $pieces), basis: CustomerCreditNote::RETURN);
                $this->fail('كُتب إشعارُ إرجاعٍ لقطعةٍ حملتها ورقة');
            } catch (RuntimeException $e) {
                $this->assertStringContainsString('ينتظر قرار المالك', $e->getMessage());
            }
            $this->assertSame($before, $this->state($invoice), 'كتبت الخدمةُ شيئًا قبل الردّ');
            DB::rollBack();
            Carbon::setTestNow('2027-02-10 10:00:00');
        }
    }

    public function test_cancelling_an_invoice_whose_piece_a_sheet_carries_is_refused_and_writes_nothing(): void
    {
        // والإلغاءُ لا يكون إلّا بلا تحصيل: ورقةٌ حملت بندًا ثمّ أُلغي تحصيلُه
        $invoice = $this->carried(false);
        CustomerPayments::cancel($invoice->allocations()->firstOrFail()->payment, 'خطأ');
        $before = $this->state($invoice);

        try {
            CustomerInvoices::cancel($invoice->fresh(), 'خطأ', $this->owner->id);
            $this->fail('أُلغيت فاتورةٌ حملت ورقةٌ قطعةً منها');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('ينتظر قرار المالك', $e->getMessage());
            $this->assertStringContainsString('فضّة', $e->getMessage());
        }

        $this->assertSame(CustomerInvoice::ISSUED, $invoice->fresh()->status);
        $this->assertSame($before, $this->state($invoice));
    }

    public function test_the_same_invoice_still_returns_what_no_sheet_carries_and_the_carried_piece_is_named_as_zero(): void
    {
        $invoice = $this->carried();
        $before = $this->state($invoice);
        $pieces = [$this->item($invoice, $this->silver) => ['quantity' => 0], $this->item($invoice, $this->scent) => ['quantity' => 1]];

        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['amount' => 10, 'reason' => 'عاد العطر', 'basis' => CustomerCreditNote::RETURN, 'pieces' => $pieces, 'token' => 'scent'])
            ->assertSessionHasNoErrors();

        $after = $this->state($invoice);
        $this->assertSame($before['notes'] + 1, $after['notes']);
        $this->assertSame($before['line_returns'] + 1, $after['line_returns']);
        $this->assertSame(0, $after['after_sheet_notes'], 'ولا إشعارَ ما بعد الورقة');
        $this->assertSame([0.0, 1.0], [(float) $this->line($invoice, $this->silver)->returned_quantity, (float) $this->line($invoice, $this->scent)->returned_quantity]);
        $this->assertSame($before['sheets'], $after['sheets'], 'ورقةُ لمى كما هي');
    }

    public function test_a_discount_on_that_invoice_is_not_a_return_and_passes(): void
    {
        $invoice = $this->carried();
        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['amount' => 2, 'reason' => 'خصم', 'basis' => 'discount', 'token' => 'off'])->assertSessionHasNoErrors();

        $this->assertSame(1, CustomerCreditNote::where('business_id', $this->shop->id)->count());
        $this->assertSame([0.0, 0.0], [(float) $this->line($invoice, $this->silver)->returned_quantity, (float) $this->line($invoice, $this->scent)->returned_quantity]);
        $this->assertSame(0, BoutiqueReturn::count());
    }

    /** ولو نسي بابٌ أن يسأل: لا يُكتب مرتجعٌ لبندٍ حملته ورقة، والمعاملةُ كلُّها تُردّ */
    public function test_the_line_itself_refuses_when_a_door_forgets_to_ask(): void
    {
        $invoice = $this->carried();
        $before = $this->state($invoice);
        $silver = $this->item($invoice, $this->silver);

        try {
            DB::transaction(function () use ($invoice, $silver) {
                $note = CustomerCreditNote::create(['business_id' => $this->shop->id, 'customer_invoice_id' => $invoice->id, 'number' => 'CN-T-1', 'amount' => 6, 'tax_amount' => 0,
                    'issued_at' => now()->toDateString(), 'reason' => 'باب', 'source' => CustomerInvoices::NOTE_MANUAL, 'created_by' => $this->owner->id]);
                BoutiqueInvoiceDues::returned($invoice, $note, [['key' => 'i'.$silver, 'quantity_before' => 2, 'quantity_after' => 1]]);
            });
            $this->fail('كُتب مرتجعُ بندٍ حملته ورقة');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('ينتظر قرار المالك', $e->getMessage());
        }

        $this->assertSame($before, $this->state($invoice));
    }

    public function test_an_invoice_no_sheet_carries_is_cancelled_and_returned_as_before(): void
    {
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->company, ['branch_id' => $this->main->id], [
            ['product_id' => $this->silver->id, 'description' => 'فضّة', 'quantity' => 1, 'unit_price' => 6],
        ], $this->owner->id), $this->owner->id);
        $this->assertNull(BoutiqueInvoiceDues::afterSheetRefusal($invoice));

        CustomerInvoices::cancel($invoice->fresh(), 'خطأ', $this->owner->id);
        $this->assertSame(CustomerInvoice::CANCELLED, $invoice->fresh()->status);
        $this->assertNotNull($this->line($invoice, $this->silver)->voided_at);
    }
}
