<?php

namespace App\Support\Agreements;

use App\Support\Addons\Catalog;
use App\Support\Addons\Modules;
use App\Support\PlanFeatures;

/**
 * ما تقوم عليه كلُّ ميزة — فلا يُغلق ما تعتمد عليه مفتوحة، ولا تُفتح بلا ما تحتاجه.
 *
 * كلُّ سطرٍ اعتمادٌ حقيقيٌّ في الكود: «طلباتُ التزويد» تعتمدها الإدارةُ سندَ نقلٍ فلا تعمل بلا «النقل»؛
 * وطلباتُ المتجر الإلكترونيّ تُجهَّز وتُسلَّم من لوحة التجهيز؛ والتقاريرُ المتقدّمة وتقاريرُ الفروع شاشاتٌ
 * داخل قسم التقارير.
 */
final class FeatureDependencies
{
    public const NEEDS = [
        'website' => ['module_preparation'],
        'enterprise_replenishment' => ['enterprise_transfers'],
        'reports_advanced' => ['module_reports'],
        'enterprise_branch_analytics' => ['module_reports'],
        'enterprise_weekly_report' => ['module_reports'],
    ];

    public static function label(string $key): string
    {
        return __(PlanFeatures::CAPABILITIES[$key]['label'] ?? Modules::MODULES[$key]['label'] ?? Catalog::CAPABILITIES[$key] ?? $key);
    }

    /**
     * ما اختلّ — مفتاحُ الحقل الذي يُصلَح ورسالتُه.
     *
     * والرسالةُ على ما غيّره المدير: من أغلق الأصلَ يُقال له من يعتمد عليه، ومن فتح الفرعَ يُقال له ما ينقصه.
     *
     * @param  callable(string): bool  $open  أمفتوحٌ بعد التعديل؟ — من الاتفاق والباقة والإضافات معًا
     * @param  list<string>  $touched  ما غيّره المدير بعينه
     * @return array<string, string>
     */
    public static function broken(callable $open, array $touched = []): array
    {
        $out = [];
        foreach (self::NEEDS as $feature => $needs) {
            foreach ($needs as $need) {
                if (! $open($feature) || $open($need)) {
                    continue;
                }
                if (in_array($need, $touched, true)) {
                    $out[$need] = __('«:a» تعتمد على «:b» — أغلقها أوّلًا أو أبقِ «:b» مفتوحة.', ['a' => self::label($feature), 'b' => self::label($need)]);
                } else {
                    $out[$feature] = __('«:a» تحتاج «:b» — افتحها معها.', ['a' => self::label($feature), 'b' => self::label($need)]);
                }
            }
        }

        return $out;
    }

    /** ما يعرضه المعالجُ بجانب المفتاح: ما يحتاجه وما يعتمد عليه */
    public static function describe(string $key): array
    {
        return [
            'needs' => array_map(self::label(...), self::NEEDS[$key] ?? []),
            'needed_by' => array_values(array_map(self::label(...), array_keys(array_filter(self::NEEDS, fn ($n) => in_array($key, $n, true))))),
        ];
    }
}
