<?php

namespace App\Support\Signup;

use App\Models\Business;
use App\Models\Plan;
use App\Models\SubscriptionAddon;
use App\Support\Addons\AddonOrders;
use App\Support\Addons\Catalog;
use App\Support\Addons\PricingPolicy;
use App\Support\Agreements\Agreement;
use App\Support\Billing;
use App\Support\PlanFeatures;
use App\Support\Tenancy;
use DomainException;

/**
 * حسابُ عرضِ الاشتراك — الخادمُ مصدرُه الوحيد، والشاشةُ تعرضه ولا تحسبه.
 *
 * ═══ الدقّة ═══
 *
 * كلُّ مبلغٍ يُحسب بالبيسة (ثلاثُ منازلَ عُمانيّة) أعدادًا صحيحة ثمّ يُعاد ريالًا: لا فاصلةَ
 * عائمةٌ تُراكِم كسرًا بين بندٍ وبند. والتقريبُ إلى أقرب بيسة.
 *
 * ═══ والأسعارُ المتَّفق عليها ═══
 *
 * سعرُ الباقة وسعرُ الإضافة وسعرُ التجديد تُكتب في العرض كما اتُّفق عليها، فلا يغيّرها تعديلُ
 * الكتالوج بعدها. وما لم يُكتب منها يُقرأ من الكتالوج يومَ الحساب وحدَه.
 */
final class SignupQuote
{
    public const FIXED = 'fixed';

    public const PERCENT = 'percent';

    private static function baisa(mixed $v): int
    {
        return (int) round(((float) $v) * 1000);
    }

    private static function omr(int $baisa): float
    {
        return round($baisa / 1000, 3);
    }

    /**
     * @param  array<string, mixed>  $payload  مسوّدةُ الطلب
     * @return array<string, mixed>
     *
     * @throws DomainException عرضٌ لا يُحسب — باقةٌ ناقصة أو سعرٌ غيرُ معتمد
     */
    public static function build(array $payload): array
    {
        $sub = (array) ($payload['subscription'] ?? []);
        $mode = $sub['mode'] ?? 'trial';
        $pricing = (array) ($payload['pricing'] ?? []);
        $agreement = (array) ($payload['agreement'] ?? []);
        $custom = (bool) ($agreement['custom'] ?? false);
        $cycle = $sub['cycle'] ?? null;

        $plan = ! empty($sub['plan_id']) ? Plan::find($sub['plan_id']) : null;

        // التجربةُ والمنحةُ لا تُفوتَران في هذا المسار: لا عرضَ ولا مبلغَ
        if (in_array($mode, ['trial', 'grant'], true)) {
            return self::empty($plan, $mode, $cycle);
        }

        if (! $plan) {
            throw new DomainException(__('اختر الباقة.'));
        }
        if (! in_array($cycle, Catalog::CYCLES, true)) {
            throw new DomainException(__('اختر مدّة الاشتراك.'));
        }

        $policy = PricingPolicy::forNewMerchant();
        $probe = new Business(['pricing_policy' => $policy]);

        // سعرُ الباقة: المتَّفق عليه إن كُتب، وإلّا سعرُها المعتمد في سياسة المتجر الجديد
        if (isset($pricing['plan_price']) && $pricing['plan_price'] !== '' && $pricing['plan_price'] !== null) {
            $planPrice = self::baisa($pricing['plan_price']);
            if ($planPrice < 0) {
                throw new DomainException(__('السعر لا يكون سالبًا.'));
            }
        } else {
            try {
                $planPrice = self::baisa(PricingPolicy::planPriceFor($probe, $plan, $cycle));
            } catch (DomainException) {
                throw new DomainException(__('لم يُعتمد سعرُ هذه الباقة بعد — اكتب السعر المتَّفق عليه.'));
            }
        }

        $lines = [[
            'type' => 'plan', 'code' => 'plan:'.$plan->id, 'name' => $plan->name,
            'cycle' => $cycle, 'quantity' => 1, 'unit' => self::omr($planPrice), 'total' => self::omr($planPrice),
        ]];
        // التجديدُ: سعرُ تجديد الباقة المتَّفق عليه (وإلّا سعرُها المتَّفق) + الإضافاتُ المتكرّرة بأسعارها
        $planRenewal = isset($pricing['renewal_price']) && $pricing['renewal_price'] !== '' && $pricing['renewal_price'] !== null
            ? self::baisa($pricing['renewal_price'])
            : $planPrice;
        if ($planRenewal < 0) {
            throw new DomainException(__('السعر لا يكون سالبًا.'));
        }
        $recurring = $planRenewal;
        $subtotal = $planPrice;

        $seen = [];
        foreach ((array) ($payload['addons'] ?? []) as $row) {
            $addon = SubscriptionAddon::find($row['addon_id'] ?? 0);
            if (! $addon || ! $addon->for_sale) {
                throw new DomainException(__('إضافةٌ غيرُ متاحة.'));
            }
            if (isset($seen[$addon->id])) {
                throw new DomainException(__('«:n» مكرَّرة — اكتب عددَها في سطرٍ واحد.', ['n' => $addon->name]));
            }
            $seen[$addon->id] = true;

            $mode_ = AddonOrders::modeFor(new Business(['plan_id' => $plan->id]), $addon);
            if ($mode_ === Catalog::INCLUDED) {
                throw new DomainException(__('«:n» مشمولةٌ في الباقة — لا تُفوتَر مرّتين.', ['n' => $addon->name]));
            }
            if ($mode_ !== Catalog::ELIGIBLE && ! $custom) {
                throw new DomainException(__('«:n» لا تُباع في هذه الباقة — اختر «اشتراك مخصّص».', ['n' => $addon->name]));
            }

            $qty = Catalog::counted($addon->unit) ? max(1, (int) ($row['quantity'] ?? 1)) : 1;
            if ($qty > Catalog::MAX_QUANTITY) {
                throw new DomainException(__('العدد بين 1 و:max.', ['max' => Catalog::MAX_QUANTITY]));
            }

            $given = $row['unit_price'] ?? null;
            if ($given !== null && $given !== '') {
                $unit = self::baisa($given);
            } else {
                $unit = match ($addon->pricing) {
                    Catalog::FREE => 0,
                    Catalog::QUOTE => throw new DomainException(__('«:n» حسب الطلب — اكتب سعرَها المتَّفق عليه.', ['n' => $addon->name])),
                    default => self::baisa(Catalog::unitPrice($addon, $cycle)),
                };
                if ($addon->pricing === Catalog::PAID && $unit <= 0) {
                    throw new DomainException(__('«:n» لم تُسعَّر بعد — اكتب سعرَها المتَّفق عليه.', ['n' => $addon->name]));
                }
            }
            if ($unit < 0) {
                throw new DomainException(__('السعر لا يكون سالبًا.'));
            }

            $total = $unit * $qty;
            $lines[] = [
                'type' => 'addon', 'code' => $addon->code, 'addon_id' => $addon->id, 'name' => $addon->name,
                'capability' => $addon->capability, 'cycle' => $cycle, 'quantity' => $qty,
                'unit' => self::omr($unit), 'total' => self::omr($total),
            ];
            $subtotal += $total;
            $recurring += $addon->pricing === Catalog::FREE ? 0 : $total;
        }

        $setup = self::baisa($pricing['setup_fee'] ?? 0);
        if ($setup < 0) {
            throw new DomainException(__('السعر لا يكون سالبًا.'));
        }
        if ($setup > 0) {
            $lines[] = ['type' => 'setup', 'code' => 'setup', 'name' => __('رسوم التأسيس (مرّة واحدة)'), 'quantity' => 1, 'unit' => self::omr($setup), 'total' => self::omr($setup)];
            $subtotal += $setup;
        }

        // الخصم: السعرُ النهائيّ المتَّفق عليه أوّلًا، وإلّا مبلغٌ ثابتٌ أو نسبة
        $discount = 0;
        $discountType = null;
        $discountValue = null;
        $final = $pricing['final_price'] ?? null;
        $d = (array) ($pricing['discount'] ?? []);

        if ($final !== null && $final !== '') {
            $finalB = self::baisa($final);
            if ($finalB < 0 || $finalB > $subtotal) {
                throw new DomainException(__('السعر النهائي لا يتجاوز مجموع البنود — عدّل سعر الباقة أو الإضافة بدلًا من رفعه.'));
            }
            $discount = $subtotal - $finalB;
            $discountType = 'agreed';
            $discountValue = self::omr($finalB);
        } elseif (! empty($d['type'])) {
            if ($d['type'] === self::PERCENT) {
                $pct = (float) ($d['value'] ?? 0);
                if ($pct < 0 || $pct > 100) {
                    throw new DomainException(__('النسبة بين 0 و100.'));
                }
                $discount = (int) round($subtotal * $pct / 100);
            } elseif ($d['type'] === self::FIXED) {
                $discount = self::baisa($d['value'] ?? 0);
                if ($discount < 0 || $discount > $subtotal) {
                    throw new DomainException(__('الخصم لا يتجاوز مجموع البنود.'));
                }
            } else {
                throw new DomainException(__('نوعُ الخصم ثابتٌ أو نسبة.'));
            }
            $discountType = $d['type'];
            $discountValue = (float) ($d['value'] ?? 0);
        }

        if ($discount > 0) {
            $lines[] = ['type' => 'discount', 'code' => 'discount', 'name' => __('خصم'), 'quantity' => 1, 'unit' => -self::omr($discount), 'total' => -self::omr($discount)];
        }

        $net = $subtotal - $discount;

        // الضريبةُ مطفأةٌ ما لم تُضبط نسبتُها في إعدادات المنصّة — ولا تُخترع
        $rate = max(0.0, (float) Tenancy::platform('platform_vat_rate', 0));
        $tax = (int) round($net * $rate / 100);
        $total = $net + $tax;

        $renewal = $recurring;

        return [
            'mode' => $mode,
            'cycle' => $cycle,
            'plan' => ['id' => $plan->id, 'name' => $plan->name],
            'lines' => $lines,
            'subtotal' => self::omr($subtotal),
            'discount' => ['type' => $discountType, 'value' => $discountValue, 'amount' => self::omr($discount)],
            'tax' => ['rate' => $rate, 'amount' => self::omr($tax), 'applicable' => $rate > 0],
            'total' => self::omr($total),
            'renewal' => self::omr($renewal),
            'plan_renewal' => self::omr($planRenewal),
            'currency' => 'OMR',
            'limits' => self::limits($plan, $agreement),
            'features' => self::features($plan, $agreement, $lines),
        ];
    }

    /** @return array<string, mixed> */
    private static function empty(?Plan $plan, string $mode, ?string $cycle): array
    {
        return [
            'mode' => $mode, 'cycle' => $cycle, 'plan' => $plan ? ['id' => $plan->id, 'name' => $plan->name] : null,
            'lines' => [], 'subtotal' => 0.0, 'discount' => ['type' => null, 'value' => null, 'amount' => 0.0],
            'tax' => ['rate' => 0.0, 'amount' => 0.0, 'applicable' => false], 'total' => 0.0, 'renewal' => 0.0, 'plan_renewal' => null,
            'currency' => 'OMR', 'limits' => [], 'features' => [],
        ];
    }

    /**
     * الحدودُ كما ستكون: المتَّفق عليه إن كُتب، وإلّا حدُّ الباقة. الغائبُ بلا حدٍّ «غيرُ محدود» صراحةً.
     *
     * @return list<array{key: string, label: string, value: ?int, unlimited: bool, source: string}>
     */
    private static function limits(?Plan $plan, array $agreement): array
    {
        $labels = ['branches' => 'الفروع', 'employees' => 'المستخدمون', 'products' => 'المنتجات'];
        $columns = ['branches' => 'max_branches', 'employees' => 'max_employees', 'products' => 'max_products'];
        $out = [];

        foreach (Agreement::LIMIT_KEYS as $key) {
            $row = $agreement['limits'][$key] ?? null;
            $mode = $row['mode'] ?? Agreement::PLAN;
            if (($agreement['custom'] ?? false) && $mode === Agreement::UNLIMITED) {
                $out[] = ['key' => $key, 'label' => __($labels[$key]), 'value' => null, 'unlimited' => true, 'source' => 'custom'];
            } elseif (($agreement['custom'] ?? false) && $mode === Agreement::CUSTOM) {
                $out[] = ['key' => $key, 'label' => __($labels[$key]), 'value' => (int) $row['value'], 'unlimited' => false, 'source' => 'custom'];
            } else {
                $cap = $plan?->{$columns[$key]};
                $out[] = ['key' => $key, 'label' => __($labels[$key]), 'value' => $cap ? (int) $cap : null, 'unlimited' => ! $cap, 'source' => 'plan'];
            }
        }

        return $out;
    }

    /**
     * المزايا المشمولة: ما تفتحه الباقةُ المرجعيّةُ بعد الاتفاق، وما اشتُري إضافةً.
     *
     * @return list<array{key: string, label: string, source: string}>
     */
    private static function features(?Plan $plan, array $agreement, array $lines): array
    {
        $out = [];
        $custom = (bool) ($agreement['custom'] ?? false);
        $over = $custom ? (array) ($agreement['features'] ?? []) : [];

        foreach (Agreement::customizable() as $key) {
            $label = __(PlanFeatures::CAPABILITIES[$key]['label'] ?? Catalog::CAPABILITIES[$key] ?? $key);
            $inPlan = $key === Catalog::POS ? false : PlanFeatures::allowedBy($plan, $key);

            if (array_key_exists($key, $over) && is_bool($over[$key])) {
                if ($over[$key]) {
                    $out[] = ['key' => $key, 'label' => $label, 'source' => 'custom'];
                }
            } elseif ($inPlan && $plan && is_array($plan->capabilities) && in_array($key, $plan->capabilities, true)) {
                $out[] = ['key' => $key, 'label' => $label, 'source' => 'plan'];
            }
        }

        foreach ($lines as $line) {
            if ($line['type'] === 'addon') {
                $out[] = ['key' => $line['capability'] ?? $line['code'], 'label' => $line['name'], 'source' => 'addon'];
            }
        }

        return $out;
    }

    public static function cycleLabel(?string $cycle): string
    {
        return Catalog::cycleLabel($cycle);
    }

    /** مدّةُ الاشتراك بالدورة — للعرض */
    public static function cycles(): array
    {
        return Billing::CYCLES;
    }
}
