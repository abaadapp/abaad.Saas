<?php

namespace Tests\Support;

use App\Support\AccountingPolicies;
use Illuminate\Support\Facades\DB;

/**
 * يشغّل سياسةً محاسبيّةً لمتجرٍ في الاختبار — كما يكتبها بابُها، والسجلُّ الحقيقيّ متاحًا.
 *
 * السياساتُ كلُّها غيرُ متاحةٍ كما تُشحن (`AccountingPolicies::REGISTRY`)، فلا يشغّلها على الإنتاج
 * صفٌّ ولا إعداد. والاختبارُ يقيسها مشغّلةً: يُبدل السجلَّ بنسخته متاحةً (`fake`)، ويكتب صفَّ المتجر
 * بلحظة التشغيل — ويُرجع السجلَّ بعده.
 */
trait TurnsAccountingPoliciesOn
{
    use ClassifiesLegacyBoutiques;

    protected function policyOn(int $businessId, string $key, bool $on = true, ?string $since = null): void
    {
        AccountingPolicies::fake(array_map(fn (array $entry) => ['available' => true] + $entry, AccountingPolicies::REGISTRY));

        $name = AccountingPolicies::PREFIX.$key;
        DB::table('settings')->where('business_id', $businessId)->where('key', $name)->delete();
        if ($on) {
            DB::table('settings')->insert([
                'business_id' => $businessId, 'key' => $name, 'value' => ($since === null ? now()->startOfSecond() : \Illuminate\Support\Carbon::parse($since)->startOfDay())->format('Y-m-d\TH:i:sP'),
                'created_at' => now(), 'updated_at' => now(),
            ]);
        }
    }

    protected function tearDownTurnsAccountingPoliciesOn(): void
    {
        AccountingPolicies::fake(null);
    }
}
