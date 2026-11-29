<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiquePriceAgreement;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueMovements;
use App\Support\Boutiques;
use App\Support\BoutiqueSales;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * أرقامُ البوتيك كلُّها كما كانت بالبيسة — ولا صفَّ خصمٍ قبل الورقة (`boutique_return_nettings`).
 *
 * الحاسبةُ الموحّدة (`BoutiqueMoney::sql` و`item`) صارت تطرح ما رُدّ بإشعارٍ قبل الورقة. ولا يُقبل
 * أن يتغيّر بها رقمٌ واحد لمتجرٍ لم يُكتب له صفُّ خصم — والمفتاحُ مطفأٌ للجميع. فتُزرع هنا بيعاتٌ
 * بنسبٍ مختلفة، وقطعٌ في باقة، وبندٌ بالسعر المتّفق عليه، وضريبةٌ أُخرجت قبل العمولة، وفرعان،
 * وتصحيحُ كمّيّة، وطلبٌ ملغى، وفاتورةُ عميلٍ تغطّي طلبًا — ثمّ يُقرأ كلُّ رقم: الكشفُ والتقريرُ
 * وملخّصُ المبيعات ونافذةُ كلّ فاتورة وسجلُّ الحركات ورصيدُه، ثمّ الورقةُ ومصروفُها وتوزيعُه
 * وقيدُها، والكشفُ والسجلُّ بعدها.
 *
 * والأرقامُ المكتوبة أدناه حرفيّةٌ — أُخذت بتشغيل هذا الملفّ نفسِه على الإيداع الأب (114fa58a)
 * قبل أن تُمسّ الحاسبة، فما تقوله الحاسبةُ اليوم هو ما قالته قبلها.
 */
class ABoutiqueSheetKeepsEveryFigureWithoutANettingTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Branch $main;

    private Branch $north;

    private User $owner;

    private Customer $hotel;

    /** @var array<string, Boutique> */
    private array $boutiques = [];

    /** @var array<string, Product> */
    private array $products = [];

    protected function setUp(): void
    {
        parent::setUp();
        foreach (array_keys((array) config('storefront')) as $key) {
            if (str_starts_with($key, 'ribbon_') && str_ends_with($key, '_businesses')) {
                config(['storefront.'.$key => []]);
            }
        }
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create([
            'name' => 'متجر الأرقام', 'type' => 'محل ورد', 'status' => 'نشط',
            'boutiques_enabled' => true, 'boutique_components_enabled' => true,
        ]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->main = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->north = Branch::create(['business_id' => $this->shop->id, 'name' => 'الشمال']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'golden@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111112', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);

        $this->boutiques['lama'] = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->boutiques['noor'] = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك نور', 'commission_rate' => 12.5, 'active' => true]);

        $this->products['bag'] = $this->product('حقيبة', 50, $this->boutiques['lama']->id);
        $this->products['ring'] = $this->product('خاتم', 12, $this->boutiques['lama']->id);
        $this->products['silver'] = $this->product('قطعة فضة', 7, $this->boutiques['lama']->id);
        $this->products['scarf'] = $this->product('وشاح', 13.335, $this->boutiques['noor']->id);
        $this->products['pin'] = $this->product('دبوس', 1.005, $this->boutiques['noor']->id);
        $this->products['rose'] = $this->product('ورد', 10, null);
        $this->products['bouquet'] = $this->product('باقة الفضة', 20, null);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->products['bouquet']->id, 'component_product_id' => $this->products['silver']->id, 'quantity' => 1, 'wastage_percent' => 0]);

        // السعرُ المتّفق عليه للخاتم عشرة، من أوّل فبراير (`BoutiquePolicy`)
        DB::table('businesses')->where('id', $this->shop->id)->update(['boutique_policy_from' => '2027-02-01']);
        BoutiquePriceAgreement::create([
            'business_id' => $this->shop->id, 'boutique_id' => $this->boutiques['lama']->id, 'product_id' => $this->products['ring']->id,
            'price' => 10, 'starts_on' => '2027-02-01', 'reference' => 'اتفاق الخاتم',
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, ?int $boutique): Product
    {
        $p = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1,
            'quantity' => 200, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
        ]);
        foreach ([$this->main, $this->north] as $branch) {
            BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $branch->id, 'product_id' => $p->id, 'quantity' => 100]);
        }

        return $p;
    }

    /** بيعٌ من الصندوق في فرع — نقدًا، أو آجلًا للفندق */
    private function sell(Branch $branch, array $lines, bool $credit = false): Order
    {
        $this->withSession(['current_branch' => $branch->id])->postJson('/pos/checkout', [
            'items' => array_map(fn ($l) => ['id' => $this->products[$l[0]]->id, 'name' => $this->products[$l[0]]->name, 'qty' => $l[1], 'price' => (float) $this->products[$l[0]]->price], $lines),
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('g', true),
        ] + ($credit ? ['credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id] : []))->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function sellTheMonth(): void
    {
        $this->sell($this->main, [['bag', 2], ['rose', 1]]);
        $scarves = $this->sell($this->main, [['scarf', 3]]);
        $this->sell($this->main, [['pin', 7]]);
        $this->sell($this->main, [['ring', 2]]);
        // وتصحيحُ كمّيّةٍ في يومها
        OrderCorrection::setQuantity($scarves, OrderItem::where('order_id', $scarves->id)->firstOrFail(), 2, 'خطأ في الإدخال');

        Carbon::setTestNow('2027-02-14 16:30:00');
        $north = $this->sell($this->north, [['scarf', 1], ['bag', 1]]);
        $this->sell($this->north, [['bouquet', 2]]);
        $cancelled = $this->sell($this->north, [['pin', 2]]);

        // وضريبةٌ داخل السعر أُخرجت قبل العمولة — لبندٍ واحد، كما يكتبه بيعٌ بعد يوم القاعدة
        DB::table('order_items')->where('order_id', $north->id)->where('product_id', $this->products['scarf']->id)->update(['boutique_vat_rate' => 5]);

        // وطلبٌ ملغى قبل ورقته
        OrderCorrection::cancel($cancelled, 'ألغاه الزبون');

        Carbon::setTestNow('2027-02-20 11:00:00');
        // وفاتورةُ عميلٍ تغطّي طلبًا آجلًا
        $billed = $this->sell($this->main, [['bag', 1], ['pin', 3]], credit: true);
        CustomerInvoices::issue(CustomerInvoices::fromOrder($billed, [], $this->owner->id), $this->owner->id);
    }

    /** كلُّ رقمٍ يُقرأ للمتجر — بلا معرّفات (تختلف بين القاعدتين) وبالبيسة */
    private function figures(): array
    {
        $bid = (int) $this->shop->id;
        $out = [];

        foreach ($this->boutiques as $key => $b) {
            $statement = Boutiques::statement($bid, (int) $b->id, '2027-02');
            usort($statement['lines'], fn ($x, $y) => strcmp($x['name'].'|'.$x['rate'], $y['name'].'|'.$y['rate']));
            $out["statement.{$key}"] = $statement;
            $out["sold.{$key}"] = Boutiques::soldTotals($bid, $b, Carbon::parse('2027-02-01'), null, null, Carbon::parse('2027-02-28 23:59:59'));
            $register = BoutiqueMovements::page($bid, (int) $b->id, BoutiqueMovements::filters(Request::create('/', 'GET', ['period' => '2027-02'])), $this->owner);
            // وصفوفُ السجلّ بأرقامها وما يُعرف به كلٌّ منها — لا بمن كتبه ولا بروابطه
            $register['rows'] = array_map(fn (array $r) => array_intersect_key($r, array_flip(['kind', 'category', 'at', 'name', 'quantity', 'amount', 'effect', 'balance', 'order', 'sheet'])), $register['rows']);
            $out["register.{$key}"] = $register;
            $out["balance.{$key}"] = BoutiqueMovements::balance($bid, (int) $b->id);
            $out["effects.{$key}"] = BoutiqueMovements::effects($bid, (int) $b->id);
        }
        $out['sold.own'] = Boutiques::soldTotals($bid, Boutiques::OWN, Carbon::parse('2027-02-01'), null, null, Carbon::parse('2027-02-28 23:59:59'));
        $out['summary'] = BoutiqueSales::summary($bid, BoutiqueSales::filters(Request::create('/', 'GET', ['period' => '2027-02']), $bid));

        foreach (Order::where('business_id', $bid)->where('is_held', false)->orderBy('id')->get() as $n => $order) {
            $out["window.{$n}"] = BoutiqueSales::invoice($bid, (int) $order->id);
        }

        return $this->plain($out);
    }

    private function sheets(): array
    {
        $bid = (int) $this->shop->id;
        Carbon::setTestNow('2027-03-02 09:00:00');
        $out = [];

        foreach ($this->boutiques as $key => $b) {
            $sheet = Boutiques::settle($this->shop, $b, '2027-02');
            $expense = Expense::find($sheet->expense_id);
            $out["sheet.{$key}"] = collect($sheet->fresh()->only([
                'number', 'period', 'gross', 'adjustment', 'vat', 'commission', 'net', 'lines_count', 'rounding',
                'components_due', 'components_credit', 'components_net', 'accrued_at_sale',
            ]))->all() + [
                'expense' => $expense?->only(['amount', 'branch_id', 'spent_at', 'due_date']),
                'split' => $expense ? $expense->allocations()->join('branches', 'branches.id', '=', 'expense_branch_allocations.branch_id')
                    ->orderBy('branches.name')->get(['branches.name', 'expense_branch_allocations.amount'])->map(fn ($a) => [$a->name, (float) $a->amount])->all() : [],
                'carried' => OrderItem::where('boutique_settlement_id', $sheet->id)->count(),
            ];
        }
        foreach (['boutique_payable', 'boutique_receivable', 'cogs'] as $account) {
            $out["ledger.{$account}"] = Ledger::balance($bid, $account);
        }
        $out['sheets'] = BoutiqueSettlement::where('business_id', $bid)->count();

        return $this->plain($out);
    }

    /** يُسقط المعرّفات ويقرأ كلَّ رقمٍ بثلاث منازل — فتقرأ SQLite وPostgreSQL الشيءَ نفسَه */
    private function plain(mixed $v, ?string $key = null): mixed
    {
        if (is_array($v)) {
            $out = [];
            foreach ($v as $k => $x) {
                if (is_string($k) && (in_array($k, ['id', 'ids', 'key', 'ref', 'url', 'href'], true) || str_ends_with($k, '_id') || str_ends_with($k, '_url'))) {
                    continue;
                }
                $out[$k] = $this->plain($x, is_string($k) ? $k : $key);
            }

            return $out;
        }
        if (is_object($v)) {
            return $this->plain(json_decode(json_encode($v), true), $key);
        }
        if (is_bool($v) || $v === null) {
            return $v;
        }
        if (is_int($v) || is_float($v) || (is_string($v) && is_numeric($v) && ! str_contains($v, ' '))) {
            return round((float) $v, 3) + 0.0;
        }

        return $v;
    }

    public function test_every_figure_before_and_after_the_sheet_is_what_the_parent_commit_said(): void
    {
        $this->sellTheMonth();
        $before = $this->figures();
        $sheets = $this->sheets();
        $after = $this->figures();

        $this->assertSame(self::EXPECTED, ['before' => $before, 'sheets' => $sheets, 'after' => $after]);
    }

    /** ما قالته الحاسبةُ على 114fa58a — بالبيسة، على SQLite وPostgreSQL سواءً */
    private const EXPECTED = [
        'before' => [
            'statement.lama' => [
                'period' => '2027-02',
                'from' => '2027-02-10',
                'to' => '2027-02-14',
                'from_at' => '2027-02-10 10:00:00',
                'to_at' => '2027-02-14 16:30:00',
                'partial' => true,
                'lines' => [
                    [
                        'name' => 'حقيبة',
                        'variant' => null,
                        'rate' => 20.0,
                        'source' => 'orders',
                        'quantity' => 3.0,
                        'gross' => 150.0,
                        'adjustment' => 0.0,
                        'vat' => 0.0,
                        'commission' => 30.0,
                        'net' => 120.0,
                    ],
                    [
                        'name' => 'خاتم',
                        'variant' => null,
                        'rate' => 20.0,
                        'source' => 'orders',
                        'quantity' => 2.0,
                        'gross' => 24.0,
                        'adjustment' => 4.0,
                        'vat' => 0.0,
                        'commission' => 4.0,
                        'net' => 16.0,
                    ],
                ],
                'quantity' => 5.0,
                'gross' => 174.0,
                'adjustment' => 4.0,
                'vat' => 0.0,
                'commission' => 34.0,
                'net' => 136.0,
                'lines_count' => 2.0,
                'components' => [
                    'lines' => [
                        ['name' => 'قطعة فضة', 'source' => 'recipe', 'unit_price' => 7.0, 'quantity' => 2.0, 'amount' => 14.0],
                    ],
                    'due' => 14.0,
                    'credit' => 0.0,
                    'credit_available' => 0.0,
                    'net' => 14.0,
                    'count' => 1.0,
                    'from_at' => '2027-02-14 16:30:00',
                    'to_at' => '2027-02-14 16:30:00',
                    'credit_plan' => [],
                ],
                'payable' => 150.0,
                'awaiting' => ['lines' => 0.0, 'invoices' => 0.0, 'quantity' => 0.0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0],
                'reopened' => ['lines' => 0.0, 'invoices' => 0.0, 'quantity' => 0.0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0],
            ],
            'sold.lama' => [
                'gross' => 224.0,
                'commission' => 44.0,
                'net' => 176.0,
                'quantity' => 6.0,
                'orders' => 4.0,
                'lines' => 4.0,
                'invoices' => 0.0,
                'awaiting_net' => 0.0,
            ],
            'register.lama' => [
                'rows' => [
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-20 11:00',
                        'name' => 'حقيبة',
                        'quantity' => 1.0,
                        'amount' => 40.0,
                        'effect' => 40.0,
                        'balance' => 190.0,
                        'order' => 'INV-000008',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-14 16:30',
                        'name' => 'حقيبة',
                        'quantity' => 1.0,
                        'amount' => 40.0,
                        'effect' => 40.0,
                        'balance' => 150.0,
                        'order' => 'INV-000005',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'piece',
                        'category' => 'dues',
                        'at' => '2027-02-14 16:30',
                        'name' => 'قطعة فضة',
                        'quantity' => 2.0,
                        'amount' => 14.0,
                        'effect' => 14.0,
                        'balance' => 110.0,
                        'order' => 'INV-000006',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-10 10:00',
                        'name' => 'خاتم',
                        'quantity' => 2.0,
                        'amount' => 16.0,
                        'effect' => 16.0,
                        'balance' => 96.0,
                        'order' => 'INV-000004',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-10 10:00',
                        'name' => 'حقيبة',
                        'quantity' => 2.0,
                        'amount' => 80.0,
                        'effect' => 80.0,
                        'balance' => 80.0,
                        'order' => 'INV-000001',
                        'sheet' => null,
                    ],
                ],
                'page' => 1.0,
                'last_page' => 1.0,
                'total' => 5.0,
                'per_page' => 25.0,
                'opening' => 0.0,
                'closing' => 190.0,
                'balance' => [
                    'unsettled' => 176.0,
                    'invoiced' => 0.0,
                    'withheld' => 0.0,
                    'pieces_unsettled' => 14.0,
                    'sheets_unpaid' => 0.0,
                    'pieces_unpaid' => 0.0,
                    'credit' => 0.0,
                    'claims' => 0.0,
                    'net' => 190.0,
                ],
                'groups' => [
                    'dues' => ['count' => 5.0, 'effect' => 190.0],
                    'sheets' => ['count' => 0.0, 'effect' => 0.0],
                    'payments' => ['count' => 0.0, 'effect' => 0.0],
                    'returns' => ['count' => 0.0, 'effect' => 0.0],
                    'holds' => ['count' => 0.0, 'effect' => 0.0],
                    'credits' => ['count' => 0.0, 'effect' => 0.0],
                ],
                'categories' => [
                    'cash' => ['count' => 0.0, 'effect' => 0.0, 'in' => 0.0, 'out' => 0.0],
                    'dues' => ['count' => 5.0, 'effect' => 190.0, 'in' => 190.0, 'out' => 0.0],
                    'expense' => ['count' => 0.0, 'effect' => 0.0, 'in' => 0.0, 'out' => 0.0],
                    'non_cash' => ['count' => 0.0, 'effect' => 0.0, 'in' => 0.0, 'out' => 0.0],
                ],
            ],
            'balance.lama' => [
                'unsettled' => 176.0,
                'invoiced' => 0.0,
                'withheld' => 0.0,
                'pieces_unsettled' => 14.0,
                'sheets_unpaid' => 0.0,
                'pieces_unpaid' => 0.0,
                'credit' => 0.0,
                'claims' => 0.0,
                'net' => 190.0,
            ],
            'effects.lama' => 190.0,
            'statement.noor' => [
                'period' => '2027-02',
                'from' => '2027-02-10',
                'to' => '2027-02-14',
                'from_at' => '2027-02-10 10:00:00',
                'to_at' => '2027-02-14 16:30:00',
                'partial' => true,
                'lines' => [
                    [
                        'name' => 'دبوس',
                        'variant' => null,
                        'rate' => 12.5,
                        'source' => 'orders',
                        'quantity' => 7.0,
                        'gross' => 7.035,
                        'adjustment' => 0.0,
                        'vat' => 0.0,
                        'commission' => 0.879,
                        'net' => 6.156,
                    ],
                    [
                        'name' => 'وشاح',
                        'variant' => null,
                        'rate' => 12.5,
                        'source' => 'orders',
                        'quantity' => 3.0,
                        'gross' => 40.005,
                        'adjustment' => 0.0,
                        'vat' => 0.635,
                        'commission' => 4.922,
                        'net' => 34.448,
                    ],
                ],
                'quantity' => 10.0,
                'gross' => 47.04,
                'adjustment' => 0.0,
                'vat' => 0.635,
                'commission' => 5.801,
                'net' => 40.604,
                'lines_count' => 2.0,
                'components' => [
                    'lines' => [],
                    'due' => 0.0,
                    'credit' => 0.0,
                    'credit_available' => 0.0,
                    'net' => 0.0,
                    'count' => 0.0,
                    'from_at' => null,
                    'to_at' => null,
                    'credit_plan' => [],
                ],
                'payable' => 40.604,
                'awaiting' => ['lines' => 0.0, 'invoices' => 0.0, 'quantity' => 0.0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0],
                'reopened' => ['lines' => 0.0, 'invoices' => 0.0, 'quantity' => 0.0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0],
            ],
            'sold.noor' => [
                'gross' => 50.055,
                'commission' => 6.178,
                'net' => 43.242,
                'quantity' => 13.0,
                'orders' => 4.0,
                'lines' => 4.0,
                'invoices' => 0.0,
                'awaiting_net' => 0.0,
            ],
            'register.noor' => [
                'rows' => [
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-20 11:00',
                        'name' => 'دبوس',
                        'quantity' => 3.0,
                        'amount' => 2.638,
                        'effect' => 2.638,
                        'balance' => 43.242,
                        'order' => 'INV-000008',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'cancelled',
                        'category' => 'dues',
                        'at' => '2027-02-14 16:30',
                        'name' => 'دبوس',
                        'quantity' => -2.0,
                        'amount' => -1.759,
                        'effect' => -1.759,
                        'balance' => 40.604,
                        'order' => 'INV-000007',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-14 16:30',
                        'name' => 'دبوس',
                        'quantity' => 2.0,
                        'amount' => 1.759,
                        'effect' => 1.759,
                        'balance' => 42.363,
                        'order' => 'INV-000007',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-14 16:30',
                        'name' => 'وشاح',
                        'quantity' => 1.0,
                        'amount' => 11.112,
                        'effect' => 11.112,
                        'balance' => 40.604,
                        'order' => 'INV-000005',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'changed',
                        'category' => 'dues',
                        'at' => '2027-02-10 10:00',
                        'name' => 'وشاح',
                        'quantity' => -1.0,
                        'amount' => -11.668,
                        'effect' => -11.668,
                        'balance' => 29.492,
                        'order' => 'INV-000002',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-10 10:00',
                        'name' => 'دبوس',
                        'quantity' => 7.0,
                        'amount' => 6.156,
                        'effect' => 6.156,
                        'balance' => 41.16,
                        'order' => 'INV-000003',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-10 10:00',
                        'name' => 'وشاح',
                        'quantity' => 2.0,
                        'amount' => 35.004,
                        'effect' => 35.004,
                        'balance' => 35.004,
                        'order' => 'INV-000002',
                        'sheet' => null,
                    ],
                ],
                'page' => 1.0,
                'last_page' => 1.0,
                'total' => 7.0,
                'per_page' => 25.0,
                'opening' => 0.0,
                'closing' => 43.242,
                'balance' => [
                    'unsettled' => 43.242,
                    'invoiced' => 0.0,
                    'withheld' => 0.0,
                    'pieces_unsettled' => 0.0,
                    'sheets_unpaid' => 0.0,
                    'pieces_unpaid' => 0.0,
                    'credit' => 0.0,
                    'claims' => 0.0,
                    'net' => 43.242,
                ],
                'groups' => [
                    'dues' => ['count' => 6.0, 'effect' => 45.001],
                    'sheets' => ['count' => 0.0, 'effect' => 0.0],
                    'payments' => ['count' => 0.0, 'effect' => 0.0],
                    'returns' => ['count' => 1.0, 'effect' => -1.759],
                    'holds' => ['count' => 0.0, 'effect' => 0.0],
                    'credits' => ['count' => 0.0, 'effect' => 0.0],
                ],
                'categories' => [
                    'cash' => ['count' => 0.0, 'effect' => 0.0, 'in' => 0.0, 'out' => 0.0],
                    'dues' => ['count' => 7.0, 'effect' => 43.242, 'in' => 56.669, 'out' => 13.427],
                    'expense' => ['count' => 0.0, 'effect' => 0.0, 'in' => 0.0, 'out' => 0.0],
                    'non_cash' => ['count' => 0.0, 'effect' => 0.0, 'in' => 0.0, 'out' => 0.0],
                ],
            ],
            'balance.noor' => [
                'unsettled' => 43.242,
                'invoiced' => 0.0,
                'withheld' => 0.0,
                'pieces_unsettled' => 0.0,
                'sheets_unpaid' => 0.0,
                'pieces_unpaid' => 0.0,
                'credit' => 0.0,
                'claims' => 0.0,
                'net' => 43.242,
            ],
            'effects.noor' => 43.242,
            'sold.own' => [
                'gross' => 50.0,
                'commission' => 0.0,
                'net' => 0.0,
                'quantity' => 3.0,
                'orders' => 2.0,
                'lines' => 2.0,
                'invoices' => 0.0,
                'awaiting_net' => 0.0,
            ],
            'summary' => [
                'period' => '2027-02',
                'boutique' => null,
                'standalone' => [
                    'gross' => 274.055,
                    'commission' => 50.178,
                    'net' => 219.242,
                    'quantity' => 19.0,
                    'lines' => 8.0,
                    'awaiting_net' => 42.638,
                    'orders' => 6.0,
                    'taxed_orders' => 0.0,
                ],
                'invoices' => [
                    'lines' => 0.0,
                    'invoices' => 0.0,
                    'quantity' => 0.0,
                    'gross' => 0.0,
                    'commission' => 0.0,
                    'net' => 0.0,
                    'awaiting' => ['lines' => 0.0, 'invoices' => 0.0, 'quantity' => 0.0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0],
                    'pieces' => ['lines' => 0.0, 'invoices' => 0.0, 'quantity' => 0.0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0],
                    'reopened' => ['lines' => 0.0, 'invoices' => 0.0, 'quantity' => 0.0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0],
                ],
                'components' => ['bundle' => 14.0, 'addon' => 0.0, 'due' => 14.0, 'quantity' => 2.0],
                'bundles' => ['lines' => 1.0, 'revenue' => 40.0, 'boutiques_due' => 14.0, 'shop_remaining' => 26.0],
                'uncounted' => ['lines' => 0.0, 'invoices' => 0.0, 'amount' => 0.0],
                'pieces' => 'on',
                'hosting' => true,
                'pieces_recorded' => true,
                'owed' => 233.242,
                'old_sheets' => ['count' => 0.0, 'difference' => 0.0],
                'settlement' => [
                    'sheets' => 0.0,
                    'issued' => 0.0,
                    'paid' => 0.0,
                    'unpaid' => 0.0,
                    'pending' => ['standalone' => 176.604, 'components' => 14.0, 'credit' => 0.0, 'total' => 190.604],
                    'remaining' => 190.604,
                ],
                'returns' => [
                    'notes' => 0.0,
                    'amount' => 0.0,
                    'reduced' => 0.0,
                    'claims_open' => 0.0,
                    'review' => 0.0,
                    'shop' => 0.0,
                    'component_credits' => 0.0,
                    'cancelled_gross' => 2.01,
                ],
            ],
            'window.0' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000001',
                    'ordered_at' => '2027-02-10 10:00',
                    'status' => 'مكتمل',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'active',
                    'subtotal' => 110.0,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 110.0,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'حقيبة',
                        'variant' => null,
                        'quantity' => 2.0,
                        'price' => 50.0,
                        'total' => 100.0,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك لمى',
                            'rate' => 20.0,
                            'commission' => 20.0,
                            'net' => 80.0,
                            'settlement' => null,
                            'settle_state' => 'pending',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 20.0,
                    ],
                    [
                        'name' => 'ورد',
                        'variant' => null,
                        'quantity' => 1.0,
                        'price' => 10.0,
                        'total' => 10.0,
                        'addons_total' => 0.0,
                        'boutique' => null,
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 10.0,
                    ],
                ],
                'money' => [
                    'lines' => 110.0,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 110.0,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 110.0,
                    'paid' => 110.0,
                    'balance' => 0.0,
                    'boutiques_owed' => 80.0,
                    'shop_after_discount' => 30.0,
                    'shop_after_tax' => 30.0,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك لمى',
                            'standalone_gross' => 100.0,
                            'commission' => 20.0,
                            'standalone_net' => 80.0,
                            'components_due' => 0.0,
                            'owed' => 80.0,
                        ],
                    ],
                    'shop' => 30.0,
                    'void' => false,
                    'lines_total' => 110.0,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 100.0, 'commission' => 20.0, 'standalone_net' => 80.0, 'components_due' => 0.0, 'owed' => 80.0],
                'edits' => [],
            ],
            'window.1' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000002',
                    'ordered_at' => '2027-02-10 10:00',
                    'status' => 'مكتمل',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'partial',
                    'subtotal' => 26.67,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 26.67,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'وشاح',
                        'variant' => null,
                        'quantity' => 2.0,
                        'price' => 13.335,
                        'total' => 26.67,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك نور',
                            'rate' => 12.5,
                            'commission' => 3.334,
                            'net' => 23.336,
                            'settlement' => null,
                            'settle_state' => 'pending',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 3.334,
                    ],
                ],
                'money' => [
                    'lines' => 26.67,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 26.67,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 26.67,
                    'paid' => 26.67,
                    'balance' => 0.0,
                    'boutiques_owed' => 23.336,
                    'shop_after_discount' => 3.334,
                    'shop_after_tax' => 3.334,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك نور',
                            'standalone_gross' => 26.67,
                            'commission' => 3.334,
                            'standalone_net' => 23.336,
                            'components_due' => 0.0,
                            'owed' => 23.336,
                        ],
                    ],
                    'shop' => 3.334,
                    'void' => false,
                    'lines_total' => 26.67,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 26.67, 'commission' => 3.334, 'standalone_net' => 23.336, 'components_due' => 0.0, 'owed' => 23.336],
                'edits' => [
                    [
                        'kind' => 'بند',
                        'subject' => 'وشاح',
                        'qty_before' => 3.0,
                        'qty_after' => 2.0,
                        'reason' => 'خطأ في الإدخال',
                        'at' => '2027-02-10 10:00',
                    ],
                ],
            ],
            'window.2' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000003',
                    'ordered_at' => '2027-02-10 10:00',
                    'status' => 'مكتمل',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'active',
                    'subtotal' => 7.035,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 7.035,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'دبوس',
                        'variant' => null,
                        'quantity' => 7.0,
                        'price' => 1.005,
                        'total' => 7.035,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك نور',
                            'rate' => 12.5,
                            'commission' => 0.879,
                            'net' => 6.156,
                            'settlement' => null,
                            'settle_state' => 'pending',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 0.879,
                    ],
                ],
                'money' => [
                    'lines' => 7.035,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 7.035,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 7.035,
                    'paid' => 7.035,
                    'balance' => 0.0,
                    'boutiques_owed' => 6.156,
                    'shop_after_discount' => 0.879,
                    'shop_after_tax' => 0.879,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك نور',
                            'standalone_gross' => 7.035,
                            'commission' => 0.879,
                            'standalone_net' => 6.156,
                            'components_due' => 0.0,
                            'owed' => 6.156,
                        ],
                    ],
                    'shop' => 0.879,
                    'void' => false,
                    'lines_total' => 7.035,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 7.035, 'commission' => 0.879, 'standalone_net' => 6.156, 'components_due' => 0.0, 'owed' => 6.156],
                'edits' => [],
            ],
            'window.3' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000004',
                    'ordered_at' => '2027-02-10 10:00',
                    'status' => 'مكتمل',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'active',
                    'subtotal' => 24.0,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 24.0,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'خاتم',
                        'variant' => null,
                        'quantity' => 2.0,
                        'price' => 12.0,
                        'total' => 24.0,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك لمى',
                            'rate' => 20.0,
                            'commission' => 4.0,
                            'net' => 16.0,
                            'settlement' => null,
                            'settle_state' => 'pending',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 8.0,
                    ],
                ],
                'money' => [
                    'lines' => 24.0,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 24.0,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 24.0,
                    'paid' => 24.0,
                    'balance' => 0.0,
                    'boutiques_owed' => 16.0,
                    'shop_after_discount' => 8.0,
                    'shop_after_tax' => 8.0,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك لمى',
                            'standalone_gross' => 24.0,
                            'commission' => 4.0,
                            'standalone_net' => 16.0,
                            'components_due' => 0.0,
                            'owed' => 16.0,
                        ],
                    ],
                    'shop' => 8.0,
                    'void' => false,
                    'lines_total' => 24.0,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 24.0, 'commission' => 4.0, 'standalone_net' => 16.0, 'components_due' => 0.0, 'owed' => 16.0],
                'edits' => [],
            ],
            'window.4' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000005',
                    'ordered_at' => '2027-02-14 16:30',
                    'status' => 'مكتمل',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'active',
                    'subtotal' => 63.335,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 63.335,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'وشاح',
                        'variant' => null,
                        'quantity' => 1.0,
                        'price' => 13.335,
                        'total' => 13.335,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك نور',
                            'rate' => 12.5,
                            'commission' => 1.588,
                            'net' => 11.112,
                            'settlement' => null,
                            'settle_state' => 'pending',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 2.223,
                    ],
                    [
                        'name' => 'حقيبة',
                        'variant' => null,
                        'quantity' => 1.0,
                        'price' => 50.0,
                        'total' => 50.0,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك لمى',
                            'rate' => 20.0,
                            'commission' => 10.0,
                            'net' => 40.0,
                            'settlement' => null,
                            'settle_state' => 'pending',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 10.0,
                    ],
                ],
                'money' => [
                    'lines' => 63.335,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 63.335,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 63.335,
                    'paid' => 63.335,
                    'balance' => 0.0,
                    'boutiques_owed' => 51.112,
                    'shop_after_discount' => 12.223,
                    'shop_after_tax' => 12.223,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك لمى',
                            'standalone_gross' => 50.0,
                            'commission' => 10.0,
                            'standalone_net' => 40.0,
                            'components_due' => 0.0,
                            'owed' => 40.0,
                        ],
                        [
                            'name' => 'بوتيك نور',
                            'standalone_gross' => 13.335,
                            'commission' => 1.588,
                            'standalone_net' => 11.112,
                            'components_due' => 0.0,
                            'owed' => 11.112,
                        ],
                    ],
                    'shop' => 12.223,
                    'void' => false,
                    'lines_total' => 63.335,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 63.335, 'commission' => 11.588, 'standalone_net' => 51.112, 'components_due' => 0.0, 'owed' => 51.112],
                'edits' => [],
            ],
            'window.5' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000006',
                    'ordered_at' => '2027-02-14 16:30',
                    'status' => 'مكتمل',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'active',
                    'subtotal' => 40.0,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 40.0,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'باقة الفضة',
                        'variant' => null,
                        'quantity' => 2.0,
                        'price' => 20.0,
                        'total' => 40.0,
                        'addons_total' => 0.0,
                        'boutique' => null,
                        'pieces' => [
                            [
                                'boutique' => 'بوتيك لمى',
                                'product' => 'قطعة فضة',
                                'type' => 'bundle',
                                'addon' => null,
                                'quantity' => 2.0,
                                'unit_price' => 7.0,
                                'amount' => 14.0,
                                'credited' => 0.0,
                                'kept_state' => null,
                                'settlement' => null,
                                'settle_state' => 'pending',
                            ],
                        ],
                        'dues' => 14.0,
                        'shop_remaining' => 26.0,
                        'shop_share' => 26.0,
                    ],
                ],
                'money' => [
                    'lines' => 40.0,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 40.0,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 40.0,
                    'paid' => 40.0,
                    'balance' => 0.0,
                    'boutiques_owed' => 14.0,
                    'shop_after_discount' => 26.0,
                    'shop_after_tax' => 26.0,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك لمى',
                            'standalone_gross' => 0.0,
                            'commission' => 0.0,
                            'standalone_net' => 0.0,
                            'components_due' => 14.0,
                            'owed' => 14.0,
                        ],
                    ],
                    'shop' => 26.0,
                    'void' => false,
                    'lines_total' => 40.0,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 0.0, 'commission' => 0.0, 'standalone_net' => 0.0, 'components_due' => 14.0, 'owed' => 14.0],
                'edits' => [],
            ],
            'window.6' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000007',
                    'ordered_at' => '2027-02-14 16:30',
                    'status' => 'ملغي',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'cancelled',
                    'subtotal' => 2.01,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 2.01,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'دبوس',
                        'variant' => null,
                        'quantity' => 2.0,
                        'price' => 1.005,
                        'total' => 2.01,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك نور',
                            'rate' => 12.5,
                            'commission' => 0.251,
                            'net' => 1.759,
                            'settlement' => null,
                            'settle_state' => 'pending',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 0.251,
                    ],
                ],
                'money' => [
                    'lines' => 2.01,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 2.01,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 2.01,
                    'paid' => 0.0,
                    'balance' => 0.0,
                    'boutiques_owed' => 0.0,
                    'shop_after_discount' => 0.0,
                    'shop_after_tax' => 0.0,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك نور',
                            'standalone_gross' => 0.0,
                            'commission' => 0.0,
                            'standalone_net' => 0.0,
                            'components_due' => 0.0,
                            'owed' => 0.0,
                        ],
                    ],
                    'shop' => 0.0,
                    'void' => true,
                    'lines_total' => 2.01,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 0.0, 'commission' => 0.0, 'standalone_net' => 0.0, 'components_due' => 0.0, 'owed' => 0.0],
                'edits' => [
                    [
                        'kind' => 'إلغاء',
                        'subject' => 'INV-000007',
                        'qty_before' => null,
                        'qty_after' => null,
                        'reason' => 'ألغاه الزبون',
                        'at' => '2027-02-14 16:30',
                    ],
                ],
            ],
            'window.7' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000008',
                    'ordered_at' => '2027-02-20 11:00',
                    'status' => 'مكتمل',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'active',
                    'subtotal' => 53.015,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 53.015,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'حقيبة',
                        'variant' => null,
                        'quantity' => 1.0,
                        'price' => 50.0,
                        'total' => 50.0,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك لمى',
                            'rate' => 20.0,
                            'commission' => 10.0,
                            'net' => 40.0,
                            'settlement' => null,
                            'settle_state' => 'pending',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 10.0,
                    ],
                    [
                        'name' => 'دبوس',
                        'variant' => null,
                        'quantity' => 3.0,
                        'price' => 1.005,
                        'total' => 3.015,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك نور',
                            'rate' => 12.5,
                            'commission' => 0.377,
                            'net' => 2.638,
                            'settlement' => null,
                            'settle_state' => 'pending',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 0.377,
                    ],
                ],
                'money' => [
                    'lines' => 53.015,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 53.015,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 53.015,
                    'paid' => 0.0,
                    'balance' => 53.015,
                    'boutiques_owed' => 42.638,
                    'shop_after_discount' => 10.377,
                    'shop_after_tax' => 10.377,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك لمى',
                            'standalone_gross' => 50.0,
                            'commission' => 10.0,
                            'standalone_net' => 40.0,
                            'components_due' => 0.0,
                            'owed' => 40.0,
                        ],
                        [
                            'name' => 'بوتيك نور',
                            'standalone_gross' => 3.015,
                            'commission' => 0.377,
                            'standalone_net' => 2.638,
                            'components_due' => 0.0,
                            'owed' => 2.638,
                        ],
                    ],
                    'shop' => 10.377,
                    'void' => false,
                    'lines_total' => 53.015,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 53.015, 'commission' => 10.377, 'standalone_net' => 42.638, 'components_due' => 0.0, 'owed' => 42.638],
                'edits' => [],
            ],
        ],
        'sheets' => [
            'sheet.lama' => [
                'number' => 'BQ-2027-02-1',
                'period' => '2027-02',
                'gross' => 174.0,
                'adjustment' => 4.0,
                'vat' => 0.0,
                'commission' => 34.0,
                'net' => 136.0,
                'lines_count' => 2.0,
                'rounding' => 'line',
                'components_due' => 14.0,
                'components_credit' => 0.0,
                'components_net' => 14.0,
                'accrued_at_sale' => 0.0,
                'expense' => ['amount' => 136.0, 'spent_at' => '2027-02-13T20:00:00.000000Z', 'due_date' => '2027-02-13T20:00:00.000000Z'],
                'split' => [
                    ['الرئيسي', 96.0],
                    ['الشمال', 40.0],
                ],
                'carried' => 3.0,
            ],
            'sheet.noor' => [
                'number' => 'BQ-2027-02-2',
                'period' => '2027-02',
                'gross' => 47.04,
                'adjustment' => 0.0,
                'vat' => 0.635,
                'commission' => 5.801,
                'net' => 40.604,
                'lines_count' => 2.0,
                'rounding' => 'line',
                'components_due' => 0.0,
                'components_credit' => 0.0,
                'components_net' => 0.0,
                'accrued_at_sale' => 0.0,
                'expense' => ['amount' => 40.604, 'spent_at' => '2027-02-13T20:00:00.000000Z', 'due_date' => '2027-02-13T20:00:00.000000Z'],
                'split' => [
                    ['الرئيسي', 29.492],
                    ['الشمال', 11.112],
                ],
                'carried' => 3.0,
            ],
            'ledger.boutique_payable' => 190.604,
            'ledger.boutique_receivable' => 0.0,
            'ledger.cogs' => 15.0,
            'sheets' => 2.0,
        ],
        'after' => [
            'statement.lama' => [
                'period' => '2027-02',
                'from' => '2027-02-01',
                'to' => '2027-02-01',
                'from_at' => '2027-02-01 00:00:00',
                'to_at' => '2027-02-01 00:00:00',
                'partial' => false,
                'lines' => [],
                'quantity' => 0.0,
                'gross' => 0.0,
                'adjustment' => 0.0,
                'vat' => 0.0,
                'commission' => 0.0,
                'net' => 0.0,
                'lines_count' => 0.0,
                'components' => [
                    'lines' => [],
                    'due' => 0.0,
                    'credit' => 0.0,
                    'credit_available' => 0.0,
                    'net' => 0.0,
                    'count' => 0.0,
                    'from_at' => null,
                    'to_at' => null,
                    'credit_plan' => [],
                ],
                'payable' => 0.0,
                'awaiting' => ['lines' => 0.0, 'invoices' => 0.0, 'quantity' => 0.0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0],
                'reopened' => ['lines' => 0.0, 'invoices' => 0.0, 'quantity' => 0.0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0],
            ],
            'sold.lama' => [
                'gross' => 224.0,
                'commission' => 44.0,
                'net' => 176.0,
                'quantity' => 6.0,
                'orders' => 4.0,
                'lines' => 4.0,
                'invoices' => 0.0,
                'awaiting_net' => 0.0,
            ],
            'register.lama' => [
                'rows' => [
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-20 11:00',
                        'name' => 'حقيبة',
                        'quantity' => 1.0,
                        'amount' => 40.0,
                        'effect' => 40.0,
                        'balance' => 190.0,
                        'order' => 'INV-000008',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-14 16:30',
                        'name' => 'حقيبة',
                        'quantity' => 1.0,
                        'amount' => 40.0,
                        'effect' => 40.0,
                        'balance' => 150.0,
                        'order' => 'INV-000005',
                        'sheet' => 'BQ-2027-02-1',
                    ],
                    [
                        'kind' => 'piece',
                        'category' => 'dues',
                        'at' => '2027-02-14 16:30',
                        'name' => 'قطعة فضة',
                        'quantity' => 2.0,
                        'amount' => 14.0,
                        'effect' => 14.0,
                        'balance' => 110.0,
                        'order' => 'INV-000006',
                        'sheet' => 'BQ-2027-02-1',
                    ],
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-10 10:00',
                        'name' => 'خاتم',
                        'quantity' => 2.0,
                        'amount' => 16.0,
                        'effect' => 16.0,
                        'balance' => 96.0,
                        'order' => 'INV-000004',
                        'sheet' => 'BQ-2027-02-1',
                    ],
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-10 10:00',
                        'name' => 'حقيبة',
                        'quantity' => 2.0,
                        'amount' => 80.0,
                        'effect' => 80.0,
                        'balance' => 80.0,
                        'order' => 'INV-000001',
                        'sheet' => 'BQ-2027-02-1',
                    ],
                ],
                'page' => 1.0,
                'last_page' => 1.0,
                'total' => 5.0,
                'per_page' => 25.0,
                'opening' => 0.0,
                'closing' => 190.0,
                'balance' => [
                    'unsettled' => 40.0,
                    'invoiced' => 0.0,
                    'withheld' => 0.0,
                    'pieces_unsettled' => 0.0,
                    'sheets_unpaid' => 136.0,
                    'pieces_unpaid' => 14.0,
                    'credit' => 0.0,
                    'claims' => 0.0,
                    'net' => 190.0,
                ],
                'groups' => [
                    'dues' => ['count' => 5.0, 'effect' => 190.0],
                    'sheets' => ['count' => 0.0, 'effect' => 0.0],
                    'payments' => ['count' => 0.0, 'effect' => 0.0],
                    'returns' => ['count' => 0.0, 'effect' => 0.0],
                    'holds' => ['count' => 0.0, 'effect' => 0.0],
                    'credits' => ['count' => 0.0, 'effect' => 0.0],
                ],
                'categories' => [
                    'cash' => ['count' => 0.0, 'effect' => 0.0, 'in' => 0.0, 'out' => 0.0],
                    'dues' => ['count' => 5.0, 'effect' => 190.0, 'in' => 190.0, 'out' => 0.0],
                    'expense' => ['count' => 0.0, 'effect' => 0.0, 'in' => 0.0, 'out' => 0.0],
                    'non_cash' => ['count' => 0.0, 'effect' => 0.0, 'in' => 0.0, 'out' => 0.0],
                ],
            ],
            'balance.lama' => [
                'unsettled' => 40.0,
                'invoiced' => 0.0,
                'withheld' => 0.0,
                'pieces_unsettled' => 0.0,
                'sheets_unpaid' => 136.0,
                'pieces_unpaid' => 14.0,
                'credit' => 0.0,
                'claims' => 0.0,
                'net' => 190.0,
            ],
            'effects.lama' => 190.0,
            'statement.noor' => [
                'period' => '2027-02',
                'from' => '2027-02-01',
                'to' => '2027-02-01',
                'from_at' => '2027-02-01 00:00:00',
                'to_at' => '2027-02-01 00:00:00',
                'partial' => false,
                'lines' => [],
                'quantity' => 0.0,
                'gross' => 0.0,
                'adjustment' => 0.0,
                'vat' => 0.0,
                'commission' => 0.0,
                'net' => 0.0,
                'lines_count' => 0.0,
                'components' => [
                    'lines' => [],
                    'due' => 0.0,
                    'credit' => 0.0,
                    'credit_available' => 0.0,
                    'net' => 0.0,
                    'count' => 0.0,
                    'from_at' => null,
                    'to_at' => null,
                    'credit_plan' => [],
                ],
                'payable' => 0.0,
                'awaiting' => ['lines' => 0.0, 'invoices' => 0.0, 'quantity' => 0.0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0],
                'reopened' => ['lines' => 0.0, 'invoices' => 0.0, 'quantity' => 0.0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0],
            ],
            'sold.noor' => [
                'gross' => 50.055,
                'commission' => 6.178,
                'net' => 43.242,
                'quantity' => 13.0,
                'orders' => 4.0,
                'lines' => 4.0,
                'invoices' => 0.0,
                'awaiting_net' => 0.0,
            ],
            'register.noor' => [
                'rows' => [
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-20 11:00',
                        'name' => 'دبوس',
                        'quantity' => 3.0,
                        'amount' => 2.638,
                        'effect' => 2.638,
                        'balance' => 43.242,
                        'order' => 'INV-000008',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'cancelled',
                        'category' => 'dues',
                        'at' => '2027-02-14 16:30',
                        'name' => 'دبوس',
                        'quantity' => -2.0,
                        'amount' => -1.759,
                        'effect' => -1.759,
                        'balance' => 40.604,
                        'order' => 'INV-000007',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-14 16:30',
                        'name' => 'دبوس',
                        'quantity' => 2.0,
                        'amount' => 1.759,
                        'effect' => 1.759,
                        'balance' => 42.363,
                        'order' => 'INV-000007',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-14 16:30',
                        'name' => 'وشاح',
                        'quantity' => 1.0,
                        'amount' => 11.112,
                        'effect' => 11.112,
                        'balance' => 40.604,
                        'order' => 'INV-000005',
                        'sheet' => 'BQ-2027-02-2',
                    ],
                    [
                        'kind' => 'changed',
                        'category' => 'dues',
                        'at' => '2027-02-10 10:00',
                        'name' => 'وشاح',
                        'quantity' => -1.0,
                        'amount' => -11.668,
                        'effect' => -11.668,
                        'balance' => 29.492,
                        'order' => 'INV-000002',
                        'sheet' => null,
                    ],
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-10 10:00',
                        'name' => 'دبوس',
                        'quantity' => 7.0,
                        'amount' => 6.156,
                        'effect' => 6.156,
                        'balance' => 41.16,
                        'order' => 'INV-000003',
                        'sheet' => 'BQ-2027-02-2',
                    ],
                    [
                        'kind' => 'recorded',
                        'category' => 'dues',
                        'at' => '2027-02-10 10:00',
                        'name' => 'وشاح',
                        'quantity' => 2.0,
                        'amount' => 35.004,
                        'effect' => 35.004,
                        'balance' => 35.004,
                        'order' => 'INV-000002',
                        'sheet' => 'BQ-2027-02-2',
                    ],
                ],
                'page' => 1.0,
                'last_page' => 1.0,
                'total' => 7.0,
                'per_page' => 25.0,
                'opening' => 0.0,
                'closing' => 43.242,
                'balance' => [
                    'unsettled' => 2.638,
                    'invoiced' => 0.0,
                    'withheld' => 0.0,
                    'pieces_unsettled' => 0.0,
                    'sheets_unpaid' => 40.604,
                    'pieces_unpaid' => 0.0,
                    'credit' => 0.0,
                    'claims' => 0.0,
                    'net' => 43.242,
                ],
                'groups' => [
                    'dues' => ['count' => 6.0, 'effect' => 45.001],
                    'sheets' => ['count' => 0.0, 'effect' => 0.0],
                    'payments' => ['count' => 0.0, 'effect' => 0.0],
                    'returns' => ['count' => 1.0, 'effect' => -1.759],
                    'holds' => ['count' => 0.0, 'effect' => 0.0],
                    'credits' => ['count' => 0.0, 'effect' => 0.0],
                ],
                'categories' => [
                    'cash' => ['count' => 0.0, 'effect' => 0.0, 'in' => 0.0, 'out' => 0.0],
                    'dues' => ['count' => 7.0, 'effect' => 43.242, 'in' => 56.669, 'out' => 13.427],
                    'expense' => ['count' => 0.0, 'effect' => 0.0, 'in' => 0.0, 'out' => 0.0],
                    'non_cash' => ['count' => 0.0, 'effect' => 0.0, 'in' => 0.0, 'out' => 0.0],
                ],
            ],
            'balance.noor' => [
                'unsettled' => 2.638,
                'invoiced' => 0.0,
                'withheld' => 0.0,
                'pieces_unsettled' => 0.0,
                'sheets_unpaid' => 40.604,
                'pieces_unpaid' => 0.0,
                'credit' => 0.0,
                'claims' => 0.0,
                'net' => 43.242,
            ],
            'effects.noor' => 43.242,
            'sold.own' => [
                'gross' => 50.0,
                'commission' => 0.0,
                'net' => 0.0,
                'quantity' => 3.0,
                'orders' => 2.0,
                'lines' => 2.0,
                'invoices' => 0.0,
                'awaiting_net' => 0.0,
            ],
            'summary' => [
                'period' => '2027-02',
                'boutique' => null,
                'standalone' => [
                    'gross' => 274.055,
                    'commission' => 50.178,
                    'net' => 219.242,
                    'quantity' => 19.0,
                    'lines' => 8.0,
                    'awaiting_net' => 42.638,
                    'orders' => 6.0,
                    'taxed_orders' => 0.0,
                ],
                'invoices' => [
                    'lines' => 0.0,
                    'invoices' => 0.0,
                    'quantity' => 0.0,
                    'gross' => 0.0,
                    'commission' => 0.0,
                    'net' => 0.0,
                    'awaiting' => ['lines' => 0.0, 'invoices' => 0.0, 'quantity' => 0.0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0],
                    'pieces' => ['lines' => 0.0, 'invoices' => 0.0, 'quantity' => 0.0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0],
                    'reopened' => ['lines' => 0.0, 'invoices' => 0.0, 'quantity' => 0.0, 'gross' => 0.0, 'commission' => 0.0, 'net' => 0.0],
                ],
                'components' => ['bundle' => 14.0, 'addon' => 0.0, 'due' => 14.0, 'quantity' => 2.0],
                'bundles' => ['lines' => 1.0, 'revenue' => 40.0, 'boutiques_due' => 14.0, 'shop_remaining' => 26.0],
                'uncounted' => ['lines' => 0.0, 'invoices' => 0.0, 'amount' => 0.0],
                'pieces' => 'on',
                'hosting' => true,
                'pieces_recorded' => true,
                'owed' => 233.242,
                'old_sheets' => ['count' => 0.0, 'difference' => 0.0],
                'settlement' => [
                    'sheets' => 2.0,
                    'issued' => 190.604,
                    'paid' => 0.0,
                    'unpaid' => 190.604,
                    'pending' => ['standalone' => 0.0, 'components' => 0.0, 'credit' => 0.0, 'total' => 0.0],
                    'remaining' => 190.604,
                ],
                'returns' => [
                    'notes' => 0.0,
                    'amount' => 0.0,
                    'reduced' => 0.0,
                    'claims_open' => 0.0,
                    'review' => 0.0,
                    'shop' => 0.0,
                    'component_credits' => 0.0,
                    'cancelled_gross' => 2.01,
                ],
            ],
            'window.0' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000001',
                    'ordered_at' => '2027-02-10 10:00',
                    'status' => 'مكتمل',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'active',
                    'subtotal' => 110.0,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 110.0,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'حقيبة',
                        'variant' => null,
                        'quantity' => 2.0,
                        'price' => 50.0,
                        'total' => 100.0,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك لمى',
                            'rate' => 20.0,
                            'commission' => 20.0,
                            'net' => 80.0,
                            'settlement' => 'BQ-2027-02-1',
                            'settle_state' => 'issued',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 20.0,
                    ],
                    [
                        'name' => 'ورد',
                        'variant' => null,
                        'quantity' => 1.0,
                        'price' => 10.0,
                        'total' => 10.0,
                        'addons_total' => 0.0,
                        'boutique' => null,
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 10.0,
                    ],
                ],
                'money' => [
                    'lines' => 110.0,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 110.0,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 110.0,
                    'paid' => 110.0,
                    'balance' => 0.0,
                    'boutiques_owed' => 80.0,
                    'shop_after_discount' => 30.0,
                    'shop_after_tax' => 30.0,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك لمى',
                            'standalone_gross' => 100.0,
                            'commission' => 20.0,
                            'standalone_net' => 80.0,
                            'components_due' => 0.0,
                            'owed' => 80.0,
                        ],
                    ],
                    'shop' => 30.0,
                    'void' => false,
                    'lines_total' => 110.0,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 100.0, 'commission' => 20.0, 'standalone_net' => 80.0, 'components_due' => 0.0, 'owed' => 80.0],
                'edits' => [],
            ],
            'window.1' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000002',
                    'ordered_at' => '2027-02-10 10:00',
                    'status' => 'مكتمل',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'partial',
                    'subtotal' => 26.67,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 26.67,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'وشاح',
                        'variant' => null,
                        'quantity' => 2.0,
                        'price' => 13.335,
                        'total' => 26.67,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك نور',
                            'rate' => 12.5,
                            'commission' => 3.334,
                            'net' => 23.336,
                            'settlement' => 'BQ-2027-02-2',
                            'settle_state' => 'issued',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 3.334,
                    ],
                ],
                'money' => [
                    'lines' => 26.67,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 26.67,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 26.67,
                    'paid' => 26.67,
                    'balance' => 0.0,
                    'boutiques_owed' => 23.336,
                    'shop_after_discount' => 3.334,
                    'shop_after_tax' => 3.334,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك نور',
                            'standalone_gross' => 26.67,
                            'commission' => 3.334,
                            'standalone_net' => 23.336,
                            'components_due' => 0.0,
                            'owed' => 23.336,
                        ],
                    ],
                    'shop' => 3.334,
                    'void' => false,
                    'lines_total' => 26.67,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 26.67, 'commission' => 3.334, 'standalone_net' => 23.336, 'components_due' => 0.0, 'owed' => 23.336],
                'edits' => [
                    [
                        'kind' => 'بند',
                        'subject' => 'وشاح',
                        'qty_before' => 3.0,
                        'qty_after' => 2.0,
                        'reason' => 'خطأ في الإدخال',
                        'at' => '2027-02-10 10:00',
                    ],
                ],
            ],
            'window.2' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000003',
                    'ordered_at' => '2027-02-10 10:00',
                    'status' => 'مكتمل',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'active',
                    'subtotal' => 7.035,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 7.035,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'دبوس',
                        'variant' => null,
                        'quantity' => 7.0,
                        'price' => 1.005,
                        'total' => 7.035,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك نور',
                            'rate' => 12.5,
                            'commission' => 0.879,
                            'net' => 6.156,
                            'settlement' => 'BQ-2027-02-2',
                            'settle_state' => 'issued',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 0.879,
                    ],
                ],
                'money' => [
                    'lines' => 7.035,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 7.035,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 7.035,
                    'paid' => 7.035,
                    'balance' => 0.0,
                    'boutiques_owed' => 6.156,
                    'shop_after_discount' => 0.879,
                    'shop_after_tax' => 0.879,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك نور',
                            'standalone_gross' => 7.035,
                            'commission' => 0.879,
                            'standalone_net' => 6.156,
                            'components_due' => 0.0,
                            'owed' => 6.156,
                        ],
                    ],
                    'shop' => 0.879,
                    'void' => false,
                    'lines_total' => 7.035,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 7.035, 'commission' => 0.879, 'standalone_net' => 6.156, 'components_due' => 0.0, 'owed' => 6.156],
                'edits' => [],
            ],
            'window.3' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000004',
                    'ordered_at' => '2027-02-10 10:00',
                    'status' => 'مكتمل',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'active',
                    'subtotal' => 24.0,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 24.0,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'خاتم',
                        'variant' => null,
                        'quantity' => 2.0,
                        'price' => 12.0,
                        'total' => 24.0,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك لمى',
                            'rate' => 20.0,
                            'commission' => 4.0,
                            'net' => 16.0,
                            'settlement' => 'BQ-2027-02-1',
                            'settle_state' => 'issued',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 8.0,
                    ],
                ],
                'money' => [
                    'lines' => 24.0,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 24.0,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 24.0,
                    'paid' => 24.0,
                    'balance' => 0.0,
                    'boutiques_owed' => 16.0,
                    'shop_after_discount' => 8.0,
                    'shop_after_tax' => 8.0,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك لمى',
                            'standalone_gross' => 24.0,
                            'commission' => 4.0,
                            'standalone_net' => 16.0,
                            'components_due' => 0.0,
                            'owed' => 16.0,
                        ],
                    ],
                    'shop' => 8.0,
                    'void' => false,
                    'lines_total' => 24.0,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 24.0, 'commission' => 4.0, 'standalone_net' => 16.0, 'components_due' => 0.0, 'owed' => 16.0],
                'edits' => [],
            ],
            'window.4' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000005',
                    'ordered_at' => '2027-02-14 16:30',
                    'status' => 'مكتمل',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'active',
                    'subtotal' => 63.335,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 63.335,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'وشاح',
                        'variant' => null,
                        'quantity' => 1.0,
                        'price' => 13.335,
                        'total' => 13.335,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك نور',
                            'rate' => 12.5,
                            'commission' => 1.588,
                            'net' => 11.112,
                            'settlement' => 'BQ-2027-02-2',
                            'settle_state' => 'issued',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 2.223,
                    ],
                    [
                        'name' => 'حقيبة',
                        'variant' => null,
                        'quantity' => 1.0,
                        'price' => 50.0,
                        'total' => 50.0,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك لمى',
                            'rate' => 20.0,
                            'commission' => 10.0,
                            'net' => 40.0,
                            'settlement' => 'BQ-2027-02-1',
                            'settle_state' => 'issued',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 10.0,
                    ],
                ],
                'money' => [
                    'lines' => 63.335,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 63.335,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 63.335,
                    'paid' => 63.335,
                    'balance' => 0.0,
                    'boutiques_owed' => 51.112,
                    'shop_after_discount' => 12.223,
                    'shop_after_tax' => 12.223,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك لمى',
                            'standalone_gross' => 50.0,
                            'commission' => 10.0,
                            'standalone_net' => 40.0,
                            'components_due' => 0.0,
                            'owed' => 40.0,
                        ],
                        [
                            'name' => 'بوتيك نور',
                            'standalone_gross' => 13.335,
                            'commission' => 1.588,
                            'standalone_net' => 11.112,
                            'components_due' => 0.0,
                            'owed' => 11.112,
                        ],
                    ],
                    'shop' => 12.223,
                    'void' => false,
                    'lines_total' => 63.335,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 63.335, 'commission' => 11.588, 'standalone_net' => 51.112, 'components_due' => 0.0, 'owed' => 51.112],
                'edits' => [],
            ],
            'window.5' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000006',
                    'ordered_at' => '2027-02-14 16:30',
                    'status' => 'مكتمل',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'active',
                    'subtotal' => 40.0,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 40.0,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'باقة الفضة',
                        'variant' => null,
                        'quantity' => 2.0,
                        'price' => 20.0,
                        'total' => 40.0,
                        'addons_total' => 0.0,
                        'boutique' => null,
                        'pieces' => [
                            [
                                'boutique' => 'بوتيك لمى',
                                'product' => 'قطعة فضة',
                                'type' => 'bundle',
                                'addon' => null,
                                'quantity' => 2.0,
                                'unit_price' => 7.0,
                                'amount' => 14.0,
                                'credited' => 0.0,
                                'kept_state' => null,
                                'settlement' => 'BQ-2027-02-1',
                                'settle_state' => 'issued',
                            ],
                        ],
                        'dues' => 14.0,
                        'shop_remaining' => 26.0,
                        'shop_share' => 26.0,
                    ],
                ],
                'money' => [
                    'lines' => 40.0,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 40.0,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 40.0,
                    'paid' => 40.0,
                    'balance' => 0.0,
                    'boutiques_owed' => 14.0,
                    'shop_after_discount' => 26.0,
                    'shop_after_tax' => 26.0,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك لمى',
                            'standalone_gross' => 0.0,
                            'commission' => 0.0,
                            'standalone_net' => 0.0,
                            'components_due' => 14.0,
                            'owed' => 14.0,
                        ],
                    ],
                    'shop' => 26.0,
                    'void' => false,
                    'lines_total' => 40.0,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 0.0, 'commission' => 0.0, 'standalone_net' => 0.0, 'components_due' => 14.0, 'owed' => 14.0],
                'edits' => [],
            ],
            'window.6' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000007',
                    'ordered_at' => '2027-02-14 16:30',
                    'status' => 'ملغي',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'cancelled',
                    'subtotal' => 2.01,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 2.01,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'دبوس',
                        'variant' => null,
                        'quantity' => 2.0,
                        'price' => 1.005,
                        'total' => 2.01,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك نور',
                            'rate' => 12.5,
                            'commission' => 0.251,
                            'net' => 1.759,
                            'settlement' => null,
                            'settle_state' => 'pending',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 0.251,
                    ],
                ],
                'money' => [
                    'lines' => 2.01,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 2.01,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 2.01,
                    'paid' => 0.0,
                    'balance' => 0.0,
                    'boutiques_owed' => 0.0,
                    'shop_after_discount' => 0.0,
                    'shop_after_tax' => 0.0,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك نور',
                            'standalone_gross' => 0.0,
                            'commission' => 0.0,
                            'standalone_net' => 0.0,
                            'components_due' => 0.0,
                            'owed' => 0.0,
                        ],
                    ],
                    'shop' => 0.0,
                    'void' => true,
                    'lines_total' => 2.01,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 0.0, 'commission' => 0.0, 'standalone_net' => 0.0, 'components_due' => 0.0, 'owed' => 0.0],
                'edits' => [
                    [
                        'kind' => 'إلغاء',
                        'subject' => 'INV-000007',
                        'qty_before' => null,
                        'qty_after' => null,
                        'reason' => 'ألغاه الزبون',
                        'at' => '2027-02-14 16:30',
                    ],
                ],
            ],
            'window.7' => [
                'full' => true,
                'order' => [
                    'number' => 'INV-000008',
                    'ordered_at' => '2027-02-20 11:00',
                    'status' => 'مكتمل',
                    'channel' => 'نقطة البيع',
                    'invoice_state' => 'active',
                    'subtotal' => 53.015,
                    'discount' => 0.0,
                    'tax' => 0.0,
                    'delivery_fee' => 0.0,
                    'total' => 53.015,
                    'tax_basis' => 'none',
                ],
                'lines' => [
                    [
                        'name' => 'حقيبة',
                        'variant' => null,
                        'quantity' => 1.0,
                        'price' => 50.0,
                        'total' => 50.0,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك لمى',
                            'rate' => 20.0,
                            'commission' => 10.0,
                            'net' => 40.0,
                            'settlement' => null,
                            'settle_state' => 'pending',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 10.0,
                    ],
                    [
                        'name' => 'دبوس',
                        'variant' => null,
                        'quantity' => 3.0,
                        'price' => 1.005,
                        'total' => 3.015,
                        'addons_total' => 0.0,
                        'boutique' => [
                            'name' => 'بوتيك نور',
                            'rate' => 12.5,
                            'commission' => 0.377,
                            'net' => 2.638,
                            'settlement' => null,
                            'settle_state' => 'pending',
                        ],
                        'pieces' => [],
                        'dues' => 0.0,
                        'shop_remaining' => null,
                        'shop_share' => 0.377,
                    ],
                ],
                'money' => [
                    'lines' => 53.015,
                    'discount' => 0.0,
                    'discount_coupon' => 0.0,
                    'discount_points' => 0.0,
                    'after_discount' => 53.015,
                    'tax' => 0.0,
                    'tax_basis' => 'none',
                    'delivery_fee' => 0.0,
                    'total' => 53.015,
                    'paid' => 0.0,
                    'balance' => 53.015,
                    'boutiques_owed' => 42.638,
                    'shop_after_discount' => 10.377,
                    'shop_after_tax' => 10.377,
                ],
                'shares' => [
                    'boutiques' => [
                        [
                            'name' => 'بوتيك لمى',
                            'standalone_gross' => 50.0,
                            'commission' => 10.0,
                            'standalone_net' => 40.0,
                            'components_due' => 0.0,
                            'owed' => 40.0,
                        ],
                        [
                            'name' => 'بوتيك نور',
                            'standalone_gross' => 3.015,
                            'commission' => 0.377,
                            'standalone_net' => 2.638,
                            'components_due' => 0.0,
                            'owed' => 2.638,
                        ],
                    ],
                    'shop' => 10.377,
                    'void' => false,
                    'lines_total' => 53.015,
                    'reconciles' => true,
                ],
                'totals' => ['standalone_gross' => 53.015, 'commission' => 10.377, 'standalone_net' => 42.638, 'components_due' => 0.0, 'owed' => 42.638],
                'edits' => [],
            ],
        ],
    ];
}
