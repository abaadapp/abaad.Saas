<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\JournalLine;
use App\Models\Order;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderItem;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\User;
use App\Support\Demo;
use App\Support\GoodsReceipts;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * ═══ توصيفُ عطبٍ قائم — لا حارسُ سلوكٍ مرغوب ═══
 *
 * هذا الملفّ يقيس ما يحدث **اليوم** على main ولا يقول إنّه صحيح: بعد بيع كامل
 * الكمّيّة المستلَمة يبقى في حساب المخزون (1400) فتاتُ تقريبٍ بالبيسة، موجبًا
 * أو سالبًا، لأنّ المخزون يُقيَّد مدينًا بالقيمة الفعليّة (كمّيّة الشراء ×
 * تكلفة وحدته) ويخرج دائنًا بـ «كمّيّة × بطاقة الصنف» والبطاقةُ مقرَّبةٌ
 * إلى ثلاث منازل.
 *
 * والمصدران المقيسان هنا:
 *   1. تحويلُ وحدة الشراء: `shelve` تأخذ round3(تكلفة الربطة ÷ حبّاتها).
 *   2. المتوسّطُ المرجَّح: round3 على متوسّط ما على الرفّ وما وصل —
 *      فيُعاد تسعيرُ ما على الرفّ كلِّه، والحدُّ ±0.0005 × (الرصيد + الوارد).
 *
 * والمتجرُ هنا بصنفٍ واحد، فرصيدُ 1400 هو رصيدُ الصنف وحده (لا دفترَ
 * فرعيًّا للأصناف في النظام).
 *
 * وحين يُعتمد إصلاحٌ يجعل آخرَ وحدةٍ تأخذ الباقي الفعليّ، تنقلب توقّعاتُ
 * الفتات هنا إلى 0.000 — بقرار المالك، لا بتعديلٍ صامت.
 *
 * والتطابقُ بين اللوحة (لقطات البنود، `Demo::cogsFor`) والدفتر (5100) يُحرس
 * في كلّ حالة: هو سليمٌ اليوم، وأيُّ إصلاحٍ يجب أن يُبقيه.
 */
class TheLastUnitLeavesARoundingCrumbInTheBooksTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Supplier $supplier;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'زهور الخليج', 'type' => 'محل ورود', 'status' => 'نشط']);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الفرع الرئيسي']);
        Currency::create([
            'business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني',
            'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true,
        ]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد الخليج']);
        $this->product = Product::create([
            'business_id' => $this->shop->id, 'name' => 'وردة حمراء', 'sku' => 'FLW-1',
            'price' => 5, 'cost' => 0, 'quantity' => 0, 'active' => true,
        ]);
    }

    /* ═══════════ أدوات ═══════════ */

    private function balance(string $systemKey): float
    {
        $account = Ledger::account($this->shop->id, $systemKey);

        return round(
            (float) JournalLine::where('account_id', $account->id)->sum('debit')
            - (float) JournalLine::where('account_id', $account->id)->sum('credit'),
            3,
        );
    }

    /** أمرُ شراءٍ ببندٍ واحد: `$qty` من وحدة الشراء بتكلفة `$cost`، كلُّ وحدةٍ `$per` حبّة */
    private function order(int $qty, float $cost, int $per): PurchaseOrder
    {
        $po = PurchaseOrder::create([
            'business_id' => $this->shop->id, 'branch_id' => $this->branch->id,
            'number' => 'PO-'.str_pad((string) (PurchaseOrder::count() + 1), 4, '0', STR_PAD_LEFT),
            'supplier_id' => $this->supplier->id, 'supplier_name' => $this->supplier->name,
            'status' => 'مُرسل', 'total' => $qty * $cost, 'ordered_at' => now(),
        ]);

        PurchaseOrderItem::create([
            'purchase_order_id' => $po->id, 'product_id' => $this->product->id,
            'name' => 'وردة حمراء', 'cost' => $cost, 'quantity' => $qty,
            'units_per_purchase_unit' => $per,
        ]);

        return $po->fresh('items');
    }

    private function receive(PurchaseOrder $po, int $qty): void
    {
        $item = $po->items()->first();
        GoodsReceipts::record($po, [$item->id => $qty], [], $this->owner);
        $this->approvePendingReceipts((int) $this->shop->id, $this->owner);
    }

    private function sell(int $qty): void
    {
        $this->actingAs($this->owner)->postJson('/pos/checkout', [
            'items' => [['id' => $this->product->id, 'name' => 'وردة حمراء', 'qty' => $qty, 'price' => 5]],
            'payment_method' => 'نقدي',
        ])->assertOk();
    }

    /** اللوحةُ (لقطات البنود) والدفترُ (5100) يقولان المبلغَ نفسَه */
    private function assertDashboardMatchesLedger(float $expectedCogs): void
    {
        $this->assertSame($expectedCogs, $this->balance('cogs'), 'تكلفةُ المبيعات في الدفتر');
        $this->assertSame($expectedCogs, round(Demo::cogsFor($this->shop->id, null), 3), 'تكلفةُ المبيعات على اللوحة');
    }

    /* ═══════════ الحالات ═══════════ */

    public function test_a_box_of_three_at_ten_leaves_one_baisa_on_the_shelf_after_the_last_flower(): void
    {
        $this->receive($this->order(1, 10.000, 3), 1);

        $this->assertSame(10.000, $this->balance('inventory'), 'الدفترُ يحمل ما دُفع');
        $this->assertSame(3.333, (float) $this->product->fresh()->cost, 'البطاقةُ مقرَّبة');

        // بيعٌ على دفعتين حتى آخر حبّة
        $this->sell(1);
        $this->sell(2);

        $this->assertSame(0, (int) $this->product->fresh()->quantity);
        $this->assertDashboardMatchesLedger(9.999);
        // ⚠ العطب: الرفُّ فارغٌ والدفترُ يقول بقي فيه بيسة
        $this->assertSame(0.001, $this->balance('inventory'));
        $this->assertSame(Order::count(), 2);
    }

    public function test_a_partial_receipt_repeats_the_crumb_for_each_box(): void
    {
        $po = $this->order(2, 10.000, 3);

        $this->receive($po, 1);
        $this->sell(3);
        $this->receive($po, 1);
        $this->sell(3);

        $this->assertSame(0, (int) $this->product->fresh()->quantity);
        $this->assertSame(20.000, round($this->balance('inventory') + $this->balance('cogs'), 3), 'ما دخل = ما خرج + ما بقي');
        $this->assertDashboardMatchesLedger(19.998);
        $this->assertSame(0.002, $this->balance('inventory'));
    }

    public function test_the_weighted_average_reprices_what_is_already_on_the_shelf(): void
    {
        // حبّةٌ بدينار، ثمّ حبّتان بـ1.001 ⇒ المتوسّط 1.000666… ⇒ البطاقة 1.001
        $this->receive($this->order(1, 1.000, 1), 1);
        $this->receive($this->order(2, 1.001, 1), 2);

        $this->assertSame(3.002, $this->balance('inventory'));
        $this->assertSame(1.001, (float) $this->product->fresh()->cost);

        $this->sell(3);

        $this->assertDashboardMatchesLedger(3.003);
        // ⚠ العطب بالاتّجاه الآخر: خرج من المخزون أكثرُ ممّا دخل — رصيدٌ دائنٌ لأصل
        $this->assertSame(-0.001, $this->balance('inventory'));
    }

    public function test_a_receipt_that_divides_evenly_leaves_nothing_control(): void
    {
        // ضابطٌ: ربطةٌ بتسعة لثلاث حبّات ⇒ 3.000 بلا تقريب ⇒ لا فتات
        $this->receive($this->order(1, 9.000, 3), 1);
        $this->sell(3);

        $this->assertDashboardMatchesLedger(9.000);
        $this->assertSame(0.0, $this->balance('inventory'));
    }
}
