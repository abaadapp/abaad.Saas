<?php

namespace App\Support;

use App\Models\Business;
use App\Models\ChannelAutomation;
use App\Models\ChannelAutomationRun;
use App\Models\InstagramConnection;
use App\Models\InstagramEvent;
use App\Models\User;
use App\Support\Addons\Catalog;
use App\Support\Addons\Entitlements;
use App\Support\Agreements\Agreement;
use Illuminate\Contracts\Database\Query\Expression;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * ‏‏وصلةُ إنستقرام — «تسجيل الدخول عبر Instagram» ثمّ الرجوعُ مربوطًا، بلا رمزٍ يُلصق.
 *
 * ═══ المسار: Instagram API with Unified Login (قرارُ المالك 2026-12-11) ═══
 *
 *  1. `authorizeUrl`: نافذةُ Meta بإعداد التسجيل (`config_id`) وختمٍ (`state`) مربوطٍ بالمتجر ومن
 *     ضغط، صالحٍ عشر دقائق ولمرّةٍ واحدة. و`prompt=login` فيُعرض دخولُ إنستقرام دائمًا.
 *  2. `connect`: الرمزُ يُستبدل برمزِ مستخدمِ نظامٍ لنشاط التاجر، ويُفحص أنّه من تطبيق أبعاد
 *     (`debug_token`)، ويُقرأ الحسابُ المُسند، ويُشترك في الإشعارات، ثمّ يُحفظ.
 *
 * ولا تجديدَ: الإعدادُ يُصدر رمزًا لا ينتهي. ورمزٌ سُحب يصير «أعد الربط» عند أوّل رفضٍ من Meta.
 * ولا يخرج الرمزُ إلى شاشة ولا سجلّ.
 */
class InstagramLink
{
    public const SCOPES = ['instagram_basic', 'instagram_manage_messages', 'instagram_manage_comments'];

    /** ‏‏حقولُ الإشعارات التي لا تعمل الأتمتةُ بلا واحدٍ منها — التعليقاتُ والرسائلُ وضغطاتُ الأزرار */
    public const FIELDS = ['comments', 'messages', 'messaging_postbacks'];

    public const STATE_TTL_MINUTES = 10;

    /** ‏‏مكانُ معرّف الزبون بعد أن يُنسى */
    public const FORGOTTEN = 'forgotten';

    /** ‏‏أثرٌ مختومٌ لا يُقرأ منه أحد (`seal`) — ويُمحى بعد `SEALED_DAYS`: أطولُ مدّة انتظارٍ لأتمتة */
    private const SEALED = 'sealed:';

    public const SEALED_DAYS = 7;

    public static function available(?Business $business): bool
    {
        return $business !== null && self::entitled($business) && InstagramPlatform::allows((int) $business->id) && InstagramPlatform::configured();
    }

    /** اتفاقٌ جديد: إنستقرام استحقاقٌ مدفوعٌ مستقلّ؛ والقائمُ قبل الاتفاقات بلا قيدٍ جديد */
    public static function entitled(Business $business): bool
    {
        return ! Agreement::strictIntegrations($business) || Entitlements::active($business, Catalog::INSTAGRAM);
    }

    /**
     * ‏‏أتفتح باقتُه أو إضافتُه بابَ إنستقرام؟ — القدرةُ «التطبيقات التكاملية»، أو إضافةُ إنستقرام وحدَها.
     *
     * الإضافةُ تُباع لكلّ باقة، فمن اشتراها على باقةٍ بلا التكاملات يُفتح له إنستقرامُ لا غيرُه.
     */
    public static function licensed(Business $business): bool
    {
        return PlanFeatures::allows($business, 'integrations') || Entitlements::active($business, Catalog::INSTAGRAM);
    }

    /** ‏‏له حسابٌ لم يُفصل بعد — ورمزُه عندنا */
    public static function held(?Business $business): bool
    {
        return $business !== null && InstagramConnection::where('business_id', $business->id)
            ->where('status', '!=', InstagramConnection::REVOKED)->exists();
    }

    /**
     * ‏‏أتُرى صفحتُه وبطاقتُه؟ — لمن فُتح له، ولمن بقي حسابُه مربوطًا بعد أن أُغلق: يراه ليفصله، ولا يربط ولا يؤتمت.
     */
    public static function visible(?Business $business): bool
    {
        return self::available($business) || self::held($business);
    }

    public static function forBusiness(int $businessId): ?InstagramConnection
    {
        return InstagramConnection::where('business_id', $businessId)->first();
    }

    public static function redirectUri(): string
    {
        return route('admin.integrations.instagram.callback');
    }

    /** ‏‏صفحةُ إنستقرام التي يُرسل إليها التاجر — والختمُ محفوظٌ لمرّةٍ واحدة */
    public static function authorizeUrl(Business $business, User $user): string
    {
        $state = Str::random(40);

        Cache::put(self::stateKey($state), ['business_id' => (int) $business->id, 'user_id' => (int) $user->id], now()->addMinutes(self::STATE_TTL_MINUTES));

        return config('services.instagram.dialog_url').'?'.http_build_query([
            'client_id' => InstagramPlatform::appId(),
            'config_id' => InstagramPlatform::configId(),
            'redirect_uri' => self::redirectUri(),
            'response_type' => 'code',
            'state' => $state,
            // ‏‏ويختار التاجرُ حسابه بنفسه — لا يُربط حسابٌ بقي مفتوحًا في المتصفّح بلا قصد
            'prompt' => 'login',
        ]);
    }

    /**
     * ‏‏الرجوعُ من إنستقرام — يُحفظ الحسابُ أو يُقال لماذا لم يُحفظ.
     *
     * @return array{ok: bool, complete: bool, message: string, connection: ?InstagramConnection}
     */
    public static function connect(Business $business, User $user, ?string $state, ?string $code, ?string $error = null): array
    {
        $claimed = filled($state) ? Cache::pull(self::stateKey((string) $state)) : null;

        // ‏‏ختمٌ لا نعرفه أو انقضى أو استُعمل أو صنعه غيرُ من ضغط — لا يُقرأ رمزٌ معه
        if (! is_array($claimed) || $claimed['business_id'] !== (int) $business->id || $claimed['user_id'] !== (int) $user->id) {
            return self::refused(__('انتهت صلاحية طلب الربط — اضغط «تسجيل الدخول عبر Instagram» من جديد.'));
        }

        if (filled($error)) {
            return self::refused(__('لم يكتمل الربط — رُفض الإذن في إنستقرام.'));
        }

        // ‏‏و«#_» في آخر الرمز ليس منه — تقول Meta
        $code = preg_replace('/#_$/', '', trim((string) $code));

        if ($code === '') {
            return self::refused(__('لم يكتمل الربط — لم يصل رمز من إنستقرام.'));
        }

        $exchanged = InstagramGraph::get('/oauth/access_token', [
            'client_id' => InstagramPlatform::appId(),
            'client_secret' => InstagramPlatform::appSecret(),
            'redirect_uri' => self::redirectUri(),
            'code' => $code,
        ]);
        $access = (string) ($exchanged['body']['access_token'] ?? '');

        if (! $exchanged['ok'] || $access === '') {
            return self::refused(__('رفض إنستقرام الربط: :why', ['why' => InstagramGraph::why($exchanged)]));
        }

        // ‏‏ورمزٌ لا يقول `debug_token` إنّه من تطبيق أبعاد لا يُحفظ — ومنه تُقرأ الأذوناتُ الممنوحة
        $debug = InstagramGraph::get('/debug_token', [
            'input_token' => $access,
            'access_token' => InstagramPlatform::appId().'|'.InstagramPlatform::appSecret(),
        ]);
        $about = (array) ($debug['body']['data'] ?? []);

        if (! $debug['ok'] || ! ($about['is_valid'] ?? false) || (string) ($about['app_id'] ?? '') !== InstagramPlatform::appId()) {
            return self::refused(__('رفض إنستقرام الربط: :why', ['why' => InstagramGraph::why($debug) ?: __('جواب ناقص')]));
        }

        $granted = self::permissions($about['scopes'] ?? array_column((array) ($about['granular_scopes'] ?? []), 'scope'));
        $expires = (int) ($about['expires_at'] ?? 0) > 0 ? now()->setTimestamp((int) $about['expires_at']) : null;

        $assigned = InstagramGraph::get('/me/assigned_instagram_accounts', ['fields' => 'id,username', 'access_token' => $access]);
        $accounts = array_values((array) ($assigned['body']['data'] ?? []));

        // ‏‏ونجح النداءُ ولا حسابَ فيه: الشخصيُّ لا تُسنده Meta — فيُقال ما يفعله لا «لم يُشارَك» وحدها
        if ($assigned['ok'] && $accounts === []) {
            return self::refused(__('لم يصل من إنستقرام أي حساب احترافي. إن كان حسابك شخصيًا فحوّله إلى «أعمال» أو «صانع محتوى» من إعدادات إنستقرام، ثم أعد الربط واختره.'));
        }

        if (! $assigned['ok']) {
            return self::refused(__('لم نقرأ حساب إنستقرام: :why', ['why' => InstagramGraph::why($assigned) ?: __('لم يُشارَك أي حساب')]));
        }

        if (count($accounts) > 1) {
            return self::refused(__('شاركت أكثر من حساب إنستقرام — أعد الربط واختر حساب متجرك وحده.'));
        }

        $igUserId = (string) ($accounts[0]['id'] ?? '');

        if ($igUserId === '') {
            return self::refused(__('لم نقرأ حساب إنستقرام: :why', ['why' => __('جواب ناقص')]));
        }

        // ‏‏والاسمُ والصورةُ زينة: فشلُ قراءتهما لا يُسقط الربط
        $details = InstagramGraph::get('/'.$igUserId, ['fields' => 'username,name,profile_picture_url', 'access_token' => $access]);
        $account = ($details['ok'] ? $details['body'] : []) + (array) $accounts[0];

        if (blank($account['username'] ?? null)) {
            return self::refused(__('لم نقرأ حساب إنستقرام: :why', ['why' => __('جواب ناقص')]));
        }

        // ‏‏ومن فصله لا يحجزه: صفُّه «الملغى» وحده لا يمنع غيرَه
        $taken = InstagramConnection::where('ig_user_id', $igUserId)->where('business_id', '!=', $business->id)
            ->where('status', '!=', InstagramConnection::REVOKED)->exists();

        if ($taken) {
            return self::refused(self::takenMessage());
        }

        $subscribed = self::subscribe($igUserId, $access);

        // ‏‏ومن اصطدم بفهرسٍ فريد (ربطان في اللحظة نفسها) يُعاد فيرى ما كُتب — ولا يُردّ بخطأ خادم
        $connection = Contention::retry(function () use ($business, $user, $account, $igUserId, $access, $expires, $granted, $subscribed) {
            // ‏‏صفُّنا وصفوفُ غيرِنا بهذا الحساب تُقفل معًا بترتيبٍ واحد، وتُسأل حالُها ثانيةً تحت القفل
            $rows = InstagramConnection::where('business_id', $business->id)->orWhere('ig_user_id', $igUserId)->orderBy('id')->lockForUpdate()->get();
            [$mine, $others] = $rows->partition(fn (InstagramConnection $c) => (int) $c->business_id === (int) $business->id);

            if ($others->contains(fn (InstagramConnection $c) => $c->status !== InstagramConnection::REVOKED)) {
                return null;
            }

            // ‏‏والصفُّ الملغى عند متجرٍ آخر يُحذف — `ig_user_id` فريد. وسطرُه لا يُسمّي من أخذ الحساب
            foreach ($others as $stub) {
                Activity::log('settings', 'إنستقرام: انتقل ربط الحساب @'.$stub->username.' بعد فصله', [
                    'business_id' => $stub->business_id,
                    'by' => 'النظام',
                ]);
                self::forgetPeople((int) $stub->business_id);
                $stub->delete();
            }

            $row = $mine->first() ?? new InstagramConnection(['business_id' => $business->id]);

            // ‏‏وحسابٌ آخر على الصفّ نفسِه: ما وصل للأوّل ومن كتب إليه يذهبان معه — ولا يُردّ عليهم برمز الثاني
            if ($row->exists && (string) $row->ig_user_id !== $igUserId) {
                self::forget($row);
            }

            $row->forceFill([
                'ig_user_id' => $igUserId,
                'ig_scoped_id' => $igUserId,
                'username' => mb_substr((string) $account['username'], 0, 100),
                'name' => filled($account['name'] ?? null) ? mb_substr((string) $account['name'], 0, 150) : null,
                'account_type' => null,
                'profile_picture_url' => filled($account['profile_picture_url'] ?? null) ? (string) $account['profile_picture_url'] : null,
                'access_token' => $access,
                'token_expires_at' => $expires,
                'permissions' => $granted,
                'subscribed_fields' => $subscribed['fields'],
                'status' => InstagramConnection::ACTIVE,
                'last_error' => $subscribed['ok'] ? null : mb_substr(__('لم يُشترك في الإشعارات: :why', ['why' => $subscribed['error']]), 0, 255),
                'connected_by' => $user->id,
                'connected_at' => now(),
                'refreshed_at' => now(),
                'revoked_at' => null,
            ])->save();

            return $row;
        });

        if ($connection === null) {
            return self::refused(self::takenMessage());
        }

        Activity::log('settings', 'إنستقرام: رُبط الحساب @'.$connection->username, [
            'subject_type' => InstagramConnection::class,
            'subject_id' => $connection->id,
        ]);

        $missing = array_values(array_diff(self::SCOPES, $granted));

        if (! $subscribed['ok']) {
            return ['ok' => true, 'complete' => false, 'connection' => $connection,
                'message' => __('رُبط @:name — لكن لم يكتمل الاشتراك في الإشعارات، فلن يصل منه شيء بعد. أعد الربط.', ['name' => $connection->username])];
        }

        return ['ok' => true, 'complete' => $missing === [], 'connection' => $connection, 'message' => $missing === []
            ? __('رُبط حساب إنستقرام @:name.', ['name' => $connection->username])
            : __('رُبط @:name — لكن لم تُمنح كل الأذونات، فلن تعمل الأتمتة كلها. أعد الربط واسمح بها.', ['name' => $connection->username])];
    }

    private static function takenMessage(): string
    {
        return __('حساب إنستقرام هذا مربوط بمتجر آخر في أبعاد — افصله من هناك أولًا.');
    }

    /**
     * ‏‏رمزٌ رفضته Meta — الوصلةُ «أعد الربط» بسببها، ولا يُرسل منها شيءٌ بعده.
     *
     * والرفضُ يخصّ الرمزَ الذي أُرسل به لا الصفّ: قد يصل بعد أن فُصل الحسابُ، أو أُعيد ربطُه برمزٍ جديد، أو بُدّل
     * بحسابٍ آخر — فلا يُوقف ربطًا سليمًا، ولا يُعيد المفصولَ «يطلب الربط» فيحجزه عن غيره. ويُسأل تحت قفل الصفّ.
     */
    public static function needsRelink(InstagramConnection $connection, string $error): void
    {
        DB::transaction(function () use ($connection, $error) {
            $row = InstagramConnection::whereKey($connection->id)->lockForUpdate()->first();

            if ($row === null || $row->status === InstagramConnection::REVOKED || (string) $row->ig_user_id !== (string) $connection->ig_user_id
                || ! hash_equals((string) $row->access_token, (string) $connection->access_token)) {
                return;
            }

            $row->forceFill([
                'status' => InstagramConnection::NEEDS_RELINK,
                'last_error' => mb_substr(__('انتهى إذن إنستقرام — أعد ربط الحساب.').' ('.$error.')', 0, 255),
            ])->save();
        });
    }

    /**
     * ‏‏يفصل التاجرُ حسابه — يُمحى الرمزُ وما وصل من الحساب ومن كتب إليه، ثمّ يُطلب من Meta وقفُ الإشعارات (محاولةٌ لا شرط).
     */
    public static function disconnect(InstagramConnection $connection, ?User $by = null): void
    {
        [$account, $token] = [(string) $connection->ig_user_id, (string) $connection->access_token];

        // ‏‏عندنا أوّلًا: انقطاعُ Meta أو بطؤها لا يُبقي رمزًا طلب صاحبُه محوَه
        if (self::release($connection, 'فُصل من أبعاد') && $token !== '') {
            InstagramGraph::delete('/'.$account.'/subscribed_apps', $token);
        }
    }

    /**
     * ‏‏يُلغى الحسابُ ويُنسى ما وصل منه معًا تحت قفل صفّه — من الفصل، أو من إلغاء الإذن في إنستقرام.
     *
     * و`false`: رُبط على الصفّ حسابٌ آخر قبل أن يُقفل، فلا يُمسّ.
     */
    public static function release(InstagramConnection $connection, string $why): bool
    {
        return DB::transaction(function () use ($connection, $why) {
            $row = InstagramConnection::whereKey($connection->id)->lockForUpdate()->first();

            if ($row === null || (string) $row->ig_user_id !== (string) $connection->ig_user_id) {
                return false;
            }

            InstagramEvent::where('instagram_connection_id', $row->id)->delete();
            self::seal((int) $row->business_id);
            self::forgetPeople((int) $row->business_id, sealedToo: false);
            self::revoke($row, $why);

            return true;
        });
    }

    /** ‏‏أما زال هذا الحسابُ على صفّه يعمل؟ — يُسأل داخل معاملة، فيبقى الجوابُ صحيحًا حتى تنتهي */
    public static function still(InstagramConnection $connection): bool
    {
        return InstagramConnection::whereKey($connection->id)->where('ig_user_id', $connection->ig_user_id)
            ->where('status', InstagramConnection::ACTIVE)->sharedLock()->exists();
    }

    /** ‏‏ما وصل إلى هذا الصفّ من حسابه: إشعاراتُه الخامُ تُحذف، ومن كتبوا إليه يُنسون من سجلّ الردود */
    private static function forget(InstagramConnection $row): void
    {
        InstagramEvent::where('instagram_connection_id', $row->id)->delete();
        self::forgetPeople((int) $row->business_id);
    }

    /**
     * ‏‏سجلُّ ردود إنستقرام بلا من وصله — والصفُّ يبقى.
     *
     * عدّاداتُ الأتمتة وحدُّ الساعة يعدّان الصفوف (`ChannelAutomations::view`، `InstagramAutomations::hourIsFull`
     * ببادئة `ig:c:`)، فلا تُحذف: يُمحى معرّفُ الزبون ومعرّفُ تعليقه ورسالتِه. وسجلُّ واتساب لا يُمسّ.
     *
     * @param  ?int  $businessId  متجرٌ بعينه، أو `null` لكلّ المتاجر (الجولةُ اليوميّة)
     * @param  bool  $sealedToo  والمختومُ معه — إلّا عند الفصل: فيبقى أيّامَه ليمنع التكرار (`seal`)
     */
    public static function forgetPeople(?int $businessId, ?\DateTimeInterface $before = null, bool $sealedToo = true): int
    {
        return ChannelAutomationRun::where('channel', ChannelAutomations::INSTAGRAM)
            ->when(! $sealedToo, fn ($q) => $q->where('recipient', 'not like', self::SEALED.'%'))
            ->when($businessId !== null, fn ($q) => $q->where('business_id', $businessId))
            ->when($before !== null, fn ($q) => $q->where('created_at', '<', $before))
            ->where(fn ($q) => $q->where('recipient', '!=', self::FORGOTTEN)->orWhereNotNull('message_id'))
            ->update([
                'recipient' => self::FORGOTTEN,
                'message_id' => null,
                'source_key' => self::forgottenKey(),
            ]);
    }

    /**
     * ‏‏ما رُدّ عليه يُختم عند الفصل بدل أن يُمحى أثرُه — فلا يُردّ عليه ثانيةً إن رُبط الحسابُ من جديد.
     *
     * Meta تعيد الإشعارَ ستًّا وثلاثين ساعة، والأتمتةُ تنتظر حتى أسبوعٍ قبل أن تردّ على الشخص نفسِه. فلو نُسي كلُّ
     * شيءٍ عند الفصل رُدّ على التعليق الواحد مرّتين. والختمُ HMAC بسرّ الخادم: لا يُقرأ منه معرّفٌ ولا يُستخرج،
     * ويُجيب سؤالًا واحدًا — «أهو هذا؟». ويُمحى بعد `SEALED_DAYS` (`forgetSealed`)، وفورًا بطلب حذف البيانات.
     */
    private static function seal(int $businessId): void
    {
        do {
            // ‏‏وما خُتم يخرج من السؤال التالي بنفسه
            $runs = ChannelAutomationRun::where('business_id', $businessId)->where('channel', ChannelAutomations::INSTAGRAM)
                ->whereIn('status', [ChannelAutomations::SENDING, ChannelAutomationRun::SENT, ChannelAutomationRun::FAILED])
                ->where('created_at', '>', now()->subDays(self::SEALED_DAYS))
                ->where('recipient', '!=', self::FORGOTTEN)->where('recipient', 'not like', self::SEALED.'%')
                ->orderBy('id')->limit(500)->get(['id', 'source_key', 'recipient']);

            if ($runs->isEmpty()) {
                return;
            }

            // ‏‏كتابةٌ واحدة للخمسمئة لا خمسمئةُ كتابة — وصفُّ الحساب مقفلٌ ريثما تتمّ. وما يُكتب في النصّ رقمٌ وختمٌ
            // ستّعشريّ وحدَهما: لا شيءَ ممّا وصل من الخارج
            [$keys, $people] = ['', ''];
            foreach ($runs as $run) {
                $id = (int) $run->id;
                $keys .= " when {$id} then '".self::sealedKey($businessId, (string) $run->source_key)."'";
                $people .= " when {$id} then '".self::sealedPerson($businessId, (string) $run->recipient)."'";
            }

            ChannelAutomationRun::whereIn('id', $runs->pluck('id')->all())->update([
                'message_id' => null,
                'source_key' => DB::raw("case id{$keys} end"),
                'recipient' => DB::raw("case id{$people} end"),
            ]);
        } while (true);
    }

    /** ‏‏ما خُتم ومضت أيّامُه يُنسى كغيره — كم صفًّا */
    public static function forgetSealed(): int
    {
        return ChannelAutomationRun::where('channel', ChannelAutomations::INSTAGRAM)
            ->where('recipient', 'like', self::SEALED.'%')->where('created_at', '<', now()->subDays(self::SEALED_DAYS))
            ->update(['recipient' => self::FORGOTTEN, 'source_key' => self::forgottenKey()]);
    }

    /** ‏‏أرُدّ على هذا التعليق أو الرسالة بعينها قبل أن يُفصل الحساب؟ */
    public static function answeredBefore(int $businessId, string $sourceKey): bool
    {
        return ChannelAutomationRun::where('business_id', $businessId)->where('source_key', self::sealedKey($businessId, $sourceKey))->exists();
    }

    /** ‏‏أردّت هذه الأتمتةُ على هذا الشخص قبل الفصل، وما زالت مدّةُ انتظارها؟ */
    public static function repliedBefore(ChannelAutomation $automation, string $recipient): bool
    {
        return ChannelAutomationRun::where('business_id', $automation->business_id)->where('automation_id', $automation->id)
            ->where('recipient', self::sealedPerson((int) $automation->business_id, $recipient))
            ->whereIn('status', [ChannelAutomations::SENDING, ChannelAutomationRun::SENT])
            ->where('created_at', '>', now()->subMinutes(max(1, (int) $automation->cooldown_minutes)))
            ->exists();
    }

    /** ‏‏وتبقى بادئةُ `ig:c:` — حدُّ الساعة يعدّ بها */
    private static function sealedKey(int $businessId, string $sourceKey): string
    {
        return (str_starts_with($sourceKey, 'ig:c:') ? 'ig:c:' : 'ig:m:').self::SEALED.self::hmac('key', $businessId, $sourceKey);
    }

    private static function sealedPerson(int $businessId, string $recipient): string
    {
        return self::SEALED.substr(self::hmac('person', $businessId, $recipient), 0, 48);
    }

    private static function hmac(string $what, int $businessId, string $value): string
    {
        return hash_hmac('sha256', "instagram:{$what}:{$businessId}:{$value}", (string) config('app.key'));
    }

    private static function forgottenKey(): Expression
    {
        return DB::raw("case when source_key like 'ig:c:%' then 'ig:c:' else 'ig:m:' end || '".self::FORGOTTEN.":' || id");
    }

    /** ‏‏يُعلَّم الحسابُ ملغيًّا ويُمحى رمزُه — من الفصل، أو من إلغاء الإذن في إنستقرام */
    public static function revoke(InstagramConnection $connection, string $why): void
    {
        $connection->forceFill([
            'status' => InstagramConnection::REVOKED,
            'access_token' => null,
            'token_expires_at' => null,
            'subscribed_fields' => [],
            'revoked_at' => now(),
            'last_error' => null,
        ])->save();

        Activity::log('settings', 'إنستقرام: '.$why.' @'.$connection->username, [
            'subject_type' => InstagramConnection::class,
            'subject_id' => $connection->id,
            'business_id' => $connection->business_id,
        ]);
    }

    /**
     * ‏‏ما تعرضه شاشةُ التاجر — بلا رمز.
     *
     * @return array<string, mixed>|null
     */
    public static function view(?InstagramConnection $c): ?array
    {
        if ($c === null) {
            return null;
        }

        $state = match (true) {
            $c->status === InstagramConnection::REVOKED => 'revoked',
            $c->status === InstagramConnection::NEEDS_RELINK || ! $c->usable() => 'needs_relink',
            default => 'connected',
        };

        return [
            'state' => $state,
            'username' => $c->username,
            'name' => $c->name,
            'account_type' => $c->account_type,
            'picture' => $c->profile_picture_url,
            'expires_at' => $c->token_expires_at?->toIso8601String(),
            'last_webhook_at' => $c->last_webhook_at?->toIso8601String(),
            'connected_at' => $c->connected_at?->toIso8601String(),
            'missing_permissions' => array_values(array_diff(self::SCOPES, (array) ($c->permissions ?? []))),
            'subscribed' => array_values(array_intersect(self::FIELDS, (array) ($c->subscribed_fields ?? []))) === self::FIELDS,
            // ‏‏ما كتبه التاجرُ بيده يصل في حقل الرسائل نفسِه (`is_echo`)
            'hears_phone' => in_array('messages', (array) ($c->subscribed_fields ?? []), true),
            'error' => $c->last_error,
        ];
    }

    /**
     * ‏‏يشترك في الإشعارات.
     *
     * @return array{ok: bool, fields: list<string>, error: ?string}
     */
    private static function subscribe(string $igUserId, string $token): array
    {
        $r = InstagramGraph::form(InstagramGraph::url('/'.$igUserId.'/subscribed_apps'), [
            'subscribed_fields' => implode(',', self::FIELDS),
            'access_token' => $token,
        ]);

        if ($r['ok'] && ($r['body']['success'] ?? false) === true) {
            return ['ok' => true, 'fields' => self::FIELDS, 'error' => null];
        }

        return ['ok' => false, 'fields' => [], 'error' => InstagramGraph::why($r) ?: __('جواب غير متوقع')];
    }

    /** @return list<string> */
    private static function permissions(mixed $value): array
    {
        $list = is_array($value) ? $value : explode(',', (string) $value);

        return array_values(array_filter(array_map(fn ($p) => trim((string) $p), $list)));
    }

    private static function stateKey(string $state): string
    {
        return 'instagram_oauth_state:'.hash('sha256', $state);
    }

    /** @return array{ok: false, complete: false, message: string, connection: null} */
    private static function refused(string $message): array
    {
        return ['ok' => false, 'complete' => false, 'message' => $message, 'connection' => null];
    }
}
