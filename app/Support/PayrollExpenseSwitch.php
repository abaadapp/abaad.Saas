<?php

namespace App\Support;

use App\Models\ActivityLog;
use App\Models\Setting;
use Illuminate\Support\Facades\DB;

/**
 * مفتاحُ إيقاف «الرواتب في المصاريف الشهرية» — لمدير المنصّة وحده.
 *
 * قرارُ المالك (2026-12-07): الربطُ مشغَّلٌ لكلّ التجّار الحاليين والجدد افتراضًا، ولمدير المنصّة
 * أن يوقفه عند الضرورة. صفٌّ بلا متجر (`business_id = null`)، ولا صفّ = مشغَّل، و«0» = موقوف.
 *
 * وموقوفًا: لا يُنشأ صفُّ راتبٍ ولا يُوفَّق صفٌّ قائم (`PayrollAccruals::syncMonth`) — وما كُتب
 * قبله يبقى كما هو، والمسيراتُ واعتمادُها وصرفُها وقيودُها لا تمسّها هذه الشاشة أصلًا:
 * الصفُّ مرآةٌ للعرض لا قيدَ له. ومن التشغيل التالي يُشفى ما فات بالأمر المجدول.
 */
final class PayrollExpenseSwitch
{
    public const KEY = 'payroll_expense_mirror';

    private const TURNED_ON = 'شغّل الرواتب في المصاريف الشهرية';

    private const TURNED_OFF = 'أوقف الرواتب في المصاريف الشهرية';

    /** أيسري الربطُ الآن؟ وتعذُّرُ القراءة = لا يُكتب شيء (الأسلمُ أن لا يُكتب) */
    public static function on(): bool
    {
        try {
            return self::row()?->value !== '0';
        } catch (\Throwable $e) {
            report($e);

            return false;
        }
    }

    /** @return array{on: bool, readable: bool, changed_at: ?string, history: list<array{at: string, by: string, from: bool, to: bool}>} */
    public static function state(): array
    {
        $readable = true;
        $row = null;
        try {
            $row = self::row();
        } catch (\Throwable $e) {
            report($e);
            $readable = false;
        }

        $history = [];
        if ($row) {
            foreach (ActivityLog::where('subject_type', Setting::class)->where('subject_id', $row->id)->where('action', 'settings')
                ->orderByDesc('id')->limit(5)->get(['user_name', 'description', 'created_at']) as $log) {
                $to = str_starts_with((string) $log->description, self::TURNED_ON);
                $history[] = ['at' => $log->created_at->toIso8601String(), 'by' => (string) $log->user_name, 'from' => ! $to, 'to' => $to];
            }
        }

        return [
            'on' => $readable && $row?->value !== '0',
            'readable' => $readable,
            'changed_at' => $row?->updated_at?->toIso8601String(),
            'history' => $history,
        ];
    }

    /** @return array{changed: bool, was: bool, now: bool} */
    public static function set(bool $on): array
    {
        return DB::transaction(function () use ($on) {
            $row = Setting::whereNull('business_id')->where('key', self::KEY)->orderByDesc('id')->lockForUpdate()->first();
            $was = $row?->value !== '0';
            if ($was === $on) {
                return ['changed' => false, 'was' => $was, 'now' => $on];
            }

            $value = $on ? '1' : '0';
            if ($row) {
                $row->value = $value;
                $row->updated_at = now();
                $row->save();
            } else {
                $row = Setting::create(['business_id' => null, 'key' => self::KEY, 'value' => $value]);
            }

            Activity::log('settings', ($on ? self::TURNED_ON : self::TURNED_OFF).' — كان '.($was ? 'مشغّلًا' : 'موقوفًا').' وصار '.($on ? 'مشغّلًا' : 'موقوفًا'), [
                'subject_type' => Setting::class,
                'subject_id' => $row->id,
            ]);

            return ['changed' => true, 'was' => $was, 'now' => $on];
        });
    }

    private static function row(): ?Setting
    {
        return Setting::whereNull('business_id')->where('key', self::KEY)->orderByDesc('id')->first(['id', 'value', 'updated_at']);
    }
}
