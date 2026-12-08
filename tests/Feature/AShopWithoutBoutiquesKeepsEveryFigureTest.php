<?php

namespace Tests\Feature;

use App\Models\Addon;
use App\Models\BankAccount;
use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Models\WhatsAppChat;
use App\Models\WhatsAppOrderSession;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\MarketingSettings;
use App\Support\WhatsAppOrderCheckout;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * متجرٌ لم تُفعَّل له البوتيكات يكتب الأرقامَ نفسَها حرفًا بحرف، قبل سلسلة البوتيكات وبعدها.
 *
 * ═══ لماذا ═══
 *
 * سلسلةُ البوتيكات (#276 و#271 و#272 و#277 و#278) تمسّ كلَّ بابٍ يبيع: الصندوقَ والموقعَ
 * وفواتيرَ العملاء وطلباتِ واتساب والباقاتِ والإضافاتِ والمرتجعَ والتحصيل. والمتجرُ الذي ليست
 * له الميزة لا يجوز أن يتغيّر عليه قيدٌ أو مخزونٌ أو نقطةٌ أو مستحقّ — ولو بقي عنده صنفٌ مربوطٌ
 * ببوتيكٍ من يومٍ كانت فيه الميزةُ مفتوحة.
 *
 * ═══ كيف ═══
 *
 * تُشغَّل الأبوابُ كلُّها على متجرٍ `boutiques_enabled = false`، ويُقرأ كلُّ سطرِ قيدٍ بالبيسة،
 * ومخزونُ كلِّ صنف، وكلُّ نقطة، وكلُّ صفِّ مستحقٍّ للبوتيكات — بالأسماء والأرقام لا بالمعرّفات
 * (PostgreSQL لا يبدأ المعرّفات من ١ في كلّ اختبار). ويُقارن بملفٍّ كُتب على main قبل السلسلة
 * (7135e4e4) بهذا الاختبار نفسِه: `FIGURES_WRITE=1` يكتبه، ولا يُكتب إلّا هناك.
 */
class AShopWithoutBoutiquesKeepsEveryFigureTest extends TestCase
{
    use RefreshDatabase;

    private const FIXTURE = 'tests/Feature/fixtures/a-shop-without-boutiques-figures.json';

    private Business $shop;

    private User $owner;

    private Customer $company;

    private BankAccount $bank;

    /** @var array<string, Product> */
    private array $p = [];

    private Addon $wrap;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (array_keys((array) config('storefront')) as $key) {
            if (str_starts_with($key, 'ribbon_') && str_ends_with($key, '_businesses')) {
                config(['storefront.'.$key => []]);
            }
        }
        app()->setLocale('ar');
        Carbon::setTestNow(Carbon::parse('2027-02-10 10:00:00', 'Asia/Muscat'));

        $this->shop = Business::create([
            'name' => 'متجر بلا بوتيكات', 'type' => 'محل ورد', 'status' => 'نشط', 'phone' => '96891112222',
            // الواجهةُ ذاتُ الدفع (‎/s/{slug}/checkout) واجهةٌ مسمّاة — بابُ الموقع لا متجرٌ بعينه
            'city' => 'مسقط', 'site_slug' => 'noboutiques', 'tier' => 'gold', 'storefront_theme' => Business::THEME_RIBBON,
            'boutiques_enabled' => false, 'boutique_components_enabled' => false,
        ]);
        // وطلبُ واتساب الآليّ يُجهَّز بعد السداد — بابُه مفتوحٌ لهذا المتجر كما هو عند من يستعمله
        $this->shop->forceFill(['customer_invoice_preparation_enabled' => true, 'customer_invoice_preparation_enabled_at' => now()->subDay()])->save();
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1', 'loyalty_enabled' => '1', 'loyalty_earn_rate' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        MarketingSettings::save($this->shop->id, 'website', [
            'store_on' => '1', 'store_pay_cod' => '1', 'store_delivery_fee' => '0',
            'store_delivery_areas' => 'الخوير', 'store_delivery_slots' => '9 ص – 12 م',
        ]);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'figures@noboutiques.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->company = Customer::create(['business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92223333', 'allow_credit_sales' => true, 'language' => 'ar']);
        $this->bank = BankAccount::create(['business_id' => $this->shop->id, 'bank_name' => 'بنك مسقط', 'label' => 'الرئيسي', 'active' => true, 'is_primary' => true]);

        // بوتيكٌ بقي من يومٍ كانت فيه الميزةُ مفتوحة، وصنفٌ ما زال مربوطًا به
        $left = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك قديم', 'commission_rate' => 20, 'active' => true]);

        foreach ([['vase', 'مزهرية', 10, 4, null], ['rose', 'وردة', 3, 1, null], ['bouquet', 'باقة', 20, 0, null], ['ring', 'خاتم', 8, 0, $left->id]] as [$k, $name, $price, $cost, $boutique]) {
            $this->p[$k] = Product::create([
                'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => $cost,
                'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
            ]);
        }
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->p['bouquet']->id, 'component_product_id' => $this->p['rose']->id, 'quantity' => 3, 'wastage_percent' => 0]);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->p['bouquet']->id, 'component_product_id' => $this->p['ring']->id, 'quantity' => 1, 'wastage_percent' => 0]);
        $this->wrap = Addon::create(['business_id' => $this->shop->id, 'name' => 'تغليف', 'price' => 2, 'active' => true, 'pos_enabled' => true, 'scope' => Addon::SCOPE_ALL]);

        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function tick(): void
    {
        Carbon::setTestNow(now()->addMinutes(11));
    }

    private function line(string $k, int $qty = 1, array $extra = []): array
    {
        return $extra + ['id' => $this->p[$k]->id, 'name' => $this->p[$k]->name, 'qty' => $qty, 'price' => (float) $this->p[$k]->price];
    }

    private function till(string $uuid, array $items, string $method = 'نقدي', array $extra = []): Order
    {
        $this->postJson('/pos/checkout', $extra + ['items' => $items, 'payment_method' => $method, 'client_uuid' => $uuid])->assertOk();
        $this->tick();

        return Order::where('business_id', $this->shop->id)->orderByDesc('id')->firstOrFail();
    }

    private function invoice(array $lines): CustomerInvoice
    {
        $draft = CustomerInvoices::create($this->shop->id, $this->company, ['issued_at' => '2027-02-10'], array_map(fn ($l) => [
            'product_id' => $this->p[$l[0]]->id, 'description' => $this->p[$l[0]]->name, 'quantity' => $l[1], 'unit_price' => (float) $this->p[$l[0]]->price,
        ], $lines), $this->owner->id);

        return CustomerInvoices::issue($draft, $this->owner->id);
    }

    private function collect(?CustomerInvoice $invoice, float $amount, string $method = 'نقدي'): void
    {
        $this->post(route('admin.customerPayments.store'), [
            'request_key' => (string) Str::uuid(), 'customer_id' => $this->company->id,
            'customer_invoice_id' => $invoice?->id, 'amount' => $amount, 'method' => $method,
        ] + (in_array($method, ['تحويل', 'بطاقة'], true) ? ['bank_account_id' => $this->bank->id] : []))->assertSessionHasNoErrors();
        $this->tick();
    }

    public function test_every_door_writes_the_same_figures_as_before_the_boutique_chain(): void
    {
        // وكلُّ جملةِ كتابةٍ بفعلها وجدولها: الصفوفُ نفسُها بالعدد نفسِه من الجمل — لا قادحَ ولا بابَ يكتب زيادة
        $writes = [];
        // وإدراجُ صفّ التحصيل (القسم 6 المعتمد لكلّ التجّار) يُعدّ وحدَه ويُقرأ أدناه — وكلُّ جملةٍ غيرُه تُقارَن بـmain كما كانت
        $collectionInserts = 0;
        DB::listen(function ($q) use (&$writes, &$collectionInserts) {
            if (preg_match('/^\s*insert into\s+"?transactions"?/i', $q->sql) && in_array(\App\Models\Transaction::CUSTOMER_COLLECTION, $q->bindings, true)) {
                $collectionInserts++;

                return;
            }
            if (preg_match('/^\s*(insert into|update|delete from)\s+"?([a-z_]+)"?/i', $q->sql, $m)) {
                $key = strtolower($m[1]).' '.$m[2];
                $writes[$key] = ($writes[$key] ?? 0) + 1;
            }
        });

        // ١ · الصندوق: نقدٌ بباقةٍ فيها صنفُ البوتيك القديم، وبإضافة — وبطاقة — وآجلٌ بدفعة
        $this->till('nb-cash', [$this->line('vase', 1, ['addons' => [['addon_id' => $this->wrap->id, 'qty' => 1]]]), $this->line('ring'), $this->line('bouquet')]);
        $this->till('nb-card', [$this->line('vase', 2)], 'بطاقة');
        $this->till('nb-credit', [$this->line('bouquet')], 'نقدي', ['customer_id' => $this->company->id, 'credit' => true, 'paid_now' => 5]);

        // ٢ · مرتجع: بيعةٌ تُستلم بعد يومين تُلغى قبل تسليمها وتعود إلى الرفّ
        $back = $this->till('nb-back', [$this->line('ring'), $this->line('vase')], 'نقدي', ['customer' => 'مريم', 'fulfillment_type' => 'pickup', 'scheduled_for' => now()->addDays(2)->format('Y-m-d H:i:s')]);
        $this->post(route('admin.orders.status', $back->number), ['status' => 'ملغي'])->assertSessionHasNoErrors();
        $this->tick();

        // ٣ · الموقع بالدفع عند الاستلام
        $this->postJson('/s/noboutiques/checkout', [
            'items' => [['id' => $this->p['bouquet']->id, 'qty' => 1], ['id' => $this->p['ring']->id, 'qty' => 1]],
            'fulfil' => 'pickup', 'pay' => 'cod', 'name' => 'مريم', 'phone' => '96899110001',
            'date' => '2027-02-12', 'slot' => '9 ص – 12 م',
        ])->assertOk();
        $this->tick();

        // ٤ · فاتورةُ عميل: تحصيلٌ جزئيّ ثمّ الباقي، وإشعارٌ دائنٌ بإرجاع
        $a = $this->invoice([['vase', 1], ['ring', 1], ['bouquet', 1]]);
        $this->collect($a, 10);
        $this->collect($a, 28, 'تحويل');
        $this->tick();
        $b = $this->invoice([['ring', 2], ['vase', 1]]);
        CustomerInvoices::creditNote($b->fresh(), 8.0, 0.0, 'أُعيد خاتم', $this->owner->id, basis: 'return');
        $this->tick();
        $this->collect($b, 18, 'بطاقة');

        // ٥ · طلبُ واتساب الآليّ يُصدر فاتورته، ثمّ يُحصَّل
        $chat = WhatsAppChat::create(['business_id' => $this->shop->id, 'phone_number_id' => 'PN-NB', 'source_mode' => 'own', 'customer_phone' => '96891234567']);
        $session = WhatsAppOrderSession::create([
            'business_id' => $this->shop->id, 'chat_id' => $chat->id, 'customer_phone' => '96891234567', 'language' => 'ar',
            'state' => WhatsAppOrderSession::CONFIRMING, 'total' => 28, 'customer_id' => $this->company->id,
            'cart' => [['product_id' => $this->p['bouquet']->id, 'variant_id' => null, 'qty' => 1, 'addons' => []], ['product_id' => $this->p['ring']->id, 'variant_id' => null, 'qty' => 1, 'addons' => []]],
            'details' => ['fulfil' => 'pickup', 'name' => 'مريم', 'recipient_self' => true, 'date' => '2027-02-12', 'slot' => '0'],
        ]);
        $wa = WhatsAppOrderCheckout::invoice($this->shop->fresh(), $session);
        $this->tick();
        CustomerPayments::record((int) $this->shop->id, $this->company, (float) $wa->outstanding(), ['method' => 'نقدي'], [$wa->id => (float) $wa->outstanding()], $this->owner->id);
        $this->tick();

        // ٦ · دفعةٌ مقدّمةٌ على الحساب، والتحصيلُ عند الإصدار
        $this->collect(null, 15);
        $this->post(route('admin.customerInvoices.store'), [
            'customer_id' => $this->company->id, 'payment_method' => 'نقدي', 'issued_at' => '2027-02-10',
            'items' => [['product_id' => $this->p['ring']->id, 'description' => 'خاتم', 'quantity' => 1, 'unit_price' => 8, 'tax_rate' => 0]],
            'paid_amount' => 8, 'issue' => true, 'form_token' => 'nb-issue-form',
        ])->assertSessionHasNoErrors();

        $figures = $this->figures();
        $this->assertNotEmpty($figures['journal_lines']);

        /*
         * صفوفُ التحصيل بقيمها: صفٌّ واحدٌ لكلّ تحصيلٍ على فاتورةٍ بلا طلب، بوسيلته وحصّته —
         * عشرةٌ نقدًا وثمانيةٌ وعشرون تحويلًا على (أ)، وثمانيةَ عشرَ بطاقةً على (ب)، وفاتورةُ
         * واتساب، والتحصيلُ عند الإصدار. والدفعةُ المقدّمة (15) رصيدٌ لا دخل فلا صفَّ لها.
         * وإدراجٌ واحدٌ لكلّ صفّ: لا تكرارَ ولا تعديلَ لاحق.
         */
        $collections = DB::table('transactions')->where('business_id', $this->shop->id)->where('kind', \App\Models\Transaction::CUSTOMER_COLLECTION)
            ->orderBy('id')->get(['type', 'method', 'amount'])->map(fn ($r) => [$r->type, $r->method, (int) round(((float) $r->amount) * 1000)])->all();
        $this->assertSame([['دخل', 'نقدي', 10000], ['دخل', 'تحويل بنكي', 28000], ['دخل', 'بطاقة', 18000], ['دخل', 'نقدي', 28000], ['دخل', 'نقدي', 8000]], $collections);
        $this->assertSame(count($collections), $collectionInserts, 'صفُّ تحصيلٍ أُدرج أكثرَ من مرّة');
        ksort($writes);
        $this->assertNotEmpty($writes);
        // وعددُ الجمل لكلّ قاعدةٍ كما كتبه main عليها: PostgreSQL تكتب في main نفسِه تحديثًا للفاتورة لا تكتبه SQLite
        $driver = DB::getDriverName();
        $stored = is_file(base_path(self::FIXTURE)) ? json_decode((string) file_get_contents(base_path(self::FIXTURE)), true) : [];
        $figures['writes'] = [$driver => $writes] + ($stored['writes'] ?? []);
        ksort($figures['writes']);

        if (getenv('FIGURES_WRITE') === '1') {
            file_put_contents(base_path(self::FIXTURE), json_encode($figures, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)."\n");
            $this->markTestIncomplete('كُتب ملفُّ الأرقام — يُكتب على main وحده');
        }
        $this->assertArrayHasKey($driver, $stored['writes'] ?? [], 'لم يُكتب على main عددُ جملِ هذه القاعدة');

        $this->assertSame(
            json_decode((string) file_get_contents(base_path(self::FIXTURE)), true),
            json_decode((string) json_encode($figures, JSON_UNESCAPED_UNICODE), true),
            'متجرٌ بلا بوتيكات تغيّر عليه رقم',
        );
    }

    /** كلُّ رقمٍ ماليّ بالبيسة، بالأسماء والأرقام لا بالمعرّفات */
    private function figures(): array
    {
        $baisa = fn ($v) => (int) round(((float) $v) * 1000);
        $bid = (int) $this->shop->id;
        $boutiqueName = fn ($id) => $id === null ? null : (string) DB::table('boutiques')->where('id', $id)->value('name');
        $productName = fn ($id) => $id === null ? null : (string) DB::table('products')->where('id', $id)->value('name');

        return [
            'journal_lines' => DB::table('journal_lines as l')->join('accounts as a', 'a.id', '=', 'l.account_id')
                ->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')->where('e.business_id', $bid)
                ->orderBy('e.id')->orderBy('l.id')
                ->get(['e.number', 'e.entry_date', 'e.source', 'e.sourceable_type', 'e.posted', 'a.code', 'l.debit', 'l.credit'])
                // والتاريخُ يومٌ: SQLite تحفظه بساعته وPostgreSQL بلا ساعة — اليومُ نفسُه
                ->map(fn ($r) => [$r->number, \Illuminate\Support\Carbon::parse($r->entry_date)->toDateString(), $r->source, class_basename((string) $r->sourceable_type), (bool) $r->posted, $r->code, $baisa($r->debit), $baisa($r->credit)])->all(),
            'stock' => DB::table('products')->where('business_id', $bid)->orderBy('name')->get(['name', 'quantity'])->map(fn ($r) => [$r->name, $baisa($r->quantity)])->all(),
            'points' => DB::table('point_transactions')->where('business_id', $bid)->orderBy('id')->get(['type', 'points', 'balance_after'])->map(fn ($r) => [$r->type, (int) $r->points, (int) $r->balance_after])->all(),
            'customer_points' => DB::table('customers')->where('business_id', $bid)->orderBy('name')->get(['name', 'points'])->map(fn ($r) => [$r->name, (int) $r->points])->all(),
            'orders' => DB::table('orders')->where('business_id', $bid)->orderBy('id')->get(['number', 'total', 'payment_method', 'payment_status', 'status'])
                ->map(fn ($r) => [$r->number, $baisa($r->total), $r->payment_method, $r->payment_status, $r->status])->all(),
            'order_items' => DB::table('order_items as i')->join('orders as o', 'o.id', '=', 'i.order_id')->where('o.business_id', $bid)->orderBy('i.id')
                ->get(['o.number', 'i.product_id', 'i.quantity', 'i.price', 'i.boutique_id', 'i.boutique_name', 'i.boutique_rate', 'i.boutique_settlement_id'])
                ->map(fn ($r) => [$r->number, $productName($r->product_id), $baisa($r->quantity), $baisa($r->price), $boutiqueName($r->boutique_id), $r->boutique_name, $r->boutique_rate === null ? null : $baisa($r->boutique_rate), $r->boutique_settlement_id !== null])->all(),
            'customer_invoices' => DB::table('customer_invoices')->where('business_id', $bid)->orderBy('id')->get(['number', 'status', 'total'])->map(fn ($r) => [$r->number, $r->status, $baisa($r->total)])->all(),
            'outstanding' => CustomerInvoice::where('business_id', $bid)->orderBy('id')->get()->map(fn ($i) => [$i->number, $baisa($i->paidTotal()), $baisa($i->outstanding())])->all(),
            'customer_payments' => DB::table('customer_payments')->where('business_id', $bid)->orderBy('id')->get(['number', 'amount', 'method', 'cancelled_at'])->map(fn ($r) => [$r->number, $baisa($r->amount), $r->method, $r->cancelled_at !== null])->all(),
            // عدا صفوف التحصيل — تُقرأ وحدَها في الاختبار بقيمها
            'transactions' => DB::table('transactions')->where('business_id', $bid)
                ->where(fn ($q) => $q->whereNull('kind')->orWhere('kind', '!=', \App\Models\Transaction::CUSTOMER_COLLECTION))
                ->orderBy('id')->get(['type', 'method', 'amount'])->map(fn ($r) => [$r->type, $r->method, $baisa($r->amount)])->all(),
            'boutique' => [
                'component_dues' => DB::table('boutique_component_dues')->where('business_id', $bid)->count(),
                'settlements' => DB::table('boutique_settlements')->where('business_id', $bid)->count(),
                'returns' => DB::table('boutique_returns')->where('business_id', $bid)->count(),
                'invoice_lines' => Schema::hasTable('boutique_invoice_lines') ? DB::table('boutique_invoice_lines')->where('business_id', $bid)->count() : 0,
                'sheet_holds' => Schema::hasTable('boutique_sheet_holds') ? DB::table('boutique_sheet_holds')->where('business_id', $bid)->count() : 0,
            ],
            'balance' => $baisa(DB::table('journal_lines as l')->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')->where('e.business_id', $bid)->sum(DB::raw('l.debit - l.credit'))),
        ];
    }
}
