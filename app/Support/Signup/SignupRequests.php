<?php

namespace App\Support\Signup;

use App\Models\AddonOrder;
use App\Models\Business;
use App\Models\CrmLead;
use App\Models\Currency;
use App\Models\Invoice;
use App\Models\Plan;
use App\Models\PlatformAttachment;
use App\Models\PlatformDocument;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\Subscription;
use App\Models\SubscriptionAddon;
use App\Models\SubscriptionAgreement;
use App\Models\User;
use App\Support\Activity;
use App\Support\Addons\AddonOrders;
use App\Support\Addons\Catalog;
use App\Support\Addons\Entitlements;
use App\Support\Addons\PricingPolicy;
use App\Support\Agreements\Agreement;
use App\Support\Agreements\AgreementEditor;
use App\Support\Agreements\UnifiedAgreement;
use App\Support\Billing;
use App\Support\BusinessTypes;
use App\Support\Contention;
use App\Support\Crm;
use App\Support\CrmLeads;
use App\Support\Demo;
use App\Support\MerchantAccount;
use App\Support\NewMerchantSubscription;
use App\Support\PlanLimits;
use App\Support\Platform\SubscriptionFile;
use App\Support\Sectors;
use App\Support\WhatsAppMode;
use App\Support\WhatsAppPhone;
use DomainException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * طلبُ التسجيل — الاتفاقُ مع عميلٍ قبل أن توجد شركتُه.
 *
 * ═══ ما هو وما ليس هو ═══
 *
 * مسوّدةٌ تُحفظ وتُستأنف وتُسعَّر وتُصدَر لها وثيقةٌ مبدئيّة (`SignupDocuments`) وتُوافَق وتُسدَّد
 * وتُلغى — **ولا يُنشأ فيها `Business` ولا `User`**. الشركةُ والمالكُ لا يُكتبان إلّا في `create`،
 * في معاملةٍ واحدة. وكلمةُ المرور لا تدخل المسوّدةَ ولا الوثيقةَ ولا السجلّ: تُطلب في تلك الخطوة وحدَها.
 *
 * ═══ المحاورُ المستقلّة ═══
 *
 *   status          draft → awaiting_approval → awaiting_payment → ready → completed | cancelled
 *   approval_status pending | approved
 *   payment_status  unpaid | paid
 *   document_status none | issued | outdated | cancelled   (الوثيقةُ التي بين يدي العميل)
 *   send_status     none | queued | sent | delivered | read | failed | unavailable (آخرُ إرسال)
 */
final class SignupRequests
{
    public const DRAFT = 'draft';

    public const AWAITING_APPROVAL = 'awaiting_approval';

    public const AWAITING_PAYMENT = 'awaiting_payment';

    public const READY = 'ready';

    public const COMPLETED = 'completed';

    public const CANCELLED = 'cancelled';

    public const STATUSES = [self::DRAFT, self::AWAITING_APPROVAL, self::AWAITING_PAYMENT, self::READY, self::COMPLETED, self::CANCELLED];

    /** نوعُ مرفق شعار المسوّدة (`platform_attachments.kind`) */
    public const LOGO = 'signup_logo';

    /** بدأه مديرُ المنصّة من المعالج */
    public const SOURCE_PLATFORM = 'platform';

    /** بدأ من ملفّ عميلٍ محتمل — ومنه استفساراتُ الموقع */
    public const SOURCE_CRM = 'crm';

    /** يرقّي شركةً قائمةً في تجربتها — لا شركةَ تُنشأ منه (`convert`) */
    public const SOURCE_CONVERSION = 'conversion';

    /** ما يُعدَّل فيه الطلب — بعد السداد أو الإنشاء أو الإلغاء يُغلق */
    private const EDITABLE = [self::DRAFT, self::AWAITING_APPROVAL, self::AWAITING_PAYMENT];

    /** @return array<string, mixed> */
    private static function rules(): array
    {
        return [
            'business' => ['nullable', 'array'],
            'business.name' => ['nullable', 'string', 'max:150'],
            'business.type' => ['nullable', 'string', 'max:100'],
            'business.sector_id' => ['nullable', 'integer', 'exists:sectors,id'],
            // قطاعٌ أو قطاعان — اشتراكٌ واحدٌ في الحالين (`Sectors::plansFor`)
            'business.sector_ids' => ['nullable', 'array', 'max:10'],
            'business.sector_ids.*' => ['integer', 'distinct', 'exists:sectors,id'],
            'business.name_en' => ['nullable', 'string', 'max:150'],
            'business.phone' => ['nullable', 'string', 'max:50'],
            'business.currency' => ['nullable', Rule::in(array_keys(Demo::SYMBOLS))],
            // يُكتبان على ورقة المنصّة وحدَها — لا يمسّان إعدادات ضريبة المتجر
            'business.cr' => ['nullable', 'string', 'max:60'],
            'business.vat_number' => ['nullable', 'string', 'max:60'],
            'business.country' => ['nullable', 'string', 'max:100'],
            'business.city' => ['nullable', 'string', 'max:100'],
            'business.address' => ['nullable', 'string', 'max:255'],
            'owner' => ['nullable', 'array'],
            'owner.name' => ['nullable', 'string', 'max:150'],
            'owner.phone' => ['nullable', 'string', 'max:50'],
            'owner.email' => ['nullable', 'email', 'max:150'],
            // اسمُ المستخدم يُحفظ — وكلمةُ المرور لا تُحفظ في أيّ مكان
            'owner.login_username' => ['nullable', 'string', 'max:60'],
            'subscription' => ['nullable', 'array'],
            'subscription.mode' => ['nullable', Rule::in(NewMerchantSubscription::MODES)],
            'subscription.plan_id' => ['nullable', 'integer', 'exists:plans,id'],
            'subscription.cycle' => ['nullable', Rule::in(Billing::CYCLES)],
            'subscription.grant_until' => ['nullable', 'date', 'after_or_equal:today'],
            'subscription.grant_reason' => ['nullable', 'string', 'max:255'],
            // منحةٌ تتبعها دورةٌ مدفوعة — فاتورةُ تجديدٍ معلّقةٌ تصدر مع الإنشاء، كما في المسار السابق
            'subscription.grant_paid_cycle' => ['nullable', 'boolean'],
            'agreement' => ['nullable', 'array'],
            'agreement.custom' => ['nullable', 'boolean'],
            'agreement.reason' => ['nullable', 'string', 'max:255'],
            'agreement.internal_notes' => ['nullable', 'string', 'max:2000'],
            'agreement.features' => ['nullable', 'array'],
            'agreement.limits' => ['nullable', 'array'],
            'pricing' => ['nullable', 'array'],
            'pricing.plan_price' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'pricing.final_price' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'pricing.setup_fee' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'pricing.renewal_price' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            // بنودٌ ماليّةٌ مخصّصة: مبلغٌ فقط — لا تفتح خدمةً ولا صلاحيّة (`SignupQuote::customLines`)
            'pricing.custom_lines' => ['nullable', 'array', 'max:'.SignupQuote::MAX_CUSTOM_LINES],
            'pricing.custom_lines.*' => ['array'],
            'pricing.custom_lines.*.name' => ['required', 'string', 'min:2', 'max:120'],
            'pricing.custom_lines.*.quantity' => ['required', 'integer', 'min:1', 'max:999'],
            'pricing.custom_lines.*.unit' => ['required', 'numeric', 'min:0', 'max:1000000', 'decimal:0,3'],
            'pricing.custom_lines.*.recurring' => ['nullable', 'boolean'],
            'pricing.discount' => ['nullable', 'array'],
            'pricing.discount.type' => ['nullable', Rule::in([SignupQuote::FIXED, SignupQuote::PERCENT])],
            'pricing.discount.value' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'addons' => ['nullable', 'array', 'max:20'],
            'addons.*.addon_id' => ['required', 'integer', 'exists:subscription_addons,id'],
            'addons.*.quantity' => ['nullable', 'integer', 'min:1', 'max:50'],
            'addons.*.unit_price' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'addons.*.setup_fee' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'addons.*.usage_fee' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'addons.*.usage_unit' => ['nullable', 'string', 'max:60'],
            'document' => ['nullable', 'array'],
            'document.valid_days' => ['nullable', 'integer', 'min:1', 'max:90'],
            'document.public_notes' => ['nullable', 'string', 'max:2000'],
            // الطريقةُ المتوقَّعة — والسدادُ يُسجَّل بطريقته الفعليّة (`recordPayment`)
            'document.payment_method' => ['nullable', 'string', 'max:40'],
            // ما أبدى صاحبُ التجربة اهتمامَه به — يُقرأ ولا يفتح شيئًا ولا يُفوتَر
            'interests' => ['nullable', 'array'],
            'interests.addons' => ['nullable', 'array', 'max:40'],
            'interests.addons.*' => ['integer', 'distinct', 'exists:subscription_addons,id'],
            'interests.features' => ['nullable', 'array', 'max:40'],
            'interests.features.*' => ['string', Rule::in(Agreement::writable())],
            'interests.note' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * يُنقّى الإدخالُ بقائمةٍ بيضاء — ما ليس فيها لا يُكتب، وفي مقدّمته كلُّ ما يشبه كلمةَ مرور.
     *
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    public static function clean(array $input): array
    {
        $validator = Validator::make($input, self::rules());
        $data = $validator->validate();

        $payload = array_intersect_key($data, array_flip(['business', 'owner', 'subscription', 'agreement', 'pricing', 'addons', 'document', 'interests']));

        // ومفتاحٌ مسمًّى كلمةً أو سرًّا أو رمزًا لا يبقى — ولو تسلّل في فرعٍ حرّ (`agreement.features`)
        $strip = function (array $a) use (&$strip): array {
            foreach ($a as $k => $v) {
                if (is_string($k) && preg_match('/pass|secret|token|pwd/i', $k)) {
                    unset($a[$k]);
                } elseif (is_array($v)) {
                    $a[$k] = $strip($v);
                }
            }

            return $a;
        };

        return $strip($payload);
    }

    /**
     * يحفظ مسوّدةً جديدةً أو يعدّل مسوّدةً قائمة.
     *
     * `$clientKey` مفتاحُ الشاشة لهذه المحاولة: ضغطتان معًا أو إعادةُ إرسال تُنتجان طلبًا واحدًا.
     *
     * @param  array<string, mixed>  $input
     */
    public static function save(array $input, User $by, ?SignupRequest $existing = null, ?string $clientKey = null, string $source = self::SOURCE_PLATFORM): SignupRequest
    {
        $payload = self::clean($input);
        $business = (array) ($payload['business'] ?? []);
        $owner = (array) ($payload['owner'] ?? []);

        if (trim((string) ($business['name'] ?? '')) === '' && trim((string) ($owner['phone'] ?? '')) === '') {
            throw ValidationException::withMessages(['business.name' => __('اكتب اسم الشركة أو رقم هاتف المالك لحفظ المسوّدة.')]);
        }

        if (($payload['agreement']['custom'] ?? false)) {
            Agreement::validate((array) ($payload['agreement']['features'] ?? []), (array) ($payload['agreement']['limits'] ?? []), 'agreement');
        }

        try {
            $quote = SignupQuote::build($payload);
        } catch (DomainException) {
            $quote = null; // مسوّدةٌ ناقصة: يُحفظ ما كُتب، ويُمنع الإصدارُ لا الحفظ
        }

        $phone = self::phoneOf($payload);
        $list = [
            'company_name' => $business['name'] ?? null,
            'owner_name' => $owner['name'] ?? null,
            'phone' => $phone,
            'email' => $owner['email'] ?? null,
            'plan_id' => $payload['subscription']['plan_id'] ?? null,
            'subscription_mode' => $payload['subscription']['mode'] ?? null,
            'cycle' => $payload['subscription']['cycle'] ?? null,
            'total' => $quote['total'] ?? null,
            'renewal_amount' => $quote['renewal'] ?? null,
            'payload' => $payload,
        ];

        if (! $existing && $clientKey !== null && ($dup = SignupRequest::where('client_key', $clientKey)->first())) {
            return $dup;
        }

        if (! $existing) {
            // ضغطتان معًا بمفتاح الشاشة نفسِه: الثانيةُ تصطدم بالفهرس الفريد فتقرأ ما كتبته الأولى
            $created = Contention::attempt(function () use ($list, $by, $clientKey, $source) {
                $request = SignupRequest::create($list + [
                    'ref' => (string) Str::ulid(), 'client_key' => $clientKey, 'created_by' => $by->id, 'assigned_to' => $by->id,
                    'status' => self::DRAFT, 'source' => $source,
                ]);

                Activity::log('created', 'بدأ طلب تسجيل: '.($list['company_name'] ?: $list['phone']), [
                    'business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request',
                ]);

                return $request;
            });

            return $created ?? SignupRequest::where('client_key', $clientKey)->firstOrFail();
        }

        return DB::transaction(function () use ($existing, $list, $payload) {
            $request = SignupRequest::whereKey($existing->id)->lockForUpdate()->firstOrFail();

            if ($request->payment_status !== 'unpaid') {
                throw new DomainException(__('سُجّل سدادُ هذا الطلب — لا يُعدَّل اتفاقٌ دُفع. ألغِ الطلب وسوِّ المبلغ ثمّ افتح طلبًا جديدًا.'));
            }
            if (! in_array($request->status, self::EDITABLE, true)) {
                throw new DomainException(__('هذا الطلب مغلقٌ للتعديل.'));
            }

            $doc = $request->currentDocument();
            if ($doc) {
                // الوثيقةُ القائمة لا تُعاد تسعيرُها بتغيّر الكتالوج: مبلغُ الطلب مبلغُها حتى تصدر مراجعة
                unset($list['total'], $list['renewal_amount']);
            }
            $request->fill($list);

            /*
             * ═══ المطابقةُ ببصمة الاتفاق كلِّه لا بإجماليّه ═══
             *
             * تبديلُ ميزةٍ بأخرى، أو حدٍّ بحدّ، أو إضافةٍ بأخرى بالسعر نفسِه، أو اسمِ العميل — كلُّه يغيّر
             * الاتفاق ولو بقي الإجمالي. فأيُّ فرقٍ بين مدخلات الوثيقة ومدخلات المسوّدة يجعل الوثيقةَ غيرَ
             * مطابقة، ويُسقط الاعتمادَ الذي كان لها، ويُعيد الطلبَ مسوّدةً حتى تصدر مراجعةٌ بسببٍ وتُعتمد.
             * والوثيقةُ القديمة تبقى محفوظةً كما صدرت.
             */
            if ($doc && in_array($request->document_status, ['issued', 'outdated'], true)) {
                if ($doc->inputs_hash !== self::inputsHash($payload)) {
                    $wasApproved = $request->approval_status === 'approved';
                    $request->forceFill([
                        'document_status' => 'outdated', 'approval_status' => 'pending',
                        'approved_at' => null, 'approved_document_id' => null, 'approved_by' => null,
                        'status' => self::DRAFT,
                    ]);
                    if ($wasApproved) {
                        Activity::log('updated', 'عُدِّل اتفاق طلب التسجيل '.$request->company_name.' بعد اعتماده — سقط الاعتماد وتلزم مراجعةٌ جديدة للوثيقة '.$doc->number, [
                            'business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request',
                        ]);
                    }
                } elseif ($request->document_status === 'outdated') {
                    // عاد الاتفاقُ كما في الوثيقة: هي مطابقةٌ من جديد — والاعتمادُ الساقط لا يعود وحدَه
                    $request->forceFill(['document_status' => 'issued', 'status' => self::AWAITING_APPROVAL]);
                }
            }
            $request->save();

            // اتفاقيةٌ لم تُوقَّع على وثيقةٍ سقطت بتعديل المسوّدة: رابطُها يموت ولا يُوقَّع على اتفاقٍ لم يعد قائمًا
            UnifiedAgreement::supersede($request);

            return $request->fresh();
        });
    }

    /**
     * مدخلاتُ الاتفاق التجاريّة مطبَّعةً — ما يراه العميلُ في وثيقته وما تُبنى عليه شركتُه.
     *
     * تُقارَن **المدخلات** لا الأسعارُ المحسوبة: تغيّرُ سعرٍ في الكتالوج بعد الإصدار لا يجعل وثيقةً صادرةً
     * غيرَ مطابقة (ما صدر هو الاتفاق)، وتغييرُ المدير لأيّ عنصرٍ منها يجعلها كذلك. والملاحظاتُ الداخليّة
     * واسمُ المستخدم ليسا من الاتفاق.
     *
     * @return array<string, mixed>
     */
    public static function inputs(array $payload): array
    {
        $n = fn ($v) => ($v === null || $v === '') ? null : number_format((float) $v, 3, '.', '');
        $fee = fn ($v) => ($v === null || $v === '' || (float) $v == 0.0) ? null : number_format((float) $v, 3, '.', '');
        $t = fn ($v) => ($v = trim((string) ($v ?? ''))) === '' ? null : $v;

        $biz = (array) ($payload['business'] ?? []);
        $owner = (array) ($payload['owner'] ?? []);
        $sub = (array) ($payload['subscription'] ?? []);
        $agreement = (array) ($payload['agreement'] ?? []);
        $pricing = (array) ($payload['pricing'] ?? []);
        $custom = (bool) ($agreement['custom'] ?? false);
        $sectorIds = Sectors::chosen($biz);
        sort($sectorIds);

        $features = [];
        $limits = [];
        if ($custom) {
            foreach ((array) ($agreement['features'] ?? []) as $k => $v) {
                if (is_bool($v)) {
                    $features[(string) $k] = $v;
                }
            }
            ksort($features);
            foreach ((array) ($agreement['limits'] ?? []) as $k => $row) {
                $mode = is_array($row) ? ($row['mode'] ?? Agreement::PLAN) : Agreement::PLAN;
                if ($mode !== Agreement::PLAN) {
                    $limits[(string) $k] = ['mode' => $mode, 'value' => $mode === Agreement::CUSTOM ? (int) ($row['value'] ?? 0) : null];
                }
            }
            ksort($limits);
        }

        $addons = [];
        foreach ((array) ($payload['addons'] ?? []) as $row) {
            $addons[] = [
                'addon_id' => (int) ($row['addon_id'] ?? 0), 'quantity' => max(1, (int) ($row['quantity'] ?? 1)),
                'unit_price' => $n($row['unit_price'] ?? null), 'setup_fee' => $fee($row['setup_fee'] ?? null),
                'usage_fee' => $n($row['usage_fee'] ?? null), 'usage_unit' => $t($row['usage_unit'] ?? null),
            ];
        }
        usort($addons, fn ($a, $b) => $a['addon_id'] <=> $b['addon_id']);

        // وتُضاف إلى البصمة متى وُجدت وحدَها: بصماتُ ما صدر قبلها حُسبت بدونها فلا تتغيّر
        $customLines = [];
        foreach ((array) ($pricing['custom_lines'] ?? []) as $row) {
            $row = (array) $row;
            $customLines[] = [
                'name' => trim((string) ($row['name'] ?? '')), 'quantity' => max(1, (int) ($row['quantity'] ?? 1)),
                'unit' => $n($row['unit'] ?? null), 'recurring' => filter_var($row['recurring'] ?? false, FILTER_VALIDATE_BOOLEAN),
            ];
        }

        $discount = (array) ($pricing['discount'] ?? []);
        $discountOn = ! empty($discount['type']) && (float) ($discount['value'] ?? 0) > 0;

        return [
            // وما زيد بعدها يدخل البصمةَ متى كُتب وحدَه — كالبنود المخصّصة: بصماتُ ما صدر قبله لا تتغيّر
            'business' => ['name' => $t($biz['name'] ?? null), 'type' => $t($biz['type'] ?? null), 'city' => $t($biz['city'] ?? null), 'address' => $t($biz['address'] ?? null)]
                + array_filter(['name_en' => $t($biz['name_en'] ?? null), 'cr' => $t($biz['cr'] ?? null), 'vat_number' => $t($biz['vat_number'] ?? null)])
                + (count($sectorIds) > 1 ? ['sector_ids' => $sectorIds] : []),
            'owner' => ['name' => $t($owner['name'] ?? null), 'phone' => self::phoneOf($payload), 'email' => $t($owner['email'] ?? null)],
            'subscription' => ['mode' => $sub['mode'] ?? null, 'plan_id' => isset($sub['plan_id']) ? (int) $sub['plan_id'] : null, 'cycle' => $sub['cycle'] ?? null],
            'agreement' => ['custom' => $custom, 'features' => $features, 'limits' => $limits],
            'pricing' => [
                'plan_price' => $n($pricing['plan_price'] ?? null), 'final_price' => $n($pricing['final_price'] ?? null),
                'setup_fee' => $fee($pricing['setup_fee'] ?? null), 'renewal_price' => $n($pricing['renewal_price'] ?? null),
                'discount' => $discountOn ? ['type' => $discount['type'], 'value' => $n($discount['value'])] : null,
            ] + ($customLines ? ['custom_lines' => $customLines] : []),
            'addons' => $addons,
            'document' => ['valid_days' => isset($payload['document']['valid_days']) ? (int) $payload['document']['valid_days'] : null, 'public_notes' => $t($payload['document']['public_notes'] ?? null)],
        ];
    }

    public static function inputsHash(array $payload): string
    {
        return hash('sha256', json_encode(self::inputs($payload), JSON_UNESCAPED_UNICODE));
    }

    /** أتطابق الوثيقةُ الحاليّة مسوّدةَ الطلب عنصرًا عنصرًا؟ */
    public static function documentMatches(SignupRequest $request, ?SignupRequestDocument $doc = null): bool
    {
        $doc ??= $request->currentDocument();

        return $doc !== null && $doc->is_current && $doc->status === 'issued' && $request->document_status === 'issued'
            && $doc->inputs_hash !== null && hash_equals($doc->inputs_hash, self::inputsHash((array) $request->payload));
    }

    /** رقمُ المالك مطبَّعًا — وإلّا null */
    public static function phoneOf(array $payload): ?string
    {
        return WhatsAppPhone::normalize((string) ($payload['owner']['phone'] ?? ''));
    }

    /**
     * ملفُّ العميل المحتمل: يوجد فيُستعاد، وإلّا يُنشأ — ولا يتكرّر لرقمٍ واحد (`CrmLeads`).
     *
     * ═══ الرقمُ يعرّف شخصًا لا شركة ═══
     *
     * ملفُّ العميل المحتمل ملفُّ **رقم**: مالكٌ واحدٌ قد يفتح شركتَين برقمه. فالربطُ هنا يضع الطلبَ في ملفّ
     * صاحب الرقم، ولا يجعل الشركتَين واحدة: كلُّ وثيقةٍ تُعرض في الملفّ باسم شركتها، وملفُّ الشركة بعد
     * الإنشاء يقرأ وثائقَه من **طلبها** (`signup_requests.business_id`) لا من الرقم. وما يشاركه الرقمُ
     * يُقال للمدير قبل الإصدار (`phoneMatches`). وإن بُدِّل رقمُ المالك بعد الربط انتقل الطلبُ إلى ملفّ الرقم الجديد.
     */
    public static function linkLead(SignupRequest $request): SignupRequest
    {
        $phone = (string) ($request->payload['owner']['phone'] ?? '');
        $normalized = WhatsAppPhone::normalize($phone);
        if ($normalized === null) {
            throw ValidationException::withMessages(['owner.phone' => __('اكتب رقم هاتفٍ صالحًا للمالك.')]);
        }

        if ($request->crm_lead_id && CrmLead::whereKey($request->crm_lead_id)->value('phone') === $normalized) {
            return $request;
        }

        $lead = CrmLeads::findOrCreateByPhone($phone, Crm::SOURCE_MANUAL, $request->owner_name ?: $request->company_name)['lead'];
        $request->update(['crm_lead_id' => $lead->id]);

        return $request->fresh();
    }

    /**
     * ما يشاركه رقمُ المالك — يُعرض تنبيهًا ولا يُدمج به شيء.
     *
     * @return array{lead_business: ?array{id: int, name: string}, other_requests: list<array{id: int, company_name: ?string, status: string}>}
     */
    public static function phoneMatches(SignupRequest $request): array
    {
        $phone = self::phoneOf((array) $request->payload);
        if ($phone === null) {
            return ['lead_business' => null, 'other_requests' => []];
        }

        $lead = CrmLead::where('phone', $phone)->first();
        $business = $lead?->converted_business_id ? Business::find($lead->converted_business_id, ['id', 'name']) : null;

        return [
            'lead_business' => $business && (int) $business->id !== (int) $request->business_id ? ['id' => $business->id, 'name' => $business->name] : null,
            'other_requests' => SignupRequest::where('phone', $phone)->where('id', '!=', $request->id)
                ->whereNotIn('status', [self::CANCELLED])->orderByDesc('id')->limit(5)
                ->get(['id', 'company_name', 'status'])
                ->map(fn ($r) => ['id' => $r->id, 'company_name' => $r->company_name, 'status' => $r->status])->all(),
        ];
    }

    private static function noPaper(SignupRequest $request): bool
    {
        return in_array($request->subscription_mode, [NewMerchantSubscription::TRIAL, NewMerchantSubscription::GRANT], true);
    }

    /**
     * الاعتمادُ لوثيقةٍ بعينها — لا للطلب مجرَّدًا.
     *
     * يُكتب رقمُ الوثيقة المعتمدة (`approved_document_id`): فمراجعةٌ تصدر بعده أو تعديلٌ في المسوّدة
     * يُسقطه، والسدادُ والإنشاءُ يسألان عنه. وما إجماليُّه صفرٌ (خصمٌ كامل، سعرٌ مخصّصٌ صفر، إضافاتٌ
     * مجّانيّة) يصير جاهزًا بلا سداد — لا ينتظر مبلغًا لن يأتي.
     */
    public static function approve(SignupRequest $request, User $by): SignupRequest
    {
        return DB::transaction(function () use ($request, $by) {
            $request = SignupRequest::whereKey($request->id)->lockForUpdate()->firstOrFail();

            if ($request->approval_status === 'approved') {
                return $request;
            }

            $doc = null;
            if (self::noPaper($request)) {
                // التجربةُ والمنحةُ بلا وثيقةٍ ولا سداد: يُعتمد الطلبُ مسوّدةً فيصير جاهزًا
                if (! in_array($request->status, [self::DRAFT, self::AWAITING_APPROVAL], true)) {
                    throw new DomainException(__('لا يُعتمد طلبٌ مغلق.'));
                }
            } else {
                if ($request->status !== self::AWAITING_APPROVAL) {
                    throw new DomainException(__('لا يُعتمد طلبٌ لم تُصدَر وثيقتُه.'));
                }
                $doc = $request->currentDocument();
                if (! self::documentMatches($request, $doc)) {
                    throw new DomainException(__('تغيّر الاتفاق بعد إصدار الوثيقة — أصدر نسخةً محدَّثةً واعتمدها.'));
                }
            }

            $needsPayment = $doc !== null && (float) $doc->total > 0;
            $request->update([
                'approval_status' => 'approved', 'approved_at' => now(), 'approved_by' => $by->id,
                'approved_document_id' => $doc?->id,
                'status' => $needsPayment ? self::AWAITING_PAYMENT : self::READY,
                // لا مبلغَ يُنتظر: «معفى» لا «مدفوع» — لم يُحصَّل شيء ولا يُقال إنّه حُصِّل
                'payment_status' => $doc !== null && ! $needsPayment ? 'waived' : $request->payment_status,
            ]);

            Activity::log('updated', 'اعتُمد طلب التسجيل: '.$request->company_name.($doc ? ' — الوثيقة '.$doc->number.' (مراجعة '.$doc->revision.')' : ''), [
                'business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request',
            ]);

            return $request->fresh();
        });
    }

    /**
     * يسجَّل السدادُ مرّةً — الثانيةُ لا تُسجَّل ولا تُضاعف — وعلى الوثيقة المعتمدة المطابقة وحدَها.
     *
     * ═══ والزائد ═══
     *
     * مبلغٌ يزيد عن إجمالي الوثيقة لا يُقبل بصمت: يُرفض حتى يُقرّ المديرُ به (`$acceptOver`)، فيُحفظ
     * المدفوعُ كلُّه ويُكتب الزائدُ «مستحقَّ الردّ» (`settlement_status = refund_due`) حتى تُسجَّل تسويتُه.
     * والفاتورةُ الرسميّة بمبلغ الوثيقة وحدَه — فالزائدُ ليس إيرادًا.
     */
    public static function recordPayment(SignupRequest $request, float $amount, string $method, ?string $reference, User $by, bool $acceptOver = false): SignupRequest
    {
        return DB::transaction(function () use ($request, $amount, $method, $reference, $by, $acceptOver) {
            $request = SignupRequest::whereKey($request->id)->lockForUpdate()->firstOrFail();

            if ($request->payment_status === 'paid') {
                throw new DomainException(__('سُجّل سدادُ هذا الطلب من قبل.'));
            }
            if ($request->status !== self::AWAITING_PAYMENT) {
                throw new DomainException(__('الطلبُ ليس بانتظار السداد.'));
            }
            $doc = $request->currentDocument();
            if (! self::documentMatches($request, $doc) || (int) $request->approved_document_id !== (int) $doc->id) {
                throw new DomainException(__('أصدر وثيقةً محدَّثةً واعتمدها قبل تسجيل السداد.'));
            }

            $paid = (int) round($amount * 1000);
            $due = (int) round(((float) $doc->total) * 1000);
            if ($paid < $due) {
                throw new DomainException(__('المبلغ أقلُّ من إجمالي الوثيقة :t.', ['t' => number_format($due / 1000, 3)]));
            }
            $over = $paid - $due;
            if ($over > 0 && ! $acceptOver) {
                throw ValidationException::withMessages(['amount' => __('المبلغ يزيد عن إجمالي الوثيقة بـ:o. صحّح المبلغ، أو أكّد تسجيلَ الزائد مستحقًّا للردّ.', ['o' => number_format($over / 1000, 3)])]);
            }

            $request->update([
                'payment_status' => 'paid', 'paid_at' => now(), 'paid_amount' => round($paid / 1000, 3), 'paid_by' => $by->id,
                'payment_method' => mb_substr($method, 0, 40), 'payment_reference' => $reference ? mb_substr($reference, 0, 80) : null,
                'overpaid_amount' => $over > 0 ? round($over / 1000, 3) : null,
                'settlement_status' => $over > 0 ? 'refund_due' : 'none',
                'settlement_amount' => $over > 0 ? round($over / 1000, 3) : null,
                'status' => self::READY,
            ]);

            Activity::log('created', 'سجّل سداد طلب التسجيل '.$request->company_name.' بمبلغ '.number_format($paid / 1000, 3)
                .($over > 0 ? ' — منه '.number_format($over / 1000, 3).' زائدٌ مستحقُّ الردّ' : ''), [
                    'business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request',
                ]);

            return $request->fresh();
        });
    }

    /**
     * الإلغاءُ يُبقي الوثائقَ محفوظةً ويُلغي رابطَها — ولا يمسّ شركةً (لا شركةَ).
     *
     * ═══ وإلغاءُ طلبٍ مدفوع ═══
     *
     * لا يُخفي ما دُفع: السدادُ يبقى على الطلب كما سُجِّل، والمبلغُ كلُّه يصير «مستحقَّ الردّ» ظاهرًا في
     * القائمة وملفّ الطلب حتى تُسجَّل تسويتُه (`settle`) بطريقتها ومرجعها. ولم تصدر فاتورةٌ رسميّةٌ بعدُ
     * (تصدر مع إنشاء الشركة) فلا إيرادَ يُعكس.
     */
    public static function cancel(SignupRequest $request, string $reason, User $by): SignupRequest
    {
        return DB::transaction(function () use ($request, $reason) {
            $request = SignupRequest::whereKey($request->id)->lockForUpdate()->firstOrFail();

            if ($request->status === self::COMPLETED) {
                throw new DomainException(__('أُنشئت الشركةُ من هذا الطلب — لا يُلغى.'));
            }
            if ($request->status === self::CANCELLED) {
                return $request;
            }
            if (mb_strlen(trim($reason)) < 3) {
                throw ValidationException::withMessages(['reason' => __('اكتب سبب الإلغاء.')]);
            }

            $paid = $request->payment_status === 'paid' ? (float) $request->paid_amount : 0.0;
            $request->update([
                'status' => self::CANCELLED, 'cancelled_at' => now(), 'cancel_reason' => mb_substr(trim($reason), 0, 255),
                'document_status' => $request->document_status === 'none' ? 'none' : 'cancelled',
                'settlement_status' => $paid > 0 ? 'refund_due' : $request->settlement_status,
                'settlement_amount' => $paid > 0 ? round($paid, 3) : $request->settlement_amount,
            ]);
            $request->documents()->where('status', 'issued')->update(['token_revoked_at' => now()]);
            // والاتفاقيةُ غيرُ الموقَّعة تُلغى معه — الموقَّعةُ لا تُمسّ
            UnifiedAgreement::supersede($request);

            Activity::log('deleted', 'أُلغي طلب التسجيل: '.$request->company_name.' — '.$reason
                .($paid > 0 ? ' — المدفوع '.number_format($paid, 3).' مستحقُّ الردّ' : ''), [
                    'business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request',
                ]);

            return $request->fresh();
        });
    }

    /** تُسجَّل تسويةُ المبلغ المستحقّ الردّ (زائدٌ عن السداد أو سدادُ طلبٍ أُلغي) — مرّةً، بطريقتها ومرجعها */
    public static function settle(SignupRequest $request, string $method, ?string $reference, ?string $note, User $by): SignupRequest
    {
        return DB::transaction(function () use ($request, $method, $reference, $note, $by) {
            $request = SignupRequest::whereKey($request->id)->lockForUpdate()->firstOrFail();

            if ($request->settlement_status !== 'refund_due') {
                throw new DomainException(__('لا مبلغَ مستحقَّ الردّ على هذا الطلب.'));
            }
            if (trim($method) === '') {
                throw ValidationException::withMessages(['method' => __('اكتب طريقة الردّ.')]);
            }

            $request->update([
                'settlement_status' => 'refunded', 'settled_at' => now(), 'settled_by' => $by->id,
                'settlement_method' => mb_substr(trim($method), 0, 40),
                'settlement_reference' => $reference ? mb_substr(trim($reference), 0, 80) : null,
                'settlement_note' => $note ? mb_substr(trim($note), 0, 255) : null,
            ]);

            Activity::log('updated', 'سُجّل ردُّ '.number_format((float) $request->settlement_amount, 3).' لطلب التسجيل '.$request->company_name.' — '.$method, [
                'business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request',
            ]);

            return $request->fresh();
        });
    }

    /**
     * ═══ الإنشاءُ النهائيّ — الشركةُ والمالكُ والاشتراكُ والفاتورةُ معًا أو لا شيء ═══
     *
     * ═══ ومصدرُ الحقيقة ═══
     *
     * في الاشتراك المدفوع: **لقطةُ الوثيقة المعتمدة** — باقتُها وأسعارُها وإضافاتُها ومزاياها وحدودُها وسياسةُ
     * تسعيرها. لا يُعاد بناءُ العرض من الكتالوج: فسعرُ باقةٍ تغيّر، أو إضافةٌ تغيّر اسمُها أو نوعُ تسعيرها،
     * أو حدٌّ عامٌّ عُدِّل، أو مفتاحُ السياسة قُلب بين الإصدار والإنشاء — لا يغيّر شيئًا ممّا اتُّفق عليه ودُفع.
     * والتجربةُ والمنحةُ بلا وثيقة: يُحلّ اتفاقُهما ساعةَ الإنشاء.
     *
     * @return array{business: Business, invoice: ?Invoice}
     */
    public static function create(SignupRequest $request, string $username, string $password, User $by): array
    {
        $validated = validator(['login_username' => $username, 'login_password' => $password], [
            'login_username' => array_merge(['required'], MerchantAccount::usernameRules()),
            'login_password' => ['required', 'string', 'min:8'],
        ], MerchantAccount::messages())->validate();

        if (MerchantAccount::taken($validated['login_username'])) {
            throw ValidationException::withMessages(['login_username' => __('اسم المستخدم محجوز — اختر غيره.')]);
        }

        $result = Contention::attempt(function () use ($request, $validated, $by) {
            $request = SignupRequest::whereKey($request->id)->lockForUpdate()->firstOrFail();

            if ($request->converts_business_id) {
                throw new DomainException(__('هذا الطلبُ يرقّي شركةً قائمة — لا يُنشئ شركةً ثانية.'));
            }
            if ($request->business_id || $request->status === self::COMPLETED) {
                throw new DomainException(__('أُنشئت الشركةُ من هذا الطلب من قبل.'));
            }
            if ($request->status !== self::READY || $request->approval_status !== 'approved') {
                throw new DomainException(__('لا تُنشأ الشركةُ قبل اعتماد الطلب واستيفاء سداده.'));
            }

            $payload = (array) $request->payload;
            $sub = (array) ($payload['subscription'] ?? []);
            $mode = $sub['mode'] ?? NewMerchantSubscription::TRIAL;
            $paidMode = $mode === NewMerchantSubscription::PAID;
            $doc = null;

            if ($paidMode) {
                $doc = $request->currentDocument();
                if (! self::documentMatches($request, $doc) || (int) $request->approved_document_id !== (int) $doc->id) {
                    throw new DomainException(__('تغيّر الاتفاق بعد إصدار الوثيقة — أصدر نسخةً محدَّثةً واعتمدها.'));
                }
                $quote = (array) $doc->snapshot['quote'];
                $terms = (array) $doc->snapshot['terms'];
                if ((float) $doc->total > 0 && $request->payment_status !== 'paid') {
                    throw new DomainException(__('لم يُسجَّل سدادُ هذا الطلب.'));
                }
                // اتفاقيةُ الاشتراك والخدمات الموقَّعة (إعدادٌ مطفأٌ أصلًا؛ المدفوعُ بإجماليٍّ موجبٍ وحدَه)
                UnifiedAgreement::assertSigned($request, $doc);
            } else {
                $quote = SignupQuote::build($payload);
                $terms = ['policy' => $quote['policy'], 'plan' => $quote['plan'], 'cycle' => $sub['cycle'] ?? null, 'custom' => (bool) ($payload['agreement']['custom'] ?? false)] + $quote['entitlements'];
            }

            $biz = (array) ($payload['business'] ?? []);
            $owner = (array) ($payload['owner'] ?? []);
            $data = [
                'name' => $biz['name'] ?? null, 'type' => $biz['type'] ?? null,
                'owner_name' => $owner['name'] ?? null, 'phone' => $owner['phone'] ?? null, 'email' => $owner['email'] ?? null,
                'country' => $biz['country'] ?? 'عُمان', 'city' => $biz['city'] ?? null, 'address' => $biz['address'] ?? null,
                'sector_id' => $biz['sector_id'] ?? Sectors::only()?->id,
                'plan_id' => $paidMode ? ($terms['plan']['id'] ?? null) : ($sub['plan_id'] ?? null),
            ];
            $sectorIds = Sectors::chosen($biz);
            // ما لم يُكتب يُترك لافتراض عموده — لا يُكتب فارغًا فوقه
            $data = array_merge($data, array_filter(['name_en' => $biz['name_en'] ?? null, 'phone' => $biz['phone'] ?? null], 'filled'));
            foreach (['name' => 'اسم الشركة', 'type' => 'نوع النشاط', 'sector_id' => 'القطاع'] as $k => $label) {
                if (blank($data[$k])) {
                    throw ValidationException::withMessages(["business.$k" => __('اكتب :f.', ['f' => __($label)])]);
                }
            }
            if ($mode !== NewMerchantSubscription::TRIAL && blank($data['plan_id'])) {
                throw ValidationException::withMessages(['subscription.plan_id' => __('اختر الباقة.')]);
            }

            $shape = NewMerchantSubscription::shape([
                'subscription_mode' => $mode, 'grant_until' => $sub['grant_until'] ?? null, 'grant_reason' => $sub['grant_reason'] ?? null,
            ], $data['plan_id'], $sectorIds);
            $data = array_merge($data, $shape);
            // قطاعُ الصفّ قطاعُ باقته، وما اختير معه يُكتب بجانبه (`Sectors::sync`)
            $data['sector_id'] = Sectors::primary($sectorIds, $data['plan_id'] ?? null) ?? $data['sector_id'];
            Sectors::assertPlanFits($data['sector_id'], $data['plan_id'] ?? null, 'subscription.plan_id');

            $data['registration_source'] = Business::SOURCE_PLATFORM_MANUAL;
            $data['whatsapp_mode'] = WhatsAppMode::DEFAULT;
            $data['whatsapp_shared_allowed'] = false;

            $business = new Business($data);
            // السياسةُ المجمَّدة في الوثيقة — لا سياسةُ اليوم (`Business::creating` يملؤها إن غابت)
            $business->pricing_policy = in_array($terms['policy'] ?? null, PricingPolicy::POLICIES, true) ? $terms['policy'] : PricingPolicy::forNewMerchant();
            $business->save();
            Sectors::sync($business, $sectorIds);
            self::openCurrency($business, $biz['currency'] ?? null);
            self::moveLogo($request, $business);
            $ownerUser = MerchantAccount::create($business, $validated['login_username'], $validated['login_password']);
            BusinessTypes::provision($business);

            // الاتفاقُ — لكلّ شركةٍ تُنشأ من طلب تسجيل: قيمةٌ صريحةٌ لكلّ ميزةٍ وحدّ، كما عُرضت على العميل
            self::writeAgreement($business, $request, $doc, $quote, $terms, $mode, $by);

            $invoice = null;
            if ($paidMode) {
                $invoice = self::invoiceFor($business->fresh('plan'), $doc, $quote, $by);
            } elseif ($mode === NewMerchantSubscription::GRANT) {
                // المنحةُ كما في المسار السابق: سجلُّها، ودورةٌ مدفوعةٌ تتبعها إن طُلبت (فاتورةُ تجديدٍ معلّقة)
                $follow = (bool) ($sub['grant_paid_cycle'] ?? false) && ! empty($sub['cycle']);
                try {
                    NewMerchantSubscription::start($business->fresh('plan'), [
                        'subscription_mode' => $mode, 'grant_reason' => $sub['grant_reason'] ?? '',
                        'cycle' => $follow ? $sub['cycle'] : null,
                        'addons' => $follow ? (array) ($payload['addons'] ?? []) : [],
                    ], $by);
                } catch (DomainException $e) {
                    throw ValidationException::withMessages(['subscription.cycle' => $e->getMessage()]);
                }
            }

            $request->update(['business_id' => $business->id, 'status' => self::COMPLETED, 'completed_at' => now()]);
            self::filePapers($request, $business, $doc, $invoice);

            /*
             * الملفُّ ملفُّ رقمٍ لا شركة: يُحوَّل إلى هذه الشركة إن لم يُحوَّل إلى غيرها. ومالكٌ له شركةٌ سابقةٌ
             * بالرقم نفسِه يبقى ملفُّه على شركته الأولى — والثانيةُ مرتبطةٌ بطلبها، لا تُدمج في الأولى.
             */
            if ($request->crm_lead_id && ($lead = CrmLead::find($request->crm_lead_id))) {
                if ($lead->status === Crm::ACTIVE && ! $lead->converted_business_id) {
                    CrmLeads::convert($lead, $business, $by);
                } elseif ((int) $lead->converted_business_id !== (int) $business->id) {
                    Activity::log('created', 'شركةٌ ثانيةٌ «'.$business->name.'» لصاحب الرقم نفسِه — لم تُدمج في ملفّ شركته السابقة', [
                        'business_id' => null, 'subject_id' => $business->id, 'subject_type' => 'business',
                    ]);
                }
            }

            Activity::log('created', 'أضاف شركة من طلب تسجيل: '.$business->name, ['business_id' => null, 'subject_id' => $business->id]);

            return ['business' => $business->fresh(), 'invoice' => $invoice?->fresh(), 'owner' => $ownerUser];
        });

        if ($result === null) {
            throw ValidationException::withMessages(['login_username' => __('أُضيفت شركةٌ بهذا الحساب للتوّ — لم يُكرَّر شيء.')]);
        }

        // بعد الإيداع: نسخةُ الفاتورة النهائيّة المدفوعة تُحفظ في ملفّ الشركة — وفشلُ الحفظ لا يُسقط الإنشاء (يُعاد عند أوّل طلب)
        SubscriptionFile::archiveInvoice($result['invoice']);

        return ['business' => $result['business'], 'invoice' => $result['invoice']];
    }

    /** يكتب اتفاقَ الشركة من شروطٍ محلولة — جديدًا، أو فوق اتفاق تجربتها حين تُرقّى */
    private static function writeAgreement(Business $business, SignupRequest $request, ?SignupRequestDocument $doc, array $quote, array $terms, string $mode, User $by): SubscriptionAgreement
    {
        $payload = (array) $request->payload;
        $sub = (array) ($payload['subscription'] ?? []);
        $agreement = (array) ($payload['agreement'] ?? []);
        $pricing = (array) ($payload['pricing'] ?? []);
        $paidMode = $mode === NewMerchantSubscription::PAID;
        $existing = SubscriptionAgreement::where('business_id', $business->id)->lockForUpdate()->first();

        $row = SubscriptionAgreement::updateOrCreate(['business_id' => $business->id], [
            'reference_plan_id' => $business->plan_id,
            'features' => (array) $terms['features'], 'limits' => (array) $terms['limits'], 'strict_integrations' => true,
            'cycle' => $paidMode ? $quote['cycle'] : ($sub['cycle'] ?? null),
            'plan_price' => $paidMode ? ($quote['lines'][0]['unit'] ?? null) : null,
            'discount_type' => $quote['discount']['type'] ?? null, 'discount_value' => $quote['discount']['value'] ?? null,
            'setup_fee' => $paidMode ? ($quote['renewal_breakdown']['one_time'] ?? null) : null,
            'agreed_total' => $paidMode ? $quote['total'] : null,
            // سعرُ تجديد **الباقة** لهذه الدورة — تقرؤه `Billing::price`؛ والإضافاتُ تتجدّد بأسعارها المثبَّتة
            'renewal_price' => $paidMode ? $quote['plan_renewal']
                : (isset($pricing['renewal_price']) && $pricing['renewal_price'] !== '' ? round((float) $pricing['renewal_price'], 3) : null),
            'reason' => $agreement['reason'] ?? null, 'internal_notes' => $agreement['internal_notes'] ?? null,
            'signup_request_id' => $request->id, 'created_by' => $existing?->created_by ?? $by->id, 'updated_by' => $existing ? $by->id : null,
            'version' => $existing ? (int) $existing->version + 1 : 1,
            'terms' => [
                'sources' => $terms['sources'], 'limit_sources' => $terms['limit_sources'], 'policy' => $business->pricing_policy,
                'custom' => (bool) ($terms['custom'] ?? false), 'mode' => $mode,
                'document' => $doc ? ['id' => $doc->id, 'number' => $doc->number, 'revision' => $doc->revision] : null,
                'quote' => $paidMode ? $quote : null,
            ],
        ]);
        AgreementEditor::record($row, $existing ? 'conversion' : 'signup', null, [], $by);
        Agreement::flush();

        return $row;
    }

    /** الوثيقةُ والمرفقاتُ والاتفاقيةُ في ملفّ الشركة — بربط الصفوف القائمة لا بنسخها */
    private static function filePapers(SignupRequest $request, Business $business, ?SignupRequestDocument $doc, ?Invoice $invoice): void
    {
        if ($doc && $invoice) {
            $doc->update(['invoice_id' => $invoice->id]);
        }
        PlatformAttachment::where('signup_request_id', $request->id)->whereNull('business_id')->update(['business_id' => $business->id]);
        UnifiedAgreement::linkToCompany($request, $business);
        // والفاتورةُ تعرف اتفاقيتَها هي — المركَّبةَ من وثيقتها نفسِها، لا «آخرَ اتفاقيةٍ للشركة»
        if ($doc && $invoice && ($agreement = PlatformDocument::where('signup_document_id', $doc->id)
            ->where('kind', PlatformDocument::KIND_AGREEMENT)->where('status', '<>', PlatformDocument::CANCELLED)->latest('id')->first())) {
            UnifiedAgreement::linkInvoice($invoice, $agreement);
        }
    }

    /** عملةُ المتجر حين تكون غيرَ الريال العُمانيّ — والاشتراكُ مع أبعاد بالريال دائمًا */
    private static function openCurrency(Business $business, ?string $code): void
    {
        if ($code === null || $code === 'OMR' || ! isset(Demo::SYMBOLS[$code])) {
            return;
        }
        Currency::firstOrCreate(['business_id' => $business->id, 'code' => $code], [
            'name' => $code, 'symbol' => Demo::SYMBOLS[$code], 'rate' => 1, 'is_base' => true, 'active' => true,
        ]);
    }

    /** شعارٌ رُفع مع المسوّدة — يُنقل إلى الشركة يومَ تُنشأ، وتعذّرُه لا يُسقط الإنشاء */
    private static function moveLogo(SignupRequest $request, Business $business): void
    {
        $logo = PlatformAttachment::where('signup_request_id', $request->id)->where('kind', self::LOGO)->latest('id')->first();
        if (! $logo || filled($business->getRawOriginal('logo'))) {
            return;
        }
        try {
            $to = 'logos/'.Str::random(40).'.'.pathinfo($logo->path, PATHINFO_EXTENSION);
            Storage::disk('public')->put($to, Storage::disk('local')->get($logo->path));
            $business->forceFill(['logo' => $to])->save();
        } catch (\Throwable $e) {
            report($e);
        }
    }

    /* ═════════════ ترقيةُ التجربة — في الحساب نفسِه ═════════════ */

    /** لمَ لا تُرقّى هذه الشركةُ من هنا؟ — null إن كانت تُرقّى */
    public static function conversionBlocker(Business $business): ?string
    {
        return match (true) {
            (bool) $business->is_demo => __('متجرٌ تجريبيٌّ للعرض — لا يُرقّى.'),
            in_array((string) $business->status, ['معطل', 'معطّل'], true) => __('الشركةُ معطَّلة — أعد تشغيلها أوّلًا.'),
            Billing::hasPaidSubscription($business) => __('لهذه الشركة اشتراكٌ مدفوع — جدّده أو رقِّ باقته من ملفّها.'),
            Billing::pendingRenewal($business) !== null => __('للشركة فاتورةُ اشتراكٍ بانتظار السداد — سجّل سدادها أو ألغِها أوّلًا.'),
            default => null,
        };
    }

    /**
     * يفتح طلبَ ترقيةٍ لشركةٍ قائمةٍ في تجربتها — بالمعالج نفسِه والوثيقةِ والاتفاقيةِ والسداد.
     *
     * طلبٌ مفتوحٌ واحدٌ لكلّ شركة: من ضغط ثانيةً يعود إلى ما بدأه. والبياناتُ تُملأ من الشركة نفسِها.
     */
    public static function startConversion(Business $business, User $by): SignupRequest
    {
        return DB::transaction(function () use ($business, $by) {
            $business = Business::whereKey($business->id)->lockForUpdate()->firstOrFail();

            $open = SignupRequest::where('converts_business_id', $business->id)->whereNotIn('status', [self::COMPLETED, self::CANCELLED])->latest('id')->first();
            if ($open) {
                return $open;
            }
            if ($why = self::conversionBlocker($business)) {
                throw new DomainException($why);
            }

            $origin = (array) (SignupRequest::where('business_id', $business->id)->first()?->payload ?? []);
            $request = self::save(array_filter([
                'business' => array_filter([
                    'name' => $business->name, 'name_en' => $business->name_en, 'type' => $business->type,
                    'sector_id' => $business->sector_id, 'sector_ids' => Sectors::of($business),
                    'country' => $business->country, 'city' => $business->city, 'address' => $business->address,
                ], 'filled'),
                'owner' => array_filter([
                    'name' => $business->owner_name, 'phone' => $business->phone,
                    'email' => $business->email, 'login_username' => MerchantAccount::owner($business)?->email,
                ], 'filled'),
                'subscription' => ['mode' => NewMerchantSubscription::PAID, 'plan_id' => $business->plan?->for_new_subscriptions ? $business->plan_id : null, 'cycle' => 'monthly'],
                'interests' => $origin['interests'] ?? null,
            ]), $by, null, null, self::SOURCE_CONVERSION);
            $request->update(['converts_business_id' => $business->id]);

            return $request->fresh();
        });
    }

    /**
     * ═══ الترقيةُ النهائيّة — الشركةُ نفسُها، ولا شيءَ من بياناتها يُمسّ ═══
     *
     * ما يُكتب: باقتُها وقطاعُها واتفاقُها وفاتورتُها الواحدة. ولا تُنشأ شركةٌ ولا حساب، ولا يُلمس صنفٌ ولا
     * عميلٌ ولا فاتورةٌ من بياناتها. ومدّةُ الاشتراك من يوم الترقية. والمصدرُ لقطةُ الوثيقة المعتمدة، كالإنشاء.
     *
     * @return array{business: Business, invoice: ?Invoice}
     */
    public static function convert(SignupRequest $request, User $by): array
    {
        $result = Contention::attempt(function () use ($request, $by) {
            $request = SignupRequest::whereKey($request->id)->lockForUpdate()->firstOrFail();
            if ($request->status === self::COMPLETED) {
                throw new DomainException(__('نُفّذ هذا الطلب من قبل.'));
            }
            if (! $request->converts_business_id) {
                throw new DomainException(__('هذا الطلبُ ينشئ شركةً جديدة ولا يرقّي قائمة.'));
            }
            if ($request->status !== self::READY || $request->approval_status !== 'approved' || $request->subscription_mode !== NewMerchantSubscription::PAID) {
                throw new DomainException(__('لا تُرقّى الشركةُ قبل اعتماد الطلب واستيفاء سداده.'));
            }

            $business = Business::with('plan')->whereKey($request->converts_business_id)->lockForUpdate()->firstOrFail();
            if ($why = self::conversionBlocker($business)) {
                throw new DomainException($why);
            }

            $doc = $request->currentDocument();
            if (! self::documentMatches($request, $doc) || (int) $request->approved_document_id !== (int) $doc->id) {
                throw new DomainException(__('تغيّر الاتفاق بعد إصدار الوثيقة — أصدر نسخةً محدَّثةً واعتمدها.'));
            }
            if ((float) $doc->total > 0 && $request->payment_status !== 'paid') {
                throw new DomainException(__('لم يُسجَّل سدادُ هذا الطلب.'));
            }
            UnifiedAgreement::assertSigned($request, $doc);

            $quote = (array) $doc->snapshot['quote'];
            $terms = (array) $doc->snapshot['terms'];
            $plan = Plan::findOrFail($terms['plan']['id'] ?? 0);
            $payload = (array) $request->payload;
            $biz = (array) ($payload['business'] ?? []);
            $sectorIds = Sectors::chosen($biz) ?: Sectors::of($business);

            // حدٌّ متَّفقٌ أقلُّ ممّا في المتجر يوقفه عن الإضافة في يومه الأوّل — يُقال قبل أن يُنفَّذ
            foreach ($terms['limits'] as $key => $limit) {
                $used = PlanLimits::used((int) $business->id, $key);
                if (($limit['mode'] ?? null) === Agreement::CUSTOM && $used > (int) $limit['value']
                    + ($key === 'branches' ? array_sum(array_map(fn ($l) => ($l['capability'] ?? null) === Catalog::BRANCHES ? (int) $l['quantity'] : 0, $quote['lines'])) : 0)) {
                    throw new DomainException(__('في المتجر :u من «:l» والحدُّ المتَّفق :c — ارفع الحدّ في الطلب قبل الترقية.', [
                        'u' => $used, 'l' => __(['branches' => 'الفروع', 'employees' => 'المستخدمون', 'products' => 'المنتجات'][$key] ?? $key), 'c' => $limit['value'],
                    ]));
                }
            }

            $business->forceFill(array_filter([
                'name' => $biz['name'] ?? null, 'name_en' => $biz['name_en'] ?? null, 'type' => $biz['type'] ?? null,
                'city' => $biz['city'] ?? null, 'address' => $biz['address'] ?? null,
                'owner_name' => $payload['owner']['name'] ?? null, 'phone' => $biz['phone'] ?? $payload['owner']['phone'] ?? null, 'email' => $payload['owner']['email'] ?? null,
            ], 'filled') + [
                'plan_id' => $plan->id,
                'sector_id' => Sectors::primary($sectorIds, $plan->id) ?? $plan->sector_id,
                'pricing_policy' => in_array($terms['policy'] ?? null, PricingPolicy::POLICIES, true) ? $terms['policy'] : $business->pricing_policy,
            ])->save();
            Sectors::sync($business, $sectorIds);
            self::moveLogo($request, $business);
            Entitlements::flush();

            self::writeAgreement($business, $request, $doc, $quote, $terms, NewMerchantSubscription::PAID, $by);

            // طلبُ عرضٍ فتحه التاجرُ في تجربته لإضافةٍ دخلت هذا الاتفاق: حلّ الاتفاقُ محلَّه
            $bought = array_column(array_filter($quote['lines'], fn ($l) => $l['type'] === 'addon'), 'addon_id');
            AddonOrder::where('business_id', $business->id)->whereIn('subscription_addon_id', $bought)->where('status', AddonOrders::REQUESTED)->get()
                ->each(fn (AddonOrder $o) => AddonOrders::cancel($o, __('حلّ محلَّه اتفاقُ الاشتراك :n', ['n' => $doc->number])));

            $invoice = self::invoiceFor($business->fresh('plan'), $doc, $quote, $by, (int) $plan->id);

            $request->update(['status' => self::COMPLETED, 'completed_at' => now()]);
            self::filePapers($request, $business, $doc, $invoice);

            if ($request->crm_lead_id && ($lead = CrmLead::find($request->crm_lead_id)) && $lead->status === Crm::ACTIVE && ! $lead->converted_business_id) {
                CrmLeads::convert($lead, $business, $by);
            }

            Activity::log('updated', 'رقّى «'.$business->name.'» من التجربة إلى اشتراكٍ مدفوع بالوثيقة '.$doc->number.' — الحسابُ والبياناتُ كما هي', [
                'business_id' => null, 'subject_id' => $business->id, 'subject_type' => 'business',
            ]);

            return ['business' => $business->fresh(), 'invoice' => $invoice->fresh()];
        });

        if ($result === null) {
            throw new DomainException(__('نُفّذ هذا الطلب من قبل.'));
        }
        SubscriptionFile::archiveInvoice($result['invoice']);

        return $result;
    }

    /**
     * الفاتورةُ الرسميّةُ الواحدة — بمبلغ الوثيقة وبنودِها، وإضافاتُها تُفعَّل بسدادها.
     *
     * لا فاتورةَ لكلّ إضافة: طلباتُ الإضافات تُعلَّق على هذه (`AddonOrders::onInvoice`) بأسعار اللقطة ونوعِ
     * تسعيرها يومَ الإصدار. والسدادُ يمرّ من `Billing::markPaid` وحدَه — فالمدّةُ تبدأ يومَ الإنشاء،
     * والإضافاتُ تُفعَّل في معاملته، ولا إيرادَ يُعدّ مرّتين: الوثيقةُ المبدئيّة ليست فاتورة.
     *
     * ═══ والإجماليُّ صفر ═══
     *
     * خصمٌ كاملٌ أو سعرٌ مخصّصٌ صفرٌ أو إضافاتٌ مجّانيّة: تصدر الفاتورةُ بصفرٍ وتُسوّى من المسار نفسِه —
     * فيبدأ الاشتراكُ وتُفعَّل الاستحقاقات — ويُكتب عليها وعلى الاشتراك أنّها «بلا مقابل»: لم يُحصَّل
     * شيءٌ ولا يُقال إنّه حُصِّل، ولا تبقى الشركةُ بانتظار سدادٍ لن يأتي.
     */
    private static function invoiceFor(Business $business, SignupRequestDocument $doc, array $quote, User $by, ?int $convertsFrom = null): Invoice
    {
        $cycle = (string) $quote['cycle'];
        $free = (float) $quote['total'] <= 0;

        $invoice = Invoice::create([
            'number' => Billing::nextNumber((int) $business->id),
            'business_id' => $business->id,
            'plan_id' => $business->plan_id,
            'signup_document_id' => $doc->id,
            'amount' => $quote['total'],
            'issued_at' => now(),
            'status' => Billing::UNPAID,
            'kind' => Billing::KIND_SUBSCRIPTION,
            'note' => mb_substr(($quote['plan']['name'] ?? '').' — '.$doc->number.($free ? ' — '.__('بلا مقابل') : ''), 0, 160),
        ]);

        $subscription = Subscription::create([
            'business_id' => $business->id, 'plan_id' => $business->plan_id,
            'starts_at' => null, 'ends_at' => null,
            'amount' => $quote['total'], 'payment_status' => 'غير مدفوع', 'status' => Billing::SUB_PENDING,
            'invoice_id' => $invoice->id, 'cycle' => $cycle,
            // ترقيةُ تجربة: المدّةُ من يوم الترقية لا من آخر أيّام التجربة (`Billing::start`)
            'from_plan_id' => $convertsFrom,
        ]);

        foreach ($quote['lines'] as $line) {
            if ($line['type'] !== 'addon') {
                continue;
            }
            $addon = SubscriptionAddon::find($line['addon_id']);
            if (! $addon) {
                throw new DomainException(__('«:n» حُذفت من الكتالوج بعد إصدار الوثيقة — أعدها أو أصدر مراجعةً بدونها.', ['n' => $line['name']]));
            }
            AddonOrders::onInvoice($business, $addon, $cycle, (int) $line['quantity'], (float) $line['unit'], $invoice, $by, $line['pricing'] ?? $addon->pricing);
        }

        Billing::markPaid($invoice);

        if ($free) {
            $subscription->update(['payment_status' => 'بلا مقابل']);
        }

        return $invoice;
    }
}
