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
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * السياساتُ كلُّها مطفأة (لم يُشغَّل شيءٌ لأيّ متجر): لا رقمَ يتغيّر عمّا في main — بيعٌ فتصحيحٌ فاستبدالٌ فإلغاءٌ فورقةٌ فسداد.
 *
 * يُثبَت بأمرين: (١) لا وسمَ ولا قيدَ ولا ختمَ ولا حسابَ 4190/5110 على أيّ بندٍ ولا في أيّ قيد، والورقةُ تقيّد 5900 كاملًا؛
 * (٢) والمقارنةُ المباشرة: يكتب الاختبارُ نفسُه (وهو يجري على main وعلى الفرع) بصمةَ كلّ قيدٍ وسطرٍ وورقةٍ إلى الملفّ المسمّى
 * في LEDGER_DUMP، فيُقارَن الملفّان حرفًا بحرف (تشغيلٌ يدويّ للمراجعة، لا يُشترط في الاختبار العاديّ).
 */
class TheBoutiqueNumbersDoNotMoveWhileEveryPolicyIsOffTest extends TestCase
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
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'dup@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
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

    /** وحدتان من صنف العشرة نقدًا — حصّة وكيلٍ 16.000 */
    private function sell2(): Order
    {
        $p = $this->p['ten'];
        $this->withSession(['current_branch' => $this->main->id])->postJson('/pos/checkout', [
            'items' => [['id' => $p->id, 'name' => $p->name, 'qty' => 2, 'price' => 10.0]], 'payment_method' => 'نقدي',
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function sellN(int $qty, string $key = 'ten'): Order
    {
        $p = $this->p[$key];
        $this->withSession(['current_branch' => $this->main->id])->postJson('/pos/checkout', [
            'items' => [['id' => $p->id, 'name' => $p->name, 'qty' => $qty, 'price' => (float) $p->price]], 'payment_method' => 'نقدي',
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function dump(): array
    {
        $entries = DB::table('journal_entries')->where('business_id', $this->shop->id)->orderBy('id')->get()->map(function ($e) {
            $lines = DB::table('journal_lines')->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')->where('journal_entry_id', $e->id)->orderBy('journal_lines.id')
                ->get(['accounts.code', 'journal_lines.debit', 'journal_lines.credit'])->map(fn ($l) => [$l->code, round((float) $l->debit, 3), round((float) $l->credit, 3)])->all();

            return [$e->source, (string) $e->reverses_id !== '' ? 'rev' : '', $lines];
        })->all();
        $sheets = DB::table('boutique_settlements')->where('business_id', $this->shop->id)->orderBy('id')->get(['gross', 'commission', 'net', 'accrued_at_sale'])->map(fn ($s) => [(float) $s->gross, (float) $s->commission, (float) $s->net, (float) $s->accrued_at_sale])->all();
        $items = DB::table('order_items')->orderBy('id')->get(['name', 'quantity', 'total'])->map(fn ($i) => [$i->name, (float) $i->quantity, (float) $i->total])->all();

        return ['entries' => $entries, 'sheets' => $sheets, 'items' => $items, 'trial' => Ledger::trialBalance($this->shop->id)['accounts']];
    }

    public function test_the_whole_sale_life_with_every_policy_off_writes_what_main_writes(): void
    {
        $this->agent();
        $this->terms();
        $order = $this->sellN(2);
        OrderCorrection::setQuantity($order->fresh(), $this->item($order), 1, 'عاد واحد', 'refunded', 'نقدي');
        OrderCorrection::replaceLine($order->fresh(), $this->item($order), ['product_id' => $this->p['agent']->id, 'qty' => 1], 'غيّر رأيه', 'collected', 'نقدي');
        $cancelled = $this->sellN(1);
        OrderCorrection::cancel($cancelled->fresh(), 'ألغاها', null, null);
        $this->sellN(3);

        // لا شيءَ مما أضافه #369 يظهر
        $this->assertSame(0, OrderItem::whereNotNull('boutique_accrued')->orWhereNotNull('boutique_accrual_entry_id')->orWhereNotNull('boutique_accrual_class')->count());
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->where('source', BoutiqueSaleAccrual::SOURCE)->count());
        $this->assertSame([0.0, 0.0, 0.0], [$this->net('4190'), $this->net('5110'), $this->net('2160')]);

        $sheet = $this->settle('agent');
        // الورقةُ تقيّد حصّةَ ما بقي (استبدالٌ بـ50 + ثلاثةُ أصناف بـ10: 40.000 + 24.000) على 5900 كاملةً، ولا قيدَ 4190/5110
        $this->assertSame([64.0, 0.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale]);
        $this->assertSame([0.0, 0.0, 64.0, -64.0], [$this->net('4190'), $this->net('5110'), $this->net('5900'), $this->net('2160')]);
        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['payment_method' => 'نقدي'])->assertSessionHasNoErrors();
        $this->assertSame([0.0, 0.0, 64.0, 0.0], [$this->net('4190'), $this->net('5110'), $this->net('5900'), $this->net('2160')]);
        $this->allBalanced();

        if ($path = getenv('LEDGER_DUMP')) {
            file_put_contents($path, json_encode($this->dump(), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        }
    }
}
