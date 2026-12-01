<?php

namespace Tests\Feature;

use App\Support\StockLedger;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\TestCase;

/**
 * قفلُ الرفّ خارج معاملةٍ يُفكّ لحظةَ أخذه — فيُرفض (`StockLedger::lockShelves`).
 *
 * في صنفٍ وحده بلا `RefreshDatabase`: ذاك يلفّ كلَّ اختبارٍ في معاملة، فلا يُرى «خارجها».
 */
class TheShelvesAreLockedOnlyInsideATransactionTest extends TestCase
{
    public function test_lock_shelves_refuses_outside_a_transaction(): void
    {
        $this->assertSame(0, DB::transactionLevel(), 'الضابط: الاختبارُ داخل معاملة');
        // والرفضُ رفضُ الحارس بعينه — لا خطأُ قاعدةٍ يقع لأنّ لا جدولَ هنا
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('حركة المخزون تُكتب داخل معاملة أو لا تُكتب.');
        StockLedger::lockShelves(1, [1]);
    }
}
