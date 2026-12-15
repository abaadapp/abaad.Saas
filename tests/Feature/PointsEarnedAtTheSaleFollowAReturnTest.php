<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use App\Support\BoutiqueSwitches;
use App\Support\InvoiceLoyalty;
use App\Support\BoutiquePartialReturns;
use App\Support\AccountingPolicies;
use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueReturnNetting;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerCreditNoteOrder;
use App\Models\CustomerInvoice;
use App\Models\FinancialCorrection;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\BilledOrderCancel;
use App\Support\BoutiqueReturns;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\FinancialCorrections;
use App\Support\Ledger;
use App\Support\Permissions;
use App\Support\Receivables;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use App\Models\CustomerPaymentLink;
use App\Models\PaymentGateway;
use App\Models\PointTransaction;
use App\Support\PaymentLinks;
use App\Support\Paymob\Amount;
use App\Support\Store\Paymob;
use Illuminate\Support\Facades\Http;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * نقاطُ الولاء المكتسَبةُ عند البيع تعود بنسبة ما رُدّ (مبدأُ المالك).
 *
 *   - فاتورةٌ من طلب: النقاطُ اكتُسبت عند البيع (`orders.points_earned`) — يُعكس منها بنسبة ما رُدّ من قيمة الفاتورة،
 *     تراكميًّا: الإرجاعُ الأخيرُ يعكس الباقيَ بالضبط فيعكس الإرجاعُ الكاملُ كلَّ ما يُعكس، ولا نقطةَ تُعكس مرّتين.
 *   - فاتورةٌ مستقلّة: نقاطُها المكتسبةُ بسداد رابطٍ تتبع الصافيَ (#292) — لا يُكتب فوقها عكسٌ ثانٍ.
 *   - المصروفةُ (المستبدَلة) غيرُ المكتسَبة: لها قاعدتُها (#292) ولا تختلط.
 *   - رصيدٌ لا يكفي: يُعكس المتاحُ ويُسجَّل العجزُ ظاهرًا، ولا يُمنع الردّ ولا يُسالَب الرصيد (`EarnedPointsOnReturn::onShortfall`).
 *   - وكلُّه خلف سياسة قواعد نقاط الإرجاع (#292) التي تحكم نقاطَ الإرجاع كلَّها: مطفأةً لا يتحرّك شيء.
 */
class PointsEarnedAtTheSaleFollowAReturnTest extends TestCase
{
    use RefreshDatabase;
    use TurnsOnAccountingPolicies;

    private const REF = 'اتفاقية لمى 2027 — البند 7';

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Customer $hotel;

    private Boutique $lama;

    private Product $bag;

    private Product $rose;

    private Product $silver;

    private Product $bouquet;

    /** حقيبةُ المتجر بسعر حقيبة لمى (٥٠) بلا بوتيك — لإرجاع المبلغ وحده: فاتورةٌ عليها قطعةُ بوتيك لا يُرجَع منها مبلغٌ وحده (قرار المالك 2026-12-08) */
    private Product $tote;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create([
            'name' => 'متجر القطع', 'type' => 'محل ورد', 'status' => 'نشط',
            'boutiques_enabled' => true, 'boutique_components_enabled' => true,
        ]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1', 'loyalty_enabled' => '1', 'loyalty_earn_rate' => '5'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'pieces@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111111', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);
        PaymentGateway::create([
            'business_id' => $this->shop->id, 'provider' => PaymentGateway::PAYMOB, 'active' => true,
            'public_key' => 'pk', 'secret_key' => 'sk', 'hmac_secret' => 'hmac-bq',
            'card_integration_id' => '111', 'omannet_integration_id' => '222', 'apple_pay_integration_id' => '333',
            'api_key' => 'api', 'mode' => PaymentGateway::LIVE,
        ]);
        Http::fake([
            'oman.paymob.com/api/auth/tokens' => Http::response(['token' => 'tok']),
            'oman.paymob.com/api/ecommerce/payment-links' => Http::response([
                'id' => 580091, 'amount_cents' => 0, 'shorten_url' => 'https://paymob.link/bq',
                'client_url' => 'https://oman.paymob.com/bq', 'created_at' => '2027-02-10T10:00:00',
                'expires_at' => '2027-02-17T23:59:00', 'state' => 'created', 'order' => 716057600,
            ]),
        ]);

        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->bag = $this->product('حقيبة لمى', 50, 0, $this->lama->id);
        $this->rose = $this->product('ورد', 10, 2);
        $this->silver = $this->product('قطعة فضّة', 7, 3, $this->lama->id);
        $this->bouquet = $this->product('باقة الفضّة', 20, 0);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bouquet->id, 'component_product_id' => $this->silver->id, 'quantity' => 1, 'wastage_percent' => 0]);
        // بعد ما سبق: لا يتغيّر رقمُ صنفٍ قائم
        $this->tote = $this->product('حقيبة المتجر', 50, 0);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══ أدوات ═══ */

    private function product(string $name, float $price, float $cost, ?int $boutique = null): Product
    {
        $p = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => $cost,
            'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $p->id, 'quantity' => 50]);

        return $p;
    }

    private function on(): void
    {
        // إرجاعُ القطع وخصمُ ما لم تحمله ورقةٌ، والإرجاعُ بالبنود (#292) الذي يمرّان به — ثلاثُ سياساتٍ مستقلّة، مطفأةٌ افتراضًا
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING);
    }

    /** بيعٌ آجلٌ للفندق من الصندوق — ثمّ فاتورةُ عميلٍ صادرةٌ عنه */
    private function billed(array $lines): CustomerInvoice
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => array_map(fn ($l) => ['id' => $l[0]->id, 'name' => $l[0]->name, 'qty' => $l[1], 'price' => (float) $l[0]->price], $lines),
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id, 'client_uuid' => uniqid('p', true),
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        return CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
    }

    private function key(CustomerInvoice $invoice, string $starts): string
    {
        return (string) collect(CustomerInvoiceEdits::state($invoice->fresh())['lines'])
            ->first(fn ($l) => str_starts_with((string) $l['description'], $starts) && $l['parent_key'] === null)['key'];
    }

    private function giveBack(CustomerInvoice $invoice, string $key, float $qty, array $pieces, ?string $token = null)
    {
        return $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'أعاد الفندق قطعة', 'basis' => CustomerCreditNote::RETURN, 'token' => $token ?? 'bp-'.(++$this->n),
            'lines' => [['key' => $key, 'quantity' => $qty, 'pieces' => $pieces]],
        ]);
    }

    /** ورقةُ فبراير للمى — تُصدَر ثمّ تُسدَّد إن طُلب */
    private function sheet(bool $paid): BoutiqueSettlement
    {
        Carbon::setTestNow('2027-03-02 09:00:00');
        $this->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02'])->assertSessionHasNoErrors();
        $sheet = BoutiqueSettlement::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        if ($paid) {
            Carbon::setTestNow('2027-03-05 11:00:00');
            $this->post(route('admin.finance.banks.store'), ['bank_name' => 'بنك مسقط', 'opening_balance' => 1000, 'opening_date' => '2027-01-01'])->assertSessionHasNoErrors();
            $this->post(route('admin.expenses.paid', $sheet->expense_id), ['method' => 'تحويل بنكي'])->assertSessionHasNoErrors();
        }
        Carbon::setTestNow('2027-03-10 12:00:00');

        return $sheet->fresh();
    }

    private function shelf(Product $p): int
    {
        return (int) BranchStock::where('branch_id', $this->branch->id)->where('product_id', $p->id)->value('quantity');
    }

    private function balance(string $key): float
    {
        return Ledger::balance($this->shop->id, $key);
    }


    private int $tx = 0;

    private int $providerOrder = 716100000;

    private function setting(string $key, string $value): void
    {
        Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => $key], ['value' => $value]);
    }

    /** بيعٌ بضريبةٍ مشغّلة — شاملةً أو مضافة */
    private function vat(string $mode): void
    {
        $this->setting('vat_enabled', '1');
        $this->setting('vat_rate', '5');
        $this->setting('tax_mode', $mode);
    }

    /** يُسدَّد برابط Paymob حقيقيّ المسار: إنشاؤه ثمّ إشعارُه الموقَّع */
    private function payByLink(CustomerInvoice $invoice): void
    {
        $link = PaymentLinks::create($this->shop->id, $this->hotel, $invoice->fresh(), null, null, $this->owner->id);
        $link->forceFill(['provider_order_id' => (string) (++$this->providerOrder)])->save();
        $obj = [
            'amount_cents' => Amount::toMinor((float) $link->amount, (string) $link->currency),
            'created_at' => '2027-02-10T10:05:00.000000', 'currency' => $link->currency,
            'error_occured' => false, 'has_parent_transaction' => false, 'id' => ++$this->tx,
            'integration_id' => 111, 'is_3d_secure' => true, 'is_auth' => false, 'is_capture' => false,
            'is_refunded' => false, 'is_standalone_payment' => true, 'is_voided' => false,
            'order' => ['id' => (int) $link->provider_order_id, 'merchant_order_id' => null],
            'owner' => 1, 'pending' => false,
            'source_data' => ['pan' => '2346', 'sub_type' => 'MasterCard', 'type' => 'card'],
            'success' => true, 'is_live' => true,
        ];
        $this->postJson('/webhooks/paymob?hmac='.Paymob::signature($obj, 'hmac-bq'), ['type' => 'TRANSACTION', 'obj' => $obj])->assertOk();
        $this->assertSame(CustomerPaymentLink::PAID, $link->fresh()->status);
    }

    /** ما حرّكه إشعارُ الإرجاع في نقاط الفاتورة: المكتسَبُ المسحوب بالصافي، والمستبدَلُ العائد */
    private function moves(CustomerInvoice $invoice): array
    {
        $sum = fn (string $like) => (int) PointTransaction::where('customer_invoice_id', $invoice->id)->where('source_key', 'like', $like)->sum('points');

        return ['earned' => $sum('link:%'), 'net' => $sum('cinv:'.$invoice->id.':net:%'), 'returned' => $sum('cinv:'.$invoice->id.':redeem:%')];
    }

    /* ═══ أدوات ═══ */

    /** فاتورةٌ من طلب بيعٍ آجل: حقيبتان (١٠٠) وورد اثنان (٢٠) = ١٢٠ — اكتُسبت ٦٠٠ نقطة عند البيع */
    private function sold(?Product $bag = null): CustomerInvoice
    {
        // حقيبتان بخمسين — حقيبةُ لمى (قطعةُ بوتيك) ما لم تُسمَّ غيرُها
        $invoice = $this->billed([[$bag ?? $this->bag, 2], [$this->rose, 2]]);
        $this->assertSame(600, (int) $this->hotel->fresh()->points, 'نقاطُ البيع: ١٢٠ × ٥');

        return $invoice;
    }

    /** إشعارُ إرجاعٍ بمبلغٍ على ورقةٍ لا أثرَ لها في النقاط المصروفة */
    private function returnAmount(CustomerInvoice $invoice, float $amount, ?string $token = null)
    {
        return $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'عادت بضاعة', 'basis' => CustomerCreditNote::RETURN, 'token' => $token ?? 'pe-'.(++$this->n), 'amount' => $amount, 'tax_amount' => 0,
        ]);
    }

    private function points(): int
    {
        return (int) $this->hotel->fresh()->points;
    }

    private function reversedByReturns(CustomerInvoice $invoice): int
    {
        return (int) PointTransaction::where('customer_invoice_id', $invoice->id)->where('source_key', 'like', 'cinv:'.$invoice->id.':earned:%')->sum('points');
    }

    private function assertBalanceIsItsMoves(): void
    {
        $this->assertSame((int) Customer::where('business_id', $this->shop->id)->sum('points'), (int) PointTransaction::where('business_id', $this->shop->id)->sum('points'));
        $this->assertGreaterThanOrEqual(0, $this->points());
    }

    public function test_a_partial_return_reverses_the_earned_points_in_proportion_to_what_came_back(): void
    {
        $this->on();
        $invoice = $this->sold($this->tote);

        // خمسون من مئةٍ وعشرين: يبقى ⌊٦٠٠ × ٧٠ ÷ ١٢٠⌋ = ٣٥٠ فيُعكس ٢٥٠
        $this->returnAmount($invoice, 50)->assertSessionHasNoErrors();

        $this->assertSame(350, $this->points());
        $this->assertSame(CustomerCreditNote::POINTS_EARNED, CustomerCreditNote::sole()->points_rule);
        $this->assertSame(-250, $this->reversedByReturns($invoice));
        $this->assertBalanceIsItsMoves();
    }

    public function test_several_returns_reverse_each_its_part_and_the_last_one_exactly_the_remainder(): void
    {
        $this->on();
        // سبعةَ عشرَ ريالًا ونقاطُها خمسٌ وثمانون: ٥ ثمّ ٥ ثمّ ٧ — لا يتجمّع التقريب
        $invoice = $this->billed([[$this->rose, 1], [$this->product('ورد ٢', 7, 1), 1]]);
        $this->assertSame(85, $this->points());

        // ٥ من ١٧: يبقى ⌊٨٥ × ١٢ ÷ ١٧⌋ = ٦٠ فيُعكس ٢٥؛ ثمّ ٥ أخرى: يبقى ٣٥ فيُعكس ٢٥؛ ثمّ الباقي ٧: ٣٥ بالضبط
        $this->returnAmount($invoice, 5)->assertSessionHasNoErrors();
        $this->assertSame([-25, 60], [$this->reversedByReturns($invoice), $this->points()]);
        $this->returnAmount($invoice, 5)->assertSessionHasNoErrors();
        $this->assertSame([-50, 35], [$this->reversedByReturns($invoice), $this->points()]);
        $this->returnAmount($invoice, 7)->assertSessionHasNoErrors();

        // الإرجاعُ الكاملُ عكس كلَّ ما يُعكس: صفرٌ بالضبط
        $this->assertSame([-85, 0], [$this->reversedByReturns($invoice), $this->points()]);
        $this->assertBalanceIsItsMoves();
    }

    public function test_the_same_note_never_reverses_twice(): void
    {
        $this->on();
        $invoice = $this->sold($this->tote);
        $this->returnAmount($invoice, 50, 'once')->assertSessionHasNoErrors();
        $this->returnAmount($invoice, 50, 'once');
        $this->assertSame(1, CustomerCreditNote::count());
        $this->assertSame(350, $this->points());

        // وإعادةُ تشغيل العكس نفسِه على الإشعار نفسِه لا تكتب شيئًا
        $note = CustomerCreditNote::sole();
        \App\Support\EarnedPointsOnReturn::reverse($invoice->fresh(), $note, $this->owner->id);
        $this->assertSame([350, 1], [$this->points(), PointTransaction::where('source_key', 'like', 'cinv:%:earned:%')->count()]);
    }

    public function test_rounding_never_reverses_more_than_was_earned_and_the_full_return_ends_at_exactly_zero(): void
    {
        $this->on();
        // ٣٫٣٣٣ ريال: اكتُسبت ⌊١٦٫٦٦٥⌋ = ١٦ نقطة
        $odd = $this->product('ورد ٣', 3.333, 1);
        $invoice = $this->billed([[$odd, 1]]);
        $this->assertSame(16, $this->points());

        // ١٫٥ من ٣٫٣٣٣: يبقى ⌊١٦ × ١٫٨٣٣ ÷ ٣٫٣٣٣⌋ = ٨ فيُعكس ٨ (لا ٩ بالتقريب إلى الأقرب)
        $this->returnAmount($invoice, 1.5)->assertSessionHasNoErrors();
        $this->assertSame([-8, 8], [$this->reversedByReturns($invoice), $this->points()]);

        // والباقي ١٫٨٣٣: يعكس ما بقي بالضبط — المجموعُ ١٦ لا ١٧
        $this->returnAmount($invoice, 1.833)->assertSessionHasNoErrors();
        $this->assertSame([-16, 0], [$this->reversedByReturns($invoice), $this->points()]);
        $this->assertSame(0, PointTransaction::where('source_key', 'like', '%:short')->count(), 'طُلب أكثرُ ممّا اكتُسب فسُجّل عجزٌ لا وجودَ له');
        $this->assertBalanceIsItsMoves();
    }

    public function test_a_discount_note_does_not_reverse_earned_points_only_a_return_does(): void
    {
        $this->on();
        $invoice = $this->sold();

        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['reason' => 'خصم', 'basis' => CustomerCreditNote::DISCOUNT, 'token' => 'disc', 'amount' => 20, 'tax_amount' => 0])->assertSessionHasNoErrors();

        $this->assertSame(600, $this->points());
    }

    public function test_a_mixed_return_of_a_boutique_piece_and_a_line_reverses_by_its_whole_value(): void
    {
        $this->on();
        $invoice = $this->sold();

        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'أعاد الفندق', 'basis' => CustomerCreditNote::RETURN, 'token' => 'mix-1',
            'lines' => [
                ['key' => $this->key($invoice, 'حقيبة'), 'quantity' => 1, 'pieces' => [['due' => null, 'back' => 1]]],
                ['key' => $this->key($invoice, 'ورد'), 'quantity' => 1],
            ],
        ])->assertSessionHasNoErrors();

        // ٦٠ من ١٢٠: يبقى نصفُ النقاط
        $this->assertSame([60.0, 300], [round((float) CustomerCreditNote::sole()->amount, 3), $this->points()]);
        $this->assertBalanceIsItsMoves();
    }

    public function test_with_the_return_rules_off_nothing_moves_as_before(): void
    {
        $invoice = $this->sold($this->tote);

        $this->returnAmount($invoice, 50)->assertSessionHasNoErrors();

        $this->assertSame(600, $this->points());
        $this->assertSame(0, PointTransaction::where('source_key', 'like', 'cinv:%:earned:%')->count());
    }

    public function test_a_customer_who_already_spent_the_points_loses_what_is_left_and_the_refund_still_goes_through(): void
    {
        $this->on();
        $invoice = $this->sold($this->tote);
        // أنفق العميلُ ما اكتسب إلّا مئة
        Customer::whereKey($this->hotel->id)->update(['points' => 100]);

        $this->returnAmount($invoice, 50)->assertSessionHasNoErrors();

        // الإشعارُ صدر، والمتاحُ عُكس بلا رصيدٍ سالب، والعجزُ (٢٥٠ − ١٠٠ = ١٥٠) مكتوبٌ ظاهرًا
        $this->assertSame(1, CustomerCreditNote::count());
        $this->assertSame(0, $this->points());
        $this->assertSame(-100, $this->reversedByReturns($invoice));
        $short = PointTransaction::where('source_key', 'like', 'cinv:'.$invoice->id.':earned:%:short')->sole();
        $this->assertSame(0, (int) $short->points);
        $this->assertStringContainsString('150', (string) $short->note);
        $this->assertTrue(\App\Models\ActivityLog::where('description', 'like', '%150%')->exists(), 'العجزُ لم يُكتب في سجلّ النشاط');

        // والعجزُ لا يُطلب من جديد مع نقاطٍ تُكتسب بعدُ، فلا يُعكس مرّتين
        Customer::whereKey($this->hotel->id)->update(['points' => 500]);
        $this->returnAmount($invoice, 10)->assertSessionHasNoErrors();
        // ١٠ من ١٢٠ بعد ٥٠: ⌊٦٠٠×٦٠÷١٢٠⌋ = ٣٠٠ مقابل ٣٥٠ — خمسون فقط
        $this->assertSame(450, $this->points());
    }

    /* ═══ فاتورةٌ مستقلّة: نقاطُها بالرابط تتبع الصافي، ولا يُكتب عكسٌ ثانٍ ═══ */

    public function test_a_standalone_invoice_keeps_its_own_rule_and_gets_no_second_reversal(): void
    {
        $this->on();
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->hotel, ['redeem_points' => 0], [
            ['description' => 'أ', 'quantity' => 6, 'unit_price' => 10],
            ['description' => 'ب', 'quantity' => 4, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id)->fresh();
        $this->payByLink($invoice);
        $this->assertSame(500, $this->points());
        $key = $this->key($invoice, 'أ');

        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'عادت', 'basis' => CustomerCreditNote::RETURN, 'token' => 'sa-1', 'lines' => [['key' => $key, 'quantity' => 3]],
        ])->assertSessionHasNoErrors();

        // نصفُ «أ» = ٣٠ من ١٠٠: يبقى ⌊٥٠٠ × ٧٠ ÷ ١٠٠⌋ = ٣٥٠ — مرّةً واحدة، بحركة الصافي لا بحركة العكس
        $this->assertSame(350, $this->points());
        $this->assertSame(0, $this->reversedByReturns($invoice));
        $this->assertSame(-150, $this->moves($invoice)['net']);
        $this->assertBalanceIsItsMoves();
    }

    public function test_spent_points_come_back_by_their_own_rule_and_earned_ones_go_by_theirs_without_mixing(): void
    {
        $this->on();
        Customer::whereKey($this->hotel->id)->update(['points' => 1000]);
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->hotel, ['redeem_points' => 1000], [
            ['description' => 'أ', 'quantity' => 6, 'unit_price' => 10],
            ['description' => 'ب', 'quantity' => 4, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id)->fresh();
        $this->payByLink($invoice);

        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'عادت', 'basis' => CustomerCreditNote::RETURN, 'token' => 'sp-1', 'lines' => [['key' => $this->key($invoice, 'أ'), 'quantity' => 3]],
        ])->assertSessionHasNoErrors();

        $moves = $this->moves($invoice);
        $this->assertGreaterThan(0, $moves['returned'], 'لم تعد المستبدَلةُ');
        $this->assertLessThan(0, $moves['net'], 'لم تُسحب المكتسَبة');
        $this->assertSame(0, $this->reversedByReturns($invoice), 'اختلطت الحركتان');
    }
}
