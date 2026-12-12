<?php

namespace App\Support;

use App\Models\Business;
use App\Models\WhatsAppConnection;
use Illuminate\Support\Collection;

/**
 * أيّ وصلةٍ تُرسل هذه الرسالة — وما الذي يُعرض منها للناس.
 *
 * وصلةٌ واحدة لأبعاد تخدم كلّ المتاجر، ووصلةٌ لكلّ محلٍّ ربط رقمه. والقرار
 * هنا لا في المتحكّمات: متحكّمٌ يختار الوصلة بنفسه هو متحكّمٌ يستطيع أن
 * يختار وصلة متجرٍ آخر.
 */
class WhatsAppConnections
{
    /**
     * وصلة أبعاد المشتركة — واحدةٌ نشطة لا غير، **وللإشعارات**.
     *
     * ═══ ولمَ شرطُ الغرض ═══
     *
     * كانت تأخذ أحدثَ وصلةِ منصّةٍ نشطة أيًّا كانت. فيومَ رُبط رقمُ مبيعاتٍ
     * ثانٍ لأبعاد، كانت إشعاراتُ طلبات **كلّ المتاجر** ستخرج منه لأنّه
     * الأحدث — يقرأ الزبون رقمًا لا يعرفه، ويردّ عليه فلا يصل أحدًا.
     *
     * وهذا هو الموضعُ الوحيد الذي يختار وصلةَ الإشعارات، فالشرطُ فيه وحده.
     */
    public static function platform(): ?WhatsAppConnection
    {
        return WhatsAppConnection::query()->platform()
            ->where('purpose', WhatsAppMode::PURPOSE_NOTIFICATIONS)
            ->where('status', WhatsAppConnection::ACTIVE)
            ->orderByDesc('id')->first();
    }

    /**
     * وصلةُ كلِّ متجرٍ الحاليّة على رقمه المستقلّ — لشاشة الصحّة وأمرها.
     *
     * الحاليّةُ ما يقرؤه `forBusiness` (الأحدث)، والمفصولةُ (`inactive`) تُترك:
     * صاحبُها فكّ الربط، فلا يُسأل عنها. ولا متجرٌ بعينه هنا.
     *
     * @return Collection<int, WhatsAppConnection>
     */
    public static function ownNumbers(?int $businessId = null): Collection
    {
        return WhatsAppConnection::query()
            ->where('owner_type', WhatsAppMode::OWNER_BUSINESS)
            ->whereNotNull('business_id')
            ->when($businessId, fn ($q) => $q->where('business_id', $businessId))
            ->with('business', 'billings')
            ->orderByDesc('id')->get()
            // ‏‏رقمٌ لكلّ (متجر، نوع): لمتجرٍ برقمين — تطبيق الأعمال وAPI — يظهر كلٌّ منهما
            ->unique(fn (WhatsAppConnection $c) => $c->business_id.'|'.$c->kind())
            ->reject(fn (WhatsAppConnection $c) => $c->status === WhatsAppConnection::INACTIVE)
            ->values();
    }

    /**
     * كلُّ وصلات المحلّ — الأحدثُ أوّلًا. للمحلّ رقمان على الأكثر: تطبيق الأعمال، وAPI.
     *
     * @return Collection<int, WhatsAppConnection>
     */
    public static function allForBusiness(int $businessId): Collection
    {
        return WhatsAppConnection::query()->forBusiness($businessId)
            ->orderByDesc('id')->get();
    }

    /** وصلةُ المحلّ من نوعٍ بعينه (`WhatsAppConnection::KIND_*`) — الأحدثُ فيه، أيًّا كان حالها */
    public static function forBusinessKind(int $businessId, string $kind): ?WhatsAppConnection
    {
        return WhatsAppConnection::query()->forBusiness($businessId)
            ->ofKind($kind)->orderByDesc('id')->first();
    }

    /** وصلةُ النوع المطلوب إن طُلب نوعٌ صالح، وإلّا الافتراضيّة — لأزرارٍ تعمل على رقمٍ بعينه (فصل، فحص، فوترة) */
    public static function forKindOrDefault(int $businessId, ?string $kind): ?WhatsAppConnection
    {
        return in_array($kind, WhatsAppNumberChoice::KINDS, true)
            ? self::forBusinessKind($businessId, $kind)
            : self::forBusiness($businessId);
    }

    /**
     * الصفُّ الذي يكتب فيه الربطُ: صفُّ هذا المحلّ على هذا الرقم نفسِه إن وُجد — أيًّا كان نوعُه، فرقمُ الهاتف
     * فريدٌ فلا يُنشأ له صفٌّ ثانٍ — وإلّا وصلةُ النوع المطلوب. فلا يكتب ربطُ نوعٍ فوق وصلة النوع الآخر.
     */
    public static function forLinking(int $businessId, string $kind, ?string $phoneNumberId = null): ?WhatsAppConnection
    {
        $sameNumber = filled($phoneNumberId)
            ? WhatsAppConnection::query()->forBusiness($businessId)->where('phone_number_id', $phoneNumberId)->orderByDesc('id')->first()
            : null;

        return $sameNumber ?? self::forBusinessKind($businessId, $kind);
    }

    /**
     * وصلةُ رقم المحلّ الافتراضيّة — أيًّا كان حالها، فالحال يُقرأ لا يُخفى.
     *
     * لمحلٍّ بوصلةٍ واحدة هي هي. ولمحلٍّ برقمين: الأحدثُ **الصالحةُ للإرسال**، وإلّا الأحدثُ المربوطة، وإلّا الأحدث.
     * لا «الأحدثُ» وحدها: رقمٌ ثانٍ جديد يبدأ مقفلَ الفوترة، فيُخفي رقمًا يعمل ويوقف إرسال المحلّ بصمت.
     * (اختيارُ رقم الإرسال لكلّ ميزة يُحسم في دفعة لاحقة.)
     */
    public static function forBusiness(int $businessId): ?WhatsAppConnection
    {
        // ‏‏واختيارُ صاحب النشاط لرقم الإشعارات يتقدّم على الافتراضيّ (`WhatsAppNumberChoice`)
        if ($chosen = WhatsAppNumberChoice::connection($businessId, WhatsAppNumberChoice::NOTIFICATIONS)) {
            return $chosen;
        }

        $all = self::allForBusiness($businessId);

        if ($all->count() <= 1) {
            return $all->first();
        }

        /*
         * ‏‏ورقمٌ عليه تجربةُ فوترةٍ مفتوحة لا يُرسل إلا لأرقام الاختبار (`WhatsAppBillingTrials`) — فلا يصير افتراضيَّ
         * الإشعارات ما دام للمحلّ رقمٌ آخر صالحٌ يُرسل لعملائه. وإلّا لخرجت إشعاراتُ الطلبات الحقيقيّة إلى رقمٍ يردّها.
         * (واختيارُ صاحب النشاط الصريحُ يتقدّم على هذا كلّه، فيقف إرسالُه بسببه لا يُبدَّل بصمت.)
         */
        $usable = $all->filter(fn (WhatsAppConnection $c) => $c->isUsable());

        return $usable->first(fn (WhatsAppConnection $c) => WhatsAppBillingTrials::of($c) === null)
            ?? $usable->first()
            ?? $all->first(fn (WhatsAppConnection $c) => $c->isConnected())
            ?? $all->first();
    }

    /**
     * الوصلة التي يُرسل بها هذا المتجر في وضعه الحاليّ.
     *
     * ولا احتياطَ تلقائيّ: متجرٌ اختار رقمه ثمّ انقطعت وصلتُه **لا** تخرج
     * رسائله من رقم أبعاد. لأنّ الزبون يقرأ الرقم فيظنّه رقم المحلّ ويردّ
     * عليه، ولأنّ التاجر يظنّ رسائله تخرج من رقمه وهي تُخصم من حصّةٍ مشتركة.
     * فتُمتنع الرسالة ويُقيَّد سببها، ويُصلح التاجر وصلته.
     */
    public static function resolve(Business $business): ?WhatsAppConnection
    {
        $connection = WhatsAppFeature::effectiveMode($business) === WhatsAppMode::BUSINESS_OWN
            ? self::forBusiness($business->id)
            : self::platform();

        return self::validated($business, $connection);
    }

    /**
     * وصلةُ **هذه المحادثة** للردّ — لمحلٍّ برقمين يُردّ على المحادثة من رقمها هي لا من الرقم الافتراضيّ.
     *
     * الفحصُ نفسُه الذي تمرّ به `resolve`، على وصلةٍ بعينها من وصلات هذا المحلّ. ولا احتياطَ: رقمٌ لا يصلح
     * لا يُردّ منه بالرقم الآخر — يقرأ الزبونُ رقمًا فيردّ عليه.
     */
    public static function resolveConnection(Business $business, WhatsAppConnection $connection): ?WhatsAppConnection
    {
        if (WhatsAppFeature::effectiveMode($business) !== WhatsAppMode::BUSINESS_OWN) {
            return null;
        }

        return self::validated($business, $connection);
    }

    private static function validated(Business $business, ?WhatsAppConnection $connection): ?WhatsAppConnection
    {
        if (! $connection || ! $connection->isUsable()) {
            return null;
        }

        /*
         * ═══ وما يخرج من هنا يُقاس بصاحبه مرّةً ثانية ═══
         *
         * متجرٌ أُغلق عنه رقمُ أبعاد لا تُرجَع له وصلةُ منصّةٍ أبدًا، ولا
         * يُرجَع لمتجرٍ وصلةُ متجرٍ غيره. و`effectiveMode` تمنع ذلك اليوم —
         * وهذا السطرُ لا يثق بأنّها تبقى كذلك: من يُعدّلها غدًا لا يفتح
         * بابًا مغلقًا بصمت.
         */
        $platform = $connection->owner_type === WhatsAppMode::OWNER_PLATFORM;

        if ($platform && ! WhatsAppFeature::canUseShared($business)) {
            return null;
        }

        if (! $platform && (int) $connection->business_id !== (int) $business->id) {
            return null;
        }

        return $connection;
    }

    /** ‏‏لماذا لا وصلةَ لهذا المتجر الآن — برمز سجلّ الإرسال: جهةُ رسومٍ لم تثبت غيرُ وصلةٍ انقطعت */
    public static function whyNone(Business $business): string
    {
        return WhatsAppFeature::effectiveMode($business) === WhatsAppMode::BUSINESS_OWN
            && WhatsAppBillingLock::stop(self::forBusiness($business->id)) !== null
            ? WhatsAppStatus::SKIP_BILLING : WhatsAppStatus::SKIP_NO_CONNECTION;
    }

    /**
     * ما يُعرض من الوصلة في الشاشات — بلا رمزٍ ولا سرّ.
     *
     * والدالّة هي الباب: لو مُرّر النموذج نفسه إلى Inertia لَخرج الرمز إلى
     * المتصفّح مهما كان `$hidden` — فـ`$hidden` يحمي `toArray` ولا يحمي من
     * يكتب `$connection->access_token` بيده.
     *
     * ومعرّف حساب الأعمال (WABA) لا يُعرض لصاحب المحلّ في الوضع المشترك:
     * هو معرّف حساب أبعاد لا حسابه، ولا يفعل به شيئًا.
     */
    public static function publicView(?WhatsAppConnection $c, bool $withIds = false): ?array
    {
        if (! $c) {
            return null;
        }

        $out = [
            'kind' => $c->kind(),
            'kind_label' => $c->coexistence ? __('رقم تطبيق واتساب للأعمال') : __('رقم API'),
            'status' => $c->status,
            'usable' => $c->isUsable(),
            'display_phone_number' => $c->display_phone_number,
            'connected_at' => optional($c->connected_at)->format('Y-m-d H:i'),
            'disconnected_at' => optional($c->disconnected_at)->format('Y-m-d H:i'),
            'expires_at' => optional($c->token_expires_at)->format('Y-m-d'),
        ];

        if ($withIds) {
            $out['waba_id'] = $c->waba_id;
            $out['phone_number_id'] = $c->phone_number_id;
            /* وهل يُقرأ الواردُ عليه — شأنُ مدير المنصّة وحده */
            $out['supports_inbox'] = (bool) $c->supports_inbox;
        }

        return $out;
    }
}
