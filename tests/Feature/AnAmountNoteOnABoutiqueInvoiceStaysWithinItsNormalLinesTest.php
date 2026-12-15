<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Coupon;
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
use App\Support\BoutiqueAmountCap;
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
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * سقفُ إشعار المبلغ وحده على فاتورةٍ فيها قطعةُ بوتيكٍ حيّة — لكلّ سبب: «إرجاع» و«خصم» و«تصحيح خطأ» (`BoutiqueAmountCap`).
 *
 *   - لا يزيد إشعارٌ بمبلغٍ وحده على ما بقي للبنود العاديّة (قيمتُها ناقصًا ما سبق من إشعارات)؛ وما زاد طريقُه الإرجاعُ بالبنود
 *     أو إلغاءُ الطلب. ولا يُفترض من يتحمّل الخصم، ولا سياسةَ جديدة.
 *   - والمفاتيحُ كلُّها مطفأة: قطعةُ الطلب لا تُرجَع بالبنود، فإلغاءُ طلبها طريقُها الوحيد — فلا يُكتب إشعارُ مبلغٍ يغلقه
 *     (`BilledOrderCancel` يردّ الإلغاءَ بعد إشعارٍ لا يسمّي طلبًا) إلّا أن يسمّي طلبًا بلا قطعة.
 *   - الأبوابُ كلُّها: الشاشة، والخدمة، وطلبُ الاعتماد الثنائيّ، وتنفيذُه (طلبٌ قديم يُردّ برسالة) — وكلُّ رفضٍ لا يكتب شيئًا.
 */
class AnAmountNoteOnABoutiqueInvoiceStaysWithinItsNormalLinesTest extends TestCase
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

    /* ═══ ١ · المصفوفة: السبب × شكل الفاتورة × الطريق ═══ */

    /**
     * الطريق: `lines` فاتورةُ طلبٍ والإرجاعُ بالبنود مشغّل (في الاختبار وحده)، و`off` فاتورةُ طلبٍ والمفاتيحُ كلُّها مطفأة،
     * و`manual` فاتورةٌ بلا طلب ومستحقّاتُ الفواتير مشغّلة (في الاختبار وحده). والشكل: `normal` وردٌ وحده (30.000)،
     * و`within`/`over` حقيبتان (100.000) ووردتان (20.000) بإشعار 20.000/20.001، و`boutique` حقيبةٌ وحدها (50.000) بإشعار 1.000.
     * والمتوقَّع: null يصدر؛ نصٌّ رسالتُه بعينها؛ `*` يُردّ بحارسٍ سابقٍ (#387 لـ«إرجاع» بلا طلب) — وفي كلّ رفضٍ لا يتحرّك شيء.
     */
    public static function matrix(): array
    {
        $cases = [];
        foreach ([CustomerCreditNote::RETURN, CustomerCreditNote::DISCOUNT, CustomerCreditNote::ERROR] as $basis) {
            foreach (['lines', 'off', 'manual'] as $path) {
                $capPath = $path === 'manual' ? self::PATH_MANUAL : self::PATH_ORDER;
                $guarded = $path === 'manual' && $basis === CustomerCreditNote::RETURN;
                $cases["$basis/$path/normal"] = [$basis, $path, 'normal', null];
                $cases["$basis/$path/within"] = [$basis, $path, 'within', $path === 'off' ? self::ORDER_OFF : null];
                $cases["$basis/$path/over"] = [$basis, $path, 'over', match (true) {
                    $path === 'off' => self::ORDER_OFF, $guarded => '*', default => self::cap(100, 20, $capPath),
                }];
                $cases["$basis/$path/boutique"] = [$basis, $path, 'boutique', match (true) {
                    $path === 'off' => self::ORDER_OFF, $guarded => '*', default => self::only(50, $capPath),
                }];
            }
        }

        return $cases;
    }

    #[DataProvider('matrix')]
    public function test_an_amount_note_of_every_basis_on_every_invoice_shape(string $basis, string $path, string $shape, ?string $expected): void
    {
        match ($path) {
            'lines' => $this->linesOn(),
            'manual' => $this->turnOnPolicy($this->shop->id, BoutiqueSwitches::INVOICE_DUES),
            default => null,
        };
        $lines = match ($shape) {
            'normal' => [[$this->rose, 3]],
            'boutique' => [[$this->bag, 1]],
            default => [[$this->bag, 2], [$this->rose, 2]],
        };
        $invoice = $path === 'manual' ? $this->direct($lines) : $this->billed($lines);
        $amount = ['normal' => 10.0, 'within' => 20.0, 'over' => 20.001, 'boutique' => 1.0][$shape];
        $this->assertSame($path === 'manual' && $shape !== 'normal', BoutiqueInvoiceDues::carriesLivePieces($invoice));

        $form = ['amount' => $amount, 'basis' => $basis];
        if ($path === 'manual' && $basis === CustomerCreditNote::RETURN && $shape !== 'normal') {
            // «إرجاع» بلا طلب يسأل عن كلّ قطعة: لم تعد واحدة (الصفر جواب — F-04)
            $form['pieces'] = [(int) $invoice->items()->where('product_id', $this->bag->id)->value('id') => ['quantity' => 0]];
        }

        if ($expected === null) {
            $before = round($invoice->fresh()->outstanding(), 3);
            $this->assertSame([], $this->door($invoice, $form));
            $this->assertSame($amount, round((float) CustomerCreditNote::where('customer_invoice_id', $invoice->id)->sole()->amount, 3));
            $this->assertSame(round($before - $amount, 3), round($invoice->fresh()->outstanding(), 3));

            return;
        }

        $before = $this->world($invoice);
        $errors = $this->door($invoice, $form);
        $expected === '*' ? $this->assertNotSame([], $errors) : $this->assertSame([$expected], $errors);
        $this->assertSame($before, $this->world($invoice), 'تحرّك شيءٌ بعد الرفض');
        // والخدمةُ نفسُها تُسأل تحت القفل بالرسالة نفسِها
        if ($expected !== '*') {
            $this->assertSame([$expected], $this->service($invoice, $amount, $basis));
            $this->assertSame($before, $this->world($invoice), 'تحرّك شيءٌ بعد رفض الخدمة');
        }
    }

    /* ═══ ٢ · الحدُّ بالبيسة، وما سبق من إشعاراتٍ وإرجاعٍ يُنقصه ═══ */

    public function test_the_cap_is_exact_to_the_baisa_and_earlier_notes_shrink_it(): void
    {
        $this->linesOn();
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);   // 120.000: الحقيبتان 100.000 والورد 20.000
        // وإلغاءُ الطلب ما زال مفتوحًا: الرسالةُ تسمّيه؛ وبعد إشعارٍ لا يسمّي طلبًا يُغلق (`BilledOrderCancel`) فلا تسمّيه

        $this->assertSame([], $this->door($invoice, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT]));
        $this->assertRefusedAndStill(fn () => $this->door($invoice, ['amount' => 15.001, 'basis' => CustomerCreditNote::ERROR]), self::cap(100, 15, self::PATH_ORDER_NO_CANCEL), $invoice, 'بعد خصم 5');
        $this->assertSame([], $this->door($invoice, ['amount' => 15, 'basis' => CustomerCreditNote::ERROR]), 'السقفُ نفسُه يمرّ');
        foreach ([CustomerCreditNote::RETURN, CustomerCreditNote::DISCOUNT, CustomerCreditNote::ERROR] as $basis) {
            $this->assertRefusedAndStill(fn () => $this->door($invoice, ['amount' => 0.001, 'basis' => $basis]), self::only(100, self::PATH_ORDER_NO_CANCEL), $invoice, 'سقفٌ مستنفد: '.$basis);
        }
        $this->assertSame(2, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count());
        $this->assertSame(2.0, (float) Boutiques::statement($this->shop->id, $this->lama->id, '2027-02')['quantity'], 'مستحقُّ الحقيبتين كما هو');
    }

    public function test_a_partial_then_a_full_itemised_return_moves_the_cap_with_the_pieces(): void
    {
        $this->linesOn();
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);

        // حقيبةٌ بالبنود: بقيت حقيبةٌ (50.000) والفاتورةُ 70.000 — فالسقفُ 20.000 كما كان
        $this->assertSame([], $this->door($invoice, ['basis' => CustomerCreditNote::RETURN, 'lines' => [['key' => $this->bagKey($invoice), 'quantity' => 1, 'pieces' => [['due' => null, 'back' => 1]]]]]));
        $this->assertRefusedAndStill(fn () => $this->door($invoice, ['amount' => 20.001, 'basis' => CustomerCreditNote::DISCOUNT]), self::cap(50, 20, self::PATH_ORDER_NO_CANCEL), $invoice, 'بعد إرجاع حقيبة');

        // والحقيبةُ الأخرى: لا قطعة حيّة — فلا سقفَ إلّا ما بقي على الفاتورة
        $this->assertSame([], $this->door($invoice, ['basis' => CustomerCreditNote::RETURN, 'lines' => [['key' => $this->bagKey($invoice), 'quantity' => 1, 'pieces' => [['due' => null, 'back' => 1]]]]]));
        $this->assertSame(0.0, (float) Boutiques::statement($this->shop->id, $this->lama->id, '2027-02')['quantity']);
        $this->assertSame([], $this->door($invoice, ['amount' => 20, 'basis' => CustomerCreditNote::DISCOUNT]));
        $this->assertSame(0.0, round($invoice->fresh()->outstanding(), 3));
    }

    public function test_a_bundle_holding_a_boutique_piece_on_a_direct_invoice_is_not_held_as_in_387(): void
    {
        // باقةٌ فيها قطعةُ فضّة (20.000) ووردتان (20.000): الباقةُ لا تُحجز — قطعتُها تُسأل في «إرجاعها»، كما يقيس #387
        // (`mixedCapRefusal` يحجز البندَ المنفرد وحده) وتحرسه `AnInvoiceOwesTheBoutiquePiecesInsideItsBundlesTest`
        $this->turnOnPolicy($this->shop->id, BoutiqueSwitches::INVOICE_DUES, BoutiqueSwitches::INVOICE_PIECES);
        $invoice = $this->direct([[$this->bouquet, 1], [$this->rose, 2]]);
        $this->assertSame([BoutiqueInvoiceLine::PIECE], BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->pluck('kind')->all());
        $this->assertSame([], $this->door($invoice, ['amount' => 20.001, 'basis' => CustomerCreditNote::DISCOUNT]));
    }

    public function test_an_older_invoice_whose_lines_do_not_name_their_order_item_keeps_the_cancel_path(): void
    {
        // ورقةٌ قديمة لم تحفظ بنودُها `order_item_id`: لا تُرجَع بالبنود، فطريقُ القطعة إلغاءُ طلبها — وإشعارٌ يسمّي الطلبَ
        // العاديّ يمرّ داخل ما بقي له (وحدُّ الطلب المسمّى — #285 — أضيقُ من السقف هنا: 20.000 ≤ 80.000 − 50.000)
        $this->hotel->forceFill(['monthly_billing' => true])->save();
        $boutique = $this->sale([[$this->bag, 1], [$this->rose, 1]]);
        $plain = $this->sale([[$this->rose, 2]]);
        $invoice = CustomerInvoices::issue(CustomerInvoices::consolidate($this->hotel, [$boutique->id, $plain->id], [], $this->owner->id), $this->owner->id)->fresh();
        DB::table('customer_invoice_items')->where('customer_invoice_id', $invoice->id)->update(['order_item_id' => null]);

        $this->assertRefusedAndStill(fn () => $this->door($invoice, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT]), self::ORDER_OFF, $invoice, 'خصمٌ بلا طلب');
        $this->assertRefusedAndStill(fn () => $this->door($invoice, ['amount' => 20.001, 'basis' => CustomerCreditNote::RETURN, 'order_id' => $plain->id]),
            'بقي من الطلب '.$plain->number.' 20.000 فقط بعد إشعاراتٍ سُمّيت عنه — لا يُسمّى عنه إشعارٌ أكبر.', $invoice, 'فوق ما للطلب العاديّ (#285 يسبق السقف)');
        $this->assertSame([], $this->door($invoice, ['amount' => 20, 'basis' => CustomerCreditNote::RETURN, 'order_id' => $plain->id]));
        $this->assertNull(BilledOrderCancel::refusal($boutique->fresh()), 'طريقُ القطعة باقٍ');
    }

    /* ═══ ٢ب · ما يدخل السقفَ كما يُعامَل اليوم: خصمُ الطلب، وأجرةُ التوصيل، والضريبة ═══ */

    /** بيعٌ آجلٌ بكوبون (10%) وأجرة توصيل — حقيبتان (100.000) ووردتان (20.000) */
    private function saleWith(array $extra): Order
    {
        Coupon::firstOrCreate(['business_id' => $this->shop->id, 'code' => 'TEN'], ['type' => 'نسبة', 'value' => 10, 'active' => true]);
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', $extra + [
            'items' => [['id' => $this->bag->id, 'name' => $this->bag->name, 'qty' => 2, 'price' => 50.0], ['id' => $this->rose->id, 'name' => $this->rose->name, 'qty' => 2, 'price' => 10.0]],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id, 'client_uuid' => uniqid('d', true), 'coupon_code' => 'TEN',
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    /**
     * خصمُ الطلب: ورقةُ الطلب الواحد توزّعه على بنودها (`fromOrder`) — الحقيبتان 90.000 والورد 18.000 من 108.000؛
     * وورقةُ الشهر تكتب بنودَها بلا خصم وخصمَ الطلب في رأسها (`consolidate`) — فيُوزَّع بالنسبة نفسِها. والسقفُ واحد: 18.000.
     */
    public function test_an_order_discount_is_shared_by_the_lines_on_a_single_order_invoice_and_on_a_monthly_one(): void
    {
        $this->linesOn();
        foreach (['single' => false, 'monthly' => true] as $why => $monthly) {
            $this->hotel->forceFill(['monthly_billing' => $monthly])->save();
            $order = $this->saleWith([]);
            $this->assertSame(12.0, round((float) $order->discount, 3));
            $invoice = $monthly
                ? CustomerInvoices::issue(CustomerInvoices::consolidate($this->hotel, [$order->id], [], $this->owner->id), $this->owner->id)->fresh()
                : CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
            $this->assertSame(108.0, round((float) $invoice->total, 3), $why);
            $this->assertSame(90.0, BoutiqueAmountCap::held($invoice)[0], 'حصّةُ الحقيبتين بعد الخصم — '.$why);

            $path = BoutiquePartialReturns::returnableByLines($invoice) ? self::PATH_ORDER : 'ألغِ طلب قطعة البوتيك فيُسأل عن كل قطعة';
            $expected = BoutiquePartialReturns::returnableByLines($invoice) ? self::cap(90, 18, $path) : self::ORDER_OFF;
            $this->assertRefusedAndStill(fn () => $this->door($invoice, ['amount' => 18.001, 'basis' => CustomerCreditNote::DISCOUNT]), $expected, $invoice, $why);
            if (BoutiquePartialReturns::returnableByLines($invoice)) {
                $this->assertSame([], $this->door($invoice, ['amount' => 18, 'basis' => CustomerCreditNote::DISCOUNT]), $why);
            }
        }
    }

    /** وأجرةُ التوصيل في إجماليّ الطلب لا في بنده: تُعامَل بقيةً عاديّة (ليست ثمنَ قطعة) — 113.000 − 90.000 = 23.000 */
    public function test_a_delivery_fee_is_normal_room(): void
    {
        $this->linesOn();
        $invoice = CustomerInvoices::issue(CustomerInvoices::fromOrder($this->saleWith(['delivery_fee' => 5]), [], $this->owner->id), $this->owner->id)->fresh();
        $this->assertSame(113.0, round((float) $invoice->total, 3));
        $this->assertRefusedAndStill(fn () => $this->door($invoice, ['amount' => 23.001, 'basis' => CustomerCreditNote::ERROR]), self::cap(90, 23, self::PATH_ORDER), $invoice, 'التوصيل');
        $this->assertSame([], $this->door($invoice, ['amount' => 23, 'basis' => CustomerCreditNote::ERROR]));
    }

    /**
     * والضريبة: ثمنُ البند ما يدفعه العميل عنه بضريبته (`line_total`)، والإشعارُ والإجماليُّ بضريبتهما — فالسقفُ بضريبته.
     * غيرُ شاملة 5%: الحقيبة 52.500 والورد 21.000 (73.500) ← السقف 21.000؛ وشاملة: 50.000 و20.000 ← 20.000. والإشعارُ يحمل ضريبتَه (م155).
     */
    public static function vatModes(): array
    {
        return ['exclusive' => ['exclusive', 52.5, 21.0, 1.0], 'inclusive' => ['inclusive', 50.0, 20.0, 0.952]];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('vatModes')]
    public function test_vat_is_inside_both_the_piece_and_the_room(string $mode, float $held, float $room, float $tax): void
    {
        Setting::where('business_id', $this->shop->id)->where('key', 'vat_enabled')->update(['value' => '1']);
        foreach (['vat_rate' => '5', 'tax_mode' => $mode] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->turnOnPolicy($this->shop->id, BoutiqueSwitches::INVOICE_DUES);
        $invoice = $this->direct([[$this->bag, 1], [$this->rose, 2]]);
        $this->assertSame(round($held + $room, 3), round((float) $invoice->total, 3));
        $this->assertSame($held, BoutiqueAmountCap::held($invoice)[0]);

        $this->assertRefusedAndStill(fn () => $this->door($invoice, ['amount' => $room + 0.001, 'basis' => CustomerCreditNote::DISCOUNT]), self::cap($held, $room, self::PATH_MANUAL), $invoice, $mode);
        $this->assertSame([], $this->door($invoice, ['amount' => $room, 'tax_amount' => $tax, 'basis' => CustomerCreditNote::DISCOUNT]), 'الإشعارُ بضريبته (م155)');
    }

    /**
     * M13: ورقةٌ قديمة لم تحفظ بنودُها `order_item_id`، وعليها خصمٌ قديمٌ لا يسمّي طلبًا: ينقص ما بقي على الفاتورة ولا ينقص
     * حدَّ الطلب العاديّ (#285) — فالقطعةُ تُحجز بقيمتها في الطلب (`orderItem->total`)، وإلّا مرّ إرجاعٌ يسمّي الطلبَ العاديّ فوق بقيته.
     */
    public function test_an_older_invoice_with_an_earlier_unnamed_discount_still_holds_the_piece_by_its_order_value(): void
    {
        $this->linesOn();
        $this->hotel->forceFill(['monthly_billing' => true])->save();
        $boutique = $this->sale([[$this->bag, 1], [$this->rose, 1]]);   // 60.000
        $plain = $this->sale([[$this->rose, 2]]);                       // 20.000
        $invoice = CustomerInvoices::issue(CustomerInvoices::consolidate($this->hotel, [$boutique->id, $plain->id], [], $this->owner->id), $this->owner->id)->fresh();
        // خصمٌ كُتب قبل هذا الحارس — يُكتب من الخدمة والسقفُ يسعه (80 − 50 = 30)
        $this->assertSame([], $this->service($invoice, 15, CustomerCreditNote::DISCOUNT));
        DB::table('customer_invoice_items')->where('customer_invoice_id', $invoice->id)->update(['order_item_id' => null]);
        $this->assertSame(50.0, BoutiqueAmountCap::held($invoice->fresh())[0], 'القطعةُ بقيمتها في الطلب');

        // 65.000 − 50.000 = 15.000 للطلب العاديّ — وحدُّه (#285) 20.000 لا يرى الخصمَ القديم
        $this->assertRefusedAndStill(fn () => $this->door($invoice, ['amount' => 20, 'basis' => CustomerCreditNote::RETURN, 'order_id' => $plain->id]),
            self::cap(50, 15, 'ألغِ طلب قطعة البوتيك فيُسأل عن كل قطعة'), $invoice, 'فوق بقية الطلب العاديّ');
        $this->assertSame([], $this->door($invoice, ['amount' => 15, 'basis' => CustomerCreditNote::RETURN, 'order_id' => $plain->id]));
    }

    /* ═══ ٣ · والمفاتيحُ مطفأة: طريقُ القطعة لا يُغلق — والبنودُ العاديّة لها طريق ═══ */

    public function test_with_every_key_off_a_note_naming_the_plain_order_passes_and_the_boutique_order_can_still_be_cancelled(): void
    {
        $this->assertFalse(InvoiceLoyalty::returnRulesOn($this->shop->id));
        // فوترةُ الشهر: بيعُ الصندوق الآجل لا يُفوتَر وحده، وورقةٌ واحدة تجمع طلبين (`PosController` ← `consolidate`)
        $this->hotel->forceFill(['monthly_billing' => true])->save();
        $boutique = $this->sale([[$this->bag, 1], [$this->rose, 1]]);   // 60.000
        $plain = $this->sale([[$this->rose, 2]]);                       // 20.000
        $invoice = CustomerInvoices::issue(CustomerInvoices::consolidate($this->hotel, [$boutique->id, $plain->id], [], $this->owner->id), $this->owner->id)->fresh();
        $this->assertSame(80.0, round((float) $invoice->total, 3));

        // خصمٌ لا يسمّي طلبًا، وإرجاعٌ يسمّي طلبَ القطعة: يُغلقان إلغاءَه فيُردّان
        $this->assertRefusedAndStill(fn () => $this->door($invoice, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT]), self::ORDER_OFF, $invoice, 'خصمٌ بلا طلب');
        $this->assertRefusedAndStill(fn () => $this->door($invoice, ['amount' => 5, 'basis' => CustomerCreditNote::RETURN, 'order_id' => $boutique->id]), self::ORDER_OFF, $invoice, 'إرجاعٌ يسمّي طلبَ القطعة');

        // وإرجاعٌ يسمّي الطلبَ العاديّ: يصدر، وإلغاءُ طلب القطعة يبقى مفتوحًا
        $this->assertSame([], $this->door($invoice, ['amount' => 20, 'basis' => CustomerCreditNote::RETURN, 'order_id' => $plain->id]));
        $this->assertNull(BilledOrderCancel::refusal($boutique->fresh()));

        // ثمّ يُلغى طلبُ القطعة (يُسأل عن حالها): عاد مستحقُّها والحقيبةُ إلى الرفّ — ولا قطعةَ حيّةً بعدها فلا سقف
        $bagLine = (int) $boutique->items()->where('product_id', $this->bag->id)->value('id');
        session()->forget('errors');
        $this->delete(route('admin.orders.destroy', $boutique->number), ['lines' => [$bagLine => ['sellable' => 1]]])->assertSessionHasNoErrors();
        $this->assertSame(OrderStatus::CANCELLED, $boutique->fresh()->status);
        $this->assertSame(0.0, (float) Boutiques::statement($this->shop->id, $this->lama->id, '2027-02')['quantity']);
        $this->assertSame(50, (int) BranchStock::where('product_id', $this->bag->id)->value('quantity'));
        $this->assertSame(0.0, round($invoice->fresh()->outstanding(), 3));

        // وما يبقى مع العميل يُباع من جديد: بيعٌ بلا قطعة ثمّ خصمٌ بمبلغ عليه كما في main
        $again = $this->billed([[$this->rose, 1]]);
        $this->assertSame([], $this->door($again, ['amount' => 2, 'basis' => CustomerCreditNote::DISCOUNT]));
    }

    /* ═══ ٤ · الاعتمادُ الثنائيّ: الطلبُ وتنفيذُه — وطلبٌ قديم ═══ */

    public function test_with_dual_approval_the_request_and_its_execution_both_hold_the_cap(): void
    {
        $this->linesOn();
        Setting::create(['business_id' => $this->shop->id, 'key' => FinancialCorrections::SETTING, 'value' => '1']);
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);

        // فوق السقف: لا يُكتب طلب — من الشاشة ومن الخدمة
        $this->assertRefusedAndStill(fn () => $this->door($invoice, ['amount' => 20.001, 'basis' => CustomerCreditNote::DISCOUNT]), self::cap(100, 20, self::PATH_ORDER), $invoice, 'طلبٌ من الشاشة');
        $this->assertRefusedAndStill(function () use ($invoice) {
            try {
                FinancialCorrections::requestCreditNote($invoice->fresh(), ['amount' => 21, 'tax_amount' => 0, 'reason' => 'خصم', 'basis' => CustomerCreditNote::ERROR, 'token' => 'r-over'], $this->owner);
            } catch (RuntimeException $e) {
                return [$e->getMessage()];
            }

            return [];
        }, self::cap(100, 20, self::PATH_ORDER), $invoice, 'طلبٌ من الخدمة');

        // داخل السقف: يُكتب طلبٌ ويُنفَّذ باعتماده
        $this->assertSame([], $this->door($invoice, ['amount' => 20, 'basis' => CustomerCreditNote::DISCOUNT]));
        $row = FinancialCorrection::where('business_id', $this->shop->id)->sole();
        $this->assertSame(0, CustomerCreditNote::count());
        $this->assertSame([], $this->approveOrWhy($row));
        $this->assertSame(20.0, round((float) CustomerCreditNote::where('customer_invoice_id', $invoice->id)->sole()->amount, 3));
    }

    public function test_an_old_pending_request_over_the_cap_is_refused_when_approved_and_writes_nothing(): void
    {
        $this->linesOn();
        Setting::create(['business_id' => $this->shop->id, 'key' => FinancialCorrections::SETTING, 'value' => '1']);
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);

        // طلبٌ كُتب قبل هذا الحارس: يُكتب على فاتورةٍ بلا قطعة ثمّ يُنقل إليها ببصمتها — فالبابُ اليومَ لا يكتبه
        foreach ([CustomerCreditNote::DISCOUNT, CustomerCreditNote::ERROR] as $i => $basis) {
            $plain = $this->billed([[$this->rose, 6]]);
            $row = FinancialCorrections::requestCreditNote($plain->fresh(), ['amount' => 30, 'tax_amount' => 0, 'reason' => 'قديم', 'basis' => $basis, 'token' => 'old-'.$i], $this->owner);
            $row->forceFill(['customer_invoice_id' => $invoice->id, 'fingerprint' => FinancialCorrections::fingerprint($invoice->fresh())])->save();

            $this->assertRefusedAndStill(fn () => $this->approveOrWhy($row), 'لا يُنفَّذ طلبُ الإشعار هذا: '.self::cap(100, 20, self::PATH_ORDER), $invoice, 'طلبٌ قديم: '.$basis);
            $this->assertSame(FinancialCorrection::PENDING, $row->fresh()->status);
            FinancialCorrections::withdraw($row->fresh(), $this->owner);   // طلبٌ معلّقٌ واحد لكلّ فاتورة — يُسحب ليُجرَّب السببُ التالي
        }
    }

    /* ═══ ٥ · طلبٌ مزوَّر ═══ */

    public function test_a_forged_form_cannot_slip_an_amount_note_past_the_cap(): void
    {
        $this->linesOn();
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        $roseItem = (int) $invoice->items()->where('description', 'like', 'ورد%')->value('id');

        $forged = [
            'خصمٌ يحمل جوابَ قطع' => ['amount' => 30, 'basis' => CustomerCreditNote::DISCOUNT, 'pieces' => [$roseItem => ['quantity' => 2, 'sellable' => 2]]],
            'خصمٌ يسمّي طلبًا' => ['amount' => 30, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => Order::where('business_id', $this->shop->id)->value('id')],
            'إرجاعٌ يسمّي وردًا قطعةً' => ['amount' => 30, 'basis' => CustomerCreditNote::RETURN, 'pieces' => [$roseItem => ['quantity' => 2, 'sellable' => 2]]],
            'مصدرٌ غير يدويّ' => ['amount' => 30, 'basis' => CustomerCreditNote::ERROR, 'source' => CustomerInvoices::NOTE_ORDER_CANCELLED],
        ];
        foreach ($forged as $why => $form) {
            $before = $this->world($invoice);
            $this->assertNotSame([], $this->door($invoice, $form), $why);
            $this->assertSame($before, $this->world($invoice), 'تحرّك شيءٌ: '.$why);
        }
        $this->assertSame(0, CustomerCreditNote::count());
    }
}
