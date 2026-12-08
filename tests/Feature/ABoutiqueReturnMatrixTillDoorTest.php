<?php

namespace Tests\Feature;

use App\Exceptions\SettlementRefused;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueSettlement;
use App\Models\Order;
use App\Models\OrderItem;
use App\Support\BoutiqueReturns;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\BoutiqueReturnMatrix;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * مصفوفةُ مرتجع البوتيك · الباب (أ): الصندوق والطلب — بيعٌ نقديٌّ مباشرٌ من الصندوق ثمّ إرجاعُه من بابه الحقيقيّ.
 *
 * الطلبُ المُرجَع: حقيبتان نقدًا (١٠٠) — وبيعةٌ نقديّةٌ أخرى بحقيبة (٥٠) تبقى. الكشف: ١٥٠ إجماليّ و١٥ عمولة و١٣٥ صافٍ.
 * البابان: تصحيحُ الكمّيّة (`PUT /orders/{n}/items/{id}` — في يوم البيع وحده، وما بعده مردودٌ بنصّ الباب) وإلغاءُ البيعة
 * (`DELETE /orders/{n}` — أيَّ يوم). ولا مفتاحَ سياسةٍ يحكمهما: مرتجعُ الطلب حيٌّ في الإنتاج اليوم، وتُقاس المفاتيحُ
 * عليه (مطفأة / مشغّلة / مع قيد يوم البيع) لإثبات أنّها لا تُفسده.
 *
 *  - قبل الورقة: الحصّةُ تنقص من الكشف، والقطعةُ إلى الرفّ، والنقدُ يُردّ — وعلى قيد يوم البيع يُعكس القيدُ مرّة (R12).
 *  - بعد الورقة: مرتجعٌ بحال «ينتظر استلامَ القطعة» لا يمسّ 2160 حتى يُستلم (يُكتب في الدفتر النقدُ المردود وحده)؛
 *    وباستلامها: يخفّض الورقةَ غيرَ المسدّدة، أو مطالبةٌ على البوتيك بعد السداد (1370) — بشرط اتّفاقيةٍ موثّق.
 *  - الضغطةُ المكرّرة لا تكتب.
 */
class ABoutiqueReturnMatrixTillDoorTest extends TestCase
{
    use BoutiqueReturnMatrix, RefreshDatabase, TurnsAccountingPoliciesOn;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildShop('mx-till@abaad.om');
        $this->lama->update(['returns_terms' => BoutiqueReturns::TERMS_SELLABLE, 'returns_terms_ref' => 'ع 1']);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array<string, array{string, string, string}> */
    public static function cells(): array
    {
        $cells = [];
        foreach (['keys off (production today)' => 'off', 'keys on' => 'on', 'keys on + sale accrual' => 'accrual'] as $label => $keys) {
            foreach (['before the sheet' => 'before', 'after the sheet, unpaid' => 'after', 'after payout' => 'paid'] as $when => $timing) {
                foreach (['partial (2 to 1)' => 'partial', 'full cancel' => 'full'] as $shape => $kind) {
                    $cells["$label | $when | $shape"] = [$keys, $timing, $kind];
                }
            }
        }

        return $cells;
    }

    /** يُنفَّذ الإرجاعُ بالبابِ الحقيقيّ — والمكرّرُ بالطلب نفسِه */
    private function doReturn(Order $order, OrderItem $item, string $kind, string $timing = 'before')
    {
        /*
         * وبيعةُ الصندوق خرجت ساعةَ بيعها: حذفُها قبل الورقة يقول حالَ القطعتين — عادتا سليمتين
         * إلى الرفّ؛ وبلا جوابٍ «لم يُتحقَّق منهما» (`BoutiqueReturns::onCancelBeforeSheet`، قرار المالك).
         * وكذلك تصحيحُ كمّيّتها قبل الورقة يقول حالَ القطعة الناقصة: عادت سليمة (`onDecreaseBeforeSheet`).
         * وبعد الورقة ما لم يُستلم ينتظر كما كان.
         */
        return $kind === 'partial'
            ? $this->put(route('admin.orders.items.update', [$order->number, $item->id]), ['quantity' => 1, 'reason' => 'رُدّت قطعة', 'settle' => 'refunded', 'payment_method' => 'نقدي']
                + ($timing === 'before' ? ['pieces' => ['sellable' => 1]] : []))
            : $this->delete(route('admin.orders.destroy', $order->number), $timing === 'before' ? ['lines' => [$item->id => ['sellable' => 2]]] : []);
    }

    #[DataProvider('cells')]
    public function test_a_cash_sale_returned_through_the_till_door_moves_the_boutique_share_cash_and_shelf_exactly(string $keys, string $timing, string $kind): void
    {
        $keys !== 'off' && $this->keysOn(accrual: $keys === 'accrual');
        $accrued = $keys === 'accrual';
        $order = $this->till([['bag', 2]]);
        $this->till([['bag', 1]]);
        $item = OrderItem::where('order_id', $order->id)->firstOrFail();
        $this->assertSame([150.0, 150.0, 47, $accrued ? 135.0 : 0.0], [$this->bal('sales'), $this->bal('cash'), $this->shelf($this->bag), $this->bal('boutique_payable')]);
        $this->assertSame(['qty' => 3.0, 'gross' => 150.0, 'commission' => 15.0, 'net' => 135.0, 'lines' => 1], $this->statement());

        // تصحيحُ الكمّيّة في يوم البيع وحده — فالورقةُ في ذلك اليوم نفسِه حين يُراد «بعدها»
        if ($kind === 'partial') {
            if ($timing !== 'before') {
                Carbon::setTestNow('2027-02-10 11:00:00');
                $this->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02'])->assertSessionHasNoErrors();
                $timing === 'paid' && $this->payExpense(BoutiqueSettlement::firstOrFail());
            }
            Carbon::setTestNow('2027-02-10 13:00:00');
        } else {
            if ($timing !== 'before') {
                $sheet = $this->issueSheet();
                $timing === 'paid' && $this->payExpense($sheet);
            }
            $this->returnDay($timing !== 'before');
        }
        $before = $this->snap();
        $q = $kind === 'partial' ? 1 : 2;           // قطعٌ رُدّت

        $this->doReturn($order, $item, $kind, $timing)->assertSessionHasNoErrors();
        $once = $this->snap();

        if ($timing === 'before') {
            $left = 3 - $q;
            $expect = [
                'statement' => [$before['statement'], ['qty' => (float) $left, 'gross' => 50.0 * $left, 'commission' => 5.0 * $left, 'net' => 45.0 * $left, 'lines' => 1]],
                'sales' => [150.0, 150.0 - 50.0 * $q], 'cash' => [150.0, 150.0 - 50.0 * $q], 'bag' => [47, 47 + $q],
            ] + ($accrued ? ['2160' => [135.0, 45.0 * $left]] : []);
        } else {
            $expect = [
                'sales' => [150.0, 150.0 - 50.0 * $q], 'cash' => [150.0, 150.0 - 50.0 * $q],
                'boutique_returns' => [0, 1], 'return_notes' => [[], [[BoutiqueReturn::AWAITING, 45.0 * $q, BoutiqueReturn::PENDING]]],
            ];
        }
        // [قيود, سطور] — تصحيحُ الكمّيّة يعكس قيدَ البيع ويكتب بديلَه وقيدَ الرجوع؛ والإلغاءُ يعكس وحدَه (ومع قيد يوم البيع يعكس الحصّةَ أيضًا)
        $entries = $kind === 'partial' ? [3, 7] : [1, 2];
        $accrued && $timing === 'before' && $entries = $kind === 'partial' ? [5, 11] : [2, 4];
        // عددُ القيود المكتوبة وسطورُها ثابتٌ لكلّ حالة: يُعرف منه أنّ لا شيءَ كُتب مرّتين
        $expect += ['entries' => [$before['entries'], $before['entries'] + $entries[0]], 'journal_lines' => [$before['journal_lines'], $before['journal_lines'] + $entries[1]]];
        ksort($expect);
        $moved = $this->moved($before, $once);
        ksort($moved);
        $this->assertSame($expect, $moved);
        $this->assertSame($timing === 'before' ? [] : [$before['sheets'], $before['2160'], $before['1370'], $before['bag'], $before['payable']],
            $timing === 'before' ? [] : [$once['sheets'], $once['2160'], $once['1370'], $once['bag'], $once['payable']], 'بعد الورقة: لا يتحرّك مستحقُّ الورقة قبل استلام القطعة');
        $this->assertSame(0.0, $once['tax']);
        $this->assertBooksSound('بعد الإرجاع من الصندوق');

        // والضغطةُ المكرّرة (الطلبُ نفسُه ثانيةً) لا تكتب
        $this->doReturn($order, $item, $kind, $timing);
        $this->assertSame($once, $this->snap(), 'المكرَّر كتب');
        $this->assertBooksSound('بعد المكرَّر');

        // وبعد الورقة: استلامُ القطعة هو ما يحرّك مستحقَّ البوتيك — يخفّض غيرَ المسدَّدة، أو مطالبةٌ بعد السداد
        if ($timing !== 'before') {
            $note = BoutiqueReturn::firstOrFail();
            BoutiqueReturns::receive($note, $q, 0, 'استُلمت');
            $done = $this->snap();
            $this->assertSame($timing === 'after'
                ? ['2160' => [135.0, 135.0 - 45.0 * $q], 'payable' => [[135.0], [135.0 - 45.0 * $q]]]
                : ['1370' => [0.0, 45.0 * $q]], array_intersect_key($this->moved($once, $done), array_flip(['2160', '1370', 'payable'])));
            $this->assertSame([47, 47 + $q], [$once['bag'], $done['bag']], 'القطعةُ تعود إلى الرفّ باستلامها لا قبله');
            $this->assertSame($timing === 'after' ? BoutiqueReturn::REDUCED : BoutiqueReturn::CLAIM, $note->fresh()->status);
            $this->assertBooksSound('بعد استلام القطعة');

            // واستلامٌ ثانٍ مردود، لا يكتب
            try {
                BoutiqueReturns::receive($note->fresh(), $q, 0, 'ثانيةً');
                $this->fail('استُلمت القطعةُ مرّتين');
            } catch (SettlementRefused) {
            }
            $this->assertSame($done, $this->snap());
        }
    }

    /**
     * نافذةُ خطرٍ موثّقة: ما دامت القطعةُ المردودةُ بعد الورقة لم تُستلم يبقى مستحقُّ الورقة غيرِ المسدّدة كاملًا،
     * فمن سدّدها قبل الاستلام دفع ثمنَ قطعةٍ رُدّت. ثمّ يُستلم المرتجعُ فيصير مطالبةً على البوتيك (1370) لا تُسقَط.
     */
    public function test_paying_the_sheet_before_the_returned_piece_is_received_documents_the_window_then_it_becomes_a_claim(): void
    {
        $order = $this->till([['bag', 2]]);
        $this->till([['bag', 1]]);
        $sheet = $this->issueSheet();
        $this->returnDay(true);
        $this->delete(route('admin.orders.destroy', $order->number))->assertSessionHasNoErrors();
        $this->assertSame([135.0, [135.0]], [$this->bal('boutique_payable'), $this->snap()['payable']], 'الورقةُ تدين بثمن قطعتين رُدّتا');

        $this->payExpense($sheet);
        $this->assertSame([865.0, 0.0], [$this->bank(), $this->bal('boutique_payable')], 'دُفع للبوتيك ثمنُ القطعتين المردودتين');

        BoutiqueReturns::receive(BoutiqueReturn::firstOrFail(), 2, 0, 'استُلمتا');
        $this->assertSame([90.0, BoutiqueReturn::CLAIM, 49], [$this->bal('boutique_receivable'), BoutiqueReturn::firstOrFail()->status, $this->shelf($this->bag)], 'مطالبةٌ لا تُسقَط');
        $this->assertBooksSound('بعد السداد ثمّ الاستلام');
    }

    /** وبلا شرطِ اتّفاقيةٍ موثّقٍ يُستلم المرتجعُ فينتظر المحاسب ولا ينقص مستحقُّ الورقة — لا يُسقَط ولا يُحسم وحده */
    public function test_without_documented_terms_the_received_piece_waits_for_the_accountant_and_changes_no_money(): void
    {
        $this->lama->update(['returns_terms' => null, 'returns_terms_ref' => null]);
        $order = $this->till([['bag', 2]]);
        $this->till([['bag', 1]]);
        $this->issueSheet();
        $this->returnDay(true);
        $this->delete(route('admin.orders.destroy', $order->number))->assertSessionHasNoErrors();
        $before = $this->snap();

        BoutiqueReturns::receive(BoutiqueReturn::firstOrFail(), 2, 0, 'استُلمتا');
        $after = $this->snap();
        $this->assertSame(['bag', 'return_notes'], array_keys($this->moved($before, $after)));
        $this->assertSame([BoutiqueReturn::REVIEW, 90.0], [BoutiqueReturn::firstOrFail()->status, (float) BoutiqueReturn::firstOrFail()->amount]);
        $this->assertSame([135.0, 0.0], [$after['2160'], $after['1370']]);
    }
}
