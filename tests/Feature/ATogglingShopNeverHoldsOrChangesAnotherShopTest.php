<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * متجرٌ يشغّل سياساته أو يطفئها لا يُمسك متجرًا آخر ولا يغيّره — على PostgreSQL باتّصالين حقيقيّين
 * (موجز المالك 2026-12-01 الثاني، البند 4).
 *
 * ═══ كيف ═══
 *
 * تغييرُ السياسة (`AccountingPolicies::set`) يأخذ قفلَ صفّ متجره ثمّ يكتب صفوفَ سياساته. فيدٌ
 * في عمليّةٍ أخرى تفعل ذلك بالمتجر الأوّل — كلُّ مفاتيح السجلّ، تشغيلًا ثمّ إطفاءً — وتُمسك
 * القفلَ ثانيةً ونصفًا. وفي أثنائها يُصدر المتجرُ الثاني فاتورةً ويكتب عليها إشعارًا دائنًا
 * بأبوابه نفسِها (وكلٌّ منهما يأخذ قفلَ متجره):
 *
 *   - لا ينتظر الثاني الأوّلَ: ينتهي قبل أن يُفلت الأوّلُ قفلَه؛
 *   - ويكتب ما يكتبه توأمُه الذي عمل والأوّلُ ساكن — الفاتورةُ والإشعارُ وسطورُ القيود
 *     والذمّة بالبيسة — ولا صفَّ سياسةٍ في إعداداته؛
 *   - ويُثبت الأوّلُ تغييرَه بعد ذلك كما أراد.
 *
 * وSQLite لا تُبقي معاملتين مفتوحتين معًا، فيُتخطّى عليها.
 */
class ATogglingShopNeverHoldsOrChangesAnotherShopTest extends TestCase
{
    use DatabaseTruncation, TurnsOnAccountingPolicies;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        app()->setLocale('ar');
    }

    /** والتفريغُ يمحو بذورَ الهجرات — فتُبنى القاعدةُ من جديد لما بعده في القسم نفسِه */
    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }

        parent::tearDown();
    }

    /** @return array{0: Business, 1: User, 2: Customer} */
    private function shop(string $email): array
    {
        $shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $hotel = Customer::create(['business_id' => $shop->id, 'name' => 'فندق', 'language' => 'ar']);

        return [$shop, $owner, $hotel];
    }

    /**
     * يدُ صاحب المتجر الأوّل في عمليّةٍ أخرى: تمسك قفلَ متجره، وتكتب كلَّ مفاتيح السجلّ
     * مشغّلةً ثمّ مطفأة، وتُثبت بعد `$hold` ثانية.
     *
     * @return array{0: resource, 1: array<int, resource>}
     */
    private function toggling(int $bid, array $keys, float $hold): array
    {
        $c = DB::connection()->getConfig();
        $dsn = sprintf('pgsql:host=%s;port=%s;dbname=%s', $c['host'], $c['port'] ?? 5432, $c['database']);
        $writes = '';
        foreach ($keys as $key) {
            $k = var_export(AccountingPolicies::PREFIX.$key, true);
            $writes .= sprintf(
                ' $p->prepare("INSERT INTO settings (business_id, key, value, created_at, updated_at) VALUES (?, ?, ?, now(), now())")->execute([%d, %s, date("c")]);'
                .' $p->prepare("UPDATE settings SET value = NULL WHERE business_id = ? AND key = ?")->execute([%d, %s]);',
                $bid, $k, $bid, $k,
            );
        }
        $code = sprintf(
            '$p = new PDO(%s, %s, %s); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);'
            .' $p->beginTransaction(); $p->query("SELECT id FROM businesses WHERE id = %d FOR UPDATE")->fetchAll();%s'
            .' fwrite(STDOUT, "locked\n"); fflush(STDOUT); usleep(%d); $p->commit();',
            var_export($dsn, true), var_export((string) $c['username'], true), var_export((string) ($c['password'] ?? ''), true),
            $bid, $writes, (int) ($hold * 1_000_000),
        );

        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
        $this->assertIsResource($proc);
        if (fgets($pipes[1]) !== "locked\n") {
            $this->fail('لم تأخذ اليدُ الأخرى قفلَ متجرها: '.stream_get_contents($pipes[2]));
        }

        return [$proc, $pipes];
    }

    /** ما يكتبه متجرٌ بفاتورته وإشعارها — بالبيسة، بلا أرقامٍ تعريفيّة */
    private function figures(Business $shop, CustomerInvoice $invoice, CustomerCreditNote $note): array
    {
        return [
            'invoice' => [$invoice->number, $invoice->status, (float) $invoice->total, round($invoice->outstanding(), 3)],
            'note' => [$note->number, (float) $note->amount, (float) $note->tax_amount, $note->basis],
            'lines' => DB::table('journal_lines')->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
                ->where('accounts.business_id', $shop->id)
                ->orderBy('accounts.system_key')->orderBy('journal_lines.debit')->orderBy('journal_lines.credit')
                ->get(['accounts.system_key', 'journal_lines.debit', 'journal_lines.credit'])
                ->map(fn ($l) => [$l->system_key, round((float) $l->debit, 3), round((float) $l->credit, 3)])->all(),
            'policy_rows' => DB::table('settings')->where('business_id', $shop->id)->where('key', 'like', AccountingPolicies::PREFIX.'%')->count(),
        ];
    }

    /** فاتورةٌ يدويّةٌ بـ80 تصدر، وعليها إشعارٌ دائنٌ بـ10 */
    private function issueAndNote(array $shop): array
    {
        [$business, $owner, $hotel] = $shop;
        $draft = CustomerInvoices::create($business->id, $hotel, ['issued_at' => now()->toDateString()], [['description' => 'تنسيق قاعة', 'quantity' => 2, 'unit_price' => 40]], $owner->id);
        $invoice = CustomerInvoices::issue($draft, $owner->id)->fresh();
        $note = CustomerInvoices::creditNote($invoice, 10, 0, 'خصم', $owner->id, basis: CustomerCreditNote::DISCOUNT);

        return [$invoice->fresh(), $note->fresh()];
    }

    public function test_a_shop_issuing_and_noting_while_another_toggles_every_policy_neither_waits_nor_changes(): void
    {
        $keys = array_keys(AccountingPolicies::registry());
        $this->assertNotSame([], $keys);
        $this->turnOnPolicy([], ...$keys);

        // التوأمُ أوّلًا — والأوّلُ ساكن
        $twin = $this->shop('twin@race.om');
        [$twinInvoice, $twinNote] = $this->issueAndNote($twin);
        $expected = $this->figures($twin[0], $twinInvoice, $twinNote);

        [$toggler] = $this->shop('toggler@race.om');
        $other = $this->shop('other@race.om');

        [$proc, $pipes] = $this->toggling((int) $toggler->id, $keys, 1.5);
        $t = microtime(true);
        [$invoice, $note] = $this->issueAndNote($other);
        $took = microtime(true) - $t;
        stream_get_contents($pipes[1]);
        $err = trim((string) stream_get_contents($pipes[2]));
        proc_close($proc);
        $this->assertSame('', $err, 'سقطت اليدُ الأخرى');

        $this->assertLessThan(1.0, $took, 'انتظر متجرٌ قفلَ متجرٍ آخر وهو يغيّر سياساته');
        $this->assertSame([CustomerInvoice::ISSUED, 80.0, 10.0], [$invoice->status, (float) $invoice->total, (float) $note->amount]);
        $this->assertSame($expected, $this->figures($other[0], $invoice, $note), 'كتب المتجرُ والآخرُ يغيّر سياساته غيرَ ما كتبه توأمُه');
        $this->assertSame(0, $expected['policy_rows']);
        foreach ($keys as $key) {
            $this->assertFalse(AccountingPolicies::on($other[0]->id, $key), $key.' مشغّلةٌ لمتجرٍ لم يشغّلها');
            // واليدُ الأخرى أثبتت ما أرادت: كتبت كلَّ مفتاحٍ ثمّ أطفأته
            $this->assertSame([null], DB::table('settings')->where('business_id', $toggler->id)->where('key', AccountingPolicies::PREFIX.$key)->pluck('value')->all(), $key);
        }
    }
}
