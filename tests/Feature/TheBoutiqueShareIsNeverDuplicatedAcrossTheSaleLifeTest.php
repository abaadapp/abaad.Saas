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
use ReflectionClass;
use RuntimeException;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * ملاحظاتُ المراجعة التقنيّة والمحاسبيّة 2026-12-09 على #369: m1 (نطاقُ المتجر) وm2 (لا حالةَ ساكنة) وm3 (الاستبدال يرث الختم) وF2 (لا افتراضَ لـ4190)،
 * وألّا تتكرّر حصّةٌ عبر حياة البيع كلّها: بيعٌ فتصحيحٌ فإرجاعٌ فاستبدالٌ فإلغاءٌ فورقةٌ فسداد. حصّة وكيلٍ 20٪.
 */
class TheBoutiqueShareIsNeverDuplicatedAcrossTheSaleLifeTest extends TestCase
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

    private function strayStamps(): int
    {
        return OrderItem::whereNotNull('boutique_accrual_class')->whereNull('boutique_accrued')->count();
    }

    /** ما قُيّد لبنودٍ لم تحملها ورقةٌ بعد يساوي ما في 2160 دائنًا، ويقابله 4190 (قبل أيّ ورقة) */
    private function assertPayableEqualsTheItems(string $why): void
    {
        $held = round((float) OrderItem::whereNotNull('boutique_accrued')->whereNull('boutique_settlement_id')->sum('boutique_accrued'), 3);
        $this->assertSame($held, round(-$this->net('2160'), 3), '2160 ≠ ما حملته البنود — '.$why);
        $this->assertSame($held, $this->net('4190'), '4190 ≠ ما حملته البنود — '.$why);
        $this->assertSame(OrderItem::whereNotNull('boutique_accrual_entry_id')->whereNull('boutique_settlement_id')->count(), $this->live(), 'قيدٌ حيٌّ لكلّ بندٍ مقيَّد مرّةً — '.$why);
        $this->assertSame(0, $this->strayStamps(), 'ختمٌ بلا قيد — '.$why);
    }

    /** m2: لا حالةَ ساكنةَ في الصنف — ما كان `$released` لا يبقى عبر rollback في عاملِ طابورٍ طويل العمر */
    public function test_the_accrual_class_holds_no_static_state(): void
    {
        $this->assertSame([], (new ReflectionClass(BoutiqueSaleAccrual::class))->getStaticProperties());
    }

    /** m2: تصحيحٌ يتراجع (استثناءٌ بعد العكس) يُرجع البندَ كما كان، ولا يُقيِّد تصحيحٌ حقيقيٌّ تالٍ إلّا مرّةً */
    public function test_a_correction_that_rolls_back_leaves_no_trace_and_the_next_one_accrues_once(): void
    {
        $this->agent();
        $this->terms();
        $this->turn(false, true);
        $order = $this->sell2();
        $item = $this->item($order);
        $before = $item->fresh()->only(['boutique_accrued', 'boutique_accrual_entry_id', 'boutique_accrual_class']);
        $this->assertSame([16.0, -16.0], [$this->net('4190'), $this->net('2160')]);

        try {
            DB::transaction(function () use ($order, $item) {
                OrderCorrection::setQuantity($order->fresh(), $item->fresh(), 1, 'عاد واحد', 'refunded', 'نقدي');
                throw new RuntimeException('سقطت المعاملة بعد التصحيح');
            });
            $this->fail('المعاملة لم تسقط');
        } catch (RuntimeException $e) {
            $this->assertSame('سقطت المعاملة بعد التصحيح', $e->getMessage());
        }

        $this->assertEquals($before, $item->fresh()->only(['boutique_accrued', 'boutique_accrual_entry_id', 'boutique_accrual_class']), 'البندُ كما كان');
        $this->assertSame(1, $this->live());
        $this->assertSame([16.0, -16.0], [$this->net('4190'), $this->net('2160')]);

        // ثمّ تصحيحٌ حقيقيّ بعد إطفاء المفتاح: يُقيَّد 8.000 مرّةً واحدة — لا بقيّةَ من التصحيح الساقط
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::SALE_ACCRUAL, false);
        Carbon::setTestNow('2027-02-10 19:00:00');
        OrderCorrection::setQuantity($order->fresh(), $item->fresh(), 1, 'عاد واحد', 'refunded', 'نقدي');
        $this->assertPayableEqualsTheItems('بعد التصحيح الحقيقيّ');
        $this->assertSame([8.0, -8.0], [$this->net('4190'), $this->net('2160')]);
        $this->allBalanced();

        // وطلبٌ آخر في العمليّة نفسِها لا يرث شيئًا: بيعٌ جديدٌ والمفتاحُ مطفأ لا يُقيَّد
        $second = $this->sell2();
        $this->assertNull($this->item($second)->boutique_accrued);
        $this->assertSame([8.0, -8.0], [$this->net('4190'), $this->net('2160')]);
    }

    /** m3: بديلٌ من البوتيك نفسِه يرث ختمَ أصله — فيُقيَّد ولو أُطفئ المفتاحُ بعد البيع */
    public function test_a_replacement_line_of_the_same_boutique_inherits_the_stamp_after_the_switch_is_off(): void
    {
        $this->agent();
        $this->terms();
        $this->turn(false, true);
        $order = $this->sell2();
        $this->assertSame([16.0, -16.0], [$this->net('4190'), $this->net('2160')]);

        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::SALE_ACCRUAL, false);
        Carbon::setTestNow('2027-02-10 19:00:00');
        OrderCorrection::replaceLine($order->fresh(), $this->item($order), ['product_id' => $this->p['agent']->id, 'qty' => 1], 'غيّر رأيه', 'collected', 'نقدي');

        $new = $this->item($order);
        $this->assertSame(40.0, (float) $new->boutique_accrued, 'حصّة 20٪ من 50');
        $this->assertSame('agent', $new->boutique_accrual_class);
        $this->assertNotNull($new->boutique_accrual_entry_id);
        $this->assertSame([40.0, -40.0], [$this->net('4190'), $this->net('2160')]);
        $this->assertPayableEqualsTheItems('بعد الاستبدال');

        $sheet = $this->settle('agent');
        $this->assertSame([40.0, 40.0, 0.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale, $this->net('5900')]);
        $this->allBalanced();
    }

    /** m3: بديلٌ من بوتيكٍ آخر لا يرث تصنيفَ غيره — يعود لطريق الورقة بعد إطفاء المفتاح، وقيدُ الأصل مُحيَ مرّةً */
    public function test_a_replacement_from_another_boutique_does_not_inherit_the_stamp(): void
    {
        $this->agent();
        $this->terms();
        $this->turn(false, true);
        $order = $this->sell2();

        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::SALE_ACCRUAL, false);
        Carbon::setTestNow('2027-02-10 19:00:00');
        OrderCorrection::replaceLine($order->fresh(), $this->item($order), ['product_id' => $this->p['own']->id, 'qty' => 1], 'غيّر رأيه', 'refunded', 'نقدي');

        $new = $this->item($order);
        $this->assertNull($new->boutique_accrued);
        $this->assertNull($new->boutique_accrual_class);
        $this->assertSame([0.0, 0.0], [$this->net('4190'), $this->net('2160')], 'عُكس قيدُ الأصل ولا قيدَ للبديل');
        $this->assertSame(0, $this->live());
        $this->assertSame(0, $this->strayStamps());
        $this->allBalanced();
    }

    /** m3: ما لم يكن للأصل ختم (بيع قبل التشغيل) لا يُقيَّد بديلُه بعد التشغيل بأثرٍ رجعيّ */
    public function test_a_replacement_of_a_line_sold_before_the_switch_is_not_accrued(): void
    {
        $this->agent();
        $this->terms();
        $order = $this->sell2();   // المفتاحُ لم يُشغَّل بعدُ
        $this->assertSame(0, $this->live());
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::SALE_ACCRUAL, true, '2027-02-11');   // يسري من الغد
        Carbon::setTestNow('2027-02-10 19:00:00');
        OrderCorrection::replaceLine($order->fresh(), $this->item($order), ['product_id' => $this->p['agent']->id, 'qty' => 1], 'غيّر رأيه', 'collected', 'نقدي');

        $this->assertNull($this->item($order)->boutique_accrual_class);
        $this->assertSame(0, $this->strayStamps());
        $this->allBalanced();
    }

    /** m1: قيدٌ يعود لمتجرٍ آخر لا يُعكس ولا يُقرأ حسابُه ولو أشار إليه بندٌ بمعرّفه */
    public function test_a_foreign_shops_entry_is_neither_reversed_nor_read_through_an_items_pointer(): void
    {
        $this->agent();
        $this->terms();
        $this->turn(false, true);
        $order = $this->sell2();
        $item = $this->item($order);

        $other = Business::create(['name' => 'متجر آخر', 'type' => 'محل ورد', 'status' => 'نشط']);
        Ledger::seedChart($other->id);
        $foreign = Ledger::post($other->id, 'قيدٌ لمتجرٍ آخر', [
            ['account' => 'consigned_cogs', 'debit' => 5],
            ['account' => 'boutique_payable', 'credit' => 5],
        ], now(), 'حصة بوتيك يوم البيع');
        $otherBoutique = Boutique::create(['business_id' => $other->id, 'name' => 'غريب', 'commission_rate' => 20, 'active' => true]);

        // البندُ يعمل على قيده هو: لا يُقرأ من متجرٍ ثانٍ
        $this->assertSame('boutique_shares', BoutiqueSaleAccrual::accountFor((int) $this->shop->id, (int) $this->b['agent']->id, [$item->id]));
        $this->assertNull(BoutiqueSaleAccrual::accountFor((int) $other->id, (int) $otherBoutique->id, [$item->id]), 'متجرٌ آخر لا يقرأ حسابَ بندٍ ليس من طلباته');

        // وبندٌ مؤشِّره قيدُ متجرٍ آخر: لا يُعكس ذاك القيد ولا يُقرأ حسابُه
        $own = $item->boutique_accrual_entry_id;
        DB::table('order_items')->where('id', $item->id)->update(['boutique_accrual_entry_id' => $foreign->id]);
        $this->assertNull(BoutiqueSaleAccrual::accountFor((int) $this->shop->id, (int) $this->b['own']->id, [$item->id]), 'قيدُ متجرٍ آخر لا يُقرأ حسابُه');
        BoutiqueSaleAccrual::release($item->fresh(), $this->owner->id, 'اختبار');
        $this->assertNull($foreign->fresh()->reversed_at, 'قيدُ المتجر الآخر لم يُعكس');
        $this->assertSame(0, JournalEntry::where('reverses_id', $foreign->id)->count());

        // ومعرّفُ بندٍ من طلبٍ آخر لا يُعكس عبر طلبٍ ليس له
        DB::table('order_items')->where('id', $item->id)->update(['boutique_accrual_entry_id' => $own, 'boutique_accrued' => 16, 'boutique_accrual_class' => 'agent']);
        $stranger = $this->sell2();
        $strangerItem = $this->item($stranger);
        $impostor = $item->fresh()->replicate()->forceFill(['id' => $item->id, 'order_id' => $stranger->id]);
        $this->assertSame(0, JournalEntry::where('reverses_id', $own)->count());
        BoutiqueSaleAccrual::release($impostor, $this->owner->id, 'اختبار');
        $this->assertSame(0, JournalEntry::where('reverses_id', $own)->count(), 'لا يُعكس قيدُ بندٍ بمعرّفه عبر طلبٍ غير طلبه');
        $this->assertNotNull($strangerItem->fresh()->boutique_accrual_entry_id);
    }

    /** F2: بوتيكٌ غيرُ مصنَّف لا افتراضَ له — لا قيدَ يومَ البيع، والورقةُ تقيّد 5900 كلَّه، ولا حسابَ مُخمَّنًا لفرق التقريب */
    public function test_an_unclassified_boutique_is_never_accrued_nor_defaulted_to_the_agent_account(): void
    {
        $this->terms();
        $this->turn(false, true);   // والبوتيكُ لم يُجب أسئلةَ تصنيفه
        $this->assertNull(BoutiqueSaleAccrual::accountFor((int) $this->shop->id, (int) $this->b['agent']->id));
        $this->assertNull(BoutiqueSaleAccrual::accountKeyFor($this->b['agent']->fresh()));

        $order = $this->sell2();
        $this->assertNull($this->item($order)->boutique_accrued);
        $this->assertSame(0, $this->live());
        $this->assertSame([0.0, 0.0], [$this->net('4190'), $this->net('5110')]);
        $this->assertSame(0, $this->strayStamps());

        $sheet = $this->settle('agent');
        $this->assertSame([16.0, 0.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale]);
        $this->assertSame([0.0, 0.0, 16.0], [$this->net('4190'), $this->net('5110'), $this->net('5900')], 'طريق الورقة كما كان: 5900 كاملًا');
        $this->allBalanced();
    }

    /** وحدةٌ تصحّ: بيعٌ فتصحيحٌ فاستبدالٌ فورقةٌ فسداد — حصّةٌ واحدةٌ لا تتكرّر، و2160 يُطفأ إلى صفر */
    public function test_sale_correction_replacement_settlement_and_payment_recognise_the_share_once(): void
    {
        $this->agent();
        $this->terms();
        $this->turn(false, true);
        $order = $this->sell2();
        $this->assertPayableEqualsTheItems('بيع');

        OrderCorrection::setQuantity($order->fresh(), $this->item($order), 1, 'عاد واحد', 'refunded', 'نقدي');
        $this->assertSame([8.0, -8.0], [$this->net('4190'), $this->net('2160')]);
        $this->assertPayableEqualsTheItems('تصحيح');

        OrderCorrection::replaceLine($order->fresh(), $this->item($order), ['product_id' => $this->p['agent']->id, 'qty' => 1], 'غيّر رأيه', 'collected', 'نقدي');
        $this->assertSame([40.0, -40.0], [$this->net('4190'), $this->net('2160')]);
        $this->assertPayableEqualsTheItems('استبدال');

        $sheet = $this->settle('agent');
        $this->assertSame([40.0, 40.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale]);
        $this->assertSame([40.0, -40.0, 0.0], [$this->net('4190'), $this->net('2160'), $this->net('5900')]);
        $this->assertSame(1, $this->live(), 'قيدُ يوم بيعٍ حيٌّ واحد للبند المستبدَل');

        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['payment_method' => 'نقدي'])->assertSessionHasNoErrors();
        $this->assertSame([40.0, 0.0, 0.0], [$this->net('4190'), $this->net('2160'), $this->net('5900')], 'السدادُ يُطفئ 2160 ولا يُعدّ الحصّة ثانيةً');
        $this->allBalanced();
    }

    /** إلغاءُ الطلب قبل الورقة يعكس القيد مرّةً ولا تبقى ورقة — وتكرارُ الإلغاء لا يعكس ثانيةً */
    public function test_a_cancel_before_the_sheet_reverses_the_share_once_and_a_second_cancel_changes_nothing(): void
    {
        $this->agent();
        $this->terms();
        $this->turn(false, true);
        $order = $this->sell2();
        $this->assertPayableEqualsTheItems('بيع');

        OrderCorrection::cancel($order->fresh(), 'ألغاها الزبون', null, null);
        $this->assertSame([0.0, 0.0], [$this->net('4190'), $this->net('2160')]);
        $this->assertSame(0, $this->live());
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->where('source', BoutiqueSaleAccrual::SOURCE)->whereNotNull('reversed_at')->count());
        $reversals = JournalEntry::where('business_id', $this->shop->id)->whereNotNull('reverses_id')->count();

        try {
            OrderCorrection::cancel($order->fresh(), 'مرّةً ثانية', null, null);
        } catch (RuntimeException) {
            // مرفوضٌ بحقّه — المهمّ أنّ الدفتر لم يتحرّك
        }
        $this->assertSame($reversals, JournalEntry::where('business_id', $this->shop->id)->whereNotNull('reverses_id')->count());
        $this->assertSame([0.0, 0.0], [$this->net('4190'), $this->net('2160')]);
        $this->allBalanced();
    }

    /** إرجاعٌ بالبنود قبل الورقة ثمّ الورقة ثمّ السداد: حصّةُ ما بقي وحدَها، مرّةً، و2160 صفرًا بعد السداد */
    public function test_a_return_by_lines_then_the_sheet_then_payment_recognise_the_rest_once(): void
    {
        $this->agent();
        $this->terms();
        $this->returnKeys();
        $order = $this->pos10(2);
        $invoice = CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
        $this->returnByLines($invoice, 1, 'ret-1');

        $sheet = $this->settle('agent');
        $this->assertSame([8.0, 16.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale]);
        $this->assertSame([8.0, -8.0, 0.0], [$this->net('4190'), $this->net('2160'), $this->net('5900')]);
        $this->assertSame(1, $this->live(), 'قيدُ يوم البيع الحيّ واحد — لم تُعد الورقةُ قيدَه');

        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['payment_method' => 'نقدي'])->assertSessionHasNoErrors();
        $this->assertSame([8.0, 0.0, 0.0], [$this->net('4190'), $this->net('2160'), $this->net('5900')]);
        $this->allBalanced();
    }
}
