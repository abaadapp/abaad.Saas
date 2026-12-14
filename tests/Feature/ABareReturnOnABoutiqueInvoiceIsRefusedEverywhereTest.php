<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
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
use App\Support\BilledOrderCancel;
use App\Support\BoutiqueInvoiceDues;
use App\Support\BoutiquePartialReturns;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\FinancialCorrections;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use App\Support\OrderStatus;
use App\Support\OrderTransition;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * إشعارُ «إرجاع» بمبلغٍ وحده على فاتورةٍ عليها قطعةُ بوتيك يُردّ من كلّ باب — ولا يتغيّر شيء (قرار المالك 2026-12-08).
 *
 *   - **ما يُكشف:** بندُ طلبٍ للبوتيك، وقطعةٌ في باقة طلبٍ أو إضافته (`boutique_component_dues`)، وبندُ فاتورةٍ بلا طلب
 *     أو قطعةٌ في باقتها (`boutique_invoice_lines`) — بتعريف مساراتها (`CustomerInvoices::bareReturnRefusal`).
 *   - **الأبواب:** شاشةُ الإشعار، والخدمةُ نفسُها، والبابُ الجانبيّ (`pieces` تسمّي بندًا ليس قطعةً على فاتورة طلب)،
 *     وطلبُ الاعتماد الثنائيّ، وتنفيذُ طلبٍ معلّقٍ كُتب قبل هذا القرار.
 *   - **ولا شيء يتغيّر:** الرفُّ، والدفترُ (الذمّةُ والإيرادُ والمردوداتُ والضريبةُ و2160 و1370 و4190)، ونقاطُ العميل
 *     وحركاتُها، وكشفُ البوتيك ومستحقُّه ومكوّناتُه ولقطاتُه، والإشعاراتُ وعدّادُ أرقامها، وطلباتُ الاعتماد.
 *   - **والطريقُ الصحيح يعمل والمفاتيحُ مطفأة:** إلغاءُ الطلب يعكس مستحقَّ القطعة ويعيدها إلى الرفّ؛ والرسالةُ تسمّيه.
 *   - **وما يبقى:** الخصمُ بمبلغ، والإرجاعُ بمبلغ على فاتورةٍ بلا قطعة، والإرجاعُ بالبنود، وجوابُ القطع بالصفر (F-04).
 */
class ABareReturnOnABoutiqueInvoiceIsRefusedEverywhereTest extends TestCase
{
    use RefreshDatabase;
    use TurnsOnAccountingPolicies;

    // والمفاتيحُ مطفأة: قطعةُ الطلب لا تُرجَع بالبنود، فإلغاءُ طلبها طريقُها الأخير — لا يُغلقه إشعارُ مبلغٍ بأيّ سبب (`BoutiqueAmountCap`)
    private const ORDER_OFF = 'على هذه الفاتورة قطعة بوتيك من طلب لا تُرجَع بالبنود الآن، وإلغاء طلبها طريقُها الوحيد — وإشعارٌ بمبلغٍ وحده يغلقه. ألغِ الطلب أوّلًا فيُسأل عن كل قطعة، ثم بِع من جديد ما يبقى مع العميل؛ أو سمِّ في الإشعار طلبًا ليست فيه قطعة بوتيك.';

    // والإرجاعُ بالبنود مشغّل: فوق ما بقي للبنود العاديّة (120.000 − الحقيبتان 100.000 = 20.000) يُردّ ويُسمّى طريقُه
    private const ORDER_LINES = 'على هذه الفاتورة قطعة بوتيك لم تُرجَع قيمتها 100.000 — لا يُصدَر إشعارٌ بمبلغٍ وحده بأكثر من 20.000، وهو ما بقي للبنود العاديّة. لما زاد: سمِّ البنود المُرجَعة وحال كل قطعة (الإرجاع بالبنود)، أو ألغِ طلبها. وإلّا دُفع للبوتيك ثمنُ قطعةٍ رُدّت.';

    private const DIRECT = 'على هذه الفاتورة قطعة بوتيك: لا يُرجَع مبلغٌ وحده — قل في «قطع البوتيك» كم عاد من كل قطعة (والصفر جواب). وإلّا دُفع للبوتيك ثمنُ قطعةٍ رُدّت.';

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

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create([
            'name' => 'متجر الرفض', 'type' => 'محل ورد', 'status' => 'نشط',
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
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'bare@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->approver = User::create([
            'business_id' => $this->shop->id, 'name' => 'المحاسب', 'email' => 'bare-acc@abaad.om', 'password' => bcrypt('x'),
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
        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', $form + ['reason' => 'عادت', 'token' => 'bare-'.(++$this->n)] + (isset($form['amount']) ? ['tax_amount' => 0] : []));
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

    /* ═══ ١ · ما يُكشف — والمفاتيحُ كلُّها مطفأة ═══ */

    public function test_a_boutique_bag_in_the_order_is_refused_from_the_door_and_the_service_and_nothing_moves(): void
    {
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        $this->assertSame(600, (int) $this->hotel->fresh()->points, 'نقاطُ البيع: ١٢٠ × ٥');

        $this->assertRefusedAndStill(fn () => $this->bare($invoice, 50), self::ORDER_OFF, $invoice, 'من الشاشة');
        $this->assertRefusedAndStill(fn () => $this->bare($invoice, 50, ['tax_amount' => 2.5]), self::ORDER_OFF, $invoice, 'بضريبةٍ مكتوبة');
        $this->assertRefusedAndStill(function () use ($invoice) {
            try {
                CustomerInvoices::creditNote($invoice->fresh(), 10, 0, 'مرتجع', $this->owner->id, basis: CustomerCreditNote::RETURN);
            } catch (RuntimeException $e) {
                return [$e->getMessage()];
            }

            return [];
        }, self::ORDER_OFF, $invoice, 'من الخدمة');
    }

    public function test_a_boutique_piece_inside_an_order_bundle_is_refused(): void
    {
        $invoice = $this->billed([[$this->bouquet, 1]]);
        $this->assertGreaterThan(0, BoutiqueComponentDue::where('business_id', $this->shop->id)->count(), 'لم يُكتب مستحقُّ قطعة الباقة');
        $this->assertTrue(BoutiquePartialReturns::ordersCarryPieces($invoice));

        $this->assertRefusedAndStill(fn () => $this->bare($invoice, 5), self::ORDER_OFF, $invoice, 'قطعةٌ في باقة');
    }

    public function test_the_side_door_naming_a_plain_line_as_a_piece_on_an_order_invoice_is_refused(): void
    {
        $invoice = $this->billed([[$this->bag, 1], [$this->rose, 1]]);
        $roseItem = (int) $invoice->items()->where('description', 'like', 'ورد%')->value('id');
        $this->assertGreaterThan(0, $roseItem);

        // `pieces` كانت تبني بنودًا من أيّ بندٍ في الفاتورة فيتجاوز الإشعارُ الحارس — ولا يمسّ البوتيكَ شيء
        $this->assertRefusedAndStill(fn () => $this->bare($invoice, 10, ['pieces' => [$roseItem => ['quantity' => 1, 'sellable' => 1]]]), self::ORDER_OFF, $invoice, 'بابٌ جانبيّ');
        $this->assertRefusedAndStill(function () use ($invoice, $roseItem) {
            try {
                CustomerInvoices::creditNote($invoice->fresh(), 10, 0, 'مرتجع', $this->owner->id, basis: CustomerCreditNote::RETURN,
                    items: BoutiqueInvoiceDues::noteItems($invoice, [$roseItem => ['quantity' => 1]]));
            } catch (RuntimeException $e) {
                return [$e->getMessage()];
            }

            return [];
        }, self::ORDER_OFF, $invoice, 'بنودٌ بلا قطعة من الخدمة');
    }

    public function test_a_direct_invoice_with_boutique_lines_or_bundle_pieces_asks_every_piece(): void
    {
        $this->turnOnPolicy($this->shop->id, BoutiqueSwitches::INVOICE_DUES, BoutiqueSwitches::INVOICE_PIECES);
        $invoice = $this->direct([[$this->bag, 1], [$this->bouquet, 1], [$this->rose, 1]]);
        $this->assertSame(
            [BoutiqueInvoiceLine::LINE, BoutiqueInvoiceLine::PIECE],
            BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->orderBy('id')->pluck('kind')->all(),
            'لم تُكتب لقطةُ البند والقطعة',
        );
        $this->assertFalse(BoutiquePartialReturns::ordersCarryPieces($invoice));
        $this->assertTrue(BoutiqueInvoiceDues::carriesLivePieces($invoice));

        // الخدمةُ بلا جواب القطع ولا بنودها
        $this->assertRefusedAndStill(function () use ($invoice) {
            try {
                CustomerInvoices::creditNote($invoice->fresh(), 10, 0, 'مرتجع', $this->owner->id, basis: CustomerCreditNote::RETURN);
            } catch (RuntimeException $e) {
                return [$e->getMessage()];
            }

            return [];
        }, self::DIRECT, $invoice, 'فاتورةٌ بلا طلب من الخدمة');

        // والخدمةُ بجوابٍ ناقص: يُسأل تحت القفل كما تسأله الشاشة
        $bagItem = (int) $invoice->items()->where('product_id', $this->bag->id)->value('id');
        $this->assertRefusedAndStill(function () use ($invoice, $bagItem) {
            try {
                CustomerInvoices::creditNote($invoice->fresh(), 10, 0, 'مرتجع', $this->owner->id, basis: CustomerCreditNote::RETURN, boutiquePieces: [$bagItem => ['quantity' => 0]]);
            } catch (RuntimeException $e) {
                return [mb_substr($e->getMessage(), 0, 40)];
            }

            return [];
        }, mb_substr(BoutiqueInvoiceDues::returnRefusal($invoice, [$bagItem => ['quantity' => 0]], 10), 0, 40), $invoice, 'قطعةٌ في باقة لم يُسأل عنها');

        // والشاشةُ بجوابٍ كاملٍ بالصفر: ورودٌ عادت والقطعُ لم تعد — يصدر ولا يمسّ البوتيك (F-04)
        // (وقطعةُ الباقة تُسمّى ببند باقتها — `returnRefusal`)
        $bouquetItem = (int) $invoice->items()->where('product_id', $this->bouquet->id)->value('id');
        $lines = BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->orderBy('id')->get(['returned_quantity', 'returned_net'])->toArray();
        $this->assertSame([], $this->bare($invoice, 10, ['pieces' => [$bagItem => ['quantity' => 0], $bouquetItem => ['quantity' => 0]]]));
        $this->assertSame(1, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count());
        $this->assertSame($lines, BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->orderBy('id')->get(['returned_quantity', 'returned_net'])->toArray());
    }

    public function test_a_direct_invoice_issued_with_its_keys_off_owes_no_boutique_and_returns_by_amount_as_main(): void
    {
        // والمفتاحان مطفآن: لا لقطة، فلا مستحقَّ للبوتيك عن هذه الفاتورة (`BoutiqueInvoiceDues::snapshot`) — والإرجاعُ بمبلغ كما في main
        $invoice = $this->direct([[$this->bag, 1], [$this->rose, 1]]);
        $this->assertSame(0, BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->count());

        $this->assertSame([], $this->bare($invoice, 10));
        $this->assertSame(1, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count());
    }

    /* ═══ ٢ · الاعتمادُ الثنائيّ: لا يُكتب طلب، ولا يُنفَّذ طلبٌ قديم ═══ */

    public function test_with_dual_approval_no_request_is_written_and_an_old_pending_one_is_refused_at_approval(): void
    {
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        Setting::create(['business_id' => $this->shop->id, 'key' => FinancialCorrections::SETTING, 'value' => '1']);

        // من الشاشة: يُردّ قبل أن يُكتب طلب
        $this->assertRefusedAndStill(fn () => $this->bare($invoice, 50), self::ORDER_OFF, $invoice, 'طلبُ اعتماد');

        // ومن طلب الاعتماد نفسِه
        $this->assertRefusedAndStill(function () use ($invoice) {
            try {
                FinancialCorrections::requestCreditNote($invoice->fresh(), ['amount' => 50, 'tax_amount' => 0, 'reason' => 'عادت', 'basis' => CustomerCreditNote::RETURN, 'token' => 'req-1'], $this->owner);
            } catch (RuntimeException $e) {
                return [$e->getMessage()];
            }

            return [];
        }, self::ORDER_OFF, $invoice, 'طلبٌ من الخدمة');

        // وطلبٌ معلّقٌ كُتب قبل هذا القرار: خصمٌ يُطلب ثمّ يصير «إرجاعًا» كما كان يُكتب — اعتمادُه يُردّ ولا يُكتب شيء
        // (يُكتب على فاتورةٍ بلا قطعة ثمّ يُنقل إليها — فالبابُ اليومَ لا يكتبه عليها بأيّ سبب)
        $plain = $this->billed([[$this->rose, 6]]);
        $row = FinancialCorrections::requestCreditNote($plain->fresh(), ['amount' => 50, 'tax_amount' => 0, 'reason' => 'عادت', 'basis' => CustomerCreditNote::DISCOUNT, 'token' => 'req-old'], $this->owner);
        $row->forceFill(['customer_invoice_id' => $invoice->id, 'fingerprint' => FinancialCorrections::fingerprint($invoice->fresh()), 'payload' => ['basis' => CustomerCreditNote::RETURN] + $row->payload])->save();
        $this->assertRefusedAndStill(function () use ($row) {
            try {
                FinancialCorrections::approve($row->fresh(), $this->approver);
            } catch (RuntimeException $e) {
                return [$e->getMessage()];
            }

            return [];
        }, 'لا يُنفَّذ طلبُ الإشعار هذا: '.self::ORDER_OFF, $invoice, 'اعتمادُ طلبٍ قديم');
        $this->assertSame(FinancialCorrection::PENDING, $row->fresh()->status);
    }

    /* ═══ ٣ · الطريقُ الصحيح يعمل والمفاتيحُ مطفأة — والرسالةُ تسمّيه ═══ */

    public function test_with_every_key_off_cancelling_the_order_returns_the_piece_and_reverses_its_boutique_share(): void
    {
        $this->assertFalse(InvoiceLoyalty::returnRulesOn($this->shop->id));
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        $this->assertSame([self::ORDER_OFF], $this->bare($invoice, 50));
        $this->assertSame(2.0, (float) Boutiques::statement($this->shop->id, $this->lama->id, '2027-02')['quantity']);

        // والإرجاعُ بالبنود مطفأٌ هنا: لا يُعرض طريقًا
        $this->assertNotSame([], $this->door($invoice, ['basis' => CustomerCreditNote::RETURN, 'lines' => [['key' => 'i'.$invoice->items()->value('id'), 'quantity' => 1]]]));

        // وبيعُ الصندوق «مكتمل»: يُلغى بـ«حذف البيعة» لصاحب النشاط (`OrderController::destroy` ← `OrderCorrection::cancel`) —
        // لا بنقل حاله (`OrderTransition` لا ينقل المكتملَ إلى الملغى)
        $order = Order::where('business_id', $this->shop->id)->sole();
        $this->assertSame(OrderStatus::COMPLETED, $order->status);
        $this->assertNotNull(OrderTransition::apply($order, OrderStatus::CANCELLED));
        session()->forget('errors');
        // والبيعةُ المكتملة خرجت من المحلّ: لا «سليمة» بلا جواب (#386) — فتُقال صراحةً
        $bagLine = (int) $order->items()->where('product_id', $this->bag->id)->value('id');
        $this->delete(route('admin.orders.destroy', $order->number), ['lines' => [$bagLine => ['sellable' => 2]]])->assertSessionHasNoErrors();

        $this->assertSame(OrderStatus::CANCELLED, $order->fresh()->status);
        $note = CustomerCreditNote::where('customer_invoice_id', $invoice->id)->sole();
        $this->assertSame(CustomerInvoices::NOTE_ORDER_CANCELLED, $note->source);
        $this->assertSame(0.0, round($invoice->fresh()->outstanding(), 3));
        $this->assertSame(0.0, (float) Boutiques::statement($this->shop->id, $this->lama->id, '2027-02')['quantity'], 'بقي للبوتيك مستحقُّ قطعةٍ أُلغي طلبُها');
        $this->assertSame(50, (int) BranchStock::where('product_id', $this->bag->id)->value('quantity'));
        $this->assertSame(0, (int) $this->hotel->fresh()->points);
    }

    public function test_with_every_key_off_a_bundle_piece_is_kept_on_cancel_and_reversed_once_it_is_said_to_have_come_back(): void
    {
        $invoice = $this->billed([[$this->bouquet, 1]]);
        $this->assertSame([self::ORDER_OFF], $this->bare($invoice, 20));
        // ما للبوتيك عن قطع الباقات: صفوفُ المستحقّ وعكسُها بالسالب (`BoutiqueDues::undo`)
        $owed = fn () => round((float) BoutiqueComponentDue::where('business_id', $this->shop->id)->sum('amount'), 3);
        $this->assertGreaterThan(0, $owed());

        // «حذف البيعة» لا يسأل عن القطعة: تبقى للبوتيك «لم يُتحقَّق منها» (`BoutiqueDues::cancel`)
        $order = Order::where('business_id', $this->shop->id)->sole();
        session()->forget('errors');
        $this->delete(route('admin.orders.destroy', $order->number))->assertSessionHasNoErrors();
        $due = BoutiqueComponentDue::where('order_id', $order->id)->whereNotNull('live_key')->sole();
        $this->assertNotNull($due->kept_reason);
        $this->assertGreaterThan(0, $owed(), 'عُكس مستحقُّ قطعةٍ لم يُسأل عنها');

        // ثمّ يُقال إنّها عادت (`OrderDetailController::boutiquePieces`) — فيُعكس مستحقُّها مرّةً
        $this->post(route('admin.orders.boutique-pieces', $order->number), ['action' => 'returned', 'pieces' => [$due->id => 1]])->assertSessionHasNoErrors();
        $this->assertSame(0.0, $owed(), 'بقي للبوتيك مستحقُّ قطعةٍ عادت');
        $this->assertSame(50, (int) BranchStock::where('product_id', $this->silver->id)->value('quantity'));
    }

    /**
     * والمفاتيحُ مطفأة: إلغاءُ الطلب طريقُ القطعة الوحيد، وإشعارُ «خصم» بمبلغٍ وحده كان يُغلقه (`BilledOrderCancel` يردّ
     * الإلغاءَ بعد إشعارٍ لا يسمّي طلبًا) — فلا يُكتب، والإلغاءُ يبقى مفتوحًا.
     */
    public function test_with_every_key_off_an_amount_note_of_any_basis_cannot_close_the_cancel_path(): void
    {
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        $order = Order::where('business_id', $this->shop->id)->sole();
        foreach ([CustomerCreditNote::DISCOUNT, CustomerCreditNote::ERROR, CustomerCreditNote::RETURN] as $basis) {
            $this->assertRefusedAndStill(fn () => $this->door($invoice, ['amount' => 9, 'basis' => $basis]), self::ORDER_OFF, $invoice, 'إشعار '.$basis);
        }
        $this->assertNull(BilledOrderCancel::refusal($order), 'إلغاءُ الطلب ما زال مفتوحًا');
    }

    public function test_with_the_return_rules_on_the_message_names_return_by_lines_and_it_works(): void
    {
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING);
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        $this->assertSame([self::ORDER_LINES], $this->bare($invoice, 50));

        $bagKey = (string) collect(CustomerInvoiceEdits::state($invoice->fresh())['lines'])->first(fn ($l) => str_starts_with((string) $l['description'], 'حقيبة'))['key'];
        $this->assertSame([], $this->door($invoice, ['basis' => CustomerCreditNote::RETURN, 'lines' => [['key' => $bagKey, 'quantity' => 1, 'pieces' => [['due' => null, 'back' => 1]]]]]));
        $this->assertSame(50.0, round((float) CustomerCreditNote::where('customer_invoice_id', $invoice->id)->sole()->amount, 3));
    }

    public function test_a_bare_return_is_allowed_once_every_boutique_piece_on_the_order_invoice_was_returned_by_lines(): void
    {
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING);
        // حقيبتان × 50.000 + وردتان × 10.000 = 120.000
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        $this->assertSame(120.0, round((float) $invoice->total, 3));
        $this->assertSame([self::ORDER_LINES], $this->bare($invoice, 20.001), 'ما دامت الحقيبتان باقيتين لا يُردّ بمبلغٍ وحده أكثرُ من الورد');

        // تُرجَع الحقيبتان كلتاهما بالبنود: 100.000، ولم يعد على الفاتورة ما يُستحقّ للبوتيك
        $bagKey = (string) collect(CustomerInvoiceEdits::state($invoice->fresh())['lines'])->first(fn ($l) => str_starts_with((string) $l['description'], 'حقيبة'))['key'];
        $this->assertSame([], $this->door($invoice, ['basis' => CustomerCreditNote::RETURN, 'lines' => [['key' => $bagKey, 'quantity' => 2, 'pieces' => [['due' => null, 'back' => 2]]]]]));
        $this->assertSame(100.0, round((float) CustomerCreditNote::where('customer_invoice_id', $invoice->id)->sole()->amount, 3));
        $this->assertSame(0.0, (float) Boutiques::statement($this->shop->id, $this->lama->id, '2027-02')['quantity'], 'لا مستحقّ للبوتيك بعد إرجاع الحقيبتين');

        // وردةٌ واحدة (10.000) تُرجَع بمبلغها: لا قطعة حيّة فلا رفض
        $this->assertSame([], $this->bare($invoice, 10), 'رُفض إرجاعُ مبلغٍ وحده والقطعةُ كلُّها عادت');
        $this->assertSame(2, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count());
        $this->assertSame(10.0, round((float) CustomerCreditNote::where('customer_invoice_id', $invoice->id)->orderByDesc('id')->value('amount'), 3));
        $this->assertSame(10.0, round($invoice->fresh()->outstanding(), 3), '120 - 100 - 10');
    }

    public function test_the_discount_basis_is_not_refused_and_leaves_the_boutique_due_numbers_balanced_and_isolated(): void
    {
        // «خصم» داخل ما بقي للبنود العاديّة يُقبل ولا يمسّ مستحقَّ البوتيك (قرار المالك 2026-12-09) — والإرجاعُ بالبنود مشغّل فطريقُ القطعة باقٍ
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING);
        $other = Business::create(['name' => 'متجر آخر', 'type' => 'محل ورد', 'status' => 'نشط']);
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);   // 120.000
        $dueBefore = Boutiques::statement($this->shop->id, $this->lama->id, '2027-02');
        $this->assertSame(2.0, (float) $dueBefore['quantity']);

        $form = ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'reason' => 'خصم', 'token' => 'same-token', 'tax_amount' => 0];
        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', $form);
        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', $form);   // الطلب نفسه ثانيةً

        $this->assertSame(1, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count(), 'الرمز نفسه إشعارٌ واحد');
        $this->assertSame(110.0, round($invoice->fresh()->outstanding(), 3));
        $this->assertSame($dueBefore, Boutiques::statement($this->shop->id, $this->lama->id, '2027-02'), 'مستحقُّ البوتيك لم يتغيّر بالخصم');

        // كل قيد متوازن: مجموع المدين = مجموع الدائن لكل قيد، وفي المتجر كلِّه
        $unbalanced = DB::table('journal_entries')->where('business_id', $this->shop->id)
            ->whereRaw('(select coalesce(sum(debit),0) from journal_lines where journal_entry_id = journal_entries.id) <> (select coalesce(sum(credit),0) from journal_lines where journal_entry_id = journal_entries.id)')->count();
        $this->assertSame(0, $unbalanced);
        $this->assertSame(10.0, round((float) CustomerCreditNote::where('customer_invoice_id', $invoice->id)->value('amount'), 3));

        // عزل المستأجر: المتجر الآخر بلا قيد ولا إشعار
        $this->assertSame(0, DB::table('journal_entries')->where('business_id', $other->id)->count());
        $this->assertSame(0, CustomerCreditNote::where('business_id', $other->id)->count());
    }

    /* ═══ ٤ · ما يبقى كما كان ═══ */

    public function test_a_discount_on_a_boutique_invoice_and_a_bare_return_on_a_plain_one_still_go_through(): void
    {
        // والمفاتيحُ مطفأة: الخصمُ على فاتورةٍ فيها قطعةُ طلبٍ يُغلق طريقَها الأخير فيُردّ؛ وعلى فاتورةٍ بلا قطعةٍ يمرّ كما كان
        $boutique = $this->billed([[$this->bag, 1], [$this->rose, 1]]);
        $this->assertSame([self::ORDER_OFF], $this->door($boutique, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT]));

        $plain = $this->billed([[$this->rose, 3]]);
        $this->assertFalse(BoutiquePartialReturns::ordersCarryPieces($plain));
        $this->assertSame([], $this->bare($plain, 10));
        $this->assertSame([], $this->door($plain, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT]));
        $this->assertSame([], $this->door($plain, ['amount' => 5, 'basis' => CustomerCreditNote::ERROR]));
        $this->assertSame(3, CustomerCreditNote::count());
    }
}
