<?php

namespace Tests\Support;

use Illuminate\Support\Facades\DB;

/**
 * سباقٌ حقيقيّ: كلُّ يدٍ عمليّةُ PHP مستقلّة باتّصالها الخاصّ بقاعدة PostgreSQL — لا معاملتان محاكاتان في عمليّةٍ واحدة.
 *
 * تُقلع اليدان وتجهّزان التطبيقَ، ثمّ تنتظران لحظةً واحدة (حاجزًا زمنيًّا) فتنطلقان معًا، وكلٌّ تُنفّذ `$body` الخاصّ بها
 * وتطبع نتيجتها. والاختبارُ يقرأ بعدها ما استقرّت عليه القاعدةُ — بياناتٌ مُودَعةٌ فعلًا، لذا يُستعمل معه
 * `DatabaseTruncation` لا `RefreshDatabase`، ويُتخطّى على SQLite.
 *
 * في `$body` تتوفّر `$ids` (ما مرّره الاختبار) و`$hand` (رقمُ اليد من 0). وما خرج استثناءً يُطبع «deadlock» إن كان 40P01،
 * وإلّا اسمَ الصنف ورسالتَه — فيفشل الاختبارُ إن ظهر جمودٌ للمستخدم.
 */
trait RacesInRealProcesses
{
    protected function skipUnlessPostgres(): void
    {
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
    }

    /**
     * @param  list<string>  $bodies  شيفرةُ كلِّ يدٍ (تُكرَّر الواحدةُ لتعدّد الأيدي المتماثلة)
     * @param  array<string, mixed>  $ids
     * @param  list<string>  $policies  مفاتيحُ سياساتٍ تُتاح في السجلّ البديل داخل العمليّة (للاختبار وحده — القيمُ في القاعدة من الاختبار)
     * @param  list<float>  $gaps  تأخيرُ كلِّ يدٍ عن الحاجز بالثواني (يوسّع نافذةَ التداخل عند الحاجة)
     * @return list<string> ما طبعته كلُّ يدٍ بترتيبها
     */
    protected function raceInProcesses(array $bodies, array $ids, array $policies = [], array $gaps = []): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'PATH' => (string) getenv('PATH'), 'HOME' => sys_get_temp_dir(),
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_DEBUG' => 'false', 'APP_TIMEZONE' => (string) config('app.timezone'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array', 'SESSION_DRIVER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'LOG_CHANNEL' => 'stderr', 'LOG_LEVEL' => 'error', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];

        $at = microtime(true) + 3.0;
        $runs = [];
        foreach ($bodies as $hand => $body) {
            $script = (string) tempnam(sys_get_temp_dir(), 'race');
            file_put_contents($script, <<<'PHP'
<?php
[$self, $root, $at, $hand, $ids, $policies] = $argv;
$hand = (int) $hand;
$ids = json_decode($ids, true);
require $root.'/vendor/autoload.php';
$app = require $root.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
app()->setLocale('ar');
// السجلُّ البديل في هذه العمليّة كما في الاختبار (لا يرثه من أبيها) — والتشغيلُ نفسُه صفوفٌ كتبها الاختبار في القاعدة
$registry = App\Support\AccountingPolicies::registry();
foreach (json_decode($policies, true) as $key) { $registry[$key]['available'] = true; }
App\Support\AccountingPolicies::fake($registry);
PHP
                ."\n".'function __hand($hand, $ids) {'."\n".$body."\n}\n"
                .<<<'PHP'
while (microtime(true) < (float) $at) { usleep(100); }
try {
    $out = __hand($hand, $ids);
    echo is_string($out) ? $out : 'ok';
} catch (Throwable $e) {
    $m = $e->getMessage();
    echo (str_contains($m, '40P01') || stripos($m, 'deadlock') !== false) ? 'deadlock' : get_class($e).': '.mb_substr($m, 0, 200);
}
PHP);
            $gap = $gaps[$hand] ?? 0.0;
            $proc = proc_open([PHP_BINARY, $script, base_path(), (string) ($at + $gap), (string) $hand, json_encode($ids), json_encode($policies)],
                [1 => ['pipe', 'w'], 2 => ['file', $script.'.err', 'w']], $pipes, base_path(), $env);
            $this->assertIsResource($proc);
            $runs[] = [$proc, $pipes, $script];
        }

        $outs = [];
        foreach ($runs as [$proc, $pipes, $script]) {
            $outs[] = trim((string) stream_get_contents($pipes[1]));
            fclose($pipes[1]);
            proc_close($proc);
            $log = (string) @file_get_contents($script.'.err');
            $this->assertStringNotContainsString('40P01', $log, 'جمودٌ ظهر في سجلّ العمليّة: '.mb_substr($log, 0, 300));
            @unlink($script);
            @unlink($script.'.err');
        }

        return $outs;
    }
}
