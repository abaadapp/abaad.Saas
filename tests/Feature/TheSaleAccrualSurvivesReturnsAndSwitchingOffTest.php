<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Boutique;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueInvoiceDues;
use App\Support\BoutiquePartialReturns;
use App\Support\BoutiqueReturns;
use App\Support\Boutiques;
use App\Support\BoutiqueSaleAccrual;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * مراجعة محاسبيّة 2026-12-09 (ع-1 وع-2) بأرقام فعليّة: بيعٌ 10.000 بحصّة وكيل 8.000 (عمولة 20٪).
 */
class TheSaleAccrualSurvivesReturnsAndSwitchingOffTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Branch $main;

    /** @var array<string, Boutique> */
    private array $b = [];

    /** @var array<string, Product> */
    private array $p = [];

    private Customer $company;

    protected function boutiquesStartUnclassified(): bool
    {
        return true;
    }

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'storefront.ribbon_english_checkout_businesses' => [],
            'storefront.ribbon_gift_card_product_businesses' => [],
            'storefront.ribbon_free_gift_card_message_businesses' => [],
        ]);
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create(['name' => 'متجر الحساب الواحد', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true, 'order_notes_and_edits_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->main = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'one@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($this->owner);

        // وكيلٌ 20٪، وأصيلٌ 10٪، وبوتيكٌ يبيع باسمه 15٪
        $this->b['agent'] = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $this->b['principal'] = Boutique::create(['business_id' => $this->shop->id, 'name' => 'ريم', 'commission_rate' => 10, 'active' => true, 'presentation' => 'principal']);
        $this->b['own'] = Boutique::create(['business_id' => $this->shop->id, 'name' => 'نور', 'commission_rate' => 15, 'active' => true, 'sold_in_name' => 'boutique']);
        foreach (['agent' => 50, 'principal' => 50, 'own' => 20, 'ten' => 10] as $k => $price) {
            $this->p[$k] = $this->product('صنف '.$k, $price, $this->b[$k === 'ten' ? 'agent' : $k]->id);
        }
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, int $boutique): Product
    {
        $product = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 0,
            'quantity' => 100, 'alert_qty' => 1, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->main->id, 'product_id' => $product->id, 'quantity' => 50]);

        return $product;
    }

    private function turn(bool $dues = true, bool $accrual = true): void
    {
        $bid = (int) $this->shop->id;
        $this->policyOn($bid, BoutiqueSwitches::INVOICE_DUES, $dues, '2027-02-01');
        $this->policyOn($bid, BoutiqueSwitches::SALE_ACCRUAL, $accrual, '2027-02-01');
        if ($dues) {
            $this->policyOn($bid, BoutiqueSwitches::INVOICE_DUES, true, '2027-02-01');
        }
    }

    /** إجاباتُ وكيلٍ: أمانةٌ يبيعها المتجرُ باسمه ويقبض، والسعرُ والكسادُ على البوتيك، والخصمُ على المتجر */
    private function agentAnswers(): array
    {
        return ['contract_ref' => 'ع 7', 'accrual_q1' => 'yes', 'accrual_q2' => 'yes', 'accrual_q3' => 'yes', 'accrual_q4' => 'yes', 'accrual_q5' => 'yes', 'accrual_q6' => 'yes'];
    }

    private function sell(string $key = 'agent'): Order
    {
        $p = $this->p[$key];
        $this->withSession(['current_branch' => $this->main->id])->postJson('/pos/checkout', [
            'items' => [['id' => $p->id, 'name' => $p->name, 'qty' => 1, 'price' => (float) $p->price]], 'payment_method' => 'نقدي',
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function invoice(string $key = 'agent'): CustomerInvoice
    {
        $p = $this->p[$key];

        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->company, ['branch_id' => $this->main->id], [
            ['product_id' => $p->id, 'description' => $p->name, 'quantity' => 1, 'unit_price' => (float) $p->price],
        ], $this->owner->id), $this->owner->id);
    }

    private function side(string $code, string $side = 'debit'): float
    {
        $account = Account::where('business_id', $this->shop->id)->where('code', $code)->first();

        return $account ? round((float) JournalLine::where('account_id', $account->id)->sum($side), 3) : 0.0;
    }

    private function net(string $code): float
    {
        return round($this->side($code) - $this->side($code, 'credit'), 3) + 0.0;
    }

    private function entries(): int
    {
        return JournalEntry::where('business_id', $this->shop->id)->whereIn('source', [BoutiqueInvoiceDues::ACCRUAL, BoutiqueSaleAccrual::SOURCE])->count();
    }

    private function terms(): void
    {
        foreach ($this->b as $boutique) {
            $boutique->update(['returns_terms' => BoutiqueReturns::TERMS_ALL, 'returns_terms_ref' => 'ع 1']);
        }
    }

    private function agent(): void
    {
        $this->b['agent']->update($this->agentAnswers());
    }

    private function principal(): void
    {
        $this->b['principal']->update(['contract_ref' => 'ع 8', 'accrual_q1' => 'yes', 'accrual_q2' => 'yes', 'accrual_q3' => 'yes', 'accrual_q4' => 'no', 'accrual_q5' => 'no', 'accrual_q6' => 'yes', 'accrual_signoff_ref' => 'اعتماد 3']);
    }

    private function item(Order $order): OrderItem
    {
        return OrderItem::where('order_id', $order->id)->sole();
    }

    private function settle(string $key): BoutiqueSettlement
    {
        return Boutiques::settle($this->shop->fresh(), $this->b[$key]->fresh(), '2027-02');
    }

    private function balancedBooks(): void
    {
        $this->assertTrue(Ledger::trialBalance((int) $this->shop->id)['balanced'], 'ميزانُ المراجعة مختلّ');
    }

    /** @return array<string, array{0: string, 1: string, 2: string}> */
    public static function classes(): array
    {
        return ['وكيل' => ['agent', '4190', 40.0], 'أصيل' => ['principal', '5110', 45.0]];
    }

    private function pos10(int $qty = 1): Order
    {
        $p = $this->p['ten'];
        $this->withSession(['current_branch' => $this->main->id])->postJson('/pos/checkout', [
            'items' => [['id' => $p->id, 'name' => $p->name, 'qty' => $qty, 'price' => 10.0]],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->company->id, 'client_uuid' => uniqid('s', true),
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function live(): int
    {
        return JournalEntry::where('business_id', $this->shop->id)->where('source', BoutiqueSaleAccrual::SOURCE)->whereNull('reverses_id')->whereNull('reversed_at')->count();
    }

    private function allBalanced(): void
    {
        $bad = JournalEntry::where('business_id', $this->shop->id)->get()->filter(fn (JournalEntry $e) => round((float) $e->lines()->sum('debit'), 3) !== round((float) $e->lines()->sum('credit'), 3));
        $this->assertCount(0, $bad, 'قيدٌ غيرُ متوازن');
        $this->balancedBooks();
    }

    private function returnByLines(CustomerInvoice $invoice, int $qty, string $token): void
    {
        $key = (string) collect(CustomerInvoiceEdits::state($invoice)['lines'])->first()['key'];
        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['basis' => CustomerCreditNote::RETURN, 'reason' => 'عادت', 'token' => $token,
            'lines' => [['key' => $key, 'quantity' => $qty, 'pieces' => [['due' => null, 'back' => $qty]]]]])->assertSessionHasNoErrors();
    }

    private function returnKeys(): void
    {
        $bid = (int) $this->shop->id;
        $this->policyOn($bid, BoutiqueSwitches::SALE_ACCRUAL, true, '2027-02-01');
        $this->policyOn($bid, InvoiceLoyalty::RETURN_RULES, true, '2027-02-01');
        $this->policyOn($bid, BoutiquePartialReturns::POLICY, true, '2027-02-01');
        $this->policyOn($bid, BoutiquePartialReturns::NETTING, true, '2027-02-01');
    }

    /** ع-1: بيع 10.000 بحصّة 8.000 ثمّ إرجاعه كلَّه بالبنود قبل الورقة — الورقة (صافيها صفر) تعكس القيد فلا يبقى 2160 ولا 4190 */
    public function test_a_zero_net_sheet_after_a_full_return_by_lines_settles_the_sale_day_entry(): void
    {
        $other = Business::create(['name' => 'متجر آخر', 'type' => 'محل ورد', 'status' => 'نشط']);
        Ledger::seedChart($other->id);
        $this->agent();
        $this->terms();
        $this->returnKeys();
        $order = $this->pos10();
        $invoice = CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
        $this->assertSame([8.0, -8.0, -10.0], [$this->net('4190'), $this->net('2160'), $this->net('4100')]);
        $this->assertSame(1, $this->live());

        $this->returnByLines($invoice, 1, 'once');
        $this->returnByLines($invoice, 1, 'once');   // الطلب نفسه ثانيةً: إشعارٌ واحد
        $this->assertSame(1, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count());

        // قبل الورقة: قيدُ يوم البيع كما كان (السلوك المعتمد: الخصمُ يُسوّى حين تصدر الورقة)، والمرتجع 4900 مدين 10.000
        $this->assertSame([8.0, -8.0, 10.0, 0.0], [$this->net('4190'), $this->net('2160'), $this->net('4900'), $this->net('5900')]);
        $this->assertSame(1, $this->live());

        // والورقة صافيها صفر: تعكس قيد يوم البيع فلا يبقى 2160 دائنًا 8.000 ولا 4190 مدينًا 8.000، وصافي الإيراد صفر لا -8.000
        $sheet = $this->settle('agent');
        $this->assertSame([0.0, 8.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale]);
        $this->assertSame([0.0, 0.0, 0.0], [$this->net('4190'), $this->net('2160'), $this->net('5900')]);
        $this->assertSame(0.0, round($this->net('4100') + $this->net('4900') + $this->net('4190'), 3));
        $this->assertSame(0, JournalEntry::where('business_id', $other->id)->count(), 'المتجر الآخر لا يُمسّ');
        $this->allBalanced();
    }

    /** ع-1 جزئيًّا: وحدتان (حصّة 16.000)، تعود واحدة قبل الورقة — تُسوّى عند الورقة إلى 8.000 وتُسدَّد (السلوك المعتمد) */
    public function test_a_partial_return_by_lines_keeps_the_remaining_share_through_the_sheet_and_payment(): void
    {
        $this->agent();
        $this->terms();
        $this->returnKeys();
        $order = $this->pos10(2);
        $invoice = CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
        $this->assertSame([16.0, -16.0], [$this->net('4190'), $this->net('2160')]);

        $this->returnByLines($invoice, 1, 'part');
        $this->assertSame([16.0, -16.0], [$this->net('4190'), $this->net('2160')], 'قبل الورقة: قيد يوم البيع كما كان');
        $this->assertSame(1, $this->live());

        $sheet = $this->settle('agent');
        $this->assertSame([8.0, 16.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale], 'الورقة تحمل ما قُيّد وتُسوّي الخصم');
        $this->assertSame([8.0, -8.0, 0.0], [$this->net('4190'), $this->net('2160'), $this->net('5900')]);

        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['payment_method' => 'نقدي'])->assertSessionHasNoErrors();
        $this->assertSame(0.0, $this->net('2160'), 'السداد يُطفئ 2160');
        $this->assertSame(8.0, $this->net('4190'));
        $this->allBalanced();
    }

    /** ع-2: بيع وحدتين (16.000) ثمّ إطفاء المفتاح ثمّ تصحيح الكمّيّة إلى 1 — يبقى مقيَّدًا 8.000 في 4190 لا 5900 */
    public function test_correcting_a_line_after_the_switch_is_turned_off_keeps_the_share_accrued(): void
    {
        $this->agent();
        $this->terms();
        $this->turn(false, true);
        $order = $this->sell2();
        $this->assertSame([16.0, -16.0], [$this->net('4190'), $this->net('2160')]);

        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::SALE_ACCRUAL, false);
        Carbon::setTestNow('2027-02-10 19:00:00');
        OrderCorrection::setQuantity($order->fresh(), $this->item($order), 1, 'عاد واحد', 'refunded', 'نقدي');

        $this->assertSame([8.0, -8.0], [$this->net('4190'), $this->net('2160')], 'عُكس 16.000 ولم يُعد 8.000');
        $this->assertSame(1, $this->live());
        $sheet = $this->settle('agent');
        $this->assertSame([8.0, 8.0, 0.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale, $this->net('5900')]);
        $this->allBalanced();
    }

    /** ع-2: أُطفئ ثمّ أُعيد تشغيله بتاريخٍ لاحق — البندُ المقيَّد قبلُ لا يُتخطّى بشرط created_at < since */
    public function test_a_line_accrued_before_a_switch_off_and_on_is_not_skipped_when_corrected(): void
    {
        $this->agent();
        $this->terms();
        $this->turn(false, true);
        $order = $this->sell2();
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::SALE_ACCRUAL, false);
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::SALE_ACCRUAL, true, '2027-02-11');

        Carbon::setTestNow('2027-02-10 19:00:00');
        OrderCorrection::setQuantity($order->fresh(), $this->item($order), 1, 'عاد واحد', 'refunded', 'نقدي');

        $this->assertSame([8.0, -8.0], [$this->net('4190'), $this->net('2160')]);
        $this->allBalanced();
    }

    private function sell2(): Order
    {
        $p = $this->p['ten'];
        $this->withSession(['current_branch' => $this->main->id])->postJson('/pos/checkout', [
            'items' => [['id' => $p->id, 'name' => $p->name, 'qty' => 2, 'price' => 10.0]], 'payment_method' => 'نقدي',
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }
}
