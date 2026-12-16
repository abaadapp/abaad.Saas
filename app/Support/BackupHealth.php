<?php

namespace App\Support;

use Carbon\CarbonImmutable;

/**
 * ═══ حالةُ النسخ الاحتياطيّ اليوميّ، كما يراها مديرُ المنصّة ═══
 *
 * الخادمُ يكتب سطرَ الحالة بصلاحيّة root (`abaad-backup-daily.sh`) ويُبقي نسخةً
 * منه مقروءةً للتطبيق فقط في `storage/app/backup-status.txt`. فالتطبيقُ **يقرأ
 * ملفًّا ولا يُعطى أيَّ صلاحيّةٍ جديدة**، ولا يُنفِّذ شيئًا على النسخ.
 *
 *     OK <ملف> <بايت> <UTC>            أو   FAIL <خطوة> <سبب> <UTC>
 *     LAST_OK <UTC>                    آخرُ نجاحٍ، يبقى عبر الإخفاقات
 *     DOCS <سطر حالة نسخة المستندات>   النصفُ الآخر من الزوج اليوميّ: OK … أو INCONSISTENT … أو FAIL …
 *
 * يُنبَّه حين لا يوجد نجاحٌ خلال 36 ساعة: إمّا آخرُ نجاحٍ أقدم، وإمّا لم يُسجَّل
 * نجاحٌ قطّ والملفُّ قائم. وغيابُ الملفّ نفسِه معناه أنّ النظام لم يُركَّب بعد،
 * فلا تنبيهَ بلا موضوع. ولا يُظهَر لتاجر: يُبنى في قسم مديري المنصّة وحدَه.
 */
class BackupHealth
{
    public const STALE_HOURS = 36;

    public static function path(): string
    {
        return (string) config('backup_status.path', storage_path('app/backup-status.txt'));
    }

    /** @return array{reason:string,last_ok:?string,detail:string}|null  null = لا تنبيه */
    public static function problem(?CarbonImmutable $now = null, ?string $path = null): ?array
    {
        $path ??= self::path();
        if (! is_file($path) || ! is_readable($path)) {
            return null;
        }

        $now ??= CarbonImmutable::now('UTC');
        $lines = preg_split('/\R/', trim((string) file_get_contents($path)));
        $status = $lines[0] ?? '';
        $lastOk = null;
        foreach ($lines as $line) {
            if (str_starts_with($line, 'LAST_OK ')) {
                $lastOk = trim(substr($line, 8));
            }
        }
        // سطرُ OK نفسُه نجاحٌ بتاريخه إن لم يُكتب LAST_OK
        if ($lastOk === null && preg_match('/^OK .* (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)$/', $status, $m)) {
            $lastOk = $m[1];
        }

        try {
            $at = $lastOk ? CarbonImmutable::parse($lastOk, 'UTC') : null;
        } catch (\Throwable) {
            $at = null;
        }

        if ($at !== null && $at->greaterThan($now->subHours(self::STALE_HOURS))) {
            return null;
        }

        $failed = str_starts_with($status, 'FAIL ');

        return [
            'reason' => $failed ? 'failed' : 'stale',
            'last_ok' => $at?->format('Y-m-d H:i'),
            // الخطوةُ وحدَها، لا السببُ الحرّ: لا يخرج من الخادم إلى الواجهة نصٌّ لا نتحكّم فيه
            'detail' => $failed ? (explode(' ', $status)[1] ?? '') : '',
        ];
    }

    /**
     * النصفُ الآخر من الزوج اليوميّ: نسخةُ مستندات المنصّة (الفواتيرُ الأصليّة، الاتفاقياتُ الموقّعة، التواقيع).
     *
     * نسخةُ القاعدة قد تنجح ونسخةُ المستندات تفشل أو تنقص — وعندها لا يُقال «النسخُ سليم». يُنبَّه حين يكون
     * سطرُ `DOCS` غيرَ `OK`. وغيابُ السطر معناه أنّ الأداة لم تُحدَّث على الخادم بعد: لا تنبيهَ بلا موضوع.
     *
     * @return array{state:string,at:?string}|null null = لا تنبيه؛ state: inconsistent (ملفٌّ ناقص أو تغيّر) أو failed
     */
    public static function documents(?string $path = null): ?array
    {
        $path ??= self::path();
        if (! is_file($path) || ! is_readable($path)) {
            return null;
        }

        foreach (preg_split('/\R/', trim((string) file_get_contents($path))) as $line) {
            if (! str_starts_with($line, 'DOCS ')) {
                continue;
            }
            $status = substr($line, 5);
            if (str_starts_with($status, 'OK ')) {
                return null;
            }
            preg_match('/(\d{4}-\d\d-\d\d \d\d:\d\d):\d\d$/', $status, $m);

            return [
                // الحالةُ وحدَها من قائمةٍ مغلقة: لا يخرج من الخادم إلى الواجهة نصٌّ لا نتحكّم فيه
                'state' => str_starts_with($status, 'INCONSISTENT ') ? 'inconsistent' : 'failed',
                'at' => $m[1] ?? null,
            ];
        }

        return null;
    }
}
