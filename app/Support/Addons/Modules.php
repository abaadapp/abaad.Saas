<?php

namespace App\Support\Addons;

use App\Models\Business;
use App\Support\Agreements\Agreement;

/**
 * أقسامُ النظام الأساسيّة لشركةٍ بعينها — مشمولةٌ في كلّ باقة، ويُغلق المديرُ منها ما لا تحتاجه شركةٌ وحدَها.
 *
 * ═══ الأصلُ مفتوح ═══
 *
 * لا سطرَ في اتفاق الشركة = القسمُ مفتوحٌ كما كان دائمًا. و`false` مكتوبةٌ في اتفاقها تُغلقه عليها: في
 * القائمة وفي المسارات معًا، لأنّهما يسألان `User::allows` — وهو من يسأل هنا. ولا تُحذف بياناتُ قسمٍ أُغلق.
 *
 * والمنتجاتُ والعملاءُ والطلباتُ وفواتيرُها ليست هنا: عليها يقوم كلُّ ما سواها، فإغلاقُها يعطّل النظام.
 */
final class Modules
{
    /** @var array<string, array{label: string, hint: string, sections: list<string>}> */
    public const MODULES = [
        'module_preparation' => ['label' => 'لوحة التجهيز والشحن والتوصيل', 'hint' => 'تجهيز الطلبات وتسليمها — المتجر الإلكتروني يعتمد عليها', 'sections' => ['preparation']],
        'module_purchases' => ['label' => 'المشتريات والموردون', 'hint' => 'أوامر الشراء والاستلام وفواتير الموردين', 'sections' => ['purchases', 'suppliers']],
        'module_finance' => ['label' => 'المالية والمصروفات', 'hint' => 'الحسابات والبنوك والمصاريف الشهرية', 'sections' => ['finance', 'expenses']],
        'module_payroll' => ['label' => 'الرواتب والموظفون', 'hint' => 'حسابات الموظفين وصلاحياتهم ومسيرات الرواتب', 'sections' => ['employees']],
        'module_reports' => ['label' => 'التقارير الأساسية', 'hint' => 'تقارير المبيعات والمخزون على الشاشة', 'sections' => ['reports']],
    ];

    /** ما لا يُغلق — يُعرض «مشمولًا دائمًا» */
    public const CORE = ['المنتجات والمخزون', 'العملاء', 'الطلبات والمبيعات', 'الفواتير وروابط الدفع', 'المستندات والقوالب'];

    /** @return list<string> */
    public static function keys(): array
    {
        return array_keys(self::MODULES);
    }

    public static function is(string $key): bool
    {
        return isset(self::MODULES[$key]);
    }

    public static function open(?Business $business, string $key): bool
    {
        return Agreement::closed($business, $key) === false;
    }

    /** أيُغلق اتفاقُ الشركة هذا القسم؟ — يُسأل في كلّ طلب، فلا يُستعلم إلّا عن قسمٍ يُغلق */
    public static function closes(?Business $business, string $section): bool
    {
        foreach (self::MODULES as $key => $module) {
            if (in_array($section, $module['sections'], true)) {
                return Agreement::closed($business, $key);
            }
        }

        return false;
    }
}
