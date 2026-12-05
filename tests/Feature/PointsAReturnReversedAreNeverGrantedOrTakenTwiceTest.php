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
use App\Support\EarnedPointsOnReturn;
use App\Support\OrderCorrection;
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
 * ما عكسه الإرجاعُ من نقاط البيع لا يُمنح ثانيةً ولا يُسحب مرّتين — بتصحيح الطلب ولا بإلغائه.
 *
 * لكلّ طلبٍ يُعرف: ما اكتُسب أصلًا، وما عُكس فعلًا، وما عُجز عن عكسه (أنفقه العميل)، وما بقي (`EarnedPointsOnReturn::ledger`).
 * وتصحيحُ الطلب (`OrderCorrection::syncLoyalty`) يحسب ما يبقى للعميل بنسبة ما لم يُرَدّ من قيمة الطلب، ويقارنه بما
 * يُمسكه الآن (المكتسَبُ − المعكوس) — فلا يعود عكسٌ سبق، ولا يُعكس ما عُكس.
 */
class PointsAReturnReversedAreNeverGrantedOrTakenTwiceTest extends TestCase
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

    private function sold(): CustomerInvoice
    {
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        $this->assertSame(600, (int) $this->hotel->fresh()->points);

        return $invoice;
    }

    private function returnAmount(CustomerInvoice $invoice, float $amount, ?string $token = null)
    {
        return $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'عادت بضاعة', 'basis' => CustomerCreditNote::RETURN, 'token' => $token ?? 'pr-'.(++$this->n), 'amount' => $amount, 'tax_amount' => 0,
        ]);
    }

    private function order(): Order
    {
        return Order::where('business_id', $this->shop->id)->orderBy('id')->firstOrFail();
    }

    private function points(): int
    {
        return (int) $this->hotel->fresh()->points;
    }

    /** تصحيحُ كمّيّة الحقيبة — يمرّ بـ`syncLoyalty` */
    private function bagQty(int $qty): void
    {
        $order = $this->order()->load('items');
        try {
            OrderCorrection::setQuantity($order, $order->items->first(), $qty, 'تصحيح كمية');
        } catch (\RuntimeException $e) {
            // ضغطةٌ ثانيةٌ بالكمّيّة نفسِها: تُردّ بلا أثر
            $this->assertSame(__('لم تتغيّر الكمية.'), $e->getMessage());
        }
    }

    public function test_the_ledger_tells_original_reversed_shortfall_and_remaining_per_order(): void
    {
        $this->on();
        $invoice = $this->sold();
        $this->returnAmount($invoice, 30)->assertSessionHasNoErrors();
        $this->returnAmount($invoice, 20)->assertSessionHasNoErrors();

        // ٣٠ ثمّ ٢٠ من ١٢٠: يبقى ٤٥٠ ثمّ ٣٥٠ فيُعكس ١٥٠ ثمّ ١٠٠
        $this->assertSame(['original' => 600, 'earned' => 600, 'reversed' => 250, 'shortfall' => 0, 'remaining' => 350], EarnedPointsOnReturn::ledger($this->order()));
        $this->assertSame(350, $this->points());
    }

    public function test_a_shortfall_is_counted_as_reversed_due_and_never_asked_again(): void
    {
        $this->on();
        $invoice = $this->sold();
        Customer::whereKey($this->hotel->id)->update(['points' => 100]);

        $this->returnAmount($invoice, 50)->assertSessionHasNoErrors();

        $this->assertSame(['original' => 600, 'earned' => 600, 'reversed' => 100, 'shortfall' => 150, 'remaining' => 350], EarnedPointsOnReturn::ledger($this->order()));
        $this->assertSame(0, $this->points());
    }

    public function test_a_correction_after_returns_follows_the_share_not_returned_and_is_idempotent(): void
    {
        $this->on();
        $invoice = $this->sold();
        $this->returnAmount($invoice, 50)->assertSessionHasNoErrors();
        $this->assertSame(350, $this->points());

        // ٧٠ بعد أن كانت ١٢٠ (بقي منها ٢٠ لم يُرَدّ): ⌊٣٥٠ × ٢٠ ÷ ٧٠⌋ = ١٠٠ — فيُسحب ٢٥٠
        $this->bagQty(1);
        $this->assertSame(100, $this->points());
        // وإعادةُ الضغط نفسِها لا تغيّر شيئًا
        $this->bagQty(1);
        $this->assertSame(100, $this->points());
        // ثمّ تُرفع إلى ثلاث: ١٧٠ — يبقى ⌊٨٥٠ × ١٢٠ ÷ ١٧٠⌋ = ٦٠٠
        $this->bagQty(3);
        $this->assertSame(600, $this->points());
        $this->bagQty(3);
        $this->assertSame(600, $this->points());
        $this->assertSame(250, EarnedPointsOnReturn::ledger($this->order())['reversed']);
    }

    public function test_a_change_of_the_earning_rate_never_grants_points_for_the_returned_part(): void
    {
        $this->on();
        $invoice = $this->sold();
        $this->returnAmount($invoice, 50)->assertSessionHasNoErrors();
        Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => 'loyalty_earn_rate'], ['value' => '6']);

        // ٧٠ بمعدّل ٦ = ٤٢٠ نقطة؛ يبقى منها بنسبة ٢٠ من ٧٠: ⌊٤٢٠ × ٢٠ ÷ ٧٠⌋ = ١٢٠ — لا ١٧٠ (التي تُمنح لو قورن بالمكتسَب كاملًا)
        $this->bagQty(1);

        $this->assertSame(120, $this->points());
    }

    public function test_after_a_full_return_a_correction_earns_only_for_the_value_not_returned(): void
    {
        $this->on();
        $invoice = $this->sold();
        $this->returnAmount($invoice, 120)->assertSessionHasNoErrors();
        $this->assertSame(0, $this->points());
        $this->assertSame(600, EarnedPointsOnReturn::ledger($this->order())['reversed']);

        // ١٧٠ منها ١٢٠ مرتجعة: ⌊٨٥٠ × ٥٠ ÷ ١٧٠⌋ = ٢٥٠ لا ٨٥٠
        $this->bagQty(3);

        $this->assertSame(250, $this->points());
    }

    public function test_a_shortfall_then_a_correction_does_not_regrant_what_was_never_held(): void
    {
        $this->on();
        $invoice = $this->sold();
        Customer::whereKey($this->hotel->id)->update(['points' => 100]);
        $this->returnAmount($invoice, 50)->assertSessionHasNoErrors();
        $this->assertSame(0, $this->points());

        // ويُصحَّح إلى ٧٠: المطلوبُ إمساكه ١٠٠ والمُمسَكُ ٣٥٠ (٦٠٠ − ٢٥٠) — لا يُسحب أكثرُ من رصيده (صفر)
        $this->bagQty(1);
        $this->assertSame(0, $this->points());
        // ثمّ تُرفع إلى ١٧٠: المطلوبُ ⌊٨٥٠ × ١٢٠ ÷ ١٧٠⌋ = ٦٠٠ والمُمسَكُ بحقّ ٣٥٠ (٦٠٠ − ٢٥٠ عُكست أو عُجز عنها) — فيُمنح ٢٥٠ لا ٥٠٠
        $this->bagQty(3);
        $this->assertSame(250, $this->points());
    }

    public function test_cancelling_after_a_return_takes_only_what_remains(): void
    {
        $this->on();
        $invoice = $this->sold();
        $this->returnAmount($invoice, 50)->assertSessionHasNoErrors();
        // نقاطٌ أخرى يملكها العميل من مشتريات أخرى — لا يجوز أن يمسّها الإلغاء
        Customer::whereKey($this->hotel->id)->increment('points', 1000);
        $this->assertSame(1350, $this->points());

        $reverse = new \ReflectionMethod(OrderCorrection::class, 'reverseLoyalty');
        $reverse->invoke(null, $this->order());

        // ما بقي من هذا الطلب ٣٥٠ فقط (٦٠٠ − ٢٥٠ عُكست بالإرجاع)
        $this->assertSame(1000, $this->points());
    }

    public function test_a_standalone_invoice_has_no_order_ledger_and_is_untouched(): void
    {
        $this->on();
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->hotel, [], [
            ['description' => 'أ', 'quantity' => 1, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id)->fresh();
        $before = $this->points();

        $this->returnAmount($invoice, 5)->assertSessionHasNoErrors();

        $this->assertSame($before, $this->points());
        $this->assertSame(0, PointTransaction::where('source_key', 'like', 'cinv:%:earned:%')->count());
    }

    /* ═══ تصحيحٌ يحتاج نقاطًا لم يعد العميل يملكها ═══ */

    public function test_a_correction_that_needs_points_the_customer_spent_records_the_shortfall_and_never_blocks(): void
    {
        $this->on();
        $this->sold();
        // أنفق العميل نقاطه إلّا مئة
        Customer::whereKey($this->hotel->id)->update(['points' => 100]);

        // ٧٠ بعد ١٢٠: يُطلب سحب ٢٥٠ وفي الرصيد مئة
        $this->bagQty(1);

        $this->assertSame(0, $this->points());
        $row = PointTransaction::where('source_key', 'like', 'order:%:correction-short:%')->sole();
        $this->assertSame([0, 150, $this->order()->id], [(int) $row->points, (int) $row->shortfall, (int) $row->order_id]);
        $this->assertSame(150, EarnedPointsOnReturn::correctionShortfallOf($this->order()));
        $this->assertTrue(\App\Models\ActivityLog::where('description', 'like', '%150%')->exists(), 'العجزُ لم يُكتب في سجلّ النشاط');
        $this->assertGreaterThanOrEqual(0, $this->points());
    }

    public function test_the_same_gap_is_recorded_once_even_if_the_sync_runs_again(): void
    {
        $this->on();
        $this->sold();
        Customer::whereKey($this->hotel->id)->update(['points' => 100]);
        $this->bagQty(1);

        $sync = new \ReflectionMethod(OrderCorrection::class, 'syncLoyalty');
        $sync->invoke(null, $this->order());
        $sync->invoke(null, $this->order());

        $this->assertSame(1, PointTransaction::where('source_key', 'like', 'order:%:correction-short:%')->count());
        $this->assertSame(0, $this->points());
    }

    public function test_a_correction_up_after_a_shortfall_grants_only_the_net_value_and_records_nothing(): void
    {
        $this->on();
        $this->sold();
        Customer::whereKey($this->hotel->id)->update(['points' => 100]);
        $this->bagQty(1);
        $this->assertSame(0, $this->points());

        // ١٧٠: القيمةُ الصافيةُ زادت ٥٠ عمّا كانت (١٢٠) = ٢٥٠ نقطة — لا ما لم يُسحب منه
        $this->bagQty(3);

        $this->assertSame(350, $this->points());
        $this->assertSame(1, PointTransaction::where('source_key', 'like', 'order:%:correction-short:%')->count());
    }

    public function test_with_the_return_rules_off_a_correction_behaves_as_before_and_records_nothing(): void
    {
        $this->sold();
        Customer::whereKey($this->hotel->id)->update(['points' => 100]);

        $this->bagQty(1);

        $this->assertSame(0, $this->points());
        $this->assertSame(0, PointTransaction::where('source_key', 'like', 'order:%:correction-short:%')->count());
    }

    public function test_a_return_shortfall_and_a_correction_shortfall_are_kept_apart(): void
    {
        $this->on();
        $invoice = $this->sold();
        Customer::whereKey($this->hotel->id)->update(['points' => 100]);
        $this->returnAmount($invoice, 50)->assertSessionHasNoErrors();
        $this->assertSame(0, $this->points());

        $this->bagQty(1);

        $ledger = EarnedPointsOnReturn::ledger($this->order());
        $this->assertSame([100, 150], [$ledger['reversed'], $ledger['shortfall']]);
        $this->assertSame(250, EarnedPointsOnReturn::correctionShortfallOf($this->order()));
    }

    public function test_a_multi_order_invoice_splits_each_return_across_its_orders_by_their_earned_share(): void
    {
        $this->on();
        $first = $this->sold();
        // طلبٌ ثانٍ (٥٠ = ٢٥٠ نقطة) يُضمّ إلى الفاتورة نفسها
        $second = $this->billed([[$this->bag, 1]]);
        $o2 = Order::where('business_id', $this->shop->id)->orderByDesc('id')->firstOrFail();
        \DB::table('customer_invoice_orders')->insert(['customer_invoice_id' => $first->id, 'order_id' => $o2->id]);
        \DB::table('customer_invoices')->where('id', $first->id)->update(['total' => 170]);
        $this->assertSame(850, $this->points());

        $note = CustomerCreditNote::create([
            'business_id' => $this->shop->id, 'customer_invoice_id' => $first->id, 'number' => 'CN-SPLIT-1', 'amount' => 85, 'tax_amount' => 0,
            'issued_at' => now()->toDateString(), 'reason' => 'نصف', 'source' => CustomerInvoices::NOTE_MANUAL, 'basis' => CustomerCreditNote::RETURN,
        ]);
        EarnedPointsOnReturn::reverse($first->fresh(), $note, $this->owner->id);

        // نصفُ ما اكتُسب في كلٍّ: ٣٠٠ و١٢٥
        $o1 = $this->order();
        $this->assertSame([300, 125], [EarnedPointsOnReturn::ledger($o1)['reversed'], EarnedPointsOnReturn::ledger($o2)['reversed']]);
        $this->assertSame(425, $this->points());
        // وإعادةُ العكس نفسِه لا تكتب شيئًا
        EarnedPointsOnReturn::reverse($first->fresh(), $note, $this->owner->id);
        $this->assertSame(425, $this->points());
    }
}
