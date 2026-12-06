<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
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
use App\Support\Boutiques;
use App\Support\BoutiqueSaleAccrual;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * قرارُ اللجنة: «مستحقّ فواتير العملاء» لا يُقيَّد أبدًا في 5900 — بل في حساب عرض البوتيك (4190 وكيلًا / 5110 أصيلًا)
 * أيًّا كان مفتاحُ «قيد حصة البوتيك يوم البيع»، والمفتاحان مستقلّان: أيٌّ منهما وحده، أو كلاهما، أو لا شيء.
 *
 * ═══ ما يُحرس (لكلّ تركيبةٍ من الأربع) ═══
 *
 *   - بيعٌ واحدٌ بطريقٍ واحد: بندُ طلبٍ لا يقيّده إلّا يومُ البيع (إن شُغّل) أو الورقة، وبندُ فاتورةٍ لا يقيّده إلّا الاعتراف مع الفاتورة (إن شُغّل) أو الورقة.
 *   - لا عدَّ مرّتين: 2160 بعد صدور الأوراق = مجموعُ صوافيها، ومجموعُ 4190 و5110 و5900 = المجموعُ نفسه.
 *   - الورقةُ تُسوّي ما قُيّد وحدَه، والباقي في 5900 (بنودُ الطلبات بلا مفتاحها، وما يبيعه البوتيكُ باسمه دائمًا).
 *   - 4100 و2300 لا يُمسّان، وميزانُ المراجعة متوازن.
 */
class ABoutiqueShareIsRecognisedOnOneAccountWhicheverPolicyIsOnTest extends TestCase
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

    private function turn(bool $dues, bool $accrual): void
    {
        $bid = (int) $this->shop->id;
        $this->policyOn($bid, BoutiqueSwitches::INVOICE_DUES, $dues, '2027-02-01');
        $this->policyOn($bid, BoutiqueSwitches::SALE_ACCRUAL, $accrual, '2027-02-01');
        // `policyOn` يعيد بناء السجلّ ويمسح صفَّ مفتاحه وحده: فنعيد كتابة الأوّل إن كان مشغّلًا
        if ($dues) {
            $this->policyOn($bid, BoutiqueSwitches::INVOICE_DUES, true, '2027-02-01');
        }
    }

    private function sell(): Order
    {
        $this->withSession(['current_branch' => $this->main->id])->postJson('/pos/checkout', [
            'items' => array_map(fn ($k) => ['id' => $this->p[$k]->id, 'name' => $this->p[$k]->name, 'qty' => 1, 'price' => (float) $this->p[$k]->price], ['agent', 'principal', 'own']),
            'payment_method' => 'نقدي',
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function invoice(): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->company, ['branch_id' => $this->main->id], array_map(
            fn ($k) => ['product_id' => $this->p[$k]->id, 'description' => $this->p[$k]->name, 'quantity' => 1, 'unit_price' => (float) $this->p[$k]->price],
            ['agent', 'principal', 'own'],
        ), $this->owner->id), $this->owner->id);
    }

    /** مجموعُ ما قُيّد مدينًا (أو دائنًا) في حسابٍ برمزه */
    private function side(string $key, string $side = 'debit'): float
    {
        $account = Account::where('business_id', $this->shop->id)->where('code', $key)->first();

        return $account ? round((float) JournalLine::where('account_id', $account->id)->sum($side), 3) : 0.0;
    }

    /** @return list<string> حسابُ مدين كلّ قيد اعتراف بالمصدر */
    private function debitCodes(string $source): array
    {
        return JournalEntry::where('business_id', $this->shop->id)->where('source', $source)->orderBy('id')->get()
            ->map(fn (JournalEntry $e) => (string) $e->lines()->where('debit', '>', 0)->with('account')->first()->account->code)->all();
    }

    /** @return array<string, array{0: bool, 1: bool}> */
    public static function combinations(): array
    {
        return [
            'neither' => [false, false],
            'dues only' => [true, false],
            'accrual only' => [false, true],
            'both' => [true, true],
        ];
    }

    #[DataProvider('combinations')]
    public function test_each_combination_recognises_a_sale_once_on_one_account_and_the_sheets_settle_only_what_was_accrued(bool $dues, bool $accrual): void
    {
        $this->turn($dues, $accrual);
        $this->sell();
        $invoice = $this->invoice();
        $accruedLines = BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->whereNotNull('accrued_on')->count();
        $accruedItems = OrderItem::whereNotNull('boutique_accrued')->count();

        // الاعتراف عند الإصدار والبيع: كلٌّ بمفتاحه وحدَه، وبحساب العرض لا 5900
        $this->assertSame($dues ? 2 : 0, $accruedLines, 'بنودُ الفاتورة المقيَّدة');
        $this->assertSame($accrual ? 2 : 0, $accruedItems, 'بنودُ الطلب المقيَّدة');
        $this->assertSame($dues ? ['4190', '5110'] : [], $this->debitCodes(BoutiqueInvoiceDues::ACCRUAL), 'حسابُ مستحقّ الفاتورة');
        $this->assertSame($accrual ? ['4190', '5110'] : [], $this->debitCodes(BoutiqueSaleAccrual::SOURCE), 'حسابُ مستحقّ الطلب');
        $this->assertSame(0.0, $this->side('5900'), 'لا شيءَ يُقيَّد في 5900 قبل الورقة');

        // وبيعٌ باسم البوتيك لا يُقيَّد في أيّ تركيبة
        $this->assertSame(0, BoutiqueInvoiceLine::where('boutique_id', $this->b['own']->id)->whereNotNull('accrued_on')->count());
        $this->assertSame(0, OrderItem::where('boutique_id', $this->b['own']->id)->whereNotNull('boutique_accrued')->count());

        CustomerPayments::record($this->shop->id, $this->company, 120.0, ['method' => 'نقدي'], [$invoice->id => 120.0], $this->owner->id);

        $nets = 0.0;
        foreach ($this->b as $boutique) {
            $nets += (float) Boutiques::settle($this->shop->fresh(), $boutique, '2027-02')->net;
        }

        // لكلٍّ من الورقات: الطلبُ 40 و45 و17، والفاتورةُ مثلُها إن شُغّل المستحقّ (وإلّا لا تُستحقّ لأحد: كما في main)
        $total = $dues ? 204.0 : 102.0;
        $this->assertSame($total, round($nets, 3));
        $this->assertSame($total, $this->side('2160', 'credit') - $this->side('2160', 'debit'), '2160 = مجموعُ صوافي الأوراق: لا عدَّ مرّتين');

        $presentation = $this->side('4190') + $this->side('5110');
        $this->assertSame($total, round($presentation + $this->side('5900'), 3), 'مجموعُ حسابات العرض و5900 = مجموعُ الأوراق');
        $both = ($dues ? 85.0 : 0.0) + ($accrual ? 85.0 : 0.0);
        $this->assertSame($both, round($presentation, 3), 'ما قُيّد في حساب العرض: ما اعتُرف به وحدَه');
        $this->assertSame(round($total - $both, 3), $this->side('5900'), '5900: ما لم يُعترف به + ما يبيعه البوتيكُ باسمه');

        // و4100 و2300 لا يُمسّان
        $this->assertSame(0.0, $this->side('5900', 'credit'));
        $this->assertSame(0.0, $this->side('2300', 'debit'));
        $this->assertTrue(Ledger::trialBalance((int) $this->shop->id)['balanced'], 'ميزانُ المراجعة مختلّ');
    }

    /** وعرضُ الوكيل/الأصيل يُسأل ويُحفظ بمستحقّ الفواتير وحدَه — وإلّا بقي كلُّ بوتيكٍ وكيلًا ولم يُختر 5110 قطّ */
    public function test_the_presentation_is_asked_and_kept_with_either_door_open_and_hidden_with_neither(): void
    {
        $props = fn () => $this->get(route('admin.boutiques.index'))->assertOk()->viewData('page')['props']['boutiques'];
        $update = fn (Boutique $b) => $this->put(route('admin.boutiques.update', $b->id), ['name' => $b->name, 'commission_rate' => (int) $b->commission_rate, 'active' => 1, 'presentation' => 'principal'])->assertSessionHasNoErrors();

        $this->turn(false, false);
        $this->assertArrayNotHasKey('presentation', $props()[0]);
        $update($this->b['agent']);
        $this->assertNull($this->b['agent']->fresh()->presentation);

        foreach ([[true, false], [false, true]] as [$dues, $accrual]) {
            Boutique::whereKey($this->b['agent']->id)->update(['presentation' => null]);
            $this->turn($dues, $accrual);
            $this->assertSame('agent', collect($props())->firstWhere('id', $this->b['agent']->id)['presentation']);
            $update($this->b['agent']);
            $this->assertSame('principal', $this->b['agent']->fresh()->presentation);
        }

        // ومع مستحقّ الفواتير وحدَه تُقيَّد حصّةُ الأصيل في 5110 يومَ الإصدار
        Boutique::whereKey($this->b['agent']->id)->update(['presentation' => 'principal']);
        $this->turn(true, false);
        $this->invoice();
        $this->assertSame(['5110', '5110'], array_slice($this->debitCodes(BoutiqueInvoiceDues::ACCRUAL), 0, 2));
    }
}
