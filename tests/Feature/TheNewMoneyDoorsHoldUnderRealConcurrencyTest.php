<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\CustomerPayment;
use App\Models\Expense;
use App\Models\JobTitle;
use App\Models\JournalEntry;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Bank;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\SaudPurchases;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * أبوابُ المال الجديدة في PR #383 تحت تزامنٍ حقيقيّ — عمليّاتٌ مستقلّة، كلٌّ باتصالها بالقاعدة.
 *
 * التحصيلُ وصفُّه في «الحركة الماليّة»، وأمرُ الاستدراك، وسدادُ سند المورّد لمتجر سعود وعكسُه،
 * ومرآةُ الرواتب في المصروفات. كلُّ اختبارٍ يُطلق عمليّتين (أو أكثر) في اللحظة نفسها، ويُمسك
 * الطرفُ الأوّل قفلَه برهةً (`usleep` في حدث نموذج) فيصل الثاني والأوّلُ لم يُثبَّت بعد. ثمّ يُقرأ
 * الدفترُ: قيدٌ واحد، صفٌّ واحد، مبلغٌ واحد — ولا عمليّةَ سقطت بخطأٍ غير متوقَّع (ومنه deadlock).
 *
 * على PostgreSQL وحدها: SQLite لا تُبقي معاملتين مفتوحتين معًا. ولا `RefreshDatabase`: معاملتُها
 * تُخفي الصفوفَ عن العمليّات، فتُودَع وتُكنَس بعده. والنمطُ نمطُ `TwoHandsOnOneCustomersPointsAtOnceTest`.
 */
class TheNewMoneyDoorsHoldUnderRealConcurrencyTest extends TestCase
{
    use DatabaseTruncation;

    private Business $shop;

    private User $owner;

    private Customer $customer;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }

        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'أبواب المال', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        JobTitle::create(['business_id' => $this->shop->id, 'name' => 'مدير', 'role' => 'admin']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race@money383.test',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->customer = Customer::create([
            'business_id' => $this->shop->id, 'name' => 'شركة', 'language' => 'ar', 'allow_credit_sales' => true,
        ]);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    /* ═══════════════════════ العُدّة ═══════════════════════ */

    /** عمليّةٌ مستقلّة: تُقلع التطبيق، وتنتظر اللحظة، ثمّ تُنفّذ `$body` — و`$ids` بين يديها */
    private function child(string $body): string
    {
        $script = tempnam(sys_get_temp_dir(), 'money383');
        file_put_contents($script, <<<PHP
<?php
[\$self, \$root, \$at, \$ids] = \$argv;
\$ids = json_decode(\$ids, true);
require \$root.'/vendor/autoload.php';
\$app = require \$root.'/bootstrap/app.php';
\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();
app()->setLocale('ar');
config(['storefront.saud_purchases_expense_link_businesses' => [(int) \$ids['shop']]]);
while (microtime(true) < (float) \$at) { usleep(200); }
{$body}
PHP);

        return $script;
    }

    /**
     * يُشغّل العمليّاتِ معًا. عمليّةٌ تسقط بخطأٍ غير متوقَّع (ومنه deadlock) تُسقط الاختبار بنصّها.
     *
     * @return list<string>
     */
    private function race(array $bodies, array $ids): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'PATH' => getenv('PATH'), 'HOME' => sys_get_temp_dir(),
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_DEBUG' => 'false',
            'DB_CONNECTION' => 'pgsql', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            // وكلُّ عمليّةٍ بكاشها وحدَها: لا يحمي التكرارَ إلّا ما في القاعدة
            'CACHE_STORE' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array', 'SESSION_DRIVER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'LOG_CHANNEL' => 'null',
        ];

        $ids += ['shop' => $this->shop->id, 'owner' => $this->owner->id, 'customer' => $this->customer->id];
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

    /** فاتورةُ عميلٍ يدويّة صادرة بمبلغها */
    private function invoice(float $total = 25.0): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->customer, [
            'issued_at' => now()->toDateString(),
        ], [['description' => 'خدمة', 'quantity' => 1, 'unit_price' => $total]], $this->owner->id), $this->owner->id)->fresh();
    }

    /** @return list<array{0: float, 1: int}> صفوفُ التحصيل: مبلغُها ودفعتُها */
    private function collectionRows(): array
    {
        return Transaction::where('business_id', $this->shop->id)->where('kind', Transaction::CUSTOMER_COLLECTION)
            ->orderBy('id')->get(['amount', 'customer_payment_id'])
            ->map(fn ($r) => [round((float) $r->amount, 3), (int) $r->customer_payment_id])->all();
    }

    private function cash(): float
    {
        return round(Ledger::balance($this->shop->id, 'cash'), 3) + 0.0;
    }

    /** يُحصّل في العمليّة كما تُحصّل الشاشة (`exact`): `ok` بما كُتب، أو `refused` بسببه — وغيرُ ذلك يُسقطها */
    private const COLLECT = <<<'PHP'
App\Models\CustomerPayment::created(function () { usleep(800000); });
try {
    $p = App\Support\CustomerPayments::record((int) $ids['shop'], App\Models\Customer::findOrFail($ids['customer']), %s,
        ['method' => 'نقدي'], [(int) $ids['invoice'] => %s], (int) $ids['owner'], %s, exact: true);
    echo 'ok:'.$p->id;
} catch (RuntimeException $e) {
    echo 'refused';
}
PHP;

    /* ═══════════════════════ ١ · تحصيلُ فاتورة العميل ═══════════════════════ */

    /** المحاولةُ نفسُها (المفتاح نفسُه) من نافذتين معًا: تحصيلٌ واحد، وصفُّ دخلٍ واحد، وقيدٌ واحد */
    public function test_one_collection_sent_twice_at_once_is_written_and_moves_cash_once(): void
    {
        $invoice = $this->invoice();
        $body = sprintf(self::COLLECT, '25', '25', "'K-383-SAME'");

        $outs = $this->race([$body, $body], ['invoice' => $invoice->id]);

        $payment = CustomerPayment::where('business_id', $this->shop->id)->sole();
        $this->assertSame(['ok:'.$payment->id, 'ok:'.$payment->id], $outs, 'الثانيةُ تُجاب بالتحصيل الأوّل');
        $this->assertSame([[25.0, $payment->id]], $this->collectionRows());
        $this->assertSame(1, JournalEntry::where('sourceable_type', CustomerPayment::class)->where('sourceable_id', $payment->id)->count());
        $this->assertSame(25.0, $this->cash());
        $this->assertSame(0.0, $invoice->fresh()->outstanding());
    }

    /** محاولتان مختلفتان، كلٌّ بالمستحقّ كلِّه، معًا: تمرّ واحدة وتُردّ الأخرى — لا تحصيلَ فوق الفاتورة */
    public function test_two_full_collections_at_once_never_collect_past_the_invoice(): void
    {
        $invoice = $this->invoice();

        $outs = $this->race([
            sprintf(self::COLLECT, '25', '25', "'K-383-A'"),
            sprintf(self::COLLECT, '25', '25', "'K-383-B'"),
        ], ['invoice' => $invoice->id]);

        sort($outs);
        $payment = CustomerPayment::where('business_id', $this->shop->id)->sole();
        $this->assertSame(['ok:'.$payment->id, 'refused'], $outs);
        $this->assertSame([[25.0, $payment->id]], $this->collectionRows());
        $this->assertSame(25.0, $this->cash());
        $this->assertSame(0.0, $invoice->fresh()->outstanding());
    }

    /**
     * صفُّ التحصيل يُكتب من عمليّتين معًا (صرفُ شيكٍ مع الاستدراك): صفٌّ واحد، والثانيةُ تعود به
     * ولا تسقط. كان الإدراجُ بلا نقطة حفظ: الفهرسُ الفريد يُبطل معاملةَ الثانية كلَّها.
     */
    public function test_the_collection_row_written_from_two_processes_at_once_is_one_row(): void
    {
        $invoice = $this->invoice();
        $payment = CustomerPayments::record($this->shop->id, $this->customer, 25, ['method' => 'نقدي'], [$invoice->id => 25], $this->owner->id, 'K-383-ROW');
        Transaction::where('customer_payment_id', $payment->id)->forceDelete();
        $this->assertSame([], $this->collectionRows());

        $body = <<<'PHP'
App\Models\Transaction::creating(function () { usleep(800000); });
DB::transaction(function () use ($ids) {
    $row = App\Support\CollectionRows::record(App\Models\CustomerPayment::findOrFail($ids['payment']));
    echo 'row:'.($row?->id ?? 'none');
});
PHP;
        $outs = $this->race([$body, $body], ['payment' => $payment->id]);

        $rows = Transaction::where('customer_payment_id', $payment->id)->pluck('id')->all();
        $this->assertCount(1, $rows);
        $this->assertSame(['row:'.$rows[0], 'row:'.$rows[0]], $outs);
    }

    /** أمرُ الاستدراك بالكتابة مرّتين معًا (تشغيلٌ يدويٌّ فوق آخر): صفٌّ واحدٌ لكلّ تحصيل، ولا تحصيلَ مكتوبٌ يُمسّ */
    public function test_the_backfill_run_twice_at_once_writes_each_row_once(): void
    {
        $a = $this->invoice(25);
        $b = $this->invoice(40);
        $pa = CustomerPayments::record($this->shop->id, $this->customer, 25, ['method' => 'نقدي'], [$a->id => 25], $this->owner->id, 'K-383-BF1');
        $pb = CustomerPayments::record($this->shop->id, $this->customer, 50, ['method' => 'نقدي'], [$b->id => 50], $this->owner->id, 'K-383-BF2', exact: true, leaveExcess: true);
        Transaction::where('kind', Transaction::CUSTOMER_COLLECTION)->forceDelete();
        $entries = JournalEntry::count();
        $payments = CustomerPayment::count();

        $body = <<<'PHP'
App\Models\Transaction::creating(function () { usleep(500000); });
$code = Illuminate\Support\Facades\Artisan::call('finance:backfill-collections', ['--business' => (string) $ids['shop'], '--apply' => true]);
echo 'exit:'.$code;
PHP;
        $outs = $this->race([$body, $body], []);

        $this->assertSame(['exit:0', 'exit:0'], $outs);
        // والزائدُ (عشرة) رصيدٌ للعميل لا دخل: صفُّ الدفعة الثانية بحصّتها أربعون
        $this->assertSame([[25.0, $pa->id], [40.0, $pb->id]], $this->collectionRows());
        $this->assertSame($entries, JournalEntry::count(), 'الاستدراكُ لا يكتب قيدًا');
        $this->assertSame($payments, CustomerPayment::count());
    }

    /* ═══════════════════════ ٢ · سدادُ سند المورّد (متجر سعود) ═══════════════════════ */

    /** @return array{0: SupplierInvoice, 1: BankAccount} سندٌ معتمَدٌ آجلٌ بثلاثمئة، وبنكٌ له ورقتُه */
    private function supplierInvoice(): array
    {
        config(['storefront.saud_purchases_expense_link_businesses' => [$this->shop->id]]);
        $this->post(route('admin.finance.banks.store'), [
            'bank_name' => 'بنك ظفار', 'opening_balance' => 1000, 'opening_date' => now()->subMonth()->toDateString(),
        ])->assertSessionHasNoErrors();
        $bank = BankAccount::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد الخليج']);
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $supplier->id, 'supplier_ref' => 'S-383', 'issued_at' => now()->toDateString(),
            'subtotal' => 300, 'tax' => 0,
        ])->assertSessionHasNoErrors();
        $invoice = SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), [
            'pay_now' => 0, 'pay_from' => 'bank', 'bank_account_id' => $bank->id,
        ])->assertSessionHasNoErrors();

        return [$invoice->fresh(), $bank];
    }

    private function bankBalance(BankAccount $bank): float
    {
        return round(Bank::leaf($this->shop->id, $bank->id)->balance(), 3);
    }

    /** @return list<float> صفوفُ سداد المورّد في الحركة */
    private function supplierRows(): array
    {
        return Transaction::where('business_id', $this->shop->id)->where('kind', Transaction::SUPPLIER_PAYMENT)
            ->orderBy('id')->pluck('amount')->map(fn ($a) => round((float) $a, 3))->all();
    }

    private const PAY = <<<'PHP'
App\Models\JournalEntry::created(function () { usleep(800000); });
try {
    $e = App\Support\SaudPurchases::pay(App\Models\SupplierInvoice::findOrFail($ids['invoice']), %s, now(), 'bank',
        (int) $ids['bank'], App\Models\User::findOrFail($ids['owner']), %s, $replayed);
    echo ($replayed ? 'replay:' : 'new:').$e->id;
} catch (RuntimeException $e) {
    echo 'refused';
}
PHP;

    /** المحاولةُ نفسُها من نافذتين معًا، وكلُّ عمليّةٍ بكاشها: قيدٌ واحد، وصفٌّ واحد، ويخرج من البنك مرّة */
    public function test_one_supplier_payment_sent_twice_at_once_leaves_the_bank_once(): void
    {
        [$invoice, $bank] = $this->supplierInvoice();
        $before = $this->bankBalance($bank);
        $body = sprintf(self::PAY, '100', "'SP-383-SAME'");

        $outs = $this->race([$body, $body], ['invoice' => $invoice->id, 'bank' => $bank->id]);

        $entry = JournalEntry::where('sourceable_type', SupplierInvoice::class)->where('sourceable_id', $invoice->id)
            ->where('source', SaudPurchases::PAYMENT_SOURCE)->sole();
        sort($outs);
        $this->assertSame(['new:'.$entry->id, 'replay:'.$entry->id], $outs);
        $this->assertSame([100.0], $this->supplierRows());
        $this->assertSame(round($before - 100, 3), $this->bankBalance($bank));
        $this->assertSame(100.0, round((float) $invoice->fresh()->paid, 3));
    }

    /** محاولتان مختلفتان بالمستحقّ كلِّه معًا: تمرّ واحدة وتُردّ الأخرى — لا سدادَ فوق السند */
    public function test_two_full_supplier_payments_at_once_never_pay_past_the_invoice(): void
    {
        [$invoice, $bank] = $this->supplierInvoice();
        $before = $this->bankBalance($bank);

        $outs = $this->race([sprintf(self::PAY, '300', "'SP-383-A'"), sprintf(self::PAY, '300', "'SP-383-B'")],
            ['invoice' => $invoice->id, 'bank' => $bank->id]);

        sort($outs);
        $this->assertSame('refused', $outs[1]);
        $this->assertStringStartsWith('new:', $outs[0]);
        $this->assertSame([300.0], $this->supplierRows());
        $this->assertSame(round($before - 300, 3), $this->bankBalance($bank));
        $this->assertSame(0.0, $invoice->fresh()->outstanding());
    }

    /**
     * سدادٌ وكاتبٌ يمسك المتجرَ ثمّ السندَ — معًا: ينتهيان كلاهما.
     *
     * كان السدادُ يقفل السندَ أوّلًا ثمّ يطلب `Ledger::post` المتجر؛ والآخرُ يقفل المتجرَ ثمّ يطلب
     * السند — فيتقاطعان (deadlock 40P01) وتسقط إحداهما. الترتيبُ الواحد: متجرٌ ثمّ مستند.
     */
    public function test_a_supplier_payment_and_a_writer_holding_the_shop_both_finish(): void
    {
        [$invoice, $bank] = $this->supplierInvoice();

        $pay = <<<'PHP'
App\Models\SupplierInvoice::retrieved(function () { usleep(600000); });
$e = App\Support\SaudPurchases::pay(App\Models\SupplierInvoice::findOrFail($ids['invoice']), 50, now(), 'bank',
    (int) $ids['bank'], App\Models\User::findOrFail($ids['owner']), 'SP-383-CROSS');
echo 'paid';
PHP;
        $writer = <<<'PHP'
usleep(150000);
DB::transaction(function () use ($ids) {
    App\Models\Business::whereKey($ids['shop'])->lockForUpdate()->first();
    usleep(900000);
    App\Models\SupplierInvoice::whereKey($ids['invoice'])->lockForUpdate()->first();
});
echo 'wrote';
PHP;
        $outs = $this->race([$pay, $writer], ['invoice' => $invoice->id, 'bank' => $bank->id]);

        $this->assertSame(['paid', 'wrote'], $outs);
        $this->assertSame([50.0], $this->supplierRows());
    }

    /** عكسُ الدفعة نفسِها من نافذتين معًا: عكسٌ واحد، ويعود المالُ إلى البنك مرّة */
    public function test_one_supplier_payment_reversed_twice_at_once_comes_back_once(): void
    {
        [$invoice, $bank] = $this->supplierInvoice();
        $before = $this->bankBalance($bank);
        $entry = SaudPurchases::pay($invoice, 120, now(), 'bank', $bank->id, $this->owner, 'SP-383-REV');
        $this->assertSame(round($before - 120, 3), $this->bankBalance($bank));

        $body = <<<'PHP'
App\Models\JournalEntry::created(function () { usleep(800000); });
try {
    App\Support\SaudPurchases::reversePayment(App\Models\SupplierInvoice::findOrFail($ids['invoice']), (int) $ids['entry'], 'خطأ إدخال', App\Models\User::findOrFail($ids['owner']));
    echo 'reversed';
} catch (RuntimeException $e) {
    echo 'refused';
}
PHP;
        $outs = $this->race([$body, $body], ['invoice' => $invoice->id, 'entry' => $entry->id, 'bank' => $bank->id]);

        sort($outs);
        $this->assertSame(['refused', 'reversed'], $outs);
        $this->assertSame(1, JournalEntry::where('reverses_id', $entry->id)->count());
        $this->assertSame($before, $this->bankBalance($bank));
        $this->assertSame(0.0, round((float) $invoice->fresh()->paid, 3));
        // وصفُّ الحركة يخرج من المجموع (`notCancelled`) ولا يُحذف — يبقى مقروءًا بتاريخه
        $this->assertSame([120.0], $this->supplierRows());
        $this->assertSame(0, Transaction::where('business_id', $this->shop->id)->where('kind', Transaction::SUPPLIER_PAYMENT)->notCancelled()->count());
    }

    /* ═══════════════════════ ٣ · مرآةُ الرواتب ═══════════════════════ */

    /** الأمرُ المجدولُ وتشغيلٌ يدويٌّ له في اللحظة نفسها: صفُّ مصروفٍ واحدٌ لكلّ موظّفٍ في الشهر، ولا قيد */
    public function test_two_payroll_syncs_at_once_write_one_expense_per_employee(): void
    {
        foreach (['سارة' => 400, 'مريم' => 350] as $name => $basic) {
            User::create(['business_id' => $this->shop->id, 'name' => $name, 'password' => bcrypt('x'), 'role' => 'cashier',
                'status' => 'نشط', 'basic_salary' => $basic, 'allowances' => 0, 'email' => $basic.'@pay383.test']);
        }
        $entries = JournalEntry::count();

        $body = <<<'PHP'
App\Models\Expense::creating(function () { usleep(500000); });
$code = Illuminate\Support\Facades\Artisan::call('payroll:accrue-expenses');
echo 'exit:'.$code;
PHP;
        $outs = $this->race([$body, $body], []);

        $this->assertSame(['exit:0', 'exit:0'], $outs);
        $rows = Expense::where('business_id', $this->shop->id)->whereNotNull('payroll_key')->orderBy('amount')->pluck('amount')
            ->map(fn ($a) => round((float) $a, 3))->all();
        $this->assertSame([350.0, 400.0], $rows, 'صفٌّ واحدٌ لكلّ موظّفٍ في الشهر');
        $this->assertSame($entries, JournalEntry::count(), 'مرآةُ الرواتب لا تكتب قيدًا');
    }
}
