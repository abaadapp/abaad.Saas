<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Product;
use App\Models\User;
use App\Support\BoutiqueHistory;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * يدان على بوتيكٍ فارغ في اللحظة نفسها: واحدةٌ تحذفه، وأخرى تربط به صنفًا — بالترتيبين.
 *
 * كلُّ يدٍ عمليّةُ PHP مستقلّة تدخل من بابها على الخادم (`Kernel::handle`) بالمالك، وتقول
 * رمزَ ردّها وأخطاءَها. وعلى PostgreSQL وحدها: SQLite لا تُبقي معاملتين مفتوحتين معًا.
 *
 *   - سبق الحذفُ: يُرفض الربطُ برسالته (422)، ولا صفحةَ خطأ، والصنفُ بلا بوتيك، والبوتيكُ محذوف.
 *   - سبق الربطُ: يُرفض الحذفُ برسالة سجلّه، والربطُ باقٍ، والبوتيكُ باقٍ.
 *
 * وكان الأوّلُ صفحةَ خطأ (500): الربطُ يكتب إلى مفتاحٍ حُذف لحظتَها. انظر `BoutiqueHistory::holdForLink`.
 */
class TwoHandsLinkAndDeleteOneBoutiqueTest extends TestCase
{
    use DatabaseTruncation;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Boutique $boutique;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        // واليدان بالعربيّة (`hand`) — فرسالةُ الرفض المتوقَّعة بالعربيّة أيضًا
        $this->app->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@two-links.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك فارغ', 'commission_rate' => 20, 'active' => true]);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    private const GONE = 'حُذف هذا البوتيك قبل أن يصل حفظك — لم يُربط به شيء. اختر بوتيكًا آخر.';

    /** يُبطَّأ البابُ بعد أوّل قراءةٍ للبوتيك (شاشتُه أو قاعدةُ التحقّق) وقبل أن يكتب */
    private const SLOW_AFTER_READ = 'Illuminate\Support\Facades\DB::listen(function ($q) { static $done = false; $s = strtolower($q->sql); if (! $done && str_contains($s, \'from "boutiques"\') && ! str_contains($s, \'for share\') && (str_contains($s, \'select *\') || str_contains($s, \'count(*)\'))) { $done = true; usleep(900000); } });';

    /** يُبطَّأ الربطُ بعد أن كتب وهو يُمسك صفَّ البوتيك — قبل أن يُتمّ */
    private const SLOW_AFTER_WRITE = 'Illuminate\Support\Facades\DB::listen(function ($q) { if (str_starts_with(strtolower($q->sql), \'update "products"\')) { usleep(900000); } });';

    private function product(string $name): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => 9, 'cost' => 1, 'quantity' => 10, 'alert_qty' => 0, 'active' => true]);
    }

    /**
     * يدٌ تطلب بابًا على الخادم بالمالك — وتقول `{status, errors}`.
     *
     * @return array{0: resource, 1: array<int, resource>, 2: string}
     */
    private function hand(string $method, string $uri, array $payload, float $at, string $slow = ''): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'PATH' => (string) getenv('PATH'), 'HOME' => sys_get_temp_dir(),
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_DEBUG' => 'false', 'APP_TIMEZONE' => (string) config('app.timezone'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array', 'SESSION_DRIVER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'LOG_CHANNEL' => 'null', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $script = (string) tempnam(sys_get_temp_dir(), 'link');
        file_put_contents($script, "<?php\n[\$self, \$root, \$at, \$job] = \$argv;\n\$job = json_decode(\$job, true);\n"
            ."require \$root.'/vendor/autoload.php';\n\$app = require \$root.'/bootstrap/app.php';\n"
            ."\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();\napp()->setLocale('ar');\n"
            .$slow."\n"
            ."auth()->setUser(App\\Models\\User::findOrFail(\$job['owner']));\napp('session')->put('current_branch', \$job['branch']);\n"
            ."while (microtime(true) < (float) \$at) { usleep(200); }\n"
            ."\$request = Illuminate\\Http\\Request::create(\$job['uri'], \$job['method'], [], [], [], ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'], json_encode(\$job['payload']));\n"
            ."\$response = app(Illuminate\\Contracts\\Http\\Kernel::class)->handle(\$request);\n"
            ."\$errors = [];\n"
            ."if (\$response->getStatusCode() === 422) { \$errors = (array) (json_decode((string) \$response->getContent(), true)['errors'] ?? []); }\n"
            ."elseif (is_object(\$bag = app('session.store')->get('errors'))) { \$errors = \$bag->getBag('default')->toArray(); }\n"
            ."elseif (is_array(\$bag)) { \$errors = (array) (\$bag['default']['messages'] ?? \$bag); }\n"
            ."echo json_encode(['status' => \$response->getStatusCode(), 'errors' => \$errors], JSON_UNESCAPED_UNICODE);\n");
        $job = ['owner' => $this->owner->id, 'branch' => $this->branch->id, 'method' => $method, 'uri' => $uri, 'payload' => $payload];
        $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, json_encode($job)], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc, 'تعذّر تشغيل اليد');

        return [$proc, $pipes, $script];
    }

    /**
     * يدان تبدآن معًا — والثانيةُ بعد الأولى بـ`$gap` ثانية.
     *
     * @return array{0: array{status: int, errors: array}, 1: array{status: int, errors: array}}
     */
    private function both(array $first, array $second, float $gap): array
    {
        $at = microtime(true) + 2.0;
        $running = [
            $this->hand($first[0], $first[1], $first[2], $at, $first[3] ?? ''),
            $this->hand($second[0], $second[1], $second[2], $at + $gap, $second[3] ?? ''),
        ];
        $out = [];
        foreach ($running as [$proc, $pipes, $script]) {
            $stdout = trim((string) stream_get_contents($pipes[1]));
            $stderr = trim((string) stream_get_contents($pipes[2]));
            fclose($pipes[1]);
            fclose($pipes[2]);
            proc_close($proc);
            @unlink($script);
            $this->assertSame('', $stderr, 'يدٌ انهارت: '.$stderr);
            $decoded = json_decode($stdout, true);
            $this->assertIsArray($decoded, 'يدٌ لم تقل ردَّها: '.$stdout);
            $out[] = $decoded;
        }

        return $out;
    }

    private function attach(Product $p, string $slow = ''): array
    {
        return ['POST', route('admin.boutiques.attach', $this->boutique->id, false), ['product_ids' => [$p->id]], $slow];
    }

    private function destroy(): array
    {
        return ['DELETE', route('admin.boutiques.destroy', $this->boutique->id, false), []];
    }

    /* ═══ سبق الحذفُ ═══ */

    public function test_when_the_delete_wins_the_link_is_refused_with_its_message_and_nothing_is_linked(): void
    {
        $p = $this->product('صنفٌ يُربط');

        // الربطُ يقرأ البوتيكَ ثمّ يتأخّر، والحذفُ يدخل في تلك اللحظة ويُتمّ
        [$attach, $delete] = $this->both($this->attach($p, self::SLOW_AFTER_READ), $this->destroy(), 0.3);

        fwrite(STDERR, 'delete-wins: attach='.json_encode($attach, JSON_UNESCAPED_UNICODE).' delete='.json_encode($delete, JSON_UNESCAPED_UNICODE).PHP_EOL);
        $this->assertSame(['status' => 302, 'errors' => []], $delete, 'الضابط: الحذفُ لم يقع');
        $this->assertNull(Boutique::find($this->boutique->id), 'الضابط: البوتيكُ باقٍ');
        $this->assertSame(422, $attach['status'], 'الربطُ سقط بغير رسالته (صفحةُ خطأ؟)');
        $this->assertSame(['product_ids' => [self::GONE]], $attach['errors']);
        $this->assertNull($p->fresh()->boutique_id, 'صنفٌ يشير إلى بوتيكٍ محذوف');
    }

    public function test_when_the_delete_wins_a_new_product_card_is_refused_and_not_created(): void
    {
        [$store, $delete] = $this->both(
            ['POST', route('admin.products.store', [], false), ['name' => 'صنفٌ جديد', 'price' => 40, 'boutique_id' => $this->boutique->id], self::SLOW_AFTER_READ],
            $this->destroy(),
            0.3,
        );

        fwrite(STDERR, 'delete-wins-card: store='.json_encode($store, JSON_UNESCAPED_UNICODE).' delete='.json_encode($delete, JSON_UNESCAPED_UNICODE).PHP_EOL);
        $this->assertSame(['status' => 302, 'errors' => []], $delete, 'الضابط: الحذفُ لم يقع');
        $this->assertSame(422, $store['status'], 'الحفظُ سقط بغير رسالته (صفحةُ خطأ؟)');
        $this->assertSame([self::GONE], $store['errors']['boutique_id'] ?? null);
        $this->assertSame(0, Product::where('business_id', $this->shop->id)->where('name', 'صنفٌ جديد')->count(), 'حُفظ صنفٌ رُفض حفظُه');
    }

    /* ═══ سبق الربطُ ═══ */

    public function test_when_the_link_wins_the_delete_is_refused_and_the_link_stays(): void
    {
        $p = $this->product('صنفٌ يُربط');

        // الربطُ يكتب وهو يُمسك البوتيك ثمّ يتأخّر قبل أن يُتمّ، والحذفُ يدخل في تلك اللحظة
        [$attach, $delete] = $this->both($this->attach($p, self::SLOW_AFTER_WRITE), $this->destroy(), 0.3);

        fwrite(STDERR, 'link-wins: attach='.json_encode($attach, JSON_UNESCAPED_UNICODE).' delete='.json_encode($delete, JSON_UNESCAPED_UNICODE).PHP_EOL);
        $this->assertSame(['status' => 302, 'errors' => []], $attach, 'الربطُ لم يقع');
        $this->assertSame(302, $delete['status']);
        $this->assertSame([BoutiqueHistory::refusal($this->boutique->fresh())], $delete['errors']['boutique'] ?? null, 'الحذفُ لم يُرفض برسالة سجلّه');
        $this->assertNotNull(Boutique::find($this->boutique->id), 'حُذف بوتيكٌ رُبط به صنف');
        $this->assertSame((int) $this->boutique->id, (int) $p->fresh()->boutique_id, 'ضاع الربط');
    }
}
