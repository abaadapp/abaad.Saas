<?php

namespace Tests\Feature;

use App\Models\Addon;
use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\Demo;
use App\Support\InvoiceStock;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * سياسةُ المخزون مع مفاتيح البوتيك الستّة — 2⁷ = 128 تركيبة، كلٌّ في حالةٍ مستقلّة.
 *
 * سلّةٌ واحدة في كلّ تركيبة: صنفُ متجرٍ ×2 (تكلفته 4.000)، وباقةٌ فيها 3 ورود (1.000) وقطعةُ
 * بوتيك (ثمنها 10.000 وبطاقتها 1.000)، وصنفُ بوتيكٍ مفرد، وخدمة، وإضافةٌ مستقلّة تأكل صنفًا
 * (2.000). تُصدَر ثمّ تُلغى.
 *
 * ═══ الثوابت ═══
 *
 *   ١. المخزونُ مطفأ: لا حركةَ ولا قيدَ تكلفةٍ منه، مهما كانت المفاتيح الستّة.
 *   ٢. مشغّل: الرفُّ ينقص بالكمّيّة مرّةً، والدائنُ من المخزون (1400) رفُّ المتجر وحده:
 *      13.000 حين يكتب #277 مستحقَّ القطعة، و14.000 حين لا يكتبه (بطاقةُ القطعة 1.000).
 *   ٣. القطعةُ تُكلَّف مرّةً: 5100 = 1400 + مستحقُّ القطعة إن كُتب — لا البطاقةُ والمستحقُّ معًا.
 *   ٤. 2160 = ما لبنود البوتيك القائمة، كما يكتبه #271/#277 بلا مخزون.
 *   ٥. تقريرُ الربح = حركةُ 5100 للشهر، قبل الإلغاء وبعده.
 *   ٦. الإلغاءُ يعيد الرفَّ و1400 كما كانا، مرّةً.
 */
class EveryStockKeyCombinationCostsAPieceOnceTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private const KEYS = [
        InvoiceStock::KEY,
        BoutiqueSwitches::CASH_ROWS,
        BoutiqueSwitches::INVOICE_DUES,
        BoutiqueSwitches::LINE_ROUNDING,
        BoutiqueSwitches::COMMISSION_BEFORE_VAT,
        BoutiqueSwitches::INVOICE_PIECES,
        BoutiqueSwitches::AGREED_PRICE,
    ];

    /** @return array<string, array{0: int}> */
    public static function combinations(): array
    {
        $out = [];
        for ($mask = 0; $mask < 2 ** count(self::KEYS); $mask++) {
            $on = [];
            foreach (self::KEYS as $bit => $key) {
                if ($mask & (1 << $bit)) {
                    $on[] = $key;
                }
            }
            $out[$on === [] ? 'all off' : implode('+', $on)] = [$mask];
        }

        return $out;
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('combinations')]
    public function test_a_combination_moves_the_shelf_once_and_costs_a_piece_once(int $mask): void
    {
        Carbon::setTestNow('2027-02-10 10:00:00');
        app()->setLocale('ar');
        $shop = Business::create(['name' => 'متجر التركيبات', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        $bid = (int) $shop->id;
        Currency::create(['business_id' => $bid, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($bid);
        $branch = Branch::create(['business_id' => $bid, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $bid, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $bid, 'name' => 'المالك', 'email' => 'o@stock-combos.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($owner);
        $company = Customer::create(['language' => 'ar', 'business_id' => $bid, 'name' => 'شركة', 'phone' => '92222226', 'allow_credit_sales' => true]);
        $boutique = Boutique::create(['business_id' => $bid, 'name' => 'بوتيك', 'commission_rate' => 10, 'active' => true]);
        $make = fn (string $n, float $price, float $cost, ?Boutique $of = null) => Product::create(['business_id' => $bid, 'name' => $n, 'price' => $price, 'cost' => $cost, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $of?->id]);
        $vase = $make('مزهريّة', 10, 4);
        $rose = $make('وردة', 1, 1);
        $piece = $make('قطعة', 10, 1, $boutique);
        $single = $make('صنف بوتيك', 10, 1, $boutique);
        $bunch = $make('باقة', 20, 0);
        RecipeItem::create(['business_id' => $bid, 'product_id' => $bunch->id, 'component_product_id' => $rose->id, 'quantity' => 3, 'wastage_percent' => 0]);
        RecipeItem::create(['business_id' => $bid, 'product_id' => $bunch->id, 'component_product_id' => $piece->id, 'quantity' => 1, 'wastage_percent' => 0]);
        $service = $make('تغليف', 2, 0.5);
        $service->forceFill(['tracks_stock' => false])->save();
        $choc = $make('شوكولاتة', 3, 2);
        $addon = Addon::create(['business_id' => $bid, 'name' => 'شوكولاتة', 'price' => 3, 'active' => true, 'scope' => Addon::SCOPE_ALL, 'inventory_product_id' => $choc->id, 'inventory_quantity' => 1]);

        $on = [];
        foreach (self::KEYS as $bit => $key) {
            if ($mask & (1 << $bit)) {
                $on[$key] = true;
                $this->policyOn($bid, $key, true, '2027-02-01');
            }
        }
        $stock = isset($on[InvoiceStock::KEY]);
        $pieces = isset($on[BoutiqueSwitches::INVOICE_PIECES]);

        $line = fn (Product $p, float $q) => ['product_id' => $p->id, 'description' => $p->name, 'quantity' => $q, 'unit_price' => (float) $p->price];
        $this->post(route('admin.customerInvoices.store'), [
            'customer_id' => $company->id, 'payment_method' => 'آجل', 'issued_at' => '2027-02-10', 'issue' => true, 'form_token' => 'combo-'.$mask,
            'items' => [$line($vase, 2), $line($bunch, 1), $line($single, 1), $line($service, 1), ['addon_id' => $addon->id, 'description' => 'شوكولاتة', 'quantity' => 1, 'unit_price' => 3]],
        ])->assertSessionHasNoErrors();
        $invoice = CustomerInvoice::where('business_id', $bid)->firstOrFail();
        $this->assertSame(CustomerInvoice::ISSUED, $invoice->status);

        $shelf = fn () => [(float) $vase->fresh()->quantity, (float) $rose->fresh()->quantity, (float) $piece->fresh()->quantity, (float) $single->fresh()->quantity, (float) $choc->fresh()->quantity, (float) $bunch->fresh()->quantity, (float) $service->fresh()->quantity];
        $bal = fn (string $k) => round(Ledger::balance($bid, $k), 3) + 0.0;
        $out = fn () => round(-Ledger::balance($bid, 'inventory'), 3) + 0.0;
        $report = fn () => round(Demo::cogsFor($bid, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01')), 3) + 0.0;
        $liveLines = fn () => round((float) BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->whereNull('voided_at')->sum('net'), 3) + 0.0;
        $pieceDue = round((float) BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->where('kind', BoutiqueInvoiceLine::PIECE)->whereNull('voided_at')->sum('gross'), 3) + 0.0;

        // ١ و٢: الرفّ
        $this->assertSame($stock ? [98.0, 97.0, 99.0, 99.0, 99.0, 100.0, 100.0] : [100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0], $shelf(), 'الرفّ');
        $this->assertSame($stock ? 5 : 0, InventoryMovement::where('business_id', $bid)->where('source_type', InvoiceStock::SOURCE)->count());

        // ٢ و٣: رفُّ المتجر، والقطعةُ مرّةً
        $shopShelf = $stock ? ($pieces ? 13.0 : 14.0) : 0.0;
        $this->assertSame($shopShelf, $out(), 'الدائنُ من المخزون رفُّ المتجر وحده');
        $this->assertSame($pieces ? 10.0 : 0.0, $pieceDue, 'الضابط: مستحقُّ القطعة يكتبه #277 وحده');
        $this->assertSame(round($shopShelf + $pieceDue, 3), $bal('cogs'), 'التكلفةُ = رفُّ المتجر + مستحقُّ القطعة — لا البطاقةُ والمستحقُّ معًا');

        // ٤: 2160 كما يكتبه #271/#277
        $this->assertSame($liveLines(), $bal('boutique_payable'), '2160 = بنودُ البوتيك القائمة');

        // ٥: تقريرُ الربح = الدفتر
        $this->assertSame($bal('cogs'), $report(), 'تقريرُ الربح يقول ما يقوله الدفتر');

        // ٦: الإلغاء
        CustomerInvoices::cancel($invoice->fresh(), 'خطأ', $owner->id);
        CustomerInvoices::cancel($invoice->fresh(), 'مرّةً ثانية', $owner->id);
        $this->assertSame([100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0], $shelf(), 'عاد الرفُّ مرّةً');
        $this->assertSame(0.0, $out(), '1400 كما كان');
        $this->assertSame($liveLines(), $bal('boutique_payable'), '2160 بعد الإلغاء');
        $this->assertSame($bal('cogs'), $report(), 'وتقريرُ الربح بعد الإلغاء يقول ما يقوله الدفتر');

        Carbon::setTestNow();
    }
}
