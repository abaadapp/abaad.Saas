<?php

namespace Tests\Feature;

use App\Models\BranchStock;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\GoodsReceiptNote;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderItem;
use App\Models\Setting;
use App\Models\StockAdjustment;
use App\Models\Supplier;
use App\Support\GoodsReceipts;
use App\Support\Ledger;
use App\Support\StockLosses;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\EnterpriseShop;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * ═══ تعديلُ المخزون يقرأ التكلفةَ والكمّيّة بعد قفل الرفّ لا قبله ═══
 *
 * `StockAdjustmentController::store` كان يقرأ بطاقةَ التكلفة (وكمّيّةَ الصنف لـ`ensureAllocated`) من صنفٍ حُمّل قبل
 * المعاملة، ثمّ يقفل الرفّ. واعتمادُ استلامٍ يعيد تسعيرَ البطاقة بالمتوسّط المرجَّح ويزيد الكمّيّة تحت قفل الرفّ نفسِه.
 * فاستلامٌ يقع بين القراءة والقفل يُمضي التعديلَ بالتكلفة القديمة: لقطةُ `cost_at_time` وقيدُ الفاقد ومصروفُه كلُّها
 * بقيمةٍ لا تطابق ما خرج من الرفّ، ويبقى في حساب المخزون (1400) فرقٌ حقيقيّ لا يكشفه الميزان.
 *
 * ═══ التداخلُ مفروضٌ لا مصادفة ═══
 *
 * عمليّتان حقيقيّتان باتّصالين مستقلّين. الاختبارُ يمسك قفلًا استشاريًّا (`pg_advisory_lock`) قبل أن تبدأ اليدان، واليدُ
 * الأولى تطلبه **وهي تمسك الرفّ** — فتقف هناك يقينًا. ثمّ تنطلق الثانية، ولا يُفلت الاختبارُ القفلَ حتّى يرى في
 * `pg_stat_activity` أنّ الثانية واقفةٌ على قفل صفٍّ (`wait_event_type = Lock`) — أي بلغت قفلَ الرفّ بعد ما قرأته قبله.
 * فلا نافذةَ زمنيّةَ يُراهَن عليها: الترتيبُ يُرى في القاعدة قبل أن يُسمح بالمتابعة. ولا شيءَ من هذا في كود الإنتاج —
 * الوقفةُ مستمعُ حدثٍ تسجّله اليدُ في عمليّتها.
 *
 * والحكمُ في الترتيبين: لقطةُ التعديل = البطاقةُ ساعةَ خرجت البضاعة، وقيدُه ومصروفُه = |الفرق| × اللقطة ومستندُه هو
 * التعديل، والكمّيّاتُ (الإجماليّ = مجموع الفروع)، وحسابُ المخزون = ما بقي على الرفّ × بطاقته الحاليّة.
 */
class AnAdjustmentReadsItsCostUnderTheShelfLockTest extends TestCase
{
    use DatabaseTruncation;
    use EnterpriseShop;
    use RacesInRealProcesses;

    /** مفتاحُ القفل الاستشاريّ الذي تقف عنده اليدُ الأولى */
    private const GATE = 74661;

    private Supplier $supplier;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->makeEnterpriseShop();
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد الخليج']);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::select('select pg_advisory_unlock_all()');
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** صنفٌ برصيدٍ افتتاحيّ مقيَّدٍ في 1400 بقيمته */
    private function opening(string $name, float $cost, array $stock): Product
    {
        $p = $this->stocked($name, $cost, $stock);
        $value = round(array_sum($stock) * $cost, 3);
        Ledger::post($this->shop->id, 'رصيد افتتاحي', [
            ['account' => 'inventory', 'debit' => $value],
            ['account' => 'capital', 'credit' => $value],
        ]);

        return $p;
    }

    private function pendingReceipt(Product $product, int $qty, float $cost, int $branchId): GoodsReceiptNote
    {
        $po = PurchaseOrder::create([
            'business_id' => $this->shop->id, 'branch_id' => $branchId, 'number' => 'PO-'.uniqid(),
            'supplier_id' => $this->supplier->id, 'supplier_name' => $this->supplier->name,
            'status' => 'مُرسل', 'total' => $qty * $cost, 'ordered_at' => now(),
        ]);
        $item = PurchaseOrderItem::create(['purchase_order_id' => $po->id, 'product_id' => $product->id, 'name' => $product->name, 'cost' => $cost, 'quantity' => $qty, 'units_per_purchase_unit' => 1]);

        return GoodsReceipts::record($po->fresh('items'), [$item->id => $qty], [], $this->owner);
    }

    /** الوقفةُ: تطلب اليدُ قفلَ الاختبار الاستشاريّ — وما تمسكه من أقفالٍ يبقى ممسوكًا حتّى يُفلته الاختبار */
    private const WAIT = 'DB::select("select pg_advisory_lock(74661)");';

    private function receiving(bool $pause): string
    {
        return 'DB::statement("set application_name = \'hand_receipt\'");'."\n"
            .'auth()->setUser(App\Models\User::findOrFail($ids["owner"]));'."\n"
            .'DB::transaction(function () use ($ids) {'."\n"
            .'    App\Support\GoodsReceipts::approve(App\Models\GoodsReceiptNote::findOrFail($ids["note"]), auth()->user());'."\n"
            .($pause ? '    '.self::WAIT."\n" : '')
            .'});'."\n"
            .'return "ok";';
    }

    /** يدُ التعديل: طلبٌ حقيقيّ إلى `admin.inventory.adjustments.store` — تلف وحدةٍ من مسقط */
    private function adjusting(bool $pause): string
    {
        return 'DB::statement("set application_name = \'hand_adjust\'");'."\n"
            .($pause ? 'App\Models\StockAdjustment::creating(function () { '.self::WAIT.' });'."\n" : '')
            .'auth()->setUser(App\Models\User::findOrFail($ids["owner"]));'."\n"
            .'$payload = ["branch_id" => $ids["branch"], "product_id" => $ids["product"], "quantity_delta" => 1, "reason" => "تلف", "adjusted_at" => now()->toDateString()];'."\n"
            .'$request = Illuminate\Http\Request::create("/admin/inventory/adjustments", "POST", $payload, [], [], ["HTTP_ACCEPT" => "text/html", "REMOTE_ADDR" => "127.0.0.1"]);'."\n"
            .'$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);'."\n"
            .'$errors = app("session")->get("errors");'."\n"
            .'return $errors ? "refused: ".implode(" | ", $errors->all()) : "ok";';
    }

    /** يُطلق اليدين بالترتيب: الأولى حتّى تقف عند القفل، ثمّ الثانية حتّى تقف على قفل الرفّ، ثمّ يُفلت */
    private function forcedRace(string $first, string $firstName, string $second, string $secondName, array $ids): array
    {
        DB::select('select pg_advisory_lock(?)', [self::GATE]);
        $a = $this->spawn($first, $ids);
        $this->waitFor("application_name = '{$firstName}' and wait_event_type = 'Lock' and wait_event = 'advisory'", 'اليدُ الأولى لم تبلغ وقفتها');
        $b = $this->spawn($second, $ids);
        $this->waitFor("application_name = '{$secondName}' and wait_event_type = 'Lock' and wait_event in ('transactionid', 'tuple')", 'اليدُ الثانية لم تقف على قفل الرفّ');
        DB::select('select pg_advisory_unlock(?)', [self::GATE]);

        return [$this->finish($a), $this->finish($b)];
    }

    private function waitFor(string $where, string $why): void
    {
        $until = microtime(true) + 30;
        while (microtime(true) < $until) {
            if (DB::selectOne("select count(*) as n from pg_stat_activity where datname = current_database() and {$where}")->n > 0) {
                return;
            }
            usleep(20000);
        }
        DB::select('select pg_advisory_unlock_all()');
        $this->fail($why);
    }

    /** عمليّةٌ حقيقيّة بالبيئة التي تبنيها `RacesInRealProcesses` — تبدأ فورًا بلا حاجزٍ زمنيّ */
    private function spawn(string $body, array $ids): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'PATH' => (string) getenv('PATH'), 'HOME' => sys_get_temp_dir(),
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_DEBUG' => 'false', 'APP_TIMEZONE' => (string) config('app.timezone'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array', 'SESSION_DRIVER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'LOG_CHANNEL' => 'stderr', 'LOG_LEVEL' => 'error', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $script = (string) tempnam(sys_get_temp_dir(), 'adjrace');
        file_put_contents($script, "<?php\n".'[$self, $root, $ids] = $argv; $ids = json_decode($ids, true);'
            ."\nrequire \$root.'/vendor/autoload.php'; \$app = require \$root.'/bootstrap/app.php';"
            ."\n\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap(); app()->setLocale('ar');"
            ."\nuse Illuminate\\Support\\Facades\\DB;"
            ."\nfunction __hand(\$ids) {\n{$body}\n}"
            ."\ntry { echo __hand(\$ids); } catch (Throwable \$e) { \$m = \$e->getMessage(); echo (str_contains(\$m, '40P01') || stripos(\$m, 'deadlock') !== false) ? 'deadlock' : get_class(\$e).': '.mb_substr(\$m, 0, 200); }\n");
        $proc = proc_open([PHP_BINARY, $script, base_path(), json_encode($ids)], [1 => ['pipe', 'w'], 2 => ['file', $script.'.err', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc);

        return [$proc, $pipes, $script];
    }

    private function finish(array $run): string
    {
        [$proc, $pipes, $script] = $run;
        $out = trim((string) stream_get_contents($pipes[1]));
        fclose($pipes[1]);
        proc_close($proc);
        $log = (string) @file_get_contents($script.'.err');
        @unlink($script);
        @unlink($script.'.err');
        $this->assertStringNotContainsString('40P01', $log, 'جمودٌ في سجلّ العمليّة: '.mb_substr($log, 0, 300));

        return $out;
    }

    /** المستندُ وقيدُه ومصروفُه وكمّيّاتُه وحسابُ المخزون — بلقطةٍ متوقَّعة */
    private function assertTheAdjustmentIsPricedAt(Product $p, float $snapshot, float $cardAfter, string $why): void
    {
        $adj = StockAdjustment::sole();
        $this->assertSame(-1, (int) $adj->quantity_delta);
        $this->assertEqualsWithDelta($snapshot, (float) $adj->cost_at_time, 0.0005, $why.' — لقطةُ cost_at_time');

        // القيدُ مستندُه التعديل، ومبلغُه |الفرق| × اللقطة: مدين «مصروفات أخرى» ودائن المخزون
        $entry = JournalEntry::where('source', StockLosses::SOURCE)->where('sourceable_type', StockAdjustment::class)
            ->where('sourceable_id', $adj->id)->with('lines.account')->sole();
        $lines = $entry->lines->mapWithKeys(fn ($l) => [$l->account->system_key => [round((float) $l->debit, 3), round((float) $l->credit, 3)]])->all();
        $this->assertEquals(['other_expenses' => [$snapshot, 0.0], 'inventory' => [0.0, $snapshot]], $lines, $why.' — سطورُ القيد');
        $this->assertEqualsWithDelta($snapshot, (float) Expense::where('business_id', $this->shop->id)->sole()->amount, 0.0005, $why.' — مصروفُ الهالك');

        $fresh = $p->fresh();
        $this->assertEqualsWithDelta($cardAfter, (float) $fresh->cost, 0.0005, 'بطاقةُ التكلفة بعد الاثنين');
        $this->assertSame(5, (int) $fresh->quantity, 'الإجماليّ: 3 + 3 − 1');
        $this->assertSame(5, (int) BranchStock::where('product_id', $p->id)->sum('quantity'), 'مجموعُ الفروع = الإجماليّ');
        $this->assertSame(2, (int) BranchStock::where('product_id', $p->id)->where('branch_id', $this->muscat->id)->value('quantity'), 'خرجت وحدةٌ من مسقط');
        $this->assertEqualsWithDelta(round(5 * $cardAfter, 3), Ledger::balance($this->shop->id, 'inventory'), 0.0005, $why.' — حسابُ المخزون ≠ ما على الرفّ × بطاقته');
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);
    }

    /** ثلاثٌ بـ3.000 في مسقط (قيمة 9)، واستلامُ ثلاثٍ بـ6.000 في صلالة بانتظار الاعتماد */
    private function scene(): array
    {
        $p = $this->opening('ورد التعديل', 3.0, [$this->muscat->id => 3]);
        $note = $this->pendingReceipt($p, 3, 6.0, $this->salalah->id);

        return [$p, ['owner' => $this->owner->id, 'note' => $note->id, 'branch' => $this->muscat->id, 'product' => $p->id]];
    }

    public function test_a_receipt_approved_before_the_adjustment_takes_the_shelf_prices_it_at_the_new_card(): void
    {
        [$p, $ids] = $this->scene();

        // الاستلامُ يعتمد ويقف ممسكًا الرفّ؛ والتعديلُ يقرأ ما قبله ثمّ يقف على قفل الرفّ؛ ثمّ يُفلت
        [$r, $a] = $this->forcedRace($this->receiving(true), 'hand_receipt', $this->adjusting(false), 'hand_adjust', $ids);

        $this->assertSame(['ok', 'ok'], [$r, $a]);
        $this->assertSame(GoodsReceipts::APPROVED, GoodsReceiptNote::findOrFail($ids['note'])->status);
        // (3×3 + 3×6) / 6 = 4.500 — والوحدةُ التالفة خرجت من رفٍّ هذه بطاقتُه
        $this->assertTheAdjustmentIsPricedAt($p, 4.5, 4.5, 'التعديلُ سُعّر بالبطاقة القديمة');
    }

    public function test_an_adjustment_holding_the_shelf_before_the_receipt_is_priced_at_the_old_card_and_the_receipt_averages_after_it(): void
    {
        [$p, $ids] = $this->scene();

        // التعديلُ يقفل الرفّ ويقف قبل أن يكتب؛ والاستلامُ يقف على قفل الرفّ؛ ثمّ يُفلت
        [$a, $r] = $this->forcedRace($this->adjusting(true), 'hand_adjust', $this->receiving(false), 'hand_receipt', $ids);

        $this->assertSame(['ok', 'ok'], [$a, $r]);
        // التلفُ بـ3.000 ثمّ المتوسّط (2×3 + 3×6) / 5 = 4.800
        $this->assertTheAdjustmentIsPricedAt($p, 3.0, 4.8, 'تعديلٌ سبق الاستلام');
    }

    public function test_without_a_receipt_the_adjustment_writes_what_it_always_wrote(): void
    {
        [$p, $ids] = $this->scene();
        $this->actingAs($this->owner)->post(route('admin.inventory.adjustments.store'), [
            'branch_id' => $ids['branch'], 'product_id' => $p->id, 'quantity_delta' => 1, 'reason' => 'تلف', 'adjusted_at' => now()->toDateString(),
        ])->assertSessionHasNoErrors();

        $adj = StockAdjustment::sole();
        $this->assertSame(3.0, (float) $adj->cost_at_time);
        $this->assertSame(3.0, (float) Expense::where('business_id', $this->shop->id)->sole()->amount);
        $this->assertSame(6.0, Ledger::balance($this->shop->id, 'inventory'));
        $this->assertSame(2, (int) $p->fresh()->quantity);
    }
}
