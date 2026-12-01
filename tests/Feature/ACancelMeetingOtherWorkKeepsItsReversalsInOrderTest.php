<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * إلغاءٌ يلتقي عملًا آخر في اللحظة نفسها — وعكسُه بترتيب أصله، ولا يتغيّر شيءٌ غيرُه.
 *
 * ═══ ما يُحرس (PostgreSQL، عمليّتان حقيقيّتان) ═══
 *
 * يُلغى طلبٌ في عمليّةٍ تُمهِل كلَّ قيدٍ تكتبه، وفي اللحظة نفسها يجري في
 * المتجر نفسه: بيعٌ جديد، أو إرجاعٌ يُردّ فرقُه، أو تحصيلُ متبقٍّ. وفي كلّ مرّة:
 *
 *   - ينتهي الاثنان: لا جمود ولا خطأ خادم.
 *   - أرقامُ القيد فريدةٌ ومتّصلة كما يكتبها main.
 *   - وعكوسُ الطلب الملغى بترتيب أصولها بالرقم.
 *   - والنتيجةُ بالبيسة هي نتيجةُ العمليّتين واحدةً بعد الأخرى في متجرٍ توأم:
 *     الحسابات، والقيود (مصدرًا وسطورًا)، والمخزون، والنقاط، والصندوق.
 */
class ACancelMeetingOtherWorkKeepsItsReversalsInOrderTest extends TestCase
{
    use DatabaseTruncation;

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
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
        Http::fake();
    }

    /* ------------------------------ أدوات ------------------------------ */

    /**
     * متجرٌ بضريبة وتعديلٍ بعد البيع، وفيه: طلبٌ سيُلغى (بيعةٌ وتحصيلان بعدها)،
     * وطلبٌ يُرجع منه، وطلبٌ عليه متبقٍّ يُحصَّل.
     *
     * @return array<string, mixed>
     */
    private function world(string $tag): array
    {
        $shop = Business::create(['name' => 'متجر '.$tag, 'type' => 'عام', 'status' => 'نشط', 'order_notes_and_edits_enabled' => true]);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '1']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_rate', 'value' => '5']);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        $owner = User::create([
            'business_id' => $shop->id, 'name' => 'المالك', 'email' => 'race-'.$tag.'@abaadapp.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $rose = $this->product($shop, $branch, 'وردة', 10, 4);
        $vase = $this->product($shop, $branch, 'مزهرية', 7.25, 2.333);

        $w = compact('shop', 'branch', 'owner', 'rose', 'vase');
        $x = $this->sell($w, [[$rose, 3], [$vase, 1]]);
        foreach (['بطاقة', 'نقدي'] as $m) {
            $this->as($w)->post(route('admin.orders.items.store', $x->number), [
                'product_id' => $rose->id, 'qty' => 1, 'reason' => 'إضافة', 'settle' => 'collected', 'payment_method' => $m,
            ])->assertSessionHasNoErrors();
        }
        $y = $this->sell($w, [[$vase, 3]]);
        $z = $this->sell($w, [[$rose, 1]]);
        $this->as($w)->post(route('admin.orders.items.store', $z->number), [
            'product_id' => $vase->id, 'qty' => 2, 'reason' => 'إضافة', 'settle' => 'due',
        ])->assertSessionHasNoErrors();

        return $w + ['x' => $x->fresh(), 'y' => $y->fresh(), 'z' => $z->fresh()];
    }

    private function product(Business $shop, Branch $branch, string $name, float $price, float $cost): Product
    {
        $p = Product::create([
            'business_id' => $shop->id, 'name' => $name, 'price' => $price, 'cost' => $cost,
            'quantity' => 40, 'alert_qty' => 1, 'active' => true,
        ]);
        BranchStock::adjust($shop->id, $branch->id, $p->id, 40);

        return $p;
    }

    private function as(array $w): static
    {
        return $this->actingAs($w['owner'])->withSession(['current_branch' => $w['branch']->id]);
    }

    /** @param  list<array{0: Product, 1: int}>  $lines */
    private function sell(array $w, array $lines): Order
    {
        $this->as($w)->postJson(route('pos.checkout'), [
            'items' => array_map(fn ($l) => ['id' => $l[0]->id, 'name' => $l[0]->name, 'qty' => $l[1]], $lines),
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('race', true),
        ])->assertOk();

        return Order::where('business_id', $w['shop']->id)->latest('id')->firstOrFail();
    }

    /** الأعمالُ الثلاثة التي تلتقي الإلغاء */
    private function work(string $kind, array $w): void
    {
        match ($kind) {
            'sale' => $this->sell($w, [[$w['rose'], 2], [$w['vase'], 1]]),
            'return' => OrderCorrection::setQuantity(
                $w['y'], OrderItem::where('order_id', $w['y']->id)->firstOrFail(), 1, 'إرجاع', OrderCorrection::SETTLE_REFUNDED, 'نقدي'
            ),
            'collection' => OrderCorrection::collectBalance($w['z'], 'نقدي', 'تحصيل المتبقّي'),
        };
    }

    /**
     * يُلغي الطلبَ في عمليّةٍ أخرى تُمهِل كلَّ قيدٍ تكتبه، ويجري العملُ هنا في أثنائه.
     */
    private function race(array $w, string $kind): string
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
        $script = tempnam(sys_get_temp_dir(), 'revorder');
        file_put_contents($script, sprintf(<<<'PHP'
<?php
[$self, $root, $at] = $argv;
require $root.'/vendor/autoload.php';
$app = require $root.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
app()->setLocale('ar');
// كلُّ قيدٍ يكتبه الإلغاء يُمهَل — فيصل العملُ الآخر وهو في منتصفه
App\Models\JournalEntry::created(function () { usleep(300000); });
while (microtime(true) < (float) $at) { usleep(200); }
App\Support\OrderCorrection::cancel(App\Models\Order::findOrFail(%d), 'إلغاءٌ يلتقي عملًا');
echo 'cancelled';
PHP, $w['x']->id));

        $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc);

        while (microtime(true) < $at + 0.5) {
            usleep(1000);
        }
        $this->work($kind, $w);

        $out = trim(stream_get_contents($pipes[1]).stream_get_contents($pipes[2]));
        fclose($pipes[1]);
        fclose($pipes[2]);
        $code = proc_close($proc);
        @unlink($script);
        $this->assertSame(0, $code, 'سقط الإلغاء: '.$out);

        return $out;
    }

    /**
     * بصمةُ المتجر بالبيسة — بلا أرقامٍ ولا معرّفات.
     *
     * @return array<string, mixed>
     */
    private function fingerprint(array $w): array
    {
        $bid = $w['shop']->id;
        $code = DB::table('accounts')->where('business_id', $bid)->pluck('code', 'id');
        $lines = DB::table('journal_lines')->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->where('journal_entries.business_id', $bid)
            ->get(['journal_entries.id as e', 'journal_entries.source', 'journal_lines.account_id', 'journal_lines.debit', 'journal_lines.credit']);

        $accounts = [];
        foreach ($lines as $l) {
            $k = $code[$l->account_id];
            $accounts[$k] = [round(($accounts[$k][0] ?? 0) + (float) $l->debit, 3), round(($accounts[$k][1] ?? 0) + (float) $l->credit, 3)];
        }
        ksort($accounts);

        return [
            'accounts' => $accounts,
            'entries' => $lines->groupBy('e')->map(fn ($g) => $g[0]->source.' | '.$g->map(
                fn ($l) => $code[$l->account_id].':'.number_format((float) $l->debit, 3).':'.number_format((float) $l->credit, 3)
            )->sort()->implode(' ; '))->values()->sort()->values()->all(),
            'stock' => DB::table('products')->where('business_id', $bid)->orderBy('name')->pluck('quantity', 'name')->map(fn ($v) => (int) $v)->all(),
            'branch_stock' => DB::table('branch_stocks')->where('business_id', $bid)->orderBy('product_id')->pluck('quantity')->map(fn ($v) => (float) $v)->all(),
            'points' => (int) DB::table('point_transactions')->where('business_id', $bid)->sum('points'),
            'till' => DB::table('transactions')->where('business_id', $bid)->get(['kind', 'amount'])->groupBy('kind')
                ->map(fn ($g) => [$g->count(), round((float) $g->sum('amount'), 3)])->sortKeys()->all(),
            'orders' => DB::table('orders')->where('business_id', $bid)->orderBy('id')->get(['status', 'total', 'balance_due', 'paid_after_sale'])
                ->map(fn ($o) => [$o->status, number_format((float) $o->total, 3), number_format((float) $o->balance_due, 3), number_format((float) $o->paid_after_sale, 3)])->all(),
        ];
    }

    private function assertRaceMatchesSerial(string $kind): void
    {
        $race = $this->world('race');
        $twin = $this->world('twin');

        /*
         * الترتيبُ الذي يجب أن تُكتب به عكوسُ الطلب: قيودُ ما حُصّل بعد البيع
         * بترتيب صفوفها، ثمّ قيودُ الطلب نفسه بالرقم — كما يمشي `cancel`.
         */
        $settlements = Transaction::where('order_id', $race['x']->id)->whereIn('kind', Transaction::SETTLEMENT_KINDS)
            ->orderBy('id')->pluck('id');
        $expected = [
            ...$settlements->flatMap(fn ($t) => JournalEntry::where('sourceable_type', Transaction::class)->where('sourceable_id', $t)
                ->whereNull('reverses_id')->whereNull('reversed_at')->orderBy('id')->pluck('id'))->map(fn ($id) => (int) $id)->all(),
            ...JournalEntry::where('sourceable_type', Order::class)->where('sourceable_id', $race['x']->id)
                ->whereNull('reverses_id')->whereNull('reversed_at')->orderBy('id')->pluck('id')->map(fn ($id) => (int) $id)->all(),
        ];
        $this->assertCount(4, $expected, 'تحصيلان بعد البيع وقيدا البيعة');

        $this->assertSame('cancelled', $this->race($race, $kind));

        // التوأم: الإلغاءُ ثمّ العملُ — واحدًا بعد الآخر
        OrderCorrection::cancel($twin['x']->fresh(), 'إلغاءٌ يلتقي عملًا');
        $this->work($kind, $twin);

        // أرقامُ القيد فريدةٌ ومتّصلة
        $numbers = JournalEntry::where('business_id', $race['shop']->id)->pluck('number')->map(fn ($n) => (int) preg_replace('/\D/', '', $n))->sort()->values()->all();
        $this->assertSame(range(1, count($numbers)), $numbers, 'رقمٌ مكرّرٌ أو ثغرةٌ في التسلسل');

        // كلُّ قيدٍ متوازن
        $unbalanced = DB::table('journal_lines')->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->where('journal_entries.business_id', $race['shop']->id)->groupBy('journal_entries.id')
            ->havingRaw('abs(sum(journal_lines.debit) - sum(journal_lines.credit)) > 0.0005')->pluck('journal_entries.id');
        $this->assertCount(0, $unbalanced, 'قيدٌ غيرُ متوازن');

        // عكوسُ الطلب الملغى بترتيب أصولها
        $reversed = JournalEntry::where('business_id', $race['shop']->id)->whereIn('reverses_id', $expected)->orderBy('id')
            ->pluck('reverses_id')->map(fn ($id) => (int) $id)->all();
        $this->assertSame($expected, $reversed, 'عكسٌ كُتب قبل عكسِ ما سبقه');

        $this->assertSame($this->fingerprint($twin), $this->fingerprint($race), 'نتيجةُ السباق تخالف نتيجةَ التتابع');
    }

    /* ═══════════════ ١ · إلغاءٌ وبيعٌ جديد ═══════════════ */

    public function test_a_cancel_and_a_new_sale_at_once_both_finish_as_in_turn(): void
    {
        $this->assertRaceMatchesSerial('sale');
    }

    /* ═══════════════ ٢ · إلغاءٌ وإرجاع ═══════════════ */

    public function test_a_cancel_and_a_return_at_once_both_finish_as_in_turn(): void
    {
        $this->assertRaceMatchesSerial('return');
    }

    /* ═══════════════ ٣ · إلغاءٌ وتحصيلُ متبقٍّ ═══════════════ */

    public function test_a_cancel_and_a_collection_at_once_both_finish_as_in_turn(): void
    {
        $this->assertRaceMatchesSerial('collection');
    }
}
