<?php

namespace Tests\Feature;

use App\Logging\RedactingFormatter;
use App\Logging\RedactSecretsInLogs;
use App\Support\InstagramPlatform;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Log;
use Monolog\Formatter\LineFormatter;
use Monolog\Formatter\NormalizerFormatter;
use Monolog\Level;
use Monolog\LogRecord;
use Tests\TestCase;

/**
 * ‏‏لا سرَّ في سطر سجلّ، مهما كان مستواه — ولا يكتب باب تحقّق Meta رمزَه في السجلّ.
 *
 * المستوى على الإنتاج error، لكنّ سطرًا واحدًا في .env يجعله debug. فالمحو في المُنسِّق نفسه:
 * يصل السطرُ إلى الملفّ بلا أسرار أيًّا كان ما حمله — نصًّا أو سياقًا أو رسالةَ خطأ.
 */
class NoSecretReachesALogLineTest extends TestCase
{
    use RefreshDatabase;

    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();

        $this->dir = sys_get_temp_dir().'/abaad-redact-probe-'.bin2hex(random_bytes(6));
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

    /** ‏‏قناةُ الإعداد نفسها، بمسارٍ مؤقّت ومستوى debug */
    private function channelFile(string $name): string
    {
        config(["logging.channels.{$name}.path" => $this->dir."/{$name}.log", "logging.channels.{$name}.level" => 'debug']);
        Log::forgetChannel($name);

        return $this->dir."/{$name}";
    }

    private function written(string $prefix): string
    {
        return implode("\n", array_map('file_get_contents', glob($prefix.'*.log') ?: []));
    }

    private function plantSecrets(): array
    {
        $s = [
            'app_secret' => 'MetaAppSecret9f3a7c1e2b4d',
            'verify' => 'VerifyProbe55aa77bbCC',
            'api_key' => 'svc-ProbeKey-123456789abc',
        ];
        config([
            'whatsapp.app_secret' => $s['app_secret'],
            'whatsapp.verify_token' => $s['verify'],
            'services.probe.api_key' => $s['api_key'],
        ]);

        return $s + ['app_key' => (string) config('app.key')];
    }

    /* ═══ ١. المحو في كلّ قناة ملفّ ═══ */

    public function test_every_file_channel_wears_the_redaction(): void
    {
        $files = collect(config('logging.channels'))->filter(fn ($c) => in_array($c['driver'] ?? null, ['single', 'daily'], true));

        foreach ($files as $name => $c) {
            $this->assertContains(RedactSecretsInLogs::class, (array) ($c['tap'] ?? []), "قناة {$name} بلا محو");
        }
    }

    public function test_a_debug_line_full_of_secrets_reaches_the_file_without_any_of_them(): void
    {
        $s = $this->plantSecrets();

        $stray = base64_encode(random_bytes(32));

        foreach (['single', 'daily', 'images'] as $name) {
            $prefix = $this->channelFile($name);

            Log::channel($name)->debug("مجسّ {$s['app_secret']} و Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig", [
                'url' => '/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=SomeMetaToken42&hub.challenge=9',
                'body' => '{"password":"hunter2-Probe","api_key":"'.$s['api_key'].'"}',
                'env' => 'APP_KEY='.$s['app_key'],
                'verify' => $s['verify'],
                'query' => ['hub_mode' => 'subscribe', 'hub_verify_token' => 'QueryFormToken88'],
                // ‏‏مفتاحٌ بصيغة APP_KEY ليس في الإعداد — يُمحى بنمطه
                'stray' => 'base64:'.$stray,
                'exception' => new \RuntimeException("Meta رفض: secret={$s['app_secret']}"),
            ]);

            $out = $this->written($prefix);
            $this->assertNotSame('', $out, "قناة {$name} لم تكتب");
            foreach ([$s['app_secret'], $s['verify'], $s['api_key'], $s['app_key'], $stray, 'hunter2-Probe', 'SomeMetaToken42', 'QueryFormToken88', 'eyJhbGciOiJIUzI1NiJ9'] as $secret) {
                $this->assertStringNotContainsString($secret, $out, "قناة {$name} كتبت سرًّا");
            }
            $this->assertStringContainsString('hub.verify_token=REDACTED&hub.challenge=9', $out);
            $this->assertStringContainsString('"hub_verify_token":"REDACTED"', $out);
            $this->assertStringContainsString('Bearer REDACTED', $out);
            // ‏‏والسطرُ نفسُه باقٍ: نصّه العربيّ وموضعُ الخطأ
            $this->assertStringContainsString('مجسّ', $out);
            $this->assertStringContainsString('RuntimeException', $out);
        }
    }

    public function test_an_ordinary_line_is_written_exactly_as_before(): void
    {
        $this->plantSecrets();
        $prefix = $this->channelFile('daily');

        Log::channel('daily')->warning('whatsapp.automation_failed', ['business_id' => 42, 'automation_id' => 7, 'meta_code' => 131047]); // رقمٌ مقصود: سياقُ سطرِ سجلٍّ لا صفّ
        Log::channel('daily')->warning('paymob link: مبلغٌ أو عملةٌ لا تطابق الرابط', ['link' => 5, 'wanted' => 12500, 'got' => 12000, 'currency' => 'OMR']);
        Log::channel('daily')->notice('instagram.refresh', ['token_type' => 'bearer', 'tokens_used' => 3, 'expires_in' => 5183944]);

        $out = $this->written($prefix);
        $this->assertStringContainsString('whatsapp.automation_failed {"business_id":42,"automation_id":7,"meta_code":131047}', $out);
        $this->assertStringContainsString('paymob link: مبلغٌ أو عملةٌ لا تطابق الرابط {"link":5,"wanted":12500,"got":12000,"currency":"OMR"}', $out);
        $this->assertStringContainsString('instagram.refresh {"token_type":"bearer","tokens_used":3,"expires_in":5183944}', $out);
        $this->assertStringNotContainsString(RedactSecretsInLogs::MARK, $out);
    }

    public function test_the_default_stack_carries_the_redaction_too(): void
    {
        $s = $this->plantSecrets();
        $prefix = $this->channelFile('daily');
        config(['logging.default' => 'stack', 'logging.channels.stack.channels' => ['daily']]);
        Log::forgetChannel('stack');

        Log::error('خطأ في الاتّصال بـMeta', ['token' => $s['verify']]);

        $out = $this->written($prefix);
        $this->assertStringContainsString('خطأ في الاتّصال بـMeta', $out);
        $this->assertStringNotContainsString($s['verify'], $out);
    }

    public function test_chained_exceptions_multi_line_text_and_nested_data_are_cleaned_and_still_diagnosable(): void
    {
        $s = $this->plantSecrets();
        $prefix = $this->channelFile('daily');

        $inner = new \PDOException("SQLSTATE[23505]: Unique violation: duplicate key value violates unique constraint \"users_email_unique\"\nكلمة السرّ: password={$s['api_key']}");
        $outer = new \RuntimeException("Meta refused the token\nAuthorization: Bearer abcDEF123456ghiJKL\nsecret={$s['app_secret']}", 131047, $inner);

        Log::channel('daily')->error("سطرٌ أوّل\nسطرٌ ثانٍ فيه {$s['verify']}\nسطرٌ ثالث", [
            'exception' => $outer,
            'nested' => ['level1' => ['level2' => ['client_secret' => 'nested-client-secret-XYZ', 'business_id' => 42, 'app_secret' => $s['app_secret']]]], // رقمٌ مقصود: سياقُ سطرٍ لا صفّ
            'object' => new class implements \JsonSerializable
            {
                public function jsonSerialize(): array
                {
                    return ['token' => 'object-token-ZZZ999', 'phone' => '96899112233'];
                }
            },
        ]);

        $out = $this->written($prefix);
        foreach ([$s['api_key'], $s['app_secret'], $s['verify'], 'abcDEF123456ghiJKL', 'nested-client-secret-XYZ', 'object-token-ZZZ999'] as $secret) {
            $this->assertStringNotContainsString($secret, $out);
        }
        // ‏‏وما يلزم التشخيص باقٍ: الأسطر، ونوعُ الخطأ وسببه، والقيدُ الذي انتهكه، والملفّ والسطر، والمعرّفات
        foreach (['سطرٌ أوّل', 'سطرٌ ثالث', 'RuntimeException', 'Meta refused the token', 'PDOException', 'SQLSTATE[23505]',
            'users_email_unique', '[previous exception]', basename(__FILE__).':', '"business_id":42', '96899112233', '"level2"'] as $kept) {
            $this->assertStringContainsString($kept, $out, "اختفى ما يلزم التشخيص: {$kept}");
        }
    }

    public function test_a_report_through_the_exception_handler_is_cleaned_too(): void
    {
        $s = $this->plantSecrets();
        $prefix = $this->channelFile('daily');
        config(['logging.default' => 'stack', 'logging.channels.stack.channels' => ['daily']]);
        Log::forgetChannel('stack');

        report(new \RuntimeException("Graph API: invalid access_token={$s['verify']}"));

        $out = $this->written($prefix);
        $this->assertStringContainsString('RuntimeException', $out);
        $this->assertStringContainsString('Graph API: invalid access_token=REDACTED', $out);
        $this->assertStringNotContainsString($s['verify'], $out);
    }

    public function test_a_batch_of_lines_is_cleaned_like_a_single_line(): void
    {
        $s = $this->plantSecrets();
        $fmt = new RedactingFormatter(new LineFormatter(null, null, true, true, true), RedactSecretsInLogs::configuredSecrets());
        $rec = fn ($m) => new LogRecord(new \DateTimeImmutable, 'test', Level::Error, $m);

        $out = $fmt->formatBatch([$rec("أوّل {$s['app_secret']}"), $rec("ثانٍ {$s['verify']}")]);

        $this->assertStringNotContainsString($s['app_secret'], $out);
        $this->assertStringNotContainsString($s['verify'], $out);
        $this->assertStringContainsString('أوّل REDACTED', $out);
        $this->assertStringContainsString('ثانٍ REDACTED', $out);
    }

    public function test_a_formatter_that_returns_arrays_is_cleaned_at_every_depth(): void
    {
        // ‏‏قنوات الملفّات اليوم نصّية (LineFormatter)؛ ومعالجٌ يُضاف غدًا بمُنسِّق مصفوفات يُمحى كذلك
        $s = $this->plantSecrets();
        $fmt = new RedactingFormatter(new NormalizerFormatter, RedactSecretsInLogs::configuredSecrets());

        $out = $fmt->format(new LogRecord(new \DateTimeImmutable, 'test', Level::Error, "سطر {$s['app_secret']}",
            ['a' => ['b' => ['c' => $s['verify']]], 'business_id' => 42])); // رقمٌ مقصود: سياقُ سطرٍ لا صفّ

        $flat = json_encode($out, JSON_UNESCAPED_UNICODE);
        $this->assertStringNotContainsString($s['app_secret'], $flat);
        $this->assertStringNotContainsString($s['verify'], $flat);
        $this->assertSame(42, $out['context']['business_id']);
        $this->assertSame('REDACTED', $out['context']['a']['b']['c']);
    }

    public function test_a_short_or_plain_config_value_is_never_taken_for_a_secret(): void
    {
        config([
            'services.probe.template_key' => 'order_confirmation',   // ‏‏اسمٌ برمجيّ
            'services.probe.short_token' => 'abc123',                 // ‏‏أقصر من ١٢
            'services.probe.url_key' => 'https://graph.facebook.com',
        ]);

        $secrets = RedactSecretsInLogs::configuredSecrets();
        $this->assertNotContains('order_confirmation', $secrets);
        $this->assertNotContains('abc123', $secrets);
        $this->assertNotContains('https://graph.facebook.com', $secrets);
    }

    /* ═══ ٢. باب تحقّق Meta لا يكتب رمزه في السجلّ ═══ */

    public function test_meta_verification_never_writes_its_token_to_the_log(): void
    {
        // ‏‏مجسٌّ بلا محو: يثبت أنّ التطبيق لا يكتب الرمز، لا أنّ المحو أخفاه
        $probe = $this->dir.'/probe.log';
        config([
            'logging.channels.probe' => ['driver' => 'single', 'path' => $probe, 'level' => 'debug'],
            'logging.default' => 'probe',
            'whatsapp.verify_token' => 'PlatformVerify-Probe-31',
        ]);
        Log::forgetChannel('probe');
        Log::channel('probe')->debug('مجسّ-حيّ');

        $this->get('/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=PlatformVerify-Probe-31&hub.challenge=777')
            ->assertOk()->assertSee('777');
        $this->get('/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=Wrong-Guess-Token-99&hub.challenge=1')
            ->assertForbidden();

        $ig = InstagramPlatform::verifyToken();
        $this->get('/webhooks/instagram?hub.mode=subscribe&hub.verify_token='.$ig.'&hub.challenge=555')
            ->assertOk()->assertSee('555');
        $this->get('/webhooks/instagram?hub.mode=subscribe&hub.verify_token=Wrong-IG-Token-77&hub.challenge=1')
            ->assertForbidden();

        $out = (string) file_get_contents($probe);
        $this->assertStringContainsString('مجسّ-حيّ', $out);
        foreach (['PlatformVerify-Probe-31', 'Wrong-Guess-Token-99', $ig, 'Wrong-IG-Token-77'] as $token) {
            $this->assertStringNotContainsString($token, $out);
        }
    }

    public function test_a_signed_webhook_is_still_accepted_and_an_unsigned_one_refused(): void
    {
        config(['whatsapp.app_secret' => 'MetaAppSecret9f3a7c1e2b4d']);
        $body = json_encode(['object' => 'whatsapp_business_account', 'entry' => []]);
        $sig = 'sha256='.hash_hmac('sha256', $body, 'MetaAppSecret9f3a7c1e2b4d');

        $this->call('POST', '/webhooks/whatsapp', [], [], [], ['HTTP_X_HUB_SIGNATURE_256' => $sig, 'CONTENT_TYPE' => 'application/json'], $body)
            ->assertOk();
        $this->call('POST', '/webhooks/whatsapp', [], [], [], ['HTTP_X_HUB_SIGNATURE_256' => 'sha256=00', 'CONTENT_TYPE' => 'application/json'], $body)
            ->assertForbidden();
    }
}
