<?php

namespace Tests\Feature;

use App\Models\Addon;
use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoicePreparation;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Models\WhatsAppChat;
use App\Models\WhatsAppOrderSession;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\CustomerInvoicePreparations;
use App\Support\CustomerPayments;
use App\Support\Demo;
use App\Support\InvoiceStock;
use App\Support\Ledger;
use App\Support\MarketingSettings;
use App\Support\OrderStatus;
use App\Support\WhatsAppOrderCheckout;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * فاتورةُ العميل تُخرج أصنافَها من الرفّ مرّةً واحدة يومَ إصدارها — خلف سياسة `invoice_stock`.
 *
 * ═══ ما يُثبَت ═══
 *
 *   ١. مطفأةً: لا حركةَ ولا فحصَ ولا قيدَ تكلفة — كما في main.
 *   ٢. مشغّلةً: الصنفُ ومكوّناتُ الوصفة وما تأكله الإضافاتُ تخرج بتقسيم الصندوق، مرّةً واحدة،
 *      بمستندها ولقطة تكلفتها. والتكلفةُ في الدفتر بصيغة الصندوق، وتقريرُ الربح يقرؤها.
 *   ٣. لا تُخرج: المسودّة، والخدمة، والفاتورةُ المولودة من طلب، والدفعُ ونقلُ اللوحة.
 *   ٤. الرفُّ يُفحص بالكمّيّة كلِّها كالصندوق، وإعدادُ السالب يحكم. والكسرُ يُرفض (ق4، مؤقّت).
 *   ٥. الإلغاءُ يردّ ما خرج مرّةً، من الحركات المحفوظة — ولو أُطفئت السياسة.
 *   ٦. قطعةُ البوتيك في الباقة لا تُكلَّف مرّتين مع #277.
 *
 * الأرقامُ بالريال بثلاث خانات (البيسة).
 */
class AnInvoiceTakesItsGoodsOffTheShelfOnceTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Customer $company;

    private Boutique $boutique;

    private Product $vase;     // صنفُ المتجر: 10.000، تكلفتُه 4.000

    private Product $rose;     // مكوّن: تكلفتُه 1.000

    private Product $piece;    // قطعةُ بوتيك: 10.000، بطاقتُها 1.000

    private Product $single;   // صنفُ بوتيكٍ مفرد: 10.000، أمانة

    private Product $bunch;    // باقة: 3 ورود + قطعة البوتيك، 20.000

    private Product $service;  // خدمة لا تُعدّ على رفّ

    private Product $choc;     // ما تأكله الإضافة: تكلفتُه 2.000

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر الرفّ', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'pay_credit', 'value' => '1']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@invoice-stock.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222224', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك', 'commission_rate' => 10, 'active' => true]);
        $this->actingAs($this->owner);

        $this->vase = $this->product('مزهريّة', 10, 4);
        $this->rose = $this->product('وردة', 1, 1);
        $this->piece = $this->product('قطعة', 10, 1, $this->boutique);
        $this->single = $this->product('صنف بوتيك', 10, 1, $this->boutique);
        $this->bunch = $this->product('باقة', 20, 0);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bunch->id, 'component_product_id' => $this->rose->id, 'quantity' => 3, 'wastage_percent' => 0]);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bunch->id, 'component_product_id' => $this->piece->id, 'quantity' => 1, 'wastage_percent' => 0]);
        $this->service = $this->product('تغليف', 2, 0.5);
        $this->service->forceFill(['tracks_stock' => false])->save();
        $this->choc = $this->product('شوكولاتة', 3, 2);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, float $cost, ?Boutique $of = null): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => $cost, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $of?->id]);
    }

    private function stockOn(bool $on = true): void
    {
        $this->policyOn((int) $this->shop->id, InvoiceStock::KEY, $on, '2027-02-01');
    }

    /** @param list<array<string, mixed>> $items */
    private function store(array $items, bool $issue = true): CustomerInvoice
    {
        $this->post(route('admin.customerInvoices.store'), [
            'customer_id' => $this->company->id, 'payment_method' => 'آجل', 'issued_at' => '2027-02-10', 'issue' => $issue,
            'form_token' => uniqid('stock', true), 'items' => $items,
        ])->assertSessionHasNoErrors();

        return CustomerInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function line(Product $p, float $qty, array $extra = []): array
    {
        return ['product_id' => $p->id, 'description' => $p->name, 'quantity' => $qty, 'unit_price' => (float) $p->price] + $extra;
    }

    private function basket(): array
    {
        return [$this->line($this->vase, 2), $this->line($this->bunch, 1), $this->line($this->single, 1), $this->line($this->service, 1)];
    }

    /** @return array<string, float> الرفُّ لكلّ صنف */
    private function shelves(): array
    {
        return Product::where('business_id', $this->shop->id)->orderBy('id')->pluck('quantity', 'name')->map(fn ($q) => (float) $q)->all();
    }

    private function balance(string $key): float
    {
        return round(Ledger::balance((int) $this->shop->id, $key), 3) + 0.0;
    }

    /** @return list<array{0: string, 1: string, 2: int, 3: string, 4: ?float}> */
    private function moved(CustomerInvoice $i): array
    {
        return InventoryMovement::where('business_id', $this->shop->id)->where('source_type', InvoiceStock::SOURCE)->where('source_id', $i->id)
            ->orderBy('source_event')->orderBy('product_id')->orderBy('type')->get()
            ->map(fn ($m) => [(string) $m->source_event, (string) $m->product_name, (int) $m->quantity, (string) $m->type, $m->unit_cost === null ? null : round((float) $m->unit_cost, 3)])->all();
    }

    private function costEntries(): int
    {
        return JournalEntry::where('business_id', $this->shop->id)->where('source', InvoiceStock::COST)->count();
    }

    /* ═══ ١ · مطفأة: كما في main ═══ */

    public function test_while_the_policy_is_off_an_invoice_moves_no_shelf_checks_nothing_and_books_no_cost(): void
    {
        $before = $this->shelves();
        $this->vase->forceFill(['quantity' => 1])->save();

        // قطعتان والرفُّ فيه واحدة: مطفأةً تصدر كما في main
        $invoice = $this->store($this->basket());
        $this->assertSame(CustomerInvoice::ISSUED, $invoice->status);
        CustomerInvoices::cancel($invoice->fresh(), 'خطأ', $this->owner->id);

        $this->assertSame(['مزهريّة' => 1.0] + $before, $this->shelves() + ['مزهريّة' => 1.0], 'لا يتحرّك رفّ');
        $this->assertSame(0, InventoryMovement::where('business_id', $this->shop->id)->count(), 'لا حركة');
        $this->assertSame(0, InventoryMovement::whereNotNull('source_type')->count());
        $this->assertSame([0, 0.0, 0.0], [$this->costEntries(), $this->balance('cogs'), $this->balance('inventory')]);
    }

    /* ═══ ٢ · مشغّلة: تخرج مرّةً بتقسيم الصندوق ═══ */

    public function test_an_issued_invoice_takes_the_product_the_recipe_components_and_nothing_for_a_service_once_with_the_till_cost(): void
    {
        $this->stockOn();
        $invoice = $this->store($this->basket());

        $this->assertSame([
            'مزهريّة' => 98.0, 'وردة' => 97.0, 'قطعة' => 99.0, 'صنف بوتيك' => 99.0, 'باقة' => 100.0, 'تغليف' => 100.0, 'شوكولاتة' => 100.0,
        ], $this->shelves(), 'الصنفُ ومكوّناتُ الباقة والمفرد — لا الباقةُ نفسُها ولا الخدمة');
        $this->assertSame([
            ['issue', 'مزهريّة', -2, 'بيع', 4.0],
            ['issue', 'وردة', -3, 'استهلاك وصفة', 1.0],
            ['issue', 'قطعة', -1, 'استهلاك وصفة', 1.0],
            ['issue', 'صنف بوتيك', -1, 'بيع', 1.0],
        ], collect($this->moved($invoice))->sortBy(fn ($m) => [$m[1] === 'مزهريّة' ? 0 : ($m[1] === 'وردة' ? 1 : ($m[1] === 'قطعة' ? 2 : 3))])->values()->all());

        // التكلفةُ: المزهريّتان 8.000 + الباقة (3 ورود 3.000 + بطاقة القطعة 1.000، و#277 مطفأ) = 12.000. والمفردُ أمانة: صفر
        $this->assertSame([12.0, 12.0], [$this->balance('cogs'), $this->inventoryOut()]);
        $this->assertSame(1, $this->costEntries());

        // ومرّةً واحدة: إصدارٌ ثانٍ ونداءٌ ثانٍ لا يُخرجان شيئًا
        CustomerInvoices::issue($invoice->fresh(), $this->owner->id);
        InvoiceStock::issued($invoice->fresh(), [], $this->owner->id);
        $this->assertSame(98.0, (float) $this->vase->fresh()->quantity);
        $this->assertCount(4, $this->moved($invoice));
        $this->assertSame(1, $this->costEntries());

        // وتقريرُ الربح يقول ما يقوله الدفتر
        $this->assertSame(12.0, round(Demo::cogsFor((int) $this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01')), 3));
    }

    public function test_a_draft_takes_nothing_and_its_issue_takes_it_once(): void
    {
        $this->stockOn();
        $draft = $this->store([$this->line($this->vase, 2)], issue: false);

        $this->assertSame(CustomerInvoice::DRAFT, $draft->status);
        $this->assertSame(100.0, (float) $this->vase->fresh()->quantity, 'المسودّةُ لا تُخرج');
        $this->assertSame([], $this->moved($draft));

        $this->post(route('admin.customerInvoices.issue', $draft->id))->assertSessionHasNoErrors();
        $this->assertSame(98.0, (float) $this->vase->fresh()->quantity);
        $this->assertSame([8.0, 1], [$this->balance('cogs'), $this->costEntries()]);
    }

    public function test_an_invoice_made_from_a_till_credit_sale_takes_nothing_the_sale_took_it(): void
    {
        $this->stockOn();
        $this->postJson('/pos/checkout', [
            'items' => [['id' => $this->vase->id, 'name' => $this->vase->name, 'qty' => 1, 'price' => 10.0]],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->company->id, 'client_uuid' => 'stock-credit-1',
        ])->assertOk();

        $order = Order::where('business_id', $this->shop->id)->firstOrFail();
        $invoice = CustomerInvoice::where('business_id', $this->shop->id)->firstOrFail();
        $this->assertTrue($invoice->coversOrders(), 'الضابط: البيعُ الآجل كتب فاتورتَه من طلبه');
        $this->assertFalse(InvoiceStock::applies($invoice->fresh()), 'ورقةٌ تغطّي طلبًا لا تُخرج من الرفّ — الحارسُ الأوّل');
        $this->assertSame(CustomerInvoice::ISSUED, $invoice->status);
        $this->assertSame(99.0, (float) $this->vase->fresh()->quantity, 'خرجت مرّةً بالبيع، ولم تخرج بالفاتورة');
        $this->assertSame([], $this->moved($invoice));
        $this->assertSame(0, $this->costEntries());
        $this->assertSame(4.0, $this->balance('cogs'), 'تكلفتُها قيدُ البيع وحده');
        $this->assertNotNull($order);
    }

    /**
     * وطلبُ المتجر الإلكترونيّ يُفوتَر بعد بيعه (`consolidate`، كما يفعل التحصيلُ عند التسليم وشاشةُ
     * الذمم): الطلبُ أخرج بضاعتَه يومَ بيعه، والورقةُ تغطّيه (`coversOrders`) فلا تُخرجها ثانيةً.
     */
    public function test_an_invoice_made_from_a_store_order_takes_nothing_the_order_took_it(): void
    {
        $this->stockOn();
        $this->shop->forceFill(['site_slug' => 'invoice-stock-store', 'storefront_theme' => Business::THEME_RIBBON, 'tier' => 'gold'])->save();
        MarketingSettings::save((int) $this->shop->id, 'website', [
            'store_on' => '1', 'store_pay_cod' => '1', 'store_delivery_fee' => '0', 'store_delivery_areas' => 'الخوير', 'store_delivery_slots' => '9 ص – 12 م',
        ]);
        $this->postJson('/s/invoice-stock-store/checkout', [
            'items' => [['id' => $this->vase->id, 'variant_id' => null, 'qty' => 1], ['id' => $this->bunch->id, 'variant_id' => null, 'qty' => 1]],
            'fulfil' => 'pickup', 'pay' => 'cod', 'name' => 'مريم', 'phone' => '96899112244', 'date' => '2027-02-12', 'slot' => '9 ص – 12 م',
        ])->assertSuccessful();
        $order = Order::where('business_id', $this->shop->id)->firstOrFail();
        $sold = [(float) $this->vase->fresh()->quantity, (float) $this->rose->fresh()->quantity, (float) $this->piece->fresh()->quantity];
        $this->assertSame([99.0, 97.0, 99.0], $sold, 'الضابط: الطلبُ أخرج الصنفَ ومكوّناتِ الباقة يومَ بيعه');

        $invoice = CustomerInvoices::consolidate(Customer::findOrFail($order->customer_id), [$order->id], [], (int) $this->owner->id);

        $this->assertTrue($invoice->coversOrders(), 'الضابط: الورقةُ تغطّي الطلب');
        $this->assertFalse(InvoiceStock::applies($invoice->fresh()), 'ورقةٌ تغطّي طلبًا لا تُخرج من الرفّ — الحارسُ الأوّل');
        $this->assertSame(CustomerInvoice::ISSUED, $invoice->fresh()->status, 'الضابط: الورقةُ صدرت');
        $this->assertSame($sold, [(float) $this->vase->fresh()->quantity, (float) $this->rose->fresh()->quantity, (float) $this->piece->fresh()->quantity], 'الورقةُ أخرجت من الرفّ ما أخرجه طلبُها');
        $this->assertSame([], $this->moved($invoice));
        $this->assertSame(0, $this->costEntries());
    }

    public function test_add_ons_take_what_they_use_paid_under_their_product_included_in_it_and_standalone(): void
    {
        $this->stockOn();
        $paid = Addon::create(['business_id' => $this->shop->id, 'name' => 'شوكولاتة', 'price' => 3, 'active' => true, 'scope' => Addon::SCOPE_ALL, 'inventory_product_id' => $this->choc->id, 'inventory_quantity' => 1]);
        $card = $this->product('بطاقة', 0, 0.2);
        $free = Addon::create(['business_id' => $this->shop->id, 'name' => 'بطاقة إهداء', 'price' => 0, 'active' => true, 'scope' => Addon::SCOPE_ALL, 'inventory_product_id' => $card->id, 'inventory_quantity' => 1]);

        $invoice = $this->store([
            $this->line($this->vase, 1, ['addons' => [['addon_id' => $paid->id, 'quantity' => 2], ['addon_id' => $free->id, 'quantity' => 1, 'included' => true]]]),
            ['addon_id' => $paid->id, 'description' => 'شوكولاتة', 'quantity' => 1, 'unit_price' => 3],
        ]);

        $this->assertSame([99.0, 97.0, 99.0], [(float) $this->vase->fresh()->quantity, (float) $this->choc->fresh()->quantity, (float) $card->fresh()->quantity]);
        // المزهريّة 4.000 + الشوكولاتة 3 × 2.000 + البطاقة 0.200 = 10.200
        $this->assertSame(10.2, $this->balance('cogs'));
        $this->assertSame(['بيع', 'بيع إضافة', 'بيع إضافة'], collect($this->moved($invoice))->pluck(3)->sort()->values()->all());
    }

    /* ═══ ٣ · قطعةُ البوتيك: تكلفةٌ واحدة لا اثنتان ═══ */

    public function test_a_boutique_piece_in_a_bundle_is_costed_once_with_or_without_the_pieces_policy(): void
    {
        $this->stockOn();

        // #277 مطفأ: القطعةُ تخرج وتكلفتُها بطاقتُها من رفّ المتجر — كالصندوق ومفتاحُ القطع مطفأ
        $this->store([$this->line($this->bunch, 1)]);
        $this->assertSame([4.0, 4.0, 0.0], [$this->balance('cogs'), $this->inventoryOut(), $this->balance('boutique_payable')]);

        // #277 مشغّل: مستحقُّ القطعة قيدُه (5100/2160)، والرفُّ الوردُ وحده — 13.000 / 3.000 / 10.000، لا 14.000
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_PIECES, true, '2027-02-01');
        $before = [$this->balance('cogs'), $this->inventoryOut(), $this->balance('boutique_payable')];
        $this->store([$this->line($this->bunch, 1)]);
        $this->assertSame([13.0, 3.0, 10.0], [
            round($this->balance('cogs') - $before[0], 3), round($this->inventoryOut() - $before[1], 3), round($this->balance('boutique_payable') - $before[2], 3),
        ]);
        $this->assertSame([94.0, 98.0], [(float) $this->rose->fresh()->quantity, (float) $this->piece->fresh()->quantity]);
    }

    /** ما خرج من حساب المخزون بالقيود — موجبًا */
    private function inventoryOut(): float
    {
        return round(-Ledger::balance((int) $this->shop->id, 'inventory'), 3) + 0.0;
    }

    /* ═══ ٤ · الفحص: الكمّيّةُ كلُّها، والسالبُ بإعداده، والكسرُ يُرفض ═══ */

    public function test_the_shelf_is_checked_for_the_whole_quantity_like_the_till_and_negative_stock_follows_the_shop_setting(): void
    {
        $this->stockOn();
        $this->vase->forceFill(['quantity' => 1])->save();
        $draft = $this->store([$this->line($this->vase, 2)], issue: false);

        try {
            CustomerInvoices::issue($draft->fresh(), $this->owner->id);
            $this->fail('صدرت فاتورةٌ بقطعتين والرفُّ فيه واحدة');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('المتوفر 1 والمطلوب 2', $e->getMessage(), 'نصُّ رفض الصندوق نفسُه');
        }
        $this->assertSame([CustomerInvoice::DRAFT, 1.0, 0], [$draft->fresh()->status, (float) $this->vase->fresh()->quantity, $this->costEntries()], 'لا شيءَ كُتب');

        Setting::create(['business_id' => $this->shop->id, 'key' => 'allow_negative_stock', 'value' => '1']);
        CustomerInvoices::issue($draft->fresh(), $this->owner->id);
        $this->assertSame([CustomerInvoice::ISSUED, -1.0], [$draft->fresh()->status, (float) $this->vase->fresh()->quantity], 'متجرٌ يسمح بالسالب يبيع كالصندوق');
    }

    public function test_a_fraction_of_a_shelf_product_is_refused_and_a_fraction_of_a_service_is_not(): void
    {
        $this->stockOn();
        $draft = $this->store([$this->line($this->vase, 1.5)], issue: false);

        try {
            CustomerInvoices::issue($draft->fresh(), $this->owner->id);
            $this->fail('خرج كسرٌ من صنفٍ يُعدّ على الرفّ');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('بعددٍ صحيح', $e->getMessage());
        }
        $this->assertSame(100.0, (float) $this->vase->fresh()->quantity);

        $service = $this->store([$this->line($this->service, 1.5)]);
        $this->assertSame([CustomerInvoice::ISSUED, []], [$service->status, $this->moved($service)]);
    }

    /* ═══ ٥ · الإلغاء: يردّ ما خرج مرّةً، من الحركات المحفوظة ═══ */

    public function test_cancelling_puts_back_what_left_once_at_its_saved_cost_even_after_the_policy_is_turned_off(): void
    {
        $this->stockOn();
        $invoice = $this->store($this->basket());
        $this->vase->forceFill(['cost' => 9])->save();   // البطاقةُ تتغيّر بعد الإصدار — اللقطةُ لا

        $this->stockOn(false);                            // أُطفئت قبل الإلغاء
        CustomerInvoices::cancel($invoice->fresh(), 'أُعيدت', $this->owner->id);
        CustomerInvoices::cancel($invoice->fresh(), 'مرّةً ثانية', $this->owner->id);

        $this->assertSame([100.0, 100.0, 100.0, 100.0], [(float) $this->vase->fresh()->quantity, (float) $this->rose->fresh()->quantity, (float) $this->piece->fresh()->quantity, (float) $this->single->fresh()->quantity]);
        $this->assertSame(4, collect($this->moved($invoice))->where(0, 'cancel')->count(), 'عادت مرّةً واحدة');
        $this->assertSame([0.0, 0.0], [$this->balance('cogs'), $this->balance('inventory')], 'عُكس قيدُ التكلفة بلقطته — 12.000 لا بالبطاقة الجديدة');
        $this->assertSame(0.0, round(Demo::cogsFor((int) $this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01')), 3), 'والتقريرُ يقرأ العكسَ مع أصله');
    }

    public function test_an_invoice_issued_before_the_policy_puts_back_nothing_when_cancelled_after_it_is_on(): void
    {
        $invoice = $this->store([$this->line($this->vase, 2)]);
        $this->stockOn();

        CustomerInvoices::cancel($invoice->fresh(), 'خطأ', $this->owner->id);

        $this->assertSame(100.0, (float) $this->vase->fresh()->quantity, 'لم يخرج شيء، فلا يعود شيء');
        $this->assertSame([], $this->moved($invoice));
        $this->assertSame(0, $this->costEntries());
    }

    /* ═══ ٦ · واتساب ← الدفع ← اللوحة: خرجت مرّةً عند الإصدار، ولا شيءَ بعده ═══ */

    public function test_a_whatsapp_order_takes_its_goods_once_at_issue_and_payment_and_the_board_take_nothing(): void
    {
        $this->stockOn();
        $this->shop->forceFill(['site_slug' => 'stock-wa', 'customer_invoice_preparation_enabled' => true, 'customer_invoice_preparation_enabled_at' => now()->subDay()])->save();
        MarketingSettings::save((int) $this->shop->id, 'website', ['store_on' => '1', 'store_pay_cod' => '1', 'store_delivery_fee' => '0']);
        $chat = WhatsAppChat::create(['business_id' => $this->shop->id, 'phone_number_id' => 'PN-1', 'source_mode' => 'own', 'customer_phone' => '96891234568']);
        $session = WhatsAppOrderSession::create([
            'business_id' => $this->shop->id, 'chat_id' => $chat->id, 'customer_phone' => '96891234568', 'state' => WhatsAppOrderSession::CONFIRMING,
            'cart' => [['product_id' => $this->vase->id, 'qty' => 1, 'addons' => []], ['product_id' => $this->bunch->id, 'qty' => 1, 'addons' => []]],
            'details' => ['fulfil' => 'pickup', 'branch_id' => $this->branch->id, 'name' => 'مريم', 'recipient_self' => true], 'total' => 30,
        ]);

        $invoice = WhatsAppOrderCheckout::invoice($this->shop->fresh(), $session);
        $again = WhatsAppOrderCheckout::invoice($this->shop->fresh(), $session->fresh());
        $this->assertSame($invoice->id, $again->id, 'الضابط: ورقةٌ واحدة');
        $after = [$this->shelves(), InventoryMovement::where('business_id', $this->shop->id)->count(), $this->costEntries(), $this->balance('cogs')];
        $this->assertSame([99.0, 97.0, 99.0], [(float) $this->vase->fresh()->quantity, (float) $this->rose->fresh()->quantity, (float) $this->piece->fresh()->quantity]);

        // الدفعُ كاملًا يُظهر المهمّة — ونقلُها حتى الاستلام
        $customer = Customer::findOrFail($invoice->customer_id);
        CustomerPayments::record((int) $this->shop->id, $customer, 30.0, ['method' => 'نقدي'], [$invoice->id => 30.0], $this->owner->id);
        $prep = CustomerInvoicePreparation::where('customer_invoice_id', $invoice->id)->firstOrFail();
        $this->assertNotNull($prep->fresh()->activated_at, 'الضابط: المهمّةُ ظهرت في اللوحة');
        foreach ([OrderStatus::PREPARING, OrderStatus::READY, OrderStatus::PICKED_UP] as $to) {
            $this->assertNull(CustomerInvoicePreparations::move((int) $this->shop->id, (int) $prep->id, null, $to), 'الضابط: انتقلت إلى '.$to);
        }

        $this->assertSame($after, [$this->shelves(), InventoryMovement::where('business_id', $this->shop->id)->count(), $this->costEntries(), $this->balance('cogs')], 'الدفعُ واللوحةُ لا يُخرجان شيئًا ولا يقيّدان تكلفة');
    }

    /* ═══ ٧ · الفهرسُ الفريد آخرُ الحرّاس ═══ */

    /**
     * ورقةٌ بلا فرع تُخرج من الفرع الرئيسيّ — لا من إجماليّ المتجر وحده.
     *
     * وُجد بسباقٍ على PostgreSQL ثمّ ثبت بلا سباق: الورقةُ أنقصت الإجماليَّ (1 ← 0) وبقي
     * رصيدُ الفرع الرئيسيّ 1، فباع الصندوقُ من فرعه الشريطَ ثانيةً فصار الإجماليُّ ‎−١‎.
     */
    public function test_an_invoice_without_a_branch_takes_its_goods_from_the_main_branch_so_the_till_cannot_sell_them_again(): void
    {
        $this->stockOn();
        $last = $this->product('آخر قطعة', 10, 4);
        $last->forceFill(['quantity' => 1])->save();
        $wrap = $this->product('شريط', 1, 1);
        $wrap->forceFill(['quantity' => 1])->save();
        $ribbon = Addon::create(['business_id' => $this->shop->id, 'name' => 'شريط', 'price' => 2, 'active' => true, 'scope' => Addon::SCOPE_ALL,
            'inventory_product_id' => $wrap->id, 'inventory_quantity' => 1]);

        $invoice = $this->store([$this->line($last, 1), $this->line($this->vase, 1, ['addons' => [['addon_id' => $ribbon->id, 'quantity' => 1]]])]);
        $this->assertNull($invoice->branch_id, 'الضابط: ورقةٌ بلا فرع');

        $main = (int) $this->branch->id;
        $branchRow = fn (Product $p) => DB::table('branch_stocks')->where('product_id', $p->id)->pluck('quantity', 'branch_id')->map(fn ($q) => (int) $q)->all();
        foreach ([$last, $wrap] as $p) {
            $this->assertSame(0, (int) $p->fresh()->quantity, $p->name.': الإجماليّ');
            $this->assertSame([$main => 0], $branchRow($p), $p->name.': والفرعُ الرئيسيّ معه — لا يبقى فيه ما خرج');
        }
        $this->assertSame([$main], InventoryMovement::where('source_type', InvoiceStock::SOURCE)->pluck('branch_id')->unique()->map(fn ($b) => (int) $b)->values()->all());

        // والصندوقُ في فرعه لا يبيع ما خرج بالفاتورة: لا القطعةَ ولا الشريطَ تحت المزهريّة
        $this->postJson('/pos/checkout', ['items' => [['id' => $last->id, 'name' => $last->name, 'qty' => 1, 'price' => 10.0]], 'payment_method' => 'نقدي'])
            ->assertStatus(422);
        $this->postJson('/pos/checkout', ['items' => [['id' => $this->vase->id, 'name' => $this->vase->name, 'qty' => 1, 'price' => 10.0,
            'addons' => [['addon_id' => $ribbon->id, 'qty' => 1]]]], 'payment_method' => 'نقدي'])->assertStatus(422);
        $this->assertSame([0, 0], [(int) $last->fresh()->quantity, (int) $wrap->fresh()->quantity], 'لا رفَّ سالب');

        // والإلغاءُ يردّها إلى الفرع الذي خرجت منه
        CustomerInvoices::cancel($invoice->fresh(), 'خطأ', $this->owner->id);
        foreach ([$last, $wrap] as $p) {
            $this->assertSame(1, (int) $p->fresh()->quantity);
            $this->assertSame([$main => 1], $branchRow($p));
        }
    }

    public function test_the_database_refuses_a_second_movement_of_one_invoice_event_for_one_product(): void
    {
        $this->stockOn();
        $invoice = $this->store([$this->line($this->vase, 1)]);
        $row = InventoryMovement::where('source_id', $invoice->id)->firstOrFail();

        $this->expectException(\Illuminate\Database\QueryException::class);
        DB::transaction(fn () => InventoryMovement::create(collect($row->getAttributes())->except(['id', 'created_at', 'updated_at'])->all()));
    }
}
