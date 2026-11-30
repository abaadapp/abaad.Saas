<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoiceRevision;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * تصحيحُ فاتورةٍ وإشعارٌ يدويٌّ عليها في اللحظة نفسِها — ينتهيان كلاهما.
 *
 * الترتيبُ الواحد للأقفال: المتجر ← الورقة ← العميل (`CustomerInvoices::lockInOrder`).
 * والتصحيحُ كان يمسك الورقةَ أوّلًا ثمّ يطلب المتجرَ لإشعاره، والإشعارُ اليدويّ يمسك
 * المتجرَ ثمّ يطلب الورقة (كتابتُه تطلب صفَّها بمفتاحها الأجنبيّ): ينتظر كلٌّ ما في
 * يد الآخر فتُسقط القاعدةُ أحدَهما (40P01) ويرى الموظّفُ خطأً لا سببَ له. والتصحيحُ
 * الآن يأخذ المتجرَ أوّلًا، فينتظر الثاني الأوّلَ ولا يتقاطعان.
 */
class ACorrectionAndANoteOnOneInvoiceAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation, TurnsOnAccountingPolicies;

    private Business $shop;

    private User $owner;

    private Customer $ministry;

    /**
     * والتفريغُ قبل الاختبار يمحو ما زرعته الهجراتُ نفسُها (الباقات والعقود وغيرها)،
     * وما بعده في القسم نفسِه يقرؤها ولا يُعيد الهجرة. فتُبنى القاعدةُ من جديد كما
     * تتركها `RefreshDatabase` — ثانيةٌ ونصف — فلا يسقط ما بعده بترتيب الملفّات.
     */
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

        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'ورود الأقفال', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'locks@correction.test',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->ministry = Customer::create(['business_id' => $this->shop->id, 'name' => 'وزارة', 'phone' => '92222222', 'allow_credit_sales' => true]);
        // التصحيحُ خلف سياسته: صفُّها في القاعدة تراه اليدان، وإتاحتُها في السجلّ تُقال في كلّ عمليّة
        $this->turnOnPolicy($this->shop->id, CustomerInvoiceEdits::POLICY);
    }

    /** عمليّةٌ مستقلّة: تُقلع التطبيق، وتنتظر اللحظة، ثمّ تُنفّذ `$body` — و`$ids` بين يديها */
    private function child(string $body): string
    {
        $script = tempnam(sys_get_temp_dir(), 'locks');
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

        return $script;
    }

    /** @return array<int, string> */
    private function race(array $bodies, array $ids): array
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
        foreach ($bodies as $body) {
            $script = $this->child($body);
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

        return $outs;
    }

    public function test_a_correction_and_a_manual_credit_note_crossing_their_locks_both_finish(): void
    {
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->ministry, ['issued_at' => now()->toDateString()], [
            ['description' => 'توريد زهور', 'quantity' => 10, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id)->fresh('items');

        $correct = <<<'PHP'
// يدُ التصحيح تمسك ما تمسكه ثمّ تتمهّل قبل أن تكتب تعديلَها وتطلب إشعارَها
App\Models\CustomerInvoiceRevision::creating(function () { usleep(1000000); });
// وهذه عمليّةٌ مستقلّة لا ترث سجلَّ الاختبار البديل: تُتاح فيها السياسةُ كما أُتيحت فيه
$policies = App\Support\AccountingPolicies::registry();
$policies[App\Support\CustomerInvoiceEdits::POLICY]['available'] = true;
App\Support\AccountingPolicies::fake($policies);
$invoice = App\Models\CustomerInvoice::findOrFail($ids['invoice']);
try {
    App\Support\CustomerInvoiceEdits::apply($invoice, [
        'expected_revision' => 0, 'edit_token' => 'race-correction', 'customer_id' => $invoice->customer_id,
        'issued_at' => $invoice->issued_at->toDateString(), 'due_at' => optional($invoice->due_at)->toDateString(),
        'payment_terms_days' => $invoice->payment_terms_days, 'branch_id' => $invoice->branch_id,
        'reason' => 'الكمية خمس لا عشر', 'basis' => 'error',
        'items' => [['key' => $ids['key'], 'description' => 'توريد زهور', 'quantity' => 5, 'unit_price' => 10, 'discount' => 0, 'tax_rate' => 0]],
    ], App\Models\User::findOrFail($ids['owner']));
    echo 'corrected';
} catch (Illuminate\Database\QueryException $e) {
    echo 'lock-error:'.$e->getCode();
}
PHP;
        $credit = <<<'PHP'
// يدُ الإشعار تبدأ وقد أمسك التصحيحُ ما يمسكه — ثمّ تمسك المتجرَ وتتمهّل قبل أن تكتب
usleep(250000);
App\Models\Business::retrieved(function () { usleep(1000000); });
try {
    App\Support\CustomerInvoices::creditNote(App\Models\CustomerInvoice::findOrFail($ids['invoice']), 30, 0, 'خصم متفق عليه', $ids['owner'], basis: 'discount');
    echo 'credited';
} catch (Illuminate\Database\QueryException $e) {
    echo 'lock-error:'.$e->getCode();
}
PHP;

        $outs = $this->race([$correct, $credit], [
            'invoice' => $invoice->id, 'owner' => $this->owner->id, 'key' => 'i'.$invoice->items->first()->id,
        ]);

        $this->assertSame(['corrected', 'credited'], $outs, 'تقاطعُ الأقفال أسقط إحدى اليدين');
        $this->assertSame(1, CustomerInvoiceRevision::where('customer_invoice_id', $invoice->id)->count());
        $this->assertSame(2, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count());
        $this->assertEqualsWithDelta(20.0, (float) $invoice->fresh()->effectiveTotal(), 0.0005);
    }
}
