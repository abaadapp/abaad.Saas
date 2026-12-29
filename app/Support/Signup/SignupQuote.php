<?php

namespace App\Support\Signup;

use App\Models\Business;
use App\Models\Plan;
use App\Models\SubscriptionAddon;
use App\Support\Addons\AddonOrders;
use App\Support\Addons\Catalog;
use App\Support\Addons\IntegrationApps;
use App\Support\Addons\Modules;
use App\Support\Addons\PricingPolicy;
use App\Support\Agreements\Agreement;
use App\Support\Agreements\FeatureDependencies;
use App\Support\Billing;
use App\Support\PlanFeatures;
use App\Support\PlatformBilling;
use App\Support\Sectors;
use DomainException;
use Illuminate\Validation\ValidationException;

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

    /** أقصى عددٍ من البنود الماليّة المخصّصة في عرضٍ واحد */
    public const MAX_CUSTOM_LINES = 10;

    /**
     * البنودُ الماليّة المخصّصة — اسمٌ وعددٌ وسعرُ وحدةٍ ومرّةٌ أو تتكرّر، **ولا تفتح شيئًا**.
     *
     * بندٌ ماليٌّ حرٌّ كسطرٍ يُضاف إلى فاتورة عميل: يدخل المجموعَ والخصمَ والضريبةَ كرسوم التأسيس، ولا يمرّ من
     * الكتالوج ولا يُعدّ ميزةً ولا إضافةً ولا حدًّا — فبندٌ اسمُه «نقطة البيع» لا يفتح نقطةَ البيع. وكلُّ ما يفتح
     * يقرأ أسطرَ النوع `addon` وحدَها (`features` هنا و`SignupRequests::invoiceFor` و`UnifiedAgreement::services`).
     *
     * @return list<array{name: string, quantity: int, unit: int, recurring: bool}> المبالغُ بالبيسة
     *
     * @throws DomainException
     */
    public static function customLines(array $pricing): array
    {
        $rows = $pricing['custom_lines'] ?? [];
        if ($rows === null || $rows === '') {
            return [];
        }
        if (! is_array($rows) || ! array_is_list($rows)) {
            throw new DomainException(__('البنود الماليّة المخصّصة غيرُ صالحة.'));
        }
        if (count($rows) > self::MAX_CUSTOM_LINES) {
            throw new DomainException(__('البنود الماليّة المخصّصة حتى :max بنود.', ['max' => self::MAX_CUSTOM_LINES]));
        }

        $out = [];
        foreach ($rows as $row) {
            $row = (array) $row;
            $name = trim((string) ($row['name'] ?? ''));
            if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
                throw new DomainException(__('اسمُ البند الماليّ بين 2 و120 حرفًا.'));
            }

            $qty = $row['quantity'] ?? 1;
            if (! is_numeric($qty) || (float) $qty != floor((float) $qty) || (int) $qty < 1 || (int) $qty > 999) {
                throw new DomainException(__('عددُ البند الماليّ عددٌ صحيحٌ بين 1 و999.'));
            }

            $unit = $row['unit'] ?? null;
            if (! is_numeric($unit) || (float) $unit < 0 || (float) $unit > 1000000 || abs(round((float) $unit, 3) - (float) $unit) > 1e-9) {
                throw new DomainException(__('سعرُ وحدة البند الماليّ رقمٌ لا يقلّ عن 0 بثلاث منازلَ عشريّةٍ على الأكثر.'));
            }

            /*
             * مرّةً واحدةً فقط: فاتورةُ التجديد (`Billing::renew`) لا تحمل بنودًا مخصّصة، فبندٌ «يتكرّر» يُكتب في
             * الاتفاقية ولا يُفوتَر عند التجديد — وعدٌ لا يُنفَّذ. ما يتكرّر يُباع إضافةً من الكتالوج.
             */
            if (filter_var($row['recurring'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
                throw new DomainException(__('البند الماليّ المخصّص لمرّةٍ واحدة — ما يتكرّر مع التجديد يُضاف إضافةً من الكتالوج.'));
            }

            $out[] = ['name' => $name, 'quantity' => (int) $qty, 'unit' => self::baisa($unit), 'recurring' => false];
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $payload  مسوّدةُ الطلب
     * @return array<string, mixed>
     *
     * @throws DomainException عرضٌ لا يُحسب — باقةٌ ناقصة أو سعرٌ غيرُ معتمد
     */
    public static function build(array $payload, ?string $policy = null): array
    {
        $sub = (array) ($payload['subscription'] ?? []);
        $mode = $sub['mode'] ?? 'trial';
        $pricing = (array) ($payload['pricing'] ?? []);
        $agreement = (array) ($payload['agreement'] ?? []);
        $custom = (bool) ($agreement['custom'] ?? false);
        $cycle = $sub['cycle'] ?? null;

        $plan = ! empty($sub['plan_id']) ? Plan::find($sub['plan_id']) : null;
        $policy = in_array($policy, PricingPolicy::POLICIES, true) ? $policy : PricingPolicy::forNewMerchant();

        // التجربةُ والمنحةُ لا تُفوتَران في هذا المسار: لا عرضَ ولا مبلغَ
        if (in_array($mode, ['trial', 'grant'], true)) {
            return self::empty($plan, $mode, $cycle, $agreement, $policy, Sectors::chosen((array) ($payload['business'] ?? [])));
        }

        if (! $plan) {
            throw new DomainException(__('اختر الباقة.'));
        }
        $sectorIds = Sectors::chosen((array) ($payload['business'] ?? []));
        Sectors::assertOffered($sectorIds, $plan);
        if (! in_array($cycle, Catalog::CYCLES, true)) {
            throw new DomainException(__('اختر مدّة الاشتراك.'));
        }

        // السياسةُ تُجمَّد في الوثيقة يومَ الإصدار؛ وما لم يُصدَر بعدُ يُحسب بسياسة اليوم
        $policy = in_array($policy, PricingPolicy::POLICIES, true) ? $policy : PricingPolicy::forNewMerchant();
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
            'type' => 'plan', 'code' => 'plan:'.$plan->id, 'name' => $plan->nameIn(app()->getLocale()),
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
        $oneTime = 0;
        $usage = [];
        $renewalAddons = [];
        $setupLines = [];
        foreach ((array) ($payload['addons'] ?? []) as $row) {
            $addon = SubscriptionAddon::find($row['addon_id'] ?? 0);
            if (! $addon) {
                throw new DomainException(__('إضافةٌ غيرُ متاحة.'));
            }
            $given = $row['unit_price'] ?? null;
            $explicit = $given !== null && $given !== '';
            /*
             * غيرُ المعروضة للبيع لا تدخل عرضًا — إلّا «حسب الطلب» بسعرٍ صريحٍ يكتبه مديرُ المنصّة:
             * هكذا تبقى تكاملاتُ واتساب وإنستقرام بلا سعرٍ في الكتالوج حتى يعتمده المالك، ولا يُخترع لها سعر.
             */
            if (! $addon->for_sale && ! ($addon->pricing === Catalog::QUOTE && $explicit)) {
                throw new DomainException($addon->pricing === Catalog::QUOTE
                    ? __('«:n» لم يُعتمد سعرُها بعد — اكتب سعرَ العرض المتَّفق عليه.', ['n' => $addon->name])
                    : __('إضافةٌ غيرُ متاحة.'));
            }
            IntegrationApps::assertSellable($addon);
            if (! IntegrationApps::fitsSectors($addon, $sectorIds)) {
                throw new DomainException(__('«:n» لا تُباع في قطاع الشركة.', ['n' => $addon->name]));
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

            if ($explicit) {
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
                'capability' => $addon->capability, 'pricing' => $addon->pricing, 'unit_kind' => $addon->unit,
                'cycle' => $cycle, 'quantity' => $qty,
                'unit' => self::omr($unit), 'total' => self::omr($total), 'recurring' => true,
            ];
            $subtotal += $total;
            $recurring += $total;
            if ($total > 0) {
                $renewalAddons[] = ['addon_id' => $addon->id, 'name' => $addon->name, 'quantity' => $qty, 'unit' => self::omr($unit), 'amount' => self::omr($total)];
            }

            // رسومُ تأسيس الإضافة: مرّةً واحدة — لا تدخل التجديد
            $addonSetup = self::baisa($row['setup_fee'] ?? 0);
            if ($addonSetup < 0) {
                throw new DomainException(__('السعر لا يكون سالبًا.'));
            }
            if ($addonSetup > 0) {
                $setupLines[] = [
                    'type' => 'addon_setup', 'code' => 'setup:'.$addon->code, 'addon_id' => $addon->id,
                    'name' => __('رسوم تأسيس «:n» (مرّة واحدة)', ['n' => $addon->name]),
                    'quantity' => 1, 'unit' => self::omr($addonSetup), 'total' => self::omr($addonSetup), 'recurring' => false,
                ];
                $subtotal += $addonSetup;
                $oneTime += $addonSetup;
            }

            // رسومُ الاستخدام: تُذكر بسعر وحدتها ولا تدخل الإجمالي — تُحتسب بما يُستعمل فعلًا
            $usageRate = $row['usage_fee'] ?? null;
            if ($usageRate !== null && $usageRate !== '') {
                if ((float) $usageRate < 0) {
                    throw new DomainException(__('السعر لا يكون سالبًا.'));
                }
                $usage[] = [
                    'addon_id' => $addon->id, 'name' => $addon->name,
                    'rate' => self::omr(self::baisa($usageRate)), 'per' => mb_substr(trim((string) ($row['usage_unit'] ?? '')), 0, 60) ?: null,
                ];
            }
        }
        $lines = array_merge($lines, $setupLines);

        $setup = self::baisa($pricing['setup_fee'] ?? 0);
        if ($setup < 0) {
            throw new DomainException(__('السعر لا يكون سالبًا.'));
        }
        if ($setup > 0) {
            $lines[] = ['type' => 'setup', 'code' => 'setup', 'name' => __('رسوم التأسيس (مرّة واحدة)'), 'quantity' => 1, 'unit' => self::omr($setup), 'total' => self::omr($setup), 'recurring' => false];
            $subtotal += $setup;
            $oneTime += $setup;
        }

        /*
         * البنودُ الماليّة المخصّصة: كرسوم التأسيس تدخل المجموعَ فيُطبَّق عليها الخصمُ والضريبة، ولا شيءَ يُفتح بها.
         * ما تكرّر مع الدورة يدخل التجديد (`$customRenewal`)؛ وما كان مرّةً يُقيَّد في `custom_one_time` لا في `one_time`:
         * هذا الأخيرُ «رسومُ التأسيس» تُكتب في اتفاق الشركة وتُسمّى بهذا الاسم على الورقة والاتفاقيّة.
         */
        $customLines = [];
        $customRenewal = 0;
        $customOneTime = 0;
        $customRenewalRows = [];
        foreach (self::customLines($pricing) as $i => $c) {
            $total = $c['unit'] * $c['quantity'];
            $line = [
                'type' => 'custom', 'code' => 'custom:'.($i + 1), 'name' => $c['name'],
                'quantity' => $c['quantity'], 'unit' => self::omr($c['unit']), 'total' => self::omr($total), 'recurring' => $c['recurring'],
            ];
            if ($c['recurring']) {
                $line['cycle'] = $cycle;
                $customRenewal += $total;
                $customRenewalRows[] = ['name' => $c['name'], 'quantity' => $c['quantity'], 'unit' => self::omr($c['unit']), 'amount' => self::omr($total)];
            } else {
                $customOneTime += $total;
            }
            $customLines[] = $line;
            $subtotal += $total;
        }
        $lines = array_merge($lines, $customLines);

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
        $rate = PlatformBilling::vatRate();
        $tax = (int) round($net * $rate / 100);
        $total = $net + $tax;

        $resolved = Agreement::resolve($plan, $policy, $custom ? (array) ($agreement['features'] ?? []) : [], $custom ? (array) ($agreement['limits'] ?? []) : []);

        /*
         * ═══ التجديد — ما سيفوتره النظامُ فعلًا ═══
         *
         * الباقةُ تتجدّد بسعر تجديدها المتَّفق (`Billing::price` يقرؤه من الاتفاق)، وكلُّ إضافةٍ تتجدّد بسعر
         * وحدتها المتَّفق (`AddonOrders::renew` يقرؤه من استحقاقها). ورسومُ التأسيس مرّةٌ واحدةٌ لا تتجدّد،
         * وخصمُ هذا العرض للدورة الأولى وحدَها: من أراده دائمًا كتبه في «سعر التجديد». وفواتيرُ التجديد
         * لا تُضاف إليها ضريبةٌ اليوم — فلا تُعدّ في مبلغ التجديد، ويُقال ذلك إن ضُبطت نسبة.
         */
        $bought = array_filter(array_column(array_filter($lines, fn ($l) => $l['type'] === 'addon'), 'capability'));
        self::assertCoherent($resolved, $bought);

        $addonsRenewal = $recurring - $planRenewal;
        $renewal = $recurring + $customRenewal;

        return [
            'mode' => $mode,
            'cycle' => $cycle,
            'policy' => $policy,
            'plan' => ['id' => $plan->id, 'name' => $plan->nameIn(app()->getLocale()), 'code' => $plan->code],
            'lines' => $lines,
            'usage' => $usage,
            'subtotal' => self::omr($subtotal),
            'discount' => ['type' => $discountType, 'value' => $discountValue, 'amount' => self::omr($discount)],
            'tax' => ['rate' => $rate, 'amount' => self::omr($tax), 'applicable' => $rate > 0],
            'total' => self::omr($total),
            'renewal' => self::omr($renewal),
            'plan_renewal' => self::omr($planRenewal),
            'renewal_breakdown' => [
                'cycle' => $cycle,
                'plan' => self::omr($planRenewal),
                'addons' => $renewalAddons,
                'addons_total' => self::omr($addonsRenewal),
                'custom' => $customRenewalRows,
                'custom_total' => self::omr($customRenewal),
                'total' => self::omr($renewal),
                'one_time' => self::omr($oneTime),
                'custom_one_time' => self::omr($customOneTime),
                'first_cycle_discount' => self::omr($discount),
                'tax_on_renewal' => false,
            ],
            'currency' => 'OMR',
            'entitlements' => $resolved,
            'limits' => self::limits($resolved),
            'features' => self::features($resolved, $lines),
        ] + self::closedModules($resolved);
    }

    /** @return array<string, mixed> */
    private static function empty(?Plan $plan, string $mode, ?string $cycle, array $agreement, string $policy, array $sectorIds = []): array
    {
        $custom = (bool) ($agreement['custom'] ?? false);
        // التجربةُ على أساسيّة قطاعها أيًّا كان المختار (`NewMerchantSubscription::shape`)
        $effective = $mode === 'trial' ? (Sectors::trialPlan($sectorIds) ?? $plan) : $plan;
        $resolved = Agreement::resolve($effective, $policy, $custom ? (array) ($agreement['features'] ?? []) : [], $custom ? (array) ($agreement['limits'] ?? []) : []);

        return [
            'mode' => $mode, 'cycle' => $cycle, 'policy' => $policy,
            'plan' => $effective ? ['id' => $effective->id, 'name' => $effective->name, 'code' => $effective->code] : null,
            'lines' => [], 'usage' => [], 'subtotal' => 0.0, 'discount' => ['type' => null, 'value' => null, 'amount' => 0.0],
            'tax' => ['rate' => 0.0, 'amount' => 0.0, 'applicable' => false], 'total' => 0.0, 'renewal' => 0.0, 'plan_renewal' => null,
            'renewal_breakdown' => null,
            'currency' => 'OMR', 'entitlements' => $resolved,
            'limits' => self::limits($resolved), 'features' => self::features($resolved, []),
        ] + self::closedModules($resolved);
    }

    /** لا يُباع اتفاقٌ فيه ميزةٌ بلا ما تقوم عليه (`FeatureDependencies`) */
    private static function assertCoherent(array $resolved, array $bought): void
    {
        $open = fn (string $key) => ($resolved['features'][$key] ?? Modules::is($key)) || in_array($key, $bought, true);
        $touched = array_keys(array_filter($resolved['sources'], fn ($s) => $s === Agreement::CUSTOM));
        // ما تجمعه الباقةُ نفسُها ليس خطأً في الطلب: يُسأل عمّا كتبه المديرُ أو أضافه
        $broken = array_intersect_key(FeatureDependencies::broken($open, $touched), array_flip([...$touched, ...$bought]));
        if ($broken !== []) {
            throw ValidationException::withMessages(array_combine(
                array_map(fn ($k) => "agreement.features.$k", array_keys($broken)), array_values($broken)
            ));
        }
    }

    /** أقسامٌ أُغلقت لهذه الشركة — تُكتب متى وُجدت وحدَها، فلا تتغيّر لقطةُ ما صدر قبلها */
    private static function closedModules(array $resolved): array
    {
        $closed = array_values(array_filter(Modules::keys(), fn ($k) => ($resolved['features'][$k] ?? true) === false));

        return $closed === [] ? [] : ['closed_modules' => array_map(fn ($k) => ['key' => $k, 'label' => __(Modules::MODULES[$k]['label'])], $closed)];
    }

    /**
     * الحدودُ كما ستكون — من الاتفاق المحلول نفسِه الذي سيُكتب للشركة.
     *
     * @return list<array{key: string, label: string, value: ?int, unlimited: bool, source: string}>
     */
    private static function limits(array $resolved): array
    {
        $labels = ['branches' => 'الفروع', 'employees' => 'المستخدمون', 'products' => 'المنتجات'];
        $out = [];

        foreach (Agreement::LIMIT_KEYS as $key) {
            $row = $resolved['limits'][$key];
            $unlimited = $row['mode'] === Agreement::UNLIMITED;
            $out[] = [
                'key' => $key, 'label' => __($labels[$key]), 'value' => $unlimited ? null : (int) $row['value'],
                'unlimited' => $unlimited, 'source' => $resolved['limit_sources'][$key],
            ];
        }

        return $out;
    }

    /**
     * المزايا المفتوحة: ما يفتحه الاتفاقُ المحلول، وما اشتُري إضافةً — وهو ما سيحكم به الحارسُ بعد الإنشاء.
     *
     * @return list<array{key: string, label: string, source: string}>
     */
    private static function features(array $resolved, array $lines): array
    {
        $out = [];

        foreach ($resolved['features'] as $key => $open) {
            if ($open) {
                $out[] = [
                    'key' => $key,
                    'label' => __(PlanFeatures::CAPABILITIES[$key]['label'] ?? Catalog::CAPABILITIES[$key] ?? $key),
                    'source' => $resolved['sources'][$key],
                ];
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
