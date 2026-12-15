<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Boutique;
use App\Models\BoutiqueReturn;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BilledOrderCancel;
use App\Support\Boutiques;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\Receivables;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * إشعارٌ دائنٌ على فاتورةٍ فيها قطعةُ بوتيك — والمفاتيحُ كلُّها مطفأة — هو main حرفًا (التصميم «أ»، الشرط 2).
 *
 * لا يستعمل هذا الملفّ إلّا ما في main، فيُشغَّل عليه كما يُشغَّل هنا: الأرقامُ المكتوبة أدناه أُخذت
 * بتشغيله على main ‏0bfe60b6 (v6.633)، وتُطابَق هنا مع كلّ ما فوقه — #294 و#313 و#285 و#195 و#196 و#292
 * وسلسلة البوتيكات و#304 — ومفاتيحُها مطفأةٌ كما يومَ النشر. خصمٌ بمبلغ، وإشعارٌ يتجاوز الباقي: الصفوفُ
 * والقيودُ وكشفُ البوتيك ومستحقُّه والرفُّ والذمّةُ والرسائلُ والشاشة.
 *
 * ═══ والاستثناءُ الواحد: الإرجاعُ بمبلغٍ وحده ═══
 *
 * قرارُ المالك (2026-12-08): لا يُرجَع مبلغٌ وحده عن فاتورةٍ عليها قطعةُ بوتيك — لكلّ متجر، بلا مفتاح
 * (`CustomerInvoices::bareReturnRefusal`). main كان يكتبه فيُدفع للبوتيك ثمنُ قطعةٍ رُدّت. فهو وحده يُردّ هنا
 * ولا يُكتب شيء، وكلُّ ما عداه main حرفًا: الأرقامُ أدناه أُخذت بتشغيل `test_without_a_return_the_notes_are_what_main_writes_and_shows`
 * على main ‏998193b4 (`AS_MAIN_OUT`)، وتُطابَق قبل الإرجاعات المردودة وبينها وبعدها.
 */
class ACreditNoteOnABoutiqueInvoiceIsMainWithEveryKeyOffTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Customer $hotel;

    private Boutique $lama;

    private Product $bag;

    private Product $rose;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create([
            'name' => 'متجر main', 'type' => 'محل ورد', 'status' => 'نشط',
            'boutiques_enabled' => true, 'boutique_components_enabled' => true,
        ]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'as-main@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111151', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);

        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        foreach (['bag' => ['حقيبة لمى', 50, $this->lama->id], 'rose' => ['ورد', 10, null]] as $k => [$name, $price, $boutique]) {
            $this->{$k} = Product::create([
                'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1,
                'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
            ]);
            BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $this->{$k}->id, 'quantity' => 50]);
        }
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function billed(): CustomerInvoice
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [
                ['id' => $this->bag->id, 'name' => $this->bag->name, 'qty' => 2, 'price' => 50.0],
                ['id' => $this->rose->id, 'name' => $this->rose->name, 'qty' => 2, 'price' => 10.0],
            ],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id, 'client_uuid' => 'as-main-sale',
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        return CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
    }

    /** الإشعارُ من شاشته كما يرسله main: مبلغٌ وضريبةٌ وسببٌ وأساس */
    private function note(CustomerInvoice $invoice, float $amount, string $basis, string $token): array
    {
        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'amount' => $amount, 'tax_amount' => 0, 'reason' => 'إشعار '.$token, 'basis' => $basis, 'token' => $token,
        ]);
        $errors = session('errors');

        return match (true) {
            $errors === null => [],
            is_array($errors) => $errors,
            default => $errors->getBag('default')->toArray(),
        };
    }

    /** ما يقوله كلُّ شيءٍ عن الفاتورة وبوتيكها — بالبيسة */
    private function figures(CustomerInvoice $invoice): array
    {
        $account = fn (string $key) => round((float) DB::table('journal_lines')->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->where('accounts.business_id', $this->shop->id)->where('accounts.system_key', $key)
            ->selectRaw('COALESCE(SUM(journal_lines.debit), 0) - COALESCE(SUM(journal_lines.credit), 0) as b')->value('b'), 3);
        $statement = Boutiques::statement($this->shop->id, $this->lama->id, '2027-02');
        $props = $this->get(route('admin.customerInvoices.show', $invoice->id))->assertOk()->viewData('page')['props'];

        return [
            'notes' => CustomerCreditNote::where('customer_invoice_id', $invoice->id)->orderBy('id')->get()
                ->map(fn ($n) => [$n->number, round((float) $n->amount, 3), round((float) $n->tax_amount, 3), $n->basis, $n->source, $n->items])->all(),
            // الإجماليُّ ناقصًا الإشعارات — بأعمدة main وحدها
            'effective' => round((float) $invoice->fresh()->total - (float) CustomerCreditNote::where('customer_invoice_id', $invoice->id)->sum('amount'), 3),
            'owed' => round(Receivables::customerOutstanding($this->shop->id, $this->hotel->id), 3),
            'balanced' => Receivables::reconcile($this->shop->id)['balanced'],
            'entries' => DB::table('journal_entries')->where('business_id', $this->shop->id)->count(),
            'accounts' => ['receivable' => $account('receivable'), 'sales_returns' => $account('sales_returns'), 'boutique_payable' => $account('boutique_payable')],
            'statement' => [$statement['quantity'], $statement['gross'], $statement['commission'], $statement['net'], $statement['lines_count']],
            'sold' => array_intersect_key(Boutiques::soldTotals($this->shop->id, $this->lama, Carbon::parse('2027-02-01'), null, null, Carbon::parse('2027-02-28 23:59:59')), array_flip(['gross', 'commission', 'net', 'quantity', 'orders', 'lines'])),
            'boutique_returns' => BoutiqueReturn::count(),
            'stock' => BranchStock::where('business_id', $this->shop->id)->orderBy('product_id')->pluck('quantity')->map(fn ($q) => (float) $q)->all(),
            'logged' => ActivityLog::where('business_id', $this->shop->id)->where('subject_type', 'customer_invoice')->orWhere('description', 'like', '%إشعار دائن%')->count(),
            // ولا إرجاعَ بالبنود يُعرض — main لا يعرفه
            'screen' => ['return_lines' => $props['invoice']['return_lines'] ?? null],
        ];
    }

    /** خصمٌ بمبلغ، ثمّ خصمٌ يتجاوز الباقي — يُشغَّل على main كما هو */
    public function test_without_a_return_the_notes_are_what_main_writes_and_shows(): void
    {
        $invoice = $this->billed();
        $before = $this->figures($invoice);

        $discount = $this->note($invoice, 9, CustomerCreditNote::DISCOUNT, 'main-1');
        $past = $this->note($invoice, 112, CustomerCreditNote::DISCOUNT, 'main-4');

        $result = ['before' => $before, 'replies' => [$discount, $past], 'after' => $this->figures($invoice)];

        if (($out = getenv('AS_MAIN_OUT')) !== false && $out !== '') {
            file_put_contents($out, json_encode($result, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION));
        }

        $expected = $this->main();
        $expected['replies'][1] = self::CAPPED;
        $this->assertSame($expected, $this->plain($result));
    }

    private const CAPPED = ['default' => ['format' => ':message', 'messages' => ['amount' => [
        'على هذه الفاتورة قطعة بوتيك لم تُرجَع قيمتها 100.000 — لا يُصدَر إشعارٌ بمبلغٍ وحده بأكثر من 11.000، وهو ما بقي للبنود العاديّة. لما زاد: ألغِ طلب قطعة البوتيك فيُسأل عن كل قطعة. وإلّا دُفع للبوتيك ثمنُ قطعةٍ رُدّت.',
    ]]]];

    /**
     * والإرجاعُ بمبلغٍ وحده بين الخصمين: يُردّ برسالته كلَّ مرّة — أوّلَ مرّة، وبالرمز نفسِه، وبما يتجاوز الباقي —
     * ولا يتغيّر شيءٌ ممّا يقرؤه هذا الملفّ. وما قبله وما بعده main حرفًا.
     */
    public function test_a_note_on_a_boutique_invoice_is_what_main_writes_and_shows(): void
    {
        $invoice = $this->billed();
        $main = $this->main();
        $this->assertSame($main['before'], $this->plain($this->figures($invoice)));

        $discount = $this->note($invoice, 9, CustomerCreditNote::DISCOUNT, 'main-1');
        $this->assertSame($main['replies'][0], $this->plain($discount));
        $standing = $this->plain($this->figures($invoice));
        // ما بعد الخصم هو ما كتبه main بعد الخصم — فالخصمُ الثاني الذي يتجاوز الباقي لم يكتب شيئًا هناك
        $this->assertSame($main['after'], $standing);

        // والمفاتيحُ مطفأةٌ والخصمُ قبله: لا إرجاعَ بالبنود، وإلغاءُ الطلب مردود (`BilledOrderCancel`) — فالرسالةُ تقول ذلك ولا تسمّي طريقًا ميّتًا
        $why = BilledOrderCancel::refusal(Order::where('business_id', $this->shop->id)->sole());
        $this->assertNotNull($why);
        $refused = self::CAPPED;
        foreach ([[50, 'main-2'], [50, 'main-2'], [100, 'main-3']] as [$amount, $token]) {
            $this->assertSame($refused, $this->plain($this->note($invoice, $amount, CustomerCreditNote::RETURN, $token)), 'إرجاعٌ بمبلغٍ وحده لم يُردّ ('.$token.')');
            $this->assertSame($standing, $this->plain($this->figures($invoice)), 'تحرّك شيءٌ بعد إرجاعٍ مردود ('.$token.')');
        }

        $past = $this->note($invoice, 112, CustomerCreditNote::DISCOUNT, 'main-4');
        $this->assertSame(self::CAPPED, $this->plain($past));
        $this->assertSame($main['after'], $this->plain($this->figures($invoice)));
    }

    /** @return array<string, mixed> */
    private function main(): array
    {
        return $this->plain(self::MAIN);
    }

    private function plain(mixed $value): mixed
    {
        return json_decode((string) json_encode($value, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION), true);
    }

    /** ما كتبه main ‏998193b4 وعرضه لهذا الملفّ نفسِه (`test_without_a_return_…`، `AS_MAIN_OUT`) */
    private const MAIN = [
        'before' => [
            'notes' => [],
            'effective' => 120.0,
            'owed' => 120.0,
            'balanced' => true,
            'entries' => 2,
            'accounts' => [
                'receivable' => 120.0,
                'sales_returns' => 0.0,
                'boutique_payable' => 0.0,
            ],
            'statement' => [
                2.0,
                100.0,
                20.0,
                80.0,
                1,
            ],
            'sold' => [
                'gross' => 100.0,
                'commission' => 20.0,
                'net' => 80.0,
                'quantity' => 2.0,
                'orders' => 1,
                'lines' => 1,
            ],
            'boutique_returns' => 0,
            'stock' => [
                48.0,
                48.0,
            ],
            'logged' => 2,
            'screen' => [
                'return_lines' => null,
            ],
        ],
        'replies' => [
            [],
            [
                'default' => [
                    'format' => ':message',
                    'messages' => [
                        'amount' => [
                            'لا تتجاوز الإشعارات قيمة الفاتورة — الباقي منها 111.000.',
                        ],
                    ],
                ],
            ],
        ],
        'after' => [
            'notes' => [
                [
                    'CN-000001',
                    9.0,
                    0.0,
                    'discount',
                    'يدوي',
                    null,
                ],
            ],
            'effective' => 111.0,
            'owed' => 111.0,
            'balanced' => true,
            'entries' => 3,
            'accounts' => [
                'receivable' => 111.0,
                'sales_returns' => 9.0,
                'boutique_payable' => 0.0,
            ],
            'statement' => [
                2.0,
                100.0,
                20.0,
                80.0,
                1,
            ],
            'sold' => [
                'gross' => 100.0,
                'commission' => 20.0,
                'net' => 80.0,
                'quantity' => 2.0,
                'orders' => 1,
                'lines' => 1,
            ],
            'boutique_returns' => 0,
            'stock' => [
                48.0,
                48.0,
            ],
            'logged' => 3,
            'screen' => [
                'return_lines' => null,
            ],
        ],
    ];
}
