<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\OrderItemAddon;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use App\Support\Receivables;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\TestCase;

/**
 * طلبٌ صدرت له فاتورةُ عميلٍ لا يُنقص بندُه ولا إضافتُه في يوم بيعه (`OrderCorrection::assertNotBilled`).
 *
 * ═══ ما كان ═══
 *
 * الإضافةُ والاستبدالُ يُردّان على طلبٍ صدرت فاتورتُه، والإنقاصُ يمرّ: طلبٌ بـ٨٤
 * على فاتورةٍ بـ١٣٦٫٥ يُنقص إلى ٢١ — فيعكس الدفترُ ٦٣ من الإيراد والضريبة والنقاط،
 * ويعود الرفّ، والفاتورةُ تطالب بـ١٣٦٫٥ كما كانت. فلا تطابق الذممُ الدفترَ، وإشعارُ
 * إرجاعٍ بعده عن البضاعة نفسها يُنقص الإيرادَ مرّةً ثانية.
 *
 * ═══ ما يُحرس ═══
 *
 *   - الإنقاصُ والحذفُ وإنقاصُ الإضافة على طلبٍ مفوتَر يُردّ برسالةٍ تدلّ على الإشعار —
 *     من الخدمة ومن الشاشة — ولا يتحرّك مالٌ ولا مخزونٌ ولا نقاط.
 *   - وطلبٌ لم يُفوتَر يُصحَّح كما كان، وطلبٌ أُلغيت فاتورتُه يعود يُصحَّح.
 */
class ABilledOrderIsNotShrunkBehindItsInvoiceTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Customer $company;

    private Product $roses;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        $this->shop = Business::create(['name' => 'زهور الفاتورة', 'type' => 'عام', 'status' => 'نشط', 'order_notes_and_edits_enabled' => true]);
        Currency::create([
            'business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني',
            'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true,
        ]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '1']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_rate', 'value' => '5']);

        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'مالك الفاتورة', 'email' => 'owner@billed.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->roses = Product::create([
            'business_id' => $this->shop->id, 'name' => 'باقة ورد',
            'price' => 10, 'cost' => 4, 'quantity' => 500, 'active' => true,
        ]);
        $this->company = Customer::create([
            'language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة الفاتورة',
            'allow_credit_sales' => true, 'monthly_billing' => true, 'payment_terms_days' => 30,
        ]);
        $this->actingAs($this->owner);
    }

    private function sell(int $qty): Order
    {
        $this->postJson('/pos/checkout', [
            'items' => [['id' => $this->roses->id, 'name' => 'باقة ورد', 'qty' => $qty, 'price' => 10]],
            'payment_method' => 'نقدي',
            'credit' => true,
            'customer_id' => $this->company->id,
        ])->assertOk();

        return Order::latest('id')->first();
    }

    /** @return array{0: CustomerInvoice, 1: Order, 2: Order} */
    private function billed(): array
    {
        $a = $this->sell(8);
        $b = $this->sell(5);

        return [CustomerInvoices::consolidate($this->company, [$a->id, $b->id], [], $this->owner->id), $a->fresh(), $b->fresh()];
    }

    /** المالُ والمخزونُ والنقاطُ وما على الفاتورة — بالبيسة */
    private function books(?CustomerInvoice $invoice = null): array
    {
        return [
            'owed' => $invoice?->fresh()->outstanding(),
            'receivable' => round(Ledger::balance($this->shop->id, 'receivable'), 3),
            'sales' => round(Ledger::balance($this->shop->id, 'sales'), 3),
            'tax_payable' => round(Ledger::balance($this->shop->id, 'tax_payable'), 3),
            'journal' => DB::table('journal_entries')->where('business_id', $this->shop->id)->count(),
            'stock' => (int) $this->roses->fresh()->quantity,
            'movements' => DB::table('inventory_movements')->where('business_id', $this->shop->id)->count(),
            'points' => [(int) DB::table('customers')->where('id', $this->company->id)->value('points'), DB::table('point_transactions')->where('business_id', $this->shop->id)->count()],
            'lines' => DB::table('order_items')->orderBy('id')->get(['quantity', 'total'])->map(fn ($r) => (array) $r)->all(),
            'addons' => DB::table('order_item_addons')->orderBy('id')->get(['quantity', 'total'])->map(fn ($r) => (array) $r)->all(),
            'orders' => Order::where('business_id', $this->shop->id)->orderBy('id')->get(['total', 'tax', 'status'])->toArray(),
            'edits' => DB::table('order_edits')->count(),
        ];
    }

    private function refusal(callable $edit): ?string
    {
        try {
            $edit();

            return null;
        } catch (RuntimeException $e) {
            return $e->getMessage();
        }
    }

    public function test_a_billed_order_line_is_not_cut_or_removed_and_nothing_moves(): void
    {
        [$invoice, $a] = $this->billed();
        $before = $this->books($invoice);
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced']);

        foreach ([2, 0] as $qty) {
            $why = $this->refusal(fn () => OrderCorrection::setQuantity($a->fresh(), $a->items()->first(), $qty, 'الزبون أعاد باقات'));
            $this->assertNotNull($why, 'أُنقص بندُ طلبٍ مفوتَر إلى '.$qty);
            $this->assertStringContainsString('إشعار دائن', $why);
        }

        // ومن الشاشة: الرسالةُ نفسُها على الحقل، ولا يُكتب شيء
        $this->put('/admin/orders/'.$a->number.'/items/'.$a->items()->first()->id, ['quantity' => 2, 'reason' => 'الزبون أعاد باقات'])
            ->assertSessionHasErrors(['quantity' => __('صدرت لهذا الطلب فاتورة عميل — صحّحها بإشعار دائن لا بتعديل البنود.')]);

        $this->assertSame($before, $this->books($invoice), 'تحرّك مالٌ أو مخزونٌ أو نقاطٌ برفض');
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced'], 'الذممُ لا تطابق الدفتر');
    }

    public function test_a_billed_order_addon_is_not_cut_and_nothing_moves(): void
    {
        [$invoice, $a] = $this->billed();
        $addon = OrderItemAddon::create([
            'order_item_id' => $a->items()->first()->id, 'name' => 'شوكولاتة',
            'quantity' => 3, 'unit_price' => 3, 'total' => 9,
        ]);
        $before = $this->books($invoice);

        $why = $this->refusal(fn () => OrderCorrection::setAddonQuantity($a->fresh('items'), $addon->fresh(), 1, 'اكتفى بواحدة'));
        $this->assertNotNull($why, 'أُنقصت إضافةُ طلبٍ مفوتَر');
        $this->assertStringContainsString('إشعار دائن', $why);
        $this->assertSame($before, $this->books($invoice));
    }

    public function test_an_unbilled_order_is_still_corrected_on_its_day_and_a_cancelled_invoice_frees_its_order(): void
    {
        // لم يُفوتَر: يُصحَّح كما كان
        $loose = $this->sell(4);
        $this->assertNull($this->refusal(fn () => OrderCorrection::setQuantity($loose->fresh(), $loose->items()->first(), 3, 'خطأ إدخال')));
        $this->assertSame(3, (int) $loose->items()->first()->quantity);

        // وفاتورةٌ أُلغيت تُعيد طلبَها إلى ما كان
        [$invoice, $a] = $this->billed();
        $invoice->forceFill(['status' => CustomerInvoice::CANCELLED])->save();
        $this->assertNull($this->refusal(fn () => OrderCorrection::setQuantity($a->fresh(), $a->items()->first(), 7, 'خطأ إدخال')));
        $this->assertSame(7, (int) $a->items()->first()->quantity);
    }
}
