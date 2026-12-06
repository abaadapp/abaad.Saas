<?php

namespace Tests\Feature;

use App\Exceptions\BoutiqueKeepsItsHistory;
use App\Models\Account;
use App\Models\Boutique;
use App\Models\BoutiqueClassification;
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
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * لجنة المحاسبة (الجولة 3، G1): لا حالةَ «غير مصنَّف» كانت في المحرّك — فبوتيكٌ لم يُسأل عنه يُقيَّد وكيلًا بمجرّد تشغيل المفتاح.
 *
 * ═══ ما يُحرس ═══
 *
 *   - كلُّ بوتيكٍ (قائمٍ أو جديد) غيرُ مصنَّف افتراضًا: لا قيدَ يومَ البيع ولا مع الفاتورة (لا 4190 ولا 5110 ولا 5900)، وحصّتُه على الورقة كما اليوم بلا فقدٍ ولا تكرار.
 *   - التصنيفُ **محسوبٌ** من الإجابات بقاعدة اللجنة ولا يُكتب يدويًّا.
 *   - وكيلٌ ← 4190، وأصيلٌ باعتماد مرخّص ← 5110، في البابين (الطلب والفاتورة) بمفتاحَيهما.
 *   - تغييرُ الإجابات لاحقًا لا يمسّ ما قُيّد: القيدُ باقٍ، والورقةُ تُسوّيه، وعكسُه على حسابه.
 *   - عزلُ المتجر، وأسماءُ الحقول بالعربية في رسائل الخطأ، والمجموعةُ لا تظهر إلا لمتجرٍ شغّل أحدَ البابين.
 */
class ABoutiqueIsClassifiedFromItsAnswersBeforeAnythingIsRecognisedTest extends TestCase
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

    public function test_every_boutique_starts_unclassified_and_with_both_keys_on_nothing_is_recognised_and_the_sheet_carries_it_all_once(): void
    {
        foreach ($this->b as $boutique) {
            $this->assertSame(Boutique::CLASS_UNCLASSIFIED, $boutique->fresh()->accrual_class);
        }
        $this->turn();
        $this->sell();
        $invoice = $this->invoice();

        $this->assertSame(0, $this->entries(), 'لا قيدَ يومَ البيع ولا مع الفاتورة لغير المصنَّف');
        $this->assertSame(0, OrderItem::whereNotNull('boutique_accrued')->count());
        $this->assertSame(0, BoutiqueInvoiceLine::whereNotNull('accrued_on')->count());
        foreach (['4190', '5110', '5900', '2160'] as $code) {
            $this->assertSame(0.0, $this->net($code), $code);
        }

        CustomerPayments::record($this->shop->id, $this->company, 50.0, ['method' => 'نقدي'], [$invoice->id => 50.0], $this->owner->id);
        $sheet = Boutiques::settle($this->shop->fresh(), $this->b['agent'], '2027-02');

        // الورقةُ تحمل الطلبَ والفاتورةَ معًا بطريقها القديم: 40 + 40 في 5900 ودَين 2160 — بلا فقدٍ ولا تكرار
        $this->assertSame(80.0, (float) $sheet->net);
        $this->assertSame(0.0, (float) $sheet->accrued_at_sale);
        $this->assertSame(80.0, $this->net('5900'));
        $this->assertSame(-80.0, $this->net('2160'));
        $this->assertSame(0.0, $this->net('4190') + $this->net('5110'));
        $this->assertTrue(Ledger::trialBalance((int) $this->shop->id)['balanced']);
    }

    public function test_an_agent_is_recognised_in_4190_and_a_signed_principal_in_5110_through_both_doors(): void
    {
        $this->b['agent']->update($this->agentAnswers());
        // أصيلٌ: Q4 وQ5 «لا» — ولا يُعدّ أصيلًا بلا مرجع اعتماد المرخّص
        $this->b['principal']->update(['contract_ref' => 'ع 8', 'accrual_q1' => 'yes', 'accrual_q2' => 'yes', 'accrual_q3' => 'yes', 'accrual_q4' => 'no', 'accrual_q5' => 'no', 'accrual_q6' => 'yes']);
        $this->assertSame([Boutique::CLASS_AGENT, Boutique::CLASS_UNCLASSIFIED], [$this->b['agent']->fresh()->accrual_class, $this->b['principal']->fresh()->accrual_class]);

        $this->turn();
        $this->sell('agent');
        $this->sell('principal');
        $this->invoice('agent');
        $this->invoice('principal');
        $this->assertSame(2, $this->entries(), 'الأصيلُ بلا اعتماد لا يُقيَّد');
        $this->assertSame([80.0, 0.0], [$this->net('4190'), $this->net('5110')]);

        $this->b['principal']->update(['accrual_signoff_ref' => 'اعتماد 3']);
        $this->assertSame(Boutique::CLASS_PRINCIPAL, $this->b['principal']->fresh()->accrual_class);
        $this->sell('principal');
        $this->invoice('principal');
        $this->assertSame(45.0 * 2, $this->net('5110'));
        $this->assertSame(80.0, $this->net('4190'));
        $this->assertSame(0.0, $this->net('5900'));
        $this->assertTrue(Ledger::trialBalance((int) $this->shop->id)['balanced']);
    }

    /** @return array<string, array{0: array<string, mixed>, 1: string}> */
    public static function derivations(): array
    {
        $agent = ['contract_ref' => 'ع 7', 'accrual_q1' => 'yes', 'accrual_q2' => 'yes', 'accrual_q3' => 'yes', 'accrual_q4' => 'yes', 'accrual_q5' => 'yes', 'accrual_q6' => 'yes'];
        $principal = ['accrual_q4' => 'no', 'accrual_q5' => 'no', 'accrual_signoff_ref' => 'اعتماد'] + $agent;

        return [
            'agent' => [$agent, 'agent'],
            'agent with Q7 and Q8 answered either way' => [['accrual_q7' => 'no', 'accrual_q8' => 'yes', 'tax_registration_no' => '12345'] + $agent, 'agent'],
            'principal with a licensed approval' => [$principal, 'principal'],
            'principal without an approval' => [['accrual_signoff_ref' => null] + $principal, 'unclassified'],
            'nothing answered' => [[], 'unclassified'],
            'no contract reference' => [['contract_ref' => ''] + $agent, 'unclassified'],
            'Q1 dont know' => [['accrual_q1' => null] + $agent, 'unclassified'],
            'Q2 dont know' => [['accrual_q2' => null] + $agent, 'unclassified'],
            'Q3 dont know' => [['accrual_q3' => null] + $agent, 'unclassified'],
            'Q4 dont know' => [['accrual_q4' => null] + $agent, 'unclassified'],
            'Q5 dont know' => [['accrual_q5' => null] + $agent, 'unclassified'],
            'Q6 dont know' => [['accrual_q6' => null] + $agent, 'unclassified'],
            'Q1 no: not a consignment' => [['accrual_q1' => 'no'] + $agent, 'unclassified'],
            'Q2 no: sold in the boutiques name' => [['accrual_q2' => 'no'] + $agent, 'unclassified'],
            'Q3 no: the boutique collects' => [['accrual_q3' => 'no'] + $agent, 'unclassified'],
            'Q6 no: the discount is on the boutique' => [['accrual_q6' => 'no'] + $agent, 'unclassified'],
            'mixed Q4 yes Q5 no' => [['accrual_q5' => 'no'] + $agent, 'unclassified'],
            'mixed Q4 no Q5 yes' => [['accrual_q4' => 'no', 'accrual_signoff_ref' => 'اعتماد'] + $agent, 'unclassified'],
            'garbage answer' => [['accrual_q5' => 'maybe'] + $agent, 'unclassified'],
        ];
    }

    #[DataProvider('derivations')]
    public function test_the_class_is_derived_by_the_committees_rule(array $answers, string $expected): void
    {
        $boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'اشتقاق', 'commission_rate' => 10, 'active' => true] + $answers);
        $this->assertSame($expected, $boutique->fresh()->accrual_class);
    }

    public function test_the_class_cannot_be_written_by_hand_and_follows_every_save(): void
    {
        $b = $this->b['agent'];
        $b->update(['accrual_class' => 'agent']);
        $this->assertSame('unclassified', $b->fresh()->accrual_class, 'كُتب التصنيفُ يدويًّا');
        Boutique::whereKey($b->id)->first()->forceFill(['accrual_class' => 'principal'])->save();
        $this->assertSame('unclassified', $b->fresh()->accrual_class);

        $b->update($this->agentAnswers());
        $this->assertSame('agent', $b->fresh()->accrual_class);
        $b->update(['accrual_q3' => null]);
        $this->assertSame('unclassified', $b->fresh()->accrual_class);
    }

    public function test_changing_the_answers_later_never_rewrites_what_was_accrued(): void
    {
        $this->b['agent']->update($this->agentAnswers());
        $this->turn();
        $order = $this->sell();
        $invoice = $this->invoice();
        $before = $this->entries();
        $this->assertSame(2, $before);
        $this->assertSame(80.0, $this->net('4190'));

        // يُلغي المالكُ إجابةً: يعود غيرَ مصنَّف — فلا يُقيَّد ما بعده، ولا يتغيّر ما قُيّد
        $this->b['agent']->update(['accrual_q4' => null]);
        $this->assertSame('unclassified', $this->b['agent']->fresh()->accrual_class);
        $this->assertSame(1, OrderItem::where('order_id', $order->id)->whereNotNull('boutique_accrued')->count());
        $this->assertSame(1, BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->whereNotNull('accrued_on')->count());
        $this->sell();
        $this->assertSame($before, $this->entries(), 'قُيّد بيعٌ لبوتيكٍ صار غيرَ مصنَّف');

        // والورقةُ تُسوّي المقيَّدَ على حسابه (4190) وتأخذ الجديدَ بطريقها القديم (5900) — بلا تكرار
        CustomerPayments::record($this->shop->id, $this->company, 50.0, ['method' => 'نقدي'], [$invoice->id => 50.0], $this->owner->id);
        $sheet = Boutiques::settle($this->shop->fresh(), $this->b['agent'], '2027-02');
        $this->assertSame([120.0, 80.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale]);
        $this->assertSame([80.0, 40.0], [$this->net('4190'), $this->net('5900')]);
        $this->assertSame(-120.0, $this->net('2160'));

        // وإلغاءُ ما قُيّد يعكسه على حسابه المسجَّل
        Carbon::setTestNow('2027-02-12 10:00:00');
        OrderCorrection::cancel($order->fresh(), 'خطأ', null);
        $this->assertTrue(Ledger::trialBalance((int) $this->shop->id)['balanced']);
    }

    public function test_the_questionnaire_is_shown_and_accepted_only_with_a_policy_on_and_the_terms_permission_and_the_class_is_never_posted(): void
    {
        $row = fn () => collect($this->get(route('admin.boutiques.index'))->assertOk()->viewData('page')['props']['boutiques'])->firstWhere('id', $this->b['agent']->id);
        $put = fn (array $extra) => $this->put(route('admin.boutiques.update', $this->b['agent']->id), ['name' => 'لمى', 'commission_rate' => 20, 'active' => 1] + $extra);

        $this->turn(false, false);
        $this->assertArrayNotHasKey('accrual_class', $row());
        $put($this->agentAnswers() + ['accrual_class' => 'agent'])->assertSessionHasNoErrors();
        $this->assertSame([null, 'unclassified'], [$this->b['agent']->fresh()->contract_ref, $this->b['agent']->fresh()->accrual_class], 'كُتبت إجاباتٌ والبابان مغلقان');

        $this->turn(true, false);
        $this->assertSame('unclassified', $row()['accrual_class']);
        $put($this->agentAnswers() + ['accrual_q7' => 'unknown', 'accrual_class' => 'principal'])->assertSessionHasNoErrors();
        $fresh = $this->b['agent']->fresh();
        $this->assertSame(['agent', 'ع 7', null], [$fresh->accrual_class, $fresh->contract_ref, $fresh->accrual_q7]);
        $this->assertSame('agent', $row()['accrual_class']);

        // وبابُ الفاتورة وحدَه يكفي، وبابُ يوم البيع وحدَه كذلك
        $this->turn(false, true);
        $this->assertSame('agent', $row()['accrual_class']);

        // وجوابٌ غريب يُردّ باسم الحقل بالعربية
        $put(['accrual_q1' => 'maybe'])->assertSessionHasErrors('accrual_q1');
        $this->assertStringContainsString('ملكية القطعة حتى تُباع', session('errors')->first('accrual_q1'));

        // ومن لا يملك فعلَ الشروط لا يغيّر شيئًا
        $clerk = User::create(['business_id' => $this->shop->id, 'name' => 'موظف', 'email' => 'clerk@abaad.om', 'password' => bcrypt('x'), 'role' => 'staff', 'status' => 'نشط', 'permissions' => ['boutique.manage']]);
        $this->actingAs($clerk);
        $put(['accrual_q1' => 'no'])->assertSessionHasNoErrors();
        $this->assertSame('yes', $this->b['agent']->fresh()->accrual_q1);
    }

    public function test_another_shop_can_neither_read_nor_change_a_boutiques_answers(): void
    {
        $this->turn();
        $other = Business::create(['name' => 'متجر آخر', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true]);
        $this->policyOn((int) $other->id, BoutiqueSwitches::INVOICE_DUES, true, '2027-02-01');
        $mallory = User::create(['business_id' => $other->id, 'name' => 'آخر', 'email' => 'other@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($mallory);

        $this->put(route('admin.boutiques.update', $this->b['agent']->id), ['name' => 'x', 'commission_rate' => 20, 'active' => 1] + $this->agentAnswers())->assertNotFound();
        $this->assertNull($this->b['agent']->fresh()->contract_ref);
        $rows = collect($this->get(route('admin.boutiques.index'))->viewData('page')['props']['boutiques'])->pluck('id')->all();
        $this->assertNotContains($this->b['agent']->id, $rows);

        // وبوتيكُ متجرٍ آخر لا يُقيَّد بتصنيف بوتيكٍ في هذا: القيدُ يقرأ صفَّه هو
        $this->b['agent']->update($this->agentAnswers());
        $theirs = Boutique::create(['business_id' => $other->id, 'name' => 'لهم', 'commission_rate' => 20, 'active' => true]);
        $this->assertSame(['agent', 'unclassified'], [$this->b['agent']->fresh()->accrual_class, $theirs->fresh()->accrual_class]);
        $this->assertNull(BoutiqueSaleAccrual::accountKeyFor($theirs->fresh()));
        $this->assertSame('boutique_shares', BoutiqueSaleAccrual::accountKeyFor($this->b['agent']->fresh()));
    }

    public function test_every_change_is_appended_to_the_history_and_a_boutique_never_asked_has_no_row(): void
    {
        $this->assertSame(0, BoutiqueClassification::count(), 'بوتيكاتٌ لم يُسأل عنها لا سجلَّ لها');

        $b = $this->b['agent'];
        $b->classificationReason = 'أُجيب الاستبيان';
        $b->update($this->agentAnswers());
        $b->classificationReason = null;
        $b->update(['name' => 'اسمٌ آخر']);
        $this->assertSame(1, BoutiqueClassification::count(), 'تعديلٌ لا يمسّ الإجابات كتب سجلًّا');

        $row = BoutiqueClassification::sole();
        $this->assertSame(['agent', 'ع 7', 'أُجيب الاستبيان', '2027-02-10'], [$row->accrual_class, $row->contract_reference, $row->reason, $row->effective_from->toDateString()]);
        $this->assertSame('yes', $row->answers['accrual_q4']);
        $this->assertSame([(int) $this->shop->id, (int) $b->id], [(int) $row->business_id, (int) $row->boutique_id]);

        // لا يُعدَّل ولا يُحذف
        foreach ([fn () => $row->update(['accrual_class' => 'principal']), fn () => $row->delete()] as $try) {
            try {
                $try();
                $this->fail('سجلُّ التصنيف عُدّل أو حُذف');
            } catch (BoutiqueKeepsItsHistory) {
                $this->assertTrue(true);
            }
        }
        $this->assertSame('agent', $row->fresh()->accrual_class);
    }

    public function test_the_class_in_force_at_the_sale_date_is_the_one_stamped_and_a_later_change_never_rewrites_it(): void
    {
        $b = $this->b['agent'];
        $b->classificationEffectiveFrom = '2027-02-10';
        $b->update($this->agentAnswers());
        $this->turn();

        // ما بيع قبل سريان التصنيف غيرُ مصنَّف، وبعده وكيل
        $this->assertSame('unclassified', Boutique::find($b->id)->classAt(Carbon::parse('2027-02-09')));
        $this->assertSame('agent', Boutique::find($b->id)->classAt(Carbon::parse('2027-02-10')));

        $this->sell();
        $this->invoice();
        $this->assertSame(['agent'], OrderItem::whereNotNull('boutique_accrued')->pluck('boutique_accrual_class')->all());
        $this->assertSame(['agent'], BoutiqueInvoiceLine::whereNotNull('accrued_on')->pluck('accrued_class')->all());

        // تصنيفٌ جديد بتاريخ لاحق: القديمُ باقٍ بختمه، والجديدُ يُختم على ما بعده
        $b = Boutique::find($b->id);
        $b->classificationEffectiveFrom = '2027-02-11';
        $b->classificationReason = 'العقد الجديد';
        $b->update(['accrual_q4' => 'no', 'accrual_q5' => 'no', 'accrual_signoff_ref' => 'اعتماد 9']);
        $this->assertSame('principal', Boutique::find($b->id)->fresh()->accrual_class);
        $this->assertSame('agent', Boutique::find($b->id)->classAt(Carbon::parse('2027-02-10 23:00')));
        $this->assertSame(['agent'], OrderItem::whereNotNull('boutique_accrued')->pluck('boutique_accrual_class')->all());

        Carbon::setTestNow('2027-02-12 10:00:00');
        $this->sell();
        $this->assertEqualsCanonicalizing(['agent', 'principal'], OrderItem::whereNotNull('boutique_accrued')->pluck('boutique_accrual_class')->all());
        $this->assertSame([80.0, 40.0], [$this->net('4190'), $this->net('5110')]);
        $this->assertTrue(Ledger::trialBalance((int) $this->shop->id)['balanced']);
    }

    public function test_two_saves_leave_one_current_class_the_latest_and_the_column_agrees_with_it(): void
    {
        $b = $this->b['agent'];
        $first = Boutique::find($b->id);
        $second = Boutique::find($b->id);   // قُرئا معًا، كيدين
        $first->classificationReason = 'الأولى';
        $first->update($this->agentAnswers());
        $second->classificationReason = 'الثانية';
        $second->update(['accrual_q4' => 'no', 'accrual_q5' => 'no', 'accrual_signoff_ref' => 'اعتماد', 'contract_ref' => 'ع 9'] + $this->agentAnswers());

        $current = Boutique::find($b->id);
        $this->assertSame(2, BoutiqueClassification::where('boutique_id', $b->id)->count());
        $this->assertSame($current->accrual_class, $current->classAt(), 'عمودُ التصنيف يخالف أحدثَ صفٍّ في سجلّه');
        $this->assertSame('الثانية', BoutiqueClassification::where('boutique_id', $b->id)->orderByDesc('id')->value('reason'));
    }

    public function test_a_boutique_that_cannot_be_classified_keeps_every_door_working_without_a_new_error(): void
    {
        $this->turn();
        // بيعٌ وفاتورةٌ وورقةٌ ومرتجعٌ لبوتيكٍ غيرِ مصنَّف: لا رفضَ ولا استثناء
        $order = $this->sell();
        $invoice = $this->invoice();
        CustomerPayments::record($this->shop->id, $this->company, 50.0, ['method' => 'نقدي'], [$invoice->id => 50.0], $this->owner->id);
        Boutiques::settle($this->shop->fresh(), $this->b['agent'], '2027-02');
        $this->assertSame(0, BoutiqueClassification::count());
        $this->assertTrue(Ledger::trialBalance((int) $this->shop->id)['balanced']);
        $this->assertSame(Order::class, $order::class);
    }
}
