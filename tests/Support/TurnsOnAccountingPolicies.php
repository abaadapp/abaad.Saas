<?php

namespace Tests\Support;

use App\Support\AccountingPolicies;
use Illuminate\Support\Facades\DB;

/**
 * يُتيح سياساتٍ محاسبيّةً في سجلٍّ بديل ويشغّلها لمتاجرَ بعينها — كما يقع بعد اعتماد المحاسب
 * وإتاحتها وتشغيل صاحب النشاط لها (`AccountingPolicies`).
 *
 * الإنتاجُ يشحنها كلَّها غيرَ متاحة ومطفأة؛ واختبارُ ما تفعله السياسةُ مشغّلةً يقول ذلك
 * صراحةً بهذه الأداة، ولا يمسّ السجلَّ الحقيقيّ. ويُعاد السجلُّ بعد كلّ اختبار.
 */
trait TurnsOnAccountingPolicies
{
    use ClassifiesLegacyBoutiques;

    /** @param  int|list<int>  $businessIds */
    protected function turnOnPolicy(int|array $businessIds, string ...$keys): void
    {
        $registry = AccountingPolicies::registry();
        foreach ($keys as $key) {
            $registry[$key] = ['available' => true] + $registry[$key];
            $registry[$key]['available'] = true;
        }
        AccountingPolicies::fake($registry);

        foreach ((array) $businessIds as $businessId) {
            foreach ($keys as $key) {
                DB::table('settings')->where('business_id', $businessId)->where('key', AccountingPolicies::PREFIX.$key)->delete();
                DB::table('settings')->insert([
                    'business_id' => $businessId, 'key' => AccountingPolicies::PREFIX.$key,
                    'value' => now()->subMinute()->startOfSecond()->format('Y-m-d\TH:i:sP'),
                    'created_at' => now(), 'updated_at' => now(),
                ]);
            }
        }
    }

    protected function tearDownTurnsOnAccountingPolicies(): void
    {
        AccountingPolicies::fake(null);
    }
}
