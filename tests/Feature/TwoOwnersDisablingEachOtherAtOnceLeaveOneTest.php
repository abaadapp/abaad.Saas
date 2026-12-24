<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * صاحبا نشاطٍ يعطّل كلٌّ منهما الآخرَ في اللحظة نفسها — بعمليّتين حقيقيّتين على PostgreSQL، من البابين.
 *
 * والتداخلُ مفروض: كلُّ يدٍ تقف بعد أن تقرأ هدفَها حتّى تكون الأخرى قرأت هدفَها، فلا تكتب واحدةٌ قبل أن تقرأ الثانية.
 */
class TwoOwnersDisablingEachOtherAtOnceLeaveOneTest extends TestCase
{
    use DatabaseTruncation;
    use RacesInRealProcesses;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** طلبٌ حقيقيّ من باب التطبيق؛ والوقفةُ في عمليّة اليد لا في كود الإنتاج */
    private function hand(string $door): string
    {
        $send = $door === 'toggle'
            ? '"/admin/employees/{$target->id}/toggle", "POST", []'
            : '"/admin/employees/{$target->id}", "PUT", ["name" => $target->name, "job_title" => $target->job_title, "status" => "0"]';

        return <<<PHP
\$actor = App\\Models\\User::findOrFail(\$ids["owners"][\$hand]);
\$target = App\\Models\\User::findOrFail(\$ids["owners"][1 - \$hand]);
auth()->setUser(\$actor);
\$read = false;
DB::listen(function (\$q) use (&\$read, \$target) {
    if (\$read || ! str_starts_with(\$q->sql, 'select * from "users"') || ! in_array(\$target->id, array_map('intval', \$q->bindings), true)) { return; }
    \$read = true;
    DB::select('select pg_advisory_lock_shared(?)', [81000 + \$target->id]);
    \$until = microtime(true) + 20;
    while (DB::selectOne("select count(*) as n from pg_locks where locktype = 'advisory' and objid between 81000 and 89999 and database = (select oid from pg_database where datname = current_database())")->n < 2) {
        if (microtime(true) > \$until) { throw new RuntimeException('the other hand never read'); }
        usleep(5000);
    }
});
\$request = Illuminate\\Http\\Request::create({$send}, [], [], ["HTTP_ACCEPT" => "text/html", "REMOTE_ADDR" => "127.0.0.1"]);
\$response = app(Illuminate\\Contracts\\Http\\Kernel::class)->handle(\$request);
if (! \$read) { return 'no overlap'; }
\$toast = app("session")->get("toast");
return \$response->getStatusCode().' '.(app("session")->has("errors") || (\$toast["type"] ?? "") === "danger" ? "refused" : "done");
PHP;
    }

    /** @return array<string, array{0: string, 1: string}> */
    public static function doors(): array
    {
        return ['زرٌّ وزرّ' => ['toggle', 'toggle'], 'بطاقةٌ وبطاقة' => ['update', 'update'], 'زرٌّ وبطاقة' => ['toggle', 'update']];
    }

    #[DataProvider('doors')]
    public function test_one_is_refused_and_the_shop_keeps_an_owner(string $first, string $second): void
    {
        $shop = Business::create(['name' => 'سباق الأصحاب', 'type' => 'عام', 'status' => 'نشط']);
        $owners = array_map(fn (int $n) => User::create(['business_id' => $shop->id, 'name' => "صاحب {$n}", 'email' => 'race'.random_int(1, 999999)."-{$n}@owners.test",
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط', 'job_title' => 'مدير نشاط'])->id, [0, 1]);

        $said = $this->raceInProcesses([$this->hand($first), $this->hand($second)], ['owners' => $owners]);

        $working = User::where('business_id', $shop->id)->where('status', 'نشط')->get()->filter(fn (User $u) => Permissions::isOwner($u))->count();
        $this->assertSame(1, $working, 'بقي المتجرُ بلا صاحبٍ يعمل: '.implode(' | ', $said));
        sort($said);
        $this->assertSame(['302 done', '302 refused'], $said);
    }
}
