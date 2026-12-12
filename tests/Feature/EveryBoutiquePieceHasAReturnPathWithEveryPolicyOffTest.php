<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\FinancialCorrection;
use App\Models\Order;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\BilledOrderCancel;
use App\Support\BoutiquePartialReturns;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\FinancialCorrections;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use App\Support\OrderStatus;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * لكلّ قطعة بوتيكٍ طريقُ إرجاعٍ يعمل اليوم والسياساتُ كلُّها مطفأة — أو يُكتب أنّه لا طريقَ بعد (قرار المالك 2026-12-09، الخيار «ب»).
 *
 *   - فاتورةٌ بلا طلب: بلا أثرٍ للبوتيك (المفتاحُ لم يُشغَّل قطّ) — كما في main؛ وبأثرٍ كُتب والمفتاحُ مشغّل — «إرجاع» بـ«قطع البوتيك».
 *   - فاتورةُ طلب: إلغاءُ الطلب (حذف البيعة، لصاحب النشاط) يسأل عن كلّ قطعة: سليمة، تالفة، مفقودة.
 *   - قبل الورقة وبعدها، وقبل سداد المستحقّ وبعده؛ والخصمُ والتصحيحُ بمبلغٍ بلا إرجاع.
 *   - وما لا طريقَ له يُثبَت أنّه يُردّ ولا يكتب شيئًا — ولا يُفترض من يتحمّل الخصم.
 */
class EveryBoutiquePieceHasAReturnPathWithEveryPolicyOffTest extends TestCase
{
    use RefreshDatabase;
    use TurnsOnAccountingPolicies;

    private const ORDER_OFF = 'على هذه الفاتورة قطعة بوتيك من طلب لا تُرجَع بالبنود الآن، وإلغاء طلبها طريقُها الوحيد — وإشعارٌ بمبلغٍ وحده يغلقه. ألغِ الطلب أوّلًا فيُسأل عن كل قطعة، ثم بِع من جديد ما يبقى مع العميل؛ أو سمِّ في الإشعار طلبًا ليست فيه قطعة بوتيك.';

    private const PATH_ORDER = 'سمِّ البنود المُرجَعة وحال كل قطعة (الإرجاع بالبنود)، أو ألغِ طلبها';

    private const PATH_ORDER_NO_CANCEL = 'سمِّ البنود المُرجَعة وحال كل قطعة (الإرجاع بالبنود)';

    private const PATH_MANUAL = 'أصدر إشعار «إرجاع» وقل في «قطع البوتيك» كم عاد من كل قطعة';

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private User $approver;

    private Customer $hotel;

    private Boutique $lama;

    private Product $bag;

    private Product $rose;

    private Product $silver;

    private Product $bouquet;

    private int $n = 0;

    /** لا بقيةَ للبنود العاديّة: كلُّ ما بقي ثمنُ قطع — ورسالتُه وحدها (عربيّةً وإنجليزيّةً في lang/en.json) */
    private static function only(float $left, string $path): string
    {
        return 'ما بقي على هذه الفاتورة ('.number_format($left, 3).') كلُّه ثمنُ قطع بوتيك لم تُرجَع — فلا يُصدَر عليها إشعارٌ بمبلغٍ وحده بأيّ سبب، وإلّا دُفع للبوتيك ثمنُ ما رُدّ للعميل. إن عادت قطعة: '.$path
            .'. وخصمٌ أو تصحيحٌ بمبلغٍ على ثمن قطعة البوتيك لا طريقَ له بعد: ينتظر قرار المحاسب في من يتحمّله.';
    }

    private static function cap(float $held, float $room, string $path): string
    {
        return 'على هذه الفاتورة قطعة بوتيك لم تُرجَع قيمتها '.number_format($held, 3).' — لا يُصدَر إشعارٌ بمبلغٍ وحده بأكثر من '.number_format($room, 3)
            .'، وهو ما بقي للبنود العاديّة. لما زاد: '.$path.'. وإلّا دُفع للبوتيك ثمنُ قطعةٍ رُدّت.';
    }

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create([
            'name' => 'متجر السقف', 'type' => 'محل ورد', 'status' => 'نشط',
            'boutiques_enabled' => true, 'boutique_components_enabled' => true,
        ]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        // ونقاطُ ولاء: ليُرى أنّ الرفضَ لا يمسّها. والضريبةُ مطفأة: قطعةُ البوتيك لا تُباع بعد في متجرٍ يحتسبها
        // («مستحقُّ البوتيك لا يُحسب بعد في متجرٍ يحتسب الضريبة») — وحسابُها في الدفتر يُقرأ قبل الرفض وبعده
        foreach (['vat_enabled' => '0', 'pay_credit' => '1', 'loyalty_enabled' => '1', 'loyalty_earn_rate' => '5'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'cap@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->approver = User::create([
            'business_id' => $this->shop->id, 'name' => 'المحاسب', 'email' => 'cap-acc@abaad.om', 'password' => bcrypt('x'),
            'role' => 'accountant', 'status' => 'نشط', 'permissions' => ['dashboard', 'orders', Permissions::FINANCIAL_CORRECTION_APPROVE],
        ]);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111171', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);

        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->bag = $this->product('حقيبة لمى', 50, $this->lama->id);
        $this->rose = $this->product('ورد', 10);
        $this->silver = $this->product('قطعة فضّة', 7, $this->lama->id);
        $this->bouquet = $this->product('باقة الفضّة', 20);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bouquet->id, 'component_product_id' => $this->silver->id, 'quantity' => 1, 'wastage_percent' => 0]);
        // المعالجة (ب) مشغّلةٌ لهذه الاختبارات (سجلٌّ بديل): هي تثبت سلوكَها — وحالةُ الإطفاء في `CaseThreeKeyOffTest`
        $this->turnOnPolicy($this->shop->id, \App\Support\BoutiqueAmountCap::POLICY);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══ أدوات ═══ */

    private function product(string $name, float $price, ?int $boutique = null): Product
    {
        $p = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1,
            'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $p->id, 'quantity' => 50]);

        return $p;
    }

    /** بيعٌ آجلٌ للفندق من الصندوق — ثمّ فاتورةُ عميلٍ صادرةٌ عنه */
    private function billed(array $lines): CustomerInvoice
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => array_map(fn ($l) => ['id' => $l[0]->id, 'name' => $l[0]->name, 'qty' => $l[1], 'price' => (float) $l[0]->price], $lines),
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id, 'client_uuid' => uniqid('b', true),
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        return CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
    }

    /** فاتورةٌ بلا طلب — بنودُها أصنافٌ */
    private function direct(array $lines): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create((int) $this->shop->id, $this->hotel, ['branch_id' => $this->branch->id], array_map(fn ($l) => [
            'product_id' => $l[0]->id, 'description' => $l[0]->name, 'quantity' => $l[1], 'unit_price' => (float) $l[0]->price,
        ], $lines), $this->owner->id), $this->owner->id)->fresh();
    }

    /** إشعارٌ من شاشته — ويُرجع أخطاءه */
    private function door(CustomerInvoice $invoice, array $form): array
    {
        session()->forget('errors');
        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', $form + ['reason' => 'عادت', 'token' => 'cap-'.(++$this->n)] + (isset($form['amount']) ? ['tax_amount' => 0] : []));
        $errors = session('errors');

        return match (true) {
            $errors === null => [],
            is_array($errors) => collect($errors)->flatten()->filter(fn ($v) => $v !== ':message')->values()->all(),
            default => collect($errors->getBag('default')->toArray())->flatten()->all(),
        };
    }

    private function bare(CustomerInvoice $invoice, float $amount, array $extra = []): array
    {
        return $this->door($invoice, ['amount' => $amount, 'basis' => CustomerCreditNote::RETURN] + $extra);
    }

    /** كلُّ ما قد يحرّكه إشعارٌ دائن — بالبيسة */
    private function world(CustomerInvoice $invoice): array
    {
        $bid = (int) $this->shop->id;
        $rows = fn (string $table, array $cols) => DB::table($table)->where('business_id', $bid)->orderBy('id')->get($cols)->map(fn ($r) => array_map(fn ($v) => is_numeric($v) ? round((float) $v, 3) : $v, (array) $r))->all();

        return [
            'shelf' => BranchStock::where('business_id', $bid)->orderBy('product_id')->pluck('quantity')->map(fn ($q) => (float) $q)->all(),
            'stock' => Product::where('business_id', $bid)->orderBy('id')->pluck('quantity')->map(fn ($q) => (float) $q)->all(),
            'ledger' => collect(['receivable', 'sales', 'sales_returns', 'tax_payable', 'boutique_payable', 'boutique_receivable', 'boutique_shares', 'consigned_cogs'])
                ->mapWithKeys(fn ($k) => [$k => round(Ledger::balance($bid, $k), 3)])->all(),
            'journal' => [DB::table('journal_entries')->where('business_id', $bid)->count(), round((float) DB::table('journal_lines')->sum('debit'), 3), round((float) DB::table('journal_lines')->sum('credit'), 3)],
            'points' => (int) $this->hotel->fresh()->points,
            'point_rows' => $rows('point_transactions', ['id', 'points', 'source_key']),
            'notes' => CustomerCreditNote::where('business_id', $bid)->count(),
            'numbers' => CustomerCreditNote::where('business_id', $bid)->orderBy('id')->pluck('number')->all(),
            'invoice' => [$invoice->fresh()->status, round((float) $invoice->fresh()->total, 3), round($invoice->fresh()->outstanding(), 3)],
            'statement' => Boutiques::statement($bid, (int) $this->lama->id, '2027-02'),
            'component_dues' => $rows('boutique_component_dues', ['id', 'quantity', 'amount', 'live_key', 'kept_reason']),
            'invoice_lines' => $rows('boutique_invoice_lines', ['id', 'quantity', 'returned_quantity', 'returned_net', 'asked_quantity']),
            'invoice_returns' => DB::table('boutique_invoice_returns')->count(),
            'boutique_returns' => DB::table('boutique_returns')->count(),
            'nettings' => DB::table('boutique_return_nettings')->count(),
            'corrections' => FinancialCorrection::where('business_id', $bid)->orderBy('id')->pluck('status')->all(),
        ];
    }

    private function assertRefusedAndStill(callable $try, string $message, CustomerInvoice $invoice, string $why): void
    {
        $before = $this->world($invoice);
        $this->assertSame([$message], $try(), $why);
        $this->assertSame($before, $this->world($invoice), 'تحرّك شيءٌ بعد الرفض: '.$why);
    }

    /** بيعٌ آجلٌ من الصندوق بلا فاتورة */
    private function sale(array $lines): Order
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => array_map(fn ($l) => ['id' => $l[0]->id, 'name' => $l[0]->name, 'qty' => $l[1], 'price' => (float) $l[0]->price], $lines),
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id, 'client_uuid' => uniqid('s', true),
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function service(CustomerInvoice $invoice, float $amount, string $basis): array
    {
        try {
            CustomerInvoices::creditNote($invoice->fresh(), $amount, 0, 'سبب', $this->owner->id, basis: $basis);
        } catch (RuntimeException $e) {
            return [$e->getMessage()];
        }

        return [];
    }

    private function linesOn(): void
    {
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING);
    }

    private function bagKey(CustomerInvoice $invoice): string
    {
        return (string) collect(CustomerInvoiceEdits::state($invoice->fresh())['lines'])->first(fn ($l) => str_starts_with((string) $l['description'], 'حقيبة'))['key'];
    }

    private function approveOrWhy(FinancialCorrection $row): array
    {
        try {
            FinancialCorrections::approve($row->fresh(), $this->approver);
        } catch (RuntimeException $e) {
            return [$e->getMessage()];
        }

        return [];
    }

    /* ═══ أدوات الطرق ═══ */

    /** فاتورةٌ بلا طلب كُتب أثرُ بوتيكها والمفتاحُ مشغّل — ثمّ أُطفئ (كلُّ السياسات مطفأةٌ بعدها) */
    private function traced(array $lines): CustomerInvoice
    {
        $this->turnOnPolicy($this->shop->id, BoutiqueSwitches::INVOICE_DUES);
        $invoice = $this->direct($lines);
        DB::table('settings')->where('business_id', $this->shop->id)->where('key', AccountingPolicies::PREFIX.BoutiqueSwitches::INVOICE_DUES)->delete();
        $this->assertFalse((bool) AccountingPolicies::on($this->shop->id, BoutiqueSwitches::INVOICE_DUES));
        $this->assertGreaterThan(0, BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->count());

        return $invoice;
    }

    private function bagItem(CustomerInvoice $invoice): int
    {
        return (int) $invoice->items()->where('product_id', $this->bag->id)->value('id');
    }

    /** يُحصَّل الباقي ثمّ تُكتب ورقةُ فبراير — ويُسدَّد مستحقُّها إن طُلب */
    private function sheet(CustomerInvoice $invoice, bool $paid): void
    {
        CustomerPayments::record($this->shop->id, $this->hotel, (float) $invoice->fresh()->outstanding(), ['method' => 'نقدي'], [$invoice->id => (float) $invoice->fresh()->outstanding()], $this->owner->id);
        Carbon::setTestNow('2027-03-01 09:00:00');
        $sheet = Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02');
        if ($paid) {
            session()->forget('errors');
            $this->post("/admin/expenses/{$sheet->expense_id}/paid", ['method' => 'نقدي'])->assertSessionHasNoErrors();
        }
        Carbon::setTestNow('2027-03-02 10:00:00');
    }

    private function cancel(Order $order, array $lines): void
    {
        session()->forget('errors');
        $this->delete(route('admin.orders.destroy', $order->number), ['lines' => $lines])->assertSessionHasNoErrors();
        $this->assertSame(OrderStatus::CANCELLED, $order->fresh()->status);
    }

    private function owed(): float
    {
        return (float) Boutiques::statement($this->shop->id, $this->lama->id, '2027-02')['quantity'];
    }

    /* ═══ ١ · فاتورةٌ بلا طلب ═══ */

    public function test_a_manual_invoice_issued_with_every_key_off_returns_discounts_and_corrects_by_amount_as_main(): void
    {
        $invoice = $this->direct([[$this->bag, 2], [$this->rose, 2]]);
        $this->assertSame(0, BoutiqueInvoiceLine::count(), 'لا أثرَ للبوتيك: لا مستحقَّ عن هذه الفاتورة');
        $this->assertSame([], $this->bare($invoice, 50), 'إرجاعٌ جزئيّ');
        $this->assertSame([], $this->door($invoice, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT]));
        $this->assertSame([], $this->door($invoice, ['amount' => 5, 'basis' => CustomerCreditNote::ERROR]));
        $this->assertSame([], $this->bare($invoice, 60), 'والباقي كلُّه');
        $this->assertSame(0.0, round($invoice->fresh()->amountLeft(), 3));
    }

    /** الأثرُ يبقى بعد إطفاء المفتاح، و«قطع البوتيك» تُسأل: سليمة، تالفة أو لن تعود (المفقودة)، أو لم تعد (صفر) */
    public static function manualStates(): array
    {
        return [
            'سليمة — جزئيّ' => [1, ['quantity' => 1, 'sellable' => 1], 1.0],
            'تالفة — جزئيّ' => [1, ['quantity' => 1, 'sellable' => 0, 'damaged' => 1], 1.0],
            'مفقودة (لن تعود) — كلّيّ' => [2, ['quantity' => 2, 'sellable' => 0, 'damaged' => 2], 2.0],
            'سليمةٌ وتالفة — كلّيّ' => [2, ['quantity' => 2, 'sellable' => 1, 'damaged' => 1], 2.0],
            'لم تعد — وردٌ وحده' => [0, ['quantity' => 0], 0.0],
            'عادت ولم تُفحص بعد — جزئيّ' => [1, ['quantity' => 1], 1.0],
        ];
    }

    #[DataProvider('manualStates')]
    public function test_a_manual_invoice_with_its_trace_returns_each_piece_by_its_answer_after_the_key_is_off(int $bags, array $answer, float $returned): void
    {
        $invoice = $this->traced([[$this->bag, 2], [$this->rose, 2]]);
        $amount = $bags * 50.0 + ($bags === 0 ? 20.0 : 0.0);
        $this->assertSame([], $this->bare($invoice, $amount, ['pieces' => [$this->bagItem($invoice) => $answer]]));
        $this->assertSame($returned, (float) BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->value('returned_quantity'));
        $this->assertSame(round(120 - $amount, 3), round($invoice->fresh()->amountLeft(), 3));
        // وسياسةُ «الفاتورة تُخرج من الرفّ» مطفأة: لم يخرج شيءٌ فلا يعود شيء
        $this->assertSame(50, (int) BranchStock::where('product_id', $this->bag->id)->value('quantity'));
    }

    public function test_a_manual_invoice_with_its_trace_takes_a_discount_on_its_normal_lines_and_not_on_the_piece(): void
    {
        $mixed = $this->traced([[$this->bag, 2], [$this->rose, 2]]);
        $this->assertSame([], $this->door($mixed, ['amount' => 20, 'basis' => CustomerCreditNote::DISCOUNT]), 'خصمٌ على الورد');
        $this->assertRefusedAndStill(fn () => $this->door($mixed, ['amount' => 0.001, 'basis' => CustomerCreditNote::ERROR]), self::only(100, self::PATH_MANUAL), $mixed, 'لم يبقَ للورد شيء');

        $only = $this->traced([[$this->bag, 1]]);
        $this->assertRefusedAndStill(fn () => $this->door($only, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT]), self::only(50, self::PATH_MANUAL), $only, 'فاتورةٌ كلُّها قطعة');
        // والقطعةُ إن عادت تُرجَع بجوابها
        $this->assertSame([], $this->bare($only, 50, ['pieces' => [$this->bagItem($only) => ['quantity' => 1, 'sellable' => 1]]]));
    }

    public static function afterTheSheet(): array
    {
        return ['بعد الورقة' => [false], 'بعد سداد المستحقّ' => [true]];
    }

    /** بعد ورقة البوتيك: مرتجعُ القطعة ينتظر قرار المالك (`afterSheetRefusal`) — لا طريقَ بعد، والرفضُ لا يكتب شيئًا */
    #[DataProvider('afterTheSheet')]
    public function test_a_manual_invoice_after_its_sheet_has_no_path_for_the_piece_yet(bool $paid): void
    {
        $invoice = $this->traced([[$this->bag, 2], [$this->rose, 2]]);
        $this->sheet($invoice, $paid);
        $before = $this->world($invoice);
        $errors = $this->bare($invoice, 50, ['pieces' => [$this->bagItem($invoice) => ['quantity' => 1, 'sellable' => 1]]]);
        $this->assertNotSame([], $errors);
        $this->assertStringContainsString('قرار', implode(' ', $errors));
        $this->assertSame($before, $this->world($invoice));
        // والوردُ يُرجَع بمبلغه وجوابُ القطعة صفر
        $this->assertSame([], $this->bare($invoice, 20, ['pieces' => [$this->bagItem($invoice) => ['quantity' => 0]]]));
    }

    /* ═══ ٢ · فاتورةُ طلب ═══ */

    public static function orderStates(): array
    {
        return ['سليمة' => ['sellable', 50], 'تالفة' => ['damaged', 48], 'مفقودة' => ['lost', 48]];
    }

    /** إرجاعُ القطعة كلِّها: إلغاءُ الطلب (حذف البيعة — لصاحب النشاط) يسأل عن حالها؛ فيُعكس مستحقُّها ويعود السليمُ إلى الرفّ */
    #[DataProvider('orderStates')]
    public function test_an_order_invoice_returns_its_pieces_by_cancelling_the_order_and_asks_their_state(string $state, int $shelf): void
    {
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        $order = Order::where('business_id', $this->shop->id)->sole();
        $this->assertSame(48, (int) BranchStock::where('product_id', $this->bag->id)->value('quantity'));
        $this->cancel($order, [(int) $order->items()->where('product_id', $this->bag->id)->value('id') => [$state => 2]]);
        $this->assertSame(0.0, $this->owed(), 'بقي للبوتيك مستحقُّ قطعةٍ عادت');
        $this->assertSame($shelf, (int) BranchStock::where('product_id', $this->bag->id)->value('quantity'));
        $this->assertSame(0.0, round($invoice->fresh()->outstanding(), 3));
    }

    /** وإرجاعُ بعضها: يُلغى الطلبُ ثمّ يُباع من جديد ما بقي مع العميل — طريقُ فاتورة الطلب الوحيد اليوم */
    public function test_an_order_invoice_returns_part_of_its_pieces_by_cancelling_and_selling_the_rest_again(): void
    {
        $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        $order = Order::where('business_id', $this->shop->id)->sole();
        $this->cancel($order, [(int) $order->items()->where('product_id', $this->bag->id)->value('id') => ['sellable' => 2]]);
        $again = $this->billed([[$this->bag, 1], [$this->rose, 2]]);
        $this->assertSame(70.0, round((float) $again->total, 3));
        $this->assertSame(1.0, $this->owed(), 'للبوتيك قطعةٌ واحدة بقيت مع العميل');
    }

    /** وبعد الورقة وسدادها: الإلغاءُ يعمل — والقطعةُ تعود إلى الرفّ، وما للبوتيك فيها مرتجعٌ ينتظر المراجعة (`boutique_returns`) */
    #[DataProvider('afterTheSheet')]
    public function test_an_order_invoice_after_its_sheet_cancels_the_order_as_today(bool $paid): void
    {
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        $order = Order::where('business_id', $this->shop->id)->sole();
        $this->sheet($invoice, $paid);
        session()->forget('errors');
        $this->delete(route('admin.orders.destroy', $order->number), ['lines' => [(int) $order->items()->where('product_id', $this->bag->id)->value('id') => ['sellable' => 2]]])->assertSessionHasNoErrors();
        $this->assertSame(OrderStatus::CANCELLED, $order->fresh()->status);
        $this->assertSame(CustomerInvoices::NOTE_ORDER_CANCELLED, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->sole()->source);
        $this->assertSame(50, (int) BranchStock::where('product_id', $this->bag->id)->value('quantity'));
        // والمستحقُّ حُسب في الورقة: لا يُعكس صامتًا — يُكتب مرتجعًا «للمراجعة» بحاله وقيمته، ومن يتحمّله قرارٌ لا يُفترض
        $return = DB::table('boutique_returns')->sole();
        $this->assertSame(['cancel', 'sellable', 'review', null, 2.0, 80.0], [$return->source, $return->condition, $return->status, $return->bearer, (float) $return->quantity, (float) $return->amount]);
        $this->assertEqualsWithDelta($paid ? 0.0 : 80.0, Ledger::balance($this->shop->id, 'boutique_payable'), 0.0005, 'ما في الورقة لا يتحرّك قبل القرار');
    }

    /** وخصمٌ أو تصحيحٌ بمبلغٍ بلا إرجاع على فاتورة طلبٍ فيها قطعة: لا طريقَ بعد — يُردّ ولا يكتب شيئًا، وطريقُ القطعة باقٍ */
    public function test_an_order_invoice_has_no_path_yet_for_a_pure_discount_and_keeps_the_piece_path(): void
    {
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        $order = Order::where('business_id', $this->shop->id)->sole();
        foreach ([CustomerCreditNote::DISCOUNT, CustomerCreditNote::ERROR] as $basis) {
            $this->assertRefusedAndStill(fn () => $this->door($invoice, ['amount' => 5, 'basis' => $basis]), self::ORDER_OFF, $invoice, $basis);
        }
        $this->assertNull(BilledOrderCancel::refusal($order));
    }

    /** والصلاحيّات: الإشعارُ لمن يكتب الإشعارات، وإلغاءُ البيعة لصاحب النشاط وحده */
    public function test_each_path_is_for_who_holds_its_permission(): void
    {
        $invoice = $this->billed([[$this->bag, 1], [$this->rose, 1]]);
        $order = Order::where('business_id', $this->shop->id)->sole();
        $clerk = User::create(['business_id' => $this->shop->id, 'name' => 'موظّف', 'email' => 'clerk@abaad.om', 'password' => bcrypt('x'), 'role' => 'accountant', 'status' => 'نشط', 'permissions' => ['dashboard', 'orders']]);
        $this->actingAs($clerk)->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['amount' => 1, 'tax_amount' => 0, 'basis' => CustomerCreditNote::RETURN, 'reason' => 'x', 'token' => 'clerk'])->assertForbidden();
        $this->actingAs($this->approver)->delete(route('admin.orders.destroy', $order->number))->assertForbidden();
        $this->assertSame(OrderStatus::COMPLETED, $order->fresh()->status);
        $this->assertSame(0, CustomerCreditNote::count());
    }
}
