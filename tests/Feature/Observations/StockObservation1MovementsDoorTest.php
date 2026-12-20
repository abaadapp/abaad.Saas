<?php

namespace Tests\Feature\Observations;

use App\Models\BranchStock;
use App\Models\InventoryMovement;
use App\Models\Product;

/**
 * رصد ١ — `POST /admin/inventory/movements` (`InventoryController::store`).
 *
 * يوثّق السلوك الحاليّ لا المقصود: الباب يحرّك الرصيد ويكتب حركةً فقط — لا قيد، لا صفّ تعديل،
 * لا مصروف، النوع نصٌّ حرّ، ولا فحص `tracks_stock`، ولا فحص فترة مقفلة (لأنّه لا يُرحّل شيئًا).
 */
class StockObservation1MovementsDoorTest extends StockObservationCase
{
    private function move(array $body, $as = null)
    {
        return $this->actingAs($as ?? $this->owner)->post(route('admin.inventory.store'), $body);
    }

    public function test_an_added_quantity_moves_stock_and_writes_a_movement_but_no_entry_so_the_ledger_drifts_from_the_shelf(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $before = $this->snap();
        $this->assertSame($before['inventory_ledger_mils'], $before['inventory_assets_mils'], 'الأساس: الدفتر = الرفّ');

        $this->move(['product_id' => $p->id, 'branch_id' => $this->muscat->id, 'type' => 'إضافة كمية', 'quantity' => 6])
            ->assertSessionHasNoErrors();
        $after = $this->snap();
        $this->log('add+6@cost5', ['before' => $before, 'after' => $after]);

        $this->assertSame(16, $after['qty_total']);
        $this->assertSame(16, $after['branch_total'], 'الثابت: الإجمالي = مجموع الفروع يبقى');
        $this->assertSame($before['movements'] + 1, $after['movements']);
        $this->assertSame($before['adjustments'], $after['adjustments'], 'لا صفّ تعديل');
        $this->assertSame($before['expenses'], $after['expenses']);
        $this->assertSame($before['entries'], $after['entries'], 'لا قيد');
        // قيمة الرفّ زادت ٣٠٫٠٠٠ والدفتر لم يتحرّك
        $this->assertSame($before['inventory_assets_mils'] + 30000, $after['inventory_assets_mils']);
        $this->assertSame($before['inventory_ledger_mils'], $after['inventory_ledger_mils']);
        $this->assertTrue($after['tb_balanced']);
        $this->assertSame(30000, $after['inventory_assets_mils'] - $after['inventory_ledger_mils'], 'انحراف الدفتر عن الرفّ');
    }

    public function test_a_free_text_type_is_accepted_and_anything_not_add_or_return_or_manual_is_a_deduction(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $this->move(['product_id' => $p->id, 'branch_id' => $this->muscat->id, 'type' => 'أيّ نصٍّ حرّ', 'quantity' => 3])
            ->assertSessionHasNoErrors();
        $this->assertSame(7, (int) $p->fresh()->quantity);
        $this->assertSame('أيّ نصٍّ حرّ', InventoryMovement::where('product_id', $p->id)->latest('id')->value('type'));

        // وإشارة المُدخَل لا تهمّ: abs() — «-3» في «إضافة كمية» تُضيف ٣
        $this->move(['product_id' => $p->id, 'branch_id' => $this->muscat->id, 'type' => 'إضافة كمية', 'quantity' => -3]);
        $this->assertSame(10, (int) $p->fresh()->quantity);
        // «مرتجع» (حتى بلا مستند ولا فاتورة) يرفع الرصيد بلا قيد
        $this->move(['product_id' => $p->id, 'branch_id' => $this->muscat->id, 'type' => 'مرتجع', 'quantity' => 2]);
        $this->assertSame(12, (int) $p->fresh()->quantity);
        $this->assertSame(12, (int) BranchStock::where('product_id', $p->id)->sum('quantity'));
        $this->assertSame(0, $this->snap()['adjustments']);
    }

    public function test_a_deduction_beyond_the_branch_book_is_refused_and_nothing_is_written(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $before = $this->snap();
        $this->move(['product_id' => $p->id, 'branch_id' => $this->muscat->id, 'type' => 'خصم كمية', 'quantity' => 11])
            ->assertSessionHasErrors('quantity');
        $this->assertSame($before, $this->snap());
    }

    public function test_a_product_that_does_not_track_stock_still_gets_a_quantity_and_branch_row(): void
    {
        $service = $this->addProduct('خدمة', 0, '0', null, false);
        $this->assertFalse($service->tracksStock());
        $before = $this->snap();

        $this->move(['product_id' => $service->id, 'branch_id' => $this->muscat->id, 'type' => 'إضافة كمية', 'quantity' => 4])
            ->assertSessionHasNoErrors();
        $after = $this->snap();
        $this->log('untracked+4', ['before' => $before['products'], 'after' => $after['products']]);

        // لا فحص tracks_stock: الصنف غير المتتبَّع صار له رصيد وحركة
        $this->assertSame(4, (int) $service->fresh()->quantity);
        $this->assertSame(4, (int) BranchStock::where('product_id', $service->id)->sum('quantity'));
        $this->assertSame(1, InventoryMovement::where('product_id', $service->id)->count());
    }

    public function test_it_still_writes_inside_a_closed_period_because_it_posts_nothing(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $this->closeBooks();
        $before = $this->snap();

        $this->move(['product_id' => $p->id, 'branch_id' => $this->muscat->id, 'type' => 'إضافة كمية', 'quantity' => 5])
            ->assertSessionHasNoErrors();
        $after = $this->snap();

        $this->assertSame(15, $after['qty_total'], 'تحرّك الرصيد في فترةٍ مقفلة');
        $this->assertSame($before['entries'], $after['entries']);
        $this->assertSame($before['movements'] + 1, $after['movements']);
    }

    public function test_it_refuses_another_shops_product_and_another_shops_branch(): void
    {
        $mine = $this->addProduct('وردتي', 10, '5');
        $theirs = $this->addProduct('وردتهم', 10, '5', $this->otherOwner);
        $theirBefore = $this->snap($this->other);
        $myBefore = $this->snap();

        $this->move(['product_id' => $theirs->id, 'branch_id' => $this->muscat->id, 'type' => 'إضافة كمية', 'quantity' => 5])->assertNotFound();
        $this->move(['product_id' => $mine->id, 'branch_id' => $this->otherBranch->id, 'type' => 'إضافة كمية', 'quantity' => 5])->assertSessionHasErrors('branch_id');
        $this->move(['product_id' => $theirs->id, 'branch_id' => $this->otherBranch->id, 'type' => 'إضافة كمية', 'quantity' => 5])->assertNotFound();

        $this->assertSame($theirBefore, $this->snap($this->other));
        $this->assertSame($myBefore, $this->snap());
    }

    public function test_no_screen_calls_the_door(): void
    {
        $hits = [];
        $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(base_path('resources/js'), \FilesystemIterator::SKIP_DOTS));
        foreach ($it as $file) {
            if (! preg_match('/\.(tsx?|jsx?)$/', $file->getFilename())) {
                continue;
            }
            $text = file_get_contents($file->getPathname());
            if (str_contains($text, 'inventory/movements') || str_contains($text, 'inventory.store')) {
                $hits[] = $file->getPathname();
            }
        }
        $this->assertSame([], $hits, 'لا واجهة تستدعي الباب');
    }
}
