<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * إشعارُ الدائن بالرمز نفسِه من يدين في اللحظة نفسها — يُكتب مرّةً واحدة.
 *
 * الذاكرةُ المؤقّتة هنا لكلّ عمليّةٍ وحدها (`CACHE_STORE=array`): قفلُ النموذج لا يجمع اليدين،
 * كخادمين لا يتشاركان ذاكرةً. فما يجمعهما قفلُ المتجر والرمزُ على الإشعار وفهرسُه الفريد.
 *
 * السباقُ الحقيقيّ — PostgreSQL وحدها (يُتخطّى على SQLite). النتيجةُ الصحيحة على SQLite في
 * `ACreditNoteIsWrittenOnceByItsFormKeyTest`.
 */
class TheSameCreditNoteSentAtOnceOnPostgresIsWrittenOnceTest extends TestCase
{
    use DatabaseTruncation;

    private Business $business;

    private User $owner;

    private CustomerInvoice $invoice;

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

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }

        $this->business = Business::create(['name' => 'متجر الإشعار', 'type' => 'عام', 'status' => 'نشط']);
        $bid = (int) $this->business->id;
        Currency::create(['business_id' => $bid, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($bid);
        $branch = Branch::create(['business_id' => $bid, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $bid, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $bid, 'name' => 'المالك', 'email' => 'cn-race@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $customer = Customer::create(['business_id' => $bid, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);

        $draft = CustomerInvoices::create($bid, $customer, ['branch_id' => $branch->id], [
            ['description' => 'توريد', 'quantity' => 1, 'unit_price' => 40],
        ], $this->owner->id);
        $this->invoice = CustomerInvoices::issue($draft, $this->owner->id);
    }

    public function test_two_hands_with_one_key_write_one_note_and_one_entry_on_postgres(): void
    {
        $body = <<<'PHP'
// تتمهّل كلُّ يدٍ عند كتابة الإشعار (بعد أخذ القفل) فتقعان معًا
App\Models\CustomerCreditNote::creating(function () { usleep(800000); });
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
try {
    $invoice = App\Models\CustomerInvoice::findOrFail($ids['invoice']);
    $fp = App\Support\CustomerInvoices::creditNoteFingerprint((int) $invoice->business_id, (int) $invoice->id, ['amount' => 10, 'basis' => 'error']);
    $note = App\Support\CustomerInvoices::creditNote($invoice, 10, 0, 'تصحيح', $ids['owner'], basis: 'error', requestKey: 'race-key', requestFingerprint: $fp);
    echo 'ok:'.$note->id;
} catch (Throwable $e) {
    echo 'err:'.get_class($e).':'.$e->getMessage();
}
PHP;

        $outs = $this->race($body, 2, ['owner' => $this->owner->id, 'invoice' => $this->invoice->id]);

        $id = (int) CustomerCreditNote::where('business_id', $this->business->id)->value('id');
        $this->assertSame(['ok:'.$id, 'ok:'.$id], $outs, implode(' | ', $outs));
        $this->assertSame(1, CustomerCreditNote::where('business_id', $this->business->id)->count(), 'اليدان كتبتا إشعارين');
        $this->assertSame(1, DB::table('journal_entries')->where('business_id', $this->business->id)->where('sourceable_type', CustomerCreditNote::class)->count(), 'قيدان لإشعارٍ واحد');
        $this->assertSame(30.0, $this->invoice->fresh()->amountLeft());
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
            $script = tempnam(sys_get_temp_dir(), 'cnrace');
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
