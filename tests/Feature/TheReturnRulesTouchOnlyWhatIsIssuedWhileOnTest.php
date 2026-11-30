<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerPaymentLink;
use App\Models\JournalEntry;
use App\Models\PaymentGateway;
use App\Models\PointTransaction;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use App\Support\PaymentLinks;
use App\Support\Paymob\Amount;
use App\Support\Receivables;
use App\Support\Store\Paymob;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/**
 * قواعدُ نقاط الإرجاع (#292) قبل تشغيلها وفي أثنائه وبعد إطفائها — على فاتورةٍ واحدة (الموجزان T وU §7).
 *
 * ═══ ما يُحرس ═══
 *
 *   - **قبل:** مطفأةٌ كما يومَ النشر — لا صفَّ لها. فالإرجاعُ بالبنود يُردّ ولا تعرضه الشاشة،
 *     والإشعارُ بمبلغٍ يعيد المستبدلةَ بنسبة مبلغه كما في main، ولا يمسّ المكتسَب.
 *   - **التبديلُ نفسُه لا يحرّك شيئًا:** لا نقطةَ ولا إشعارَ ولا قيد، ولا يشغّل سياسةً أخرى
 *     (تصحيحُ الفواتير يبقى مطفأً طوالَه).
 *   - **أثناء:** الإرجاعُ بالبنود يعيد حصّةَ بنوده، ويسحب من المكتسَب بقدر مبلغه وحده — لا بقدر
 *     ما سبقه بالقاعدة القديمة — والإشعارُ بمبلغٍ لا يحرّك نقطة. وكلٌّ يكتب قاعدتَه عليه.
 *   - **بعد الإطفاء:** ما صدر وهي مشغّلةٌ باقٍ كما صدر — مبلغُه وبنودُه وقاعدتُه وحركاتُه —
 *     ولا يُعكس ولا يُعاد احتسابُه. وما يصدر بعده يعود إلى قاعدة main.
 *
 * ═══ قاعدةُ main بعد الإطفاء تراكميّة ═══
 *
 * قاعدةُ main تعيد المستبدلةَ بنسبة مجموع مبالغ إشعارات الورقة كلِّها، ناقصًا ما أُعيد قبلُ.
 * فإشعارٌ بمبلغٍ صدر وهي مشغّلةٌ (ولم يحرّك نقطة) يدخل مبلغُه في نسبة أوّل إشعارٍ بعد الإطفاء.
 * لا يُمسّ صفٌّ قديم، ولا يتجاوز المُعاد ما صُرف — وهو سلوكُ main نفسُه حرفًا. وهذا ممّا يُعرض
 * على المحاسب قبل إتاحة السياسة.
 *
 * والأرقام: الولاءُ ٥ نقاطٍ لكلّ ريال، والاستبدالُ ١٠٠ نقطةٍ بريال. والفاتورة «أ» ٦ × ١٠ و«ب» ٤ × ١٠
 * = مئة، وخصمُ نقاطٍ بعشرة (١٠٠٠ نقطة) = تسعون، سُدّدت برابطٍ فكُسبت ٤٥٠.
 */
class TheReturnRulesTouchOnlyWhatIsIssuedWhileOnTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Customer $maryam;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-11-28 10:00:00');
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'ورود قبل وأثناء وبعد', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الفرع']);
        foreach (['vat_enabled' => '0', 'loyalty_enabled' => '1', 'loyalty_earn_rate' => '5'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@before-after.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->maryam = Customer::create([
            'business_id' => $this->shop->id, 'name' => 'مريم', 'phone' => '93456782', 'points' => 1000,
            'language' => 'ar', 'allow_credit_sales' => true,
        ]);

        PaymentGateway::create([
            'business_id' => $this->shop->id, 'provider' => PaymentGateway::PAYMOB, 'active' => true,
            'public_key' => 'pk', 'secret_key' => 'sk', 'hmac_secret' => 'hmac-ba',
            'card_integration_id' => '111', 'omannet_integration_id' => '222', 'apple_pay_integration_id' => '333',
            'api_key' => 'api', 'mode' => PaymentGateway::LIVE,
        ]);
        Http::fake([
            'oman.paymob.com/api/auth/tokens' => Http::response(['token' => 'tok']),
            'oman.paymob.com/api/ecommerce/payment-links' => Http::response([
                'id' => 580091, 'amount_cents' => 0, 'shorten_url' => 'https://paymob.link/ba',
                'client_url' => 'https://oman.paymob.com/ba', 'created_at' => '2026-11-28T10:00:00',
                'expires_at' => '2026-12-05T23:59:00', 'state' => 'created', 'order' => 616057601,
            ]),
        ]);

        $this->actingAs($this->owner);

        // أُتيحت قواعدُ نقاط الإرجاع وحدها — كما بعد اعتماد المحاسب — ولا صفَّ لها: مطفأةٌ كما يومَ النشر
        $registry = AccountingPolicies::registry();
        $registry[InvoiceLoyalty::RETURN_RULES]['available'] = true;
        AccountingPolicies::fake($registry);
    }

    protected function tearDown(): void
    {
        AccountingPolicies::fake(null);
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══ أدوات ═══ */

    private function hundredWithTen(): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->maryam, [
            'issued_at' => '2026-11-28', 'redeem_points' => 1000,
        ], [
            ['description' => 'أ', 'quantity' => 6, 'unit_price' => 10],
            ['description' => 'ب', 'quantity' => 4, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id)->fresh();
    }

    private function payByLink(CustomerInvoice $invoice): void
    {
        $link = PaymentLinks::create($this->shop->id, $this->maryam, $invoice->fresh(), null, null, $this->owner->id);
        $link->forceFill(['provider_order_id' => '616200001'])->save();
        $obj = [
            'amount_cents' => Amount::toMinor((float) $link->amount, (string) $link->currency),
            'created_at' => '2026-11-28T10:05:00.000000', 'currency' => $link->currency,
            'error_occured' => false, 'has_parent_transaction' => false, 'id' => 7200001,
            'integration_id' => 111, 'is_3d_secure' => true, 'is_auth' => false, 'is_capture' => false,
            'is_refunded' => false, 'is_standalone_payment' => true, 'is_voided' => false,
            'order' => ['id' => 616200001, 'merchant_order_id' => null],
            'owner' => 1, 'pending' => false,
            'source_data' => ['pan' => '2346', 'sub_type' => 'MasterCard', 'type' => 'card'],
            'success' => true, 'is_live' => true,
        ];
        $this->postJson('/webhooks/paymob?hmac='.Paymob::signature($obj, 'hmac-ba'), ['type' => 'TRANSACTION', 'obj' => $obj])->assertOk();
        $this->assertSame(CustomerPaymentLink::PAID, $link->fresh()->status);
    }

    /** صاحبُ النشاط يبدّلها من شاشتها — بالتأكيد الذي يسأله الخادم */
    private function policy(bool $on): void
    {
        $this->post(route('admin.settings.accountingPolicies.update'), [
            'key' => InvoiceLoyalty::RETURN_RULES, 'enabled' => $on ? 1 : 0, 'confirm' => 1,
        ])->assertSessionHasNoErrors();
        $this->assertSame($on, InvoiceLoyalty::returnRulesOn($this->shop->id));
    }

    private function discount(CustomerInvoice $invoice, float $amount)
    {
        return $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'amount' => $amount, 'tax_amount' => 0, 'reason' => 'خصم متفق عليه',
            'basis' => CustomerCreditNote::DISCOUNT, 'token' => 'ba-'.(++$this->n),
        ]);
    }

    private function returnByLines(CustomerInvoice $invoice, array $quantities)
    {
        $lines = CustomerInvoiceEdits::state($invoice->fresh())['lines'];

        return $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'أعادت العميلة بعض الورد', 'basis' => CustomerCreditNote::RETURN, 'token' => 'ba-'.(++$this->n),
            'lines' => collect($quantities)->map(fn ($q, $i) => ['key' => $lines[$i]['key'], 'quantity' => $q])->values()->all(),
        ]);
    }

    private function points(): int
    {
        return (int) $this->maryam->fresh()->points;
    }

    /** كلُّ ما يكتبه الولاءُ والإشعاراتُ والدفتر على المتجر — صفًّا صفًّا */
    private function books(): array
    {
        return [
            'points' => PointTransaction::where('business_id', $this->shop->id)->orderBy('id')->get(['id', 'points', 'source_key'])->toArray(),
            'balance' => $this->points(),
            'notes' => CustomerCreditNote::where('business_id', $this->shop->id)->orderBy('id')
                ->get(['id', 'number', 'amount', 'tax_amount', 'basis', 'points_rule', 'items'])->toArray(),
            'entries' => JournalEntry::where('business_id', $this->shop->id)->orderBy('id')->pluck('id')->all(),
        ];
    }

    private function offersLines(CustomerInvoice $invoice): bool
    {
        $offered = null;
        $this->get(route('admin.customerInvoices.show', $invoice->id))->assertOk()
            ->assertInertia(function (AssertableInertia $page) use (&$offered) {
                $offered = $page->toArray()['props']['invoice']['return_lines'] ?? null;
            });

        return $offered !== null;
    }

    private function assertBalancesAreTheirMoves(): void
    {
        $this->assertSame(
            (int) Customer::where('business_id', $this->shop->id)->sum('points') - 1000,
            (int) PointTransaction::where('business_id', $this->shop->id)->sum('points'),
            'مجموعُ الأرصدة لا يساوي مجموعَ الحركات',
        );
    }

    /** المستبدَلُ العائد إلى الآن، والمسحوبُ من المكتسَب */
    private function moves(CustomerInvoice $invoice): array
    {
        $sum = fn (string $like) => (int) PointTransaction::where('customer_invoice_id', $invoice->id)->where('source_key', 'like', $like)->sum('points');

        return ['returned' => $sum(CustomerInvoices::redeemKey($invoice).':%'), 'net' => $sum(InvoiceLoyalty::netKey($invoice).':%')];
    }

    public function test_before_during_and_after_the_return_rules_on_one_invoice(): void
    {
        $invoice = $this->hundredWithTen();
        $this->payByLink($invoice);
        $this->assertSame(450, $this->points());
        $this->assertFalse(InvoiceLoyalty::returnRulesOn($this->shop->id), 'مشغّلةٌ يومَ النشر');
        $this->assertNull(Setting::where('business_id', $this->shop->id)->where('key', AccountingPolicies::PREFIX.InvoiceLoyalty::RETURN_RULES)->first());

        /* ═══ قبل: كما في main ═══ */

        $this->assertFalse($this->offersLines($invoice), 'عرضت الشاشةُ الإرجاعَ بالبنود وهي مطفأة');
        $this->returnByLines($invoice, [0 => 3])->assertSessionHasErrors('lines');
        $this->assertSame(0, CustomerCreditNote::count());

        // خصمٌ بتسعة: يعيد ⌊١٠٠٠ × ٩ ÷ ٩٠⌋ = ١٠٠ بنسبة مبلغه، ولا يمسّ المكتسَب
        $this->discount($invoice, 9)->assertSessionHasNoErrors();
        $before = CustomerCreditNote::sole();
        $this->assertNull($before->points_rule);
        $this->assertSame(['returned' => 100, 'net' => 0], $this->moves($invoice));
        $this->assertSame(550, $this->points());

        /* ═══ التشغيلُ نفسُه لا يحرّك شيئًا، ولا يشغّل غيرَه ═══ */

        $quiet = $this->books();
        $this->policy(true);
        $this->assertSame($quiet, $this->books(), 'حرّك التشغيلُ نفسُه شيئًا');
        $this->assertFalse(CustomerInvoiceEdits::on($this->shop->id), 'شغّلت قواعدُ النقاط تصحيحَ الفواتير');

        /* ═══ أثناء ═══ */

        $this->assertTrue($this->offersLines($invoice));

        // «أ» ثلاثٌ من ستّ: ⌊(٦٠ − ٦) ÷ ٢⌋ = ٢٧، وحصّتُها ٦ ← ٣ فتعود ٣٠٠. ويُسحب من المكتسَب بقدر
        // الـ٢٧ وحدها: ⌊٤٥٠ × ٨١ ÷ ٩٠⌋ − ⌊٤٥٠ × ٥٤ ÷ ٩٠⌋ = ٤٠٥ − ٢٧٠ = ١٣٥ — لا بقدر الخصم الذي سبقها
        $this->returnByLines($invoice, [0 => 3])->assertSessionHasNoErrors();
        $byLines = CustomerCreditNote::latest('id')->first();
        $this->assertSame([27.0, CustomerCreditNote::POINTS_BY_LINES], [round((float) $byLines->amount, 3), $byLines->points_rule]);
        $this->assertSame(['returned' => 400, 'net' => -135], $this->moves($invoice));
        $this->assertSame(715, $this->points());

        // وخصمٌ بتسعةٍ بلا بنود: لا يحرّك نقطة، ويُكتب أنّه لم يحرّكها
        $this->discount($invoice, 9)->assertSessionHasNoErrors();
        $none = CustomerCreditNote::latest('id')->first();
        $this->assertSame(CustomerCreditNote::POINTS_NONE, $none->points_rule);
        $this->assertSame(['returned' => 400, 'net' => -135], $this->moves($invoice));
        $this->assertSame(715, $this->points());
        $this->assertTrue(ActivityLog::where('subject_type', 'customer_invoice')->where('subject_id', $invoice->id)
            ->where('description', 'like', 'لم تُحرَّك نقاط الولاء على '.$invoice->number.' بإشعار الدائن '.$none->number.'%')->exists());

        /* ═══ الإطفاءُ نفسُه لا يحرّك شيئًا ═══ */

        $during = $this->books();
        $this->policy(false);
        $this->assertSame($during, $this->books(), 'أعاد الإطفاءُ احتسابَ ما صدر وهي مشغّلة');
        $this->assertFalse(CustomerInvoiceEdits::on($this->shop->id));

        /* ═══ بعد: ما صدر باقٍ، وما يصدر يعود إلى main ═══ */

        $this->assertFalse($this->offersLines($invoice));
        $this->returnByLines($invoice, [1 => 1])->assertSessionHasErrors('lines');
        $this->assertSame($during, $this->books(), 'كتب إرجاعٌ مردود شيئًا');

        // خصمٌ بتسعة بقاعدة main التراكميّة: المبالغ ٩ + ٢٧ + ٩ + ٩ = ٥٤ من ٩٠ ← ⌊١٠٠٠ × ٥٤ ÷ ٩٠⌋ = ٦٠٠،
        // أُعيد منها ٤٠٠ فتعود ٢٠٠. والمكتسَبُ لا يُمسّ — كما في main
        $this->discount($invoice, 9)->assertSessionHasNoErrors();
        $after = CustomerCreditNote::latest('id')->first();
        $this->assertNull($after->points_rule);
        $this->assertSame(['returned' => 600, 'net' => -135], $this->moves($invoice));
        $this->assertSame(915, $this->points());
        $this->assertLessThanOrEqual(1000, $this->moves($invoice)['returned'], 'أُعيد أكثرُ ممّا صُرف');

        // وما صدر قبلُ كما هو، صفًّا صفًّا — والمستندُ الجديد وحدَه ما زاد
        $now = $this->books();
        $this->assertSame($during['notes'], array_slice($now['notes'], 0, count($during['notes'])));
        $this->assertSame($during['points'], array_slice($now['points'], 0, count($during['points'])));
        $this->assertSame($during['entries'], array_slice($now['entries'], 0, count($during['entries'])));
        $this->assertCount(count($during['entries']) + 1, $now['entries'], 'قيدٌ زائدٌ أو ناقص للإشعار الجديد');

        $this->assertEqualsWithDelta(36.0, (float) $invoice->fresh()->effectiveTotal(), 0.0005);
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced']);
        $this->assertBalancesAreTheirMoves();
    }

    public function test_turning_it_on_again_continues_from_where_it_stopped_and_gives_no_point_twice(): void
    {
        $invoice = $this->hundredWithTen();
        $this->payByLink($invoice);

        $this->policy(true);
        $this->returnByLines($invoice, [0 => 3])->assertSessionHasNoErrors();
        $this->assertSame(['returned' => 300, 'net' => -135], $this->moves($invoice));

        $this->policy(false);
        $this->policy(true);

        // «أ» ثلاثٌ أخرى: حصّتُها كلُّها ٦ ← ٦٠٠ تستحقّها، أُعيد منها ٣٠٠ فتعود ٣٠٠ — لا ٦٠٠
        $this->returnByLines($invoice, [0 => 3])->assertSessionHasNoErrors();
        $this->assertSame(600, $this->moves($invoice)['returned']);
        // ولا يُرجَع ما رُدّ: «أ» نفدت
        $this->returnByLines($invoice, [0 => 1])->assertSessionHasErrors();
        $this->assertSame(600, $this->moves($invoice)['returned']);
        $this->assertSame(2, CustomerCreditNote::count());
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced']);
        $this->assertBalancesAreTheirMoves();
    }
}
