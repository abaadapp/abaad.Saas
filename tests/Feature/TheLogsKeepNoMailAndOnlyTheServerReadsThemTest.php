<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * ‏‏السجلّ لا يحفظ نصوص البريد، ولا يقرؤه غيرُ حساب الخادم، وسجلُّ النشر يقول حالَ البريد كما هو.
 *
 * ثلاثُ ثغراتٍ كامنة وُثّقت في #303 ولا تسريبَ فيها اليوم:
 * - المُرسِل `log` يكتب الرسالةَ كاملةً بمستوى debug. لا يحجبها إلّا `LOG_LEVEL=error`.
 * - ملفّاتُ السجلّ تُنشأ بإذن umask العمليّة (644/664)، فيقرؤها كلُّ حسابٍ على الخادم.
 * - وpreflight يطبع ✗ «يقول النظام أرسلنا ولا يُرسل» في كلّ نشر، والنظامُ لم يعد يقول ذلك.
 */
class TheLogsKeepNoMailAndOnlyTheServerReadsThemTest extends TestCase
{
    use RefreshDatabase;

    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();

        $this->dir = sys_get_temp_dir().'/abaad-log-probe-'.bin2hex(random_bytes(6));
        mkdir($this->dir, 0700, true);
    }

    protected function tearDown(): void
    {
        foreach (glob($this->dir.'/*') ?: [] as $f) {
            @unlink($f);
        }
        @rmdir($this->dir);

        parent::tearDown();
    }

    private function preflight(): string
    {
        Artisan::call('abaad:preflight');

        return Artisan::output();
    }

    /** ‏‏ما قبل «تنبيهات» هو الموانع والبنود، وما بعده التنبيهات */
    private function split(string $out): array
    {
        $at = mb_strpos($out, 'تنبيهات (');

        return $at === false ? [$out, ''] : [mb_substr($out, 0, $at), mb_substr($out, $at)];
    }

    /**
     * ‏‏config/mail.php كما يُقرأ على بيئةٍ أخرى — بلا لمس الإعداد الحيّ للاختبار.
     */
    private function mailConfigUnder(string $env, ?string $channel = null): array
    {
        $keys = ['APP_ENV' => $env, 'MAIL_LOG_CHANNEL' => $channel];
        $keep = [];
        foreach ($keys as $k => $v) {
            $keep[$k] = [$_ENV[$k] ?? null, $_SERVER[$k] ?? null, getenv($k)];
            if ($v === null) {
                unset($_ENV[$k], $_SERVER[$k]);
                putenv($k);
            } else {
                $_ENV[$k] = $_SERVER[$k] = $v;
                putenv("{$k}={$v}");
            }
        }

        try {
            return require config_path('mail.php');
        } finally {
            foreach ($keep as $k => [$e, $s, $g]) {
                if ($e === null) {
                    unset($_ENV[$k]);
                } else {
                    $_ENV[$k] = $e;
                }
                if ($s === null) {
                    unset($_SERVER[$k]);
                } else {
                    $_SERVER[$k] = $s;
                }
                $g === false ? putenv($k) : putenv("{$k}={$g}");
            }
        }
    }

    /* ═══ ١. سجلُّ النشر يقول حالَ البريد كما هو ═══ */

    public function test_mail_switched_off_is_said_as_it_is_and_is_a_warning_not_a_blocker(): void
    {
        config(['mail.default' => 'log']);

        [$items, $warnings] = $this->split($this->preflight());

        $this->assertStringContainsString('! البريد مطفأ: لا يُرسَل بريد، ولا يَعِد النظام بإرساله', $items);
        $this->assertStringNotContainsString('✗ البريد', $items);
        // ‏‏والنصّ القديم وصفَ عطلًا لم يعد موجودًا
        $this->assertStringNotContainsString('«أرسلنا» ولا يُرسل', $items.$warnings);
        $this->assertStringContainsString('البريد مطفأ (MAIL_MAILER=log)', $warnings);
        $this->assertStringContainsString('docs/EMAIL_DELIVERY_STUDY.md', $warnings);
    }

    public function test_what_the_warning_says_is_what_the_login_screen_does(): void
    {
        // ‏‏التنبيه يقول «لا يَعِد النظام بإرساله» — وهذا صدقُه: الباب مخفيّ ومقفل
        config(['mail.default' => 'log']);

        $this->get(route('login'))->assertOk()->assertInertia(fn ($page) => $page->where('canRecover', false));
        $this->get(route('password.request'))->assertNotFound();
    }

    public function test_a_half_configured_mailer_is_still_a_blocker(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => '']);

        [$items, $warnings] = $this->split($this->preflight());

        $this->assertStringContainsString('✗ البريد يصل فعلًا', $items);
        $this->assertStringContainsString('مُرسِل البريد (smtp) مضبوطٌ ناقصًا', $items);
        $this->assertStringNotContainsString('مضبوطٌ ناقصًا', $warnings);
        $this->assertStringNotContainsString('البريد مطفأ', $items.$warnings);
    }

    public function test_a_real_mailer_still_reads_as_mail_that_arrives(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);

        $this->assertStringContainsString('✓ البريد يصل فعلًا', $this->preflight());
    }

    /* ═══ ٢. نصوصُ البريد لا تُكتب في السجلّ ═══ */

    public function test_on_production_the_log_mailer_writes_to_the_null_channel(): void
    {
        $this->assertSame('null', $this->mailConfigUnder('production')['mailers']['log']['channel']);
    }

    public function test_elsewhere_it_still_writes_to_the_log_for_the_developer(): void
    {
        $this->assertNull($this->mailConfigUnder('local')['mailers']['log']['channel']);
    }

    public function test_an_explicit_channel_still_wins(): void
    {
        $this->assertSame('stack', $this->mailConfigUnder('production', 'stack')['mailers']['log']['channel']);
    }

    public function test_a_message_on_the_null_channel_never_reaches_the_log_even_at_debug(): void
    {
        $file = $this->dir.'/probe.log';
        config([
            'logging.channels.probe' => ['driver' => 'single', 'path' => $file, 'level' => 'debug'],
            'logging.default' => 'probe',
            'mail.default' => 'log',
        ]);

        // ‏‏أوّلًا يُثبت المجسّ أنّه يرى: بلا null تصل الرسالة إلى الملفّ
        config(['mail.mailers.log.channel' => 'probe']);
        Mail::purge('log');
        Mail::raw('سطرٌ-يُرى-في-السجلّ', fn ($m) => $m->to('owner@example.com')->subject('مجسّ'));
        $this->assertStringContainsString('سطرٌ-يُرى-في-السجلّ', (string) @file_get_contents($file));

        // ‏‏ثمّ بقناة null لا يصل منها حرف
        config(['mail.mailers.log.channel' => 'null']);
        Mail::purge('log');
        Mail::raw('سطرٌ-لا-يُكتب', fn ($m) => $m->to('owner@example.com')->subject('مجسّ'));
        $this->assertStringNotContainsString('سطرٌ-لا-يُكتب', (string) @file_get_contents($file));
    }

    public function test_preflight_says_when_mail_text_would_reach_the_log(): void
    {
        config(['mail.default' => 'log', 'mail.mailers.log.channel' => 'null']);
        $this->assertStringContainsString('✓ لا تُكتب رسائل البريد في سجلّ النظام', $this->preflight());

        config(['mail.mailers.log.channel' => 'stack']);
        $this->assertStringContainsString('! لا تُكتب رسائل البريد في سجلّ النظام', $this->preflight());
    }

    /* ═══ ٣. مستوى السجلّ يُقال إن نزل ═══ */

    public function test_preflight_warns_when_the_log_level_drops_to_debug(): void
    {
        config(['logging.default' => 'stack', 'logging.channels.stack.channels' => ['single'], 'logging.channels.single.level' => 'debug']);
        [$items, $warnings] = $this->split($this->preflight());
        $this->assertStringContainsString('! سجلّ النظام لا يكتب التفاصيل', $items);
        $this->assertStringContainsString('أعِد LOG_LEVEL=error', $warnings);

        config(['logging.channels.single.level' => 'error']);
        $this->assertStringContainsString('✓ سجلّ النظام لا يكتب التفاصيل', $this->preflight());
    }

    /* ═══ ٤. ملفّاتُ السجلّ لا يقرؤها غيرُ حساب الخادم ═══ */

    public function test_every_file_channel_creates_its_file_unreadable_to_other_accounts(): void
    {
        $channels = collect(config('logging.channels'))
            ->filter(fn ($c) => in_array($c['driver'] ?? null, ['single', 'daily'], true));

        // ‏‏القنوات الثلاث اليوم — وقناةُ ملفٍّ تُضاف غدًا تُسأل السؤالَ نفسه
        $this->assertEqualsCanonicalizing(['single', 'daily', 'images'], $channels->keys()->all());

        foreach ($channels as $name => $c) {
            $this->assertSame(0640, $c['permission'] ?? null, "قناة {$name} بلا إذن 0640");

            config(["logging.channels.{$name}.path" => $this->dir."/{$name}.log", "logging.channels.{$name}.level" => 'debug']);
            Log::forgetChannel($name);
            Log::channel($name)->error('مجسّ الإذن');

            $files = glob($this->dir."/{$name}*.log") ?: [];
            $this->assertCount(1, $files, "قناة {$name} لم تكتب ملفًّا");
            clearstatcache();
            $this->assertSame('640', decoct(fileperms($files[0]) & 0777), "قناة {$name}: ".basename($files[0]));
        }
    }
}
