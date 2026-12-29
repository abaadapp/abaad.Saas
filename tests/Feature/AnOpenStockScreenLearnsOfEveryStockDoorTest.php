<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Branch;
use App\Models\BranchTransfer;
use App\Models\GoodsReceiptNote;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\Supplier;
use App\Support\LiveStamp;
use App\Support\OrderStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Testing\TestResponse;
use Tests\Support\EnterpriseShop;
use Tests\TestCase;

/**
 * شاشتا المنتجات والمخزون تتحدّثان بعد كلّ بابٍ يحرّك الكميّة (`useLiveRefresh`).
 *
 * التبويبُ يسأل ختمَ المتجر، فإن تغيّر أعاد صفوفَه وحدها. فلكلّ باب — بيعٌ، مرتجعٌ،
 * إلغاءٌ، استلامُ شراء، نقلٌ بين فرعين، جردٌ، تعديلٌ سريع — يُسأل هنا أمران:
 * تحرّك الختمُ، والصفُّ المُعاد يقول ما على الرفّ: الإجماليَّ لمن يرى كلَّ الفروع،
 * ورفَّ الفرع لمن اختار فرعًا. وما يفعله المتصفّحُ بذلك:
 * `tests/js/the-products-and-stock-screens-refresh-their-quantities.test.tsx`.
 */
class AnOpenStockScreenLearnsOfEveryStockDoorTest extends TestCase
{
    use EnterpriseShop;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->makeEnterpriseShop();
        // ما كتبه التجهيزُ بلا مستخدمٍ يحرّك الختمَ العامّ — يُكتب الآن لا أثناء ما يُقاس
        LiveStamp::flush();
        $this->actingAs($this->owner);
    }

    private function stamp(): string
    {
        return $this->actingAs($this->owner)->getJson(route('admin.live.stamp'))->assertOk()->json('v');
    }

    /** ما يطلبه التبويبُ المفتوح: الصفوفُ وختمُها، لا الصفحةُ كلُّها */
    private function refresh(string $route, string $page, array $only, ?Branch $branch = null): TestResponse
    {
        return $this->actingAs($this->owner)
            ->withSession(['current_branch' => $branch?->id])
            ->get(route($route), [
                'X-Inertia' => 'true',
                'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(request()),
                'X-Inertia-Partial-Component' => $page,
                'X-Inertia-Partial-Data' => implode(',', [...$only, 'liveStamp']),
            ])->assertOk();
    }

    private function row(Product $p, ?Branch $branch = null): array
    {
        $json = $this->refresh('admin.inventory.index', 'Admin/Inventory/Index', ['inventory', 'pagination', 'summary', 'inTransit'], $branch)->json('props');
        $this->assertArrayNotHasKey('branches', $json, 'أُعيدت الصفحةُ كلُّها لا صفوفُها');

        return collect($json['inventory'])->firstWhere('id', $p->id);
    }

    /** بابٌ حرّك الكميّة ⇒ ختمٌ جديد، وصفوفٌ تقول ما على الرفوف: [الإجماليّ، مسقط، صلالة] */
    private function assertTheScreensFollow(string $door, array $expected, callable $act): void
    {
        $before = $this->stamp();
        $act();
        $this->assertNotSame($before, $this->stamp(), $door.' لم يحرّك ختمَ المتجر — فلا تتحدّث شاشةٌ مفتوحة');

        $cost = (float) $this->rose->fresh()->cost;
        foreach ([null, $this->muscat, $this->salalah] as $i => $branch) {
            $row = $this->row($this->rose, $branch);
            $where = $door.' — '.($branch->name ?? 'كلّ الفروع');
            $this->assertSame($expected[$i], (int) $row['qty'], $where);
            $this->assertEqualsWithDelta(round($cost * $expected[$i], 3), $row['value'], 0.0001, 'قيمةُ '.$where);
        }

        $products = $this->refresh('admin.products.index', 'Admin/Products/Index', ['products', 'pagination'])->json('props');
        $this->assertArrayNotHasKey('categories', $products);
        $this->assertSame($expected[0], (int) collect($products['products'])->firstWhere('id', $this->rose->id)['qty'], $door.' — المنتجات');
        $this->assertBalanced($this->rose);
    }

    private function sell(int $qty): Order
    {
        $this->actingAs($this->owner)->withSession(['current_branch' => $this->muscat->id])->postJson(route('pos.checkout'), [
            'items' => [
                ['id' => $this->rose->id, 'name' => $this->rose->name, 'qty' => $qty],
                ['id' => $this->wrap->id, 'name' => $this->wrap->name, 'qty' => 1],
            ],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('s', true),
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    public function test_a_sale_a_return_and_a_cancellation_reach_the_open_screens(): void
    {
        $this->assertTheScreensFollow('البيع', [49, 45, 4], function () use (&$order) {
            $order = $this->sell(5);
        });

        $this->assertTheScreensFollow('المرتجع', [51, 47, 4], function () use (&$order) {
            $line = OrderItem::where('order_id', $order->id)->where('product_id', $this->rose->id)->firstOrFail();
            $this->put(route('admin.orders.items.update', [$order->number, $line->id]), [
                'quantity' => 3, 'reason' => 'رجّع الزبون وردتين', 'settle' => 'refunded', 'payment_method' => 'نقدي',
            ])->assertSessionHasNoErrors();
        });

        // والإلغاءُ لطلبٍ حيّ: ما اكتمل يُصحَّح ولا يُلغى (`OrderStatus::NEXT`)
        $order->fresh()->update(['status' => OrderStatus::PREPARING]);
        $this->assertTheScreensFollow('الإلغاء', [54, 50, 4], function () use (&$order) {
            $this->post(route('admin.orders.status', $order->number), ['status' => OrderStatus::CANCELLED])->assertSessionHasNoErrors();
        });
    }

    public function test_a_received_purchase_reaches_the_open_screens_with_its_new_cost(): void
    {
        $supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'مورّد']);
        $po = PurchaseOrder::create([
            'business_id' => $this->shop->id, 'branch_id' => $this->muscat->id, 'supplier_id' => $supplier->id,
            'number' => 'PO-1', 'status' => 'مطلوب', 'total' => 162, 'ordered_at' => now(),
        ]);
        $po->items()->create(['product_id' => $this->rose->id, 'name' => $this->rose->name, 'quantity' => 54, 'cost' => 3]);

        $this->assertTheScreensFollow('استلام الشراء', [108, 104, 4], function () use ($po) {
            $this->post(route('admin.purchases.receive', $po->id))->assertSessionHasNoErrors();
            $note = GoodsReceiptNote::where('business_id', $this->shop->id)->firstOrFail();
            $this->post(route('admin.inventory.receipts.approve', $note->id))->assertSessionHasNoErrors();
        });
        // ‏(54 × 1.5 + 54 × 3) ÷ 108 — وتكلفةٌ قديمةٌ في الصفّ كانت تُعطي قيمةً لا يقولها الدفتر
        $this->assertEqualsWithDelta(2.25, (float) $this->rose->fresh()->cost, 0.0001);
        $this->assertEqualsWithDelta(2.25, $this->row($this->rose)['cost'], 0.0001);
    }

    public function test_a_transfer_leaves_one_shelf_and_arrives_at_another_on_the_open_screens(): void
    {
        $this->post(route('admin.inventory.transfers.store'), [
            'from_branch_id' => $this->muscat->id, 'to_branch_id' => $this->salalah->id,
            'items' => [['product_id' => $this->rose->id, 'quantity' => 10]],
        ])->assertSessionHasNoErrors();
        $t = BranchTransfer::where('business_id', $this->shop->id)->firstOrFail();
        $this->assertSame([54, 50, 4, 0], $this->shelves($this->rose), 'الطلبُ وحده لا يحرّك رفًّا');

        $this->post(route('admin.inventory.transfers.approve', $t->id), ['self_approve' => true])->assertSessionHasNoErrors();
        $this->post(route('admin.inventory.transfers.prepare', $t->id))->assertSessionHasNoErrors();
        $this->assertTheScreensFollow('خروج النقل', [44, 40, 4], fn () => $this->post(route('admin.inventory.transfers.dispatch', $t->id))->assertSessionHasNoErrors());

        $line = $t->lines()->firstOrFail();
        $this->assertTheScreensFollow('وصول النقل', [54, 40, 14], fn () => $this->post(route('admin.inventory.transfers.receive', $t->id), ['quantities' => [$line->id => 10]])->assertSessionHasNoErrors());
    }

    public function test_a_stocktake_and_a_quick_edit_reach_the_open_screens(): void
    {
        $this->assertTheScreensFollow('الجرد', [50, 46, 4], fn () => $this->post(route('admin.inventory.stocktake.apply'), [
            'branch_id' => $this->muscat->id, 'counts' => [$this->rose->id => 46],
        ])->assertSessionHasNoErrors());

        $this->assertTheScreensFollow('التعديل السريع', [57, 53, 4], fn () => $this->withSession(['current_branch' => $this->muscat->id])
            ->patch(route('admin.products.quick', $this->rose->id), ['quantity' => 57])->assertSessionHasNoErrors());
    }

    public function test_a_file_of_products_reaches_the_open_screens(): void
    {
        $this->rose->update(['sku' => 'ROSE-1']);
        $path = tempnam(sys_get_temp_dir(), 'imp').'.csv';
        file_put_contents($path, "\xEF\xBB\xBFالاسم,الرمز,السعر,التكلفة,الكمية\nورد أحمر,ROSE-1,4.500,1.500,80\n");

        // كميّةُ الملفّ إجماليُّ الشركة، والفرقُ على رفّ الفرع المختار
        $this->assertTheScreensFollow('استيراد ملفّ', [80, 76, 4], function () use ($path) {
            $this->post(route('admin.products.import.upload'), [
                'file' => new UploadedFile($path, 'products.csv', 'text/csv', null, true), 'branch_id' => $this->muscat->id,
            ])->assertRedirect(route('admin.products.import.preview'));
            $this->post(route('admin.products.import.confirm'))->assertSessionHasNoErrors();
        });
    }

    public function test_the_neighbour_shop_neither_refreshes_nor_sees_the_row(): void
    {
        $neighbour = $this->staff('الجار', 'admin', [], $this->neighbour);
        $theirs = fn () => $this->actingAs($neighbour)->withSession(['current_branch' => null])->getJson(route('admin.live.stamp'))->json('v');
        $before = $theirs();
        $this->sell(5);

        $this->assertSame($before, $theirs(), 'بيعُ متجرٍ حرّك شاشاتِ جاره');
        $this->actingAs($neighbour)->withSession(['current_branch' => null])
            ->get(route('admin.inventory.index'))->assertOk()
            ->assertInertia(fn ($page) => $page->where('inventory', []));
    }
}
