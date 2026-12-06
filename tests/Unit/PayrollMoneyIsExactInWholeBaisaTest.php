<?php

namespace Tests\Unit;

use App\Support\PayrollMoney;
use PHPUnit\Framework\TestCase;

/** حسابُ الرواتب الجديد بأعدادٍ صحيحة من البيسات: لا عائمةَ تُنقص بيسةً في 0.1 + 0.2 */
class PayrollMoneyIsExactInWholeBaisaTest extends TestCase
{
    public function test_a_decimal_string_is_read_literally(): void
    {
        $this->assertSame(12345, PayrollMoney::of('12.345'));
        $this->assertSame(12500, PayrollMoney::of('12.5'));
        $this->assertSame(12000, PayrollMoney::of('12'));
        $this->assertSame(0, PayrollMoney::of(null));
        $this->assertSame(-1500, PayrollMoney::of('-1.5'));
        $this->assertSame(12346, PayrollMoney::of('12.3455'), 'نصفُ بيسةٍ يُقرَّب لأعلى');
        $this->assertSame(1100, PayrollMoney::of(1.1));
        $this->assertSame(100, PayrollMoney::of(1.0E-1));
    }

    public function test_percent_and_division_round_half_up_in_integers(): void
    {
        $this->assertSame(330000, PayrollMoney::percent(3000000, '11.000'));
        $this->assertSame(22500, PayrollMoney::percent(4500000, '0.500'));
        $this->assertSame(1, PayrollMoney::percent(7, '7.500'), '0.525 بيسة → 1');
        $this->assertSame(0, PayrollMoney::percent(6, '7.500'), '0.45 بيسة → 0');
        $this->assertSame(8333, PayrollMoney::divide(100000, 12));
        $this->assertSame('12.050', PayrollMoney::dec(12050));
        $this->assertSame('0.007', PayrollMoney::dec(7));
    }
}
