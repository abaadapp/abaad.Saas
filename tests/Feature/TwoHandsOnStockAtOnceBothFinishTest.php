<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\InventoryMovement;
use App\Models\StockAdjustment;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * يدان في المخزون في اللحظة نفسها في متجرٍ واحد — تكتملان كلتاهما، ولا يتكرّر رقمُ تعديل.
 *
 * أبوابٌ تكتب صفًّا بمعرّف المتجر (حركة مخزون) ثمّ تُرحّل في الأستاذ (`Ledger::post` يقفل صفَّ المتجر كاملًا):
 * على PostgreSQL يمسك الإدراجُ قفلَ مشاركةٍ على صفّ المتجر فيسقط أحدُ الطلبين المتزامنين (40P01).
 * وأرقامُ `SA-` تُقرأ «آخرُ رقم + ١» بلا قفل ولا فهرسٍ فريد فتتكرّر بصمت.
 *
 * عمليّاتٌ حقيقيّة باتّصالاتٍ مستقلّة، وكلُّ يدٍ تتمهّل بعد أوّل كتابة فتتقاطع اليدان حتمًا.
 */
class TwoHandsOnStockAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;

    private Branch $branch;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        Carbon::setTestNow('2027-02-10 10:00:00');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    /** @return array{0: Business, 1: User} */
    private function shop(string $name, string $mail): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $this->branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'مالك '.$name, 'email' => $mail, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        $this->branch2 = Branch::create(['business_id' => $shop->id, 'name' => 'الثاني']);

        return [$shop, $owner];
    }

    private Branch $branch2;

    /** @return list<int> أصنافٌ كلٌّ بعشر قطع وتكلفة (ريال ونصف خمسة بالأصل) */
    private function products(Business $shop, int $n, string $cost = '5'): array
    {
        $ids = [];
        for ($k = 1; $k <= $n; $k++) {
            $ids[] = Product::create(['business_id' => $shop->id, 'name' => 'وردة '.$k, 'sku' => 'FLW-'.$k, 'price' => 9, 'cost' => $cost, 'quantity' => 10])->id;
        }

        return $ids;
    }

    /**
     * يدٌ تعمل `$count` مرّة — عمليّةٌ أخرى بتطبيقها واتّصالها. `$holds` أحداثُ النماذج التي تتمهّل بعدها (أو قبلها).
     *
     * @param  list<array{0: string, 1: class-string}>  $holds
     * @return array{0: resource, 1: array<int, resource>}
     */
    private function hand(int $userId, string $act, int $count, float $startAt, int $holdMs, array $holds): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'SESSION_DRIVER' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $hooks = '';
        foreach ($holds as [$event, $class]) {
            $hooks .= sprintf(' %s::%s($hold);', $class, $event);
        }
        $code = sprintf(
            'require %s; $app = require %s; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();'
            .' Illuminate\Support\Carbon::setTestNow("2027-02-10 10:00:00");'
            .' $user = App\Models\User::findOrFail(%d); auth()->setUser($user);'
            .' $hold = function () { usleep(%d * 1000); };%s'
            .' $post = function (array $input) { $request = Illuminate\Http\Request::create("/admin/x", "POST", $input);'
            .'   $request->setLaravelSession(app("session.store")); app()->instance("request", $request); return $request; };'
            .' while (microtime(true) < %F) { usleep(500); }'
            .' $out = []; for ($i = 0; $i < %d; $i++) {'
            .'   try { %s $out[] = "ok"; }'
            .'   catch (Illuminate\Validation\ValidationException $e) { $out[] = "refused: ".json_encode($e->errors(), JSON_UNESCAPED_UNICODE); }'
            .'   catch (Throwable $e) { $out[] = "failed: ".get_class($e).": ".mb_substr($e->getMessage(), 0, 160); }'
            .' } echo json_encode($out, JSON_UNESCAPED_UNICODE);',
            var_export(base_path('vendor/autoload.php'), true), var_export(base_path('bootstrap/app.php'), true),
            $userId, $holdMs, $hooks, $startAt, $count, $act,
        );

        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc, 'تعذّر تشغيل اليد الأخرى');

        return [$proc, $pipes];
    }

    /** @return list<string> */
    private function finish(array $hands): array
    {
        $said = [];
        foreach ($hands as [$proc, $pipes]) {
            $out = stream_get_contents($pipes[1]);
            $err = stream_get_contents($pipes[2]);
            $this->assertSame(0, proc_close($proc), 'سقطت يدٌ: '.mb_substr((string) $err.(string) $out, 0, 800));
            $said = [...$said, ...json_decode((string) $out, true, flags: JSON_THROW_ON_ERROR)];
        }

        return $said;
    }

    private function mils(string|float|null $value): int
    {
        return (int) round(((float) $value) * 1000);
    }

    /** كلُّ قيدٍ متوازن، وأرقامُ JV فريدةٌ متّصلة، وعددُها كما يُنتظر */
    private function assertJournalIsWhole(Business $shop, int $entries): void
    {
        $all = JournalEntry::where('business_id', $shop->id)->orderBy('id')->get();
        $this->assertCount($entries, $all, 'عددُ القيود ليس كما لو جرى الأمر تتابعًا');
        $jv = array_map(fn (string $n) => (int) substr($n, 3), $all->pluck('number')->all());
        sort($jv);
        $this->assertSame(range(1, $entries), $jv, 'أرقامُ القيود مكرّرةٌ أو غيرُ متّصلة');

        foreach ($all as $entry) {
            $lines = JournalLine::where('journal_entry_id', $entry->id)->get();
            $this->assertSame($this->mils($lines->sum('debit')), $this->mils($lines->sum('credit')), 'قيدٌ غيرُ متوازن '.$entry->number);
            $this->assertTrue((bool) $entry->posted);
        }
    }

    private function balance(Business $shop, string $key): int
    {
        $account = Ledger::account($shop->id, $key);
        $lines = JournalLine::where('account_id', $account->id)->get();

        return $this->mils($lines->sum('debit')) - $this->mils($lines->sum('credit'));
    }

    private function mv(): array
    {
        return [['created', InventoryMovement::class]];
    }

    private function saysOk(array $said, int $n): void
    {
        $this->assertSame(array_fill(0, $n, 'ok'), $said, 'يدٌ سقطت');
    }

    private function throwIfErrors(): string
    {
        return ' if ($r->getSession()->has("errors")) { throw new RuntimeException(json_encode($r->getSession()->get("errors")->getMessages(), JSON_UNESCAPED_UNICODE)); }';
    }

    public function test_two_hands_adding_products_with_opening_stock_at_the_same_moment_both_finish(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-stock.test');

        $act = fn (string $tag) => sprintf('$r = app(App\Http\Controllers\Admin\ProductController::class)->store($post(["name" => %s." ".$i, "price" => "9", "cost" => "5", "quantity" => 10, "tracks_stock" => 1]));', var_export($tag, true)).$this->throwIfErrors();
        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $act('أ'), 2, $startAt, 400, $this->mv()),
            $this->hand($owner->id, $act('ب'), 2, $startAt, 400, $this->mv()),
        ]);

        $this->saysOk($said, 4);
        $this->assertSame(4, Product::where('business_id', $shop->id)->count());
        $this->assertSame(4, InventoryMovement::where('business_id', $shop->id)->count());
        $this->assertJournalIsWhole($shop, 4);
        $this->assertSame(200000, $this->balance($shop, 'inventory'));
    }

    public function test_two_hands_changing_quantities_on_the_product_form_at_the_same_moment_both_finish(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-stock.test');
        $ids = $this->products($shop, 4);

        $act = fn (array $mine) => sprintf('$ids = %s; $r = app(App\Http\Controllers\Admin\ProductController::class)->update($post(["name" => "وردة", "price" => "9", "cost" => "5", "quantity" => 14, "tracks_stock" => 1]), $ids[$i]);', var_export($mine, true)).$this->throwIfErrors();
        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $act([$ids[0], $ids[1]]), 2, $startAt, 400, $this->mv()),
            $this->hand($owner->id, $act([$ids[2], $ids[3]]), 2, $startAt, 400, $this->mv()),
        ]);

        $this->saysOk($said, 4);
        $this->assertSame([14, 14, 14, 14], Product::where('business_id', $shop->id)->orderBy('id')->pluck('quantity')->map(fn ($q) => (int) $q)->all());
        $this->assertJournalIsWhole($shop, 4);
        $this->assertSame(80000, $this->balance($shop, 'inventory'));
    }

    public function test_two_hands_on_the_quick_quantity_edit_at_the_same_moment_both_finish(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-stock.test');
        $ids = $this->products($shop, 4);

        $act = fn (array $mine) => sprintf('$ids = %s; $r = app(App\Http\Controllers\Admin\ProductController::class)->quickUpdate($post(["quantity" => 14]), $ids[$i]);', var_export($mine, true));
        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $act([$ids[0], $ids[1]]), 2, $startAt, 400, $this->mv()),
            $this->hand($owner->id, $act([$ids[2], $ids[3]]), 2, $startAt, 400, $this->mv()),
        ]);

        $this->saysOk($said, 4);
        $this->assertSame([14, 14, 14, 14], Product::where('business_id', $shop->id)->orderBy('id')->pluck('quantity')->map(fn ($q) => (int) $q)->all());
        $this->assertJournalIsWhole($shop, 4);
        $this->assertSame(80000, $this->balance($shop, 'inventory'));
    }

    public function test_two_hands_applying_a_stocktake_at_the_same_moment_both_finish_with_distinct_numbers(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-stock.test');
        $ids = $this->products($shop, 4);

        $act = fn (int $branchId, array $mine) => sprintf('$r = app(App\Http\Controllers\Admin\InventoryController::class)->applyStocktake($post(["branch_id" => %d, "counts" => [%d => 14, %d => 14]]));', $branchId, $mine[0], $mine[1]).$this->throwIfErrors();
        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $act($this->branch->id, [$ids[0], $ids[1]]), 1, $startAt, 400, $this->mv()),
            $this->hand($owner->id, $act($this->branch2->id, [$ids[2], $ids[3]]), 1, $startAt, 400, $this->mv()),
        ]);

        $this->saysOk($said, 2);
        $numbers = StockAdjustment::where('business_id', $shop->id)->pluck('number')->all();
        $this->assertCount(4, $numbers);
        $this->assertCount(4, array_unique($numbers), 'رقمُ SA واحدٌ لتعديلين: '.implode(',', $numbers));
        $this->assertJournalIsWhole($shop, 2);
        // الأوّل: صنفان بفرقِ +٤ في الفرع الأوّل (دفتره ١٠) = ٤٠، والثاني: صنفان بفرقِ +١٤ في الثاني (دفتره ٠) = ١٤٠ — بتكلفة ٥
        $this->assertSame(180000, $this->balance($shop, 'inventory'));
    }

    public function test_two_hands_applying_stocktakes_with_no_cost_never_share_a_number(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-stock.test');
        $ids = $this->products($shop, 4, '0');

        // بلا تكلفةٍ لا قيد فلا deadlock — يبقى رقمُ SA وحدَه. التمهّلُ عند قراءة الصنف أي بعد حساب الرقم
        $act = fn (int $branchId, array $mine) => sprintf('$r = app(App\Http\Controllers\Admin\InventoryController::class)->applyStocktake($post(["branch_id" => %d, "counts" => [%d => 14, %d => 14]]));', $branchId, $mine[0], $mine[1]).$this->throwIfErrors();
        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $act($this->branch->id, [$ids[0], $ids[1]]), 1, $startAt, 300, [['retrieved', Product::class]]),
            $this->hand($owner->id, $act($this->branch2->id, [$ids[2], $ids[3]]), 1, $startAt, 300, [['retrieved', Product::class]]),
        ]);

        $this->saysOk($said, 2);
        $numbers = StockAdjustment::where('business_id', $shop->id)->pluck('number')->all();
        $this->assertCount(4, $numbers);
        $this->assertCount(4, array_unique($numbers), 'رقمُ SA واحدٌ لتعديلين: '.implode(',', $numbers));
    }

    public function test_two_hands_adjusting_stock_at_the_same_moment_both_finish(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-stock.test');
        $ids = $this->products($shop, 4);

        $act = fn (array $mine) => sprintf('$ids = %s; $r = app(App\Http\Controllers\Admin\Inventory\StockAdjustmentController::class)->store($post(["branch_id" => %d, "product_id" => $ids[$i], "quantity_delta" => 3, "reason" => "تصحيح", "adjusted_at" => "2027-02-10"]));', var_export($mine, true), $this->branch->id).$this->throwIfErrors();
        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $act([$ids[0], $ids[1]]), 2, $startAt, 400, $this->mv()),
            $this->hand($owner->id, $act([$ids[2], $ids[3]]), 2, $startAt, 400, $this->mv()),
        ]);

        $this->saysOk($said, 4);
        $numbers = StockAdjustment::where('business_id', $shop->id)->pluck('number')->all();
        $this->assertCount(4, array_unique($numbers), 'رقمُ SA واحدٌ لتعديلين: '.implode(',', $numbers));
        $this->assertJournalIsWhole($shop, 4);
        $this->assertSame(60000, $this->balance($shop, 'inventory'));
    }

    public function test_two_hands_adjusting_stock_with_no_cost_never_share_a_number(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-stock.test');
        $ids = $this->products($shop, 4, '0');

        $act = fn (array $mine) => sprintf('$ids = %s; $r = app(App\Http\Controllers\Admin\Inventory\StockAdjustmentController::class)->store($post(["branch_id" => %d, "product_id" => $ids[$i], "quantity_delta" => 3, "reason" => "تصحيح", "adjusted_at" => "2027-02-10"]));', var_export($mine, true), $this->branch->id).$this->throwIfErrors();
        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $act([$ids[0], $ids[1]]), 2, $startAt, 300, [['creating', StockAdjustment::class]]),
            $this->hand($owner->id, $act([$ids[2], $ids[3]]), 2, $startAt, 300, [['creating', StockAdjustment::class]]),
        ]);

        $this->saysOk($said, 4);
        $numbers = StockAdjustment::where('business_id', $shop->id)->pluck('number')->all();
        $this->assertCount(4, array_unique($numbers), 'رقمُ SA واحدٌ لتعديلين: '.implode(',', $numbers));
    }

    public function test_two_hands_importing_new_products_at_the_same_moment_both_finish(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-stock.test');

        // يُستدعى كاتبُ الاستيراد نفسُه بصفوفٍ جاهزة (التحليلُ والجلسةُ قبله لا قفلَ فيهما)
        $act = fn (string $tag) => sprintf('$c = app(App\Http\Controllers\Admin\ProductImportExportController::class); $m = new ReflectionMethod($c, "importRows"); $m->setAccessible(true);'
            .' $rows = []; foreach ([1, 2] as $k) { $rows[] = ["status" => "new", "categoryId" => null, "category" => "", "name" => %s.$i.$k, "sku" => %s.$i.$k, "barcode" => "", "price" => 9, "cost" => 5, "alertQty" => 1, "tax" => null, "discount" => 0, "active" => true, "quantity" => 10]; }'
            .' $added = 0; $updated = 0; $undo = ["created" => [], "created_categories" => [], "updated" => [], "created_branch" => []];'
            .' $m->invokeArgs($c, [["rows" => $rows, "file" => "f.csv", "branch_columns" => []], (int) $user->business_id, %d, "f.csv", &$added, &$updated, &$undo]);',
            var_export($tag, true), var_export($tag, true), $this->branch->id);
        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $act('A'), 2, $startAt, 300, $this->mv()),
            $this->hand($owner->id, $act('B'), 2, $startAt, 300, $this->mv()),
        ]);

        $this->saysOk($said, 4);
        $this->assertSame(8, Product::where('business_id', $shop->id)->count());
        $this->assertJournalIsWhole($shop, 8);
        $this->assertSame(400000, $this->balance($shop, 'inventory'));
    }
}
