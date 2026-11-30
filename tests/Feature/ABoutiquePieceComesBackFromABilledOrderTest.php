<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use App\Support\BoutiqueSwitches;
use App\Support\InvoiceLoyalty;
use App\Support\BoutiquePartialReturns;
use App\Support\AccountingPolicies;
use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueReturnNetting;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerCreditNoteOrder;
use App\Models\CustomerInvoice;
use App\Models\FinancialCorrection;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\BilledOrderCancel;
use App\Support\BoutiqueReturns;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\FinancialCorrections;
use App\Support\Ledger;
use App\Support\Permissions;
use App\Support\Receivables;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * إرجاعُ قطعة بوتيكٍ واحدة من طلبٍ صدرت له فاتورةُ عميل — دون إلغاء الطلب كلِّه (الموجز الخامس، ٣).
 *
 * المسارُ مطفأٌ لكلّ متجرٍ (`BoutiquePartialReturns::POLICY`) حتى تُعتمد سياستُه، وحمايةُ #292
 * قائمةٌ ما دام مطفأ. ويُشغَّل هنا في القاعدة المعزولة وحدها ليُختبر كاملًا:
 *
 *   - المالُ: إشعارُ الإرجاع بالبنود نفسُه، من قيم البند المحفوظة، مسمًّى بطلبه (#285).
 *   - القطعةُ المنفردة بعد ورقتها: إشعارُ مرتجع بوتيك يسمّي الإشعار، ويُحسم بشرط الاتّفاقية أو يُراجَع.
 *   - قطعةُ الباقة: ما عاد يُعكس مستحقُّه بسعره يومَ بيع ويعود إلى الرفّ، وما لم يعد يبقى.
 *   - ولا شيءَ مرّتين: لا الإشعارُ ولا المستحقُّ ولا الرفّ، ولا إلغاءُ الطلب بعده.
 */
class ABoutiquePieceComesBackFromABilledOrderTest extends TestCase
{
    use RefreshDatabase;
    use TurnsOnAccountingPolicies;

    private const REF = 'اتفاقية لمى 2027 — البند 7';

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Customer $hotel;

    private Boutique $lama;

    private Product $bag;

    private Product $rose;

    private Product $silver;

    private Product $bouquet;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create([
            'name' => 'متجر القطع', 'type' => 'محل ورد', 'status' => 'نشط',
            'boutiques_enabled' => true, 'boutique_components_enabled' => true,
        ]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'pieces@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111111', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);

        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->bag = $this->product('حقيبة لمى', 50, 0, $this->lama->id);
        $this->rose = $this->product('ورد', 10, 2);
        $this->silver = $this->product('قطعة فضّة', 7, 3, $this->lama->id);
        $this->bouquet = $this->product('باقة الفضّة', 20, 0);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bouquet->id, 'component_product_id' => $this->silver->id, 'quantity' => 1, 'wastage_percent' => 0]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══ أدوات ═══ */

    private function product(string $name, float $price, float $cost, ?int $boutique = null): Product
    {
        $p = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => $cost,
            'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $p->id, 'quantity' => 50]);

        return $p;
    }

    private function on(): void
    {
        // إرجاعُ القطع وخصمُ ما لم تحمله ورقةٌ، والإرجاعُ بالبنود (#292) الذي يمرّان به — ثلاثُ سياساتٍ مستقلّة، مطفأةٌ افتراضًا
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING);
    }

    /** بيعٌ آجلٌ للفندق من الصندوق — ثمّ فاتورةُ عميلٍ صادرةٌ عنه */
    private function billed(array $lines): CustomerInvoice
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => array_map(fn ($l) => ['id' => $l[0]->id, 'name' => $l[0]->name, 'qty' => $l[1], 'price' => (float) $l[0]->price], $lines),
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id, 'client_uuid' => uniqid('p', true),
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        return CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
    }

    private function key(CustomerInvoice $invoice, string $starts): string
    {
        return (string) collect(CustomerInvoiceEdits::state($invoice->fresh())['lines'])
            ->first(fn ($l) => str_starts_with((string) $l['description'], $starts) && $l['parent_key'] === null)['key'];
    }

    private function giveBack(CustomerInvoice $invoice, string $key, float $qty, array $pieces, ?string $token = null)
    {
        return $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'أعاد الفندق قطعة', 'basis' => CustomerCreditNote::RETURN, 'token' => $token ?? 'bp-'.(++$this->n),
            'lines' => [['key' => $key, 'quantity' => $qty, 'pieces' => $pieces]],
        ]);
    }

    /** ورقةُ فبراير للمى — تُصدَر ثمّ تُسدَّد إن طُلب */
    private function sheet(bool $paid): BoutiqueSettlement
    {
        Carbon::setTestNow('2027-03-02 09:00:00');
        $this->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02'])->assertSessionHasNoErrors();
        $sheet = BoutiqueSettlement::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        if ($paid) {
            Carbon::setTestNow('2027-03-05 11:00:00');
            $this->post(route('admin.finance.banks.store'), ['bank_name' => 'بنك مسقط', 'opening_balance' => 1000, 'opening_date' => '2027-01-01'])->assertSessionHasNoErrors();
            $this->post(route('admin.expenses.paid', $sheet->expense_id), ['method' => 'تحويل بنكي'])->assertSessionHasNoErrors();
        }
        Carbon::setTestNow('2027-03-10 12:00:00');

        return $sheet->fresh();
    }

    private function shelf(Product $p): int
    {
        return (int) BranchStock::where('branch_id', $this->branch->id)->where('product_id', $p->id)->value('quantity');
    }

    private function balance(string $key): float
    {
        return Ledger::balance($this->shop->id, $key);
    }

    /* ═══ المفتاحُ مطفأ: لا يتغيّر شيء ═══ */

    public function test_with_the_switch_off_the_refusal_stands_for_a_standalone_piece_and_a_bouquet_piece(): void
    {
        $invoice = $this->billed([[$this->bag, 2], [$this->bouquet, 1], [$this->rose, 2]]);
        $this->assertNull(BoutiquePartialReturns::policy($this->shop->id)[BoutiquePartialReturns::POLICY]);

        $this->giveBack($invoice, $this->key($invoice, 'حقيبة'), 1, [['due' => null, 'back' => 1]])->assertSessionHasErrors('lines');
        $this->giveBack($invoice, $this->key($invoice, 'باقة'), 1, [])->assertSessionHasErrors('lines');
        $this->assertSame(0, CustomerCreditNote::count());
        $this->assertSame(0, BoutiqueReturn::count());
    }

    /* ═══ القطعةُ المنفردة ═══ */

    public function test_a_standalone_piece_before_its_sheet_waits_for_the_unified_netting(): void
    {
        $this->on();
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);

        /*
         * كان يُردّ حتى يُبنى الخصمُ بالحساب الموحّد — وقد بُني: يصدر الإشعار، ولا مرتجعَ بوتيك
         * (لا ورقةَ صدرت تُنقَص)، وصفُّ خصمٍ ينتظر ورقتها القادمة. والمطفأُ يُردّ كما كان (أعلاه).
         */
        $this->giveBack($invoice, $this->key($invoice, 'حقيبة'), 1, [['due' => null, 'back' => 1]])->assertSessionHasNoErrors();
        $this->assertSame([1, 0], [CustomerCreditNote::count(), BoutiqueReturn::count()]);
        $row = BoutiqueReturnNetting::sole();
        $this->assertSame([BoutiqueReturnNetting::NETTING, 1, null, 50.0], [$row->status, $row->quantity, $row->boutique_settlement_id, (float) $row->gross]);
    }

    public function test_a_standalone_piece_on_a_paid_sheet_comes_back_once_named_to_its_order_and_becomes_a_claim(): void
    {
        $this->on();
        $this->lama->update(['returns_terms' => BoutiqueReturns::TERMS_ALL, 'returns_terms_ref' => self::REF]);
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        $this->sheet(paid: true);
        $shelf = $this->shelf($this->bag);
        $claimed = $this->balance('boutique_receivable');

        $this->giveBack($invoice, $this->key($invoice, 'حقيبة'), 1, [['due' => null, 'back' => 1]], 'bp-once')->assertSessionHasNoErrors();

        // المالُ: خمسون من البند المحفوظ، والإشعارُ مسمًّى بطلبه
        $note = CustomerCreditNote::sole();
        $this->assertEqualsWithDelta(50.0, (float) $note->amount, 0.0005);
        $this->assertSame($invoice->orders()->value('orders.id'), CustomerCreditNoteOrder::where('customer_credit_note_id', $note->id)->value('order_id'));

        // والبوتيك: إشعارُ مرتجعٍ يسمّي الإشعار — عادت سليمةً فإلى الرفّ، ومطالبةٌ بحصّتها (٥٠ − ٢٠٪ = ٤٠)
        $ret = BoutiqueReturn::sole();
        $this->assertSame([$note->id, BoutiqueReturn::CREDIT_NOTE, BoutiqueReturn::SELLABLE, BoutiqueReturn::CLAIM, 1],
            [(int) $ret->customer_credit_note_id, $ret->source, $ret->condition, $ret->status, (int) $ret->quantity]);
        $this->assertEqualsWithDelta(40.0, (float) $ret->amount, 0.0005);
        $this->assertSame($shelf + 1, $this->shelf($this->bag));
        $this->assertEqualsWithDelta($claimed + 40.0, $this->balance('boutique_receivable'), 0.0005);

        // ولا شيءَ مرّتين: النموذجُ نفسُه ثانيةً لا يكتب، وطلبُها لا يُلغى بعده
        $this->giveBack($invoice, $this->key($invoice, 'حقيبة'), 1, [['due' => null, 'back' => 1]], 'bp-once');
        $this->assertSame([1, 1, $shelf + 1], [CustomerCreditNote::count(), BoutiqueReturn::count(), $this->shelf($this->bag)]);
        $this->assertNotNull(BilledOrderCancel::refusal(Order::findOrFail($invoice->orders()->value('orders.id'))));

        // والثانيةُ بعدها تُرجَع، ولا ثالثة
        $this->giveBack($invoice, $this->key($invoice, 'حقيبة'), 1, [['due' => null, 'damaged' => 1]])->assertSessionHasNoErrors();
        $this->giveBack($invoice, $this->key($invoice, 'حقيبة'), 1, [['due' => null, 'back' => 1]])->assertSessionHasErrors('lines');
        $this->assertSame(2, BoutiqueReturn::where('order_item_id', OrderItem::where('product_id', $this->bag->id)->value('id'))->count());
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced']);
    }

    public function test_without_documented_terms_the_share_waits_for_review_and_is_never_assumed(): void
    {
        $this->on();
        $invoice = $this->billed([[$this->bag, 1]]);
        $this->sheet(paid: true);
        $claimed = $this->balance('boutique_receivable');

        $this->giveBack($invoice, $this->key($invoice, 'حقيبة'), 1, [['due' => null, 'back' => 1]])->assertSessionHasNoErrors();

        $this->assertSame(BoutiqueReturn::REVIEW, BoutiqueReturn::sole()->status);
        $this->assertEqualsWithDelta($claimed, $this->balance('boutique_receivable'), 0.0005, 'افتُرض أنّ البوتيك يتحمّل');
    }

    public function test_a_piece_that_did_not_come_back_waits_off_the_shelf(): void
    {
        $this->on();
        $this->lama->update(['returns_terms' => BoutiqueReturns::TERMS_ALL, 'returns_terms_ref' => self::REF]);
        $invoice = $this->billed([[$this->bag, 1]]);
        $this->sheet(paid: false);
        $shelf = $this->shelf($this->bag);

        $this->giveBack($invoice, $this->key($invoice, 'حقيبة'), 1, [['due' => null, 'lost' => 1]])->assertSessionHasNoErrors();

        $ret = BoutiqueReturn::sole();
        $this->assertSame([BoutiqueReturn::PENDING, BoutiqueReturn::AWAITING], [$ret->condition, $ret->status]);
        $this->assertSame($shelf, $this->shelf($this->bag), 'دخل الرفَّ ما لم يعد');
    }

    /* ═══ قطعةُ الباقة ═══ */

    public function test_a_bouquet_piece_that_came_back_is_reversed_once_and_one_that_did_not_stays_owed(): void
    {
        $this->on();
        $invoice = $this->billed([[$this->bouquet, 2]]);
        $due = BoutiqueComponentDue::whereNotNull('live_key')->sole();
        $this->assertEqualsWithDelta(14.0, (float) $due->amount, 0.0005);
        [$payable, $cogs, $shelf] = [$this->balance('boutique_payable'), $this->balance('cogs'), $this->shelf($this->silver)];

        // باقةٌ من اثنتين، وفضّتُها عادت: يُعكس سبعةٌ بسعره يومَ بيع، ويعود إلى الرفّ قطعة
        $this->giveBack($invoice, $this->key($invoice, 'باقة'), 1, [['due' => $due->id, 'back' => 1]])->assertSessionHasNoErrors();
        $live = BoutiqueComponentDue::whereNotNull('live_key')->sole();
        $this->assertSame([1, 7.0], [(int) round((float) $live->quantity), round((float) $live->amount, 3)]);
        $this->assertEqualsWithDelta($payable - 7.0, $this->balance('boutique_payable'), 0.0005);
        $this->assertEqualsWithDelta($cogs - 7.0, $this->balance('cogs'), 0.0005);
        $this->assertSame($shelf + 1, $this->shelf($this->silver));

        // والأخرى وفضّتُها لم تعد: يبقى مستحقُّها وتكلفتُها كما قُيّدت، ولا رفّ
        $this->giveBack($invoice, $this->key($invoice, 'باقة'), 1, [['due' => $live->id, 'lost' => 1]])->assertSessionHasNoErrors();
        $this->assertSame($live->id, BoutiqueComponentDue::whereNotNull('live_key')->sole()->id);
        $this->assertEqualsWithDelta($payable - 7.0, $this->balance('boutique_payable'), 0.0005);
        $this->assertSame($shelf + 1, $this->shelf($this->silver));

        // ولا ثالثة
        $this->giveBack($invoice, $this->key($invoice, 'باقة'), 1, [['due' => $live->id, 'back' => 1]])->assertSessionHasErrors('lines');
        $this->assertSame(2, CustomerCreditNote::count());
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced']);
    }

    /* ═══ مع الاعتماد الثنائيّ (#196) ═══ */

    public function test_with_dual_approval_the_pieces_wait_with_the_request_and_happen_once_when_approved(): void
    {
        $this->on();
        $approver = User::create([
            'business_id' => $this->shop->id, 'name' => 'المحاسبة', 'email' => 'acc@pieces.om', 'password' => bcrypt('x'), 'role' => 'accountant', 'status' => 'نشط',
            'permissions' => ['dashboard', 'orders', Permissions::FINANCIAL_CORRECTION_APPROVE],
        ]);
        Setting::create(['business_id' => $this->shop->id, 'key' => FinancialCorrections::SETTING, 'value' => '1']);
        $invoice = $this->billed([[$this->bouquet, 2]]);
        $due = BoutiqueComponentDue::whereNotNull('live_key')->sole();
        $shelf = $this->shelf($this->silver);

        // الطلبُ يُسأل كقطعته المباشرة: حالٌ ناقصةٌ تُردّ ولا يُكتب طلب
        $this->giveBack($invoice, $this->key($invoice, 'باقة'), 1, [])->assertSessionHasErrors('lines');
        $this->assertSame(0, FinancialCorrection::count());

        // وطلبٌ كاملٌ ينتظر: لا إشعارَ ولا عكسَ ولا رفّ — والحالُ محفوظةٌ معه
        $this->giveBack($invoice, $this->key($invoice, 'باقة'), 1, [['due' => $due->id, 'back' => 1]])->assertSessionHasNoErrors();
        $row = FinancialCorrection::sole();
        $this->assertSame(1, (int) $row->payload['lines'][0]['pieces'][0]['back']);
        $this->assertSame([0, 14.0, $shelf], [CustomerCreditNote::count(), round((float) $due->fresh()->amount, 3), $this->shelf($this->silver)]);
        $this->assertNotNull($due->fresh()->live_key);

        // ويُعتمد: يقع كلُّه مرّةً واحدة باسم طالبه
        $this->actingAs($approver)->post(route('admin.customerInvoices.corrections.approve', $row->id))->assertSessionHasNoErrors();
        $this->assertSame(1, CustomerCreditNote::count());
        $this->assertSame([1, 7.0], [(int) round((float) BoutiqueComponentDue::whereNotNull('live_key')->sole()->quantity), round((float) BoutiqueComponentDue::whereNotNull('live_key')->sole()->amount, 3)]);
        $this->assertSame($shelf + 1, $this->shelf($this->silver));

        // واعتمادٌ ثانٍ للطلب نفسِه لا يكتب شيئًا
        $this->actingAs($approver)->post(route('admin.customerInvoices.corrections.approve', $row->id));
        $this->assertSame([1, $shelf + 1], [CustomerCreditNote::count(), $this->shelf($this->silver)]);
    }

    /* ═══ الحالُ تُسأل كاملةً ═══ */

    public function test_each_piece_is_stated_in_full_and_only_its_own_pieces_are_named(): void
    {
        $this->on();
        $invoice = $this->billed([[$this->bouquet, 2]]);
        $due = BoutiqueComponentDue::whereNotNull('live_key')->sole();
        $key = $this->key($invoice, 'باقة');

        // باقتان وفضّتان: حالٌ لواحدةٍ لا تكفي، ولا حالَ بلا قطعة
        $this->giveBack($invoice, $key, 2, [['due' => $due->id, 'back' => 1]])->assertSessionHasErrors('lines');
        $this->giveBack($invoice, $key, 1, [])->assertSessionHasErrors('lines');
        // ولا قطعةٌ من بندٍ آخر أو متجرٍ آخر
        $this->giveBack($invoice, $key, 1, [['due' => $due->id + 999, 'back' => 1]])->assertSessionHasErrors('lines');
        // ولا قطعةٌ زائدةٌ مع حالٍ كاملةٍ لقطعته
        $this->giveBack($invoice, $key, 1, [['due' => $due->id, 'back' => 1], ['due' => $due->id + 999, 'lost' => 1]])->assertSessionHasErrors('lines');
        $this->assertSame(0, CustomerCreditNote::count());
        $this->assertSame(1, BoutiqueComponentDue::whereNotNull('live_key')->count());
    }

    public function test_a_shop_that_turned_boutiques_off_keeps_the_refusal_even_with_the_switch_on(): void
    {
        $this->on();
        $invoice = $this->billed([[$this->bouquet, 1]]);
        $this->shop->forceFill(['boutiques_enabled' => false])->save();

        $page = $this->get('/admin/customer-invoices/'.$invoice->id)->assertOk()->viewData('page')['props']['invoice'];
        $this->assertNull($page['return_lines'], 'عُرض المسارُ لمحلٍّ أطفأ البوتيكات');
        $due = BoutiqueComponentDue::whereNotNull('live_key')->sole();
        $this->giveBack($invoice, $this->key($invoice, 'باقة'), 1, [['due' => $due->id, 'back' => 1]])->assertSessionHasErrors('lines');
        $this->assertSame([0, 7.0], [CustomerCreditNote::count(), round((float) $due->fresh()->amount, 3)]);
    }

    /* ═══ ومن لا يُؤوي بوتيكات لا يرى شيئًا ═══ */

    public function test_a_shop_without_boutiques_sees_and_pays_nothing_new(): void
    {
        $this->on();
        $this->shop->forceFill(['boutiques_enabled' => false])->save();
        $invoice = $this->billed([[$this->rose, 3]]);

        $page = $this->get('/admin/customer-invoices/'.$invoice->id)->assertOk()->viewData('page')['props']['invoice'];
        $this->assertNull($page['return_lines'], 'عُرض الإرجاعُ بالبنود على من لا يُؤوي بوتيكات');

        // والإرجاعُ بالمبلغ كما كان
        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'amount' => 10, 'tax_amount' => 0, 'reason' => 'رُدّت وردة', 'basis' => CustomerCreditNote::RETURN, 'token' => 'plain',
        ])->assertSessionHasNoErrors();
        $this->assertSame(0, BoutiqueReturn::count());
    }
}
