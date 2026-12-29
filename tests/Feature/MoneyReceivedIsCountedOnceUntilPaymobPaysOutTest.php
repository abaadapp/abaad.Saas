<?php

namespace Tests\Feature;

use App\Models\PaymobSettlement;
use App\Support\Ledger;
use App\Support\PaymobSettlements;
use App\Support\Receipts;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\PaymobPayouts;
use Tests\TestCase;

/**
 * «مقبوضات الشهر» تجمع الصندوقَ والبنكَ وما عند Paymob — ولا تُقرأ رصيدَ بنك.
 *
 * يُحرَس: ما قُبض عبر Paymob لا يبلغ البنكَ قبل تسجيل تحويله، والتحويلُ لا يُعدّ قبضًا ثانيًا ولا إيرادًا ثانيًا — يُنقص
 * «تحت التسوية» بإجماليّه، ويزيد البنكَ بصافيه، والرسومُ وحدها تمسّ الربح. وتسجيلُه مرّتين يُردّ.
 */
class MoneyReceivedIsCountedOnceUntilPaymobPaysOutTest extends TestCase
{
    use PaymobPayouts;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        [$this->shop, $this->owner, $this->rose] = $this->openShop('cycle', 'owner@cycle.om');
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array{total: float, in: float, out: float, paymob: float, unattributed: float} */
    private function month(): array
    {
        return Receipts::between($this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01'));
    }

    private function income(): float
    {
        return round((float) Ledger::netRevenue($this->shop->id), 3);
    }

    public function test_a_payout_moves_the_money_to_the_bank_and_is_not_a_second_receipt(): void
    {
        $this->post(route('admin.finance.store'), ['kind' => 'owner_deposit', 'side' => 'cash', 'amount' => 50])->assertSessionHasNoErrors();
        $a = $this->paidLink(120.125);
        $b = $this->paidLink(79.875);
        $bank = $this->bank();
        $income = $this->income();

        // قُبض ٢٠٠ عند Paymob: في المقبوضات، لا في البنك ولا في الصندوق — وإيداعُ المالك ليس قبضًا
        $this->assertSame([200.0, 200.0], [$this->month()['total'], $this->month()['paymob']]);
        $this->assertSame(200.0, $this->clearing());
        $this->assertSame(50.0, Ledger::balance($this->shop->id, 'cash'));

        $this->settle([$a, $b], 4.125, 195.875);

        $this->assertSame(round($bank + 195.875, 3), $this->bank(), 'الصافي وحده يدخل البنك');
        $this->assertSame(0.0, $this->clearing());
        $this->assertSame(4.125, $this->fees());
        $this->assertSame(200.0, $this->month()['total'], 'التحويلُ ليس قبضًا ثانيًا');
        $this->assertSame($income, $this->income(), 'ولا إيرادًا ثانيًا');
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);

        // والمدفوعةُ نفسُها في تحويلٍ ثانٍ تُردّ
        try {
            $this->settle([$a], 0, 120.125);
        } catch (\Throwable) {
        }
        $this->assertSame(1, PaymobSettlement::where('business_id', $this->shop->id)->where('status', PaymobSettlements::POSTED)->count());
        $this->assertSame(round($bank + 195.875, 3), $this->bank());
    }
}
