<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\FixedAsset;
use App\Models\JournalEntry;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * أصلٌ يُستبعد مرّةً واحدة — ولو وصل الطلبان معًا.
 *
 * كانت `dispose` تقرأ الأصلَ وتفحص «نشط» قبل المعاملة وبلا قفل، فطلبان معًا
 * يمرّان كلاهما ويرحّلان قيدَ الاستبعاد مرّتين.
 *
 * ما يُثبته SQLite هنا: النتيجةُ الصحيحة (قيدٌ واحد، متوازن، الأصلُ مستبعدٌ مرّة)
 * والعزلُ بين المتاجر. وما لا يُثبته: السباقُ نفسُه — لا صفوفَ تُقفل في SQLite
 * ولا معاملتين مفتوحتين معًا. فهو في اختبار PostgreSQL أدناه (يُتخطّى محليًّا ويجري في CI).
 */
class ADisposedAssetIsDisposedOnceTest extends TestCase
{
    use DatabaseTruncation;

    private Business $business;

    private User $owner;

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }

        parent::tearDown();
    }

    protected function setUp(): void
    {
        parent::setUp();

        $this->business = $this->shop('متجري', 'o@abaad.om');
        $this->owner = User::where('business_id', $this->business->id)->firstOrFail();
        $this->actingAs($this->owner);
    }

    private function shop(string $name, string $email): Business
    {
        $b = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $b->id, 'name' => 'الرئيسي']);
        User::create([
            'business_id' => $b->id, 'name' => 'المالك', 'email' => $email,
            'password' => bcrypt('password1'), 'role' => 'admin', 'status' => 'نشط',
        ]);

        return $b;
    }

    /** أصلٌ يُسجَّل من بابه بعد شهرين من شرائه: تكلفة ١٢٠٠ وعمر ١٢ شهرًا */
    private function asset(?User $as = null): FixedAsset
    {
        $user = $as ?? $this->owner;
        $this->actingAs($user)->get(route('admin.finance.assets'));
        $this->post(route('admin.finance.assets.store'), [
            'name' => 'ثلاجة عرض',
            'purchased_at' => now()->startOfMonth()->subMonths(2)->toDateString(),
            'cost' => 1200, 'salvage_value' => 0, 'life_months' => 12, 'paid_from' => 'cash',
        ])->assertSessionHasNoErrors();

        return FixedAsset::where('business_id', $user->business_id)->latest('id')->firstOrFail();
    }

    private function dispose(FixedAsset $a, array $extra = [])
    {
        return $this->post(route('admin.finance.assets.dispose', $a->id), $extra + [
            'disposed_at' => now()->toDateString(), 'amount' => 0,
        ]);
    }

    private function disposals(int $bid): int
    {
        return JournalEntry::where('business_id', $bid)->where('sourceable_type', FixedAsset::class)
            ->where(fn ($q) => $q->where('description', 'like', 'بيع أصل%')->orWhere('description', 'like', 'استبعاد أصل%'))->count();
    }

    private function balanced(int $bid): void
    {
        $lines = DB::table('journal_lines')->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->where('journal_entries.business_id', $bid)
            ->selectRaw('COALESCE(SUM(debit),0) d, COALESCE(SUM(credit),0) c')->first();
        $this->assertEqualsWithDelta((float) $lines->d, (float) $lines->c, 0.0005, 'الدفتر غير متوازن');
    }

    public function test_double_submit_posts_one_disposal(): void
    {
        $asset = $this->asset();
        $before = $this->disposals($this->business->id);

        $this->dispose($asset, ['amount' => 900, 'received_in' => 'cash'])->assertSessionHasNoErrors();
        $second = $this->dispose($asset, ['amount' => 900, 'received_in' => 'cash']);
        $second->assertSessionHasNoErrors();

        $this->assertSame('info', session('toast')['type'], 'الطلبُ الثاني لم يُقل له إنّه مستبعدٌ أصلًا');
        $this->assertSame($before + 1, $this->disposals($this->business->id), 'قيدُ الاستبعاد رُحّل مرّتين');
        $this->assertSame('مباع', $asset->fresh()->status);
        $this->assertSame(900.0, (float) $asset->fresh()->disposal_amount);
        $this->assertSame(0.0, Ledger::account($this->business->id, 'fixed_assets')->balance(), 'أصلٌ أُخرج مرّتين أو لم يخرج');
        $this->balanced($this->business->id);
    }

    public function test_disposal_with_accumulated_depreciation_books_once(): void
    {
        $asset = $this->asset();
        $this->post(route('admin.finance.assets.depreciate'), ['month' => now()->format('Y-m')])->assertSessionHasNoErrors();
        $this->assertSame(300.0, (float) $asset->fresh()->accumulated);

        // بيعٌ بـ ٩٠٠ مقابل دفتريّة ٩٠٠ (١٢٠٠ - ٣٠٠): لا ربح ولا خسارة
        $this->dispose($asset, ['amount' => 900, 'received_in' => 'cash'])->assertSessionHasNoErrors();
        $this->dispose($asset, ['amount' => 900, 'received_in' => 'cash']);

        $this->assertSame(0.0, Ledger::account($this->business->id, 'fixed_assets')->balance());
        $this->assertSame(0.0, Ledger::account($this->business->id, 'accumulated_depreciation')->balance(), 'مجمَّعُ الإهلاك لم يخرج مرّةً واحدة');
        $this->assertSame(0.0, (float) Ledger::account($this->business->id, 'other_expenses')->balance());
        $this->assertSame(0.0, (float) Ledger::account($this->business->id, 'other_income')->balance());
        $this->assertSame(1, $this->disposals($this->business->id));
        $this->balanced($this->business->id);
    }

    public function test_another_shops_asset_is_untouched_and_unreachable(): void
    {
        $mine = $this->asset();
        $otherShop = $this->shop('متجر آخر', 'x@abaad.om');
        $other = $this->asset(User::where('business_id', $otherShop->id)->firstOrFail());

        $this->actingAs($this->owner);
        $this->dispose($other)->assertNotFound();
        $this->assertSame('نشط', $other->fresh()->status);
        $this->assertSame(0, $this->disposals($otherShop->id));

        $this->dispose($mine)->assertSessionHasNoErrors();
        $this->assertSame('نشط', $other->fresh()->status, 'استبعادُ أصلي مسّ أصلَ متجرٍ آخر');
        $this->assertSame(0, $this->disposals($otherShop->id));
        $this->assertSame(1, $this->disposals($this->business->id));
    }

    /**
     * السباقُ الحقيقيّ — PostgreSQL وحدها. طلبان من عمليّتين، كلٌّ تتمهّل داخل
     * المعاملة بعد القفل لتتقاطعا: يجب أن يُرحَّل قيدٌ واحد.
     */
    public function test_two_disposals_at_once_post_one_entry_on_postgres(): void
    {
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }

        $asset = $this->asset();
        $body = <<<'PHP'
// تتمهّل كلُّ يدٍ عند كتابة القيد (بعد أخذ القفل) فتقعان معًا
App\Models\JournalEntry::creating(function () { usleep(800000); });
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
try {
    app(App\Http\Controllers\Admin\Finance\FixedAssetController::class)->dispose(
        Illuminate\Http\Request::create('/x', 'POST', ['disposed_at' => date('Y-m-d'), 'amount' => 0]), $ids['asset']);
    echo 'ok';
} catch (Throwable $e) {
    echo 'err:'.get_class($e).':'.$e->getMessage();
}
PHP;

        $outs = $this->race($body, 2, ['owner' => $this->owner->id, 'asset' => $asset->id]);

        $this->assertSame(['ok', 'ok'], $outs, implode(' | ', $outs));
        $this->assertSame(1, $this->disposals($this->business->id), 'الطلبان المتزامنان رحّلا قيدَين');
        $this->assertSame('مستبعد', $asset->fresh()->status);
        $this->assertSame(0.0, Ledger::account($this->business->id, 'fixed_assets')->balance());
        $this->balanced($this->business->id);
    }

    /** @return list<string> */
    private function race(string $body, int $hands, array $ids): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'PATH' => getenv('PATH'), 'HOME' => sys_get_temp_dir(),
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_DEBUG' => 'false',
            'DB_CONNECTION' => 'pgsql', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array', 'SESSION_DRIVER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'LOG_CHANNEL' => 'null',
        ];

        $at = microtime(true) + 2.0;
        $runs = [];
        foreach (range(1, $hands) as $_) {
            $script = tempnam(sys_get_temp_dir(), 'dispose');
            file_put_contents($script, <<<PHP
<?php
[\$self, \$root, \$at, \$ids] = \$argv;
\$ids = json_decode(\$ids, true);
require \$root.'/vendor/autoload.php';
\$app = require \$root.'/bootstrap/app.php';
\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();
app()->setLocale('ar');
while (microtime(true) < (float) \$at) { usleep(200); }
{$body}
PHP);
            $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, json_encode($ids)],
                [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
            $this->assertIsResource($proc);
            $runs[] = [$proc, $pipes, $script];
        }

        $outs = [];
        foreach ($runs as [$proc, $pipes, $script]) {
            $out = trim(stream_get_contents($pipes[1]).stream_get_contents($pipes[2]));
            fclose($pipes[1]);
            fclose($pipes[2]);
            $code = proc_close($proc);
            @unlink($script);
            $this->assertSame(0, $code, 'سقطت عمليّة: '.$out);
            $outs[] = $out;
        }
        sort($outs);

        return $outs;
    }
}
