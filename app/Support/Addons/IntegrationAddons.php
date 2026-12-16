<?php

namespace App\Support\Addons;

use Illuminate\Support\Facades\DB;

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
    public static function seed(): void
    {
        $now = now();
        $plans = DB::table('plans')->pluck('id');

        foreach (self::ROWS as $code => [$name, $nameEn, $capability, $sort]) {
            if (DB::table('subscription_addons')->where('code', $code)->exists()) {
                continue;
            }

            $id = DB::table('subscription_addons')->insertGetId([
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
    }
}
