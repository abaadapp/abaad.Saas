<?php

use App\Support\Addons\IntegrationAddons;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * الشركةُ الجديدة تطلب تكاملاتِها المدفوعة — من أيّ بابٍ أُنشئت (قرار المالك 2026-12-16).
 *
 * ═══ ما تكتبه ═══
 *
 *   ١. واتساب بزنس، وواتساب API، وإنستقرام: تُعرض للطلب «حسب الطلب» في كلّ الباقات. **بلا سعر**:
 *      لا يُكتب سعرٌ هنا ولا يُعتمد — التاجرُ يطلب عرضًا ومديرُ المنصّة يسعّره لكلّ طلب، ولا تسري قبل السداد.
 *   ٢. «الهدايا والطلبات المخصّصة» تُشترى في الباقة الأساسيّة أيضًا — بسعرها القائم في الكتالوج كما هو.
 *
 * ═══ وما لا تمسّه ═══
 *
 * لا شركةَ ولا اتفاقَ ولا استحقاقَ ولا فاتورة: الشركاتُ القائمة كما هي حرفًا بحرف، والتكاملاتُ الثلاث
 * لا تُعرض عليها أصلًا (`AddonOrders::offeredTo`). ولا تغيّر سعرًا في الكتالوج، ولا تُبدّل صفًّا كتبه
 * مديرُ المنصّة: ما سُعّر أو عُرض أو رُبط بالأساسيّة بيده يبقى كما كتبه.
 */
return new class extends Migration
{
    public function up(): void
    {
        IntegrationAddons::offer();

        $gift = DB::table('subscription_addons')->where('code', 'gift_orders')->value('id');
        $basic = DB::table('plans')->where('code', 'basic')->pluck('id');
        foreach ($gift ? $basic : [] as $planId) {
            $exists = DB::table('subscription_addon_plans')
                ->where('subscription_addon_id', $gift)->where('plan_id', $planId)->exists();
            if (! $exists) {
                DB::table('subscription_addon_plans')->insert([
                    'subscription_addon_id' => $gift, 'plan_id' => $planId, 'mode' => 'eligible',
                    'created_at' => now(), 'updated_at' => now(),
                ]);
            }
        }
    }

    /**
     * التراجعُ بالكود وحدَه آمن: الصفوفُ تبقى معروضةً ولا يقرؤها الكودُ السابق إلّا «حسب الطلب» لا تسري
     * بلا اعتمادٍ وسداد. فلا يُحذف هنا شيءٌ قد يكون مديرُ المنصّة بنى عليه طلبًا.
     */
    public function down(): void {}
};
