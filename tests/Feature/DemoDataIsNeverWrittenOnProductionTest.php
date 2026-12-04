<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Order;
use App\Models\User;
use App\Support\ProductionGuard;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\DemoSeeder;
use Illuminate\Console\Command;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Database\Console\Seeds\SeedCommand;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Symfony\Component\Console\Exception\InvalidOptionException;
use Tests\TestCase;

/**
 * ‏أوامرُ بيانات العرض تُردّ في الإنتاج — قبل أيّ كتابةٍ أو حذف، ولو بـ`--force`.
 *
 * ═══ ما كان ═══
 *
 * `demo:seed-sales` يزرع سنةً من طلباتٍ وعملاءَ ومنتجاتٍ وهميّة، ويمحوها بـ`--fresh`
 * و`--purge`. و`db:seed` يزرع ثلاثةَ عشرَ متجرًا وهميًّا أو حسابَ مدير منصّة. و`db:wipe`
 * و`migrate:fresh` يُفرّغان القاعدة. لا شيءَ منها يسأل: أهذا خادمُ الإنتاج؟ فسطرٌ يُكتب
 * خطأً في طرفيّته يخلط بياناتِ العرض ببيانات تجّارٍ حقيقيّين أو يمحوها.
 *
 * ═══ ما صار (`ProductionGuard`) ═══
 *
 * حارسٌ واحد: البيئةُ `production`، أو قاعدةُ الاتّصال الافتراضيّ قاعدةُ الإنتاج
 * باسمها. يسأله الأمرُ والبذرتان أوّلَ سطر، ويُمنع به في الإنتاج `db:seed` و`db:wipe`
 * و`migrate:fresh` و`refresh` و`reset` و`rollback`. ولا يتجاوزه خيارٌ ولا متغيّر.
 * وأوامرُ الصيانة (`trash:purge`، `purge:check`، `purge:restore`، `migrate`) كما هي.
 */
class DemoDataIsNeverWrittenOnProductionTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    /** @var list<string> */
    private array $statements = [];

    protected function setUp(): void
    {
        parent::setUp();

        $shop = Business::create(['name' => 'متجر قائم', 'type' => 'عام', 'status' => 'نشط']);
        $this->owner = User::create([
            'business_id' => $shop->id, 'name' => 'المالك', 'email' => 'owner@guard.test',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        // ‏طلبٌ مولَّدٌ سابقًا: ليجد `--fresh` و`--purge` ما يمحوانه لو لم يُردّا
        Order::create(['business_id' => $shop->id, 'number' => 'H-000001', 'customer_name' => 'عميل نقدي', 'total' => 10]);
    }

    protected function tearDown(): void
    {
        // ‏المنعُ ثابتٌ في العمليّة: يُرفع قبل الاختبار التالي فلا يُمنع `migrate:fresh` عنه
        $this->app['env'] = 'testing';
        ProductionGuard::register();
        DB::prohibitDestructiveCommands(false);
        SeedCommand::prohibit(false);

        parent::tearDown();
    }

    private function production(): void
    {
        $this->app['env'] = 'production';
        ProductionGuard::register();
    }

    /** ‏كلُّ ما يُكتب من الآن — ويكفي أن يُرسل سطرٌ واحد غيرُ قراءة */
    private function listen(): void
    {
        $this->statements = [];
        DB::listen(fn ($q) => $this->statements[] = (string) $q->sql);
    }

    /** @return list<string> */
    private function writes(): array
    {
        return array_values(array_filter($this->statements, fn (string $sql) => ! preg_match('/^\s*(select|pragma|show|with\b[^;]*\bselect)\b/i', $sql)));
    }

    /** ‏عددُ صفوف كلّ جدول، والجداولُ نفسُها */
    private function counts(): array
    {
        $out = [];
        foreach (Schema::getTableListing() as $table) {
            $name = str_contains($table, '.') ? substr($table, strrpos($table, '.') + 1) : $table;
            $out[$name] = DB::table($name)->count();
        }
        ksort($out);

        return $out;
    }

    /** ‏ملفّاتُ التخزين بأحجامها وأوقاتها — فلا يُكتب ملفٌّ ولا سطرُ سجلّ */
    private function files(): array
    {
        $out = [];
        foreach (['app', 'logs', 'framework/cache'] as $dir) {
            $root = storage_path($dir);
            if (! is_dir($root)) {
                continue;
            }
            $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root, \FilesystemIterator::SKIP_DOTS));
            foreach ($it as $file) {
                $out[$file->getPathname()] = $file->getSize().':'.$file->getMTime();
            }
        }
        ksort($out);

        return $out;
    }

    /**
     * ‏أمرُ بيانات العرض بكلّ صوره — يُردّ في الإنتاج، بلا كتابةٍ ولا ملفّ.
     *
     * @return array<string, array{0: array<string, mixed>}>
     */
    public static function demoRuns(): array
    {
        return [
            'زرعٌ' => [['--months' => 1]],
            'إعادةُ الزرع (--fresh)' => [['--fresh' => true, '--months' => 1]],
            'المحو (--purge)' => [['--purge' => true]],
            'تسميةُ متجر (--shop-name)' => [['--shop-name' => 'متجر عرض', '--months' => 1]],
        ];
    }

    #[DataProvider('demoRuns')]
    public function test_demo_sales_are_refused_on_production_before_any_write(array $options): void
    {
        $this->production();
        $counts = $this->counts();
        $files = $this->files();
        $this->listen();

        $this->artisan('demo:seed-sales', $options + ['--email' => 'owner@guard.test'])
            ->expectsOutputToContain('رُفض «demo:seed-sales»: هذه بيئةُ الإنتاج (APP_ENV=production)')
            ->assertExitCode(1);

        $this->assertSame([], $this->writes(), 'لا سطرَ كتابة');
        $this->assertSame([], $this->statements, 'ولا قراءةَ تسبق الرفض');
        $this->assertSame($counts, $this->counts(), 'ولا صفَّ تغيّر في أيّ جدول');
        $this->assertSame($files, $this->files(), 'ولا ملفَّ كُتب');
    }

    /** ‏`--force` ليس خيارًا له أصلًا — ولو أُضيف لا يُقرأ قبل الحارس */
    public function test_a_force_flag_does_not_open_the_demo_command(): void
    {
        $this->production();
        $this->listen();

        try {
            $this->artisan('demo:seed-sales', ['--force' => true, '--email' => 'owner@guard.test'])->run();
        } catch (InvalidOptionException) {
            // ‏لا خيارَ بهذا الاسم: لا يبلغ الأمرُ شيئًا
        }

        $this->assertSame([], $this->writes());
        $this->assertSame(1, Order::count());
    }

    /**
     * ‏وأمرُ عرضٍ له `--force` (يُضاف غدًا): الحارسُ لا يقرأ خياراتِه — يُردّ بها أيضًا.
     */
    public function test_a_demo_command_with_its_own_force_option_is_still_refused(): void
    {
        $this->app->make(Kernel::class)->registerCommand(new class extends Command
        {
            protected $signature = 'demo:guard-probe {--force}';

            public function handle(): int
            {
                if (ProductionGuard::refuses($this, 'demo:guard-probe')) {
                    return self::FAILURE;
                }
                DB::table('orders')->delete();

                return self::SUCCESS;
            }
        });
        $this->production();
        $this->listen();

        $this->artisan('demo:guard-probe', ['--force' => true])
            ->expectsOutputToContain('رُفض «demo:guard-probe»')
            ->assertExitCode(1);

        $this->assertSame([], $this->writes());
        $this->assertSame(1, Order::count());
    }

    /**
     * ‏وقاعدةُ الإنتاج باسمها تكفي — ولو كُتب `APP_ENV` غيرَ ذلك خطأً على الخادم.
     *
     * الاتّصالُ الافتراضيّ يشير إلى قاعدةٍ غير موجودة: لو سُئلت قبل الحارس لسقط
     * الاختبارُ بخطأ اتّصال. فالرفضُ يقع ولا يُفتح اتّصالٌ أصلًا.
     */
    public function test_the_production_database_by_name_is_refused_even_outside_production(): void
    {
        $this->app['env'] = 'local';
        $default = config('database.default');
        config([
            'database.connections.looks_like_production' => [
                'driver' => 'pgsql', 'host' => '127.0.0.1', 'port' => 1, 'database' => 'abaad',
                'username' => 'nobody', 'password' => '', 'charset' => 'utf8', 'prefix' => '', 'schema' => 'public',
            ],
            'database.default' => 'looks_like_production',
        ]);

        try {
            $this->assertSame('قاعدة البيانات «abaad» هي قاعدة الإنتاج', ProductionGuard::reason());
            $this->artisan('demo:seed-sales', ['--months' => 1])
                ->expectsOutputToContain('قاعدة البيانات «abaad» هي قاعدة الإنتاج')
                ->assertExitCode(1);

            $this->expectException(RuntimeException::class);
            (new DemoSeeder)->run();
        } finally {
            config(['database.default' => $default]);
        }
    }

    /** @return array<string, array{0: class-string}> */
    public static function seeders(): array
    {
        return ['بذرةُ العرض' => [DemoSeeder::class], 'البذرةُ النظيفة' => [DatabaseSeeder::class]];
    }

    /** ‏و`db:seed --force` في الإنتاج يُمنع قبل أن يبلغ البذرة */
    #[DataProvider('seeders')]
    public function test_db_seed_is_prohibited_on_production_even_with_force(string $seeder): void
    {
        $this->production();
        $counts = $this->counts();
        $files = $this->files();
        $this->listen();

        $this->artisan('db:seed', ['--class' => $seeder, '--force' => true])
            ->expectsOutputToContain('prohibited')
            ->assertExitCode(1);

        $this->assertSame([], $this->writes());
        $this->assertSame($counts, $this->counts());
        $this->assertSame($files, $this->files());
    }

    /** ‏والبذرةُ تُنادى من كودٍ لا من `db:seed`: تُردّ هي أيضًا قبل أيّ كتابة */
    #[DataProvider('seeders')]
    public function test_a_seeder_called_directly_on_production_refuses_before_any_write(string $seeder): void
    {
        $this->production();
        $counts = $this->counts();
        $this->listen();

        try {
            (new $seeder)->run();
            $this->fail('البذرةُ مضت في الإنتاج');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('رُفض «'.class_basename($seeder).'»', $e->getMessage());
        }

        $this->assertSame([], $this->statements, 'لا قراءةَ ولا كتابة قبل الرفض');
        $this->assertSame($counts, $this->counts());
    }

    /** @return array<string, array{0: string}> */
    public static function destructive(): array
    {
        return [
            'db:wipe' => ['db:wipe'],
            'migrate:fresh' => ['migrate:fresh'],
            'migrate:refresh' => ['migrate:refresh'],
            'migrate:reset' => ['migrate:reset'],
            'migrate:rollback' => ['migrate:rollback'],
        ];
    }

    /** ‏وما يفرّغ القاعدةَ أو يرجع بهجراتها ممنوعٌ في الإنتاج — ولو بـ`--force` */
    #[DataProvider('destructive')]
    public function test_a_destructive_database_command_is_prohibited_on_production_even_with_force(string $command): void
    {
        $this->production();
        $counts = $this->counts();
        $this->listen();

        $this->artisan($command, ['--force' => true])
            ->expectsOutputToContain('prohibited')
            ->assertExitCode(1);

        $this->assertSame([], $this->writes());
        $this->assertSame($counts, $this->counts(), 'الجداولُ وصفوفُها كما هي');
    }

    /** ‏وأوامرُ صيانة الإنتاج تعمل فيه كما كانت */
    public function test_production_maintenance_commands_are_not_blocked(): void
    {
        $this->production();

        $this->artisan('trash:purge')->assertExitCode(0);
        $this->artisan('migrate', ['--force' => true])->assertExitCode(0);
    }

    // ————— وفي الاختبار وعلى جهاز المطوّر كما كانت —————

    /** @return array<string, array{0: string}> */
    public static function devEnvironments(): array
    {
        return ['testing' => ['testing'], 'local' => ['local']];
    }

    #[DataProvider('devEnvironments')]
    public function test_demo_sales_still_seed_and_purge_off_production(string $env): void
    {
        $this->app['env'] = $env;
        ProductionGuard::register();
        $this->assertNull(ProductionGuard::reason());

        $this->artisan('demo:seed-sales', ['--email' => 'owner@guard.test', '--months' => 1, '--fresh' => true])->assertExitCode(0);
        $this->assertGreaterThan(1, Order::where('number', 'like', 'H-%')->count(), 'زرع');

        $this->artisan('demo:seed-sales', ['--email' => 'owner@guard.test', '--purge' => true])->assertExitCode(0);
        $this->assertSame(0, Order::where('number', 'like', 'H-%')->count(), 'ومحا ما زرعه');
    }

    public function test_the_seeders_still_run_off_production(): void
    {
        $this->assertNull(ProductionGuard::reason());
        Order::query()->delete();
        User::query()->delete();
        Business::query()->delete();

        $this->artisan('db:seed', ['--class' => DatabaseSeeder::class])->assertExitCode(0);
        $this->assertGreaterThan(0, Business::count());
    }

    // ————— ولا يُضاف أمرُ عرضٍ بلا الحارس —————

    /**
     * ‏أمرٌ اسمُه أو وصفُه يقول demo أو seed أو fake أو sample (أو «تجريبي» أو «وهمي»)
     * يسأل الحارسَ أوّلَ سطرٍ في `handle`. وكلُّ بذرةٍ تسأله أوّلَ سطرٍ في `run`.
     */
    public function test_every_demo_command_and_every_seeder_asks_the_guard_first(): void
    {
        $words = '/\b(demo|seed\w*|fake|sample)\b|تجريبي|وهمي|بيانات العرض/iu';
        $guarded = 0;
        foreach (glob(app_path('Console/Commands/*.php')) as $file) {
            $src = (string) file_get_contents($file);
            preg_match('/\$signature\s*=\s*([\'"])(.*?)\1/s', $src, $sig);
            preg_match('/\$description\s*=\s*([\'"])(.*?)\1/s', $src, $desc);
            // ‏اسمُ الأمر (أوّلُ كلمةٍ في التوقيع) ووصفُه — لا خياراتُه (`images:optimize --sample` ليس عرضًا)
            $name = strtok(trim($sig[2] ?? ''), " \n{");
            if (! preg_match($words, $name.' '.($desc[2] ?? ''))) {
                continue;
            }
            $guarded++;
            $this->assertMatchesRegularExpression(
                '/function handle\(\)[^{]*\{\s*(\/\/[^\n]*\n\s*)*if \(ProductionGuard::refuses\(\$this,/',
                $src,
                basename($file).' أمرُ بيانات عرض — يسأل ProductionGuard::refuses أوّلَ سطرٍ في handle',
            );
        }
        $this->assertGreaterThanOrEqual(1, $guarded, 'demo:seed-sales على الأقلّ');

        foreach (glob(database_path('seeders/*.php')) as $file) {
            $this->assertMatchesRegularExpression(
                '/function run\(\)[^{]*\{\s*(\/\/[^\n]*\n\s*)*ProductionGuard::assertNotProduction\(/',
                (string) file_get_contents($file),
                basename($file).' بذرةٌ — تسأل ProductionGuard أوّلَ سطرٍ في run',
            );
        }

        // ‏وأوامرُ routes/console.php بالاسم نفسِه
        $console = (string) file_get_contents(base_path('routes/console.php'));
        preg_match_all('/Artisan::command\(\s*[\'"]([^\'"]+)[\'"]/', $console, $named);
        foreach ($named[1] as $name) {
            if (preg_match($words, $name)) {
                $this->assertStringContainsString('ProductionGuard::refuses', $console, "{$name} في routes/console.php يسأل الحارس");
            }
        }

        // ‏والإقلاعُ يمنع أوامرَ Laravel نفسِه
        $this->assertStringContainsString('ProductionGuard::register()', (string) file_get_contents(app_path('Providers/AppServiceProvider.php')));
    }
}
