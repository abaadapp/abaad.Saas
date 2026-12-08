<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Boutique;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\JournalLine;
use App\Models\Order;
use App\Models\OrderItem;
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
 * بيعٌ وورقةُ تسويةٍ للبوتيك نفسِه معًا — الحصّةُ تُعدّ مرّةً واحدة (`boutique_sale_accrual`).
 *
 * عمليّاتٌ حقيقيّة باتّصالاتٍ مستقلّة على PostgreSQL، كـ`TwoHandsOnOneCollectedInvoiceCountItOnceTest`.
 *
 * في كلّ تسلسلٍ ممكن: إمّا حملت الورقةُ البندَ بعد قيده فتُسوّي ولا تقيّده، أو لم تحمله فهو معلّقٌ بقيده
 * لورقةٍ تالية — وفي الحالين مجموعُ ما قُيّد مدينًا (4190 + 5900) يساوي مجموعَ الحصص مرّةً، و2160 يساويه.
 */
class TwoHandsASaleAndASheetOfOneBoutiqueRecogniseTheShareOnceTest extends TestCase
{
    use DatabaseTruncation, TurnsAccountingPoliciesOn;

    private const PERIOD = '2027-03';

    private Business $shop;

    private User $owner;

    private Boutique $lama;

    private Branch $branch;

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

    /** بيعةٌ جديدةٌ وورقةٌ معًا: الحصّتان تُعدّان مرّةً مهما كان التسلسل */
    public function test_a_new_sale_and_a_sheet_at_once_count_each_share_once(): void
    {
        $this->sellHere('ORD-1', 2);    // حصّة 80

        [$settle, $sale] = $this->hands([$this->settleBody(), $this->saleBody('ORD-2', 1)]);   // حصّة 40

        $this->assertSame('ok', $sale);
        // والورقةُ قد تُردّ لأنّ المبيعات تغيّرت تحت قفلها («افتح الكشف من جديد») — وهو الحارسُ القائم، لا خللٌ
        $this->assertContains($settle, ['ok', 'refused']);
        $second = OrderItem::whereHas('order', fn ($q) => $q->where('number', 'ORD-2'))->sole();
        $this->assertSame(40.0, (float) $second->boutique_accrued, 'قُيّد يومَ بيعه في الحالين');
        $this->assertNotNull($second->boutique_accrual_entry_id);

        // وعند الردّ لا ورقةَ ولا قيدَ لها: كلُّ ما في 2160 قيدُ البيع وحدَه
        $this->assertSame(120.0, round(Ledger::balance($this->shop->id, 'boutique_payable'), 3));
        $this->assertSame(0.0, $this->debits('other_expenses'));

        // ثمّ تُصدَر (أو تُصدَر ثانيةً لما تبقّى): الجملةُ حصّتان مرّةً واحدة
        $before = (float) BoutiqueSettlement::sum('net');
        if ($before < 120.0) {
            Boutiques::settle($this->shop->fresh(), $this->lama, self::PERIOD);
        }
        $this->assertSame(120.0, round((float) BoutiqueSettlement::sum('net'), 3), 'ما حملته الورقاتُ كلُّها حصّتان');
        $this->assertSame(120.0, round((float) BoutiqueSettlement::sum('accrued_at_sale'), 3), 'وكلُّه قُيّد قبلها');
        $this->assertSame(120.0, $this->debits('boutique_shares'));
        $this->assertSame(0.0, $this->debits('other_expenses'));
        $this->assertSame(120.0, round(Ledger::balance($this->shop->id, 'boutique_payable'), 3));
        $this->assertSame(0, Boutiques::statement($this->shop->id, $this->lama->id, self::PERIOD)['lines_count'], 'ولا شيءَ باقٍ ينتظر ورقة');
        $this->balanced();
    }

    /** إلغاءُ بيعةٍ وورقتُها معًا: إمّا عُكس قيدُها قبل الورقة، أو حملتها الورقةُ وبقي القيدُ — لا نصفَ بينهما */
    public function test_a_cancel_and_a_sheet_at_once_leave_the_share_recognised_zero_or_once(): void
    {
        $order = $this->sellHere('ORD-1', 2);

        [$cancel, $settle] = $this->hands([
            sprintf('App\Support\OrderCorrection::cancel(App\Models\Order::find(%d), "ألغاها", null, null);', $order->id),
            $this->settleBody(),
        ]);

        $owed = round(Ledger::balance($this->shop->id, 'boutique_payable'), 3);
        $shares = round(Ledger::balance($this->shop->id, 'boutique_shares'), 3);
        $this->assertSame($owed, $shares, 'الدَّينُ والحصّةُ معًا دائمًا');

        $this->assertSame('ok', $cancel);
        if ($settle === 'ok') {
            // الورقةُ سبقت: حملته وقيدُه باقٍ، والإلغاءُ إشعارٌ لا يُنقص الدَّين من تلقاء نفسه (لا شرطَ اتّفاقيةٍ هنا)
            $this->assertSame(80.0, $owed);
            $this->assertSame(0.0, $this->debits('other_expenses'));
        } else {
            $this->assertSame('refused', $settle);
            $this->assertSame('ok', $cancel);
            $this->assertSame(0.0, $owed, 'الإلغاءُ سبق: عُكس القيدُ ولا ورقة');
            $this->assertSame(0, BoutiqueSettlement::count());
        }
        $this->balanced();
    }
}
