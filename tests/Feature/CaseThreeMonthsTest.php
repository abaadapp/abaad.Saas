<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\Setting;
use App\Support\BooksPeriod;
use App\Support\BranchReports;
use App\Support\CustomerInvoices;
use App\Support\CustomerPurchases;
use App\Support\Demo;
use App\Support\Profitability;
use App\Support\ReportingPeriod;
use App\Support\StandaloneInvoiceSales;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\CarriesCase3Shop;
use Tests\TestCase;

/**
 * كلُّ مؤشّرٍ يقرأ ما هو له في شهره: بطاقةُ المبيعات (طلباتٌ بيومها + فواتيرُ بقيودها) وإجماليُّ العميل من مصدرهما،
 * والتقريرُ ومقارنةُ الفروع من الدفتر بيومِ القيد. السالبُ الصحيحُ يبقى ظاهرًا (خصمٌ في شهرٍ بعد شهر بيعٍ لطلبٍ قائم).
 *
 * ═══ وما يُعلَن ولا يُصلَح هنا ═══
 *
 * البطاقةُ طلباتيّةٌ: طلبٌ ملغى يخرج من شهر بيعه كلِّه — وهذا main لأيّ إلغاء (الحالةُ الضابطة S4 بلا خصم). والتقريرُ دفتريّ: البيعةُ في
 * شهرها وعكسُها في شهر الإلغاء. فبين البطاقة والتقرير فرقٌ بين الأشهر لطلبٍ ألغي في شهرٍ بعد بيعه — قديمٌ لا من #382، وجمعُهما على
 * أساسٍ واحدٍ قرارٌ للمالك (يغيّر البطاقة لكلّ المتاجر). المجموعُ عبر الأشهر واحد: صفر.
 */
class CaseThreeMonthsTest extends TestCase
{
    use CarriesCase3Shop;
    use RefreshDatabase;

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

    private function at(string $day): void
    {
        Carbon::setTestNow("2027-$day 10:00:00");
    }

    /** @return array<string, mixed> */
    private function read(): array
    {
        // «كل الفروع» كالتقرير: فاتورةُ الشهر المجمَّعة بلا فرع لا تُعدّ إلّا فيها (`StandaloneInvoiceSales`)
        session()->forget('current_branch');
        $bid = (int) $this->shop->id;
        $out = [];
        foreach (['2027-01', '2027-02'] as $m) {
            $p = ReportingPeriod::month($m);
            $card = collect(Demo::adminStats(true, $p))->first(fn ($c) => ($c['icon'] ?? null) === 'trending-up');
            $branches = BranchReports::branches($bid, $p);
            $branch = collect($branches['rows'] ?? $branches)->first();
            $out[$m] = [
                'card' => (float) preg_replace('/[^\d.\-]/', '', str_replace('−', '-', (string) $card['value'])),
                'report' => Profitability::summary($bid, $p->start, $p->end)['sales'],
                'branch' => $branch['sales'],
            ];
        }
        $out['total_spent'] = CustomerPurchases::total(CustomerPurchases::apply(Customer::where('id', $this->hotel->id))->first());

        return $out;
    }

    /** @return array{0: CustomerInvoice, 1: Order} */
    private function sale(string $day): array
    {
        $this->at($day);
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);

        return [$invoice, $invoice->orders()->firstOrFail()];
    }

    private function discount($invoice, $order, string $day): void
    {
        $this->at($day);
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id]));
    }

    public function test_sale_and_discount_in_january_cancel_in_february(): void
    {
        [$invoice, $order] = $this->sale('01-10');
        $this->discount($invoice, $order, '01-10');
        $this->at('02-15');
        $this->assertNull($this->c3Cancel($order));

        $r = $this->read();
        // البطاقة: الطلبُ الملغى خارج شهر بيعه كلِّه، وخصمُه معه (لا −10)
        $this->assertSame([0.0, 0.0, 0.0], [$r['2027-01']['card'], $r['2027-02']['card'], $r['total_spent']]);
        // والتقرير ومقارنةُ الفروع من الدفتر بيومه: 110 ثم −110، والمجموع صفر
        $this->assertSame([110.0, -110.0], [$r['2027-01']['report'], $r['2027-02']['report']]);
        $this->assertSame([$r['2027-01']['report'], $r['2027-02']['report']], [$r['2027-01']['branch'], $r['2027-02']['branch']]);
        $this->assertSame(0.0, round($r['2027-01']['report'] + $r['2027-02']['report'], 3));
    }

    public function test_sale_in_january_discount_and_cancel_in_february(): void
    {
        [$invoice, $order] = $this->sale('01-10');
        $this->discount($invoice, $order, '02-12');
        $this->at('02-15');
        $this->assertNull($this->c3Cancel($order));

        $r = $this->read();
        $this->assertSame([0.0, 0.0, 0.0], [$r['2027-01']['card'], $r['2027-02']['card'], $r['total_spent']]);
        $this->assertSame([120.0, -120.0], [$r['2027-01']['report'], $r['2027-02']['report']]);
        $this->assertSame(0.0, round($r['2027-01']['report'] + $r['2027-02']['report'], 3));
    }

    public function test_a_discount_in_a_later_month_on_a_live_order_stays_visible_as_a_negative(): void
    {
        [$invoice, $order] = $this->sale('01-10');
        $this->discount($invoice, $order, '02-12');

        $r = $this->read();
        // −10 في شباط صحيحٌ: الطلبُ قائمٌ والخصمُ حدثُ شباط — وتطابق البطاقةُ التقريرَ والفروعَ في الشهرين
        $this->assertSame([120.0, -10.0, 110.0], [$r['2027-01']['card'], $r['2027-02']['card'], $r['total_spent']]);
        foreach (['2027-01', '2027-02'] as $m) {
            $this->assertSame($r[$m]['card'], $r[$m]['report'], $m);
            $this->assertSame($r[$m]['card'], $r[$m]['branch'], $m);
        }
    }

    public function test_the_control_a_plain_cancel_in_a_later_month_behaves_the_same_on_the_card(): void
    {
        [$invoice, $order] = $this->sale('01-10');
        $this->at('02-15');
        $this->assertNull($this->c3Cancel($order));

        $r = $this->read();
        // main: بلا أيّ خصم — البطاقة صفرٌ في الشهرين والتقريرُ 120 ثم −120. الفرقُ بين الأساسين قديمٌ لا من الحالة ٣
        $this->assertSame([0.0, 0.0], [$r['2027-01']['card'], $r['2027-02']['card']]);
        $this->assertSame([120.0, -120.0], [$r['2027-01']['report'], $r['2027-02']['report']]);
    }

    public function test_a_closed_january_does_not_change_the_cards_when_february_cancels(): void
    {
        [$invoice, $order] = $this->sale('01-10');
        $this->discount($invoice, $order, '01-10');
        Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => BooksPeriod::SETTING], ['value' => '2027-01-31']);
        $this->at('02-15');
        $this->assertNull($this->c3Cancel($order));

        $r = $this->read();
        $this->assertSame([0.0, 0.0, 0.0], [$r['2027-01']['card'], $r['2027-02']['card'], $r['total_spent']]);
        $this->assertSame([110.0, -110.0], [$r['2027-01']['report'], $r['2027-02']['report']]);
    }

    public function test_a_consolidated_invoice_with_one_cancelled_order_counts_the_other_with_its_own_discount(): void
    {
        $this->hotel->update(['monthly_billing' => true, 'payment_terms_days' => 30]);
        $this->at('01-10');
        $a = $this->c3Sale([[$this->bag, 1], [$this->rose, 4]]);
        $b = $this->c3Sale([[$this->rose, 3]]);
        $invoice = CustomerInvoices::consolidate($this->hotel, [$a->id, $b->id], [], $this->owner->id)->fresh();
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $a->id]));
        $this->at('01-20');
        $this->assertNull($this->c3Cancel($b));

        $r = $this->read();
        $this->assertSame([110.0, 110.0], [$r['2027-01']['card'], $r['total_spent']], 'A (120) less its own 10; B is cancelled and not counted');
        $this->assertSame($r['2027-01']['card'], $r['2027-01']['report']);

        $this->assertNull($this->c3Cancel($a));
        $r = $this->read();
        $this->assertSame([0.0, 0.0], [$r['2027-01']['card'], $r['total_spent']]);
    }

    public function test_another_shop_is_never_counted(): void
    {
        [$invoice, $order] = $this->sale('01-10');
        $this->discount($invoice, $order, '02-12');
        $other = Business::create(['name' => 'متجر آخر', 'type' => 'محل ورد', 'status' => 'نشط']);

        $this->assertSame(0.0, StandaloneInvoiceSales::total($other->id, Carbon::parse('2027-01-01'), Carbon::parse('2027-03-01')));
        $this->assertSame(-10.0, StandaloneInvoiceSales::total($this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01')));
    }
}
