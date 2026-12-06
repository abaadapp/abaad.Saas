<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\ManualInvoiceAdjustments;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * فاتورةٌ عليها إشعارٌ دائن لا تُلغى — فلا يُنقَص الشيءُ نفسُه مرّتين.
 *
 * الإلغاء يعكس قيد الفاتورة كلّه، والإشعار باقٍ بقيده. فاتورة 105 (100 + 5
 * ضريبة) عليها إشعار 21 (20 + 1) ثمّ تُلغى: كان الإيراد يخرج −20 والضريبة −1
 * والذمّة −21، بلا بيعٍ ولا مرتجع. الآن يُرفض الإلغاء ويُقال لماذا، والدفتر
 * يبقى كما كان. والفاتورة بلا إشعار تُلغى كما كانت.
 */
class ACreditedInvoiceIsNotCancelledTwiceTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Customer $customer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => 'vat_enabled'], ['value' => '1']);
        Currency::create([
            'business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني',
            'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true,
        ]);
        Ledger::seedChart($this->shop->id);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->customer = Customer::create([
            'business_id' => $this->shop->id, 'name' => 'عميل', 'allow_credit_sales' => true,
        ]);
    }

    private function invoice(): CustomerInvoice
    {
        $invoice = CustomerInvoices::create($this->shop->id, $this->customer, [], [
            ['description' => 'توريد', 'quantity' => 2, 'unit_price' => 50],
        ], $this->owner->id);

        return CustomerInvoices::issue($invoice, $this->owner->id);
    }

    /** @return array{sales:float,vat:float,ar:float,returns:float} */
    private function books(): array
    {
        $b = $this->shop->id;

        return [
            'sales' => Ledger::balance($b, 'sales'),
            'vat' => Ledger::balance($b, 'tax_payable'),
            'ar' => Ledger::balance($b, 'receivable'),
            'returns' => Ledger::balance($b, 'sales_returns'),
        ];
    }

    public function test_an_invoice_with_a_credit_note_refuses_to_be_cancelled(): void
    {
        $invoice = $this->invoice();
        $this->assertSame(105.0, (float) $invoice->total);

        $this->actingAs($this->owner)->post(route('admin.customerInvoices.creditNote', $invoice->id), [
            'basis' => 'return', 'token' => 'credited-1',
            'amount' => 21, 'tax_amount' => 1, 'reason' => 'رُدّت باقة',
        ])->assertSessionHasNoErrors();

        $before = $this->books();
        $entries = JournalEntry::where('business_id', $this->shop->id)->count();

        $this->actingAs($this->owner)
            ->post(route('admin.customerInvoices.cancel', $invoice->id), ['reason' => 'أُلغي الطلب'])
            ->assertSessionHasErrors('invoice')
            ->assertSessionHas('toast.type', 'danger'); // ولا يبقى الرفضُ صامتًا على الشاشة

        $this->assertSame(CustomerInvoice::ISSUED, $invoice->fresh()->status);
        $this->assertSame($entries, JournalEntry::where('business_id', $this->shop->id)->count(), 'no reversal may be posted');
        $this->assertSame($before, $this->books());

        // الدفتر بعد الإشعار وحده: الذمّة 84، والمرتجع 20، والضريبة 4
        $this->assertSame(84.0, round($before['ar'], 3));
        $this->assertSame(20.0, round($before['returns'], 3));
    }

    public function test_the_refusal_says_what_to_do_instead(): void
    {
        $invoice = $this->invoice();
        $this->actingAs($this->owner)->post(route('admin.customerInvoices.creditNote', $invoice->id), [
            'basis' => 'return', 'token' => 'credited-2',
            'amount' => 21, 'tax_amount' => 1, 'reason' => 'رُدّت باقة',
        ])->assertSessionHasNoErrors();

        $why = ManualInvoiceAdjustments::cancelRefusal($invoice->fresh());

        $this->assertNotNull($why);
        $this->assertStringContainsString('21.000', $why);
        $this->assertStringContainsString('84.000', $why);
    }

    public function test_an_invoice_without_a_credit_note_still_cancels(): void
    {
        $invoice = $this->invoice();

        $this->actingAs($this->owner)
            ->post(route('admin.customerInvoices.cancel', $invoice->id), ['reason' => 'أُلغي الطلب'])
            ->assertSessionHasNoErrors();

        $this->assertSame(CustomerInvoice::CANCELLED, $invoice->fresh()->status);
        $books = $this->books();
        $this->assertSame(0.0, round($books['sales'], 3));
        $this->assertSame(0.0, round($books['vat'], 3));
        $this->assertSame(0.0, round($books['ar'], 3));
    }

    /**
     * الطريقُ الصحيح لردّ الباقي: إشعارٌ بالباقي. وبعده تصفرُ الذمّةُ والضريبةُ
     * وصافي المبيعات — كلٌّ مرّةً واحدة، وبالبيسة، في حسابه لا في غيره.
     */
    public function test_crediting_the_rest_nets_every_account_to_zero_exactly_once(): void
    {
        $invoice = $this->invoice(); // ١٠٠ + ضريبة ٥ = ١٠٥

        foreach ([['credit-a', 21, 1], ['credit-b', 84, 4]] as [$token, $amount, $tax]) {
            $this->actingAs($this->owner)->post(route('admin.customerInvoices.creditNote', $invoice->id), [
                'basis' => 'return', 'token' => $token,
                'amount' => $amount, 'tax_amount' => $tax, 'reason' => 'ردّ',
            ])->assertSessionHasNoErrors();
        }

        $books = $this->books();
        $this->assertSame(0.0, round($books['ar'], 3), 'الذمّة');
        $this->assertSame(0.0, round($books['vat'], 3), 'الضريبة');
        $this->assertSame(100.0, round($books['sales'], 3), 'المبيعاتُ تبقى كما سُجّلت');
        $this->assertSame(100.0, round($books['returns'], 3), 'والمرتجعُ يقابلها — صافيها صفر');
        $this->assertSame(0.0, round($books['sales'] - $books['returns'], 3));
        $this->assertSame(105.0, round($invoice->fresh()->creditedTotal(), 3));
    }

    /**
     * فاتورةٌ 105 مقبوضٌ منها 80 (تبقّى 25 على العميل)، ثمّ يُردّ كلُّها بإشعارين مرقَّمين: الذمّةُ تصير −80 (للعميل
     * ما دفعه فوق ما يستحقّ)، لا +25 ولا صفرًا خاطئًا؛ والإلغاءُ بعد أوّل إشعارٍ مرفوضٌ ولا يغيّر الدفتر.
     */
    public function test_a_partly_paid_invoice_credited_in_full_leaves_the_customer_owed_what_he_paid(): void
    {
        $invoice = $this->invoice(); // ١٠٥
        \App\Support\CustomerPayments::record($this->shop->id, $this->customer, 80, ['method' => 'نقدي'], [$invoice->id => 80], $this->owner->id);
        $this->assertSame(25.0, round($this->books()['ar'], 3), 'الباقي على العميل قبل أيّ إشعار');

        $this->actingAs($this->owner)->post(route('admin.customerInvoices.creditNote', $invoice->id), [
            'basis' => 'return', 'token' => 'p-a', 'amount' => 21, 'tax_amount' => 1, 'reason' => 'ردّ',
        ])->assertSessionHasNoErrors();
        $before = $this->books();

        try {
            \App\Support\CustomerInvoices::cancel($invoice->fresh(), 'طلب العميل');
            $this->fail('أُلغيت فاتورةٌ عليها إشعارٌ دائن');
        } catch (\Throwable $e) {
            $this->assertStringContainsString('إشعار', $e->getMessage());
        }
        $this->assertSame($before, $this->books(), 'الرفضُ لا يكتب شيئًا في الدفتر');

        $this->actingAs($this->owner)->post(route('admin.customerInvoices.creditNote', $invoice->id), [
            'basis' => 'return', 'token' => 'p-b', 'amount' => 84, 'tax_amount' => 4, 'reason' => 'ردّ الباقي',
        ])->assertSessionHasNoErrors();

        $after = $this->books();
        $this->assertSame(-80.0, round($after['ar'], 3), 'للعميل ما دفعه، لا +25');
        $this->assertSame(0.0, round($after['vat'], 3));
        $this->assertSame(0.0, round($after['sales'] - $after['returns'], 3));
    }
}
