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

class ABoutiquePieceReturnKeepsItsMoneyToTheBaisaTest extends TestCase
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

    /* ═══ الضريبة: إشعارُ الإرجاع وحصّةُ البوتيك والرفُّ بالبيسة ═══ */

    public function test_a_piece_back_with_vat_added_on_top_reverses_its_tax_and_nets_the_price_without_it(): void
    {
        $this->vat('exclusive');
        $this->on();
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        // مئةٌ للحقيبتين وعشرون للورد وخمسة بالمئة فوقها
        $this->assertSame([126.0, 6.0], [round((float) $invoice->total, 3), round((float) $invoice->tax_total, 3)]);
        [$payable, $shelf] = [$this->balance('tax_payable'), $this->shelf($this->bag)];

        $this->giveBack($invoice, $this->key($invoice, 'حقيبة'), 1, [['due' => null, 'back' => 1]])->assertSessionHasNoErrors();

        // المال: ثمنُ الحقيبة ٥٠ وضريبتُها ٢٫٥ — والإشعارُ ٥٢٫٥ وضريبتُه ٢٫٥، وتُعكس من الضريبة المستحقّة
        $note = CustomerCreditNote::sole();
        $this->assertSame([52.5, 2.5], [round((float) $note->amount, 3), round((float) $note->tax_amount, 3)]);
        $this->assertSame([50.0, 2.5, 52.5], [(float) $note->items[0]['taxable'], (float) $note->items[0]['tax'], (float) $note->items[0]['total']]);
        $this->assertEqualsWithDelta($payable - 2.5, $this->balance('tax_payable'), 0.0005);

        // والبوتيك: تُخصم من ورقتها القادمة بسعرها بلا الضريبة (٥٠) ونسبةِ ٢٠٪ — حصّتُها ٤٠ — وتدخل الرفَّ مرّةً
        $row = BoutiqueReturnNetting::sole();
        $this->assertSame([50.0, 20.0, 1], [(float) $row->gross, (float) $row->rate, (int) $row->quantity]);
        $this->assertEqualsWithDelta(40.0, (float) $row->gross * (1 - (float) $row->rate / 100), 0.0005);
        $this->assertSame($shelf + 1, $this->shelf($this->bag));
    }

    public function test_a_piece_back_with_vat_inside_the_price_reverses_the_tax_inside_it_to_the_baisa(): void
    {
        $this->vat('inclusive');
        $this->on();
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        // الأسعارُ شاملة: المجموعُ مئةٌ وعشرون، وضريبتُه ١٢٠ × ٥ ÷ ١٠٥
        $this->assertSame([120.0, 5.714], [round((float) $invoice->total, 3), round((float) $invoice->tax_total, 3)]);
        [$payable, $shelf] = [$this->balance('tax_payable'), $this->shelf($this->bag)];

        $this->giveBack($invoice, $this->key($invoice, 'حقيبة'), 1, [['due' => null, 'back' => 1]])->assertSessionHasNoErrors();

        // حقيبةٌ بخمسين شاملةً: ضريبتُها ٥٠ × ٥ ÷ ١٠٥ = ٢٫٣٨١ وما قبلها ٤٧٫٦١٩
        $note = CustomerCreditNote::sole();
        $this->assertSame([50.0, 2.381], [round((float) $note->amount, 3), round((float) $note->tax_amount, 3)]);
        $this->assertSame([47.619, 2.381, 50.0], [(float) $note->items[0]['taxable'], (float) $note->items[0]['tax'], (float) $note->items[0]['total']]);
        $this->assertEqualsWithDelta($payable - 2.381, $this->balance('tax_payable'), 0.0005);

        // وحصّةُ البوتيك من المبلغ الشاملِ كما بيع (عمولةُ ما قبل الضريبة مطفأةٌ افتراضًا) — ٥٠ بنسبة ٢٠٪
        $row = BoutiqueReturnNetting::sole();
        $this->assertSame([50.0, 20.0], [(float) $row->gross, (float) $row->rate]);
        $this->assertSame($shelf + 1, $this->shelf($this->bag));
    }

    /* ═══ النسبة: صفرٌ وغيرُ العشرين ═══ */

    /** @return array{0: CustomerCreditNote, 1: BoutiqueReturn, 2: float, 3: int} الإشعارُ والمرتجعُ وتغيّرُ المطالبة وتغيّرُ الرفّ */
    private function oneBagBackOnAPaidSheet(float $rate): array
    {
        $this->on();
        $this->lama->update(['commission_rate' => $rate, 'returns_terms' => BoutiqueReturns::TERMS_ALL, 'returns_terms_ref' => self::REF]);
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        $this->sheet(paid: true);
        [$claimed, $shelf] = [$this->balance('boutique_receivable'), $this->shelf($this->bag)];

        $this->giveBack($invoice, $this->key($invoice, 'حقيبة'), 1, [['due' => null, 'back' => 1]])->assertSessionHasNoErrors();

        return [CustomerCreditNote::sole(), BoutiqueReturn::sole(), round($this->balance('boutique_receivable') - $claimed, 3), $this->shelf($this->bag) - $shelf];
    }

    public function test_with_no_commission_the_whole_price_comes_back_from_the_boutique_and_the_piece_goes_on_the_shelf(): void
    {
        [$note, $ret, $claim, $shelf] = $this->oneBagBackOnAPaidSheet(0);

        $this->assertSame(50.0, round((float) $note->amount, 3));
        // لا عمولةَ تبقى للمتجر: المطالبةُ بالخمسين كلِّها، والرفُّ زاد قطعة
        $this->assertSame([50.0, BoutiqueReturn::CLAIM, 1], [round((float) $ret->amount, 3), $ret->status, (int) $ret->quantity]);
        $this->assertSame([50.0, 1], [$claim, $shelf]);
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced']);
    }

    public function test_with_a_commission_other_than_twenty_the_claim_follows_that_rate(): void
    {
        [$note, $ret, $claim, $shelf] = $this->oneBagBackOnAPaidSheet(15);

        $this->assertSame(50.0, round((float) $note->amount, 3));
        // ٥٠ − ١٥٪ = ٤٢٫٥
        $this->assertSame([42.5, BoutiqueReturn::CLAIM], [round((float) $ret->amount, 3), $ret->status]);
        $this->assertSame([42.5, 1], [$claim, $shelf]);
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced']);
    }

    public function test_before_its_sheet_the_netting_row_keeps_the_rate_the_piece_was_sold_with_even_at_zero(): void
    {
        $this->on();
        $this->lama->update(['commission_rate' => 0]);
        $invoice = $this->billed([[$this->bag, 2]]);
        // وتغييرُ النسبة بعد البيع لا يغيّر ما خُصم
        $this->lama->update(['commission_rate' => 30]);

        $this->giveBack($invoice, $this->key($invoice, 'حقيبة'), 1, [['due' => null, 'back' => 1]])->assertSessionHasNoErrors();

        $row = BoutiqueReturnNetting::sole();
        $this->assertSame([50.0, 0.0], [(float) $row->gross, (float) $row->rate]);
    }

    /* ═══ النقاط مع قطعة البوتيك في الإرجاع نفسه ═══ */

    /*
     * نقاطُ فاتورةٍ جاءت من طلبٍ اكتُسبت عند بيعه لا برابط: يعكس إرجاعُها بالبنود — بقطعة البوتيك والورد معًا — منها
     * بنسبة ما رُدّ من قيمتها (`EarnedPointsOnReturn`)، ولا تتحرّك حركاتُ الرابط (`followNet`). مفصَّلٌ في `PointsEarnedAtTheSaleFollowAReturnTest`.
     */
    public function test_a_mixed_return_on_an_order_invoice_reverses_its_sale_points_by_the_value_returned(): void
    {
        $this->on();
        $invoice = $this->billed([[$this->bag, 2], [$this->rose, 2]]);
        $this->payByLink($invoice);
        $this->assertSame(600, (int) $this->hotel->fresh()->points, 'نقاطُ البيع: ١٢٠ × ٥');
        $shelf = $this->shelf($this->bag);

        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'أعاد الفندق', 'basis' => CustomerCreditNote::RETURN, 'token' => 'mix-1',
            'lines' => [
                ['key' => $this->key($invoice, 'حقيبة'), 'quantity' => 1, 'pieces' => [['due' => null, 'back' => 1]]],
                ['key' => $this->key($invoice, 'ورد'), 'quantity' => 1],
            ],
        ])->assertSessionHasNoErrors();

        $note = CustomerCreditNote::sole();
        $this->assertSame([60.0, CustomerCreditNote::POINTS_BY_LINES], [round((float) $note->amount, 3), $note->points_rule]);
        $this->assertSame(['earned' => 0, 'net' => 0, 'returned' => 0], $this->moves($invoice));
        // ٦٠ من ١٢٠: يبقى نصفُ ما اكتُسب
        $this->assertSame(300, (int) $this->hotel->fresh()->points);
        $this->assertSame(300, (int) PointTransaction::where('business_id', $this->shop->id)->sum('points'));
        $this->assertSame($shelf + 1, $this->shelf($this->bag));
    }
}
