<?php

namespace Tests\Feature;

use App\Models\BranchStock;
use App\Models\ImportBatch;
use App\Models\JournalEntry;
use App\Models\Product;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\ImportUndoBooks;
use Tests\TestCase;

/**
 * التراجعُ عن استيرادٍ يلتقي يدًا أخرى في اللحظة نفسها: يكتمل الاثنان، ولا يتكرّر الأثر، ولا يسقط أحدٌ بتشابك أقفال.
 *
 * عمليّاتٌ حقيقيّة باتّصالاتٍ مستقلّة (نمطُ `ACancelAndASaleOfItsItemsOrCouponAtOnceBothFinishTest`)، على PostgreSQL وحدها.
 */
class TwoUndosOfOneImportAtOnceFinishOnceTest extends TestCase
{
    use DatabaseTruncation;
    use ImportUndoBooks;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->twoShops();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    private function importCsv(string $body): void
    {
        $path = tempnam(sys_get_temp_dir(), 'imp').'.csv';
        file_put_contents($path, "\xEF\xBB\xBF".$body);
        $this->actingAs($this->owner)->post(route('admin.products.import.upload'), [
            'file' => new UploadedFile($path, 'p.csv', 'text/csv', null, true), 'branch_id' => $this->muscat->id,
        ])->assertRedirect(route('admin.products.import.preview'));
        $this->actingAs($this->owner)->post(route('admin.products.import.confirm'))->assertSessionHasNoErrors();
    }

    /** @return array{0: resource, 1: array<int, resource>, 2: string} */
    private function hand(string $run, float $at, string $slow = ''): array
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
        $script = (string) tempnam(sys_get_temp_dir(), 'undo');
        file_put_contents($script, "<?php\n[\$self, \$root, \$at, \$owner, \$branch] = \$argv;\n"
            ."require \$root.'/vendor/autoload.php';\n\$app = require \$root.'/bootstrap/app.php';\n"
            ."\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();\napp()->setLocale('ar');\n"
            ."Illuminate\\Support\\Carbon::setTestNow('2027-02-10 10:00:00');\n"
            ."auth()->setUser(App\\Models\\User::findOrFail((int) \$owner));\napp('session')->put('current_branch', (int) \$branch);\n"
            .$slow."\n"
            ."while (microtime(true) < (float) \$at) { usleep(200); }\n"
            .'try { '.$run." } catch (Throwable \$e) { echo str_contains(\$e->getMessage(), '40P01') || str_contains(\$e->getMessage(), 'deadlock') ? 'deadlock' : get_class(\$e).': '.mb_substr(\$e->getMessage(), 0, 200); }\n");
        $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, (string) $this->owner->id, (string) $this->muscat->id], [1 => ['pipe', 'w'], 2 => ['file', $script.'.err', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc);

        return [$proc, $pipes, $script];
    }

    /** @return list<string> */
    private function finish(array $hands): array
    {
        $out = [];
        foreach ($hands as [$proc, $pipes, $script]) {
            $out[] = trim((string) stream_get_contents($pipes[1]));
            fclose($pipes[1]);
            proc_close($proc);
            $log = (string) @file_get_contents($script.'.err');
            if (str_contains($log, 'SQLSTATE')) {
                $out[count($out) - 1] .= ' '.mb_substr($log, 0, 200);
            }
            @unlink($script);
            @unlink($script.'.err');
        }

        return $out;
    }

    private function undoRun(): string
    {
        return '$r = app(App\Http\Controllers\Admin\ProductImportExportController::class)->undo(); echo "done";';
    }

    /** يمسك قفلَ الرفّ ثمّ يتمهّل — فتلتقي اليدُ الأخرى وهو ممسك */
    private function slowAfterFirstProductRead(int $ms): string
    {
        return sprintf('$held = false; App\Models\Product::retrieved(function () use (&$held) { if (! $held) { $held = true; usleep(%d * 1000); } });', $ms);
    }

    public function test_two_undos_of_the_same_import_at_once_take_effect_once(): void
    {
        $p = $this->addProduct('وردة', 10, '3');
        $this->importCsv("الاسم,SKU,السعر,التكلفة,الكمية\nوردة,{$p->sku},9,8,20\nوردة جديدة,,9,3,12\n");

        $at = microtime(true) + 2.5;
        $said = $this->finish([$this->hand($this->undoRun(), $at, $this->slowAfterFirstProductRead(300)), $this->hand($this->undoRun(), $at + 0.05)]);

        $this->assertSame(['done', 'done'], $said, 'يدٌ سقطت: '.implode(' | ', $said));
        $this->assertSame(10, (int) $p->fresh()->quantity, 'رُدّت الكميّةُ مرّتين');
        $this->assertSame([10], BranchStock::where('product_id', $p->id)->pluck('quantity')->map(fn ($q) => (int) $q)->all());
        $this->assertSame(0, Product::where('name', 'وردة جديدة')->count());
        $this->assertSame(2, JournalEntry::where('business_id', $this->shop->id)->whereNotNull('reverses_id')->count(), 'عكسٌ لكلّ قيدٍ مرّةً واحدة');
        $this->assertSame(1, ImportBatch::whereNotNull('undone_at')->count());
        $this->assertBooksHonest('بعد تراجعين متزامنين');
    }

    public function test_an_undo_and_a_till_sale_of_an_imported_product_at_once_both_finish_with_honest_books(): void
    {
        $p = $this->addProduct('وردة', 10, '3');
        $this->importCsv("الاسم,SKU,السعر,التكلفة,الكمية\nوردة,{$p->sku},9,3,20\nوردة جديدة,,9,3,12\n");
        $new = Product::where('name', 'وردة جديدة')->firstOrFail();

        $sale = fn (Product $x, string $uuid) => json_encode(['items' => [['id' => $x->id, 'name' => $x->name, 'qty' => 1, 'price' => 9.0]], 'payment_method' => 'نقدي', 'client_uuid' => $uuid]);
        $till = fn (Product $x, string $uuid) => '$r = Illuminate\Http\Request::create("/pos/checkout", "POST", [], [], [], ["HTTP_ACCEPT" => "application/json", "CONTENT_TYPE" => "application/json", "REMOTE_ADDR" => "127.0.0.1"], '.var_export($sale($x, $uuid), true).');'
            .' $res = app(Illuminate\Contracts\Http\Kernel::class)->handle($r); $b = (string) $res->getContent();'
            .' echo $res->getStatusCode().($res->getStatusCode() >= 422 ? " ".(str_contains($b, "40P01") || str_contains($b, "deadlock") ? "deadlock" : mb_substr(strip_tags($b), 0, 120)) : "");';

        $at = microtime(true) + 2.5;
        $said = $this->finish([
            $this->hand($this->undoRun(), $at, $this->slowAfterFirstProductRead(300)),
            $this->hand($till($p, 'race-a').' '.$till($new, 'race-b'), $at + 0.1),
        ]);

        $this->assertSame('done', $said[0], 'التراجعُ سقط: '.$said[0]);
        $this->assertStringNotContainsString('deadlock', $said[1]);
        $this->assertStringNotContainsString('SQLSTATE', $said[1]);
        // الصنفُ الجديد إمّا مُحي وعُكس قيدُه، وإمّا بقي لأنّه بِيع — وفي الحالتين دفاترُ المتجر صادقةٌ بما بيع
        $this->assertBooksHonest('بعد تراجعٍ وبيعٍ متزامنين');
    }
}
