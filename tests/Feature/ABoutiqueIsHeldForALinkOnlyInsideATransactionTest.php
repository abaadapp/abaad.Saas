<?php

namespace Tests\Feature;

use App\Support\BoutiqueHistory;
use Illuminate\Support\Facades\DB;
use LogicException;
use Tests\TestCase;

/**
 * إمساكُ صفّ البوتيك خارج معاملةٍ يُفكّ لحظةَ أخذه — فيُرفض (`BoutiqueHistory::holdForLink`).
 *
 * في صنفٍ وحده بلا `RefreshDatabase`: ذاك يلفّ كلَّ اختبارٍ في معاملة، فلا يُرى «خارجها».
 */
class ABoutiqueIsHeldForALinkOnlyInsideATransactionTest extends TestCase
{
    public function test_holding_a_boutique_refuses_outside_a_transaction(): void
    {
        $this->assertSame(0, DB::transactionLevel(), 'الضابط: الاختبارُ داخل معاملة');
        // والرفضُ رفضُ الحارس بعينه — قبل أيّ سؤالٍ للقاعدة
        $this->expectException(LogicException::class);
        $this->expectExceptionMessage('ربطُ صنفٍ ببوتيك يُمسك صفَّه داخل معاملة الكتابة، أو لا يُمسكه.');
        BoutiqueHistory::holdForLink(PHP_INT_MAX, PHP_INT_MAX, 'boutique_id');
    }
}
