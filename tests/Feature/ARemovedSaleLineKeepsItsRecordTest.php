<?php

namespace Tests\Feature;

use App\Models\Addon;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Order;
use App\Models\OrderEdit;
use App\Models\OrderItem;
use App\Models\OrderItemAddon;
use App\Models\OrderLineRemoval;
use App\Models\OrderLineRemovalLink;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use App\Support\OrderLineRemovals;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\TestCase;

/**
 * ‏البندُ الذي يُصحَّح إلى صفر يُحذف كما كان — وسجلُّه يبقى (موجز المالك V §2).
 *
 * كان الحذفُ يمحو إضافاتِ البند وموادَّ باقته بالتتابع، ويُفرّغ ربطَ مستحقّ البوتيك
 * وسطرِ فاتورة العميل والتقييم به — فلا يُعرف بعدها عن أيّ بندٍ كُتبت. والحذفُ باقٍ
 * كما هو (فلا قارئَ لـ`order_items` يتغيّر)، ويُكتب قبله سجلٌّ لا يُعدَّل ولا يُحذف:
 * الصفُّ كاملًا، وما مُحي معه، وكلُّ صفٍّ كان يشير إليه، وأثرُ التصحيح الذي أزاله.
 *
 * انظر `App\Support\OrderLineRemovals` ودراسة `round16/zero-line/STUDY.md`.
 */
class ARemovedSaleLineKeepsItsRecordTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Product $rose;

    private Product $vase;

    private Product $chocolateStock;

    private Addon $chocolate;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create(['name' => 'متجر السجلّ', 'type' => 'محل ورد', 'status' => 'نشط']);
        $this->shop->forceFill(['order_notes_and_edits_enabled' => true])->save();
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'removed-line@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->actingAs($this->owner);

        $this->rose = $this->product('وردة', 10, 4);
        $this->vase = $this->product('مزهرية', 7, 3);
        $this->chocolateStock = $this->product('شوكولاتة (مخزون)', 4, 1.5);
        $this->chocolate = Addon::create([
            'business_id' => $this->shop->id, 'name' => 'شوكولاتة', 'price' => 4,
            'active' => true, 'inventory_product_id' => $this->chocolateStock->id,
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, float $cost): Product
    {
        $product = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => $cost,
            'quantity' => 50, 'alert_qty' => 1, 'active' => true,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $product->id, 'quantity' => 50]);

        return $product;
    }

    /** بيعةٌ بوردتين عليهما شوكولاتة ×2، ومزهريةٍ واحدة */
    private function sale(): Order
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [
                ['id' => $this->rose->id, 'name' => 'وردة', 'qty' => 2, 'price' => 10, 'addons' => [['addon_id' => $this->chocolate->id, 'qty' => 2]]],
                ['id' => $this->vase->id, 'name' => 'مزهرية', 'qty' => 1, 'price' => 7],
            ],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('zero', true),
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function line(Order $order, Product $product): OrderItem
    {
        return OrderItem::where('order_id', $order->id)->where('product_id', $product->id)->firstOrFail();
    }

    /**
     * يزرع صفًّا في كلّ جدولٍ يشير إلى البند (`POINTERS`) — وما يُمحى معه بالتتابع.
     *
     * @return array<string, int> [الجدول.العمود => رقم الصفّ المزروع]
     */
    private function plantPointersTo(Order $order, OrderItem $item): array
    {
        $now = now();
        $planted = [];

        $planted['order_item_components.order_item_id'] = DB::table('order_item_components')->insertGetId([
            'order_item_id' => $item->id, 'product_id' => $this->rose->id, 'name' => 'ساق وردة', 'kind' => 'flower',
            'quantity' => 3, 'unit_cost' => 0.5, 'total_cost' => 1.5, 'restockable' => true, 'created_at' => $now, 'updated_at' => $now,
        ]);
        $planted['reviews.order_item_id'] = DB::table('reviews')->insertGetId(array_filter([
            'business_id' => $this->shop->id, 'order_id' => $order->id, 'order_item_id' => $item->id,
            'rating' => 5, 'created_at' => $now, 'updated_at' => $now,
        ] + $this->requiredDefaults('reviews'), fn ($v) => $v !== null));
        $planted['boutique_returns.order_item_id'] = DB::table('boutique_returns')->insertGetId([
            'business_id' => $this->shop->id, 'boutique_id' => $this->boutiqueId(), 'boutique_settlement_id' => $this->sheetId(),
            'order_id' => $order->id, 'order_item_id' => $item->id, 'source' => 'correction', 'name' => 'قطعة',
            'rate' => 20, 'unit_price' => 10, 'quantity' => 1, 'gross' => 10, 'amount' => 8,
            'returned_at' => $now, 'condition' => 'sound', 'status' => 'pending', 'created_at' => $now, 'updated_at' => $now,
        ]);
        $planted['boutique_component_dues.order_item_id'] = $this->due($order, $item->id, null);
        $addon = (int) OrderItemAddon::where('order_item_id', $item->id)->value('id');
        if ($addon) {
            $planted['boutique_component_dues.order_item_addon_id'] = $this->due($order, null, $addon);
        }
        $planted['customer_invoice_items.order_item_id'] = $this->invoiceItem($item);

        return $planted;
    }

    /** @return array<string, mixed> */
    private function requiredDefaults(string $table): array
    {
        $out = [];
        foreach (DB::getSchemaBuilder()->getColumns($table) as $col) {
            if (! $col['nullable'] && $col['default'] === null && ! $col['auto_increment'] && ! in_array($col['name'], ['id', 'business_id', 'order_id', 'order_item_id', 'rating', 'created_at', 'updated_at'], true)) {
                $out[$col['name']] = str_contains($col['type_name'], 'int') || str_contains($col['type_name'], 'numeric') || str_contains($col['type_name'], 'decimal') ? 0 : 'x';
            }
        }

        return $out;
    }

    private function boutiqueId(): int
    {
        return (int) (DB::table('boutiques')->where('business_id', $this->shop->id)->value('id')
            ?? DB::table('boutiques')->insertGetId(['business_id' => $this->shop->id, 'name' => 'بوتيك', 'commission_rate' => 20, 'active' => true, 'created_at' => now(), 'updated_at' => now()]));
    }

    private function sheetId(): int
    {
        return (int) (DB::table('boutique_settlements')->where('business_id', $this->shop->id)->value('id')
            ?? DB::table('boutique_settlements')->insertGetId(array_filter([
                'business_id' => $this->shop->id, 'boutique_id' => $this->boutiqueId(), 'created_at' => now(), 'updated_at' => now(),
            ] + $this->requiredDefaults('boutique_settlements'), fn ($v) => $v !== null)));
    }

    private function due(Order $order, ?int $itemId, ?int $addonId): int
    {
        return DB::table('boutique_component_dues')->insertGetId([
            'business_id' => $this->shop->id, 'order_id' => $order->id, 'order_item_id' => $itemId, 'order_item_addon_id' => $addonId,
            'boutique_id' => $this->boutiqueId(),
            'source' => 'addon', 'product_id' => $this->chocolateStock->id, 'product_name' => 'شوكولاتة',
            'unit_price' => 4, 'unit_quantity' => 1, 'quantity' => 1, 'amount' => 3.2, 'occurred_at' => now(),
            'kind' => 'due', 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    private function invoiceItem(OrderItem $item): int
    {
        $customer = DB::table('customers')->insertGetId(['business_id' => $this->shop->id, 'name' => 'زبون', 'phone' => '9'.random_int(1000000, 9999999), 'created_at' => now(), 'updated_at' => now()]);
        $invoice = DB::table('customer_invoices')->insertGetId(array_filter([
            'business_id' => $this->shop->id, 'customer_id' => $customer, 'number' => 'INV-T-'.$item->id, 'status' => 'draft',
            'created_at' => now(), 'updated_at' => now(),
        ] + $this->requiredDefaults('customer_invoices'), fn ($v) => $v !== null));

        return DB::table('customer_invoice_items')->insertGetId([
            'customer_invoice_id' => $invoice, 'product_id' => $item->product_id, 'order_item_id' => $item->id,
            'description' => $item->name, 'quantity' => 1, 'unit_price' => 10, 'discount' => 0, 'tax_rate' => 0,
            'tax_amount' => 0, 'line_total' => 10, 'sort_order' => 0, 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    /* ═══════════ البند إلى صفر ═══════════ */

    public function test_a_line_corrected_to_zero_is_deleted_as_before_and_leaves_its_whole_record(): void
    {
        $order = $this->sale();
        $rose = $this->line($order, $this->rose);
        $planted = $this->plantPointersTo($order, $rose);
        $rowBefore = (array) DB::table('order_items')->where('id', $rose->id)->first();
        $addonsBefore = DB::table('order_item_addons')->where('order_item_id', $rose->id)->orderBy('id')->get()->map(fn ($r) => (array) $r)->all();
        $componentsBefore = DB::table('order_item_components')->where('order_item_id', $rose->id)->orderBy('id')->get()->map(fn ($r) => (array) $r)->all();
        $this->assertCount(1, $addonsBefore);

        $edit = OrderCorrection::setQuantity($order->fresh(), $rose, 0, 'أعاد الوردتين', 'refunded', 'نقدي');

        // ‏الحذفُ كما كان: البندُ وإضافاتُه وموادُّه ذهبت، والمشيرون فُرِّغ ربطُهم
        $this->assertNull(DB::table('order_items')->where('id', $rose->id)->first());
        $this->assertSame(0, DB::table('order_item_addons')->where('order_item_id', $rose->id)->count());
        $this->assertSame(0, DB::table('order_item_components')->where('order_item_id', $rose->id)->count());
        foreach (['reviews', 'customer_invoice_items'] as $table) {
            $this->assertNull(DB::table($table)->where('id', $planted[$table.'.order_item_id'])->value('order_item_id'), "{$table}: لم يُفرَّغ كما كان");
        }
        $this->assertNull(DB::table('boutique_component_dues')->where('id', $planted['boutique_component_dues.order_item_id'])->value('order_item_id'));
        $this->assertNull(DB::table('boutique_component_dues')->where('id', $planted['boutique_component_dues.order_item_addon_id'])->value('order_item_addon_id'));
        $this->assertSame(0, (int) $edit->qty_after);
        $this->assertNull($edit->order_item_id, 'أثرُ الصفر يُكتب بلا بندٍ كما كان');

        // ‏والسجلّ: صفٌّ واحد، مربوطٌ بأثره، يحمل الصفَّ كاملًا وما مُحي معه
        $removal = OrderLineRemovals::forEdit($edit);
        $this->assertNotNull($removal);
        $this->assertSame(1, OrderLineRemoval::where('business_id', $this->shop->id)->count());
        $this->assertSame(OrderLineRemoval::LINE, $removal->kind);
        $this->assertSame(['order_items', $rose->id, $order->id], [$removal->removed_table, (int) $removal->removed_id, (int) $removal->order_id]);
        $this->assertSame('أعاد الوردتين', $removal->reason);
        $this->assertSame((int) $this->owner->id, (int) $removal->user_id);
        $this->assertEquals(json_decode(json_encode($rowBefore), true), $removal->snapshot['row'], 'اللقطةُ ليست الصفَّ كما كان لحظةَ حذفه');
        $this->assertSame(2, (int) $removal->snapshot['row']['quantity'], 'اللقطةُ تحمل ما بيع لا الصفر');
        $this->assertEquals(json_decode(json_encode($addonsBefore), true), $removal->snapshot['children']['order_item_addons']);
        $this->assertEquals(json_decode(json_encode($componentsBefore), true), $removal->snapshot['children']['order_item_components']);

        // ‏وكلُّ صفٍّ كان يشير إليه يُعرف منه السجلّ — ولا رابطَ لغيره
        foreach ($planted as $pointer => $rowId) {
            [$table, $column] = explode('.', $pointer);
            if (in_array($table, ['order_item_components'], true)) {
                continue; // مُحي معه، وصفُّه كاملٌ في اللقطة
            }
            $this->assertSame($removal->id, OrderLineRemovals::forRow($this->shop->id, $table, $rowId)?->id, "{$pointer}: لا يُعرف منه البندُ المُزال");
            $this->assertTrue($removal->links()->where('table_name', $table)->where('column_name', $column)->where('row_id', $rowId)->exists(), "{$pointer}: رابطٌ ناقص");
        }
        // ‏وصفوفُ العكس التي كتبها التصحيحُ نفسُه قبل الحذف تُعرف منه أيضًا
        $this->assertNull(OrderLineRemovals::forRow($this->shop->id, 'customer_invoice_items', 999999));
    }

    public function test_an_earlier_edit_of_the_line_is_linked_to_its_removal(): void
    {
        $order = $this->sale();
        $rose = $this->line($order, $this->rose);
        $first = OrderCorrection::setQuantity($order->fresh(), $rose, 1, 'أعاد وردة', 'refunded', 'نقدي');
        $this->assertSame($rose->id, (int) $first->order_item_id);
        $this->assertSame(0, OrderLineRemoval::count(), 'تصحيحٌ لا يُزيل لا يكتب سجلًّا');

        $edit = OrderCorrection::setQuantity($order->fresh(), $rose->fresh(), 0, 'أعاد الأخرى', 'refunded', 'نقدي');

        $removal = OrderLineRemovals::forEdit($edit);
        $this->assertSame(1, (int) $removal->snapshot['row']['quantity']);
        $this->assertSame($removal->id, OrderLineRemovals::forRow($this->shop->id, 'order_edits', $first->id)?->id, 'الأثرُ الأوّل لا يُعرف منه بندُه المُزال');
    }

    /* ═══════════ الإضافة إلى صفر ═══════════ */

    public function test_an_addon_corrected_to_zero_is_deleted_as_before_and_recorded_with_what_pointed_to_it(): void
    {
        $order = $this->sale();
        $rose = $this->line($order, $this->rose);
        $addon = OrderItemAddon::where('order_item_id', $rose->id)->firstOrFail();
        $due = $this->due($order, null, $addon->id);
        $rowBefore = (array) DB::table('order_item_addons')->where('id', $addon->id)->first();

        $edit = OrderCorrection::setAddonQuantity($order->fresh(), $addon, 0, 'بلا شوكولاتة', 'refunded', 'نقدي');

        $this->assertNull(DB::table('order_item_addons')->where('id', $addon->id)->first());
        $this->assertNotNull(DB::table('order_items')->where('id', $rose->id)->first(), 'البندُ نفسُه باقٍ');
        $this->assertNull(DB::table('boutique_component_dues')->where('id', $due)->value('order_item_addon_id'));

        $removal = OrderLineRemovals::forEdit($edit);
        $this->assertSame([OrderLineRemoval::ADDON, 'order_item_addons', $addon->id], [$removal->kind, $removal->removed_table, (int) $removal->removed_id]);
        $this->assertEquals(json_decode(json_encode($rowBefore), true), $removal->snapshot['row']);
        $this->assertSame([], $removal->snapshot['children']);
        $this->assertSame($removal->id, OrderLineRemovals::forRow($this->shop->id, 'boutique_component_dues', $due)?->id);
    }

    /* ═══════════ الاستبدال ═══════════ */

    public function test_a_replaced_line_is_deleted_as_before_and_recorded_as_a_replacement(): void
    {
        $order = $this->sale();
        $vase = $this->line($order, $this->vase);
        $rowBefore = (array) DB::table('order_items')->where('id', $vase->id)->first();

        $edit = OrderCorrection::replaceLine($order->fresh(), $vase, ['product_id' => $this->rose->id, 'qty' => 1], 'غيّر رأيه', OrderCorrection::SETTLE_COLLECTED, 'نقدي');

        $this->assertNull(DB::table('order_items')->where('id', $vase->id)->first());
        $removal = OrderLineRemovals::forEdit($edit);
        $this->assertSame([OrderLineRemoval::REPLACE, 'order_items', $vase->id], [$removal->kind, $removal->removed_table, (int) $removal->removed_id]);
        $this->assertEquals(json_decode(json_encode($rowBefore), true), $removal->snapshot['row']);
        $this->assertSame(OrderEdit::REPLACE_LINE, $edit->kind);
    }

    /* ═══════════ ما لا يُكتب ═══════════ */

    public function test_a_refused_correction_records_nothing_and_removes_nothing(): void
    {
        $order = $this->sale();
        $rose = $this->line($order, $this->rose);

        // ‏رفضٌ داخل المعاملة بعد الالتقاط: لا سجلَّ ولا حذف — المعاملةُ كلُّها تُردّ
        OrderEdit::creating(function () {
            throw new RuntimeException('رُفض الأثر');
        });

        try {
            OrderCorrection::setQuantity($order->fresh(), $rose, 0, 'أعاد', 'refunded', 'نقدي');
            $this->fail('لم يُرفض');
        } catch (RuntimeException $e) {
            $this->assertSame('رُفض الأثر', $e->getMessage());
        } finally {
            OrderEdit::flushEventListeners();
        }

        $this->assertNotNull(DB::table('order_items')->where('id', $rose->id)->first());
        $this->assertSame(0, OrderLineRemoval::count());
        $this->assertSame(0, OrderLineRemovalLink::count());
    }

    public function test_the_last_line_is_still_refused_and_records_nothing(): void
    {
        $order = $this->sale();
        OrderCorrection::setQuantity($order->fresh(), $this->line($order, $this->vase), 0, 'أعاد المزهرية', 'refunded', 'نقدي');
        $this->assertSame(1, OrderLineRemoval::count());

        $this->expectException(RuntimeException::class);
        try {
            OrderCorrection::setQuantity($order->fresh(), $this->line($order, $this->rose), 0, 'أعاد الكلّ', 'refunded', 'نقدي');
        } finally {
            $this->assertSame(1, OrderLineRemoval::count(), 'آخرُ بندٍ رُفض فكُتب له سجلّ');
        }
    }

    /* ═══════════ والسجلُّ لا يُعدَّل ولا يُحذف ═══════════ */

    public function test_the_record_and_its_links_are_never_changed_or_deleted(): void
    {
        $order = $this->sale();
        $rose = $this->line($order, $this->rose);
        $this->plantPointersTo($order, $rose);
        $removal = OrderLineRemovals::forEdit(OrderCorrection::setQuantity($order->fresh(), $rose, 0, 'أعاد', 'refunded', 'نقدي'));
        $link = $removal->links()->firstOrFail();

        foreach ([
            fn () => $removal->update(['reason' => 'غيره']),
            fn () => $removal->delete(),
            fn () => $link->update(['row_id' => 1]),
            fn () => $link->delete(),
        ] as $try) {
            try {
                $try();
                $this->fail('عُدّل السجلّ أو حُذف');
            } catch (RuntimeException) {
            }
        }

        $this->assertSame('أعاد', $removal->fresh()->reason);
        $this->assertTrue($link->fresh()->exists);
    }

    public function test_capturing_a_row_that_is_already_gone_is_refused(): void
    {
        $this->expectException(RuntimeException::class);
        OrderLineRemovals::capture('order_items', 987654);
    }
}
