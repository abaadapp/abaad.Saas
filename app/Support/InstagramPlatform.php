<?php

namespace App\Support;

use App\Models\Setting;
use Illuminate\Support\Facades\DB;

/**
 * ‏‏إنستقرام عند المنصّة — معرّفُ تطبيق إنستقرام وسرُّه، ولمن يُفتح الربط.
 *
 * ═══ صفوفٌ في القاعدة لا `.env` ═══
 *
 * يكتبها مديرُ المنصّة من الشاشة، وتُقرأ في كلّ طلب: opcache على الإنتاج لا يعيد قراءة الإعداد
 * بعد النشر، فمفتاحٌ في `.env` يحتاج إعادة تشغيل. والسرُّ مشفَّرٌ بمفتاح التطبيق، ولا يعود إلى
 * الشاشة منه إلّا «محفوظ». وما لم يُكتب هنا يُقرأ من الخادم احتياطًا (`services.instagram`).
 *
 * ═══ ولمن يُفتح ═══
 *
 * مقفلٌ افتراضًا، ثمّ لمتاجر تجربةٍ بأرقامها، ثمّ للجميع. وإقفالُه يُخفي الشاشة ويُسكت الإشعارات،
 * ولا يمحو وصلةً قائمة.
 */
class InstagramPlatform
{
    /** ‏‏رقمُ إعداد التسجيل (Facebook Login for Business) — ليس سرًّا */
    public const CONFIG_KEY = 'instagram_config_id';

    public const MODE_KEY = 'instagram_link';

    public const PILOT_KEY = 'instagram_link_pilot';

    public const OFF = 'off';

    public const PILOT = 'pilot';

    public const ALL = 'all';

    public const MODES = [self::OFF, self::PILOT, self::ALL];

    public const PILOT_MAX = 50;

    public const CONFIG_ID_PATTERN = '/^[0-9]{5,25}$/';

    /** ‏‏تطبيقُ أبعاد على Meta وسرُّه — هما تطبيقُ واتساب نفسُه، من الخادم */
    public static function appId(): string
    {
        return (string) config('whatsapp.app_id');
    }

    public static function appSecret(): string
    {
        return (string) config('whatsapp.app_secret');
    }

    public static function configId(): string
    {
        return (string) self::value(self::CONFIG_KEY);
    }

    /** ‏‏جاهزٌ للربط: تطبيقٌ على الخادم ورقمُ إعداد */
    public static function configured(): bool
    {
        return self::appId() !== '' && self::appSecret() !== '' && self::configId() !== '';
    }

    /**
     * ‏‏رمزُ التحقّق الذي يُلصق في لوحة Meta لعنوان الإشعارات — ثابتٌ لهذا الخادم، ولا يُحفظ.
     *
     * يُشتقّ من مفتاح التطبيق، فلا يُكتب صفٌّ عند أوّل قراءة، ولا يتبدّل بنشر.
     */
    public static function verifyToken(): string
    {
        return substr(hash_hmac('sha256', 'instagram-webhook-verify', (string) config('app.key')), 0, 40);
    }

    /**
     * ‏‏سرُّ تطبيق أبعاد — به تُوقَّع إشعاراتُ Meta.
     *
     * @return list<string>
     */
    public static function signingSecrets(): array
    {
        return array_values(array_filter([self::appSecret()], fn ($s) => $s !== ''));
    }

    public static function mode(): string
    {
        $v = self::value(self::MODE_KEY);

        return in_array($v, self::MODES, true) ? $v : self::OFF;
    }

    /** @return list<int> */
    public static function pilot(): array
    {
        return self::ids((string) self::value(self::PILOT_KEY));
    }

    public static function allows(?int $businessId): bool
    {
        if ($businessId === null || $businessId <= 0) {
            return false;
        }

        return match (self::mode()) {
            self::ALL => true,
            self::PILOT => in_array($businessId, self::pilot(), true),
            default => false,
        };
    }

    /**
     * @return array{ok: bool, changed: bool, message: ?string}
     */
    public static function setConfigId(string $configId): array
    {
        $configId = trim($configId);

        if ($configId !== '' && ! preg_match(self::CONFIG_ID_PATTERN, $configId)) {
            return ['ok' => false, 'changed' => false, 'message' => __('رقم إعداد الربط أرقام فقط.')];
        }

        return DB::transaction(function () use ($configId) {
            $was = self::lockedRow(self::CONFIG_KEY);
            $changed = (string) ($was?->value ?? '') !== $configId;

            if ($changed) {
                $row = self::write($was, self::CONFIG_KEY, $configId);
                Activity::log('settings', 'إنستقرام: حُفظ رقم إعداد الربط', ['subject_type' => Setting::class, 'subject_id' => $row->id]);
            }

            return ['ok' => true, 'changed' => $changed, 'message' => null];
        });
    }

    /**
     * @return array{ok: bool, changed: bool, message: ?string}
     */
    public static function setMode(string $mode, string $pilot = ''): array
    {
        if (! in_array($mode, self::MODES, true)) {
            return ['ok' => false, 'changed' => false, 'message' => __('حال غير معروفة.')];
        }

        $ids = self::ids($pilot);

        if (count($ids) > self::PILOT_MAX) {
            return ['ok' => false, 'changed' => false, 'message' => __('متاجر التجربة :max على الأكثر.', ['max' => self::PILOT_MAX])];
        }

        if ($mode === self::PILOT && $ids === []) {
            return ['ok' => false, 'changed' => false, 'message' => __('اكتب رقم متجر واحد على الأقل للتجربة.')];
        }

        if ($mode !== self::OFF && ! self::configured()) {
            return ['ok' => false, 'changed' => false, 'message' => __('اكتب رقم إعداد الربط أولًا.')];
        }

        return DB::transaction(function () use ($mode, $ids) {
            $modeRow = self::lockedRow(self::MODE_KEY);
            $pilotRow = self::lockedRow(self::PILOT_KEY);
            $was = ['mode' => self::mode(), 'pilot' => self::pilot()];

            if ($was === ['mode' => $mode, 'pilot' => $ids]) {
                return ['ok' => true, 'changed' => false, 'message' => null];
            }

            $row = self::write($modeRow, self::MODE_KEY, $mode);
            self::write($pilotRow, self::PILOT_KEY, implode(',', $ids));

            Activity::log('settings', 'ربط إنستقرام: '.self::label($was['mode']).' ← '.self::label($mode)
                .($ids !== [] ? ' · متاجر التجربة: '.implode('، ', $ids) : ''), [
                    'subject_type' => Setting::class,
                    'subject_id' => $row->id,
                ]);

            return ['ok' => true, 'changed' => true, 'message' => null];
        });
    }

    public static function label(string $mode): string
    {
        return match ($mode) {
            self::ALL => 'مفتوحة لكل التجار',
            self::PILOT => 'لمتاجر التجربة',
            default => 'مقفلة',
        };
    }

    /**
     * ‏‏ما تعرضه شاشةُ المنصّة — والعناوينُ التي تُلصق في لوحة Meta. ولا يخرج السرّ.
     *
     * @return array<string, mixed>
     */
    public static function state(): array
    {
        return [
            'mode' => self::mode(),
            'pilot' => self::pilot(),
            'modes' => self::MODES,
            'pilot_max' => self::PILOT_MAX,
            'config_id' => self::configId(),
            'app_ready' => self::appId() !== '' && self::appSecret() !== '',
            'configured' => self::configured(),
            'redirect_uri' => InstagramLink::redirectUri(),
            'webhook_url' => route('webhooks.instagram'),
            'verify_token' => self::verifyToken(),
            'deauthorize_url' => route('webhooks.instagram.deauthorize'),
            'deletion_url' => route('webhooks.instagram.deletion'),
            'scopes' => InstagramLink::SCOPES,
            'fields' => InstagramLink::FIELDS,
        ];
    }

    /** @return list<int> */
    private static function ids(string $value): array
    {
        $parts = preg_split('/[\s,،]+/u', trim($value), -1, PREG_SPLIT_NO_EMPTY) ?: [];

        return array_values(array_unique(array_filter(array_map('intval', $parts), fn ($i) => $i > 0)));
    }

    private static function value(string $key): ?string
    {
        try {
            return Setting::whereNull('business_id')->where('key', $key)->orderByDesc('id')->value('value');
        } catch (\Throwable $e) {
            report($e);

            return null;
        }
    }

    private static function write(?Setting $row, string $key, string $value): Setting
    {
        if ($row) {
            $row->value = $value;
            $row->updated_at = now();
            $row->save();

            return $row;
        }

        return Setting::create(['business_id' => null, 'key' => $key, 'value' => $value]);
    }

    private static function lockedRow(string $key): ?Setting
    {
        return Setting::whereNull('business_id')->where('key', $key)->orderByDesc('id')->lockForUpdate()->first();
    }
}
