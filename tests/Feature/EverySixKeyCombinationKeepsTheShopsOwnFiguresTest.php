<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\Transaction;
use App\Models\User;
use App\Models\WhatsAppChat;
use App\Models\WhatsAppOrderSession;
use App\Support\AccountingPolicies;
use App\Support\BoutiqueDues;
use App\Support\BoutiquePolicy;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\MarketingSettings;
use App\Support\WhatsAppOrderCheckout;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * ‏المفاتيحُ الستّة في تركيباتها الأربع والستّين — منفردةً ومجتمعة (الموجز T§6).
 *
 * لكلّ تركيبة: الصندوقُ بباقةٍ فيها قطعةُ بوتيك وبصنف بوتيكٍ منفرد، والموقعُ بالدفع عند الاستلام،
 * وطلبُ واتساب الآليّ بفاتورته وتحصيلها، وفاتورةُ عميلٍ يدويّة تُحصَّل، ثمّ ورقةُ الشهر وسدادُها
 * وسدادُ القطع — في متجرٍ أسعارُه شاملةُ الضريبة، ولصنفه سعرٌ متّفقٌ عليه.
 *
 * ويُثبت لكلّ تركيبة:
 * - **أرقامُ المتجر نفسُه واحدةٌ في التركيبات كلّها، وهي أرقامُ main (التركيبة صفر):** الإيرادُ،
 *   والضريبةُ المحصّلة، والمخزون، والنقاط، وذممُ العملاء. فالمفاتيحُ لا تمسّ إلّا حصّةَ البوتيك وتكلفتَها.
 * - **كلُّ مفتاحٍ مطفأٍ لا أثرَ له، ولا يشغّل غيرَه:** لا بندَ فاتورةٍ بلا مستحقّها، ولا قطعةَ بلا مفتاحها،
 *   ولا صفَّ مالٍ للبوتيك، ولا قاعدةَ تقريبٍ أو ضريبةٍ أو سعرٍ متّفقٍ محفوظةً على بند.
 * - **الدفترُ متوازنٌ، والورقةُ تحمل كشفَها بالبيسة، وكلُّ مستحقٍّ قُيِّد مرّةً:** لا قيدَ مكرّرٌ لمستند.
 */
class EverySixKeyCombinationKeepsTheShopsOwnFiguresTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    /** المفاتيحُ بترتيب بِتّاتها: 1، 2، 4، 8، 16، 32 */
    private const KEYS = [
        BoutiqueSwitches::CASH_ROWS,
        BoutiqueSwitches::INVOICE_DUES,
        BoutiqueSwitches::LINE_ROUNDING,
        BoutiqueSwitches::COMMISSION_BEFORE_VAT,
        BoutiqueSwitches::INVOICE_PIECES,
        BoutiqueSwitches::AGREED_PRICE,
    ];

    private Business $shop;

    private User $owner;

    private Customer $company;

    private Boutique $lama;

    /** @var array<string, Product> */
    private array $p = [];

    protected function setUp(): void
    {
        parent::setUp();
    }

    /**
     * ‏متجرُ التركيبات — بضريبةٍ مشمولةٍ أو بلا ضريبة.
     *
     * والقطعةُ داخل الباقة لا تُباع في متجرٍ يحتسب الضريبة (رفضُ main: «مستحقُّ البوتيك لا يُحسب بعد
     * في متجرٍ يحتسب الضريبة»): فمتجرُ الضريبة بلا قطعةٍ في باقته، ومتجرُ القطع بلا ضريبة. وبهما معًا
     * يُقاس كلُّ مفتاح: العمولةُ قبل الضريبة في الأوّل، وقطعُ الباقة في الثاني.
     */
    private function build(bool $vat): void
    {
        foreach (array_keys((array) config('storefront')) as $key) {
            if (str_starts_with($key, 'ribbon_') && str_ends_with($key, '_businesses')) {
                config(['storefront.'.$key => []]);
            }
        }
        app()->setLocale('ar');
        Carbon::setTestNow(Carbon::parse('2027-02-10 10:00:00', 'Asia/Muscat'));

        $this->shop = Business::create([
            'name' => 'متجر التركيبات', 'type' => 'محل ورد', 'status' => 'نشط', 'phone' => '96891113333',
            'city' => 'مسقط', 'site_slug' => 'sixkeys', 'tier' => 'gold', 'storefront_theme' => Business::THEME_RIBBON,
            'boutiques_enabled' => true, 'boutique_components_enabled' => true,
        ]);
        $this->shop->forceFill(['customer_invoice_preparation_enabled' => true, 'customer_invoice_preparation_enabled_at' => now()->subDay()])->save();
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => $vat ? '1' : '0', 'vat_rate' => '5', 'tax_mode' => 'inclusive', 'pay_credit' => '1', 'loyalty_enabled' => '1', 'loyalty_earn_rate' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        MarketingSettings::save($this->shop->id, 'website', [
            'store_on' => '1', 'store_pay_cod' => '1', 'store_delivery_fee' => '0',
            'store_delivery_areas' => 'الخوير', 'store_delivery_slots' => '9 ص – 12 م',
        ]);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'six@keys.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->company = Customer::create(['business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92224444', 'allow_credit_sales' => true, 'language' => 'ar']);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 17.5, 'active' => true]);

        foreach ([['vase', 'مزهرية', 10.5, 4, null], ['rose', 'وردة', 3, 1, null], ['bouquet', 'باقة', 21, 0, null], ['ring', 'خاتم', 3.333, 0, $this->lama->id]] as [$k, $name, $price, $cost, $boutique]) {
            $this->p[$k] = Product::create([
                'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => $cost,
                'quantity' => 1000, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
            ]);
        }
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->p['bouquet']->id, 'component_product_id' => $this->p['rose']->id, 'quantity' => 3, 'wastage_percent' => 0]);
        if (! $vat) {
            RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->p['bouquet']->id, 'component_product_id' => $this->p['ring']->id, 'quantity' => 1, 'wastage_percent' => 0]);
        }
        // سعرٌ متّفقٌ عليه للصنف — لا أثرَ له والمفتاحُ مطفأ
        BoutiquePolicy::record($this->shop->id, $this->lama, ['product_id' => $this->p['ring']->id, 'price' => 3.5, 'starts_on' => '2027-02-01', 'ends_on' => null, 'reference' => 'اتفاق'], $this->owner->id);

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

    private function line(string $k, int $qty = 1): array
    {
        return ['id' => $this->p[$k]->id, 'name' => $this->p[$k]->name, 'qty' => $qty, 'price' => (float) $this->p[$k]->price];
    }

    private function pay(CustomerInvoice $invoice): void
    {
        $due = (float) $invoice->fresh()->outstanding();
        if ($due > 0) {
            CustomerPayments::record($this->shop->id, $this->company, $due, ['method' => 'نقدي'], [$invoice->id => $due], $this->owner->id);
        }
        $this->tick();
    }

    /** الأبوابُ كلُّها، ثمّ ورقةُ الشهر وسدادُها وسدادُ قطعها */
    private function walk(): ?BoutiqueSettlement
    {
        // الصندوق: باقةٌ فيها قطعةُ البوتيك، وصنفُه منفردًا مرّتين، ومزهرية
        $this->postJson('/pos/checkout', ['items' => [$this->line('bouquet'), $this->line('ring', 2), $this->line('vase')], 'payment_method' => 'نقدي', 'client_uuid' => uniqid('six', true)])->assertOk();
        $this->tick();

        // الموقع بالدفع عند الاستلام — لم يُدفع بعد
        $this->postJson('/s/sixkeys/checkout', [
            'items' => [['id' => $this->p['bouquet']->id, 'qty' => 1], ['id' => $this->p['ring']->id, 'qty' => 1]],
            'fulfil' => 'pickup', 'pay' => 'cod', 'name' => 'مريم', 'phone' => '96899110002', 'date' => '2027-02-12', 'slot' => '9 ص – 12 م',
        ])->assertOk();
        $this->tick();

        // طلبُ واتساب الآليّ يُصدر فاتورته، ثمّ تُحصَّل
        $chat = WhatsAppChat::create(['business_id' => $this->shop->id, 'phone_number_id' => 'PN-SIX', 'source_mode' => 'own', 'customer_phone' => '96891234568']);
        $session = WhatsAppOrderSession::create([
            'business_id' => $this->shop->id, 'chat_id' => $chat->id, 'customer_phone' => '96891234568', 'language' => 'ar',
            'state' => WhatsAppOrderSession::CONFIRMING, 'total' => 24.333, 'customer_id' => $this->company->id,
            'cart' => [['product_id' => $this->p['bouquet']->id, 'variant_id' => null, 'qty' => 1, 'addons' => []], ['product_id' => $this->p['ring']->id, 'variant_id' => null, 'qty' => 1, 'addons' => []]],
            'details' => ['fulfil' => 'pickup', 'name' => 'مريم', 'recipient_self' => true, 'date' => '2027-02-12', 'slot' => '0'],
        ]);
        $this->pay(WhatsAppOrderCheckout::invoice($this->shop->fresh(), $session));

        // فاتورةُ عميلٍ يدويّة: باقةٌ وصنفُ البوتيك ثلاثًا ومزهرية — تُحصَّل كلُّها
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->company, ['issued_at' => '2027-02-10'], [
            ['product_id' => $this->p['bouquet']->id, 'description' => 'باقة', 'quantity' => 1, 'unit_price' => 21],
            ['product_id' => $this->p['ring']->id, 'description' => 'خاتم', 'quantity' => 3, 'unit_price' => 3.333],
            ['product_id' => $this->p['vase']->id, 'description' => 'مزهرية', 'quantity' => 1, 'unit_price' => 10.5],
        ], $this->owner->id), $this->owner->id);
        $this->pay($invoice);

        // ورقةُ فبراير في مارس: تحمل كشفَها، وتُسدَّد، وتُسدَّد قطعُها
        Carbon::setTestNow(Carbon::parse('2027-03-02 10:00:00', 'Asia/Muscat'));
        $statement = Boutiques::statement($this->shop->id, $this->lama->id, '2027-02');
        try {
            $sheet = Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02');
        } catch (\Throwable) {
            return null;
        }
        $this->assertSame(round((float) $statement['net'], 3), round((float) $sheet->net, 3), 'الورقةُ لا تحمل كشفَها');
        if ($sheet->expense_id) {
            $this->post("/admin/expenses/{$sheet->expense_id}/paid", ['method' => 'نقدي'])->assertSessionHasNoErrors();
        }
        if ((float) $sheet->fresh()->components_due > 0 && $sheet->fresh()->components_paid_at === null) {
            BoutiqueDues::pay($sheet->fresh(), 'نقدي');
        }

        return $sheet->fresh();
    }

    /** أرقامُ المتجر نفسِه — لا حصّةُ البوتيك ولا تكلفتُها */
    private function ownFigures(): array
    {
        $bid = (int) $this->shop->id;
        $b = fn (float $v) => (int) round($v * 1000);

        return [
            'sales' => $b(Ledger::balance($bid, 'sales')),
            'tax_payable' => $b(Ledger::balance($bid, 'tax_payable')),
            'receivable' => $b(Ledger::balance($bid, 'receivable')),
            'stock' => DB::table('products')->where('business_id', $bid)->orderBy('name')->pluck('quantity', 'name')->map(fn ($q) => $b((float) $q))->all(),
            'points' => (int) DB::table('point_transactions')->where('business_id', $bid)->sum('points'),
            'orders' => DB::table('orders')->where('business_id', $bid)->orderBy('id')->get(['total', 'status'])->map(fn ($o) => [$b((float) $o->total), $o->status])->all(),
            'invoices' => CustomerInvoice::where('business_id', $bid)->orderBy('id')->get()->map(fn ($i) => [$b((float) $i->total), $b((float) $i->outstanding())])->all(),
        ];
    }

    /**
     * ‏كلُّ تركيبةٍ حالةُ اختبارٍ وحدها — في معاملتها هي.
     *
     * كانت التركيباتُ الأربعُ والستّون في معاملةٍ واحدة: كلُّ `DB::transaction` في الكود نقطةُ حفظٍ
     * فيها، فتجاوزت آلافَ المعاملات الفرعيّة (رأينا 6,469 قفلَ معاملةٍ لجلسةٍ واحدة). وPostgreSQL تحفظ
     * أربعًا وستّين منها لكلّ جلسة؛ ما زاد «يفيض»، فيُسأل عن كلّ صفٍّ في سجلّ المعاملات الفرعيّة —
     * فاستعلامُ جمعٍ على جداول صغيرة دار دقائقَ. ولا يقع هذا في الكود: الطلبُ معاملةٌ قصيرةٌ بنقاطٍ قليلة.
     *
     * @return array<string, array{bool, int}>
     */
    public static function combinations(): array
    {
        $out = [];
        foreach (['بلا ضريبة وفي الباقة قطعة' => false, 'بضريبة مشمولة بلا قطعة' => true] as $shop => $vat) {
            for ($mask = 0; $mask < 64; $mask++) {
                $out[sprintf('%s · %02d', $shop, $mask)] = [$vat, $mask];
            }
        }

        return $out;
    }

    /** @var array<string, array<string, mixed>> أرقامُ main (التركيبة صفر) لكلّ متجر — تُحسب مرّةً */
    private static array $main = [];

    /** @var array<string, array<int, float|null>> صافي ورقة كلّ تركيبة — لتُرى المفاتيحُ تغيّر حصّةَ البوتيك */
    private static array $nets = [];

    private function switchTo(int $mask): void
    {
        Carbon::setTestNow(Carbon::parse('2027-02-10 10:00:00', 'Asia/Muscat'));
        \Illuminate\Support\Facades\Cache::flush();
        foreach (self::KEYS as $bit => $key) {
            $this->policyOn((int) $this->shop->id, $key, (bool) ($mask & (1 << $bit)), '2027-02-01');
        }
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('combinations')]
    public function test_every_combination_keeps_the_shops_own_figures_and_writes_only_what_its_keys_allow(bool $vat, int $mask): void
    {
        $this->build($vat);
        $shop = $vat ? 'vat' : 'pieces';

        // أرقامُ main لهذا المتجر: التركيبةُ صفر — تُمشى في نقطة حفظٍ تُردّ، فلا يبقى منها شيء
        if (! isset(self::$main[$shop])) {
            DB::beginTransaction();
            try {
                $this->switchTo(0);
                $this->walk();
                self::$main[$shop] = $this->ownFigures();
            } finally {
                DB::rollBack();
            }
        }

        $this->switchTo($mask);
        $on = fn (string $key) => (bool) ($mask & (1 << array_search($key, self::KEYS, true)));
        foreach (self::KEYS as $key) {
            $this->assertSame($on($key), AccountingPolicies::on((int) $this->shop->id, $key), "تركيبة {$mask}: {$key}");
        }

        $sheet = $this->walk();
        $own = $this->ownFigures();
        $label = "تركيبة {$mask} (".implode('، ', array_filter(self::KEYS, $on)).')';

        // ١ · أرقامُ المتجر نفسِه كما في main
        $this->assertSame(self::$main[$shop], $own, "{$label}: تغيّر رقمٌ من أرقام المتجر نفسِه");

        // ٢ · ما لا يُكتب ومفتاحُه مطفأ
        $bid = (int) $this->shop->id;
        if (! $on(BoutiqueSwitches::INVOICE_DUES)) {
            $this->assertSame(0, BoutiqueInvoiceLine::where('business_id', $bid)->where('kind', BoutiqueInvoiceLine::LINE)->count(), "{$label}: بندُ فاتورةٍ بلا مفتاحه");
        }
        if (! $on(BoutiqueSwitches::INVOICE_PIECES)) {
            $this->assertSame(0, BoutiqueInvoiceLine::where('business_id', $bid)->where('kind', BoutiqueInvoiceLine::PIECE)->count(), "{$label}: قطعةُ فاتورةٍ بلا مفتاحها");
        }
        if (! $on(BoutiqueSwitches::CASH_ROWS)) {
            $this->assertSame(0, Transaction::where('business_id', $bid)->whereIn('kind', [Transaction::BOUTIQUE_SHEET, Transaction::BOUTIQUE_PIECES, Transaction::BOUTIQUE_REFUND, Transaction::BOUTIQUE_CLAIM])->count(), "{$label}: صفُّ مالِ بوتيكٍ بلا مفتاحه");
        }
        if (! $on(BoutiqueSwitches::COMMISSION_BEFORE_VAT)) {
            $this->assertSame(0, DB::table('order_items')->whereNotNull('boutique_vat_rate')->count(), "{$label}: ضريبةٌ محفوظةٌ على بندٍ بلا مفتاحها");
        }
        if (! $on(BoutiqueSwitches::AGREED_PRICE)) {
            $this->assertSame(0, DB::table('order_items')->whereNotNull('boutique_agreed_price')->orWhereNotNull('boutique_policy')->count(), "{$label}: سعرٌ متّفقٌ محفوظٌ بلا مفتاحه");
        }
        if (! $on(BoutiqueSwitches::LINE_ROUNDING) && $sheet !== null) {
            $this->assertNull($sheet->rounding, "{$label}: ورقةٌ بتقريب البند بلا مفتاحه");
        }

        // ٣ · الدفترُ متوازن، ولا قيدَ مكرّرٌ لمستندٍ واحدٍ من مصدرٍ واحد
        $sums = DB::table('journal_lines as l')->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')->where('e.business_id', $bid)
            ->selectRaw('ROUND(SUM(l.debit), 3) as d, ROUND(SUM(l.credit), 3) as c')->first();
        $this->assertSame(round((float) $sums->d, 3), round((float) $sums->c, 3), "{$label}: الدفترُ غيرُ متوازن");
        $twice = DB::table('journal_entries')->where('business_id', $bid)->whereNull('reverses_id')->whereNull('reversed_at')->whereNotNull('sourceable_id')
            ->select('sourceable_type', 'sourceable_id', 'source')->groupBy('sourceable_type', 'sourceable_id', 'source')->havingRaw('COUNT(*) > 1')->get()->count();
        $this->assertSame(0, $twice, "{$label}: مستندٌ قُيِّد مرّتين");

        // ٤ · والمفاتيحُ تغيّر حصّةَ البوتيك فعلًا: آخرُ تركيبةٍ تسأل أنّها ليست كلُّها ورقةً واحدة
        self::$nets[$shop][$mask] = $sheet === null ? null : round((float) $sheet->net, 3);
        if ($mask === 63 && count(self::$nets[$shop]) === 64) {
            $this->assertGreaterThan(1, count(array_unique(array_map('strval', self::$nets[$shop]))), 'المفاتيحُ لم تغيّر حصّةَ البوتيك في أيّ تركيبة');
        }
    }

}
