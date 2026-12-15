<?php

namespace Tests\Feature;

use App\Models\CustomerCreditNote;
use App\Support\CustomerPayments;
use App\Support\DocumentEntryMatch;
use App\Support\OrderStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\CarriesCase3Shop;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * برهانٌ بالأرقام للحالة ٣: فاتورة 120 (قطعة بوتيك 80 + ورد 40)، خصمٌ 10 على الورد يسمّي الطلب، ثمّ إلغاء الطلب كاملًا.
 * الأرقام من الكود الفعليّ؛ وإن وُضع `CASE3_PROOF_DIR` كُتبت لقطاتُ كلّ مرحلة هناك (JSON) لتُبنى منها وثيقةُ البرهان.
 * والدفعُ يقع بعد الإصدار وقبل الخصم (وإلّا لا يكون «مدفوعًا 120» بعد أن صار الباقي 110).
 */
class CaseThreeEntriesProofTest extends TestCase
{
    use CarriesCase3Shop;
    use RefreshDatabase;
    use TurnsOnAccountingPolicies;

    protected function setUp(): void
    {
        parent::setUp();
        $this->case3Shop();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public static function fundings(): array
    {
        return ['unpaid' => [0.0], 'part_paid_50' => [50.0], 'fully_paid_120' => [120.0]];
    }

    #[DataProvider('fundings')]
    public function test_discount_then_cancel_ends_at_zero_with_the_real_entries(float $paid): void
    {
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);
        $order = $invoice->orders()->firstOrFail();
        if ($paid > 0) {
            CustomerPayments::record($this->shop->id, $this->hotel, $paid, ['method' => 'نقدي'], [$invoice->id => $paid], $this->owner->id);
        }
        $s1 = $this->c3Snap($invoice, $order);

        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id]));
        $s2 = $this->c3Snap($invoice, $order);

        $this->assertNull($this->c3Cancel($order));
        $s3 = $this->c3Snap($invoice, $order);

        if ($dir = getenv('CASE3_PROOF_DIR')) {
            file_put_contents($dir.'/funding-'.(int) $paid.'.json', json_encode(['paid' => $paid, 's1' => $s1, 's2' => $s2, 's3' => $s3], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        }

        // بعد الإصدار: 120 إيراد
        $this->assertSame(120.0, round($s1['sales_4100'] + $s1['shares_4190'] - $s1['returns_4900'], 3), 'stage 1 gross sales');
        // بعد الخصم: الإيراد ناقص 10
        $this->assertSame(10.0, $s2['returns_4900'], 'discount hits 4900');
        $this->assertSame(1, $s2['note_count']);
        // بعد الإلغاء: صافي الإيراد صفر، لا بقيّة خاطئة
        $this->assertSame(OrderStatus::CANCELLED, $s3['order_status']);
        $this->assertSame(0.0, round($s3['sales_4100'] - $s3['returns_4900'] - $s3['shares_4190'], 3), 'net revenue zero');
        $this->assertSame(0.0, $s3['report']['net_revenue']);
        $this->assertSame(0.0, $s3['report']['gross_profit']);
        $this->assertSame(0.0, $s3['report']['net_profit']);
        $this->assertSame(-$paid, $s3['customer_receivable'], 'customer balance = minus collected');
        $this->assertSame($s1['cash'], $s3['cash'], 'no automatic refund');
        $this->assertSame($s1['bank'], $s3['bank']);
        $this->assertSame($s1['payments'], $s3['payments']);
        $this->assertSame(0, $s3['refund_rows']);
        $this->assertSame(0.0, $s3['boutique_payable_2160']);
        $this->assertSame(0.0, $s3['tax_payable']);
        // القطعةُ لا تعود إلى الرفّ بلا جواب (غير متحقَّق منها): تبقى خارجه — والوردُ يعود
        $this->assertSame(49.0, $s3['bag_shelf'], 'an unverified piece is not sellable stock');
        $this->assertSame(50.0, $s3['rose_shelf']);
        $this->assertSame(0.0, $s3['inventory_1400']);
        // المستندُ والقيد (أسئلةٌ للمحاسب لا حلول): إشعار الخصم يطبع 10 وقيدُه معكوس، وإشعار الإلغاء يطبع 110 بلا قيدٍ خاصّ به
        [$discount, $cancel] = $s3['notes'];
        $this->assertSame(10.0, $discount['printed']);
        $this->assertSame(['live'], array_map(fn ($e) => preg_replace('/#\d+ \((.*)\)/', '$1', $e), $discount['entries']));
        $this->assertSame(110.0, $cancel['printed']);
        $this->assertSame([], $cancel['entries']);
        $this->assertSame(0.0, $s3['invoice']['outstanding']);
        $this->assertSame(0.0, $s3['invoice']['effective_total']);
        // قيدُ 2 للبيعة + تكلفتها + الخصم + عكسه + عكس البيعة + عكس التكلفة = 6 قيود
        // 5 قيود: بيعة، تكلفتها، إشعار الخصم (حيّ)، عكس البيعة الجزئيّ، عكس التكلفة
        $this->assertSame(5, $s3['entry_count'] - ($paid > 0 ? 1 : 0));
        // وعكسُ البيعة الجزئيّ يساوي إشعارَ الإلغاء المطبوعَ تمامًا: 110
        $reversal = collect($s3['entries'])->first(fn ($e) => $e['reverses'] !== null && str_contains($e['source'], 'مبيعات'));
        $this->assertSame([['1300', 0.0, 110.0], ['4100', 110.0, 0.0]], array_map(fn ($l) => [$l['code'], $l['debit'], $l['credit']], $reversal['lines']));
        // مطابقةٌ تشغيليّة: الذمم التشغيليّة = دفتر الأستاذ، وميزان المراجعة متوازن، والمطبوع (من بيانات الورقة) = المخزَّن، ورصيد العميل الدائن = ما حُصّل
        foreach ([$s1, $s2, $s3] as $stage) {
            $this->assertTrue($stage['reconcile']['balanced'], 'receivables reconcile: '.json_encode($stage['reconcile']));
            $this->assertTrue($stage['trial']['balanced']);
        }
        $this->assertSame($paid, $s3['customer_credit']);
        $this->assertSame(0.0, $s3['customer_outstanding']);
        foreach ($s3['notes'] as $note) {
            $this->assertStringContainsString(number_format($note['printed'], 3), (string) $s3['paper'][$note['number']], 'the printed paper shows the stored amount');
        }
        $this->assertNotEmpty(array_filter($s3['activity'], fn ($d) => str_contains((string) $d, 'إشعار دائن')), 'the activity log records the notes');
        foreach ([$s1, $s2, $s3] as $i => $stage) {
            $this->assertSame([], DocumentEntryMatch::mismatches((int) $this->shop->id), 'stage '.($i + 1).' document vs entry');
        }
        $this->assertSame(2, $s3['note_count']);
    }
}
