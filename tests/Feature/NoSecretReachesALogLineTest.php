<?php

namespace Tests\Feature;

use App\Logging\RedactSecretsInLogs;
use App\Support\InstagramPlatform;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Log;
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

        $out = $this->written($prefix);
        $this->assertStringContainsString('whatsapp.automation_failed {"business_id":42,"automation_id":7,"meta_code":131047}', $out);
        $this->assertStringContainsString('paymob link: مبلغٌ أو عملةٌ لا تطابق الرابط {"link":5,"wanted":12500,"got":12000,"currency":"OMR"}', $out);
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
