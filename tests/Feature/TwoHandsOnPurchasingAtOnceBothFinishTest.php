<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\GoodsReceiptNote;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderItem;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\GoodsReceipts;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * يدان في المشتريات في اللحظة نفسها في متجرٍ واحد — تكتملان كلتاهما.
 *
 * ═══ الخلل ═══
 *
 * اعتمادُ استلام البضاعة (`GoodsReceipts::approve`) وسندُ المورّد مع «اعتمِد الآن»
 * (`SupplierInvoiceController::store`) يكتبان صفًّا بمعرّف المتجر أوّلًا (حركة مخزون / السند) —
 * فيمسكان صفَّ المتجر بقفل مشاركة (المفتاح الأجنبيّ) — ثمّ يطلب `Ledger::post` قفلَه كاملًا.
 * يدان معًا: كلٌّ تمسك المشاركةَ وتنتظر الأخرى فتُسقط PostgreSQL إحداهما (40P01).
 * ورقمُ GRN كان يُقرأ «آخرُ رقم + ١» بلا قفل فيأخذه طلبان معًا ويسقط الثاني بخرق الفهرس الفريد.
 *
 * ═══ ما يثبته ═══
 *
 * عمليّاتٌ حقيقيّة باتّصالاتٍ مستقلّة على PostgreSQL، وكلُّ يدٍ تتمهّل بعد أوّل كتابة — فتتقاطع اليدان حتمًا.
 */
class TwoHandsOnPurchasingAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;

    private Branch $branch;

    private Supplier $supplier;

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
        $this->supplier = Supplier::create(['business_id' => $shop->id, 'name' => 'ورد الخليج']);

        return [$shop, $owner];
    }

    /** أمرُ شراءٍ بصنفٍ خاصّ به: خمسُ ربطاتٍ في العشرين، الربطةُ بستّة — يدخل الرفَّ ١٠٠ حبّة بقيمة ٣٠ */
    private function order(Business $shop, int $n): PurchaseOrder
    {
        $product = Product::create(['business_id' => $shop->id, 'name' => 'وردة '.$n, 'sku' => 'FLW-'.$n, 'price' => 1, 'cost' => 0, 'quantity' => 0]);
        $po = PurchaseOrder::create([
            'business_id' => $shop->id, 'branch_id' => $this->branch->id, 'number' => 'PO-'.str_pad((string) $n, 4, '0', STR_PAD_LEFT),
            'supplier_id' => $this->supplier->id, 'supplier_name' => $this->supplier->name,
            'status' => 'مُرسل', 'total' => 30, 'ordered_at' => now(),
        ]);
        PurchaseOrderItem::create(['purchase_order_id' => $po->id, 'product_id' => $product->id, 'name' => 'وردة '.$n, 'cost' => 6, 'quantity' => 5, 'units_per_purchase_unit' => 20]);

        return $po->fresh('items');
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

    public function test_two_hands_approving_two_receipts_at_the_same_moment_both_finish(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-purchasing.test');
        $notes = [];
        for ($n = 1; $n <= 4; $n++) {
            $po = $this->order($shop, $n);
            $notes[] = GoodsReceipts::record($po, [$po->items->first()->id => 5], [], $owner)->id;
        }

        $act = fn (array $ids) => sprintf('$ids = %s; App\Support\GoodsReceipts::approve(App\Models\GoodsReceiptNote::findOrFail($ids[$i]), $user);', var_export($ids, true));
        $holds = [['created', \App\Models\InventoryMovement::class]];
        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $act([$notes[0], $notes[1]]), 2, $startAt, 400, $holds),
            $this->hand($owner->id, $act([$notes[2], $notes[3]]), 2, $startAt, 400, $holds),
        ]);

        $this->assertSame(['ok', 'ok', 'ok', 'ok'], $said, 'اعتمادٌ سقط');
        $this->assertSame(4, GoodsReceiptNote::where('business_id', $shop->id)->where('status', GoodsReceipts::APPROVED)->count());
        $this->assertSame([100, 100, 100, 100], Product::where('business_id', $shop->id)->orderBy('id')->pluck('quantity')->map(fn ($q) => (int) $q)->all());
        $this->assertJournalIsWhole($shop, 4);
        $this->assertSame(120000, $this->balance($shop, 'inventory'));
        $this->assertSame(-120000, $this->balance($shop, 'goods_received_not_invoiced'));
    }

    public function test_two_hands_writing_receipts_at_the_same_moment_never_share_a_number(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-purchasing.test');
        $orders = [];
        for ($n = 1; $n <= 4; $n++) {
            $po = $this->order($shop, $n);
            $orders[] = [$po->id, $po->items->first()->id];
        }

        $act = fn (array $pair) => sprintf('$p = %s; $po = App\Models\PurchaseOrder::findOrFail($p[$i][0]); App\Support\GoodsReceipts::record($po, [$p[$i][1] => 5], [], $user);', var_export($pair, true));
        // التمهّلُ قبل الإدراج — أي بعد أن قرأ كلٌّ «آخرَ رقم» — فيقرأ الاثنان الرقمَ نفسه
        $holds = [['creating', GoodsReceiptNote::class]];
        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $act([$orders[0], $orders[1]]), 2, $startAt, 300, $holds),
            $this->hand($owner->id, $act([$orders[2], $orders[3]]), 2, $startAt, 300, $holds),
        ]);

        $this->assertSame(['ok', 'ok', 'ok', 'ok'], $said, 'استلامٌ لم يُكتب');
        $numbers = GoodsReceiptNote::where('business_id', $shop->id)->pluck('number')->all();
        $this->assertCount(4, array_unique($numbers), 'رقمُ GRN واحدٌ لورقتين: '.implode(',', $numbers));
        sort($numbers);
        $this->assertSame(['GRN-000001', 'GRN-000002', 'GRN-000003', 'GRN-000004'], $numbers);
    }

    public function test_two_hands_saving_and_approving_a_supplier_invoice_at_the_same_moment_both_finish(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-purchasing.test');

        $act = fn (string $tag) => sprintf('$r = app(App\Http\Controllers\Admin\Purchasing\SupplierInvoiceController::class)->store($post(["supplier_id" => %d,'
            .' "supplier_ref" => %s."-".$i, "issued_at" => "2027-02-10", "subtotal" => "12.500", "tax" => "0", "approve_now" => 1, "override_reason" => "اعتمادُ اختبار"]));'
            .' if ($r->getSession()->has("errors")) { throw new RuntimeException(json_encode($r->getSession()->get("errors")->getMessages(), JSON_UNESCAPED_UNICODE)); }',
            $this->supplier->id, var_export($tag, true));
        $holds = [['created', SupplierInvoice::class]];
        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $act('A'), 2, $startAt, 400, $holds),
            $this->hand($owner->id, $act('B'), 2, $startAt, 400, $holds),
        ]);

        $this->assertSame(['ok', 'ok', 'ok', 'ok'], $said, 'سندٌ لم يُكتب');
        $this->assertSame(4, SupplierInvoice::where('business_id', $shop->id)->where('approval_status', 'معتمد')->count());
        $this->assertJournalIsWhole($shop, 4);
        $this->assertSame(-50000, $this->balance($shop, 'payable'));
    }
}
