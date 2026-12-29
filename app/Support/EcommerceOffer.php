<?php

namespace App\Support;

use App\Models\Plan;
use Illuminate\Support\Facades\DB;

/**
 * قطاعُ التجارة الإلكترونيّة وباقتُه الواحدة القابلة للتخصيص — يزرعهما الترحيلُ مرّةً، ثمّ يديرهما المدير.
 *
 * ═══ ولمَ باقةٌ مستقلّة لا «الأساسيّة» نفسُها ═══
 *
 * سعرُها ومزاياها وحدودُها تُعدَّل من مدير المنصّة بلا أن تتحرّك باقةُ التجزئة، ولا العكس. فهي صفٌّ
 * في `plans` يبدأ بسعر الأساسيّة وحدودِها يومَ زُرع، ويفترق عنها بعد ذلك بيد المدير.
 *
 * ═══ وما فيها ═══
 *
 * المتجرُ الإلكترونيّ مشمولٌ فيها. ونقطةُ البيع **تُشترى** (`Plan::isBasic`). والمنتجاتُ والمخزونُ
 * والعملاءُ والطلباتُ ولوحةُ التجهيز (وفيها الشحنُ والتوصيل) والفواتيرُ والماليّةُ أقسامٌ في كلّ باقة.
 * ومن اختار القطاعين معًا اشتراكُه واحدٌ عليها (`plans.for_combined`).
 *
 * ولا نموذجَ هنا بل استعلام: الترحيلُ يناديها، والنماذجُ تتغيّر بعده.
 */
final class EcommerceOffer
{
    public const SECTOR = 'ecommerce';

    /**
     * تطبيقاتٌ تُدار من قسمها ولم تكن في الكتالوج — **غيرُ معروضةٍ للبيع**، فلا يراها تاجر.
     *
     * بوّابةُ الدفع (Paymob) مفتوحةٌ لكلّ باقة بقرار المالك (2026-10-13، `CheckPlanFeature::OPEN_INTEGRATIONS`):
     * تُذكر مشمولةً ولا تُباع. وشركاتُ الشحن لا ربطَ لها في النظام بعد — «قريبًا» ولا تُفعَّل.
     */
    private const APPS = [
        ['code' => Addons\IntegrationApps::GATEWAYS, 'name' => 'بوابات الدفع الإلكتروني', 'name_en' => 'Online payment gateways', 'pricing' => 'free', 'app_status' => 'available', 'sort' => 100],
        ['code' => Addons\IntegrationApps::SHIPPING, 'name' => 'شركات الشحن', 'name_en' => 'Shipping companies', 'pricing' => 'quote', 'app_status' => 'coming_soon', 'sort' => 110],
    ];

    /** يزرع ما غاب ولا يمسّ ما وُجد — وبلا باقةٍ أساسيّةٍ لا يُزرع شيء */
    public static function provision(): bool
    {
        $basic = DB::table('plans')->where('code', Plan::CODE_BASIC)->first();
        if (! $basic) {
            return false;
        }

        $now = now();
        $sector = DB::table('sectors')->where('code', self::SECTOR)->value('id') ?? DB::table('sectors')->insertGetId([
            'code' => self::SECTOR, 'name' => 'التجارة الإلكترونية', 'name_en' => 'E-commerce', 'icon' => 'shopping-cart',
            'sort' => 2, 'active' => true, 'system' => 'abaad', 'created_at' => $now, 'updated_at' => $now,
        ]);

        $plan = DB::table('plans')->where('code', Plan::CODE_ECOMMERCE)->value('id');
        if (! $plan) {
            $plan = DB::table('plans')->insertGetId([
                'code' => Plan::CODE_ECOMMERCE, 'sector_id' => $sector,
                'name' => 'أساسية التجارة الإلكترونية', 'name_en' => 'E-commerce basic plan',
                'monthly_price' => $basic->monthly_price, 'yearly_price' => $basic->yearly_price,
                'color' => 'primary', 'is_popular' => false,
                'features' => json_encode(['المتجر الإلكتروني', 'المنتجات والمخزون', 'العملاء', 'الطلبات ولوحة التجهيز', 'الشحن والتوصيل', 'الفواتير', 'المالية والتقارير الأساسية'], JSON_UNESCAPED_UNICODE),
                'capabilities' => json_encode(['website']),
                'max_branches' => $basic->max_branches, 'max_employees' => $basic->max_employees, 'max_products' => $basic->max_products,
                'for_new_subscriptions' => true, 'for_combined' => true,
                'created_at' => $now, 'updated_at' => $now,
            ]);

            $agreed = DB::table('plan_policy_prices')->where('plan_id', $basic->id)->get();
            foreach ($agreed as $row) {
                DB::table('plan_policy_prices')->insert([
                    'plan_id' => $plan, 'policy' => $row->policy, 'monthly_price' => $row->monthly_price,
                    'yearly_price' => $row->yearly_price, 'created_at' => $now, 'updated_at' => $now,
                ]);
            }
        }

        foreach (self::APPS as $app) {
            if (DB::table('subscription_addons')->where('code', $app['code'])->exists()) {
                continue;
            }
            $id = DB::table('subscription_addons')->insertGetId($app + [
                'kind' => 'integration', 'capability' => null, 'unit' => 'store',
                'for_sale' => false, 'for_new_merchants' => false, 'created_at' => $now, 'updated_at' => $now,
            ]);
            if ($app['code'] === Addons\IntegrationApps::GATEWAYS) {
                foreach (DB::table('plans')->pluck('id') as $planId) {
                    self::place($id, (int) $planId, 'included');
                }
            }
        }

        // ما يُباع في باقة التجارة الإلكترونيّة: كلُّ الكتالوج — والمتجرُ الإلكترونيّ مشمول
        foreach (DB::table('subscription_addons')->whereNotIn('code', ['whatsapp_own_number', Addons\IntegrationApps::SHIPPING])->get(['id', 'capability']) as $addon) {
            self::place((int) $addon->id, (int) $plan, $addon->capability === 'website' ? 'included' : 'eligible');
        }

        return true;
    }

    private static function place(int $addonId, int $planId, string $mode): void
    {
        if (! DB::table('subscription_addon_plans')->where('subscription_addon_id', $addonId)->where('plan_id', $planId)->exists()) {
            DB::table('subscription_addon_plans')->insert([
                'subscription_addon_id' => $addonId, 'plan_id' => $planId, 'mode' => $mode, 'created_at' => now(), 'updated_at' => now(),
            ]);
        }
    }

    /** يسحب ما زرعه — يناديه تراجعُ الترحيل بعد أن يتحقّق أنّ لا شركةَ عليه */
    public static function withdraw(): void
    {
        DB::table('plans')->where('code', Plan::CODE_ECOMMERCE)->delete();
        DB::table('sectors')->where('code', self::SECTOR)->delete();
        $apps = DB::table('subscription_addons')->whereIn('code', array_column(self::APPS, 'code'))->pluck('id');
        DB::table('subscription_addons')->whereIn('id', $apps)
            ->whereNotIn('id', DB::table('business_addons')->select('subscription_addon_id'))
            ->whereNotIn('id', DB::table('addon_orders')->select('subscription_addon_id'))->delete();
    }
}
