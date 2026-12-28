<?php

namespace App\Support;

use App\Models\Setting;
use Illuminate\Support\Facades\DB;

/**
 * ‏‏لمن تُفتح أتمتةُ القنوات — مفتاحُ منصّةٍ في القاعدة لا في `.env`.
 *
 * ثلاثةُ أحوال: مقفلة (الافتراض)، أو لمتاجر تجربةٍ بأرقامها، أو للجميع. ويُقرأ في كلّ طلب، فيسري
 * فتحُه وإقفالُه فورًا بلا إعادة تشغيل (opcache على الإنتاج لا يعيد قراءة الإعداد).
 *
 * وأتمتةُ إنستقرام تتبعه حتى يُضبط مفتاحُها (`InstagramAutomationsSwitch`).
 *
 * وإقفالُها يُسكت الأتمتاتِ المنشورة ولا يمحوها: تعود كما كانت حين تُفتح.
 */
class ChannelAutomationsSwitch
{
    public const KEY = 'channel_automations';

    public const PILOT_KEY = 'channel_automations_pilot';

    protected const NAME = 'أتمتة القنوات';

    public const OFF = 'off';

    public const PILOT = 'pilot';

    public const ALL = 'all';

    public const MODES = [self::OFF, self::PILOT, self::ALL];

    /** أكثرُ متاجر التجربة */
    public const PILOT_MAX = 50;

    public static function mode(): string
    {
        try {
            $value = self::row(static::KEY)?->value;
        } catch (\Throwable $e) {
            report($e);
            $value = null;
        }

        return in_array($value, self::MODES, true) ? $value : self::OFF;
    }

    /** @return list<int> */
    public static function pilot(): array
    {
        try {
            $value = (string) self::row(static::PILOT_KEY)?->value;
        } catch (\Throwable $e) {
            report($e);
            $value = '';
        }

        return self::ids($value);
    }

    public static function allows(?int $businessId): bool
    {
        if ($businessId === null || $businessId <= 0) {
            return false;
        }

        return match (static::mode()) {
            self::ALL => true,
            self::PILOT => in_array($businessId, static::pilot(), true),
            default => false,
        };
    }

    /**
     * @param  list<int>|string  $pilot
     * @return array{ok: bool, changed: bool, message: ?string}
     */
    public static function set(string $mode, array|string $pilot = []): array
    {
        if (! in_array($mode, self::MODES, true)) {
            return ['ok' => false, 'changed' => false, 'message' => __('حال غير معروفة.')];
        }

        $ids = is_string($pilot) ? self::ids($pilot) : array_values(array_unique(array_filter(array_map('intval', $pilot), fn ($i) => $i > 0)));

        if (count($ids) > self::PILOT_MAX) {
            return ['ok' => false, 'changed' => false, 'message' => __('متاجر التجربة :max على الأكثر.', ['max' => self::PILOT_MAX])];
        }

        if ($mode === self::PILOT && $ids === []) {
            return ['ok' => false, 'changed' => false, 'message' => __('اكتب رقم متجر واحد على الأقل للتجربة.')];
        }

        return DB::transaction(function () use ($mode, $ids) {
            $modeRow = self::lockedRow(static::KEY);
            $pilotRow = self::lockedRow(static::PILOT_KEY);

            $was = ['mode' => static::mode(), 'pilot' => static::pilot()];
            $now = ['mode' => $mode, 'pilot' => $ids];

            if ($was === $now && static::settled()) {
                return ['ok' => true, 'changed' => false, 'message' => null];
            }

            $row = self::write($modeRow, static::KEY, $mode);
            self::write($pilotRow, static::PILOT_KEY, implode(',', $ids));

            Activity::log('settings', static::NAME.': '.self::label($was['mode']).' ← '.self::label($mode)
                .($ids !== [] ? ' · متاجر التجربة: '.implode('، ', $ids) : ''), [
                    'subject_type' => Setting::class,
                    'subject_id' => $row->id,
                ]);

            return ['ok' => true, 'changed' => true, 'message' => null];
        });
    }

    /** ‏‏أكُتب لهذا المفتاح قولُه؟ — وإلّا فحفظُ ما هو عليه تغييرٌ أيضًا (`InstagramAutomationsSwitch`) */
    protected static function settled(): bool
    {
        return true;
    }

    public static function label(string $mode): string
    {
        return match ($mode) {
            self::ALL => 'مفتوحة لكل التجار',
            self::PILOT => 'لمتاجر التجربة',
            default => 'مقفلة',
        };
    }

    /** @return array{mode: string, pilot: list<int>, modes: list<string>, pilot_max: int} */
    public static function state(): array
    {
        return ['mode' => static::mode(), 'pilot' => static::pilot(), 'modes' => self::MODES, 'pilot_max' => self::PILOT_MAX];
    }

    /** @return list<int> */
    protected static function ids(string $value): array
    {
        $parts = preg_split('/[\s,،]+/u', trim($value), -1, PREG_SPLIT_NO_EMPTY) ?: [];

        return array_values(array_unique(array_filter(array_map('intval', $parts), fn ($i) => $i > 0)));
    }

    protected static function write(?Setting $row, string $key, string $value): Setting
    {
        if ($row) {
            $row->value = $value;
            $row->updated_at = now();
            $row->save();

            return $row;
        }

        return Setting::create(['business_id' => null, 'key' => $key, 'value' => $value]);
    }

    protected static function lockedRow(string $key): ?Setting
    {
        return Setting::whereNull('business_id')->where('key', $key)->orderByDesc('id')->lockForUpdate()->first();
    }

    protected static function row(string $key): ?Setting
    {
        return Setting::whereNull('business_id')->where('key', $key)->orderByDesc('id')->first(['id', 'value']);
    }
}
