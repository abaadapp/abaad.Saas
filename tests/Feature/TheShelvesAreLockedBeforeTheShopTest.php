<?php

namespace Tests\Feature;

use App\Models\Addon;
use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\BoutiquePieceCheck;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Coupon;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\DeliveryNote;
use App\Models\Order;
use App\Models\Plan;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Models\WhatsAppChat;
use App\Models\WhatsAppOrderSession;
use App\Support\AccountingPolicies;
use App\Support\BoutiqueDues;
use App\Support\BranchTransfers;
use App\Support\CustomerInvoices;
use App\Support\InvoiceStock;
use App\Support\Ledger;
use App\Support\MarketingSettings;
use App\Support\OrderCorrection;
use App\Support\PlanFeatures;
use App\Support\StockCounts;
use App\Support\StockLedger;
use App\Support\WhatsAppOrderCheckout;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * عقدُ `StockLedger::lockShelves`: صفوفُ الأصناف بترتيب الرقم، داخل معاملة، وقبل صفّ المتجر.
 *
 * يُقرأ ما تسأله المعاملةُ نفسُها من القاعدة بترتيبه: أوّلُ سؤالٍ عن صفّ المتجر لا يسبق قفلَ الرفّ.
 * وكلُّ من ينادي `lockShelves` في التطبيق له حالةٌ هنا — بابٌ جديدٌ يُناديه يُسقط
 * `test_every_caller_has_its_case` حتى تُضاف حالتُه.
 *
 * وعلى SQLite وPostgreSQL كلتيهما. والسباقُ الحقيقيّ في `ABoutiquePieceReturnAndItsShelfAtOnceBothFinishTest`.
 */
class TheShelvesAreLockedBeforeTheShopTest extends TestCase
{
    use RefreshDatabase;
    use TurnsAccountingPoliciesOn;

    /** من ينادي `lockShelves` — وحالتُه في هذا الملفّ */
    private const CALLERS = [
        'app/Http/Controllers/Admin/BoutiqueController.php' => 'test_linking_goods_to_a_boutique_locks_their_shelves_before_the_boutique',
        'app/Http/Controllers/Admin/Inventory/StockAdjustmentController.php' => 'test_a_stock_adjustment_locks_its_shelf_before_the_shop_and_before_it_writes',
        'app/Http/Controllers/Admin/InventoryController.php' => 'test_a_stocktake_locks_its_shelves_before_the_shop_and_before_it_writes',
        'app/Http/Controllers/Admin/ProductImportExportController.php' => 'test_a_product_import_and_its_undo_lock_their_shelves_before_the_shop_and_before_they_write',
        'app/Support/BoutiqueDues.php' => 'test_a_piece_back_on_the_shelf_locks_its_shelf_before_the_shop',
        'app/Support/BoutiqueReturns.php' => 'test_an_unverified_boutique_piece_received_later_locks_its_shelf_then_the_shop_then_its_row',
        'app/Support/BranchTransfers.php' => 'test_a_transfer_carried_out_at_once_locks_its_shelves_before_it_numbers_under_the_shop',
        'app/Support/CustomerInvoices.php' => 'test_an_invoice_locks_its_shelves_before_it_writes_or_touches_the_shop',
        'app/Support/GoodsReceipts.php' => 'test_approving_a_receipt_locks_its_shelves_before_the_shop_and_before_it_writes',
        'app/Support/InvoiceDeliveries.php' => 'test_a_delivery_note_and_its_cancellation_lock_their_shelves_before_the_shop',
        'app/Support/InvoiceStock.php' => 'test_an_invoice_that_takes_stock_locks_all_it_moves_before_the_shop_on_issue_and_on_cancel',
        'app/Support/OrderCorrection.php' => 'test_a_cancel_locks_every_shelf_it_returns_to_then_its_coupon_then_the_shop_before_it_writes',
        'app/Support/SaleLines.php' => 'test_a_till_a_website_and_a_corrected_line_lock_what_they_sell_and_what_it_consumes_at_once_before_the_shop',
        'app/Support/StockCounts.php' => 'test_an_approved_stock_count_locks_its_shelves_before_the_shop',
        'app/Support/WhatsAppOrderCheckout.php' => 'test_a_whatsapp_invoice_locks_its_shelves_before_its_new_customer_and_the_shop',
    ];

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@shelves.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, ?Boutique $of = null): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $of?->id]);
    }

    /**
     * ما سألته المعاملةُ (لا ما قبلها) بترتيبه — و`[أوّلُ قفلٍ للرفّ، أوّلُ سؤالٍ عن المتجر]`.
     *
     * والرفُّ قفلُ `lockShelves` بعينه: `select "id" from "products" … order by "id"`.
     *
     * @return array{0: ?int, 1: ?int, 2: list<string>}
     */
    private function order(callable $door): array
    {
        $base = DB::transactionLevel();
        $seen = [];
        DB::listen(function (QueryExecuted $q) use (&$seen, $base) {
            if (DB::transactionLevel() > $base) {
                $seen[] = strtolower($q->sql);
            }
        });
        $door();

        $shelf = $shop = null;
        foreach ($seen as $i => $sql) {
            if ($shelf === null && str_starts_with($sql, 'select "id" from "products"') && str_contains($sql, 'order by "id"')) {
                $shelf = $i;
            }
            if ($shop === null && str_contains($sql, 'from "businesses"')) {
                $shop = $i;
            }
        }

        return [$shelf, $shop, $seen];
    }

    public function test_lock_shelves_locks_each_shelf_once_in_id_order_and_changes_nothing(): void
    {
        $a = $this->product('أ', 1);
        $b = $this->product('ب', 1);
        $other = Business::create(['name' => 'آخر', 'type' => 'عام', 'status' => 'نشط']);
        $theirs = Product::create(['business_id' => $other->id, 'name' => 'لهم', 'price' => 1, 'cost' => 1, 'quantity' => 5, 'alert_qty' => 0]);
        $bindings = [];
        DB::listen(function (QueryExecuted $q) use (&$bindings) {
            if (str_contains($q->sql, '"products"')) {
                $bindings[] = [$q->sql, $q->bindings];
            }
        });

        DB::transaction(function () use ($a, $b, $theirs) {
            StockLedger::lockShelves((int) $this->shop->id, [(string) $b->id, null, 0, $a->id, $b->id, $theirs->id]);
            StockLedger::lockShelves((int) $this->shop->id, []);
        });

        $this->assertCount(1, $bindings, 'قفلُ الرفّ سؤالٌ واحد — والفارغُ لا يسأل');
        $this->assertSame([(int) $this->shop->id, (int) $a->id, (int) $b->id, (int) $theirs->id], array_map('intval', $bindings[0][1]), 'الأرقامُ لم تُفرز ولم تُصفَّ من التكرار والفراغ');
        $this->assertStringContainsString('order by "id"', strtolower($bindings[0][0]));
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->assertStringContainsString('for update', strtolower($bindings[0][0]));
        }
        // ومتجرٌ آخر لا يُقفل له صفٌّ برقمٍ أُرسل — والكمّيّاتُ كما هي
        $this->assertSame([100.0, 100.0, 5.0], [(float) $a->fresh()->quantity, (float) $b->fresh()->quantity, (float) $theirs->fresh()->quantity]);
    }

    /** وإرجاعُ قطعةٍ إلى رفّها: يقفل رفَّها قبل أن يعكس قيدَها فيمسّ المتجر — والمالُ والرفُّ كما كانا */
    public function test_a_piece_back_on_the_shelf_locks_its_shelf_before_the_shop(): void
    {
        $boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك أ', 'commission_rate' => 20, 'active' => true]);
        $piece = $this->product('قطعة', 7, $boutique);
        $bouquet = $this->product('باقة', 20);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bouquet->id, 'component_product_id' => $piece->id, 'quantity' => 1, 'wastage_percent' => 0]);
        $this->postJson('/pos/checkout', ['items' => [['id' => $bouquet->id, 'name' => 'باقة', 'qty' => 1, 'price' => 20]], 'payment_method' => 'نقدي'])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->orderByDesc('id')->firstOrFail();
        OrderCorrection::cancel($order->fresh(), 'إلغاء بلا جواب');
        $row = (int) collect(BoutiqueDues::piecesOf($order->fresh()))->first()['id'];
        $this->assertSame(99.0, (float) $piece->fresh()->quantity, 'الضابط: القطعةُ خارج الرفّ');
        $payable = round(Ledger::balance((int) $this->shop->id, 'boutique_payable'), 3);

        [$shelf, $shop, $seen] = $this->order(fn () => $this->post(route('admin.orders.boutique-pieces', $order->number), ['action' => 'returned', 'pieces' => [$row => 1]])->assertSessionHasNoErrors());

        $this->assertNotNull($shop, 'الضابط: الإرجاعُ لم يمسّ المتجر — الاختبارُ لا يقيس شيئًا');
        $this->assertNotNull($shelf, 'الإرجاعُ لم يقفل رفَّ القطعة بـlockShelves');
        $this->assertLessThan($shop, $shelf, "الإرجاعُ مسّ المتجرَ قبل أن يقفل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
        // والقطعةُ عادت مرّة، ومستحقُّها عُكس مرّة — كما كان قبل الإصلاح
        $this->assertSame(100.0, (float) $piece->fresh()->quantity);
        $this->assertSame(round($payable - 7, 3), round(Ledger::balance((int) $this->shop->id, 'boutique_payable'), 3));
        $this->assertSame(0.0, round((float) BoutiqueComponentDue::whereIn('kind', [BoutiqueComponentDue::DUE, BoutiqueComponentDue::REVERSAL])->sum('amount'), 3));
    }

    /**
     * وقطعةُ بوتيكٍ منفردةٌ أُلغيت بيعتُها بعد خروجها و«لم يُتحقَّق منها» ثمّ استُلمت:
     * رفُّها أوّلًا، ثمّ المتجر، ثمّ صفُّها — قبل أوّل كتابة. والقطعةُ عادت مرّة.
     */
    public function test_an_unverified_boutique_piece_received_later_locks_its_shelf_then_the_shop_then_its_row(): void
    {
        $boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك ب', 'commission_rate' => 20, 'active' => true]);
        $piece = $this->product('شمعة', 7, $boutique);
        $this->postJson('/pos/checkout', ['items' => [['id' => $piece->id, 'name' => 'شمعة', 'qty' => 2, 'price' => 7]], 'payment_method' => 'نقدي'])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->orderByDesc('id')->firstOrFail();
        OrderCorrection::cancel($order->fresh(), 'إلغاء بلا جواب');
        $check = BoutiquePieceCheck::where('order_id', $order->id)->sole();
        $this->assertSame(98.0, (float) $piece->fresh()->quantity, 'الضابط: القطعتان خارج الرفّ');

        [$shelf, $shop, $seen] = $this->order(fn () => $this->post(route('admin.orders.boutique-checks', $order->number), ['check' => $check->id, 'remaining' => 2, 'sellable' => 2, 'damaged' => 0, 'lost' => 0])->assertSessionHasNoErrors());

        $row = null;
        foreach ($seen as $i => $sql) {
            if ($row === null && str_contains($sql, 'from "boutique_piece_checks"')) {
                $row = $i;
            }
        }
        $this->assertNotNull($shelf, 'الاستلامُ لم يقفل رفَّ القطعة بـlockShelves');
        $this->assertNotNull($shop, 'الضابط: الاستلامُ لم يمسّ المتجر');
        $this->assertLessThan($shop, $shelf, "مسّ المتجرَ قبل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
        $this->assertLessThan($row, $shop, 'قرأ صفَّ القطعة قبل أن يقفل المتجر');
        $this->assertSame(100.0, (float) $piece->fresh()->quantity);
    }

    /**
     * وربطُ أصنافٍ ببوتيك من شاشته: يقفل رفوفَها أوّلًا ثمّ صفَّ البوتيك بالمشاركة ثمّ يكتب —
     * ولا يمسّ المتجرَ قبل الرفّ. والفكُّ يقفل الرفوفَ ولا يسأل عن البوتيك.
     */
    public function test_linking_goods_to_a_boutique_locks_their_shelves_before_the_boutique(): void
    {
        $boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك ب', 'commission_rate' => 20, 'active' => true]);
        $b = $this->product('ب', 1);
        $a = $this->product('أ', 1);

        [$shelf, $shop, $seen] = $this->order(fn () => $this->post(route('admin.boutiques.attach', $boutique->id), ['product_ids' => [$b->id, $a->id]])->assertSessionHasNoErrors());

        $held = $write = null;
        foreach ($seen as $i => $sql) {
            if ($held === null && str_contains($sql, 'from "boutiques"')) {
                $held = $i;
            }
            if ($write === null && str_starts_with($sql, 'update "products"')) {
                $write = $i;
            }
        }
        $this->assertNotNull($shelf, 'الربطُ لم يقفل رفوفَ أصنافه بـlockShelves');
        $this->assertNotNull($held, 'الربطُ لم يُمسك صفَّ البوتيك في معاملته');
        $this->assertNotNull($write, 'الضابط: الربطُ لم يكتب في معاملته');
        $this->assertLessThan($held, $shelf, "الربطُ أمسك البوتيكَ قبل رفوف أصنافه:\n".implode("\n", $seen));
        $this->assertLessThan($write, $held, "الربطُ كتب قبل أن يُمسك البوتيك:\n".implode("\n", $seen));
        if ($shop !== null) {
            $this->assertLessThan($shop, $shelf, 'الربطُ مسّ المتجرَ قبل الرفّ');
        }
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->assertStringContainsString('for share', $seen[$held], 'صفُّ البوتيك يُمسك بالمشاركة لا بالتعديل — فلا يردّ بيعًا يكتب إليه');
        }
        $this->assertSame([(int) $boutique->id, (int) $boutique->id], [(int) $a->fresh()->boutique_id, (int) $b->fresh()->boutique_id]);

        // والفكُّ: رفوفٌ ولا سؤالَ عن البوتيك — بوتيكٌ حُذف يُفكّ عنه ما بقي بلا رفض
        [$shelf, , $seen] = $this->order(fn () => $this->post(route('admin.boutiques.attach', $boutique->id), ['product_ids' => [$a->id], 'detach' => 1])->assertSessionHasNoErrors());
        $this->assertNotNull($shelf, 'الفكُّ لم يقفل الرفّ');
        $this->assertSame([], array_values(array_filter($seen, fn ($q) => str_contains($q, 'from "boutiques"'))), 'الفكُّ سأل عن البوتيك في معاملته');
        $this->assertNull($a->fresh()->boutique_id);
    }

    /**
     * وأوّلُ كتابةٍ في المعاملة — كتابةُ صفٍّ يشير إلى المتجر بمفتاحه تطلب صفَّه كما يطلبه القفل.
     *
     * @param  list<string>  $seen
     */
    /** مواضعُ كلِّ أقفال `lockShelves` فيما سألته المعاملة — لا قفلَ للرفّ بعد المتجر */
    private function shelfLockPositions(array $seen): array
    {
        return array_keys(array_filter($seen, fn (string $sql) => str_starts_with($sql, 'select "id" from "products"') && str_contains($sql, 'order by "id"')));
    }

    private function firstWrite(array $seen): ?int
    {
        foreach ($seen as $i => $sql) {
            if (preg_match('/^(insert|update|delete)\b/', $sql)) {
                return $i;
            }
        }

        return null;
    }

    /** وفاتورةٌ من الشاشة تُكتب وتُصدَر: تقفل أصنافَ بنودها قبل أن تكتب شيئًا أو تمسّ المتجر — والمالُ والرفُّ كما كانا */
    public function test_an_invoice_locks_its_shelves_before_it_writes_or_touches_the_shop(): void
    {
        $item = $this->product('مزهريّة', 10);
        $other = $this->product('شمعة', 3);
        $company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);

        [$shelf, $shop, $seen] = $this->order(fn () => $this->post(route('admin.customerInvoices.store'), [
            'customer_id' => $company->id, 'payment_method' => 'آجل', 'issued_at' => '2027-02-10', 'issue' => true,
            'items' => [
                ['product_id' => $other->id, 'description' => 'شمعة', 'quantity' => 2, 'unit_price' => 3],
                ['product_id' => $item->id, 'description' => 'مزهريّة', 'quantity' => 1, 'unit_price' => 10],
            ],
        ])->assertSessionHasNoErrors());
        $write = $this->firstWrite($seen);

        $this->assertNotNull($shop, 'الضابط: الإصدارُ لم يمسّ المتجر — الاختبارُ لا يقيس شيئًا');
        $this->assertNotNull($write, 'الضابط: لم يُكتب شيء');
        $this->assertNotNull($shelf, 'الفاتورةُ لم تقفل أصنافَ بنودها بـlockShelves');
        $this->assertLessThan($shop, $shelf, "الفاتورةُ مسّت المتجرَ قبل أن تقفل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
        $this->assertLessThan($write, $shelf, "الفاتورةُ كتبت قبل أن تقفل الرفّ:\n".implode("\n", array_slice($seen, 0, $write + 1)));
        // والورقةُ كما كانت: صدرت بمبلغها، ولا يتحرّك بها رفّ
        $paper = CustomerInvoice::where('business_id', $this->shop->id)->firstOrFail();
        $this->assertSame([CustomerInvoice::ISSUED, '16.000'], [$paper->status, number_format((float) $paper->total, 3, '.', '')]);
        $this->assertSame([100.0, 100.0], [(float) $item->fresh()->quantity, (float) $other->fresh()->quantity]);
    }

    /** وفوترةُ الشهر (`consolidate`): تقفل الطلباتِ ثمّ رفوفَ أصنافها ثمّ المتجر — لا المتجرَ قبل الرفّ */
    public function test_billing_the_month_locks_the_shelves_of_its_orders_before_the_shop(): void
    {
        $item = $this->product('مزهريّة', 10);
        $company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222223', 'allow_credit_sales' => true, 'monthly_billing' => true, 'payment_terms_days' => 30]);
        $this->postJson('/pos/checkout', [
            'items' => [['id' => $item->id, 'name' => 'مزهريّة', 'qty' => 2, 'price' => 10]],
            'payment_method' => 'نقدي', 'credit' => true, 'customer_id' => $company->id,
        ])->assertOk();
        $orderId = (int) Order::latest('id')->value('id');

        [$shelf, $shop, $seen] = $this->order(fn () => CustomerInvoices::consolidate($company, [$orderId], [], $this->owner->id));

        $this->assertNotNull($shop, 'الضابط: الفوترةُ لم تمسّ المتجر — الاختبارُ لا يقيس شيئًا');
        $this->assertNotNull($shelf, 'فوترةُ الشهر لم تقفل أصنافَ طلباتها بـlockShelves');
        $this->assertLessThan($shop, $shelf, "فوترةُ الشهر مسّت المتجرَ قبل أن تقفل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
        $paper = CustomerInvoice::where('business_id', $this->shop->id)->where('status', CustomerInvoice::ISSUED)->latest('id')->firstOrFail();
        $this->assertSame('20.000', number_format((float) $paper->total, 3, '.', ''));
    }

    /** ومذكّرةُ تسليم الفاتورة وإلغاؤها: تقفلان رفَّ ما تُخرجانه أو تردّانه قبل المتجر وقبل أن تكتبا */
    public function test_a_delivery_note_and_its_cancellation_lock_their_shelves_before_the_shop(): void
    {
        $item = $this->product('صودا كاوية — برميل', 120);
        $branch = Branch::where('business_id', $this->shop->id)->firstOrFail();
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $branch->id, 'product_id' => $item->id, 'quantity' => 100]);
        $company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'مصنع', 'phone' => '93333333', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->post(route('admin.customerInvoices.store'), [
            'customer_id' => $company->id, 'payment_method' => 'آجل', 'issued_at' => '2027-02-10', 'issue' => true,
            'items' => [['product_id' => $item->id, 'description' => 'صودا كاوية — برميل', 'quantity' => 4, 'unit_price' => 120]],
        ])->assertSessionHasNoErrors();
        $invoice = CustomerInvoice::where('business_id', $this->shop->id)->firstOrFail();
        $line = $invoice->items()->firstOrFail();

        foreach ([
            'المذكّرة' => fn () => $this->post(route('admin.deliveryNotes.store', $invoice->id), [
                'quantities' => [$line->id => 3], 'delivered_at' => '2027-02-10',
            ])->assertSessionHasNoErrors(),
            'إلغاؤها' => fn () => $this->post(route('admin.deliveryNotes.cancel', DeliveryNote::where('business_id', $this->shop->id)->firstOrFail()->id))
                ->assertSessionHasNoErrors(),
        ] as $what => $door) {
            [$shelf, $shop, $seen] = $this->order($door);
            $write = $this->firstWrite($seen);

            $this->assertNotNull($shop, "الضابط: {$what} لم تمسّ المتجر");
            $this->assertNotNull($write, "الضابط: {$what} لم تكتب شيئًا");
            $this->assertNotNull($shelf, "{$what} لم تقفل الرفَّ بـlockShelves");
            $this->assertLessThan($shop, $shelf, "{$what} مسّت المتجرَ قبل أن تقفل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
            $this->assertLessThan($write, $shelf, "{$what} كتبت قبل أن تقفل الرفّ:\n".implode("\n", array_slice($seen, 0, $write + 1)));
        }

        // والرفُّ كما كان: خرج ثلاثةٌ ثمّ عادت
        $this->assertSame(100.0, (float) BranchStock::where('product_id', $item->id)->value('quantity'));
    }

    /** وطلبُ واتساب من رقمٍ جديد: يقفل الرفَّ قبل أن يكتب زبونَه الجديد (وهو يشير إلى المتجر) وقبل المتجر */
    public function test_a_whatsapp_invoice_locks_its_shelves_before_its_new_customer_and_the_shop(): void
    {
        $this->shop->forceFill(['site_slug' => 'shelves-wa', 'customer_invoice_preparation_enabled' => true, 'customer_invoice_preparation_enabled_at' => now()->subDay()])->save();
        MarketingSettings::save((int) $this->shop->id, 'website', ['store_on' => '1', 'store_pay_cod' => '1', 'store_delivery_fee' => '0']);
        $item = $this->product('مزهريّة', 10);
        $branch = Branch::where('business_id', $this->shop->id)->firstOrFail();
        $chat = WhatsAppChat::create(['business_id' => $this->shop->id, 'phone_number_id' => 'PN-1', 'source_mode' => 'own', 'customer_phone' => '96891234567']);
        $session = WhatsAppOrderSession::create([
            'business_id' => $this->shop->id, 'chat_id' => $chat->id, 'customer_phone' => '96891234567', 'state' => WhatsAppOrderSession::CONFIRMING,
            'cart' => [['product_id' => $item->id, 'qty' => 1, 'addons' => []]],
            'details' => ['fulfil' => 'pickup', 'branch_id' => $branch->id, 'name' => 'مريم', 'recipient_self' => true], 'total' => 10,
        ]);
        $this->assertSame(0, Customer::where('business_id', $this->shop->id)->count(), 'الضابط: لا زبونَ لهذا الرقم بعد');

        [$shelf, $shop, $seen] = $this->order(fn () => WhatsAppOrderCheckout::invoice($this->shop->fresh(), $session));
        $write = $this->firstWrite($seen);

        $this->assertNotNull($shop, 'الضابط: الإصدارُ لم يمسّ المتجر');
        $this->assertNotNull($write, 'الضابط: لم يُكتب شيء');
        $this->assertStringStartsWith('insert into "customers"', $seen[$write], 'الضابط: أوّلُ ما يُكتب هو الزبونُ الجديد — حيث كان يُمسّ المتجرُ قبل الرفّ');
        $this->assertNotNull($shelf, 'طلبُ واتساب لم يقفل الرفَّ بـlockShelves');
        $this->assertLessThan($write, $shelf, "طلبُ واتساب كتب زبونَه قبل أن يقفل الرفّ:\n".implode("\n", array_slice($seen, 0, $write + 1)));
        $this->assertLessThan($shop, $shelf, "طلبُ واتساب مسّ المتجرَ قبل أن يقفل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
        // والورقةُ كما كانت: صدرت بما وافق عليه الزبون، والرفُّ كما هو
        $paper = CustomerInvoice::where('business_id', $this->shop->id)->firstOrFail();
        $this->assertSame([CustomerInvoice::ISSUED, '10.000'], [$paper->status, number_format((float) $paper->total, 3, '.', '')]);
        $this->assertSame(100.0, (float) $item->fresh()->quantity);
    }

    /**
     * وتحويلٌ بين الفروع يُنفَّذ لحظتَه: يقفل أصنافَه قبل أن يقفل المتجرَ ليرقّم سنده — كما
     * يفعل البيع — وإلّا أمسك المتجرَ وانتظر صنفًا يمسكه بيعٌ ينتظر المتجر
     * (`AStockDoorAndATillSaleAtOnceBothFinishTest`). وطلبٌ لا يُنفَّذ الآن لا يقفل رفًّا.
     */
    public function test_a_transfer_carried_out_at_once_locks_its_shelves_before_it_numbers_under_the_shop(): void
    {
        $plan = Plan::create(['name' => 'المؤسسات', 'monthly_price' => 1, 'yearly_price' => 10, 'code' => Plan::CODE_ENTERPRISE, 'capabilities' => PlanFeatures::keys()]);
        $this->shop->forceFill(['plan_id' => $plan->id])->save();
        $muscat = Branch::where('business_id', $this->shop->id)->firstOrFail();
        $salalah = Branch::create(['business_id' => $this->shop->id, 'name' => 'صلالة']);
        $rose = $this->product('ورد', 1);
        BranchStock::adjust((int) $this->shop->id, (int) $muscat->id, (int) $rose->id, 100);

        $carry = fn (bool $execute) => BranchTransfers::create($this->owner->fresh(), [
            'from_branch_id' => $muscat->id, 'to_branch_id' => $salalah->id,
            'lines' => [['product_id' => $rose->id, 'quantity' => 5]], 'execute' => $execute, 'self_approve' => true,
        ]);

        [$shelf, $shop, $seen] = $this->order(fn () => $carry(true));
        $this->assertNotNull($shop, 'الضابط: التحويلُ لم يمسّ المتجر');
        $this->assertNotNull($shelf, 'التحويلُ المنفَّذ لم يقفل أصنافَه بـlockShelves');
        $this->assertLessThan($shop, $shelf, "التحويلُ مسّ المتجرَ قبل أن يقفل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
        $this->assertSame(95, (int) BranchStock::where('branch_id', $muscat->id)->where('product_id', $rose->id)->value('quantity'), 'الضابط: خرجت الخمسُ من مسقط');

        // وطلبٌ يُعتمد لاحقًا لا يقفل رفًّا الآن
        [$shelf] = $this->order(fn () => $carry(false));
        $this->assertNull($shelf, 'طلبُ تحويلٍ لا يُنفَّذ الآن قفل رفًّا لا يمسّه');
    }

    /**
     * ما يقفله البابُ من الرفوف داخل معاملته، بالترتيب: كلُّ سؤالٍ عن «products» فيه قفلٌ أو هو
     * نداءُ `lockShelves`، بأرقامه — ومتى مسّ المتجر.
     *
     * @return array{0: list<array{sql: string, ids: list<int>}>, 1: ?int}
     */
    private function shelfLocks(callable $door): array
    {
        $base = DB::transactionLevel();
        $seen = [];
        DB::listen(function (QueryExecuted $q) use (&$seen, $base) {
            if (DB::transactionLevel() > $base) {
                $seen[] = [strtolower($q->sql), $q->bindings];
            }
        });
        $door();

        $locks = [];
        $shop = null;
        foreach ($seen as $i => [$sql, $bindings]) {
            $isShelf = str_starts_with($sql, 'select "id" from "products"') && str_contains($sql, 'order by "id"');
            if (str_contains($sql, 'from "products"') && ($isShelf || str_contains($sql, 'for update'))) {
                // الأوّلُ رقمُ المتجر، والباقي أرقامُ الأصناف
                $locks[] = ['sql' => $sql, 'ids' => array_map('intval', array_slice($bindings, 1)), 'at' => $i];
            }
            // قفلُ المتجر لا قراءتُه — ولا يظهر القفلُ في نصّ SQLite، فيُقاس الترتيبُ على PostgreSQL
            if ($shop === null && str_contains($sql, 'from "businesses"') && str_contains($sql, 'for update')) {
                $shop = $i;
            }
        }

        return [$locks, $shop, array_column($seen, 0)];
    }

    /**
     * ═══ والبيعُ يقفل ما يبيعه وما يستهلكه معًا — بنداءٍ واحد، قبل المتجر ═══
     *
     * كان يقفل أصنافَ البنود عند التسعير، ثمّ ما تستهلكه عند الفحص: فمزهريّةٌ بإضافةِ
     * شوكولاتة وشوكولاتةٌ بإضافةِ مزهريّة في اللحظة نفسها يقفل كلٌّ ما ينتظره الآخر
     * (`MirroredBasketsAtOnceBothFinishTest`). فالأبوابُ الثلاثة التي تسعّر ثمّ تخصم —
     * الصندوق، والموقع، والبندُ يُضاف إلى فاتورةٍ صادرة — أوّلُ قفلٍ على الرفّ فيها نداءٌ
     * واحدٌ بالصنفين معًا، قبل المتجر، وكلُّ قفلٍ بعده على صفوفٍ ممسوكةٍ أصلًا.
     */
    public function test_a_till_a_website_and_a_corrected_line_lock_what_they_sell_and_what_it_consumes_at_once_before_the_shop(): void
    {
        $this->shop->forceFill(['site_slug' => 'shelves-basket', 'storefront_theme' => Business::THEME_RIBBON, 'tier' => 'gold', 'order_notes_and_edits_enabled' => true])->save();
        MarketingSettings::save((int) $this->shop->id, 'website', [
            'store_on' => '1', 'store_pay_cod' => '1', 'store_delivery_fee' => '0', 'store_delivery_areas' => 'الخوير', 'store_delivery_slots' => '9 ص – 12 م',
        ]);
        // الشوكولاتةُ أوّلًا فرقمُها أصغر: لو قُفلت المزهريّةُ وحدَها أوّلًا لانعكس الترتيب
        $choc = $this->product('شوكولاتة', 3);
        $vase = $this->product('مزهريّة', 10);
        $chocAddon = Addon::create(['business_id' => $this->shop->id, 'name' => 'أضف شوكولاتة', 'price' => 3, 'active' => true, 'scope' => Addon::SCOPE_ALL,
            'pos_enabled' => true, 'web_enabled' => true, 'inventory_product_id' => $choc->id, 'inventory_quantity' => 1]);
        $both = [(int) $choc->id, (int) $vase->id];

        $doors = [
            'الصندوق' => fn () => $this->postJson('/pos/checkout', ['items' => [['id' => $vase->id, 'name' => 'مزهريّة', 'qty' => 1, 'price' => 10.0,
                'addons' => [['addon_id' => $chocAddon->id, 'qty' => 1]]]], 'payment_method' => 'نقدي'])->assertSuccessful(),
            'الموقع' => fn () => $this->postJson('/s/shelves-basket/checkout', ['items' => [['id' => $vase->id, 'variant_id' => null, 'qty' => 1, 'addons' => [['id' => $chocAddon->id, 'qty' => 1]]]],
                'fulfil' => 'pickup', 'pay' => 'cod', 'name' => 'مريم', 'phone' => '96899112233', 'date' => '2027-02-12', 'slot' => '9 ص – 12 م'])->assertSuccessful(),
            'البندُ المضاف' => fn () => OrderCorrection::addLine(Order::where('business_id', $this->shop->id)->orderBy('id')->firstOrFail(),
                ['product_id' => $vase->id, 'qty' => 1, 'addons' => [['addon_id' => $chocAddon->id, 'qty' => 1]]], 'أضاف صنفًا', OrderCorrection::SETTLE_DUE),
        ];

        $taken = 0;
        foreach ($doors as $name => $door) {
            [$locks, $shop, $sqls] = $this->shelfLocks($door);
            $taken += 2;

            $this->assertNotEmpty($locks, "{$name}: لم يقفل رفًّا");
            $this->assertStringStartsWith('select "id" from "products"', $locks[0]['sql'], "{$name}: أوّلُ قفلٍ على الرفّ ليس lockShelves — قُفل صنفٌ وحدَه قبل ما يستهلكه:\n".$locks[0]['sql']);
            $this->assertSame($both, $locks[0]['ids'], "{$name}: النداءُ الأوّل لم يقفل الصنفَ وما يستهلكه معًا");
            if ($shop !== null) {
                $this->assertLessThan($shop, $locks[0]['at'], "{$name}: مسّ المتجرَ قبل أن يقفل الرفّ:\n".implode("\n", array_slice($sqls, 0, $locks[0]['at'] + 1)));
            }
            foreach (array_slice($locks, 1) as $later) {
                $this->assertSame([], array_values(array_diff($later['ids'], $both)), "{$name}: قفلٌ لاحقٌ على رفٍّ لم يُقفل في النداء الأوّل:\n".$later['sql']);
            }
            // والخصمُ كما كان: مزهريّةٌ وشوكولاتةٌ لكلّ باب
            $this->assertSame([100.0 - $taken / 2, 100.0 - $taken / 2], [(float) $vase->fresh()->quantity, (float) $choc->fresh()->quantity], "{$name}: تغيّر ما خرج من الرفّ");
        }
    }

    /**
     * وإلغاءُ طلبٍ يردّ إلى الرفّ: يقفل كلَّ رفٍّ سيردّ إليه بنداءٍ واحد — الصنفَ ومكوّنَ وصفته،
     * لا بترتيب البنود — ثمّ كوبونَه، ثمّ المتجر، قبل أوّل حركةٍ يكتبها. والمالُ والرفُّ كما كانا.
     */
    public function test_a_cancel_locks_every_shelf_it_returns_to_then_its_coupon_then_the_shop_before_it_writes(): void
    {
        $rose = $this->product('وردة', 2);
        $vase = $this->product('مزهريّة', 10);
        $ribbon = $this->product('شريط', 1);
        $bouquet = $this->product('باقة', 15);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bouquet->id, 'component_product_id' => $ribbon->id, 'quantity' => 1, 'wastage_percent' => 0]);
        Coupon::create(['business_id' => $this->shop->id, 'code' => 'SAVE1', 'type' => 'مبلغ', 'value' => 1, 'min_order' => 0, 'active' => true, 'used_count' => 0]);
        $branch = Branch::where('business_id', $this->shop->id)->firstOrFail();
        // البنودُ بعكس الأرقام: الباقةُ ثمّ المزهريّةُ ثمّ الوردة
        $this->withSession(['current_branch' => $branch->id])->postJson('/pos/checkout', [
            'items' => array_map(fn (Product $p) => ['id' => $p->id, 'name' => $p->name, 'qty' => 1, 'price' => (float) $p->price], [$bouquet, $vase, $rose]),
            'payment_method' => 'نقدي', 'client_uuid' => 'to-cancel', 'coupon_code' => 'SAVE1',
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->firstOrFail();

        [$shelf, , $seen] = $this->order(fn () => OrderCorrection::cancel($order->fresh(), 'إلغاء'));
        $write = $this->firstWrite($seen);
        $pg = DB::connection()->getDriverName() === 'pgsql';
        $coupon = $locked = null;
        foreach ($seen as $i => $sql) {
            if ($coupon === null && str_contains($sql, 'from "coupons"') && (! $pg || str_contains($sql, 'for update'))) {
                $coupon = $i;
            }
            if ($locked === null && str_contains($sql, 'from "businesses"') && (! $pg || str_contains($sql, 'for update'))) {
                $locked = $i;
            }
        }

        $this->assertNotNull($write, 'الضابط: الإلغاءُ لم يكتب شيئًا');
        $this->assertNotNull($shelf, 'الإلغاءُ لم يقفل رفوفَه بـlockShelves');
        // الأصنافُ الأربعة في النداء الأوّل: الوردةُ والمزهريّةُ والباقةُ ومكوّنُها
        $this->assertStringContainsString('in (?, ?, ?, ?)', $seen[$shelf], 'النداءُ الأوّل لم يقفل كلَّ رفٍّ سيردّ إليه:'."\n".$seen[$shelf]);
        $this->assertNotNull($coupon, 'الإلغاءُ لم يقفل كوبونَه');
        $this->assertNotNull($locked, 'الإلغاءُ لم يقفل المتجر');
        $this->assertTrue($shelf < $coupon && $coupon < $locked && $locked < $write, "ترتيبُ الإلغاء ليس الرفوفَ ثمّ الكوبونَ ثمّ المتجرَ ثمّ الكتابة:\n".implode("\n", array_slice($seen, 0, $write + 1)));
        // والإلغاءُ كما كان: عاد كلُّ شيءٍ إلى رفّه ورُدّ استعمالُ الكوبون
        $this->assertSame([100.0, 100.0, 100.0], [(float) $rose->fresh()->quantity, (float) $vase->fresh()->quantity, (float) $ribbon->fresh()->quantity]);
        $this->assertSame(0, (int) Coupon::where('business_id', $this->shop->id)->value('used_count'));
    }

    /** اعتمادُ جردٍ يطبّق فروقَ أصنافٍ: يقفل رفوفَها بترتيب الرقم قبل المتجر (#392) */
    public function test_an_approved_stock_count_locks_its_shelves_before_the_shop(): void
    {
        $a = $this->product('أ', 10);
        $b = $this->product('ب', 10);
        $branch = Branch::where('business_id', $this->shop->id)->firstOrFail();
        // الجردُ لا يبدأ والسياسةُ غيرُ متاحةٍ في السجلّ الحقيقيّ: سجلُّ الاختبار يتيحها
        $registry = AccountingPolicies::registry();
        $registry[InvoiceStock::KEY]['available'] = true;
        AccountingPolicies::fake($registry);
        $count = StockCounts::start($this->owner, $branch->id);
        StockCounts::saveLines($this->owner, $count, [$b->id => ['counted' => 90, 'reason' => 'loss'], $a->id => ['counted' => 90, 'reason' => 'loss']]);

        $locked = [];
        DB::listen(function (QueryExecuted $q) use (&$locked) {
            if (str_starts_with(strtolower($q->sql), 'select "id" from "products"') && str_contains(strtolower($q->sql), 'order by "id"')) {
                $locked[] = array_map('intval', array_slice($q->bindings, 1));
            }
        });
        [$shelf, $shop, $seen] = $this->order(fn () => StockCounts::approve($this->owner, $count, 'سالم'));
        $this->assertNotNull($shop, 'الضابط: الاعتماد لم يمسّ المتجر');
        $this->assertNotNull($shelf, 'الاعتماد لم يقفل رفوفه بـlockShelves');
        $this->assertLessThan($shop, $shelf, "الاعتماد مسّ المتجرَ قبل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
        $this->assertSame([(int) $a->id, (int) $b->id], $locked[0] ?? [], 'الرفوفُ بنداءٍ واحدٍ بترتيب الرقم');
    }

    /**
     * وبسياسة المخزون (`InvoiceStock`): مسودّةٌ تُصدَر بعد كتابتها تقفل أصنافَ بنودها وكلَّ ما ستُخرجه
     * — الصنفَ ومكوّنَ وصفة الباقة — بنداءٍ واحدٍ كالصندوق والموقع، قبل المتجر. وإلغاؤها يقفل ما خرج فعلًا قبل المتجر. والرفُّ يخرج مرّةً
     * ويعود مرّة.
     */
    public function test_an_invoice_that_takes_stock_locks_all_it_moves_before_the_shop_on_issue_and_on_cancel(): void
    {
        $this->policyOn((int) $this->shop->id, 'invoice_stock', true, '2027-02-01');
        $vase = $this->product('مزهريّة', 10);
        $rose = $this->product('وردة', 1);
        $bunch = $this->product('باقة', 20);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bunch->id, 'component_product_id' => $rose->id, 'quantity' => 5, 'wastage_percent' => 0]);
        $company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222223', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->post(route('admin.customerInvoices.store'), [
            'customer_id' => $company->id, 'payment_method' => 'آجل', 'issued_at' => '2027-02-10',
            'items' => [
                ['product_id' => $vase->id, 'description' => 'مزهريّة', 'quantity' => 1, 'unit_price' => 10],
                ['product_id' => $bunch->id, 'description' => 'باقة', 'quantity' => 2, 'unit_price' => 20],
            ],
        ])->assertSessionHasNoErrors();
        $draft = CustomerInvoice::where('business_id', $this->shop->id)->firstOrFail();
        $this->assertSame(CustomerInvoice::DRAFT, $draft->status, 'الضابط: مسودّةٌ تُصدَر بعد كتابتها');

        $locked = [];
        DB::listen(function (QueryExecuted $q) use (&$locked) {
            if (str_starts_with(strtolower($q->sql), 'select "id" from "products"') && str_contains(strtolower($q->sql), 'order by "id"')) {
                // الأوّلُ رقمُ المتجر — والباقي أصنافُ القفل
                $locked[] = array_map('intval', array_slice($q->bindings, 1));
            }
        });

        [$shelf, $shop, $seen] = $this->order(fn () => $this->post(route('admin.customerInvoices.issue', $draft->id))->assertSessionHasNoErrors());
        $this->assertNotNull($shop, 'الضابط: الإصدارُ لم يمسّ المتجر');
        $this->assertNotNull($shelf, 'الإصدارُ لم يقفل ما يُخرجه بـlockShelves');
        $this->assertLessThan($shop, $shelf, "الإصدارُ مسّ المتجرَ قبل أن يقفل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
        // بنداءٍ واحدٍ كما يقفل الصندوقُ والموقع سلّتَهما: أصنافُ البنود وما تستهلكه معًا، بترتيب الرقم
        $all = [(int) $vase->id, (int) $rose->id, (int) $bunch->id];
        sort($all);
        $this->assertSame($all, $locked[0] ?? [], 'القفلُ الأوّل لم يحمل أصنافَ البنود وما تستهلكه معًا');
        $this->assertLessThan($shop, max($this->shelfLockPositions($seen)), 'قفلٌ للرفّ بعد المتجر');
        $this->assertSame([99.0, 90.0, 100.0], [(float) $vase->fresh()->quantity, (float) $rose->fresh()->quantity, (float) $bunch->fresh()->quantity], 'خرج الصنفُ ومكوّنُ الباقة، لا الباقةُ نفسُها');

        $locked = [];
        [$shelf, $shop, $seen] = $this->order(fn () => $this->post(route('admin.customerInvoices.cancel', $draft->id), ['reason' => 'خطأ'])->assertSessionHasNoErrors());
        $this->assertNotNull($shop, 'الضابط: الإلغاءُ لم يمسّ المتجر');
        $this->assertNotNull($shelf, 'الإلغاءُ لم يقفل ما يردّه بـlockShelves');
        $this->assertLessThan($shop, $shelf, "الإلغاءُ مسّ المتجرَ قبل أن يقفل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
        $this->assertSame([100.0, 100.0], [(float) $vase->fresh()->quantity, (float) $rose->fresh()->quantity], 'عاد ما خرج مرّةً واحدة');
    }

    /**
     * وطلبُ واتساب بباقةٍ وسياسةُ المخزون مشغّلة: الإصدارُ في المعاملة نفسِها يُخرج مكوّنَ الباقة،
     * فيُقفل مع الصنف في النداء الأوّل — قبل الزبون الجديد وقبل المتجر — لا بعدهما.
     */
    public function test_a_whatsapp_invoice_that_takes_stock_locks_its_recipe_components_before_its_new_customer(): void
    {
        $this->policyOn((int) $this->shop->id, 'invoice_stock', true, '2027-02-01');
        $this->shop->forceFill(['site_slug' => 'shelves-wa2', 'customer_invoice_preparation_enabled' => true, 'customer_invoice_preparation_enabled_at' => now()->subDay()])->save();
        MarketingSettings::save((int) $this->shop->id, 'website', ['store_on' => '1', 'store_pay_cod' => '1', 'store_delivery_fee' => '0']);
        $rose = $this->product('وردة', 1);
        $bunch = $this->product('باقة', 10);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bunch->id, 'component_product_id' => $rose->id, 'quantity' => 4, 'wastage_percent' => 0]);
        $branch = Branch::where('business_id', $this->shop->id)->firstOrFail();
        $chat = WhatsAppChat::create(['business_id' => $this->shop->id, 'phone_number_id' => 'PN-1', 'source_mode' => 'own', 'customer_phone' => '96891234569']);
        $session = WhatsAppOrderSession::create([
            'business_id' => $this->shop->id, 'chat_id' => $chat->id, 'customer_phone' => '96891234569', 'state' => WhatsAppOrderSession::CONFIRMING,
            'cart' => [['product_id' => $bunch->id, 'qty' => 1, 'addons' => []]],
            'details' => ['fulfil' => 'pickup', 'branch_id' => $branch->id, 'name' => 'مريم', 'recipient_self' => true], 'total' => 10,
        ]);
        $locked = [];
        DB::listen(function (QueryExecuted $q) use (&$locked) {
            if (str_starts_with(strtolower($q->sql), 'select "id" from "products"') && str_contains(strtolower($q->sql), 'order by "id"')) {
                // الأوّلُ رقمُ المتجر — والباقي أصنافُ القفل
                $locked[] = array_map('intval', array_slice($q->bindings, 1));
            }
        });

        [$shelf, $shop, $seen] = $this->order(fn () => WhatsAppOrderCheckout::invoice($this->shop->fresh(), $session));
        $write = $this->firstWrite($seen);

        $this->assertNotNull($write, 'الضابط: لم يُكتب شيء');
        $this->assertLessThan($write, $shelf, 'طلبُ واتساب كتب قبل أن يقفل الرفّ');
        $this->assertLessThan($shop, $shelf, 'طلبُ واتساب مسّ المتجرَ قبل أن يقفل الرفّ');
        $both = [(int) $bunch->id, (int) $rose->id];
        sort($both);
        $this->assertSame($both, $locked[0] ?? [], 'مكوّنُ الباقة يخرج بالإصدار ولم يُقفل مع صنفه في النداء الأوّل قبل الزبون والمتجر');
        // وكلُّ قفلٍ بعده (إصدارُها في المعاملة نفسِها) على صفوفٍ ممسوكةٍ أصلًا — فلا ينتظر أحدًا بعد المتجر
        foreach (array_slice($locked, 1) as $later) {
            $this->assertSame([], array_values(array_diff($later, $locked[0])), 'قفلٌ لاحقٌ على رفٍّ لم يُقفل في النداء الأوّل');
        }
        $this->assertSame([96.0, 100.0], [(float) $rose->fresh()->quantity, (float) $bunch->fresh()->quantity], 'خرج المكوّنُ مرّةً، لا الباقة');
    }

    /** وفاتورةُ الشاشة تُكتب وتُصدَر في خطوةٍ والسياسةُ مشغّلة: أوّلُ قفلٍ يحمل مكوّنَ الباقة — قبل أيّ كتابة */
    public function test_an_invoice_written_and_issued_at_once_with_stock_locks_its_recipe_components_first(): void
    {
        $this->policyOn((int) $this->shop->id, 'invoice_stock', true, '2027-02-01');
        $rose = $this->product('وردة', 1);
        $bunch = $this->product('باقة', 10);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bunch->id, 'component_product_id' => $rose->id, 'quantity' => 4, 'wastage_percent' => 0]);
        $company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222225', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $locked = [];
        DB::listen(function (QueryExecuted $q) use (&$locked) {
            if (str_starts_with(strtolower($q->sql), 'select "id" from "products"') && str_contains(strtolower($q->sql), 'order by "id"')) {
                // الأوّلُ رقمُ المتجر — والباقي أصنافُ القفل
                $locked[] = array_map('intval', array_slice($q->bindings, 1));
            }
        });

        [$shelf, $shop, $seen] = $this->order(fn () => $this->post(route('admin.customerInvoices.store'), [
            'customer_id' => $company->id, 'payment_method' => 'آجل', 'issued_at' => '2027-02-10', 'issue' => true,
            'items' => [['product_id' => $bunch->id, 'description' => 'باقة', 'quantity' => 1, 'unit_price' => 10]],
        ])->assertSessionHasNoErrors());

        $this->assertLessThan($this->firstWrite($seen), $shelf, 'الفاتورةُ كتبت قبل أن تقفل الرفّ');
        $this->assertLessThan($shop, $shelf, 'الفاتورةُ مسّت المتجرَ قبل أن تقفل الرفّ');
        $both = [(int) $bunch->id, (int) $rose->id];
        sort($both);
        $this->assertSame($both, $locked[0] ?? [], 'مكوّنُ الباقة يخرج بالإصدار ولم يُقفل مع صنفه في القفل الأوّل');
        // وكلُّ قفلٍ بعده (إصدارُها في المعاملة نفسِها) على صفوفٍ ممسوكةٍ أصلًا — فلا ينتظر أحدًا بعد المتجر
        foreach (array_slice($locked, 1) as $later) {
            $this->assertSame([], array_values(array_diff($later, $locked[0])), 'قفلٌ لاحقٌ على رفٍّ لم يُقفل في النداء الأوّل');
        }
        $this->assertSame(96.0, (float) $rose->fresh()->quantity);
    }

    /** وكلُّ من ينادي `lockShelves` في التطبيق له حالةٌ هنا — بابٌ جديدٌ يُناديه يُسأل عن ترتيبه */

    /** اعتمادُ استلام البضاعة: يقفل رفوفَ أصنافه قبل المتجر وقبل أوّل كتابة */
    public function test_approving_a_receipt_locks_its_shelves_before_the_shop_and_before_it_writes(): void
    {
        $item = $this->product('وردة', 10);
        $supplier = \App\Models\Supplier::create(['business_id' => $this->shop->id, 'name' => 'مورّد']);
        $branch = Branch::where('business_id', $this->shop->id)->firstOrFail();
        $po = \App\Models\PurchaseOrder::create([
            'business_id' => $this->shop->id, 'branch_id' => $branch->id, 'number' => 'PO-0001', 'supplier_id' => $supplier->id,
            'supplier_name' => $supplier->name, 'status' => 'مُرسل', 'total' => 30, 'ordered_at' => now(),
        ]);
        \App\Models\PurchaseOrderItem::create(['purchase_order_id' => $po->id, 'product_id' => $item->id, 'name' => 'وردة', 'cost' => 6, 'quantity' => 5, 'units_per_purchase_unit' => 1]);
        $note = \App\Support\GoodsReceipts::record($po->fresh('items'), [$po->items()->first()->id => 5], [], $this->owner);

        [$shelf, $shop, $seen] = $this->order(fn () => \App\Support\GoodsReceipts::approve($note, $this->owner));
        $write = $this->firstWrite($seen);

        $this->assertNotNull($shop, 'الضابط: الاعتماد لم يمسّ المتجر');
        $this->assertNotNull($write, 'الضابط: الاعتماد لم يكتب شيئًا');
        $this->assertNotNull($shelf, 'الاعتماد لم يقفل رفوفه بـlockShelves');
        $this->assertLessThan($shop, $shelf, "الاعتماد مسّ المتجرَ قبل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
        $this->assertLessThan($write, $shop, "الاعتماد كتب قبل أن يقفل المتجر:\n".implode("\n", array_slice($seen, 0, $write + 1)));
    }

    /** تعديلُ المخزون اليدويّ: يقفل رفَّ الصنف قبل المتجر وقبل أوّل كتابة */
    public function test_a_stock_adjustment_locks_its_shelf_before_the_shop_and_before_it_writes(): void
    {
        $item = $this->product('وردة', 10);
        $branch = Branch::where('business_id', $this->shop->id)->firstOrFail();

        [$shelf, $shop, $seen] = $this->order(fn () => $this->post(route('admin.inventory.adjustments.store'), [
            'branch_id' => $branch->id, 'product_id' => $item->id, 'quantity_delta' => 3, 'reason' => 'تصحيح', 'adjusted_at' => '2027-02-10',
        ])->assertSessionHasNoErrors());
        $write = $this->firstWrite($seen);

        $this->assertNotNull($shop, 'الضابط: التعديل لم يمسّ المتجر');
        $this->assertNotNull($write, 'الضابط: التعديل لم يكتب شيئًا');
        $this->assertNotNull($shelf, 'التعديل لم يقفل الرفَّ بـlockShelves');
        $this->assertLessThan($shop, $shelf, "التعديل مسّ المتجرَ قبل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
        $this->assertLessThan($write, $shop, "التعديل كتب قبل أن يقفل المتجر:\n".implode("\n", array_slice($seen, 0, $write + 1)));
    }

    /** الجرد: يقفل رفوفَ ما عُدّ قبل المتجر وقبل أوّل كتابة */
    public function test_a_stocktake_locks_its_shelves_before_the_shop_and_before_it_writes(): void
    {
        $a = $this->product('أ', 10);
        $b = $this->product('ب', 10);
        $branch = Branch::where('business_id', $this->shop->id)->firstOrFail();

        $locked = [];
        DB::listen(function (QueryExecuted $q) use (&$locked) {
            if (str_starts_with(strtolower($q->sql), 'select "id" from "products"') && str_contains(strtolower($q->sql), 'order by "id"')) {
                $locked[] = array_map('intval', array_slice($q->bindings, 1));
            }
        });
        [$shelf, $shop, $seen] = $this->order(fn () => $this->post(route('admin.inventory.stocktake.apply'), [
            'branch_id' => $branch->id, 'counts' => [$b->id => 90, $a->id => 90],
        ])->assertSessionHasNoErrors());
        $write = $this->firstWrite($seen);

        $this->assertNotNull($shop, 'الضابط: الجرد لم يمسّ المتجر');
        $this->assertNotNull($write, 'الضابط: الجرد لم يكتب شيئًا');
        $this->assertNotNull($shelf, 'الجرد لم يقفل رفوفه بـlockShelves');
        $this->assertLessThan($shop, $shelf, "الجرد مسّ المتجرَ قبل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
        $this->assertLessThan($write, $shop, "الجرد كتب قبل أن يقفل المتجر:\n".implode("\n", array_slice($seen, 0, $write + 1)));
        $this->assertSame([(int) $a->id, (int) $b->id], $locked[0] ?? [], 'الرفوفُ بنداءٍ واحدٍ بترتيب الرقم');
    }

    /** استيرادُ المنتجات والتراجعُ عنه: الرفوفُ ثمّ المتجرُ قبل أوّل كتابة */
    public function test_a_product_import_and_its_undo_lock_their_shelves_before_the_shop_and_before_they_write(): void
    {
        $existing = $this->product('قائم', 10);
        $branch = Branch::where('business_id', $this->shop->id)->firstOrFail();
        $rows = [
            ['status' => 'update', 'targetId' => $existing->id, 'categoryId' => null, 'category' => '', 'name' => 'قائم', 'sku' => '', 'barcode' => '', 'price' => 10, 'cost' => 1, 'alertQty' => 0, 'tax' => null, 'discount' => 0, 'active' => true, 'quantity' => 12],
            ['status' => 'new', 'categoryId' => null, 'category' => '', 'name' => 'جديد', 'sku' => 'NEW-1', 'barcode' => '', 'price' => 9, 'cost' => 5, 'alertQty' => 1, 'tax' => null, 'discount' => 0, 'active' => true, 'quantity' => 10],
        ];
        $controller = app(\App\Http\Controllers\Admin\ProductImportExportController::class);
        $import = new \ReflectionMethod($controller, 'importRows');
        $added = $updated = 0;
        $undo = ['created' => [], 'created_categories' => [], 'updated' => [], 'created_branch' => []];

        [$shelf, $shop, $seen] = $this->order(function () use ($import, $controller, $rows, $branch, &$added, &$updated, &$undo) {
            $import->invokeArgs($controller, [['rows' => $rows, 'file' => 'f.csv', 'branch_columns' => []], (int) $this->shop->id, (int) $branch->id, 'f.csv', &$added, &$updated, &$undo]);
        });
        $write = $this->firstWrite($seen);

        $this->assertNotNull($shop, 'الضابط: الاستيراد لم يمسّ المتجر');
        $this->assertNotNull($write, 'الضابط: الاستيراد لم يكتب شيئًا');
        $this->assertNotNull($shelf, 'الاستيراد لم يقفل رفوفه بـlockShelves');
        $this->assertLessThan($shop, $shelf, "الاستيراد مسّ المتجرَ قبل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
        $this->assertLessThan($write, $shop, "الاستيراد كتب قبل أن يقفل المتجر:\n".implode("\n", array_slice($seen, 0, $write + 1)));

        \App\Models\ImportBatch::create(['business_id' => $this->shop->id, 'type' => 'products', 'file' => 'f.csv', 'payload' => $undo]);
        [$shelf, $shop, $seen] = $this->order(fn () => $this->post(route('admin.products.import.undo'))->assertSessionHasNoErrors());
        $write = $this->firstWrite($seen);

        $this->assertNotNull($shop, 'الضابط: التراجع لم يمسّ المتجر');
        $this->assertNotNull($write, 'الضابط: التراجع لم يكتب شيئًا');
        $this->assertNotNull($shelf, 'التراجع لم يقفل رفوفه بـlockShelves');
        $this->assertLessThan($shop, $shelf, "التراجع مسّ المتجرَ قبل الرفّ:\n".implode("\n", array_slice($seen, 0, $shop + 1)));
        $this->assertLessThan($write, $shop, "التراجع كتب قبل أن يقفل المتجر:\n".implode("\n", array_slice($seen, 0, $write + 1)));
    }

    public function test_every_caller_has_its_case(): void
    {
        $callers = [];
        foreach (File::allFiles(app_path()) as $file) {
            $rel = 'app/'.str_replace('\\', '/', $file->getRelativePathname());
            if ($file->getExtension() === 'php' && $rel !== 'app/Support/StockLedger.php' && str_contains((string) file_get_contents($file->getPathname()), 'StockLedger::lockShelves(')) {
                $callers[] = $rel;
            }
        }
        sort($callers);

        $this->assertSame(array_keys(self::CALLERS), $callers, 'بابٌ ينادي lockShelves بلا حالةٍ تُثبت أنّه يقفل الرفَّ قبل المتجر — أضِفها إلى CALLERS');
        foreach (self::CALLERS as $test) {
            $this->assertTrue(method_exists($this, $test), "حالةُ {$test} غيرُ موجودة");
        }
    }
}
