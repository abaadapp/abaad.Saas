<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Expense;
use App\Models\GoodsReceiptNote;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderItem;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\StockAdjustment;
use App\Models\Supplier;
use App\Models\Transaction;
use App\Models\User;
use App\Support\BoutiqueDues;
use App\Support\Boutiques;
use App\Support\GoodsReceipts;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * كلُّ الأبواب التي صار قفلُ المتجر يسبق كتابتَها — معًا، في متجرٍ واحد، وعلى الصنف نفسه، في اللحظة نفسها.
 *
 * كلُّ إصلاحٍ من #444…#450 مُثبَتٌ وحده بيدين على بابه. وهذا يثبت أنّها لا تتقاطع مجتمعةً:
 * بيعُ الصندوق (الرفّ ثمّ المتجر)، تعديلُ المخزون، اعتمادُ استلام البضاعة، فوترةُ الشهر، المصروف،
 * واسترداد بوتيكين — سبعُ أيدٍ، كلٌّ تتمهّل بعد كتابتها، فلو خالف بابٌ ترتيبَ الأقفال لسقطت يدٌ بـ40P01.
 *
 * PostgreSQL وحدها (SQLite لا تُبقي معاملتين مفتوحتين معًا).
 */
class EveryDoorOnOneShopAtOnceFinishesTest extends TestCase
{
    use DatabaseTruncation;

    private const PERIOD = '2027-02';

    private Business $shop;

    private User $owner;

    private Branch $branch;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@every-door.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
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

    /** رصيدٌ للمتجر على بوتيك: باقةٌ فيها قطعتُه بيعت وسُدّدت ورقتُها ثمّ رُدّت */
    private function boutiqueWithCredit(string $name): Boutique
    {
        $b = Boutique::create(['business_id' => $this->shop->id, 'name' => $name, 'commission_rate' => 20, 'active' => true, 'returns_terms' => 'all', 'returns_terms_ref' => 'عقد 7']);
        $silver = Product::create(['business_id' => $this->shop->id, 'name' => 'قطعة '.$name, 'price' => 7, 'cost' => 0, 'quantity' => 999, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $b->id]);
        $set = Product::create(['business_id' => $this->shop->id, 'name' => 'باقة '.$name, 'price' => 20, 'cost' => 1, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $set->id, 'component_product_id' => $silver->id, 'quantity' => 1, 'wastage_percent' => 0]);
        $this->postJson('/pos/checkout', [
            'items' => [['id' => $set->id, 'name' => $set->name, 'qty' => 1, 'price' => 20], ['id' => $silver->id, 'name' => $silver->name, 'qty' => 1, 'price' => 7]],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('c', true),
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->orderByDesc('id')->firstOrFail();
        BoutiqueDues::pay(Boutiques::settle($this->shop->fresh(), $b, self::PERIOD)->fresh(), 'نقدي');
        $items = OrderItem::where('order_id', $order->id)->whereNotNull('boutique_id')->get();
        OrderCorrection::cancel($order->fresh(), 'رُدّ', boutiqueReturned: true, boutiqueLines: $items->mapWithKeys(fn ($i) => [$i->id => ['sellable' => (int) $i->quantity, 'damaged' => 0]])->all());
        $this->assertGreaterThan(0, array_sum(BoutiqueDues::credits($this->shop->id, $b->id)), 'لا رصيدَ للمتجر على '.$name);

        return $b;
    }

    /**
     * يدٌ تعمل `$count` مرّة — عمليّةٌ أخرى بتطبيقها واتّصالها، وتتمهّل بعد كلّ كتابةٍ من `$holds`.
     *
     * @param  list<class-string>  $holds
     * @return array{0: resource, 1: array<int, resource>}
     */
    private function hand(string $act, int $count, float $startAt, int $holdMs, array $holds): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_TIMEZONE' => (string) config('app.timezone'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'SESSION_DRIVER' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $hooks = '';
        foreach ($holds as $class) {
            $hooks .= sprintf(' %s::created($hold);', $class);
        }
        $code = sprintf(
            'require %s; $app = require %s; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();'
            .' Illuminate\Support\Carbon::setTestNow("2027-02-10 10:00:00"); app()->setLocale("ar");'
            .' Illuminate\Support\Facades\Auth::loginUsingId(%d); $user = auth()->user();'
            .' $hold = function () { usleep(%d * 1000); };%s'
            .' $post = function (array $input) { $request = Illuminate\Http\Request::create("/x", "POST", $input);'
            .'   $request->setLaravelSession(app("session.store")); $request->setUserResolver(fn () => auth()->user()); app()->instance("request", $request); return $request; };'
            .' $noErrors = function ($r) { if ($r->getSession()->has("errors")) { throw new RuntimeException(json_encode($r->getSession()->get("errors")->getMessages(), JSON_UNESCAPED_UNICODE)); } };'
            .' while (microtime(true) < %F) { usleep(300); }'
            .' $out = []; for ($i = 0; $i < %d; $i++) {'
            .'   try { %s $out[] = "ok"; }'
            .'   catch (Illuminate\Validation\ValidationException $e) { $out[] = "refused: ".json_encode($e->errors(), JSON_UNESCAPED_UNICODE); }'
            .'   catch (Throwable $e) { $out[] = "failed: ".get_class($e).": ".mb_substr($e->getMessage(), 0, 200); }'
            .' } echo json_encode($out, JSON_UNESCAPED_UNICODE);',
            var_export(base_path('vendor/autoload.php'), true), var_export(base_path('bootstrap/app.php'), true),
            $this->owner->id, $holdMs, $hooks, $startAt, $count, $act,
        );
        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc, 'تعذّر تشغيل اليد');

        return [$proc, $pipes];
    }

    private function mils(string|float|null $value): int
    {
        return (int) round(((float) $value) * 1000);
    }

    public function test_a_sale_a_stock_change_a_receipt_a_month_bill_an_expense_and_two_boutique_refunds_at_once_all_finish(): void
    {
        $bid = $this->shop->id;
        $rose = Product::create(['business_id' => $bid, 'name' => 'ورد أحمر', 'sku' => 'ROSE', 'price' => 9, 'cost' => 5, 'quantity' => 500, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        $company = Customer::create(['language' => 'ar', 'business_id' => $bid, 'name' => 'شركة ABC', 'phone' => '92222224', 'allow_credit_sales' => true, 'monthly_billing' => true, 'payment_terms_days' => 30]);
        $supplier = Supplier::create(['business_id' => $bid, 'name' => 'ورد الخليج']);

        // ثلاث بيعاتٍ آجلة للصنف نفسه — تُفوتَر في السباق
        $credit = [];
        for ($k = 0; $k < 3; $k++) {
            $this->postJson('/pos/checkout', ['items' => [['id' => $rose->id, 'name' => 'ورد أحمر', 'qty' => 2, 'price' => 9]], 'payment_method' => 'نقدي', 'credit' => true, 'customer_id' => $company->id])->assertOk();
            $credit[] = (int) Order::latest('id')->value('id');
        }
        // ثلاثة سندات استلامٍ للصنف نفسه — تُعتمد في السباق (٥ وحدات شراء × ٢٠ = ١٠٠ قطعة لكلٍّ)
        $notes = [];
        for ($n = 1; $n <= 3; $n++) {
            $po = PurchaseOrder::create(['business_id' => $bid, 'branch_id' => $this->branch->id, 'number' => 'PO-000'.$n, 'supplier_id' => $supplier->id, 'supplier_name' => $supplier->name, 'status' => 'مُرسل', 'total' => 30, 'ordered_at' => now()]);
            PurchaseOrderItem::create(['purchase_order_id' => $po->id, 'product_id' => $rose->id, 'name' => 'ورد أحمر', 'cost' => 6, 'quantity' => 5, 'units_per_purchase_unit' => 20]);
            $po = $po->fresh('items');
            $notes[] = GoodsReceipts::record($po, [$po->items->first()->id => 5], [], $this->owner)->id;
        }
        $a = $this->boutiqueWithCredit('لمى');
        $b = $this->boutiqueWithCredit('سلمى');

        $before = (float) $rose->fresh()->quantity;
        $ordersBefore = Order::where('business_id', $bid)->count();
        $entriesBefore = JournalEntry::where('business_id', $bid)->count();

        $sale = sprintf('$r = app(App\Http\Controllers\Pos\PosController::class)->checkout($post(["items" => [["id" => %d, "name" => "ورد أحمر", "qty" => 1, "price" => 9]], "payment_method" => "نقدي", "client_uuid" => uniqid("s", true)]));'
            .' if (($r->getData(true)["ok"] ?? false) !== true) { throw new RuntimeException(json_encode($r->getData(true), JSON_UNESCAPED_UNICODE)); }', $rose->id);
        $adjust = sprintf('$noErrors(app(App\Http\Controllers\Admin\Inventory\StockAdjustmentController::class)->store($post(["branch_id" => %d, "product_id" => %d, "quantity_delta" => 3, "reason" => "تصحيح", "adjusted_at" => "2027-02-10"])));', $this->branch->id, $rose->id);
        $approve = sprintf('$ids = %s; App\Support\GoodsReceipts::approve(App\Models\GoodsReceiptNote::findOrFail($ids[$i]), $user);', var_export($notes, true));
        $bill = sprintf('$ids = %s; $noErrors(app(App\Http\Controllers\Admin\ReceivablesController::class)->bill($post(["order_ids" => [$ids[$i]]]), %d));', var_export($credit, true), $company->id);
        $expense = 'app(App\Http\Controllers\Admin\ExpenseController::class)->store($post(["type" => "إيجار", "amount" => "1.500", "method" => "نقدي", "spent_at" => "2027-02-10"]));';
        $refund = fn (Boutique $x) => sprintf('App\Support\BoutiqueDues::refund(App\Models\Business::find(%d), App\Models\Boutique::find(%d), "نقدي");', $bid, $x->id);

        $holds = [InventoryMovement::class, Expense::class, Transaction::class, CustomerInvoice::class, BoutiqueSettlement::class, Order::class, StockAdjustment::class];
        // التمهّلُ يُصفَّر (EVERY_DOOR_HOLD_MS=0) لقياس الزمن الفعليّ بلا تمهّلٍ مصطنع
        $holdMs = (int) (getenv('EVERY_DOOR_HOLD_MS') !== false ? getenv('EVERY_DOOR_HOLD_MS') : 120);
        $startAt = microtime(true) + 5;
        $started = microtime(true);
        $hands = [
            'sale' => $this->hand($sale, 3, $startAt, $holdMs, $holds),
            'adjust' => $this->hand($adjust, 3, $startAt, $holdMs, $holds),
            'approve' => $this->hand($approve, 3, $startAt, $holdMs, $holds),
            'bill' => $this->hand($bill, 3, $startAt, $holdMs, $holds),
            'expense' => $this->hand($expense, 3, $startAt, $holdMs, $holds),
            'refundA' => $this->hand($refund($a), 1, $startAt, $holdMs, $holds),
            'refundB' => $this->hand($refund($b), 1, $startAt, $holdMs, $holds),
        ];
        $said = [];
        foreach ($hands as $door => [$proc, $pipes]) {
            $out = stream_get_contents($pipes[1]);
            $err = stream_get_contents($pipes[2]);
            $this->assertSame(0, proc_close($proc), "سقطت يدُ {$door}: ".mb_substr((string) $err.(string) $out, 0, 800));
            $said[$door] = json_decode((string) $out, true, flags: JSON_THROW_ON_ERROR);
        }
        fwrite(STDERR, sprintf("\n[every-door] 17 عمليّة بسبع أيدٍ: %.1f ثانية بعد الانطلاق\n", microtime(true) - $startAt));

        foreach ($said as $door => $answers) {
            $this->assertSame(array_fill(0, count($answers), 'ok'), $answers, "بابُ {$door} سقط أو رُفض");
        }

        // الرفّ: ناقص ٣ بيعات، زائد ٣ تعديلات × ٣، زائد ٣ استلامات × ١٠٠
        $this->assertSame($before - 3 + 9 + 300, (float) $rose->fresh()->quantity, 'كمّيّةُ الصنف ليست حاصلَ ما جرى عليه');
        $this->assertSame(3, Order::where('business_id', $bid)->count() - $ordersBefore, 'بيعةٌ لم تُكتب أو كُتبت مرّتين');
        $this->assertSame(3, GoodsReceiptNote::where('business_id', $bid)->where('status', GoodsReceipts::APPROVED)->count(), 'استلامٌ لم يُعتمد');
        $this->assertSame(3, CustomerInvoice::where('business_id', $bid)->where('status', CustomerInvoice::ISSUED)->count(), 'فاتورةُ شهرٍ لم تصدر');
        $this->assertSame(3, Expense::where('business_id', $bid)->where('type', 'إيجار')->count(), 'مصروفٌ لم يُكتب');
        $this->assertSame([0.0, 0.0], [(float) array_sum(BoutiqueDues::credits($bid, $a->id)), (float) array_sum(BoutiqueDues::credits($bid, $b->id))], 'رصيدُ بوتيكٍ لم يُستردّ');

        // الأرقام: لا رقمَ لاثنين في أيّ سلسلة
        foreach ([
            'INV' => Order::where('business_id', $bid)->pluck('number'),
            'SA' => StockAdjustment::where('business_id', $bid)->pluck('number'),
            'CINV' => CustomerInvoice::where('business_id', $bid)->pluck('number'),
            'EXP' => Expense::withTrashed()->where('business_id', $bid)->whereNotNull('reference')->pluck('reference'),
            'TRX' => Transaction::withTrashed()->where('business_id', $bid)->where('reference', 'like', 'TRX-%')->pluck('reference'),
            'JV' => JournalEntry::where('business_id', $bid)->pluck('number'),
        ] as $series => $numbers) {
            $this->assertSame($numbers->count(), $numbers->unique()->count(), "رقمٌ مكرّر في سلسلة {$series}: ".$numbers->implode(','));
        }

        // الدفتر: كلُّ قيدٍ متوازنٌ بالبيسة، والميزانُ متوازن
        $entries = JournalEntry::where('business_id', $bid)->get();
        $this->assertGreaterThan($entriesBefore, $entries->count());
        $debit = $credit = 0;
        foreach ($entries as $entry) {
            $lines = JournalLine::where('journal_entry_id', $entry->id)->get();
            $d = $lines->sum(fn ($l) => $this->mils($l->debit));
            $c = $lines->sum(fn ($l) => $this->mils($l->credit));
            $this->assertSame($d, $c, 'قيدٌ غيرُ متوازن: '.$entry->number);
            $debit += $d;
            $credit += $c;
        }
        $this->assertSame($debit, $credit, 'ميزانُ المراجعة غيرُ متوازن');
    }
}
