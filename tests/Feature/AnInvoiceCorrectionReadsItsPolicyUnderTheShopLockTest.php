<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoiceRevision;
use App\Models\JournalEntry;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * تصحيحُ الفاتورة واستبدالُها يقرآن سياستَهما تحت قفل المتجر — على PostgreSQL باتّصالين حقيقيّين.
 *
 * ═══ لمَ ═══
 *
 * إطفاءُ السياسة (`AccountingPolicies::set`) يأخذ قفلَ المتجر ثمّ يكتب. وتصحيحٌ سأل
 * «أمشغّلة؟» قبل ذلك القفل قد يمرّ بعد أن أطفأها صاحبُ النشاط: سألها مشغّلةً، ثمّ انتظر
 * القفلَ والإطفاءُ في يده، ثمّ كتب. فالسؤالُ الذي يُعتدّ به هو ما يقع بعد القفل.
 *
 * ═══ كيف ═══
 *
 * عمليّةُ PHP مستقلّة تمسك قفلَ المتجر وتُطفئ السياسةَ ثمّ تُثبت بعد ثانيةٍ ونصف —
 * كما يفعل `set`. والتصحيحُ والاستبدالُ يبدآن في أثنائها وقد قرآها مشغّلة: ينتظران،
 * ثمّ يُردّان بسبب الإطفاء، ولا يُكتب تعديلٌ ولا إشعارٌ ولا إلغاءٌ ولا قيد.
 * وSQLite لا تُبقي معاملتين مفتوحتين معًا، فيُتخطّى عليها.
 */
class AnInvoiceCorrectionReadsItsPolicyUnderTheShopLockTest extends TestCase
{
    use DatabaseTruncation, TurnsOnAccountingPolicies;

    private Business $shop;

    private User $owner;

    private Customer $ministry;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }

        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'ورود القفل والسياسة', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'policy@under-lock.test',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->ministry = Customer::create(['business_id' => $this->shop->id, 'name' => 'وزارة', 'phone' => '92222223', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);
        $this->turnOnPolicy($this->shop->id, CustomerInvoiceEdits::POLICY);
    }

    /** والتفريغُ يمحو بذورَ الهجرات — فتُبنى القاعدةُ من جديد لما بعده في القسم نفسِه */
    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }

        parent::tearDown();
    }

    private function issued(): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->ministry, ['issued_at' => now()->toDateString()], [
            ['description' => 'توريد زهور', 'quantity' => 10, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id)->fresh('items');
    }

    /**
     * يدُ صاحب النشاط في عمليّةٍ أخرى: تمسك قفلَ المتجر وتُطفئ السياسة، وتُثبت بعد `$hold` ثانية.
     *
     * @return array{0: resource, 1: array<int, resource>}
     */
    private function turningOff(float $hold = 1.5): array
    {
        $c = DB::connection()->getConfig();
        $dsn = sprintf('pgsql:host=%s;port=%s;dbname=%s', $c['host'], $c['port'] ?? 5432, $c['database']);
        $bid = (int) $this->shop->id;
        $code = sprintf(
            '$p = new PDO(%s, %s, %s); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);'
            .' $p->beginTransaction(); $p->query("SELECT id FROM businesses WHERE id = %d FOR UPDATE")->fetchAll();'
            .' $p->exec("UPDATE settings SET value = NULL WHERE business_id = %d AND key = %s");'
            .' fwrite(STDOUT, "locked\n"); fflush(STDOUT); usleep(%d); $p->commit();',
            var_export($dsn, true), var_export((string) $c['username'], true), var_export((string) ($c['password'] ?? ''), true),
            $bid, $bid, "'".AccountingPolicies::PREFIX.CustomerInvoiceEdits::POLICY."'", (int) ($hold * 1_000_000),
        );

        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
        $this->assertIsResource($proc);
        // ورسالةُ الفشل تُقرأ عند الفشل وحده: قراءةُ خطأ العمليّة تنتظر انتهاءها — فتُلغي السباقَ كلَّه
        if (fgets($pipes[1]) !== "locked\n") {
            $this->fail('لم تأخذ اليدُ الأخرى قفلَ المتجر: '.stream_get_contents($pipes[2]));
        }

        return [$proc, $pipes];
    }

    private function finish($proc, array $pipes): void
    {
        stream_get_contents($pipes[1]);
        $err = stream_get_contents($pipes[2]);
        proc_close($proc);
        $this->assertSame('', trim((string) $err), 'سقطت اليدُ الأخرى');
    }

    /** ما يكتبه تصحيحٌ أو استبدال — لا يتغيّر منه شيءٌ حين يُردّ */
    private function written(CustomerInvoice $invoice): array
    {
        return [
            'revisions' => CustomerInvoiceRevision::where('business_id', $this->shop->id)->count(),
            'notes' => CustomerCreditNote::where('business_id', $this->shop->id)->count(),
            'invoices' => CustomerInvoice::where('business_id', $this->shop->id)->count(),
            'status' => $invoice->fresh()->status,
            'total' => (string) $invoice->fresh()->total,
            'entries' => JournalEntry::where('business_id', $this->shop->id)->count(),
        ];
    }

    public function test_a_correction_asked_while_on_waits_for_the_turning_off_and_is_refused_by_it(): void
    {
        $invoice = $this->issued();
        $this->assertTrue(CustomerInvoiceEdits::on($this->shop->id), 'السياسةُ مطفأةٌ قبل السباق');
        $before = $this->written($invoice);

        [$proc, $pipes] = $this->turningOff();
        $t = microtime(true);
        try {
            CustomerInvoiceEdits::apply($invoice, [
                'expected_revision' => 0, 'edit_token' => 'under-lock-correction', 'customer_id' => $invoice->customer_id,
                'issued_at' => $invoice->issued_at->toDateString(), 'due_at' => optional($invoice->due_at)->toDateString(),
                'payment_terms_days' => $invoice->payment_terms_days, 'branch_id' => $invoice->branch_id,
                'reason' => 'الكمية خمس لا عشر', 'basis' => 'error',
                'items' => [['key' => 'i'.$invoice->items->first()->id, 'description' => 'توريد زهور', 'quantity' => 5, 'unit_price' => 10, 'discount' => 0, 'tax_rate' => 0]],
            ], $this->owner);
            $refused = null;
        } catch (RuntimeException $e) {
            $refused = $e->getMessage();
        }
        $waited = microtime(true) - $t;
        $this->finish($proc, $pipes);

        $this->assertGreaterThan(1.0, $waited, 'لم ينتظر التصحيحُ قفلَ المتجر');
        $this->assertSame(CustomerInvoiceEdits::offReason($this->shop->id), $refused, 'مرّ تصحيحٌ بعد إطفاء سياسته');
        $this->assertSame($before, $this->written($invoice));
    }

    public function test_a_replacement_asked_while_on_waits_for_the_turning_off_and_is_refused_by_it(): void
    {
        $invoice = $this->issued();
        $other = Customer::create(['business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222224', 'allow_credit_sales' => true]);
        $before = $this->written($invoice);

        [$proc, $pipes] = $this->turningOff();
        $t = microtime(true);
        try {
            CustomerInvoiceEdits::replace($invoice, $other, 'العميل الصحيح شركة', $this->owner);
            $refused = null;
        } catch (RuntimeException $e) {
            $refused = $e->getMessage();
        }
        $waited = microtime(true) - $t;
        $this->finish($proc, $pipes);

        $this->assertGreaterThan(1.0, $waited, 'لم ينتظر الاستبدالُ قفلَ المتجر');
        $this->assertSame(CustomerInvoiceEdits::offReason($this->shop->id), $refused, 'مرّ استبدالٌ بعد إطفاء سياسته');
        $this->assertSame($before, $this->written($invoice));
        $this->assertSame(CustomerInvoice::ISSUED, $invoice->fresh()->status);
    }
}
