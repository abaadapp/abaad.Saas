<?php

namespace App\Support;

/**
 * المال بالبيسة أعدادًا صحيحة — لا عائمةَ في حسابات الرواتب الجديدة (مكافأة الخدمة، الحماية الاجتماعية، الجزاء).
 *
 * العُمانيُّ ثلاثُ خانات عشريّة (1 ر.ع = 1000 بيسة). والقيمُ تُقرأ من أعمدة `decimal(…,3)` نصوصًا
 * فتُحلَّل حرفيًّا بلا مرورٍ بالعائم، والتقريبُ دائمًا «نصفٌ لأعلى» بالأعداد الصحيحة.
 */
final class PayrollMoney
{
    /** «12.345» ← 12345 — نصٌّ عشريٌّ حرفيّ أو رقمٌ؛ ما زاد على ثلاث خانات يُقرَّب نصفًا لأعلى */
    public static function of(mixed $value): int
    {
        if ($value === null || $value === '') {
            return 0;
        }

        $s = is_string($value) ? trim($value) : number_format((float) $value, 3, '.', '');
        if (preg_match('/[eE]/', $s) || ! preg_match('/^[+-]?\d*(?:\.\d*)?$/', $s) || $s === '' || $s === '.') {
            $s = number_format((float) $s, 3, '.', '');
        }

        $negative = str_starts_with($s, '-');
        $s = ltrim($s, '+-');
        [$whole, $frac] = array_pad(explode('.', $s, 2), 2, '');
        $whole = $whole === '' ? '0' : $whole;
        $baisa = ((int) $whole) * 1000 + (int) str_pad(substr($frac, 0, 3), 3, '0');
        if (strlen($frac) > 3 && (int) $frac[3] >= 5) {
            $baisa++;
        }

        return $negative ? -$baisa : $baisa;
    }

    /** 12345 ← «12.345» */
    public static function dec(int $baisa): string
    {
        $sign = $baisa < 0 ? '-' : '';
        $abs = abs($baisa);

        return sprintf('%s%d.%03d', $sign, intdiv($abs, 1000), $abs % 1000);
    }

    /** للقيد وحده: `Ledger::post` يأخذ المبلغَ عائمًا ويقرّبه إلى ثلاث خانات فيعود إلى القيمة نفسها */
    public static function amount(int $baisa): float
    {
        return (float) self::dec($baisa);
    }

    /** نسبةٌ مئويّة (نصٌّ بثلاث خانات «11.000») من مبلغٍ بالبيسة — نصفٌ لأعلى، أعدادٌ صحيحة */
    public static function percent(int $baisa, string $ratePercent): int
    {
        $milli = self::of($ratePercent);

        return intdiv($baisa * $milli + 50000, 100000);
    }

    /** مبلغٌ ÷ عددٍ صحيح — نصفٌ لأعلى */
    public static function divide(int $baisa, int $by): int
    {
        return intdiv($baisa * 2 + $by, $by * 2);
    }
}
