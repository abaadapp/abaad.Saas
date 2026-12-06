<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Boutique;
use App\Models\BoutiqueClassification;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Books;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * تصنيفُ البوتيك واليدان معًا (PostgreSQL): حفظان للتصنيف، وبيعٌ أو فاتورةٌ تسابق إعادةَ التصنيف.
 *
 *   - حفظان معًا ← لا كتابةَ ضائعة، وصفٌّ لكلٍّ منهما في السجلّ، والنافذُ واحدٌ هو الأحدث، وعمودُ التصنيف وإجاباتُه يوافقانه.
 *   - بيعٌ أو فاتورةٌ تسابق إعادةَ التصنيف ← يُختم البندُ بتصنيفٍ واحدٍ كاملًا (القديم أو الجديد) وقيدُه في حسابه هو، لا مزيج.
 */
class TwoHandsOnABoutiquesClassificationTest extends TestCase
{
    use DatabaseTruncation, TurnsAccountingPoliciesOn;

    private const PERIOD = '2027-03';

    private Business $shop;

    private User $owner;

    private Boutique $lama;

    private Branch $branch;

    protected function boutiquesStartUnclassified(): bool
    {
        return true;
    }

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        Carbon::setTestNow('2027-03-01 10:00:00');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::SALE_ACCRUAL, true, '2027-03-01');
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES, true, '2027-03-01');
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::SALE_ACCRUAL, true, '2027-03-01');
        $this->actingAs($this->owner);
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
    private function hand(string $body, float $startAt): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_TIMEZONE' => (string) config('app.timezone'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'SESSION_DRIVER' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $code = sprintf(
            'require %s; $app = require %s; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();'
            .' App\Support\AccountingPolicies::fake(array_map(fn (array $e) => ["available" => true] + $e, App\Support\AccountingPolicies::REGISTRY));'
            .' Illuminate\Support\Carbon::setTestNow("2027-03-01 10:00:00"); Illuminate\Support\Facades\Auth::loginUsingId(%d);'
            .' while (microtime(true) < %F) { usleep(300); }'
            .' $out = "ok"; try { %s } catch (App\Exceptions\SettlementRefused $e) { $out = "refused"; } catch (Illuminate\Validation\ValidationException $e) { $out = "invalid"; } catch (RuntimeException $e) { $out = "runtime: ".$e->getMessage(); } catch (Throwable $e) { $out = get_class($e).": ".$e->getMessage(); }'
            .' echo json_encode($out);',
            var_export(base_path('vendor/autoload.php'), true), var_export(base_path('bootstrap/app.php'), true), $this->owner->id, $startAt, $body,
        );
        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc, 'تعذّر تشغيل اليد الأخرى');

        return [$proc, $pipes];
    }

    /**
     * @param  list<string>  $bodies
     * @return list<string>
     */
    private function hands(array $bodies): array
    {
        $start = microtime(true) + 1.2;
        $running = array_map(fn ($b) => $this->hand($b, $start), $bodies);
        $out = [];
        foreach ($running as [$proc, $pipes]) {
            $out[] = (string) json_decode(stream_get_contents($pipes[1]));
            $err = stream_get_contents($pipes[2]);
            proc_close($proc);
            $this->assertSame('', trim($err), 'يدٌ انهارت: '.$err);
        }

        return $out;
    }

    /** بيعةُ بوتيكٍ تُكتب وتُرحَّل في معاملةٍ واحدة — كما يفعل الصندوق (`PosController`) */
    private function saleBody(string $number, int $qty): string
    {
        return sprintf(
            'App\Support\Boutiques::class; Illuminate\Support\Facades\DB::transaction(function () {'
            .' $o = App\Models\Order::create(["business_id" => %1$d, "branch_id" => %2$d, "number" => "%3$s", "status" => "مكتمل", "is_held" => false, "payment_method" => "نقدي", "payment_status" => "مدفوع", "subtotal" => %5$F, "total" => %5$F, "ordered_at" => now(), "user_id" => %7$d]);'
            .' App\Models\OrderItem::create(["order_id" => $o->id, "product_id" => null, "name" => "عطر", "price" => 50, "quantity" => %4$d, "total" => %5$F, "boutique_id" => %6$d, "boutique_name" => "بوتيك لمى", "boutique_rate" => 20]);'
            .' App\Support\Books::recordSale($o->fresh(["items.addons"])); });',
            $this->shop->id, $this->branch->id, $number, $qty, 50 * $qty, $this->lama->id, $this->owner->id,
        );
    }

    /** البيعةُ نفسُها من هذه العمليّة — قبل أن تتسابق الأيدي */
    private function sellHere(string $number, int $qty): Order
    {
        DB::transaction(function () use ($number, $qty, &$order) {
            $order = Order::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'number' => $number, 'status' => 'مكتمل', 'is_held' => false, 'payment_method' => 'نقدي', 'payment_status' => 'مدفوع', 'subtotal' => 50 * $qty, 'total' => 50 * $qty, 'ordered_at' => now(), 'user_id' => $this->owner->id]);
            OrderItem::create(['order_id' => $order->id, 'product_id' => null, 'name' => 'عطر', 'price' => 50, 'quantity' => $qty, 'total' => 50 * $qty, 'boutique_id' => $this->lama->id, 'boutique_name' => 'بوتيك لمى', 'boutique_rate' => 20]);
            Books::recordSale($order->fresh(['items.addons']));
        });

        return $order;
    }

    private function settleBody(): string
    {
        return sprintf('App\Support\Boutiques::settle(App\Models\Business::find(%d), App\Models\Boutique::find(%d), "%s");', $this->shop->id, $this->lama->id, self::PERIOD);
    }

    private function debits(string $key): float
    {
        $id = Account::where('business_id', $this->shop->id)->where('system_key', $key)->value('id');

        return $id ? round((float) JournalLine::where('account_id', $id)->sum('debit'), 3) : 0.0;
    }

    private function balanced(): void
    {
        $this->assertEquals(0, round((float) DB::table('journal_lines')->selectRaw('SUM(debit) - SUM(credit) as d')->value('d'), 3));
    }

    private const AGENT = ['contract_ref' => 'ع 1', 'accrual_q1' => 'yes', 'accrual_q2' => 'yes', 'accrual_q3' => 'yes', 'accrual_q4' => 'yes', 'accrual_q5' => 'yes', 'accrual_q6' => 'yes', 'accrual_signoff_ref' => null];

    private const PRINCIPAL = ['contract_ref' => 'ع 1', 'accrual_q1' => 'yes', 'accrual_q2' => 'yes', 'accrual_q3' => 'yes', 'accrual_q4' => 'no', 'accrual_q5' => 'no', 'accrual_q6' => 'yes', 'accrual_signoff_ref' => 'اعتماد'];

    private function classifyBody(array $answers, string $reason): string
    {
        return sprintf('App\Models\Boutique::updateLocked(%d, %d, %s, %s);', $this->shop->id, $this->lama->id, var_export($answers, true), var_export($reason, true));
    }

    /** سطرُ فاتورةٍ بقيدٍ في الطرف الآخر — يُصدرها يدٌ أخرى */
    private function invoiceBody(int $productId, int $customerId): string
    {
        return sprintf(
            'App\Support\CustomerInvoices::issue(App\Support\CustomerInvoices::create(%1$d, App\Models\Customer::find(%2$d), ["branch_id" => %3$d], [["product_id" => %4$d, "description" => "عطر", "quantity" => 1, "unit_price" => 50.0]], %5$d), %5$d);',
            $this->shop->id, $customerId, $this->branch->id, $productId, $this->owner->id,
        );
    }

    private function accountOfEntry(?int $entryId): ?string
    {
        return $entryId === null ? null : JournalEntry::find($entryId)?->lines()->where('debit', '>', 0)->with('account')->first()?->account?->system_key;
    }

    public function test_two_classification_saves_at_once_lose_nothing_and_leave_one_current_class_equal_to_the_column(): void
    {
        // اليدُ الأولى تُبقي معاملتَها مفتوحةً بعد الحفظ؛ والثانيةُ تبدأ تحتها وتغيّر حقلًا واحدًا بنسختها: لو قرأت قبل أن تُحسم الأولى
        // كتبت صفَّها من إجاباتٍ قديمة فخالف أحدثُ صفٍّ عمودَ التصنيف — وبقفل الصفّ تقرأ ما كتبته الأولى
        $slowFirst = 'Illuminate\Support\Facades\DB::transaction(function () { '.$this->classifyBody(self::AGENT, 'أولى').' Illuminate\Support\Facades\DB::select("select pg_sleep(0.6)"); });';
        $secondField = 'usleep(200000); '.sprintf('App\Models\Boutique::updateLocked(%d, %d, ["accrual_signoff_ref" => "اعتماد"], "ثانية");', $this->shop->id, $this->lama->id);
        [$a, $b] = $this->hands([$slowFirst, $secondField]);
        $this->assertSame(['ok', 'ok'], [$a, $b]);

        $rows = BoutiqueClassification::where('boutique_id', $this->lama->id)->orderBy('id')->get();
        $this->assertCount(2, $rows, 'ضاعت كتابة أو تكرّرت');
        $this->assertSame(['أولى', 'ثانية'], $rows->pluck('reason')->all());

        $current = Boutique::find($this->lama->id);
        $latest = $rows->last();
        $this->assertSame('agent', $current->accrual_class, 'ضاعت إجاباتُ اليد الأولى');
        $this->assertSame($latest->accrual_class, $current->accrual_class, 'عمودُ التصنيف يخالف أحدثَ صفٍّ في سجلّه');
        $this->assertSame($latest->accrual_class, $current->classAt(), 'النافذُ ليس الأحدث');
        $this->assertEquals($current->only(Boutique::CLASSIFICATION_FIELDS), $latest->answers, 'إجاباتُ الصفّ تخالف أعمدةَ البوتيك: كتابةٌ من نسخةٍ قديمة');
    }

    public function test_two_full_rewrites_at_once_end_with_one_whole_answer_set(): void
    {
        [$a, $b] = $this->hands([$this->classifyBody(self::AGENT, 'أولى'), $this->classifyBody(self::PRINCIPAL, 'ثانية')]);
        $this->assertSame(['ok', 'ok'], [$a, $b]);
        $rows = BoutiqueClassification::where('boutique_id', $this->lama->id)->orderBy('id')->get();
        $this->assertCount(2, $rows);
        $current = Boutique::find($this->lama->id);
        $this->assertSame($rows->last()->accrual_class, $current->accrual_class);
        $this->assertEquals($current->only(Boutique::CLASSIFICATION_FIELDS), $rows->last()->answers);
    }

    public function test_a_sale_racing_a_reclassification_is_stamped_entirely_old_or_entirely_new(): void
    {
        $this->lama->update(self::AGENT);
        $this->assertSame('agent', $this->lama->fresh()->accrual_class);

        [$sale, $reclass] = $this->hands([$this->saleBody('ORD-R', 1), $this->classifyBody(self::PRINCIPAL, 'العقد الجديد')]);
        $this->assertSame(['ok', 'ok'], [$sale, $reclass]);

        $item = OrderItem::whereHas('order', fn ($q) => $q->where('number', 'ORD-R'))->sole();
        $this->assertContains($item->boutique_accrual_class, ['agent', 'principal']);
        $this->assertSame(['agent' => 'boutique_shares', 'principal' => 'consigned_cogs'][$item->boutique_accrual_class], $this->accountOfEntry($item->boutique_accrual_entry_id), 'قيدُ البند في غير حساب ختمه');
        $this->assertSame(40.0, (float) $item->boutique_accrued);
        $this->assertSame('principal', Boutique::find($this->lama->id)->accrual_class);
        $this->assertSame(40.0, round(Ledger::balance($this->shop->id, 'boutique_payable'), 3));
        $this->balanced();
    }

    public function test_an_invoice_racing_a_reclassification_is_stamped_entirely_old_or_entirely_new(): void
    {
        $this->lama->update(self::AGENT);
        $product = Product::create(['business_id' => $this->shop->id, 'name' => 'عطر', 'price' => 50, 'cost' => 0, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->lama->id]);
        $customer = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);

        [$invoice, $reclass] = $this->hands([$this->invoiceBody($product->id, $customer->id), $this->classifyBody(self::PRINCIPAL, 'العقد الجديد')]);
        $this->assertSame(['ok', 'ok'], [$invoice, $reclass]);

        $line = BoutiqueInvoiceLine::where('business_id', $this->shop->id)->sole();
        $this->assertContains($line->accrued_class, ['agent', 'principal']);
        $entry = JournalEntry::where('sourceable_type', BoutiqueInvoiceLine::class)->where('sourceable_id', $line->id)->sole();
        $this->assertSame(['agent' => 'boutique_shares', 'principal' => 'consigned_cogs'][$line->accrued_class], $this->accountOfEntry($entry->id));
        $this->assertSame(40.0, round(Ledger::balance($this->shop->id, 'boutique_payable'), 3));
        $this->balanced();
    }

    public function test_a_sheet_racing_an_accrual_of_the_same_classified_boutique_still_settles_once(): void
    {
        $this->lama->update(self::AGENT);
        $this->sellHere('ORD-1', 2);
        [$settle, $sale] = $this->hands([$this->settleBody(), $this->saleBody('ORD-2', 1)]);
        $this->assertSame('ok', $sale);
        $this->assertContains($settle, ['ok', 'refused']);
        if ((float) BoutiqueSettlement::sum('net') < 120.0) {
            Boutiques::settle($this->shop->fresh(), $this->lama, self::PERIOD);
        }
        $this->assertSame(120.0, round((float) BoutiqueSettlement::sum('net'), 3));
        $this->assertSame(120.0, $this->debits('boutique_shares'));
        $this->assertSame(0.0, $this->debits('other_expenses'));
        $this->assertSame(120.0, round(Ledger::balance($this->shop->id, 'boutique_payable'), 3));
        $this->balanced();
    }
}
