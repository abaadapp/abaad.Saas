<?php

namespace Tests\Feature;

use App\Models\Addon;
use App\Models\Boutique;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemAddon;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use App\Support\TenantTables;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * ‏سجلُّ البند المُزال لا يغيّر شيئًا غيرَه — مقارنةً بما يكتبه main نفسُه.
 *
 * مشيٌ واحد: بيعٌ بإضافةٍ مخزّنة وقطعةِ بوتيك، وتصفيرُ بند، وتصحيحُ بندٍ آخر،
 * وتصفيرُ إضافة، واستبدالُ صنف، وإلغاءُ بيعة، وبيعٌ آجلٌ بفاتورة عميلٍ تُحصَّل، وورقةُ بوتيكٍ
 * تصدر وتُسدَّد. ويُقارن بلقطةٍ كُتبت بالمشي نفسِه على main (9f0bac4a)، لكلّ محرّك:
 *
 *   ١) **ما يُكتب:** كلُّ عبارة INSERT/UPDATE/DELETE بنصّها وبترتيبها، عدا ما
 *      يكتب في جدولي السجلّ — فلا كتابةَ أُضيفت ولا حُذفت ولا تغيّر شكلُها؛
 *   ٢) **ما بقي:** كلُّ صفٍّ في كلّ جدولٍ للمتجر (`TenantTables`) بكلّ أعمدته،
 *      عدا المعرّفات (`id` و`*_id` و`*_by` كـ`created_by`، وأرقامُها على
 *      PostgreSQL تتبع ما قبلها من اختبارات) — المبالغُ والكمّيّاتُ والضريبةُ
 *      والأسماءُ والتواريخُ والأرقامُ المتسلسلة بالبايت.
 *
 * واللقطةُ تُكتب من main بـ`REMOVED_LINE_WALK_WRITE=1` — لا من هذا الفرع.
 */
class ARemovedSaleLineChangesNothingElseTest extends TestCase
{
    use RefreshDatabase;

    private const NEW = ['order_line_removals', 'order_line_removal_links'];

    /** ‏كلمةُ مرورٍ مُجزّأةٌ ثابتة: ملحُ bcrypt عشوائيّ، والمقارنةُ تقرأ كلَّ عمود */
    private const FIXED_HASH = '$2y$04$abcdefghijklmnopqrstuuS0nFzEfpSpLvYbVrJGpD0w5Mb1WGZ6a';

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Boutique $boutique;

    /** @var array<string, Product> */
    private array $p = [];

    private Addon $chocolate;

    private Customer $company;

    /** @var list<string> */
    private array $writes = [];

    private int $sales = 0;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, float $cost, ?int $boutique = null): Product
    {
        $product = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => $cost,
            'quantity' => 50, 'alert_qty' => 1, 'active' => true, 'boutique_id' => $boutique,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $product->id, 'quantity' => 50]);

        return $product;
    }

    private function sell(array $items, array $extra = []): Order
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => $items, 'payment_method' => 'نقدي', 'client_uuid' => 'walk-zero-'.(++$this->sales),
        ] + $extra)->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function line(Order $order, Product $product): OrderItem
    {
        return OrderItem::where('order_id', $order->id)->where('product_id', $product->id)->firstOrFail();
    }

    private function walk(): void
    {
        Carbon::setTestNow('2027-02-10 10:00:00');
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر المشي', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true]);
        $this->shop->forceFill(['order_notes_and_edits_enabled' => true])->save();
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'walk-zero@abaad.om',
            'password' => self::FIXED_HASH, 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->actingAs($this->owner);
        $this->post(route('admin.finance.banks.store'), ['bank_name' => 'بنك مسقط', 'opening_balance' => 1000, 'opening_date' => '2027-01-01'])->assertSessionHasNoErrors();

        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك المشي', 'commission_rate' => 20, 'active' => true]);
        $this->p['rose'] = $this->product('وردة', 10, 4);
        $this->p['vase'] = $this->product('مزهرية', 7, 3);
        $this->p['piece'] = $this->product('عطر البوتيك', 50, 0, $this->boutique->id);
        $this->p['choc'] = $this->product('شوكولاتة (مخزون)', 4, 1.5);
        $this->chocolate = Addon::create(['business_id' => $this->shop->id, 'name' => 'شوكولاتة', 'price' => 4, 'active' => true, 'inventory_product_id' => $this->p['choc']->id]);
        $this->company = Customer::create(['business_id' => $this->shop->id, 'name' => 'شركة المشي', 'phone' => '91234567', 'language' => 'ar']);
        $this->company->forceFill(['allow_credit_sales' => true])->save();

        DB::listen(function ($q) {
            $sql = ltrim($q->sql);
            if (preg_match('/^(insert|update|delete)\b/i', $sql) && ! preg_match('/\b('.implode('|', self::NEW).')\b/', $sql)) {
                $this->writes[] = $sql;
            }
        });

        // ١) بيعٌ: وردتان بشوكولاتة ×2، ومزهرية، وقطعتا بوتيك
        $a = $this->sell([
            ['id' => $this->p['rose']->id, 'name' => 'وردة', 'qty' => 2, 'price' => 10, 'addons' => [['addon_id' => $this->chocolate->id, 'qty' => 2]]],
            ['id' => $this->p['vase']->id, 'name' => 'مزهرية', 'qty' => 1, 'price' => 7],
            ['id' => $this->p['piece']->id, 'name' => 'عطر البوتيك', 'qty' => 2, 'price' => 50],
        ]);
        // ٢) المزهريةُ إلى صفر — بندٌ يُزال
        OrderCorrection::setQuantity($a->fresh(), $this->line($a, $this->p['vase']), 0, 'أعاد المزهرية', 'refunded', 'نقدي');
        // ٣) وردةٌ واحدة بدل اثنتين — تصحيحٌ لا يُزيل
        OrderCorrection::setQuantity($a->fresh(), $this->line($a, $this->p['rose']), 1, 'أعاد وردة', 'refunded', 'نقدي');
        // ٤) قطعةُ بوتيكٍ واحدة بدل اثنتين
        // ‏وقطعةُ البوتيك خرجت ساعةَ بيعها: تصحيحُها يقول حالَ الناقصة — عادت سليمةً كما يفترض main (#386)
        OrderCorrection::setQuantity($a->fresh(), $this->line($a, $this->p['piece']), 1, 'أعاد قطعة', 'refunded', 'نقدي', ['sellable' => 1]);

        // ٥) بيعٌ ثانٍ: إضافتُه إلى صفر، ثمّ مزهريتُه تُستبدل بوردة
        $b = $this->sell([
            ['id' => $this->p['rose']->id, 'name' => 'وردة', 'qty' => 1, 'price' => 10, 'addons' => [['addon_id' => $this->chocolate->id, 'qty' => 1]]],
            ['id' => $this->p['vase']->id, 'name' => 'مزهرية', 'qty' => 2, 'price' => 7],
        ]);
        $addon = OrderItemAddon::where('order_item_id', $this->line($b, $this->p['rose'])->id)->firstOrFail();
        OrderCorrection::setAddonQuantity($b->fresh(), $addon, 0, 'بلا شوكولاتة', 'refunded', 'نقدي');
        OrderCorrection::replaceLine($b->fresh(), $this->line($b, $this->p['vase']), ['product_id' => $this->p['rose']->id, 'qty' => 1], 'غيّر رأيه', OrderCorrection::SETTLE_REFUNDED, 'نقدي');

        // ٦) بيعٌ ثالث يُلغى
        $c = $this->sell([['id' => $this->p['rose']->id, 'name' => 'وردة', 'qty' => 3, 'price' => 10]]);
        OrderCorrection::cancel($c->fresh(), 'أُلغيت');

        // ٧) بيعٌ آجل لشركة تصدر له فاتورةُ عميلٍ وتُحصَّل (لا يُصحَّح: المفوتَرُ بابُه الإشعار — #308)
        $d = $this->sell([
            ['id' => $this->p['rose']->id, 'name' => 'وردة', 'qty' => 4, 'price' => 10],
            ['id' => $this->p['vase']->id, 'name' => 'مزهرية', 'qty' => 1, 'price' => 7],
        ], ['credit' => true, 'customer_id' => $this->company->id]);
        $invoice = CustomerInvoice::whereHas('orders', fn ($q) => $q->whereKey($d->id))->first()
            ?? CustomerInvoices::consolidate($this->company->fresh(), [$d->id], [], $this->owner->id);
        CustomerPayments::record($this->shop->id, $this->company->fresh(), (float) $invoice->fresh()->total, ['method' => 'نقدي'], [$invoice->id => (float) $invoice->fresh()->total], $this->owner->id);

        // ٨) ورقةُ البوتيك عن فبراير تصدر في مارس وتُسدَّد
        Carbon::setTestNow('2027-03-02 09:00:00');
        $this->post(route('admin.boutiques.settle', $this->boutique->id), ['period' => '2027-02'])->assertSessionHasNoErrors();
        $sheet = BoutiqueSettlement::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        Carbon::setTestNow('2027-03-05 11:00:00');
        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['method' => 'تحويل بنكي'])->assertSessionHasNoErrors();
    }

    /** @return array<string, list<string>> كلُّ صفٍّ للمتجر بأعمدته عدا المعرّفات */
    private function state(): array
    {
        $out = [];
        foreach (TenantTables::all() as $table) {
            if (in_array($table, self::NEW, true) || ! Schema::hasTable($table)) {
                continue;
            }
            $rows = TenantTables::scope($table, $this->shop->id)->get()->map(function ($r) {
                $r = array_filter((array) $r, fn ($v, $k) => $k !== 'id' && ! str_ends_with((string) $k, '_id') && ! str_ends_with((string) $k, '_by'), ARRAY_FILTER_USE_BOTH);
                ksort($r);

                return json_encode($r, JSON_UNESCAPED_UNICODE);
            })->sort()->values()->all();
            if ($rows !== []) {
                $out[$table] = $rows;
            }
        }

        return $out;
    }

    /** إدراجُ `orders` بلا أعمدة بيعة الطابور الثلاثة (#311) — وعددُ العلامات يُطوى في الطرفين فتبقى قائمةُ الأعمدة هي المقارَنة */
    private function withoutTheQueuedSaleColumns(string $sql): string
    {
        if (! str_starts_with($sql, 'insert into "orders" (')) {
            return $sql;
        }

        $sql = str_replace('"sent_by_user_id", "till_ticket_id", "attribution", ', '', $sql);
        // ‏ووقتُ خروج الطلب من المحلّ (#386) يُكتب مع بيعة المنضدة «المكتملة» — عمودٌ جديدٌ يُقارَن في الصفّ (`withoutTheExitStamp`)
        $sql = str_replace('"left_shop_at", ', '', $sql);

        return (string) preg_replace('/values \((\?, )+\?\)/', 'values (?)', $sql);
    }

    /** @param array<string, list<string>> $state */
    private function withoutAttribution(array $state): array
    {
        foreach ($state as $table => $rows) {
            $state[$table] = array_map(function (string $row): string {
                $r = json_decode($row, true);
                if (is_array($r)) {
                    unset($r['attribution']);
                    // ومفتاحُ محاولة سداد المورّد وبصمتُه (#380) عمودان جديدان في القيود: فارغان في قيود البيع فلا يُقارنان،
                    // وإن كُتب فيهما شيءٌ بقيا فيختلف الصفّ عمّا يتركه main.
                    // وأعمدةُ قرار مخزون الفاتورة (#392 الجرد المعتمد) تُستثنى **حين تكون فارغةً فقط**: قيمةٌ غيرُ فارغةٍ هنا تعني أنّ مسارًا
                    // لا جردَ له كتب قرارَ مخزون — فيفشل الاختبار بدل أن يُخفى (انظر `assertNoStockDecision`)
                    if (isset($r['business_id'], $r['number']) || array_key_exists('stock_decided_at', $r)) {
                        foreach (['stock_decision_note', 'stock_decided_by', 'stock_decided_at'] as $c) {
                            if (array_key_exists($c, $r)) {
                                $this->assertNull($r[$c], "customer_invoices.{$c}: قيمةٌ غيرُ فارغة في مسارٍ لا جردَ له");
                            }
                        }
                    }
                    foreach (['request_key', 'request_fingerprint', 'stock_decision_note', 'stock_decided_by', 'stock_decided_at'] as $c) {
                        if (array_key_exists($c, $r) && $r[$c] === null) {
                            unset($r[$c]);
                        }
                    }

                    return json_encode($r, JSON_UNESCAPED_UNICODE);
                }

                return $row;
            }, $rows);
        }

        return $state;
    }

    /**
     * أعمدةُ مستند الحركة في `inventory_movements` (#323، سياسةُ `invoice_stock` مطفأةٌ وغيرُ متاحة) — تُقبل
     * فارغةً وحدها ثمّ تُرفع: حركةُ بيعٍ أو تصحيحٍ لا تحمل مستندًا ولا لقطةَ تكلفة. وأيُّ قيمةٍ فيها تُسقط
     * الاختبار. و`source_id` يرفعه `state()` أصلًا.
     *
     * @param  array<string, list<string>>  $state
     */
    private function withoutAnEmptyMovementSource(array $state): array
    {
        foreach ($state['inventory_movements'] ?? [] as $i => $row) {
            $r = json_decode($row, true);
            foreach (['source_type', 'source_event', 'unit_cost'] as $c) {
                if (array_key_exists($c, $r)) {
                    $this->assertNull($r[$c], "inventory_movements[{$i}].{$c}: حركةٌ بلا سياسة المخزون كُتب فيها مستند");
                    unset($r[$c]);
                }
            }
            $state['inventory_movements'][$i] = json_encode($r, JSON_UNESCAPED_UNICODE);
        }
        if (isset($state['inventory_movements'])) {
            $state['inventory_movements'] = array_values(collect($state['inventory_movements'])->sort()->values()->all());
        }

        return $state;
    }

    /**
     * أعمدةُ مرآة الرواتب في المصروف (القسم 3 المعتمد لكلّ التجّار) — تُقبل فارغةً وحدها ثمّ تُرفع:
     * مصروفٌ ليس راتبًا لا يحمل منها قيمة. وأيُّ قيمةٍ فيها تُسقط الاختبار. والأعمدةُ المنتهية بـ`_id`
     * يرفعها `state()` أصلًا.
     *
     * @param  array<string, list<string>>  $state
     */
    private function withoutAnEmptyPayrollMirror(array $state): array
    {
        $columns = ['payroll_key', 'payroll_period', 'payroll_basic', 'payroll_allowances', 'payroll_deductions', 'payroll_paid'];
        foreach ($state['expenses'] ?? [] as $i => $row) {
            $r = json_decode($row, true);
            foreach ($columns as $c) {
                if (array_key_exists($c, $r)) {
                    $this->assertNull($r[$c], "expenses[{$i}].{$c}: مصروفٌ ليس راتبًا كُتبت فيه مرآةُ الرواتب");
                    unset($r[$c]);
                }
            }
            $state['expenses'][$i] = json_encode($r, JSON_UNESCAPED_UNICODE);
        }

        return $state;
    }

    /**
     * إقرارُ تنبيه التكرار (`expenses.overlap_ack`، سندات الموردين P6) عمودٌ جديدٌ يُقبل فارغًا وحدَه ثمّ يُرفع:
     * مصروفٌ لم يُنبَّه صاحبُه لا يحمل إقرارًا. وأيُّ قيمةٍ فيه تُسقط الاختبار — على غرار أعمدة مرآة الرواتب.
     *
     * @param  array<string, list<string>>  $state
     */
    private function withoutAnEmptyOverlapAck(array $state): array
    {
        foreach ($state['expenses'] ?? [] as $i => $row) {
            $r = json_decode($row, true);
            if (array_key_exists('overlap_ack', $r)) {
                $this->assertNull($r['overlap_ack'], "expenses[{$i}].overlap_ack: مصروفٌ لم يُنبَّه كُتب فيه إقرار");
                unset($r['overlap_ack']);
            }
            $state['expenses'][$i] = json_encode($r, JSON_UNESCAPED_UNICODE);
        }

        return $state;
    }

    /**
     * وقتُ خروج الطلب من المحلّ (#386) عمودٌ جديدٌ في `orders`: بيعةُ المنضدة تُسلَّم ساعةَ بيعها، فيُختم بوقت
     * إنشائها وحدَه — وأيُّ قيمةٍ أخرى تُسقط الاختبار — ثمّ يُرفع ليُقارَن الصفُّ بما يتركه main.
     *
     * @param  array<string, list<string>>  $state
     */
    private function withoutTheExitStamp(array $state): array
    {
        foreach ($state['orders'] ?? [] as $i => $row) {
            $r = json_decode($row, true);
            if (array_key_exists('left_shop_at', $r)) {
                $this->assertContains($r['left_shop_at'], [null, $r['created_at']], "orders[{$i}].left_shop_at: خُتم خروجٌ بغير وقت البيعة");
                unset($r['left_shop_at']);
            }
            $state['orders'][$i] = json_encode($r, JSON_UNESCAPED_UNICODE);
        }
        $state['orders'] = array_values(collect($state['orders'] ?? [])->sort()->values()->all());

        return $state;
    }

    public function test_the_walk_writes_and_leaves_exactly_what_main_does_besides_the_record(): void
    {
        $this->walk();
        $now = ['writes' => $this->writes, 'state' => $this->state()];
        $file = base_path('tests/fixtures/removed-line-walk.'.DB::connection()->getDriverName().'.json');

        if (getenv('REMOVED_LINE_WALK_WRITE') === '1') {
            file_put_contents($file, json_encode($now, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)."\n");
            $this->markTestIncomplete('كُتبت اللقطة: '.$file);
        }

        $this->assertFileExists($file, 'لقطةُ main غائبة');
        $main = json_decode((string) file_get_contents($file), true);
        $this->assertGreaterThan(100, count($main['writes']), 'لقطةٌ فارغة');
        // ‏وأعمدةُ #311 الثلاثة (من باع ومن أرسل وبأيّ تذكرة) تدخل إدراجَ `orders` وحدَه — لا يُقارَن بها، ويُقارَن بكلّ ما عداها
        $now = ['writes' => array_map([$this, 'withoutTheQueuedSaleColumns'], $now['writes']), 'state' => $this->withoutAnEmptyOverlapAck($this->withoutAnEmptyMovementSource($this->withoutTheExitStamp($this->withoutAnEmptyPayrollMirror($this->withoutAttribution($now['state'])))))];
        $main = ['writes' => array_map([$this, 'withoutTheQueuedSaleColumns'], $main['writes']), 'state' => $this->withoutAttribution($main['state'])];
        $this->assertSame($main['writes'], $now['writes'], 'كتابةٌ في جدولٍ غيرِ السجلّ تغيّرت عمّا يكتبه main');
        $this->assertSame($main['state'], $now['state'], 'صفٌّ للمتجر يختلف عمّا يتركه main');

        // ‏وفي المشي ثلاثُ إزالات — وكلٌّ منها سجلُّها
        if (Schema::hasTable('order_line_removals')) {
            $this->assertSame(['addon', 'line', 'replace'], DB::table('order_line_removals')->where('business_id', $this->shop->id)->orderBy('kind')->pluck('kind')->all());
        }
    }
}
