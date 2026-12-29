<?php

namespace App\Support\Agreements;

use App\Models\Business;
use App\Models\BusinessAddon;
use App\Models\Plan;
use App\Models\SubscriptionAgreement;
use App\Models\SubscriptionAgreementVersion;
use App\Models\User;
use App\Support\Activity;
use App\Support\Addons\Catalog;
use App\Support\Addons\Entitlements;
use App\Support\Addons\Modules;
use App\Support\Addons\PricingPolicy;
use App\Support\Billing;
use App\Support\PlanFeatures;
use App\Support\PlanLimits;
use DomainException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * تعديلُ اتفاق شركةٍ قائمة — من ملفّها، بمعاينةٍ قبل الاعتماد وسببٍ مكتوبٍ ونسخةٍ تُحفظ.
 *
 * ═══ ما يُعدَّل وما لا يُمسّ ═══
 *
 * يُعدَّل: فتحُ ميزةٍ أو إغلاقُها، حدودُ الفروع والمستخدمين والمنتجات، وسعرُ **التجديد القادم**.
 * ولا يُمسّ: ما اتُّفق عليه ودُفع — الإجماليُّ المتَّفق وسعرُ الباقة والخصمُ ولقطةُ العرض تبقى كما كُتبت
 * يومَ الاتفاق، وفاتورةٌ صدرت لا يتغيّر مبلغُها. ولا يُسحب حقٌّ مدفوع: ميزةٌ يفتحها استحقاقُ إضافةٍ مشتراةٍ
 * أو ممنوحةٍ تبقى مفتوحةً ولو أُغلقت في الاتفاق (`PlanFeatures::allows` يجمعهما)، ويُقال ذلك في المعاينة.
 *
 * ═══ والنسخ ═══
 *
 * كلُّ تعديلٍ يرفع رقمَ النسخة ويكتب صفًّا في `subscription_agreement_versions` بحال الاتفاق بعده وما تغيّر
 * وسببه وصاحبه — ولا يُعدَّل صفٌّ منها ولا يُحذف. والنسخةُ الأولى تُكتب مع إنشاء الشركة من طلب تسجيلها.
 *
 * ═══ والشركاتُ القائمة قبل هذا النظام ═══
 *
 * لا اتفاقَ لها، وحقوقُها كما كانت. فإن عُدِّلت من هنا كُتب اتفاقٌ يحمل **ما عُدِّل وحدَه**، وما سواه يتبع
 * باقتَها وسياستَها كما كان (`terms.frozen = false`): لا يُجمَّد لها شيءٌ ولا تُفصل تكاملاتُها.
 */
final class AgreementEditor
{
    /** يكتب نسخةَ الاتفاق الحاليّة في سجلّه */
    public static function record(SubscriptionAgreement $row, string $source, ?string $reason, array $changes, ?User $by): SubscriptionAgreementVersion
    {
        return SubscriptionAgreementVersion::create([
            'business_id' => $row->business_id, 'agreement_id' => $row->id, 'version' => (int) ($row->version ?: 1),
            'state' => [
                'reference_plan_id' => $row->reference_plan_id, 'features' => $row->features ?? [], 'limits' => $row->limits ?? [],
                'sources' => $row->terms['sources'] ?? [], 'limit_sources' => $row->terms['limit_sources'] ?? [],
                'renewal_price' => $row->renewal_price !== null ? (float) $row->renewal_price : null, 'cycle' => $row->cycle,
                'agreed_total' => $row->agreed_total !== null ? (float) $row->agreed_total : null,
                'strict_integrations' => (bool) $row->strict_integrations,
            ],
            'changes' => $changes, 'source' => $source,
            'reason' => $reason !== null ? mb_substr(trim($reason), 0, 255) : null,
            'changed_by' => $by?->id, 'changed_by_name' => $by?->name, 'created_at' => now(),
        ]);
    }

    private static function label(string $key): string
    {
        return __(PlanFeatures::CAPABILITIES[$key]['label'] ?? Catalog::CAPABILITIES[$key] ?? $key);
    }

    private const LIMIT_LABELS = ['branches' => 'الفروع', 'employees' => 'المستخدمون', 'products' => 'المنتجات'];

    /**
     * حالُ الاتفاق كما يحكم به النظامُ الآن — لكلّ ميزةٍ مصدرُها، ولكلّ حدٍّ سقفُه واستعمالُه.
     *
     * @return array<string, mixed>
     */
    public static function state(Business $business): array
    {
        $row = Agreement::of($business);
        $policy = PricingPolicy::of($business);
        $addons = Entitlements::rows($business);

        $features = [];
        foreach (Agreement::customizable() as $key) {
            $agreed = Agreement::feature($business, $key);
            $held = $addons->filter(fn (BusinessAddon $a) => $a->addon?->capability === $key);
            $sources = [];
            if ($agreed === true) {
                $sources[] = Agreement::sourceOf($row, 'sources', $key);
            } elseif ($agreed === null && PlanFeatures::allows($business, $key) && $held->isEmpty()) {
                $sources[] = Agreement::PLAN;
            } elseif ($agreed === null && $held->isNotEmpty() && self::planAlone($business, $key, $policy)) {
                $sources[] = Agreement::PLAN;
            }
            foreach ($held as $a) {
                $sources[] = $a->source === BusinessAddon::GRANT ? 'grant' : 'purchased';
            }

            $features[] = [
                'key' => $key, 'label' => self::label($key),
                'hint' => isset(PlanFeatures::CAPABILITIES[$key]['hint']) ? __(PlanFeatures::CAPABILITIES[$key]['hint']) : null,
                'open' => PlanFeatures::allows($business, $key),
                'sources' => array_values(array_unique($sources)),
                // ما في الاتفاق لهذا المفتاح: on / off / plan (يتبع الباقة)
                'setting' => $agreed === null || Agreement::sourceOf($row, 'sources', $key) === Agreement::PLAN ? 'plan' : ($agreed ? 'on' : 'off'),
                'plan_gives' => self::planAlone($business, $key, $policy),
                'paid_until' => $held->isNotEmpty() ? ($held->max('ends_at')?->format('Y-m-d')) : null,
            ] + FeatureDependencies::describe($key);
        }

        // أقسامُ النظام: مشمولةٌ في كلّ باقة، ويُغلق منها لهذه الشركة ما كُتب في اتفاقها
        $modules = array_map(fn (string $key) => [
            'key' => $key, 'label' => __(Modules::MODULES[$key]['label']), 'hint' => __(Modules::MODULES[$key]['hint']),
            'open' => Modules::open($business, $key), 'setting' => Modules::open($business, $key) ? 'plan' : 'off',
        ] + FeatureDependencies::describe($key), Modules::keys());

        $limits = [];
        foreach (Agreement::LIMIT_KEYS as $key) {
            $agreed = Agreement::limit($business, $key);
            $custom = $agreed !== null && Agreement::sourceOf($row, 'limit_sources', $key) === Agreement::CUSTOM;
            $limits[] = [
                'key' => $key, 'label' => __(self::LIMIT_LABELS[$key]),
                'cap' => PlanLimits::cap($business, $key), 'used' => PlanLimits::used($business->id, $key),
                'mode' => ! $custom ? Agreement::PLAN : ($agreed['unlimited'] ? Agreement::UNLIMITED : Agreement::CUSTOM),
                'value' => $custom && ! $agreed['unlimited'] ? $agreed['cap'] : null,
                'plan_cap' => self::planCap($business->plan, $key),
                'extra' => $key === 'branches' ? Entitlements::extraBranches($business) : 0,
                'source' => $custom ? Agreement::CUSTOM : Agreement::PLAN,
            ];
        }

        $cycle = $row?->cycle ?: 'monthly';
        $pending = Billing::pendingRenewal($business);

        return [
            'exists' => $row !== null,
            'version' => (int) ($row?->version ?? 0),
            'frozen' => self::frozen($row),
            'strict_integrations' => (bool) $row?->strict_integrations,
            'reference_plan' => $business->plan ? ['id' => $business->plan->id, 'name' => $business->plan->name] : null,
            'features' => $features,
            'modules' => $modules,
            'core' => array_map(fn (string $l) => __($l), Modules::CORE),
            'limits' => $limits,
            'renewal' => [
                'cycle' => $cycle,
                'agreed' => $row?->renewal_price !== null ? (float) $row->renewal_price : null,
                'catalog' => self::catalogPrice($business, $cycle),
                'next' => self::safePrice($business, $cycle),
                'addons' => $addons->filter(fn (BusinessAddon $a) => $a->renews && (float) $a->unit_price > 0)
                    ->map(fn (BusinessAddon $a) => ['name' => $a->addon?->name, 'amount' => round((float) $a->unit_price * (int) $a->quantity, 3), 'ends_at' => $a->ends_at?->format('Y-m-d')])->values()->all(),
                'pending_invoice' => $pending?->invoice?->number,
            ],
            'agreed' => $row ? [
                'total' => $row->agreed_total !== null ? (float) $row->agreed_total : null,
                'plan_price' => $row->plan_price !== null ? (float) $row->plan_price : null,
                'document' => $row->terms['document'] ?? null,
                'reason' => $row->reason, 'mode' => $row->terms['mode'] ?? null,
                'quote' => $row->terms['quote'] ?? null,
            ] : null,
            'history' => $row ? SubscriptionAgreementVersion::where('agreement_id', $row->id)->orderByDesc('version')->limit(50)->get()
                ->map(fn ($v) => [
                    'version' => $v->version, 'source' => $v->source, 'reason' => $v->reason, 'by' => $v->changed_by_name,
                    'at' => $v->created_at?->format('Y-m-d H:i'), 'changes' => $v->changes ?? [],
                ])->all() : [],
        ];
    }

    private static function frozen(?SubscriptionAgreement $row): bool
    {
        return $row !== null && (bool) ($row->terms['frozen'] ?? $row->signup_request_id !== null);
    }

    /** ما تعطيه الباقةُ وحدَها لهذه الشركة — للمجمَّد اتفاقُه بقاعدة الجديد، ولغيره بما يحكم به الحارسُ اليوم */
    private static function planAlone(Business $business, string $key, string $policy): bool
    {
        if (self::frozen(Agreement::of($business))) {
            return Agreement::planGives($business->plan, $key, $policy);
        }
        if ($policy === PricingPolicy::ADDONS && in_array($key, Catalog::FEATURE_KEYS, true)) {
            return Entitlements::included($business->plan, $key);
        }

        return $key === Catalog::POS ? true : PlanFeatures::allowedBy($business->plan, $key);
    }

    private static function planCap(?Plan $plan, string $key): ?int
    {
        $cap = $plan?->{['branches' => 'max_branches', 'employees' => 'max_employees', 'products' => 'max_products'][$key]};

        return $cap ? (int) $cap : null;
    }

    private static function catalogPrice(Business $business, string $cycle): ?float
    {
        try {
            return PricingPolicy::planPrice($business, $cycle);
        } catch (DomainException) {
            return null;
        }
    }

    private static function safePrice(Business $business, string $cycle): ?float
    {
        try {
            return Billing::price($business, $cycle);
        } catch (DomainException) {
            return null;
        }
    }

    /**
     * يحسب التعديلَ دون كتابته — للمعاينة وللتطبيق معًا، فما يُعاين هو ما يُطبَّق.
     *
     * @param  array<string, mixed>  $input  features{key: on|off|plan} · limits{key: {mode, value}} · renewal_price (رقمٌ أو فراغ = سعر الباقة)
     * @return array{features: array, sources: array, limits: array, limit_sources: array, renewal_price: ?float, renewal_touched: bool, changes: list<array<string, mixed>>, warnings: list<string>}
     */
    private static function compute(Business $business, ?SubscriptionAgreement $row, array $input): array
    {
        $policy = PricingPolicy::of($business);
        $frozen = $row === null ? false : self::frozen($row);
        $features = (array) ($row?->features ?? []);
        $sources = (array) ($row?->terms['sources'] ?? []);
        $limits = (array) ($row?->limits ?? []);
        $limitSources = (array) ($row?->terms['limit_sources'] ?? []);
        $changes = [];
        $warnings = [];

        // رُقّيت الشركةُ بعد الاتفاق: ما جُمِّد «من الباقة» يُعاد تجميدُه على باقتها الحاليّة قبل أيّ تعديل
        if ($row !== null && $frozen && (int) $row->reference_plan_id !== (int) $business->plan_id) {
            foreach ($features as $key => $_) {
                if (($sources[$key] ?? Agreement::CUSTOM) === Agreement::PLAN) {
                    $features[$key] = Agreement::planGives($business->plan, $key, $policy);
                }
            }
            foreach (Agreement::LIMIT_KEYS as $key) {
                if (($limitSources[$key] ?? Agreement::CUSTOM) === Agreement::PLAN) {
                    $cap = self::planCap($business->plan, $key);
                    $limits[$key] = $cap ? ['mode' => Agreement::CUSTOM, 'value' => $cap] : ['mode' => Agreement::UNLIMITED];
                }
            }
        }

        $errors = [];
        foreach ((array) ($input['features'] ?? []) as $key => $want) {
            // قسمٌ من النظام: مفتوحٌ أصلًا، فلا يُكتب إلّا إغلاقُه — وفتحُه محوُ السطر
            if (Modules::is((string) $key) && in_array($want, ['on', 'off', 'plan'], true)) {
                $was = ($features[$key] ?? true) !== false;
                $now = $want !== 'off';
                if ($was !== $now) {
                    if ($now) {
                        unset($features[$key], $sources[$key]);
                    } else {
                        [$features[$key], $sources[$key]] = [false, Agreement::CUSTOM];
                    }
                    $changes[] = ['kind' => 'feature', 'key' => $key, 'label' => FeatureDependencies::label($key), 'from' => $was ? 'plan' : 'off', 'to' => $now ? 'plan' : 'off', 'open_before' => $was, 'open_after' => $now];
                }

                continue;
            }
            if (! in_array($key, Agreement::customizable(), true) || ! in_array($want, ['on', 'off', 'plan'], true)) {
                $errors["features.$key"] = __('«:k» ليست ميزةً قابلةً للتخصيص.', ['k' => $key]);

                continue;
            }
            $before = PlanFeatures::allows($business, $key);
            $wasSetting = ! array_key_exists($key, $features) || ($sources[$key] ?? Agreement::CUSTOM) === Agreement::PLAN ? 'plan' : ($features[$key] ? 'on' : 'off');
            if ($want === $wasSetting) {
                continue;
            }

            if ($want === 'plan') {
                if ($frozen) {
                    [$features[$key], $sources[$key]] = [Agreement::planGives($business->plan, $key, $policy), Agreement::PLAN];
                } else {
                    unset($features[$key], $sources[$key]);
                }
                $after = self::planAlone($business, $key, $policy);
            } else {
                [$features[$key], $sources[$key]] = [$want === 'on', Agreement::CUSTOM];
                $after = $want === 'on';
            }

            $paid = Entitlements::active($business, $key);
            if (! $after && $paid) {
                $warnings[] = __('«:f» ستبقى مفتوحة: للشركة استحقاقُ إضافةٍ ساري يفتحها — الحقُّ المدفوع أو الممنوح لا يُسحب من هنا.', ['f' => self::label($key)]);
                $after = true;
            }
            $changes[] = ['kind' => 'feature', 'key' => $key, 'label' => self::label($key), 'from' => $wasSetting, 'to' => $want, 'open_before' => $before, 'open_after' => $after];
        }

        foreach ((array) ($input['limits'] ?? []) as $key => $want) {
            if (! in_array($key, Agreement::LIMIT_KEYS, true) || ! is_array($want)) {
                $errors["limits.$key"] = __('حدٌّ غيرُ معروف.');

                continue;
            }
            $mode = $want['mode'] ?? null;
            $value = isset($want['value']) && $want['value'] !== '' ? (int) $want['value'] : null;
            if (! in_array($mode, [Agreement::PLAN, Agreement::CUSTOM, Agreement::UNLIMITED], true)) {
                $errors["limits.$key"] = __('اختر: حسب الباقة أو مخصّص أو غير محدود.');

                continue;
            }
            if ($mode === Agreement::CUSTOM && ($value === null || $value < 0 || $value > 1000000)) {
                $errors["limits.$key"] = __('اكتب عددًا صحيحًا من صفرٍ فأكثر.');

                continue;
            }

            $wasCustom = isset($limits[$key]) && ($limitSources[$key] ?? Agreement::CUSTOM) === Agreement::CUSTOM;
            $wasMode = ! $wasCustom ? Agreement::PLAN : $limits[$key]['mode'];
            $wasValue = $wasCustom && $wasMode === Agreement::CUSTOM ? (int) $limits[$key]['value'] : null;
            if ($mode === $wasMode && ($mode !== Agreement::CUSTOM || $value === $wasValue)) {
                continue;
            }

            $capBefore = PlanLimits::cap($business, $key);
            $extra = $key === 'branches' ? Entitlements::extraBranches($business) : 0;
            if ($mode === Agreement::PLAN) {
                $planCap = self::planCap($business->plan, $key);
                if ($frozen) {
                    $limits[$key] = $planCap ? ['mode' => Agreement::CUSTOM, 'value' => $planCap] : ['mode' => Agreement::UNLIMITED];
                    $limitSources[$key] = Agreement::PLAN;
                } else {
                    unset($limits[$key], $limitSources[$key]);
                }
                $capAfter = $planCap ? $planCap + $extra : null;
            } elseif ($mode === Agreement::UNLIMITED) {
                [$limits[$key], $limitSources[$key], $capAfter] = [['mode' => Agreement::UNLIMITED], Agreement::CUSTOM, null];
            } else {
                [$limits[$key], $limitSources[$key], $capAfter] = [['mode' => Agreement::CUSTOM, 'value' => $value], Agreement::CUSTOM, $value + $extra];
            }

            $used = PlanLimits::used($business->id, $key);
            if ($capAfter !== null && $used > $capAfter) {
                $warnings[] = __('«:l»: المستعمَلُ الآن :u يزيد عن الحدّ الجديد :c — لا يُحذف شيءٌ قائم، وتُمنع الإضافةُ الجديدة حتى ينزل العدد.', ['l' => __(self::LIMIT_LABELS[$key]), 'u' => $used, 'c' => $capAfter]);
            }
            $changes[] = ['kind' => 'limit', 'key' => $key, 'label' => __(self::LIMIT_LABELS[$key]), 'from' => $capBefore, 'to' => $capAfter, 'used' => $used];
        }

        $renewal = $row?->renewal_price !== null ? (float) $row->renewal_price : null;
        $touched = false;
        if (array_key_exists('renewal_price', $input)) {
            $raw = $input['renewal_price'];
            $want = ($raw === null || $raw === '') ? null : round((float) $raw, 3);
            if ($want !== null && ($want < 0 || $want > 1000000 || ! is_numeric($raw))) {
                $errors['renewal_price'] = __('السعر لا يكون سالبًا.');
            } elseif ($want !== $renewal) {
                $cycle = $row?->cycle ?: 'monthly';
                $changes[] = [
                    'kind' => 'renewal', 'key' => 'renewal_price', 'label' => __('سعر تجديد الباقة'),
                    'from' => $renewal ?? self::catalogPrice($business, $cycle), 'to' => $want ?? self::catalogPrice($business, $cycle),
                    'cycle' => $cycle,
                ];
                $renewal = $want;
                $touched = true;
                if ($pending = Billing::pendingRenewal($business)) {
                    $warnings[] = __('فاتورةُ التجديد :n صدرت بمبلغها ولا تتغيّر — السعرُ الجديد يسري على التجديد الذي بعدها.', ['n' => $pending->invoice?->number ?? '—']);
                }
            }
        }

        if ($errors === []) {
            try {
                Agreement::validate(array_filter($features, 'is_bool'), array_filter($limits, fn ($r) => ($r['mode'] ?? null) !== Agreement::PLAN), 'agreement');
            } catch (ValidationException $e) {
                foreach ($e->errors() as $field => $messages) {
                    $errors[preg_replace('/^agreement\./', '', $field)] = $messages[0];
                }
            }
        }
        // ولا تُترك ميزةٌ مفتوحةً بلا ما تعتمد عليه — يُسأل عمّا غيّره المديرُ الآن وحدَه، لا عن اتفاقٍ قديم
        if ($errors === [] && ($edited = array_values(array_map(fn ($c) => $c['key'], array_filter($changes, fn ($c) => $c['kind'] === 'feature')))) !== []) {
            $open = fn (string $key) => Modules::is($key)
                ? ($features[$key] ?? true) !== false
                : (is_bool($features[$key] ?? null) ? $features[$key] : self::planAlone($business, $key, $policy)) || Entitlements::active($business, $key);
            foreach (FeatureDependencies::broken($open, $edited) as $key => $message) {
                if (in_array($key, $edited, true)) {
                    $errors["features.$key"] = $message;
                }
            }
        }
        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        return [
            'features' => $features, 'sources' => $sources, 'limits' => $limits, 'limit_sources' => $limitSources,
            'renewal_price' => $renewal, 'renewal_touched' => $touched, 'changes' => $changes, 'warnings' => $warnings,
        ];
    }

    /**
     * أثرُ التعديل قبل اعتماده — لا يكتب شيئًا.
     *
     * @return array{changes: list<array<string, mixed>>, warnings: list<string>, version: int}
     */
    public static function preview(Business $business, array $input): array
    {
        $row = Agreement::of($business);
        $plan = self::compute($business, $row, $input);

        return ['changes' => $plan['changes'], 'warnings' => $plan['warnings'], 'version' => (int) ($row?->version ?? 0)];
    }

    /**
     * يطبّق التعديلَ بسببٍ مكتوب — نسخةٌ جديدة، والسابقةُ محفوظة.
     *
     * `$expectedVersion` رقمُ النسخة التي عاينها المدير: إن سبقه غيرُه إلى تعديلٍ رُفض تعديلُه ولم يُكتب فوقه.
     */
    public static function apply(Business $business, array $input, string $reason, User $by, ?int $expectedVersion = null): SubscriptionAgreement
    {
        if (mb_strlen(trim($reason)) < 5) {
            throw ValidationException::withMessages(['reason' => __('اكتب سبب التعديل.')]);
        }

        return DB::transaction(function () use ($business, $input, $reason, $by, $expectedVersion) {
            $business = Business::whereKey($business->id)->lockForUpdate()->firstOrFail();
            $row = SubscriptionAgreement::where('business_id', $business->id)->lockForUpdate()->first();
            Agreement::flush();

            if ($expectedVersion !== null && (int) ($row?->version ?? 0) !== $expectedVersion) {
                throw new DomainException(__('عُدِّل هذا الاتفاق للتوّ — أعد فتحه وعاين التعديل من جديد.'));
            }

            $plan = self::compute($business, $row, $input);
            if ($plan['changes'] === []) {
                throw new DomainException(__('لا تعديلَ يُحفظ.'));
            }

            $terms = (array) ($row?->terms ?? []);
            $terms['sources'] = $plan['sources'];
            $terms['limit_sources'] = $plan['limit_sources'];
            $terms['frozen'] = $row === null ? false : self::frozen($row);

            if ($row === null) {
                // شركةٌ قائمةٌ قبل هذا النظام: يُكتب ما عُدِّل وحدَه، وتكاملاتُها لا تُفصل
                $row = SubscriptionAgreement::create([
                    'business_id' => $business->id, 'reference_plan_id' => $business->plan_id,
                    'features' => $plan['features'], 'limits' => $plan['limits'], 'strict_integrations' => false,
                    'renewal_price' => $plan['renewal_price'], 'cycle' => $plan['renewal_touched'] ? 'monthly' : null,
                    'reason' => mb_substr(trim($reason), 0, 255), 'created_by' => $by->id, 'updated_by' => $by->id,
                    'version' => 1, 'terms' => $terms,
                ]);
            } else {
                // الإجماليُّ المتَّفق وسعرُ الباقة والخصمُ ولقطةُ العرض لا تُكتب هنا: اتفاقٌ ماليٌّ مضى لا يُعدَّل بصمت
                $row->update([
                    'reference_plan_id' => $business->plan_id,
                    'features' => $plan['features'], 'limits' => $plan['limits'],
                    'renewal_price' => $plan['renewal_price'], 'cycle' => $row->cycle ?: ($plan['renewal_touched'] ? 'monthly' : null),
                    'version' => (int) $row->version + 1, 'updated_by' => $by->id, 'terms' => $terms,
                ]);
            }

            self::record($row, 'edit', $reason, $plan['changes'], $by);
            Agreement::flush();
            Entitlements::flush();

            Activity::log('updated', 'عدّل اتفاق اشتراك «'.$business->name.'» (نسخة '.$row->version.'): '
                .implode('، ', array_map(fn ($c) => $c['label'], $plan['changes'])).' — '.mb_substr(trim($reason), 0, 150), [
                    'business_id' => null, 'subject_id' => $business->id, 'subject_type' => 'business',
                ]);

            return $row->fresh();
        });
    }
}
