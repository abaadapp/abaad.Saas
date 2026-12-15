<?php

namespace App\Support\Signup;

use App\Models\Business;
use App\Models\CrmLead;
use App\Models\Invoice;
use App\Models\SignupRequest;
use App\Models\Subscription;
use App\Models\SubscriptionAddon;
use App\Models\SubscriptionAgreement;
use App\Models\User;
use App\Support\Activity;
use App\Support\Addons\AddonOrders;
use App\Support\Agreements\Agreement;
use App\Support\Billing;
use App\Support\BusinessTypes;
use App\Support\Contention;
use App\Support\Crm;
use App\Support\CrmLeads;
use App\Support\MerchantAccount;
use App\Support\NewMerchantSubscription;
use App\Support\Sectors;
use App\Support\WhatsAppMode;
use App\Support\WhatsAppPhone;
use DomainException;
use Illuminate\Support\Facades\DB;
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
            'pricing.discount' => ['nullable', 'array'],
            'pricing.discount.type' => ['nullable', Rule::in([SignupQuote::FIXED, SignupQuote::PERCENT])],
            'pricing.discount.value' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'addons' => ['nullable', 'array', 'max:20'],
            'addons.*.addon_id' => ['required', 'integer', 'exists:subscription_addons,id'],
            'addons.*.quantity' => ['nullable', 'integer', 'min:1', 'max:50'],
            'addons.*.unit_price' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'document' => ['nullable', 'array'],
            'document.valid_days' => ['nullable', 'integer', 'min:1', 'max:90'],
            'document.public_notes' => ['nullable', 'string', 'max:2000'],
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

        $payload = array_intersect_key($data, array_flip(['business', 'owner', 'subscription', 'agreement', 'pricing', 'addons', 'document']));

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
    public static function save(array $input, User $by, ?SignupRequest $existing = null, ?string $clientKey = null): SignupRequest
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

        return DB::transaction(function () use ($existing, $list, $by, $clientKey, $quote) {
            if ($existing) {
                $request = SignupRequest::whereKey($existing->id)->lockForUpdate()->firstOrFail();
                if (! in_array($request->status, self::EDITABLE, true)) {
                    throw new DomainException(__('هذا الطلب مغلقٌ للتعديل.'));
                }
                $request->fill($list);

                // الوثيقةُ التي بين يدي العميل لم تعد تطابق الاتفاق — يُقال ولا تُعدَّل بصمت
                $doc = $request->currentDocument();
                if ($doc && $quote && abs((float) $doc->total - (float) $quote['total']) > 0.0004) {
                    $request->document_status = 'outdated';
                }
                $request->save();

                return $request->fresh();
            }

            if ($clientKey !== null && ($dup = SignupRequest::where('client_key', $clientKey)->first())) {
                return $dup;
            }

            // ضغطتان معًا: الثانيةُ تصطدم بمفتاح الشاشة — في نقطة حفظٍ لا تُجهض المعاملة على PostgreSQL
            $request = Contention::attempt(fn () => SignupRequest::create($list + [
                'ref' => (string) Str::ulid(), 'client_key' => $clientKey, 'created_by' => $by->id, 'assigned_to' => $by->id,
                'status' => self::DRAFT,
            ]));
            if ($request === null) {
                return SignupRequest::where('client_key', $clientKey)->firstOrFail();
            }

            Activity::log('created', 'بدأ طلب تسجيل: '.($list['company_name'] ?: $list['phone']), [
                'business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request',
            ]);

            return $request;
        });
    }

    /** رقمُ المالك مطبَّعًا — وإلّا null */
    public static function phoneOf(array $payload): ?string
    {
        return WhatsAppPhone::normalize((string) ($payload['owner']['phone'] ?? ''));
    }

    /** ملفُّ العميل المحتمل: يوجد فيُستعاد، وإلّا يُنشأ — ولا يتكرّر لرقمٍ واحد (`CrmLeads`) */
    public static function linkLead(SignupRequest $request): SignupRequest
    {
        if ($request->crm_lead_id) {
            return $request;
        }

        $phone = (string) ($request->payload['owner']['phone'] ?? '');
        if (WhatsAppPhone::normalize($phone) === null) {
            throw ValidationException::withMessages(['owner.phone' => __('اكتب رقم هاتفٍ صالحًا للمالك.')]);
        }

        $lead = CrmLeads::findOrCreateByPhone($phone, Crm::SOURCE_MANUAL, $request->owner_name ?: $request->company_name)['lead'];
        $request->update(['crm_lead_id' => $lead->id]);

        return $request->fresh();
    }

    public static function approve(SignupRequest $request, User $by): SignupRequest
    {
        return DB::transaction(function () use ($request) {
            $request = SignupRequest::whereKey($request->id)->lockForUpdate()->firstOrFail();

            if ($request->approval_status === 'approved') {
                return $request;
            }
            // والتجربةُ والمنحةُ بلا وثيقةٍ ولا سداد: يُعتمد الطلبُ مسوّدةً فيصير جاهزًا
            $noPaper = in_array($request->subscription_mode, [NewMerchantSubscription::TRIAL, NewMerchantSubscription::GRANT], true);
            if ($request->status !== self::AWAITING_APPROVAL && ! ($noPaper && $request->status === self::DRAFT)) {
                throw new DomainException(__('لا يُعتمد طلبٌ لم تُصدَر وثيقتُه.'));
            }

            $needsPayment = ($request->subscription_mode === NewMerchantSubscription::PAID) && (float) $request->total > 0;
            $request->update([
                'approval_status' => 'approved', 'approved_at' => now(),
                'status' => $needsPayment ? self::AWAITING_PAYMENT : self::READY,
            ]);

            Activity::log('updated', 'اعتُمد طلب التسجيل: '.$request->company_name, [
                'business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request',
            ]);

            return $request->fresh();
        });
    }

    /** يسجَّل السدادُ مرّةً — الثانيةُ لا تُسجَّل ولا تُضاعف */
    public static function recordPayment(SignupRequest $request, float $amount, string $method, ?string $reference, User $by): SignupRequest
    {
        return DB::transaction(function () use ($request, $amount, $method, $reference) {
            $request = SignupRequest::whereKey($request->id)->lockForUpdate()->firstOrFail();

            if ($request->payment_status === 'paid') {
                throw new DomainException(__('سُجّل سدادُ هذا الطلب من قبل.'));
            }
            if ($request->status !== self::AWAITING_PAYMENT) {
                throw new DomainException(__('الطلبُ ليس بانتظار السداد.'));
            }
            $doc = $request->currentDocument();
            if (! $doc || $request->document_status === 'outdated') {
                throw new DomainException(__('أصدر وثيقةً محدَّثةً قبل تسجيل السداد.'));
            }
            if (round($amount, 3) + 0.0004 < (float) $doc->total) {
                throw new DomainException(__('المبلغ أقلُّ من إجمالي الوثيقة :t.', ['t' => number_format((float) $doc->total, 3)]));
            }

            $request->update([
                'payment_status' => 'paid', 'paid_at' => now(), 'paid_amount' => round($amount, 3),
                'payment_method' => mb_substr($method, 0, 40), 'payment_reference' => $reference ? mb_substr($reference, 0, 80) : null,
                'status' => self::READY,
            ]);

            Activity::log('created', 'سجّل سداد طلب التسجيل '.$request->company_name.' بمبلغ '.number_format($amount, 3), [
                'business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request',
            ]);

            return $request->fresh();
        });
    }

    /** الإلغاءُ يُبقي الوثائقَ محفوظةً ويُلغي رابطَها — ولا يمسّ شركةً (لا شركةَ) */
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

            $request->update(['status' => self::CANCELLED, 'cancelled_at' => now(), 'cancel_reason' => mb_substr(trim($reason), 0, 255),
                'document_status' => $request->document_status === 'none' ? 'none' : 'cancelled']);
            $request->documents()->where('status', 'issued')->update(['token_revoked_at' => now()]);

            Activity::log('deleted', 'أُلغي طلب التسجيل: '.$request->company_name.' — '.$reason, [
                'business_id' => null, 'subject_id' => $request->id, 'subject_type' => 'signup_request',
            ]);

            return $request->fresh();
        });
    }

    /**
     * ═══ الإنشاءُ النهائيّ — الشركةُ والمالكُ والاشتراكُ والفاتورةُ معًا أو لا شيء ═══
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

        $result = Contention::attempt(fn () => DB::transaction(function () use ($request, $validated, $by) {
            $request = SignupRequest::whereKey($request->id)->lockForUpdate()->firstOrFail();

            if ($request->business_id || $request->status === self::COMPLETED) {
                throw new DomainException(__('أُنشئت الشركةُ من هذا الطلب من قبل.'));
            }
            if ($request->status !== self::READY) {
                throw new DomainException(__('لا تُنشأ الشركةُ قبل اعتماد الطلب واستيفاء سداده.'));
            }

            $payload = (array) $request->payload;
            $sub = (array) ($payload['subscription'] ?? []);
            $mode = $sub['mode'] ?? NewMerchantSubscription::TRIAL;
            $quote = SignupQuote::build($payload);
            $doc = $request->currentDocument();

            if ($mode === NewMerchantSubscription::PAID && $quote['total'] > 0) {
                if (! $doc || $request->document_status === 'outdated' || abs((float) $doc->total - (float) $quote['total']) > 0.0004) {
                    throw new DomainException(__('تغيّر الاتفاق بعد إصدار الوثيقة — أصدر نسخةً محدَّثةً واعتمدها.'));
                }
                if ($request->payment_status !== 'paid') {
                    throw new DomainException(__('لم يُسجَّل سدادُ هذا الطلب.'));
                }
            }

            $biz = (array) ($payload['business'] ?? []);
            $owner = (array) ($payload['owner'] ?? []);
            $data = [
                'name' => $biz['name'] ?? null, 'type' => $biz['type'] ?? null,
                'owner_name' => $owner['name'] ?? null, 'phone' => $owner['phone'] ?? null, 'email' => $owner['email'] ?? null,
                'country' => $biz['country'] ?? 'عُمان', 'city' => $biz['city'] ?? null, 'address' => $biz['address'] ?? null,
                'sector_id' => $biz['sector_id'] ?? Sectors::only()?->id,
                'plan_id' => $sub['plan_id'] ?? null,
            ];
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
            ], $data['plan_id']);
            $data = array_merge($data, $shape);
            Sectors::assertPlanFits($data['sector_id'], $data['plan_id'] ?? null, 'subscription.plan_id');

            $data['registration_source'] = Business::SOURCE_PLATFORM_MANUAL;
            $data['whatsapp_mode'] = WhatsAppMode::DEFAULT;
            $data['whatsapp_shared_allowed'] = false;

            $business = Business::create($data);
            $owner = MerchantAccount::create($business, $validated['login_username'], $validated['login_password']);
            BusinessTypes::provision($business);

            // الاتفاقُ — لكلّ شركةٍ تُنشأ من طلب تسجيل، تخصيصٌ أو بلا؛ والتكاملاتُ مفصولةٌ فيها
            $agreement = (array) ($payload['agreement'] ?? []);
            $custom = (bool) ($agreement['custom'] ?? false);
            $features = $custom ? (array) ($agreement['features'] ?? []) : [];
            $limits = $custom ? (array) ($agreement['limits'] ?? []) : [];
            Agreement::validate($features, $limits, 'agreement');
            $pricing = (array) ($payload['pricing'] ?? []);
            SubscriptionAgreement::create([
                'business_id' => $business->id, 'reference_plan_id' => $data['plan_id'] ?? null,
                'features' => $features, 'limits' => $limits, 'strict_integrations' => true,
                'cycle' => $sub['cycle'] ?? null,
                'plan_price' => $quote['lines'][0]['unit'] ?? null,
                'discount_type' => $quote['discount']['type'], 'discount_value' => $quote['discount']['value'],
                'setup_fee' => $pricing['setup_fee'] ?? null, 'agreed_total' => $quote['total'],
                // سعرُ تجديد **الباقة** لهذه الدورة — تقرؤه `Billing::price`؛ والإضافاتُ تتجدّد بأسعارها المثبَّتة
                'renewal_price' => $quote['plan_renewal'],
                'reason' => $agreement['reason'] ?? null, 'internal_notes' => $agreement['internal_notes'] ?? null,
                'signup_request_id' => $request->id, 'created_by' => $by->id,
            ]);
            Agreement::flush();

            $invoice = null;
            if ($mode === NewMerchantSubscription::PAID && $quote['total'] > 0) {
                $invoice = self::invoiceFor($business->fresh('plan'), $request, $doc, $quote, $sub['cycle'], $by);
            } elseif ($mode === NewMerchantSubscription::GRANT) {
                Activity::log('created', 'منح «'.$business->name.'» اشتراك «'.$business->plan?->name.'» بلا سداد حتى '.$business->ends_at?->format('Y-m-d').' — '.mb_substr(trim((string) ($sub['grant_reason'] ?? '')), 0, 150), [
                    'business_id' => null, 'subject_id' => $business->id, 'subject_type' => 'business',
                ]);
            }

            $request->update(['business_id' => $business->id, 'status' => self::COMPLETED, 'completed_at' => now()]);
            if ($doc && $invoice) {
                $doc->update(['invoice_id' => $invoice->id]);
            }

            if ($request->crm_lead_id && ($lead = CrmLead::find($request->crm_lead_id)) && $lead->status === Crm::ACTIVE) {
                CrmLeads::convert($lead, $business, $by);
            }

            Activity::log('created', 'أضاف شركة من طلب تسجيل: '.$business->name, ['business_id' => null, 'subject_id' => $business->id]);

            return ['business' => $business->fresh(), 'invoice' => $invoice?->fresh(), 'owner' => $owner];
        }));

        if ($result === null) {
            throw ValidationException::withMessages(['login_username' => __('أُضيفت شركةٌ بهذا الحساب للتوّ — لم يُكرَّر شيء.')]);
        }

        return ['business' => $result['business'], 'invoice' => $result['invoice']];
    }

    /**
     * الفاتورةُ الرسميّةُ الواحدة — بمبلغ الوثيقة، وإضافاتُها تُفعَّل بسدادها وتُسدَّد هنا لأنّ العميل دفع.
     *
     * لا فاتورةَ لكلّ إضافة: طلباتُ الإضافات تُعلَّق على هذه (`AddonOrders::onInvoice`). والسدادُ يمرّ من
     * `Billing::markPaid` وحدَه — فالمدّةُ تبدأ يومَ الإنشاء المسدَّد، والإضافاتُ تُفعَّل في معاملته.
     */
    private static function invoiceFor(Business $business, SignupRequest $request, $doc, array $quote, string $cycle, User $by): Invoice
    {
        $invoice = Invoice::create([
            'number' => Billing::nextNumber(),
            'business_id' => $business->id,
            'plan_id' => $business->plan_id,
            'signup_document_id' => $doc?->id,
            'amount' => $quote['total'],
            'issued_at' => now(),
            'status' => Billing::UNPAID,
            'kind' => Billing::KIND_SUBSCRIPTION,
            'note' => mb_substr(($business->plan?->name ?? '').' — '.$doc?->number, 0, 160),
        ]);

        Subscription::create([
            'business_id' => $business->id, 'plan_id' => $business->plan_id,
            'starts_at' => null, 'ends_at' => null,
            'amount' => $quote['total'], 'payment_status' => 'غير مدفوع', 'status' => Billing::SUB_PENDING,
            'invoice_id' => $invoice->id, 'cycle' => $cycle,
        ]);

        foreach ($quote['lines'] as $line) {
            if ($line['type'] === 'addon') {
                AddonOrders::onInvoice($business, SubscriptionAddon::findOrFail($line['addon_id']), $cycle, (int) $line['quantity'], (float) $line['unit'], $invoice, $by);
            }
        }

        Billing::markPaid($invoice);

        return $invoice;
    }
}
