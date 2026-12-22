<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\StockAdjustment;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\PurgeBooks;
use Tests\TestCase;

/**
 * حذفٌ ومحوٌ لصنفٍ يلتقيان تسويةَ شطبٍ لرصيده في اللحظة نفسها: لا تشابكَ أقفال، ولا يُمحى صنفٌ دفترُه يحمل قيمتَه.
 *
 * عمليّاتٌ حقيقيّة باتّصالاتٍ مستقلّة (نمطُ `TwoHandsOnStockAtOnceBothFinishTest`)، على PostgreSQL وحدها.
 * أيُّ تتابعٍ وقع، فالثابتُ واحد: حسابُ المخزون = قيمةَ أصنافٍ **موجودة** (ولو في المحذوفات).
 */
class APurgeAndAWriteOffAtOnceNeverLoseTheBooksTest extends TestCase
{
    use DatabaseTruncation;
    use PurgeBooks;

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

    /** @return array{0: resource, 1: array<int, resource>} */
    private function hand(string $act, float $startAt, string $prelude = ''): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'SESSION_DRIVER' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $code = sprintf(
            'require %s; $app = require %s; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();'
            .' app()->setLocale("ar"); Illuminate\Support\Carbon::setTestNow("2027-02-10 10:00:00");'
            .' auth()->setUser(App\Models\User::findOrFail(%d));'
            .' $post = function (array $input) { $request = Illuminate\Http\Request::create("/admin/x", "POST", $input);'
            .'   $request->setLaravelSession(app("session.store")); app()->instance("request", $request); return $request; };'
            .' %s'
            .' while (microtime(true) < %F) { usleep(500); }'
            .' try { %s $out = "ok"; }'
            .' catch (DomainException $e) { $out = "refused"; }'
            .' catch (Illuminate\Validation\ValidationException $e) { $out = "refused: ".json_encode($e->errors(), JSON_UNESCAPED_UNICODE); }'
            .' catch (Throwable $e) { $out = "failed: ".get_class($e).": ".mb_substr($e->getMessage(), 0, 200); }'
            .' echo json_encode($out, JSON_UNESCAPED_UNICODE);',
            var_export(base_path('vendor/autoload.php'), true), var_export(base_path('bootstrap/app.php'), true),
            $this->owner->id, $prelude, $startAt, $act,
        );
        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc);

        return [$proc, $pipes];
    }

    /** @return list<string> */
    private function finish(array $hands): array
    {
        $said = [];
        foreach ($hands as [$proc, $pipes]) {
            $out = stream_get_contents($pipes[1]);
            $err = stream_get_contents($pipes[2]);
            $this->assertSame(0, proc_close($proc), 'سقطت يدٌ: '.mb_substr((string) $err.(string) $out, 0, 800));
            $said[] = json_decode((string) $out, true, flags: JSON_THROW_ON_ERROR);
        }

        return $said;
    }

    private function holdOnFirstProductRead(int $ms): string
    {
        return sprintf('$held = false; App\Models\Product::retrieved(function () use (&$held) { if (! $held) { $held = true; usleep(%d * 1000); } });', $ms);
    }

    public function test_a_delete_and_purge_racing_a_write_off_of_the_same_product_both_finish_and_the_books_carry_no_ghost(): void
    {
        $p = $this->addProduct('وردة', 10, '5');

        $trashAndPurge = sprintf('app(App\Http\Controllers\Admin\ProductController::class)->destroy($post(["ack_stock" => 1]), %d);'
            .' App\Http\Controllers\Admin\TrashController::purgeRow("product", App\Models\Product::onlyTrashed()->findOrFail(%d));', $p->id, $p->id);
        $writeOff = sprintf('$r = app(App\Http\Controllers\Admin\Inventory\StockAdjustmentController::class)->store($post(["branch_id" => %d, "product_id" => %d, "quantity_delta" => -10, "reason" => "تلف", "adjusted_at" => "2027-02-10"]));'
            .' if ($r->getSession()->has("errors")) { throw new DomainException("rejected"); }', $this->muscat->id, $p->id);

        $at = microtime(true) + 3;
        $said = $this->finish([
            $this->hand($trashAndPurge, $at, $this->holdOnFirstProductRead(300)),
            $this->hand($writeOff, $at + 0.05),
        ]);

        // الحاصل أحدُ تتابعين: (١) شُطب الرصيد أوّلًا → الصنفُ ذو تسويةٍ فيبقى محذوفًا؛ (٢) حُذف قبل الشطب → التسويةُ لا ترى صنفًا محذوفًا، والصنفُ برصيده يبقى.
        // وفي الحالتين لا deadlock ولا فشلٌ آخر، ولا يُمحى الصنف.
        foreach ($said as $one) {
            $this->assertMatchesRegularExpression('/^(ok|refused.*|rejected)$/u', (string) $one, 'يدٌ سقطت: '.json_encode($said, JSON_UNESCAPED_UNICODE));
        }
        $this->assertNotNull(Product::withTrashed()->find($p->id), 'مُحي صنفٌ تحمل دفاترُه قيمتَه أو سجلَّ تسويته: '.json_encode($said, JSON_UNESCAPED_UNICODE));
        $this->assertBooksHonest('بعد حذفٍ ومحوٍ وشطبٍ متزامنة');
        $this->assertContains(StockAdjustment::count(), [0, 1]);
    }
}
