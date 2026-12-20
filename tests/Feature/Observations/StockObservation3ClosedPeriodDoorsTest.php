<?php

namespace Tests\Feature\Observations;

use App\Models\StockAdjustment;

/**
 * رصد ٣ — فترةٌ مقفلة: ماذا يردّ كلُّ بابٍ يكتب حركةَ مخزونٍ بقيمة، وماذا بقي مكتوبًا.
 *
 * يوثّق السلوك الحاليّ لا المقصود. الدفاترُ مقفلة حتى ٢٠٢٧-٠٢-٢٨ واليوم ٢٠٢٧-٠٢-١٠،
 * فكلّ قيدٍ جديد (مرحَّلٌ بتاريخ اليوم) يُرفض بـ`ClosedPeriod`.
 *
 * الحصيلة المرصودة: كلُّ بابٍ يُرحّل قيدًا يرفض ولا يترك أثرًا (المعاملة تُرجَع)، لكنّ
 * الشكل يختلف: شاشة التعديلات تضع الرسالة على حقل «الكمّيّة» (`quantity_delta`) لأنّ
 * `catch (RuntimeException)` يلتقط `ClosedPeriod`؛ والأبواب الأخرى تردّ عبر `ClosedPeriod::render`
 * (خطأ باسم `period` + toast خطر، و٤٢٢ لطلب JSON).
 */
class StockObservation3ClosedPeriodDoorsTest extends StockObservationCase
{
    /** @return array<string, list<string>> حقل => رسائل (الجلسةُ تُخزَّن الحقيبةَ مصفوفةً) */
    private function errors($response): array
    {
        $bag = $response->baseResponse->getSession()?->get('errors');
        if ($bag instanceof \Illuminate\Support\ViewErrorBag) {
            return $bag->getBag('default')->getMessages();
        }
        $bag = (array) $bag;

        return $bag['default']['messages'] ?? [];
    }

    private function errorKeys($response): array
    {
        return array_keys($this->errors($response));
    }

    public function test_the_adjustments_screen_shows_the_closed_period_on_the_quantity_field_and_writes_nothing(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $this->closeBooks();
        $before = $this->snap();

        $r = $this->actingAs($this->owner)->post(route('admin.inventory.adjustments.store'), [
            'branch_id' => $this->muscat->id, 'product_id' => $p->id, 'quantity_delta' => -2, 'reason' => 'تلف', 'adjusted_at' => '2027-02-10',
        ]);
        $r->assertRedirect();
        $this->log('adjust door keys', $this->errorKeys($r));

        $this->assertSame(['quantity_delta'], $this->errorKeys($r), 'الرسالة على حقل الكمّيّة لا على التاريخ');
        $this->assertStringContainsString('2027-02-28', (string) ($this->errors($r)['quantity_delta'][0] ?? ''));
        $this->assertSame($before, $this->snap(), 'لا أثر: لا حركة ولا تعديل ولا مصروف ولا قيد ولا تغيير رصيد');
    }

    public function test_a_cost_free_adjustment_in_a_closed_period_goes_through_because_it_has_no_value_to_post(): void
    {
        $p = $this->addProduct('هديّة', 10, '0');
        $this->closeBooks();
        $before = $this->snap();

        $this->actingAs($this->owner)->post(route('admin.inventory.adjustments.store'), [
            'branch_id' => $this->muscat->id, 'product_id' => $p->id, 'quantity_delta' => -2, 'reason' => 'تلف', 'adjusted_at' => '2027-02-10',
        ])->assertSessionHasNoErrors();
        $after = $this->snap();

        // الكمية تحرّكت في فترةٍ مقفلة وبقي صفّ التعديل بلا قيد (القيمة صفر)
        $this->assertSame(8, $after['qty_total']);
        $this->assertSame($before['adjustments'] + 1, $after['adjustments']);
        $this->assertSame($before['entries'], $after['entries']);
        $this->assertSame(1, StockAdjustment::where('product_id', $p->id)->count());
    }

    public function test_the_stocktake_door_answers_through_the_exception_renderer_and_writes_nothing(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $this->closeBooks();
        $before = $this->snap();

        $r = $this->actingAs($this->owner)->post(route('admin.inventory.stocktake.apply'), [
            'branch_id' => $this->muscat->id, 'counts' => [$p->id => 6],
        ]);
        $r->assertRedirect();
        $this->assertSame(['period'], $this->errorKeys($r), 'اسمُ الخطأ period لا الحقل');
        $this->assertSame($before, $this->snap(), 'المعاملة رُجعت كلّها: لا حركة ولا صفّ تعديل ولا تغيير رصيد');

        // وطلبٌ JSON: ٤٢٢ لا ٥٠٠
        $json = $this->actingAs($this->owner)->postJson(route('admin.inventory.stocktake.apply'), ['branch_id' => $this->muscat->id, 'counts' => [$p->id => 6]]);
        $json->assertStatus(422)->assertJsonValidationErrors('period');
        $this->assertSame($before, $this->snap());
    }

    public function test_the_product_form_answers_through_the_exception_renderer_and_writes_nothing(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $this->closeBooks();
        $before = $this->snap();

        $r = $this->actingAs($this->owner)->put(route('admin.products.update', $p->id), [
            'name' => 'وردة', 'price' => '9', 'cost' => '5', 'quantity' => 4, 'tracks_stock' => 1,
        ]);
        $r->assertRedirect();
        $this->assertSame(['period'], $this->errorKeys($r));
        $this->assertSame($before, $this->snap());

        // الحفظ بلا تغيير كمّيّة يمرّ في الفترة المقفلة (لا قيد)
        $this->actingAs($this->owner)->put(route('admin.products.update', $p->id), [
            'name' => 'وردة', 'price' => '11', 'cost' => '5', 'quantity' => 10, 'tracks_stock' => 1,
        ])->assertSessionHasNoErrors();
        $this->assertSame(11.0, (float) $p->fresh()->price);
    }

    public function test_the_quick_update_answers_through_the_exception_renderer_and_writes_nothing(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $this->closeBooks();
        $before = $this->snap();

        $r = $this->actingAs($this->owner)->patch(route('admin.products.quick', $p->id), ['quantity' => 3]);
        $r->assertRedirect();
        $this->assertSame(['period'], $this->errorKeys($r));
        $this->assertSame($before, $this->snap());
    }

    public function test_creating_a_product_with_opening_stock_in_a_closed_period_is_refused_whole(): void
    {
        $this->closeBooks();
        $before = $this->snap();

        $r = $this->actingAs($this->owner)->post(route('admin.products.store'), [
            'name' => 'جديدة', 'sku' => 'NEW-1', 'price' => '9', 'cost' => '5', 'quantity' => 7, 'tracks_stock' => 1,
        ]);
        $r->assertRedirect();
        $this->assertSame(['period'], $this->errorKeys($r));
        $this->assertSame($before, $this->snap(), 'لا صنف ولا رصيد فرع ولا حركة');
    }

    public function test_the_import_confirm_in_a_closed_period_is_refused_whole_and_keeps_the_file_in_the_session(): void
    {
        $this->closeBooks();
        $before = $this->snap();
        $path = tempnam(sys_get_temp_dir(), 'imp').'.csv';
        file_put_contents($path, "\xEF\xBB\xBFالاسم,السعر,التكلفة,الكمية\nوردة مستوردة,9,5,12\n");
        $this->actingAs($this->owner)->post(route('admin.products.import.upload'), [
            'file' => new \Illuminate\Http\UploadedFile($path, 'p.csv', 'text/csv', null, true), 'branch_id' => $this->muscat->id,
        ])->assertRedirect(route('admin.products.import.preview'));

        $r = $this->actingAs($this->owner)->post(route('admin.products.import.confirm'));
        $r->assertRedirect();
        $this->log('import confirm closed keys', $this->errorKeys($r));
        $this->assertSame(['period'], $this->errorKeys($r));
        $this->assertSame($before, $this->snap());
        $this->assertSame(0, \App\Models\ImportBatch::count(), 'لا دفعة تُسجَّل');
    }

    public function test_the_adjustment_cost_is_read_before_the_lock_so_a_cost_change_in_between_is_not_seen(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $startAt = microtime(true) + 4;
        $adjust = sprintf('$r = app(App\Http\Controllers\Admin\Inventory\StockAdjustmentController::class)->store($post(["branch_id" => %d, "product_id" => %d, "quantity_delta" => -2, "reason" => "تلف", "adjusted_at" => "2027-02-10"]));', $this->muscat->id, $p->id).$this->throwIfErrors();
        $recost = sprintf('App\Models\Product::whereKey(%d)->update(["cost" => 7]);', $p->id);

        $said = $this->finish([
            // يقرأ الصنف (التكلفة ٥) ثم يتمهّل ٢ث قبل القفل
            $this->hand($this->owner->id, $adjust, $startAt, $this->holdOnFirstProductRead(2000)),
            // وتكلفةُ الصنف تتحرّك إلى ٧ (كما يفعل متوسّط شحنة) أثناء التمهّل
            $this->hand($this->owner->id, $recost, $startAt + 0.6),
        ]);
        $this->assertSame(['ok', 'ok'], $said);

        $row = StockAdjustment::where('product_id', $p->id)->firstOrFail();
        $this->log('stale cost', ['cost_at_time' => (string) $row->cost_at_time, 'product_cost_now' => (string) $p->fresh()->cost]);
        $this->assertSame(5.0, (float) $row->cost_at_time, 'سُجِّلت التكلفة القديمة ولو كانت ٧ عند القفل');
        $this->assertSame(7.0, (float) $p->fresh()->cost);
        // مصروف الهالك بقيمة ٢×٥ = ١٠ لا ٢×٧ = ١٤
        $this->assertSame(10000, (int) round(1000 * (float) \App\Models\Expense::where('business_id', $this->shop->id)->sum('amount')));
    }
}
