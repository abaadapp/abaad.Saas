<?php

namespace Tests\Feature;

use App\Models\Addon;
use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Coupon;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueDues;
use App\Support\Boutiques;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\DataProvider;
use App\Support\BoutiqueSwitches;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * قسمُ المبيعات بقاعدةٍ واحدة على البند (القرار 2 «ب»، مشغّلٌ لهذا المتجر): الصفُّ والملخّصُ والتقريرُ والورقة رقمٌ واحد.
 *
 * وهي الحالاتُ التي كتبها #272 في `ABoutiqueSalesAreReadInvoiceByInvoiceTest`، نُقلت إلى هنا: ذاك من main يبقى
 * كما هو والتقريبُ مطفأ — بمطابقته (0.875 مقابل 0.874) وورقته بالكسر العائم (10000.201).
 */
class ABoutiqueSaleIsReadByLineTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Boutique $lama;

    private Boutique $reem;

    private Product $silver;

    private Product $perfume;

    private Product $set;

    private Product $duo;

    private Product $plain;

    private Addon $silverAddon;

    private const PERIOD = '2027-02';

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->app->setLocale('ar');

        // قوائمُ المتاجر في الإعدادات بمعرّفاتها — لا يصير متجرُ الاختبار «سعود» بتسلسل PostgreSQL
        foreach (array_keys((array) config('storefront')) as $key) {
            if (str_starts_with($key, 'ribbon_') && str_ends_with($key, '_businesses')) {
                config(['storefront.'.$key => []]);
            }
        }

        [$this->shop, $this->owner] = $this->shopWith('RIBBON', 'saud@abaad.om');

        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->reem = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك ريم', 'commission_rate' => 10, 'active' => true]);

        $this->silver = $this->product('قطعة فضّة', 6, boutique: $this->lama->id, qty: 50);
        $this->perfume = $this->product('عطر صغير', 12, boutique: $this->reem->id, qty: 50);

        // طقمُ سعود بعشرين، فيه قطعةُ فضّةٍ من لمى بستّة — مثالُ صاحب المتجر نفسُه
        $this->set = $this->product('طقم الفضّة', 20);
        $this->recipe($this->set, $this->silver, 1);

        $this->duo = $this->product('طقم البوتيكين', 30);
        $this->recipe($this->duo, $this->silver, 1);
        $this->recipe($this->duo, $this->perfume, 1);

        $this->plain = $this->product('باقة بسيطة', 20);

        $this->silverAddon = Addon::create([
            'business_id' => $this->shop->id, 'name' => 'فضّة اختياريّة', 'price' => 6,
            'active' => true, 'scope' => Addon::SCOPE_ALL,
            'inventory_product_id' => $this->silver->id, 'inventory_quantity' => 1,
        ]);
        // القرار 2 «ب» مشغّلٌ لهذا المتجر — والمطفأُ (main) يحرسه الصنفُ الأصل
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::LINE_ROUNDING);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══════════ أدوات ═══════════ */

    private function shopWith(string $name, string $email): array
    {
        $shop = Business::create([
            'name' => $name, 'type' => 'محل ورد', 'status' => 'نشط', 'tier' => 'gold',
            'boutiques_enabled' => true, 'boutique_components_enabled' => true,
        ]);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Branch::create(['business_id' => $shop->id, 'name' => 'الخوير']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'مالك '.$name, 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        return [$shop, $owner];
    }

    private function product(string $name, float $price, ?int $boutique = null, int $qty = 100, ?Business $shop = null): Product
    {
        return Product::create([
            'business_id' => ($shop ?? $this->shop)->id, 'name' => $name, 'price' => $price, 'cost' => 1,
            'quantity' => $qty, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
        ]);
    }

    private function recipe(Product $of, Product $component, float $qty): RecipeItem
    {
        return RecipeItem::create([
            'business_id' => $of->business_id, 'product_id' => $of->id,
            'component_product_id' => $component->id, 'quantity' => $qty, 'wastage_percent' => 0,
        ]);
    }

    private function line(Product $p, int $qty = 1, int $addonQty = 0): array
    {
        $line = ['id' => $p->id, 'name' => $p->name, 'qty' => $qty, 'price' => (float) $p->price];
        if ($addonQty > 0) {
            $line['addons'] = [['addon_id' => $this->silverAddon->id, 'qty' => $addonQty]];
        }

        return $line;
    }

    private function sell(array $lines, array $extra = [], ?User $as = null): Order
    {
        $as ??= $this->owner;
        $this->actingAs($as)->postJson('/pos/checkout', [
            'items' => $lines, 'payment_method' => 'نقدي', 'client_uuid' => uniqid('b', true), ...$extra,
        ])->assertOk();

        return Order::where('business_id', $as->business_id)->orderByDesc('id')->firstOrFail();
    }

    private function rows(array $params = [], ?User $as = null): array
    {
        return $this->actingAs($as ?? $this->owner)
            ->getJson(route('admin.boutiques.sales', ['period' => self::PERIOD, ...$params]))
            ->assertOk()->json();
    }

    private function summary(array $params = [], ?User $as = null): array
    {
        return $this->actingAs($as ?? $this->owner)
            ->getJson(route('admin.boutiques.sales.summary', ['period' => self::PERIOD, ...$params]))
            ->assertOk()->json();
    }

    private function invoice(Order $order, ?User $as = null): array
    {
        return $this->actingAs($as ?? $this->owner)
            ->getJson(route('admin.boutiques.sales.order', $order->id))->assertOk()->json();
    }

    /* ═══════════ ١ · المنفرد ═══════════ */

    
    /* ═══════════ ٢ · القطعة داخل منتج المتجر ═══════════ */

    
    
    
    
    
    
    
    
    /* ═══════════ ٣ · اللقطة ═══════════ */

    
    /* ═══════════ ٤ · الخصم والضريبة ═══════════ */

    
    public static function taxModes(): array
    {
        return [
            'غير شاملة' => ['exclusive', null],
            'شاملة' => ['inclusive', null],
            'صنفٌ معفى' => ['exclusive', 0.0],
        ];
    }

    #[DataProvider('taxModes')]
    
    
    public static function addedOrInside(): array
    {
        return ['ضريبةٌ مضافة' => ['exclusive', 'added'], 'ضريبةٌ ضمن الأسعار' => ['inclusive', 'inside']];
    }

    #[DataProvider('addedOrInside')]
    
    /* ═══════════ ٥ · الإلغاء والإرجاع ═══════════ */

    
    
    
    
    
    /* ═══════════ ٦ · التسوية والسداد والمرتجع بعدها ═══════════ */

    
    
    /* ═══════════ ٧ · الشبكة والمعلّقة والفواتير القديمة ═══════════ */

    
    
    /* ═══════════ ٨ · التقريب ═══════════ */

    
    
    
    /* ═══════════ ٩ · المرشّحات ═══════════ */

    
    /* ═══════════ ١٠ · العزل والصلاحيّة ═══════════ */

    
    
    
    /** @return list<string> */
    private function doors(Order $order): array
    {
        return [
            route('admin.boutiques.sales', ['period' => self::PERIOD]),
            route('admin.boutiques.sales.summary', ['period' => self::PERIOD]),
            route('admin.boutiques.sales.order', $order->id),
        ];
    }

    /* ═══════════ ١١ · قراءةٌ لا كتابة ═══════════ */

    
    
    /* ═══════════ ١٢ · الأداء ═══════════ */

public function test_rounding_is_one_rule_in_whole_baisa_for_the_rows_the_summary_the_report_and_the_sheet(): void
    {
        $this->lama->update(['commission_rate' => 12.5]);
        $odd = $this->product('قطعة كسريّة', 0.333, boutique: $this->lama->id);
        foreach (range(1, 7) as $_) {
            $this->sell([$this->line($odd, 3)]);
        }

        $rows = collect($this->rows()['rows']);
        $this->assertCount(7, $rows);
        foreach ($rows as $r) {
            $this->assertEquals(0.999, $r['amount']);
            $this->assertEquals(0.125, $r['commission'], '٠٫١٢٤٨٧٥ ← أقربُ بيسة');
            $this->assertEquals(0.874, $r['net']);
        }

        $s = $this->summary();
        $this->assertEquals(6.993, $s['standalone']['gross']);
        $this->assertEquals(0.875, $s['standalone']['commission'], 'الملخّصُ جمعُ عمولات البنود نفسِها — لا قاعدةٌ ثانية');
        $this->assertEquals(6.118, $s['standalone']['net']);
        $this->assertEquals(round($rows->sum('commission'), 3), $s['standalone']['commission']);

        // والتقريرُ والكشفُ والورقةُ والدفترُ رقمُها هو — لا فرقَ يُعرض لأنّه لا فرق
        $this->assertEquals([0.875, 6.118], [($t = Boutiques::soldTotals($this->shop->id, $this->lama))['commission'], $t['net']]);
        $this->assertEquals([0.875, 6.118], [($st = Boutiques::statement($this->shop->id, $this->lama->id, self::PERIOD))['commission'], $st['net']]);
        $sheet = Boutiques::settle($this->shop->fresh(), $this->lama, self::PERIOD);
        $this->assertEquals([0.875, 6.118, 6.118], [(float) $sheet->commission, (float) $sheet->net, Ledger::balance($this->shop->id, 'boutique_payable')]);
        $this->assertEquals(['count' => 0, 'difference' => 0.0], $this->summary()['old_sheets']);
    }

/** وورقةٌ صدرت قبل توحيد القاعدة تبقى كما صدرت — وفرقُها عن بنودها يُقال */
    public function test_a_sheet_issued_before_the_one_rule_keeps_its_number_and_its_difference_is_said(): void
    {
        $this->lama->update(['commission_rate' => 12.5]);
        $odd = $this->product('قطعة كسريّة', 0.333, boutique: $this->lama->id);
        foreach (range(1, 7) as $_) {
            $this->sell([$this->line($odd, 3)]);
        }
        $sheet = Boutiques::settle($this->shop->fresh(), $this->lama, self::PERIOD);
        \Illuminate\Support\Facades\DB::table('boutique_settlements')->where('id', $sheet->id)->update(['rounding' => null, 'commission' => 0.874, 'net' => 6.119]);

        $this->assertEquals(['count' => 1, 'difference' => 0.001], $this->summary()['old_sheets']);
        $this->assertEquals(6.119, $this->summary()['settlement']['issued']);
    }

public function test_half_a_baisa_rounds_up_without_floating_point_in_the_sheet_too(): void
    {
        $this->lama->update(['commission_rate' => 12.5]);
        $half = $this->product('نصف بيسة', 0.004, boutique: $this->lama->id);
        $a = $this->product('قطعة ١٫٠٠٥', 1.005, boutique: $this->reem->id);
        $b = $this->product('قطعة ١٫٠١٥', 1.015, boutique: $this->reem->id);
        $big = $this->product('قطعة كبيرة', 99999.999, boutique: $this->reem->id);
        $this->sell([$this->line($half), $this->line($a), $this->line($b), $this->line($big)]);

        $rows = collect($this->rows()['rows'])->keyBy('product');
        $this->assertEquals(0.001, $rows['نصف بيسة']['commission'], '٠٫٠٠٠٥ تمامًا ← نصفٌ إلى أعلى');
        $this->assertEquals(0.003, $rows['نصف بيسة']['net']);
        $this->assertEquals(0.101, $rows['قطعة ١٫٠٠٥']['commission'], '٠٫١٠٠٥ تمامًا — لا ٠٫١٠٠٤٩٩… العائمة');
        $this->assertEquals(0.904, $rows['قطعة ١٫٠٠٥']['net']);
        $this->assertEquals(0.102, $rows['قطعة ١٫٠١٥']['commission']);
        $this->assertEquals(10000.0, $rows['قطعة كبيرة']['commission'], '٩٩٩٩٫٩٩٩٩ ← ١٠٠٠٠');
        $this->assertEquals(89999.999, $rows['قطعة كبيرة']['net']);

        $reem = $this->summary(['boutique' => (string) $this->reem->id]);
        $this->assertEquals(10000.203, $reem['standalone']['commission'], '٠٫١٠١ + ٠٫١٠٢ + ١٠٠٠٠');
        $this->assertEquals(round(1.005 + 1.015 + 99999.999 - 10000.203, 3), $reem['standalone']['net']);

        // وورقةُ التسوية بالبيسة نفسِها — كانت بالكسر العائم ٠٫١٠٠ و٠٫١٠١ فتزيد البوتيكَ بيستين
        $sheet = Boutiques::statement($this->shop->id, $this->reem->id, self::PERIOD);
        $this->assertEquals(10000.203, $sheet['commission']);
        $this->assertEquals($reem['standalone']['net'], $sheet['net']);

        // والفاتورةُ: الأنصبةُ بالبيسة تجمع إلى البنود بلا كسر
        $inv = $this->invoice(Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail());
        $owed = collect($inv['shares']['boutiques'])->sum(fn ($p) => (int) round($p['owed'] * 1000));
        $this->assertSame((int) round($inv['shares']['lines_total'] * 1000), $owed + (int) round($inv['shares']['shop'] * 1000));
        $this->assertEquals(0.001 + 0.101 + 0.102 + 10000.0, $inv['totals']['commission']);
        $this->assertTrue($inv['shares']['reconciles']);
    }
}
