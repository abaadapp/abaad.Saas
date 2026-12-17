<?php

namespace App\Support;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\FixedAsset;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\StockAdjustment;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\Transaction;
use App\Models\User;
use Closure;
use Illuminate\Database\QueryException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use SplPriorityQueue;

/**
 * سنةُ مستودع الكيماويات — تُعاد يومًا بيومٍ من بابها.
 *
 * ═══ لماذا لا تُرصّ الصفوف ═══
 *
 * البذرُ القديم كتب كلَّ شاشةٍ وحدها: فواتيرُ بيعٍ لا يتحرّك بها رفّ، وأوامرُ
 * شراءٍ يُقيَّد مخزونُها ولا يصل، ومصروفاتٌ في الدفتر بلا حركة. فكانت كلُّ
 * شاشةٍ تصدق وحدها والميزانيّةُ تكذب: مخزونٌ سالبٌ في الدفتر بمئة وسبعين ألفًا
 * ورفوفٌ ملأى، وصندوقٌ مكشوفٌ آخرَ الشهر، وضريبةُ مدخلاتٍ صفر.
 *
 * ═══ ما يجري هنا ═══
 *
 * كلُّ ما يقع في السنة حدثٌ له ساعته، والأحداثُ تُنفَّذ بترتيب ساعاتها والساعةُ
 * مضبوطةٌ عليها (`Carbon::setTestNow`) — فيُكتب كلُّ شيءٍ بالباب الذي تكتب به
 * شاشتُه ويؤرَّخ بيومه:
 *
 *   - المخزونُ الافتتاحيّ بـ`StockLedger::note` (مخزون ⇽ رأس المال).
 *   - الأصولُ تُشترى من البنك، وتُهلَك آخرَ كلّ شهرٍ كما يُهلكها زرُّ الإهلاك.
 *   - المصروفاتُ صفٌّ وحركةٌ وقيدٌ (`Books::recordExpense`).
 *   - الشراءُ دورتُه كاملة: أمرٌ ⇽ استلامٌ يُعتمد ⇽ سندُ مورّدٍ بضريبته يُعتمد ⇽ سداد.
 *   - البيعُ على الصندوق برقمه وحركةِ رفّه وقيده (`Books::recordSale`).
 *   - تسويةُ المخزون بأسبابها، وإيداعُ الصندوق في البنك كلَّ أسبوع.
 *   - والرواتبُ والعروضُ والفواتيرُ والتسليمُ والتحصيلُ أحداثٌ في السنة نفسها.
 *
 * وكلُّ مالٍ يخرج يُسأل عنه رصيدُه قبل أن يخرج: ما لا يكفيه البنكُ يُؤجَّل أيّامًا
 * كما يؤجّله تاجرٌ ينتظر تحصيلًا — فلا يُرى حسابٌ مكشوفٌ في أيّ يوم.
 *
 * وما لم يأتِ يومُه بعدُ لا يقع: سندٌ يستحقّ الشهرَ القادم يبقى ذمّةً مفتوحة،
 * وأمرٌ أُرسل أمس ينتظر بضاعتَه — كما في متجرٍ عامل.
 */
final class DemoChemicalsYear
{
    /** أدنى ما يبقى في البنك بعد سداد مورّد: رواتبُ شهرٍ وإيجارُه */
    private const BANK_FLOOR = 9000.0;

    /** [الاسم، الفئة، التكلفة، العمر بالشهور] */
    private const ASSETS = [
        ['رافعة شوكية كهربائية — 2 طن', 'معدات', 8500, 96],
        ['شاحنة نقل مواد خطرة — 3 طن', 'مركبات', 14000, 96],
        ['رفوف تخزين صناعية للبراميل', 'أثاث', 3200, 120],
        ['خزان تخزين وأنابيب نقل للمواد السائلة', 'معدات', 4800, 120],
        ['كاميرات مراقبة وأجهزة حاسب', 'أجهزة', 1900, 48],
    ];

    /** [النوع، الجهة، أدنى، أعلى، يوم الشهر] */
    private const MONTHLY = [
        ['إيجار', 'bank', 750, 750, 1],
        ['نقل وتوصيل', 'cash', 60, 160, 6],
        ['كهرباء وماء', 'bank', 140, 260, 10],
        ['اتصالات', 'bank', 45, 70, 12],
        ['تسويق', 'bank', 80, 300, 15],
        ['صيانة', 'cash', 40, 220, 18],
        ['نقل وتوصيل', 'cash', 60, 160, 21],
        ['قرطاسية', 'cash', 15, 55, 25],
    ];

    public readonly Carbon $today;

    private SplPriorityQueue $queue;

    private int $seq = 0;

    private bool $running = false;

    /** @var list<Closure> ما يُختم به بعد أن تنقضي السنة */
    private array $afterwards = [];

    /** @var list<string> */
    private array $skipped = [];

    /** @var array<int, int> [معرّف المنتج => ما صدرت به فواتيرُ ولم يُسلَّم] */
    private array $committed = [];

    /** @var array<int, array<int, true>> [الفرع => [المنتج => في الطريق]] */
    private array $onOrder = [];

    private int $bid;

    private int $refs = 0;

    private ?BankAccount $bank;

    private User $owner;

    private User $accountant;

    private User $keeper;

    /** @var list<string> حصيلةُ آخر سنةٍ أُعيدت — للتدقيق */
    private static array $lastSkipped = [];

    /**
     * @param  list<Branch>  $branches
     * @param  list<Product>  $products
     * @param  list<Supplier>  $suppliers
     * @param  list<User>  $staff
     * @param  Closure(Carbon): void  $payroll  مسيرةُ شهرٍ بباب المتجر التجريبيّ
     */
    public function __construct(
        private readonly Business $business,
        private readonly DemoChemicals $chem,
        private readonly array $branches,
        private readonly array $products,
        private readonly array $suppliers,
        private readonly array $staff,
        private readonly array $size,
        private readonly Carbon $from,
        private readonly Closure $payroll,
    ) {
        DemoGuard::assertDemo($business);

        $this->today = now()->copy();
        $this->queue = new SplPriorityQueue;
        $this->bid = $business->id;
        $this->bank = Bank::current($this->bid);

        $by = fn (string $role) => collect($staff)->firstWhere('role', $role) ?? $staff[0];
        $this->owner = $staff[0];
        $this->accountant = $by('accountant');
        $this->keeper = $by('inventory');
    }

    /** ما رُدّ من أحداث آخر سنةٍ أُعيدت — كلُّها بأسبابها */
    public static function lastSkipped(): array
    {
        return self::$lastSkipped;
    }

    /* ═════════════════════════════ الجدول ═════════════════════════════ */

    /**
     * حدثٌ في ساعته. وما بعد اليوم لا يقع — وما يُطلب في الماضي أثناء الجري
     * يقع الآن: الساعةُ لا تعود إلى الوراء.
     */
    public function at(Carbon $when, string $label, Closure $event): void
    {
        if ($this->running && $when->lt(now())) {
            $when = now()->copy();
        }
        if ($when->gt($this->today)) {
            return;
        }

        $this->queue->insert([$when->copy(), $label, $event], -($when->getTimestamp() * 100000 + $this->seq++));
    }

    /** ما يُختم به بعد انقضاء السنة — على ساعة اليوم */
    public function afterwards(Closure $event): void
    {
        $this->afterwards[] = $event;
    }

    /**
     * يُجري السنة. كلُّ حدثٍ في معاملته: ما رُدّ منه يُطوى وحده ويُذكر سببُه،
     * وعطبُ القاعدة لا يُبتلع.
     *
     * @return list<string> ما رُدّ
     */
    public function run(): array
    {
        $frozen = Carbon::getTestNow();
        $this->running = true;

        /*
         * وصاحبُ المتجر هو من يعمل طوالَ السنة — كأنّه على شاشاتها.
         *
         * الأبوابُ تنسب ما تكتبه إلى `auth()->id()`. ومن يُعيد البناء من لوحة
         * المنصّة مديرُها، ومن يُعيده وهو داخلٌ بحساب المتجر يُمحى حسابُه في
         * أوّل البناء — فيُنسب القيدُ إلى مستخدمٍ لا وجود له، ويُردّ.
         */
        $guard = auth()->guard();
        $was = $guard->user();
        $guard->setUser($this->owner);

        try {
            for ($n = 1; ! $this->queue->isEmpty(); $n++) {
                [$when, $label, $event] = $this->queue->extract();
                Carbon::setTestNow($when);

                if ($n % 150 === 0) {
                    $this->teachPlanner();
                }

                try {
                    DB::transaction(fn () => $event());
                } catch (QueryException $e) {
                    throw $e;
                } catch (RuntimeException $e) {
                    $this->skipped[] = $when->format('Y-m-d').' '.$label.': '.$e->getMessage();
                }
            }
            foreach ($this->afterwards as $event) {
                $event();
            }
        } finally {
            $this->running = false;
            Carbon::setTestNow($frozen);
            $was ? $guard->setUser($was) : $guard->forgetUser();
        }

        return self::$lastSkipped = $this->skipped;
    }

    /**
     * السنةُ كلُّها في معاملةٍ واحدة لم تُلتزم — ومخطِّطُ Postgres لا يرى صفوفها.
     *
     * يقرأ إحصاءاتٍ تقول إنّ المتجر بلا قيود، فيختار لمطابقة سند المورّد
     * (`GoodsReceipts::ledgerSums`) حلقةً متداخلة تمرّ على الدفتر كلّه لكلّ سطر:
     * ثلاثُ ثوانٍ للسند الواحد، وخمسُ دقائق للسنة. و`ANALYZE` داخل المعاملة
     * يعدّ صفوفَها هي — فيعود السؤالُ جزءًا من الثانية. وقفلُه لا يمنع قراءةً ولا كتابة.
     */
    private function teachPlanner(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ANALYZE journal_entries, journal_lines, goods_receipt_notes, supplier_invoices, branch_stocks, products');
        }
    }

    /* ═════════════════════════════ الخطّة ═════════════════════════════ */

    /** @param  array<int, list<int>>  $opening  [المنتج => [كميّةُ كلّ فرع]] */
    public function plan(array $opening): void
    {
        $from = $this->from->copy();

        $this->at($from->copy()->setTime(7, 0), 'رصيد افتتاحي', fn () => $this->open($opening));

        foreach (self::ASSETS as $i => $asset) {
            $this->at($from->copy()->addDays(1 + $i * 4)->setTime(11, 0), 'أصل ثابت', fn () => $this->buyAsset($i, ...$asset));
        }

        // الشهورُ من شهر الافتتاح إلى هذا الشهر
        for ($month = $from->copy()->startOfMonth(); $month->lte($this->today); $month->addMonth()) {
            $m = $month->copy();

            foreach (self::MONTHLY as [$type, $side, $min, $max, $day]) {
                $when = $m->copy()->addDays($day - 1)->setTime(10, 30);
                if ($when->lt($from)) {
                    continue;
                }
                $amount = round(mt_rand($min * 100, $max * 100) / 100, 3);
                $this->at($when, 'مصروف '.$type, fn () => $this->expense($type, $side, $amount, $m));
            }

            // الإهلاكُ آخرَ الشهر المنقضي — والجاري لم ينقضِ
            if ($m->copy()->endOfMonth()->lt($this->today)) {
                $this->at($m->copy()->endOfMonth()->setTime(20, 0), 'إهلاك', fn () => $this->depreciate($m));
            }

            // وتسويتا مخزونٍ في الشهر: تلفٌ أو فقدٌ أو جردٌ أو إهداءٌ أو تصحيح
            foreach ([8, 22] as $k => $day) {
                $this->at($m->copy()->addDays($day - 1)->setTime(15, 0), 'تسوية مخزون', fn () => $this->adjust($k));
            }
        }

        // الرواتبُ: آخرُ ستّة شهورٍ منقضية — بمسيرة المتجر التجريبيّ نفسها
        for ($back = min(6, (int) $this->size['months']); $back >= 1; $back--) {
            $period = $this->today->copy()->startOfMonth()->subMonths($back);
            if ($period->lt($from->copy()->startOfMonth())) {
                continue;
            }
            $this->at($period->copy()->endOfMonth()->addDay()->setTime(9, 0), 'رواتب', function () use ($period) {
                ($this->payroll)($period);
            });
        }

        // جولةُ الرفوف كلَّ أسبوع، وإيداعُ الصندوق كلَّ خميس
        for ($day = $from->copy()->addDays(3); $day->lte($this->today); $day->addWeek()) {
            $this->at($day->copy()->setTime(9, 30), 'طلب توريد', fn () => $this->reorder());
        }
        for ($day = $from->copy()->next(Carbon::THURSDAY); $day->lte($this->today); $day->addWeek()) {
            $this->at($day->copy()->setTime(18, 30), 'إيداع الصندوق', fn () => $this->deposit());
        }

        // بيعُ الصندوق: موزَّعٌ على أيّام السنة وساعات الدوام
        $count = (int) $this->size['orders'];
        $days = max(1, (int) $from->diffInDays($this->today));
        for ($i = 0; $i < $count; $i++) {
            $when = $from->copy()->addDays(1 + intdiv($i * ($days - 1), $count))->setTime(8 + $i % 11, ($i * 17) % 60);
            $this->at($when, 'بيع الصندوق', fn () => $this->sell($i));
        }
    }

    /* ═══════════════════════════ المخزون ═══════════════════════════ */

    /** @param  array<int, list<int>>  $opening */
    private function open(array $opening): void
    {
        foreach ($this->products as $p) {
            foreach ($opening[$p->id] ?? [] as $k => $qty) {
                if ($qty <= 0 || ! isset($this->branches[$k])) {
                    continue;
                }
                $branchId = $this->branches[$k]->id;
                BranchStock::adjust($this->bid, $branchId, $p->id, $qty);
                Product::whereKey($p->id)->increment('quantity', $qty);
                StockLedger::note($this->bid, $branchId, $p->fresh(), $qty, StockLedger::OPENING, $this->keeper->name, __('جرد الافتتاح'));
            }
        }
    }

    /** [حدُّ الطلب، الرصيدُ المطلوب] — المستودعُ يحمل ثلاثة أضعاف الفرع */
    private function levels(Product $p, int $branch): array
    {
        $big = $this->chem->isBulk($p);

        return $branch === 0
            ? ($big ? [8, 30] : [45, 170])
            : ($big ? [3, 10] : [15, 55]);
    }

    /** ما على الرفّ ناقصًا ما صدرت به فواتيرُ تنتظر التسليم من المستودع */
    private function available(int $branch, int $productId, ?int $shelf = null): int
    {
        $shelf ??= (int) BranchStock::where('branch_id', $this->branches[$branch]->id)->where('product_id', $productId)->value('quantity');

        return $shelf - ($branch === 0 ? (int) ($this->committed[$productId] ?? 0) : 0);
    }

    /** @param  array<int, int|float>  $quantities  [المنتج => الكميّة] */
    public function commit(array $quantities, int $sign = 1): void
    {
        foreach ($quantities as $pid => $qty) {
            $this->committed[$pid] = max(0, (int) ($this->committed[$pid] ?? 0) + $sign * (int) $qty);
        }
    }

    /**
     * جولةُ الرفوف: ما بلغ حدَّه يُطلب من مورّده حتى رصيده المطلوب.
     *
     * والمورّدُ الذي يُطلب منه صنفٌ يُكمَّل معه ما قارب حدَّه من أصنافه —
     * أمرٌ واحدٌ لا أوامرُ متفرّقة.
     *
     * @param  list<int>|null  $only  طلبٌ عاجلٌ للمستودع لأصنافٍ بعينها
     */
    public function reorder(?array $only = null): void
    {
        foreach ($this->branches as $k => $branch) {
            if ($only !== null && $k !== 0) {
                continue;
            }

            $shelf = BranchStock::where('branch_id', $branch->id)->pluck('quantity', 'product_id');
            $due = [];
            $near = [];

            foreach ($this->products as $p) {
                if (isset($this->onOrder[$branch->id][$p->id])) {
                    continue;
                }
                [$point, $target] = $this->levels($p, $k);
                $have = $this->available($k, $p->id, (int) ($shelf[$p->id] ?? 0));
                $supplier = $this->chem->supplierIndex($p);

                if ($have <= $point && ($only === null || in_array($p->id, $only, true))) {
                    $due[$supplier][] = [$p, $target - $have];
                } elseif ($have <= (int) ($point * 1.6)) {
                    $near[$supplier][] = [$p, $target - $have];
                }
            }

            foreach ($due as $supplier => $lines) {
                $this->order($branch, $this->suppliers[$supplier], array_merge($lines, $near[$supplier] ?? []));
            }
        }
    }

    /** @param  list<array{0: Product, 1: int}>  $lines */
    private function order(Branch $branch, Supplier $supplier, array $lines): void
    {
        $items = [];
        foreach ($lines as [$p, $qty]) {
            $cost = round((float) Product::whereKey($p->id)->value('cost'), 3);
            $items[] = [
                'product_id' => $p->id,
                'name' => $p->name,
                'purchase_unit' => $this->chem->unitOf($p),
                'units_per_purchase_unit' => 1,
                'cost' => $cost,
                'quantity' => $qty,
                'line_total' => PurchaseOrderTotals::line(['cost' => $cost, 'quantity' => $qty]),
            ];
        }

        $totals = PurchaseOrderTotals::compute($items, 0, 0, 5);
        $lead = 2 + mt_rand(0, 3);

        $po = PurchaseOrder::create([
            'business_id' => $this->bid,
            'branch_id' => $branch->id,
            'number' => PurchaseOrders::nextNumber($this->bid),
            'supplier_id' => $supplier->id,
            'supplier_name' => $supplier->name,
            'status' => PurchaseOrders::SENT,
            'items_subtotal' => $totals['items_subtotal'],
            'supplier_discount' => $totals['supplier_discount'],
            'shipping_cost' => $totals['shipping_cost'],
            'tax' => $totals['tax'],
            'tax_rate' => $totals['tax_rate'],
            'total' => $totals['total'],
            'payment_method' => 'آجل',
            'payment_terms_days' => 30,
            'ordered_at' => now()->toDateString(),
            'expected_delivery_at' => now()->addDays($lead)->toDateString(),
            'notes' => __('التسليم مع شهادة التحليل (COA) وصحيفة بيانات السلامة (SDS).'),
        ]);

        foreach ($items as $line) {
            $po->items()->create($line);
            $this->onOrder[$branch->id][$line['product_id']] = true;
        }
        PurchaseUnits::unhide($this->bid, array_column($items, 'purchase_unit'));

        // وبعضُ الشحنات تصل على دفعتين
        $split = mt_rand(0, 7) === 0;
        $this->at(now()->addDays($lead)->setTime(10, 0), 'استلام بضاعة', fn () => $this->receive($po, $split));
    }

    private function receive(PurchaseOrder $po, bool $half): void
    {
        $po = $po->fresh('items');
        $lines = $po->items->mapWithKeys(fn ($item) => [
            $item->id => $half ? max(1, intdiv((int) $item->remaining, 2)) : (int) $item->remaining,
        ])->filter()->all();

        $note = GoodsReceipts::record($po, $lines, [
            'received_at' => now()->toDateString(),
            'receiver' => $this->keeper->name,
        ], $this->keeper);
        GoodsReceipts::approve($note, $this->owner);

        if ($half) {
            $this->at(now()->addDays(4)->setTime(10, 0), 'استلام بقيّة الشحنة', fn () => $this->receive($po, false));

            return;
        }

        foreach ($po->items as $item) {
            unset($this->onOrder[$po->branch_id][$item->product_id]);
        }

        $this->at(now()->addDays(2)->setTime(12, 0), 'سند مورّد', fn () => $this->bill($po));
    }

    /** سندُ المورّد بضريبته — يُكتب ويُعتمد، ويُسدَّد في أجله */
    private function bill(PurchaseOrder $po): void
    {
        $po = $po->fresh();

        $invoice = SupplierInvoices::create($this->bid, [
            'supplier_id' => $po->supplier_id,
            'purchase_order_id' => $po->id,
            'supplier_ref' => 'SI-'.now()->format('ym').'-'.str_pad((string) ++$this->refs, 3, '0', STR_PAD_LEFT),
            'issued_at' => now()->toDateString(),
            'due_at' => now()->addDays(30)->toDateString(),
            'subtotal' => (float) $po->items_subtotal,
            'tax' => (float) $po->tax,
        ], $this->accountant);
        SupplierInvoices::approve($invoice, $this->owner);

        // بعضُها يُسدَّد قبل أجله، وأكثرُها في أجله
        $on = mt_rand(0, 2) === 0 ? now()->addDays(mt_rand(10, 25)) : now()->addDays(30);
        $this->at($on->setTime(11, 0), 'سداد مورّد', fn () => $this->pay($invoice, 0));
    }

    /** سدادُ السند من البنك — كما يكتبه زرّ «سداد» — وما لا يكفيه الرصيدُ ينتظر */
    private function pay(SupplierInvoice $invoice, int $attempt): void
    {
        $invoice = $invoice->fresh();
        $amount = round($invoice->outstanding(), 3);
        if ($amount <= 0) {
            return;
        }

        if (Ledger::balance($this->bid, 'bank') - $amount < self::BANK_FLOOR) {
            if ($attempt < 15) {
                $this->at(now()->addDays(4), 'سداد مورّد مؤجّل', fn () => $this->pay($invoice, $attempt + 1));
            }

            return;
        }

        Ledger::post($this->bid, __('سداد سند مورّد: ').$invoice->supplier_ref, [
            ['account' => 'payable', 'debit' => $amount, 'memo' => $invoice->supplier?->name],
            ['account' => 'bank', 'credit' => $amount],
        ], now(), 'سداد مورّد', null, $this->accountant->id, $invoice);

        $invoice->update(['paid' => round((float) $invoice->paid + $amount, 3)]);
        $invoice->syncStatus();
    }

    /**
     * تسويةُ المخزون — كما تكتبها شاشتُها: الصفُّ والرفُّ والحركةُ وقيدُ الفرق.
     */
    private function adjust(int $k): void
    {
        $reason = StockAdjustment::REASONS[mt_rand(0, count(StockAdjustment::REASONS) - 1)];
        $branch = $this->branches[mt_rand(0, 3) === 0 ? 1 : 0];
        $product = Product::find($this->products[mt_rand(0, count($this->products) - 1)]->id);
        $big = $this->chem->isBulk($product);

        $delta = $big ? -1 : -mt_rand(1, 4);
        if (in_array($reason, ['جرد', 'تصحيح'], true) && mt_rand(0, 2) === 0) {
            $delta = $big ? 1 : mt_rand(1, 3);
        }
        $delta = (int) Waste::normalizeDelta($reason, $delta);

        $cost = round((float) $product->cost, 3);

        $adjustment = StockAdjustment::create([
            'business_id' => $this->bid,
            'branch_id' => $branch->id,
            'product_id' => $product->id,
            'number' => StockAdjustment::nextNumber($this->bid),
            'quantity_delta' => $delta,
            'cost_at_time' => $cost,
            'reason' => $reason,
            'notes' => match ($reason) {
                'تلف' => __('عبوة متسرّبة أثناء التفريغ'),
                'فقد' => __('نقصٌ اكتُشف في الجولة الأسبوعية'),
                'إهداء' => __('عيّنة لعميل لتجربة المنتج'),
                'جرد' => __('فرق الجرد الشهري'),
                default => __('تصحيح إدخال سابق'),
            },
            'created_by' => $this->keeper->id,
            'adjusted_at' => now()->toDateString(),
        ]);

        BranchStock::ensureAllocated($this->bid, $product->id, (int) $product->quantity);

        if ($delta < 0 && ($this->available($branch->id === $this->branches[0]->id ? 0 : 1, $product->id) < -$delta
            || ! BranchStock::draw($branch->id, $product->id, -$delta))) {
            throw new RuntimeException(__('الرفّ لا يحمل ما يُسوّى'));
        }
        if ($delta > 0) {
            BranchStock::adjust($this->bid, $branch->id, $product->id, $delta);
        }

        $product->increment('quantity', $delta);

        InventoryMovement::create([
            'business_id' => $this->bid,
            'branch_id' => $branch->id,
            'product_id' => $product->id,
            'product_name' => $product->name,
            'sku' => $product->sku,
            'type' => $delta > 0 ? 'إضافة كمية' : 'خصم كمية',
            'quantity' => ($delta > 0 ? '+' : '').$delta,
            'employee_name' => $this->keeper->name,
        ]);

        StockLosses::record(
            $this->bid,
            round(abs($delta) * $cost, 3),
            $delta < 0,
            __('تعديل مخزون: ').$reason.' — '.$product->name,
            now(),
            $branch->id,
            $this->keeper->id,
            $this->keeper->name,
            $reason,
            $adjustment,
        );
    }

    /* ═══════════════════════════ البيع ═══════════════════════════ */

    /** بيعُ الصندوق — كما يكتبه `PosController::checkout` */
    private function sell(int $i): void
    {
        $k = $i % 5 < 3 ? 0 : 1;
        $branch = $this->branches[$k];
        $shelf = BranchStock::where('branch_id', $branch->id)->pluck('quantity', 'product_id');

        $lines = [];
        $want = 1 + mt_rand(0, 2);
        for ($tries = 0; count($lines) < $want && $tries < 12; $tries++) {
            $p = $this->products[mt_rand(0, count($this->products) - 1)];
            $big = $this->chem->isBulk($p);
            // الصندوقُ يبيع العبوات الصغيرة أكثر — والبراميلُ بالواحد والاثنين
            if ($big && mt_rand(0, 2) > 0) {
                continue;
            }
            $qty = $big ? mt_rand(1, 2) : mt_rand(2, 14);
            if (isset($lines[$p->id]) || $this->available($k, $p->id, (int) ($shelf[$p->id] ?? 0)) < $qty) {
                continue;
            }
            $lines[$p->id] = [$p, $qty];
        }

        if ($lines === []) {
            throw new RuntimeException(__('لا صنفَ على الرفّ لهذا البيع'));
        }

        $subtotal = round(array_sum(array_map(fn ($l) => (float) $l[0]->price * $l[1], $lines)), 3);
        $tax = round($subtotal * 0.05, 3);
        $total = round($subtotal + $tax, 3);
        $method = [PaymentMethods::CASH, PaymentMethods::CARD, PaymentMethods::CASH, PaymentMethods::TRANSFER, PaymentMethods::CARD][$i % 5];
        $customer = $i % 3 === 0 ? $this->customerFor($i) : null;
        $cashier = $this->cashierAt($branch);

        $numbers = new OrderNumbers($this->bid);
        $order = $numbers->createNumbered([
            'business_id' => $this->bid,
            'customer_name' => $customer?->name ?? 'عميل نقدي',
            'customer_id' => $customer?->id,
            'employee_name' => $cashier->name,
            'user_id' => $cashier->id,
            'sent_by_user_id' => $cashier->id,
            'branch_id' => $branch->id,
            'branch' => $branch->name,
            'channel' => SalesChannel::POS,
            'bank_account_id' => in_array($method, Bank::METHODS, true) ? Bank::depositFor($this->bid, null) : null,
            'payment_method' => $method,
            'payment_status' => 'مدفوع',
            'subtotal' => $subtotal,
            'discount' => 0,
            'tax' => $tax,
            'delivery_fee' => 0,
            'total' => $total,
            'ordered_at' => now(),
            'status' => OrderStatus::COMPLETED,
        ], $numbers->salePrefix());

        foreach ($lines as [$p, $qty]) {
            $cost = round((float) Product::whereKey($p->id)->value('cost'), 3);
            $order->items()->create([
                'product_id' => $p->id,
                'name' => $p->name,
                'price' => (float) $p->price,
                ...Boutiques::itemColumns(null, $cost),
                'quantity' => $qty,
                'total' => round((float) $p->price * $qty, 3),
            ]);
        }

        StockLedger::move($this->bid, $branch->id, array_map(fn ($l) => -$l[1], $lines), 'بيع', $cashier->name);

        Transaction::create([
            'business_id' => $this->bid,
            'order_id' => $order->id,
            'reference' => $order->number,
            'description' => 'مبيعات نقطة البيع — '.$order->customer_name,
            'kind' => Transaction::SALE,
            'method' => $method,
            'bank_account_id' => $order->bank_account_id,
            'type' => 'دخل',
            'amount' => $total,
            'tax_amount' => $tax,
            'employee_name' => $cashier->name,
            'occurred_at' => now(),
        ]);

        Books::recordSale($order->fresh());
    }

    private function customerFor(int $i): ?Customer
    {
        return Customer::where('business_id', $this->bid)->orderBy('id')->skip($i % 24)->first();
    }

    private function cashierAt(Branch $branch): User
    {
        $here = collect($this->staff)->filter(fn (User $u) => in_array($u->role, ['cashier', 'sales'], true) && $u->branch === $branch->name);

        return $here->isNotEmpty() ? $here->values()[mt_rand(0, $here->count() - 1)] : $this->staff[1] ?? $this->owner;
    }

    /* ═══════════════════════════ المال ═══════════════════════════ */

    /** إيداعُ الصندوق في البنك — يبقى فيه ما يكفي لمصروفات الأسبوع */
    private function deposit(): void
    {
        $cash = Ledger::balance($this->bid, 'cash');
        $amount = floor(($cash - 400) / 50) * 50;
        if ($amount < 100) {
            return;
        }

        Books::recordMovement($this->bid, [
            'kind' => 'cash_to_bank',
            'amount' => $amount,
            'occurred_at' => now(),
            'branch_id' => $this->branches[0]->id,
            'description' => __('إيداع مبيعات الأسبوع في البنك'),
        ], $this->accountant->id, $this->accountant->name);
    }

    /**
     * مصروفٌ كما تكتبه شاشتُه: الصفُّ، وحركتُه، وقيدُه من بابه.
     *
     * ومن جهةٍ لا يكفيها رصيدُها يُدفع من الأخرى — وما لا تكفيه الجهتان
     * يُؤجَّل يومين.
     */
    private function expense(string $type, string $side, float $amount, Carbon $month, int $attempt = 0): void
    {
        if (Ledger::balance($this->bid, $side) < $amount) {
            $side = $side === 'bank' ? 'cash' : 'bank';
        }
        if (Ledger::balance($this->bid, $side) - ($side === 'bank' ? 2000 : 0) < $amount) {
            if ($attempt < 10) {
                $this->at(now()->addDays(2), 'مصروف مؤجّل', fn () => $this->expense($type, $side, $amount, $month, $attempt + 1));
            }

            return;
        }

        $method = $side === 'bank' ? PaymentMethods::TRANSFER : PaymentMethods::CASH;
        $last = Expense::where('business_id', $this->bid)->whereNotNull('reference')->orderByDesc('id')->value('reference');

        $expense = Expense::create([
            'business_id' => $this->bid,
            'branch_id' => $this->branches[0]->id,
            'reference' => 'EXP-'.(($last && preg_match('/(\d+)$/', $last, $m)) ? (int) $m[1] + 1 : 1001),
            'type' => $type,
            'description' => $type.' — '.$month->translatedFormat('F Y'),
            'amount' => $amount,
            'method' => $method,
            'bank_account_id' => $side === 'bank' ? $this->bank?->id : null,
            'employee_name' => $this->accountant->name,
            'spent_at' => now(),
            'due_date' => now()->toDateString(),
            'status' => 'مدفوع',
        ]);

        $transaction = Transaction::create([
            'business_id' => $this->bid,
            'branch_id' => $this->branches[0]->id,
            'reference' => Transaction::nextReference($this->bid),
            'description' => $expense->type.' — '.$expense->description,
            'method' => $method,
            'bank_account_id' => $expense->bank_account_id,
            'type' => 'مصروف',
            'amount' => $amount,
            'employee_name' => $expense->employee_name,
            'occurred_at' => now(),
        ]);
        $expense->update(['transaction_id' => $transaction->id]);

        Books::recordExpense($expense->fresh());
    }

    /* ═══════════════════════════ الأصول ═══════════════════════════ */

    private function buyAsset(int $i, string $name, string $category, float|int $cost, int $life): void
    {
        $asset = FixedAsset::create([
            'business_id' => $this->bid,
            'branch_id' => $this->branches[0]->id,
            'name' => $name,
            'code' => 'FA-'.str_pad((string) ($i + 1), 3, '0', STR_PAD_LEFT),
            'category' => $category,
            'purchased_at' => now()->toDateString(),
            'cost' => $cost,
            'salvage_value' => round($cost * 0.1, 3),
            'life_months' => $life,
            'accumulated' => 0,
            'status' => 'نشط',
        ]);
        AssetCategories::unhide($this->bid, [$category]);

        Ledger::post($this->bid, __('شراء أصل ثابت: ').$asset->name, [
            ['account' => 'fixed_assets', 'debit' => (float) $asset->cost, 'memo' => $asset->name],
            ['account' => 'bank', 'credit' => (float) $asset->cost],
        ], Carbon::parse($asset->purchased_at), 'أصل ثابت', $this->branches[0]->id, $this->owner->id, $asset);
    }

    /** إهلاكُ الشهر — كما يرحّله زرُّ «ترحيل الإهلاك» */
    private function depreciate(Carbon $month): void
    {
        $through = $month->copy()->endOfMonth();
        $moved = [];

        foreach (FixedAsset::where('business_id', $this->bid)->where('status', 'نشط')->orderBy('id')->get() as $asset) {
            $due = $asset->dueThrough($through);
            if ($due <= 0) {
                continue;
            }
            $asset->update(['depreciated_through' => $through->toDateString()]);
            FixedAsset::whereKey($asset->id)->increment('accumulated', $due);
            $moved[] = ['name' => $asset->name, 'due' => $due];
        }

        if ($moved === []) {
            return;
        }

        $lines = array_map(fn ($m) => ['account' => 'depreciation', 'debit' => $m['due'], 'memo' => $m['name']], $moved);
        $lines[] = ['account' => 'accumulated_depreciation', 'credit' => round(array_sum(array_column($moved, 'due')), 3)];

        Ledger::post($this->bid, __('إهلاك شهر :m', ['m' => $through->format('Y-m')]), $lines, $through, 'إهلاك', null, $this->accountant->id);
    }
}
