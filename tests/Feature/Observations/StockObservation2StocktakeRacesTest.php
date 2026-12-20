<?php

namespace Tests\Feature\Observations;

use App\Models\BranchStock;
use App\Models\Order;
use App\Models\StockAdjustment;

/**
 * رصد ٢ — الجرد الفوريّ يقرأ دفتر الفروع (`BranchStock::books`) قبل المعاملة والأقفال.
 *
 * عمليّاتٌ حقيقيّة متوازية على PostgreSQL. يوثّق السلوك الحاليّ لا المقصود.
 * التمهّل `usleep` بعد أوّل قراءة صنفٍ (أي بعد قراءة الدفتر وقبل أوّل قفل) يوسّع النافذة التي
 * هي في الواقع أجزاءٌ من الثانية — وفي الواقع هي أوسع: ثانيتان بين إرسال الاستمارة المزدوج.
 */
class StockObservation2StocktakeRacesTest extends StockObservationCase
{
    private function stocktake(int $branchId, int $productId, int $count): string
    {
        return sprintf('$r = app(App\Http\Controllers\Admin\InventoryController::class)->applyStocktake($post(["branch_id" => %d, "counts" => [%d => %d]]));', $branchId, $productId, $count).$this->throwIfErrors();
    }

    private function sale(int $productId, int $qty): string
    {
        return sprintf('$r = app(App\Http\Controllers\Pos\PosController::class)->checkout($post(["items" => [["id" => %d, "name" => "وردة", "qty" => %d, "price" => 9]], "payment_method" => "نقدي", "client_uuid" => uniqid("s", true)]));'
            .' if (($r->getData(true)["ok"] ?? false) !== true) { throw new RuntimeException(json_encode($r->getData(true), JSON_UNESCAPED_UNICODE)); }', $productId, $qty);
    }

    public function test_a_sale_between_the_book_read_and_the_lock_leaves_the_stocktake_delta_computed_on_a_stale_book(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $before = $this->snap();
        $orders = Order::where('business_id', $this->shop->id)->count();

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            // الجرد: عدّ ١٤ — يقرأ الدفتر (١٠) ثم يتمهّل ٢٫٥ث قبل أيّ قفل
            $this->hand($this->owner->id, $this->stocktake($this->muscat->id, $p->id, 14), $startAt, $this->holdOnFirstProductRead(2500)),
            // بيعُ قطعتين تتمّ أثناء التمهّل
            $this->hand($this->owner->id, $this->sale($p->id, 2), $startAt + 0.8),
        ]);
        $this->assertSame(['ok', 'ok'], $said);

        $after = $this->snap();
        $note = StockAdjustment::where('product_id', $p->id)->value('notes');
        $delta = (int) StockAdjustment::where('product_id', $p->id)->value('quantity_delta');
        $this->log('stocktake14 vs sale2', ['before' => $before, 'after' => $after, 'note' => $note, 'delta' => $delta]);

        $this->assertSame($orders + 1, Order::where('business_id', $this->shop->id)->count());
        // الفرق حُسب على ١٠ (قديم) لا ٨ (الواقع لحظة القفل): +٤ لا +٦
        $this->assertSame(4, $delta);
        $this->assertMatchesRegularExpression('/\b10\b.*\b14\b/u', (string) $note, 'الملاحظة المكتوبة تقول الدفتري ١٠ والدفتر وقت الكتابة ٨');
        // النتيجة: ١٢ — لا المعدود (١٤) ولا (١٤ ناقصَ البيع = ١٢ إن كان العدّ سابقًا للبيع). تتّفق مع الثاني فقط.
        $this->assertSame(12, $after['qty_total']);
        // الثابت الأساسيّ لم ينكسر: الإجمالي = مجموع الفروع (الزيادة ذرّيّة)
        $this->assertSame($after['qty_total'], $after['branch_total']);
        $this->assertTrue($after['tb_balanced']);
        // وقيمة الرفّ = رصيد الدفتر بعد الحركتين (بيع: تكلفةٌ خرجت، جرد: زيادةٌ دخلت) — فلا فساد ماليّ
        $this->assertSame($after['inventory_assets_mils'], $after['inventory_ledger_mils']);
    }

    public function test_the_same_stocktake_submitted_twice_at_once_applies_its_delta_twice_and_overshoots_the_count(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $before = $this->snap();

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($this->owner->id, $this->stocktake($this->muscat->id, $p->id, 14), $startAt, $this->holdOnFirstProductRead(1500)),
            $this->hand($this->owner->id, $this->stocktake($this->muscat->id, $p->id, 14), $startAt + 0.2, $this->holdOnFirstProductRead(1500)),
        ]);

        $after = $this->snap();
        $deltas = StockAdjustment::where('product_id', $p->id)->orderBy('id')->pluck('quantity_delta')->map(fn ($d) => (int) $d)->all();
        $this->log('stocktake14 x2', ['said' => $said, 'before' => $before, 'after' => $after, 'deltas' => $deltas]);

        $this->assertSame(['ok', 'ok'], $said);
        // كلّ يدٍ قرأت ١٠ وحسبت +٤؛ والثانية طُبّقت فوق الأولى: ١٨ والمعدود ١٤
        $this->assertSame([4, 4], $deltas);
        $this->assertSame(18, $after['qty_total'], 'المعدود ١٤ والرصيد ١٨ بعد جردٍ واحد أُرسل مرّتين');
        $this->assertSame(18, (int) BranchStock::where('product_id', $p->id)->where('branch_id', $this->muscat->id)->value('quantity'));
        $this->assertSame($after['qty_total'], $after['branch_total']);
        // الدفتر يتبع الرقم الخاطئ فيبقى منسجمًا معه: زيادةٌ ٤٠٫٠٠٠ مقابل ٤ قطع فعليّة (٢٠٫٠٠٠)
        $this->assertSame($before['inventory_ledger_mils'] + 40000, $after['inventory_ledger_mils']);
        $this->assertSame($after['inventory_assets_mils'], $after['inventory_ledger_mils']);
        $this->assertTrue($after['tb_balanced']);
    }

    public function test_a_stocktake_started_after_the_lock_serialises_with_a_sale_and_stays_exact(): void
    {
        // الشاهد: التمهّل في موضعٍ آخر (قبل قراءة الدفتر لا بعدها) لا يُنتج الانحراف
        $p = $this->addProduct('وردة', 10, '5');
        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($this->owner->id, $this->sale($p->id, 2), $startAt),
            $this->hand($this->owner->id, $this->stocktake($this->muscat->id, $p->id, 8), $startAt + 1.5),
        ]);
        $after = $this->snap();
        $this->assertSame(['ok', 'ok'], $said);
        $this->assertSame(8, $after['qty_total'], 'جردٌ بدأ بعد البيعة قرأ الدفتر الصحيح (٨) فلا فرق');
        $this->assertSame(0, StockAdjustment::where('product_id', $p->id)->count());
    }
}
