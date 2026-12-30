<?php

namespace App\Support\Addons;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * الإضافاتُ الثلاثُ المستقلّة (واتساب بزنس، واتساب API، إنستقرام) في الكتالوج — صفوفُها ومن يزرعها.
 *
 * قرارُ المالك: تُنشأ لكلّ الباقات بلا اختيار سعر، وتبقى غيرَ معروضةٍ للبيع حتى يُعتمد سعرٌ.
 */
class IntegrationAddons
{
    public const ROWS = [
        'whatsapp_business_app' => ['واتساب بزنس (ربط تطبيق الأعمال)', 'WhatsApp Business app link', 'whatsapp_business_app', 210],
        'whatsapp_api' => ['واتساب API (رقم مستقلّ)', 'WhatsApp API (dedicated number)', 'whatsapp_api', 211],
        'instagram' => ['إنستقرام', 'Instagram', 'instagram', 212],
    ];

    /**
     * يزرع الإضافاتِ الثلاثَ لكلّ الباقات «تُشترى» — بلا سعرٍ وغيرَ معروضةٍ للبيع.
     *
     * يُعاد بلا تكرار (والاختباراتُ تعيده بعد اختبار تفريغٍ على PostgreSQL). لا يمسّ إضافةً قائمةً بالرمز نفسه، ولا يغيّر سعرًا ولا باقة. و`for_sale = false` يُبقيها خارج متجر
     * إضافات التاجر وخارج شرط الإطلاق (`PricingPolicy::checks` يفحص المعروضَ وحدَه)؛ ولا تدخل عرضًا
     * إلّا بسعرٍ صريحٍ يكتبه مديرُ المنصّة في طلب التسجيل.
     */
    /**
     * يعرضها للطلب «حسب الطلب» — بلا سعرٍ يُكتب (قرار المالك 2026-12-16).
     *
     * كلُّ شركةٍ جديدةٍ صار اتفاقُها يفصل التكاملات (`NewCompanyAgreement`)، فلا بدّ لها من طريقٍ إليها غيرِ
     * مديرِ المنصّة: تطلب عرضَ سعرٍ من متجر الإضافات، ولا يسري شيءٌ قبل اعتماد العرض وسداد فاتورته
     * (`AddonOrders`). ولا تُعرض إلّا على من فُصلت له (`AddonOrders::offeredTo`).
     *
     * لا يمسّ إضافةً سعّرها مديرُ المنصّة أو غيّر نوعَها أو عرضها بنفسه: يفتح ما بقي كما زُرع وحدَه.
     *
     * @return list<string> رموزُ ما فُتح — ليُعاد كما كان عند التراجع
     */
    public static function offer(): array
    {
        $codes = DB::table('subscription_addons')->whereIn('code', array_keys(self::ROWS))
            ->where('pricing', 'quote')->where('for_sale', false)->where('for_new_merchants', false)
            ->whereNull('monthly_price')->whereNull('yearly_price')->pluck('code')->all();

        DB::table('subscription_addons')->whereIn('code', $codes)
            ->update(['for_sale' => true, 'for_new_merchants' => true, 'updated_at' => now()]);

        return $codes;
    }

    public static function seed(): void
    {
        $now = now();
        $plans = DB::table('plans')->pluck('id');

        foreach (self::ROWS as $code => [$name, $nameEn, $capability, $sort]) {
            $id = DB::table('subscription_addons')->where('code', $code)->value('id');

            // قائمةٌ لا تُمسّ — إلّا التي زُرعت قبل أن تكون باقات (قاعدةٌ فارغة) فلم تُربط بأيٍّ منها
            if ($id !== null && DB::table('subscription_addon_plans')->where('subscription_addon_id', $id)->exists()) {
                continue;
            }

            $id ??= DB::table('subscription_addons')->insertGetId([
                'code' => $code, 'name' => $name, 'name_en' => $nameEn, 'capability' => $capability,
                'pricing' => 'quote', 'unit' => 'store', 'monthly_price' => null, 'yearly_price' => null,
                'for_sale' => false, 'for_new_merchants' => false, 'sort' => $sort,
                'created_at' => $now, 'updated_at' => $now,
            ]);

            foreach ($plans as $planId) {
                DB::table('subscription_addon_plans')->insert([
                    'subscription_addon_id' => $id, 'plan_id' => $planId, 'mode' => 'eligible',
                    'created_at' => $now, 'updated_at' => $now,
                ]);
            }
        }

        // تُدار من «التطبيقات التكاملية» — والعمودُ أحدثُ من الترحيل الذي ينادي هذه أوّلَ مرّة
        if (Schema::hasColumn('subscription_addons', 'kind')) {
            DB::table('subscription_addons')->whereIn('code', array_keys(self::ROWS))->update(['kind' => Catalog::KIND_INTEGRATION]);
        }
    }
}
