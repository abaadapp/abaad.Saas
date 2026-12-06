<?php

namespace App\Support;

use App\Models\SocialProtectionRate;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use RuntimeException;

/**
 * ═══ اشتراكاتُ الحماية الاجتماعية — من جدولٍ يكتبه المحاسب، لا من الكود ═══
 *
 * لا نسبةَ ولا سقفَ ولا تاريخَ هنا: اللجنةُ ثبّتت النسبَ والسقفَ بالنصّ، لكنّها لم تحسم
 * تواريخَ السريان (قراءتان ممكنتان)، فالتواريخُ إعداداتٌ في صفوف `social_protection_rates`.
 * والكودُ يطبّق ما في الصفوف السارية في **آخر يومٍ من شهر المسيرة**، ولا يطبّق شيئًا إن لم تكن.
 *
 * والسقفُ يقيّد **الأجرَ المحتسب** لا الاشتراك: `نسبة × min(الأجر، السقف)` — ولا سقفَ إلّا لصفٍّ كُتب له.
 * وصفّان لفرعٍ وجهةٍ واحدةٍ يتداخل سريانُهما لا يُحسبان معًا: يُرفض الحفظ، ويُرفض الاعتماد إن وُجدا.
 */
final class SocialProtection
{
    public const PARTIES = ['employer', 'employee'];

    public const BASES = ['gross', 'basic'];

    /** @return Collection<int, SocialProtectionRate> الصفوفُ السارية في يومٍ بعينه */
    public static function rowsOn(int $businessId, Carbon $day): Collection
    {
        $d = $day->toDateString();

        return SocialProtectionRate::where('business_id', $businessId)
            ->whereDate('effective_from', '<=', $d)
            ->where(fn ($q) => $q->whereNull('effective_to')->orWhereDate('effective_to', '>=', $d))
            ->orderBy('branch_code')->orderBy('party')->orderBy('id')->get();
    }

    /** يرفض صفّين سارِيَين لفرعٍ وجهةٍ واحدة — فلا يُعدّ اشتراكٌ مرّتين */
    public static function assertUnambiguous(Collection $rows): void
    {
        $seen = [];
        foreach ($rows as $row) {
            $key = mb_strtolower(trim($row->branch_code)).'|'.$row->party;
            if (isset($seen[$key])) {
                throw new RuntimeException(__('في جدول نسب الحماية الاجتماعية صفّان ساريان للفرع «:b» والجهة نفسها — صحّح التواريخ ثم اعتمد.', ['b' => $row->branch_code]));
            }
            $seen[$key] = true;
        }
    }

    /**
     * يرفض حفظ صفٍّ يتداخل سريانُه مع صفٍّ آخر لفرعه وجهته.
     *
     * @throws RuntimeException
     */
    public static function assertNoOverlap(int $businessId, string $branch, string $party, string $from, ?string $to, ?int $ignoreId = null): void
    {
        $others = SocialProtectionRate::where('business_id', $businessId)->where('party', $party)
            ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))->get()
            ->filter(fn ($r) => mb_strtolower(trim($r->branch_code)) === mb_strtolower(trim($branch)));

        foreach ($others as $o) {
            $oFrom = $o->effective_from->toDateString();
            $oTo = $o->effective_to?->toDateString();
            // [from, to] تتقاطع مع [oFrom, oTo] ما لم يسبق أحدُهما الآخرَ كلَّه (النهايةُ المفتوحة = لا نهاية)
            if (($to === null || $to >= $oFrom) && ($oTo === null || $oTo >= $from)) {
                throw new RuntimeException(__('يتداخل سريانُ هذا الصفّ مع صفٍّ آخر للفرع «:b» والجهة نفسها.', ['b' => $branch]));
            }
        }
    }

    /**
     * ما يُحتسب لموظفٍ بالبيسة.
     *
     * @param  Collection<int, SocialProtectionRate>  $rows
     * @return array{employer: int, employee: int}
     */
    public static function compute(Collection $rows, int $basic, int $allowances): array
    {
        $out = ['employer' => 0, 'employee' => 0];
        foreach ($rows as $row) {
            $base = $row->wage_basis === 'basic' ? $basic : $basic + $allowances;
            if ($row->ceiling !== null) {
                $base = min($base, PayrollMoney::of($row->ceiling));
            }
            $out[$row->party] += PayrollMoney::percent(max(0, $base), (string) $row->rate_percent);
        }

        return $out;
    }
}
