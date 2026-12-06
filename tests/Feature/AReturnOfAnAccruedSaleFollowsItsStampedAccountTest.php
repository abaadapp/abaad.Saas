<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Boutique;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueInvoiceDues;
use App\Support\BoutiqueReturns;
use App\Support\Boutiques;
use App\Support\BoutiqueSaleAccrual;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * G6 (لجنة المحاسبة): مرتجعُ بيعٍ مقيَّدٍ يومَ بيعه لبوتيكٍ **مصنَّف** — يتبع حسابَ الختم لا حسابَ اليوم، ولا يمسّ 5900.
 *
 *   - قبل الورقة: يُعكس قيدُ البند مرّةً واحدة على حسابه (4190 وكيلًا، 5110 أصيلًا) ويُرفع ختمُه.
 *   - بعد ورقةٍ صادرة (والبوتيكُ يتحمّل المرتجع): يُنقص دَينُ 2160 ويُقيَّد في حساب الختم نفسه — ولو غُيّر التصنيفُ بعد البيع.
 *   - بوتيكٌ غيرُ مصنَّف: لا قيدَ يومَ البيع، والمرتجعُ بعد ورقته كما كان (5900) بلا 4190 ولا 5110.
 *   - إنقاصٌ جزئيّ بتقريب البند وبدونه: مجموعُ المرتجعات = حصّةُ الورقة بالبيسة و2160 ينتهي صفرًا.
 */
class AReturnOfAnAccruedSaleFollowsItsStampedAccountTest extends TestCase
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
        foreach (['agent' => 50, 'principal' => 50, 'own' => 20] as $k => $price) {
            $this->p[$k] = $this->product('صنف '.$k, $price, $this->b[$k]->id);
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

    #[DataProvider('classes')]
    public function test_a_return_before_the_sheet_reverses_the_entry_once_on_the_stamped_account(string $key, string $code, float $share): void
    {
        $key === 'agent' ? $this->agent() : $this->principal();
        $this->terms();
        $this->turn(false, true);
        $order = $this->sell($key);
        $this->assertSame($key, $this->item($order)->boutique_accrual_class);
        $this->assertSame($share, $this->net($code));

        Carbon::setTestNow('2027-02-10 19:00:00');
        OrderCorrection::cancel($order->fresh(), 'أعاد الزبون', null, [$this->item($order)->id => ['sellable' => 1]]);

        $this->assertSame([0.0, 0.0, 0.0], [$this->net($code), $this->net('2160'), $this->net('5900')], 'عُكس مرّةً على حسابه');
        $this->assertNull($this->item($order)->boutique_accrual_class, 'رُفع الختمُ مع القيد');
        $this->assertSame(1, JournalEntry::where('source', 'like', 'عكس حصة%')->count(), 'عُكس أكثرَ من مرّة');
        $this->balancedBooks();
    }

    #[DataProvider('classes')]
    public function test_a_return_after_an_issued_sheet_credits_the_stamped_account_even_if_the_class_changes_later(string $key, string $code, float $share): void
    {
        $key === 'agent' ? $this->agent() : $this->principal();
        $this->terms();
        $this->turn(false, true);
        $order = $this->sell($key);
        $sheet = $this->settle($key);
        $this->assertSame($share, (float) $sheet->net);
        $this->assertSame(-$share, $this->net('2160'));

        // يتغيّر التصنيفُ بعد البيع والورقة: لا يغيّر حسابَ ما قُيّد
        Boutique::whereKey($this->b[$key]->id)->first()->update(['accrual_q1' => null]);
        $this->assertSame('unclassified', $this->b[$key]->fresh()->accrual_class);

        Carbon::setTestNow('2027-03-10 12:00:00');
        OrderCorrection::cancel($order->fresh(), 'أعاد الزبون', null, [$this->item($order)->id => ['sellable' => 1]]);

        $this->assertSame(BoutiqueReturn::REDUCED, BoutiqueReturn::where('business_id', $this->shop->id)->sole()->status);
        $this->assertSame([0.0, 0.0, 0.0], [$this->net('2160'), $this->net($code), $this->net('5900')], 'نقص الدَّين وعاد حسابُ الختم لا 5900');
        $this->assertNull(JournalEntry::find($this->item($order)->boutique_accrual_entry_id)?->reversed_at, 'قيدُ البيع لا يُعكس بعد الورقة');
        $this->balancedBooks();
    }

    public function test_a_return_for_an_unclassified_boutique_is_unchanged_no_4190_5110_and_5900_on_the_sheet_path(): void
    {
        $this->terms();
        $this->turn();
        $order = $this->sell('agent');
        $this->assertNull($this->item($order)->boutique_accrued);
        $sheet = $this->settle('agent');
        $this->assertSame([40.0, 0.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale]);
        $this->assertSame([40.0, -40.0], [$this->net('5900'), $this->net('2160')]);

        Carbon::setTestNow('2027-03-10 12:00:00');
        OrderCorrection::cancel($order->fresh(), 'أعاد الزبون', null, [$this->item($order)->id => ['sellable' => 1]]);

        $this->assertSame(BoutiqueReturn::REDUCED, BoutiqueReturn::where('business_id', $this->shop->id)->sole()->status);
        $this->assertSame([0.0, 0.0, 0.0, 0.0], [$this->net('2160'), $this->net('4190'), $this->net('5110'), $this->net('5900')]);
        $this->balancedBooks();
    }

    public static function roundingModes(): array
    {
        return ['تقريب الصنف' => [false], 'تقريب البند' => [true]];
    }

    #[DataProvider('roundingModes')]
    public function test_partial_returns_after_the_sheet_sum_to_the_accrued_share_with_line_rounding_on_and_off(bool $byLine): void
    {
        $this->agent();
        $this->terms();
        $this->b['agent']->update(['commission_rate' => 10]);
        $this->turn(false, true);
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::LINE_ROUNDING, $byLine, '2027-02-01');
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::SALE_ACCRUAL, true, '2027-02-01');
        $odd = Product::create(['business_id' => $this->shop->id, 'name' => 'قطعة', 'price' => 1.005, 'cost' => 0, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->b['agent']->id]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->main->id, 'product_id' => $odd->id, 'quantity' => 100]);
        $this->withSession(['current_branch' => $this->main->id])->postJson('/pos/checkout', [
            'items' => [['id' => $odd->id, 'name' => $odd->name, 'qty' => 3, 'price' => 1.005]], 'payment_method' => 'نقدي',
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        $accrued = (float) $this->item($order)->boutique_accrued;
        $sheet = $this->settle('agent');
        $this->assertSame($this->net('4190'), $accrued);
        $this->assertSame(-$accrued, $this->net('2160') - ((float) $sheet->net - $accrued));

        Carbon::setTestNow('2027-02-10 19:00:00');
        $item = $this->item($order);
        OrderCorrection::setQuantity($order->fresh(), $item, 2, 'قطعة ١', 'refunded', 'نقدي');
        OrderCorrection::setQuantity($order->fresh(), $item->fresh(), 1, 'قطعة ٢', 'refunded', 'نقدي');
        BoutiqueReturn::where('business_id', $this->shop->id)->where('condition', BoutiqueReturn::PENDING)->orderBy('id')->get()
            ->each(fn (BoutiqueReturn $n) => BoutiqueReturns::receive($n, (int) $n->quantity, 0, 'استُلمت'));
        OrderCorrection::cancel($order->fresh(), 'ما بقي', null, [$item->id => ['sellable' => 1]]);

        $this->assertSame(round($accrued, 3), round((float) BoutiqueReturn::where('business_id', $this->shop->id)->sum('amount'), 3), 'مجموعُ المرتجعات = حصّةُ الورقة بالبيسة');
        $this->assertSame([0.0, 0.0], [$this->net('2160'), $this->net('5900')]);
        $this->balancedBooks();
    }
}
