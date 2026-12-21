<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Product;
use App\Models\Setting;
use App\Models\StockAdjustment;
use App\Models\User;
use App\Support\BooksPeriod;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * جردٌ واحدٌ يُرسَل مرّتين في اللحظة نفسها يُطبَّق مرّةً واحدة.
 *
 * كان `applyStocktake` يقرأ دفتر الفروع قبل المعاملة والأقفال: يقرأ كلٌّ من الإرسالين ١٠ ويحسب +٤
 * فيصير الرصيد ١٨ والمعدود ١٤، وقيدُ المخزون ٤٠٫٠٠٠ لا ٢٠٫٠٠٠ والميزانُ متوازنٌ فلا يكشفه شيء.
 * الآن يُقرأ الدفتر بعد قفل الرفوف والمتجر: الثاني يجد الفرقَ صفرًا ولا يكتب شيئًا.
 *
 * عمليّاتٌ حقيقيّة باتّصالاتٍ مستقلّة (نمط TwoHandsOnStockAtOnceBothFinishTest) على PostgreSQL وحدها.
 */
class AStocktakeSubmittedTwiceAtOnceAppliesOnceTest extends TestCase
{
    use DatabaseTruncation;

    private Business $shop;

    private User $owner;

    private Branch $muscat;

    private Branch $salalah;

    private Business $other;

    private User $otherOwner;

    private Branch $otherBranch;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        [$this->shop, $this->owner, $branches] = $this->makeShop('متجر أ', 'a@obs.test');
        [$this->muscat, $this->salalah] = $branches;
        [$this->other, $this->otherOwner, $otherBranches] = $this->makeShop('متجر ب', 'b@obs.test');
        $this->otherBranch = $otherBranches[0];
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** @return array{0: Business, 1: User, 2: list<Branch>} */
    private function makeShop(string $name, string $mail): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $b1 = Branch::create(['business_id' => $shop->id, 'name' => 'مسقط']);
        $b2 = Branch::create(['business_id' => $shop->id, 'name' => 'صلالة']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'مالك '.$name, 'email' => $mail, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        return [$shop, $owner, [$b1, $b2]];
    }

    /** يضيف صنفًا من باب نموذج المنتج نفسه (فيُكتب قيد الرصيد الافتتاحيّ) */
    private function addProduct(string $name, int $qty, string $cost = '5', ?User $as = null, bool $tracks = true): Product
    {
        $as ??= $this->owner;
        $this->actingAs($as)->post(route('admin.products.store'), [
            'name' => $name, 'sku' => 'SKU-'.md5($name.$as->id), 'price' => '9', 'cost' => $cost,
            'quantity' => $qty, 'tracks_stock' => $tracks ? 1 : 0,
        ])->assertSessionHasNoErrors();

        return Product::where('business_id', $as->business_id)->where('name', $name)->firstOrFail();
    }

    /** يقفل الدفاتر حتى تاريخٍ بعد «اليوم» فيصير كلّ قيدٍ جديد في فترة مقفلة */
    private function closeBooks(string $through = '2027-02-28', ?Business $shop = null): void
    {
        Setting::updateOrCreate(['business_id' => ($shop ?? $this->shop)->id, 'key' => BooksPeriod::SETTING], ['value' => $through]);
    }

    private function mils(string|float|int|null $v): int
    {
        return (int) round(((float) $v) * 1000);
    }

    /**
     * لقطة قبل/بعد — كلّ ما تقوم عليه الثوابت: الكمية مقابل مجموع الفروع، الحركات، التعديلات،
     * المصروفات، القيود، رصيد حساب المخزون (ملّيم) مقابل Σ الكمية×التكلفة، وتوازن ميزان المراجعة.
     *
     * @return array<string, mixed>
     */
    private function snap(?Business $shop = null): array
    {
        $shop ??= $this->shop;
        $bid = $shop->id;
        $products = Product::where('business_id', $bid)->orderBy('id')->get();
        $per = [];
        foreach ($products as $p) {
            $per[$p->id] = [
                'qty' => (int) $p->quantity,
                'branches' => (int) BranchStock::where('product_id', $p->id)->sum('quantity'),
            ];
        }
        $tracked = $products->filter(fn ($p) => $p->tracksStock());
        $entryIds = JournalEntry::where('business_id', $bid)->pluck('id');
        $lines = JournalLine::whereIn('journal_entry_id', $entryIds)->get();
        $inv = Ledger::account($bid, 'inventory');
        $invLines = $lines->where('account_id', $inv->id);

        return [
            'products' => $per,
            'qty_total' => (int) $products->sum('quantity'),
            'branch_total' => $per ? array_sum(array_column($per, 'branches')) : 0,
            'movements' => InventoryMovement::where('business_id', $bid)->count(),
            'adjustments' => StockAdjustment::where('business_id', $bid)->count(),
            'expenses' => Expense::withTrashed()->where('business_id', $bid)->count(),
            'entries' => $entryIds->count(),
            'inventory_ledger_mils' => $this->mils($invLines->sum('debit')) - $this->mils($invLines->sum('credit')),
            'inventory_assets_mils' => (int) $tracked->sum(fn ($p) => $this->mils((float) $p->quantity * (float) $p->cost)),
            'tb_balanced' => $this->mils($lines->sum('debit')) === $this->mils($lines->sum('credit')),
        ];
    }

    /* ═══════════════ عمليّاتٌ حقيقيّة متوازية (نمط TwoHandsOnStockAtOnceBothFinishTest) ═══════════════ */

    /**
     * يدٌ = عمليّة PHP مستقلّة باتّصالها. `$prelude` يُنفَّذ بعد تعريف `$hold` و`$post` وقبل بدء العمل.
     *
     * @return array{0: resource, 1: array<int, resource>}
     */
    private function hand(int $userId, string $act, float $startAt, string $prelude = ''): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'SESSION_DRIVER' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $code = sprintf(
            'require %s; $app = require %s; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();'
            .' Illuminate\Support\Carbon::setTestNow("2027-02-10 10:00:00");'
            .' $user = App\Models\User::findOrFail(%d); auth()->setUser($user);'
            .' $post = function (array $input) { $request = Illuminate\Http\Request::create("/admin/x", "POST", $input);'
            .'   $request->setLaravelSession(app("session.store")); app()->instance("request", $request); return $request; };'
            .' %s'
            .' while (microtime(true) < %F) { usleep(500); }'
            .' try { %s $out = "ok"; }'
            .' catch (Illuminate\Validation\ValidationException $e) { $out = "refused: ".json_encode($e->errors(), JSON_UNESCAPED_UNICODE); }'
            .' catch (Throwable $e) { $out = "failed: ".get_class($e).": ".mb_substr($e->getMessage(), 0, 200); }'
            .' echo json_encode($out, JSON_UNESCAPED_UNICODE);',
            var_export(base_path('vendor/autoload.php'), true), var_export(base_path('bootstrap/app.php'), true),
            $userId, $prelude, $startAt, $act,
        );

        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc, 'تعذّر تشغيل اليد');

        return [$proc, $pipes];
    }

    /** @return list<string> جواب كلّ يدٍ بترتيبها */
    private function finish(array $hands): array
    {
        $said = [];
        foreach ($hands as [$proc, $pipes]) {
            $out = stream_get_contents($pipes[1]);
            $err = stream_get_contents($pipes[2]);
            $this->assertSame(0, proc_close($proc), 'سقطت يدٌ: '.mb_substr((string) $err.(string) $out, 0, 800));
            $said[] = json_decode((string) $out, true, flags: JSON_THROW_ON_ERROR);
        }

        return $said;
    }

    /** يُلقي إن كتبت الشاشةُ أخطاءً في الجلسة (فالرفضُ المنطقيّ لا يظهر استثناءً) */
    private function throwIfErrors(): string
    {
        return ' if ($r->getSession()->has("errors")) { throw new RuntimeException(json_encode($r->getSession()->get("errors")->getMessages(), JSON_UNESCAPED_UNICODE)); }';
    }

    /** تمهّلٌ مرّةً واحدة عند أوّل قراءةٍ لصنف — أي بعد قراءة دفتر الفروع في بداية الجرد وقبل أيّ قفل */
    private function holdOnFirstProductRead(int $ms): string
    {
        return sprintf('$held = false; App\Models\Product::retrieved(function () use (&$held) { if (! $held) { $held = true; usleep(%d * 1000); } });', $ms);
    }

    private function stocktake(int $branchId, int $productId, int $count): string
    {
        return sprintf('$r = app(App\Http\Controllers\Admin\InventoryController::class)->applyStocktake($post(["branch_id" => %d, "counts" => [%d => %d]]));', $branchId, $productId, $count).$this->throwIfErrors();
    }

    private function sale(int $productId, int $qty): string
    {
        return sprintf('$r = app(App\Http\Controllers\Pos\PosController::class)->checkout($post(["items" => [["id" => %d, "name" => "وردة", "qty" => %d, "price" => 9]], "payment_method" => "نقدي", "client_uuid" => uniqid("s", true)]));'
            .' if (($r->getData(true)["ok"] ?? false) !== true) { throw new RuntimeException(json_encode($r->getData(true), JSON_UNESCAPED_UNICODE)); }', $productId, $qty);
    }

    private function adjustment(int $branchId, int $productId, int $delta): string
    {
        return sprintf('$r = app(App\Http\Controllers\Admin\Inventory\StockAdjustmentController::class)->store($post(["branch_id" => %d, "product_id" => %d, "quantity_delta" => %d, "reason" => "تصحيح", "adjusted_at" => "2027-02-10"]));', $branchId, $productId, $delta).$this->throwIfErrors();
    }

    /** تمهّلٌ مرّةً واحدة بعد أوّل حركة مخزون تُكتب — أي واليدُ ماسكةٌ أقفالها قبل الإيداع */
    private function holdAfterFirstMovement(int $ms): string
    {
        return sprintf('$held = false; App\Models\InventoryMovement::created(function () use (&$held) { if (! $held) { $held = true; usleep(%d * 1000); } });', $ms);
    }

    /** الثوابتُ كلّها بعد أيّ تداخل */
    private function assertWhole(array $after): void
    {
        $this->assertSame($after['qty_total'], $after['branch_total'], 'الإجمالي ≠ مجموع الفروع');
        $this->assertSame($after['inventory_assets_mils'], $after['inventory_ledger_mils'], 'رصيد حساب المخزون ≠ Σ الكمية×التكلفة');
        $this->assertTrue($after['tb_balanced'], 'ميزان المراجعة مختلّ');
        $numbers = StockAdjustment::where('business_id', $this->shop->id)->pluck('number')->all();
        $this->assertSame(count($numbers), count(array_unique($numbers)), 'رقمُ SA مكرّر: '.implode(',', $numbers));
    }

    public function test_the_same_stocktake_submitted_twice_at_once_applies_once_and_lands_on_the_count(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $before = $this->snap();

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($this->owner->id, $this->stocktake($this->muscat->id, $p->id, 14), $startAt, $this->holdOnFirstProductRead(1500)),
            $this->hand($this->owner->id, $this->stocktake($this->muscat->id, $p->id, 14), $startAt + 0.2, $this->holdOnFirstProductRead(1500)),
        ]);

        $this->assertSame(['ok', 'ok'], $said);
        $after = $this->snap();
        $this->assertSame([4], StockAdjustment::where('product_id', $p->id)->orderBy('id')->pluck('quantity_delta')->map(fn ($d) => (int) $d)->all(), 'جردٌ واحدٌ يكتب تعديلًا واحدًا');
        $this->assertSame(14, $after['qty_total'], 'المعدود ١٤');
        $this->assertSame(14, (int) BranchStock::where('product_id', $p->id)->where('branch_id', $this->muscat->id)->value('quantity'));
        $this->assertSame($before['inventory_ledger_mils'] + 20000, $after['inventory_ledger_mils'], 'قيدٌ بـ٢٠٫٠٠٠ لا ٤٠٫٠٠٠');
        $this->assertSame($before['movements'] + 1, $after['movements']);
        $this->assertWhole($after);
    }

    public function test_the_same_multi_product_stocktake_submitted_twice_at_once_applies_once(): void
    {
        $a = $this->addProduct('وردة', 10, '5');
        $b = $this->addProduct('شمعة', 6, '2');
        $c = fn (int $x, int $y) => sprintf('$r = app(App\Http\Controllers\Admin\InventoryController::class)->applyStocktake($post(["branch_id" => %d, "counts" => [%d => 14, %d => 3]]));', $this->muscat->id, $x, $y).$this->throwIfErrors();

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($this->owner->id, $c($a->id, $b->id), $startAt),
            $this->hand($this->owner->id, $c($a->id, $b->id), $startAt),
        ]);

        $this->assertSame(['ok', 'ok'], $said);
        $after = $this->snap();
        $this->assertSame(2, StockAdjustment::where('business_id', $this->shop->id)->count());
        $this->assertSame(14, $after['products'][$a->id]['qty']);
        $this->assertSame(3, $after['products'][$b->id]['qty']);
        $this->assertWhole($after);
    }

    public function test_a_sale_in_flight_when_the_stocktake_arrives_is_counted_in_its_book(): void
    {
        $p = $this->addProduct('وردة', 10, '5');

        $startAt = microtime(true) + 4;
        // البيع يمسك أقفاله ثم يتمهّل قبل الإيداع؛ الجرد يصل أثناءه
        $said = $this->finish([
            $this->hand($this->owner->id, $this->sale($p->id, 2), $startAt, $this->holdAfterFirstMovement(2500)),
            $this->hand($this->owner->id, $this->stocktake($this->muscat->id, $p->id, 14), $startAt + 0.8),
        ]);

        $this->assertSame(['ok', 'ok'], $said);
        $after = $this->snap();
        $adj = StockAdjustment::where('product_id', $p->id)->first();
        $this->assertSame(14, $after['qty_total'], 'المعدود ١٤ هو الرصيد بعد الجرد — الجردُ يلي البيعة');
        $this->assertSame(6, (int) $adj->quantity_delta, 'الفرق على الدفتر وقت القفل (٨) لا (١٠)');
        $this->assertMatchesRegularExpression('/\b8\b.*\b14\b/u', (string) $adj->notes);
        $this->assertWhole($after);
    }

    public function test_a_stock_adjustment_in_flight_when_the_stocktake_arrives_is_counted_in_its_book(): void
    {
        $p = $this->addProduct('وردة', 10, '5');

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($this->owner->id, $this->adjustment($this->muscat->id, $p->id, -3), $startAt, $this->holdAfterFirstMovement(2500)),
            $this->hand($this->owner->id, $this->stocktake($this->muscat->id, $p->id, 14), $startAt + 0.8),
        ]);

        $this->assertSame(['ok', 'ok'], $said);
        $after = $this->snap();
        $this->assertSame(14, $after['qty_total']);
        $deltas = StockAdjustment::where('product_id', $p->id)->orderBy('id')->pluck('quantity_delta')->map(fn ($d) => (int) $d)->all();
        $this->assertSame([-3, 7], $deltas, 'الجرد حُسب على ٧ لا ١٠');
        $this->assertWhole($after);
    }

    public function test_a_stocktake_holding_its_locks_makes_a_sale_wait_and_both_finish(): void
    {
        $p = $this->addProduct('وردة', 10, '5');

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($this->owner->id, $this->stocktake($this->muscat->id, $p->id, 14), $startAt, $this->holdOnFirstProductRead(2000)),
            $this->hand($this->owner->id, $this->sale($p->id, 2), $startAt + 0.8),
        ]);

        $this->assertSame(['ok', 'ok'], $said, 'لا deadlock (40P01) بين الجرد والبيع');
        $after = $this->snap();
        $this->assertSame(12, $after['qty_total'], '١٠ → جرد ١٤ → بيع ٢');
        $this->assertWhole($after);
    }

    public function test_a_legitimate_stocktake_after_another_still_applies_its_own_difference(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($this->owner->id, $this->stocktake($this->muscat->id, $p->id, 14), $startAt, $this->holdOnFirstProductRead(1200)),
            $this->hand($this->owner->id, $this->stocktake($this->muscat->id, $p->id, 9), $startAt + 0.3),
        ]);
        $this->assertSame(['ok', 'ok'], $said);
        $after = $this->snap();
        $this->assertSame(9, $after['qty_total'], 'الجردُ الثاني (٩) يلي الأوّل (١٤) فيهبط إلى ٩');
        $this->assertSame([4, -5], StockAdjustment::where('product_id', $p->id)->orderBy('id')->pluck('quantity_delta')->map(fn ($d) => (int) $d)->all());
        $this->assertWhole($after);
    }
}
