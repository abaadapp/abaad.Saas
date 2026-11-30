<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\BoutiqueInvoiceDues;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * ‏قطعةُ البوتيك داخل باقة فاتورة العميل (#277) سياسةٌ بمفتاحها وحده — مطفأٌ لكلّ متجر.
 *
 * - مطفأ: الفاتورةُ تكتب ما يكتبه main حرفًا — لا لقطةَ ولا قيدَ تكلفةٍ ولا رفضَ خصم،
 *   ودفترُها كدفتر فاتورةٍ بأصنافٍ لا بوتيكَ لها.
 * - ولا يشغّل مفتاحٌ مفتاحًا: القطعُ وحدها لا تجعل الصنفَ المنفردَ مستحقًّا، والعكس.
 * - وما صدر وهو مشغَّل يبقى بلقطته بعد إطفائه، ويُسأل عنه الإشعارُ ويُسوّى؛ وما صدر بعده لا شيء له.
 */
class ABundlePieceOnAnInvoiceOwesNothingWhileItsKeyIsOffTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Customer $customer;

    private Boutique $boutique;

    private Product $piece;

    private Product $standalone;

    private Product $bundle;

    /** توأمُها بلا بوتيك: ما يكتبه main لفاتورةٍ بأصنافٍ عاديّة */
    private Product $plainPiece;

    private Product $plainStandalone;

    private Product $plainBundle;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'محل ورد', 'status' => 'نشط', 'phone' => '96895259067', 'city' => 'مسقط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الخوير']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'o', 'email' => 'o@pieces-off.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->customer = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222223', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);

        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $rose = $this->product('وردة', 1);
        $this->piece = $this->product('قطعة', 15, $this->boutique);
        $this->standalone = $this->product('صنف منفرد', 10, $this->boutique);
        $this->bundle = $this->product('باقة', 60);
        $this->recipe($this->bundle, $this->piece, 1);
        $this->recipe($this->bundle, $rose, 5);

        $this->plainPiece = $this->product('قطعة عادية', 15);
        $this->plainStandalone = $this->product('صنف عادي', 10);
        $this->plainBundle = $this->product('باقة عادية', 60);
        $this->recipe($this->plainBundle, $this->plainPiece, 1);
        $this->recipe($this->plainBundle, $rose, 5);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, ?Boutique $of = null): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 0.4, 'quantity' => 1000, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $of?->id]);
    }

    private function recipe(Product $of, Product $c, float $q): void
    {
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $of->id, 'component_product_id' => $c->id, 'quantity' => $q, 'wastage_percent' => 0]);
    }

    /** @param list<array{0: Product, 1: int, 2?: float}> $basket */
    private function invoice(array $basket): CustomerInvoice
    {
        $this->actingAs($this->owner)->post('/admin/customer-invoices', ['customer_id' => $this->customer->id, 'issue' => true, 'payment_method' => 'آجل', 'form_token' => uniqid('f', true),
            'items' => array_map(fn ($l) => array_filter([
                'product_id' => $l[0]->id, 'description' => $l[0]->name, 'quantity' => $l[1], 'unit_price' => (float) $l[0]->price, 'discount' => $l[2] ?? null,
            ], fn ($v) => $v !== null), $basket)])->assertSessionHasNoErrors();

        return CustomerInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function pay(CustomerInvoice $i): void
    {
        $amount = $i->fresh()->outstanding();
        CustomerPayments::record($this->shop->id, $this->customer, $amount, ['method' => 'نقدي'], [$i->id => $amount], $this->owner->id);
    }

    /** قيودُ الفاتورة كما كُتبت: الحسابُ ومدينُه ودائنُه — بلا أرقامٍ تتغيّر بين تشغيلين */
    private function books(CustomerInvoice $i): array
    {
        $ids = JournalEntry::where('business_id', $this->shop->id)->where('sourceable_type', CustomerInvoice::class)->where('sourceable_id', $i->id)->pluck('id');

        return DB::table('journal_lines')->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')->whereIn('journal_entry_id', $ids)
            ->orderBy('accounts.code')->orderBy('journal_lines.debit')->get(['accounts.code', 'journal_lines.debit', 'journal_lines.credit'])
            ->map(fn ($r) => [(string) $r->code, round((float) $r->debit, 3), round((float) $r->credit, 3)])->all();
    }

    private function payable(): float
    {
        return round(Ledger::balance($this->shop->id, 'boutique_payable'), 3) + 0.0;
    }

    /** @return list<array{0: string, 1: int, 2: float}> */
    private function lines(CustomerInvoice $i): array
    {
        return BoutiqueInvoiceLine::where('customer_invoice_id', $i->id)->orderBy('id')->get()
            ->map(fn (BoutiqueInvoiceLine $l) => [$l->kind, (int) $l->product_id, round((float) $l->net, 3)])->all();
    }

    public function test_with_every_key_off_an_invoice_writes_what_main_writes_for_plain_products(): void
    {
        $boutiqueInvoice = $this->invoice([[$this->bundle, 1], [$this->standalone, 2]]);
        $plainInvoice = $this->invoice([[$this->plainBundle, 1], [$this->plainStandalone, 2]]);

        $this->assertSame([], $this->lines($boutiqueInvoice));
        $this->assertSame(0, JournalEntry::where('source', BoutiqueInvoiceDues::PIECE_ACCRUAL)->count());
        $this->assertSame(0.0, $this->payable());
        $this->assertSame($this->books($plainInvoice), $this->books($boutiqueInvoice), 'دفترُ الفاتورة كدفتر توأمها بلا بوتيك');
        $this->assertSame([(float) $plainInvoice->total, (float) $plainInvoice->subtotal], [(float) $boutiqueInvoice->total, (float) $boutiqueInvoice->subtotal]);

        // ولا سؤالَ عن قطعةٍ في الإشعار، ولا قطعةَ تنتظر التحقّق
        $this->assertSame([], BoutiqueInvoiceDues::pieces($boutiqueInvoice));
        $this->assertSame([], \App\Support\BoutiqueInvoicePieces::waiting($boutiqueInvoice));
    }

    public function test_with_the_key_off_a_discount_that_would_eat_the_pieces_is_issued_as_on_main(): void
    {
        // مشغَّلةً تُرفض: يبقى من الباقة 5 وللبوتيك عن قطعتها 15. ومطفأةً تصدر كما في main
        $i = $this->invoice([[$this->bundle, 1, 55]]);

        $this->assertSame(CustomerInvoice::ISSUED, $i->status);
        $this->assertSame([], $this->lines($i));
    }

    public function test_pieces_on_alone_owe_the_piece_and_not_the_standalone_item(): void
    {
        $this->policyOn($this->shop->id, BoutiqueSwitches::INVOICE_PIECES);

        $i = $this->invoice([[$this->bundle, 1], [$this->standalone, 2]]);

        // القطعةُ بثمنها كاملًا بلا عمولة، والصنفُ المنفرد لا شيء له — مفتاحُه مطفأ
        $this->assertSame([[BoutiqueInvoiceLine::PIECE, (int) $this->piece->id, 15.0]], $this->lines($i));
        $this->assertSame(15.0, $this->payable());
        $this->pay($i);
        $this->assertSame(15.0, Boutiques::statement($this->shop->id, $this->boutique->id, '2027-02')['net'] + 0.0);
        $this->assertFalse(AccountingPolicies::on($this->shop->id, BoutiqueSwitches::INVOICE_DUES));
    }

    public function test_dues_on_alone_owe_the_standalone_item_and_not_the_piece(): void
    {
        $this->policyOn($this->shop->id, BoutiqueSwitches::INVOICE_DUES);

        $i = $this->invoice([[$this->bundle, 1], [$this->standalone, 2]]);

        // الصنفُ المنفرد بعمولته (20 − 20% = 16)، والقطعةُ داخل الباقة لا شيء لها — مفتاحُها مطفأ
        $this->assertSame([[BoutiqueInvoiceLine::LINE, (int) $this->standalone->id, 16.0]], $this->lines($i));
        $this->assertSame(0, JournalEntry::where('source', BoutiqueInvoiceDues::PIECE_ACCRUAL)->count());
        $this->assertFalse(AccountingPolicies::on($this->shop->id, BoutiqueSwitches::INVOICE_PIECES));
    }

    public function test_an_invoice_issued_while_on_keeps_its_piece_after_the_key_is_turned_off_and_is_settled_once(): void
    {
        $this->policyOn($this->shop->id, BoutiqueSwitches::INVOICE_PIECES);
        $during = $this->invoice([[$this->bundle, 1]]);
        $kept = BoutiqueInvoiceLine::where('customer_invoice_id', $during->id)->orderBy('id')->get()->map->getAttributes()->all();

        $this->policyOn($this->shop->id, BoutiqueSwitches::INVOICE_PIECES, false);
        $after = $this->invoice([[$this->bundle, 1]]);

        $this->assertSame([], $this->lines($after), 'ما صدر بعد الإطفاء لا شيء له');
        $this->assertSame($kept, BoutiqueInvoiceLine::where('customer_invoice_id', $during->id)->orderBy('id')->get()->map->getAttributes()->all(), 'ما صدر أثناءه بلقطته كما هي');

        // وتُسأل قطعتُه في الإشعار ولو أُطفئ المفتاح — ما حُفظ يُقرأ ويُسوّى
        $asked = collect(BoutiqueInvoiceDues::pieces($during))->where('piece', true);
        $this->assertSame([[$this->piece->name, 'باقة', 1.0]], $asked->map(fn ($p) => [$p['name'], $p['parent'], (float) $p['left']])->values()->all());

        $this->pay($during);
        $this->pay($after);
        $sheet = Boutiques::settle($this->shop->fresh(), $this->boutique, '2027-02');
        $this->assertSame(15.0, (float) $sheet->net, 'قطعةُ ما صدر أثناءه وحدها');

        // ومرّةً أخرى: ورقةٌ ثانيةٌ للشهر لا تحملها
        $this->assertSame(0.0, Boutiques::statement($this->shop->id, $this->boutique->id, '2027-02')['net'] + 0.0);

        // وإعادةُ التشغيل لا تُعيد حسبةَ ما صدر قبلها ولا ما صدر وهو مطفأ
        $this->policyOn($this->shop->id, BoutiqueSwitches::INVOICE_PIECES);
        $this->assertSame([], $this->lines($after->fresh()));
        $this->assertSame(1, BoutiqueInvoiceLine::where('customer_invoice_id', $during->id)->count());
    }

    public function test_turning_the_pieces_key_on_turns_no_other_key_on(): void
    {
        $this->policyOn($this->shop->id, BoutiqueSwitches::INVOICE_PIECES);

        foreach ([BoutiqueSwitches::INVOICE_DUES, BoutiqueSwitches::LINE_ROUNDING, BoutiqueSwitches::COMMISSION_BEFORE_VAT, BoutiqueSwitches::CASH_ROWS] as $other) {
            $this->assertFalse(AccountingPolicies::on($this->shop->id, $other), $other);
        }
        $this->assertTrue(AccountingPolicies::on($this->shop->id, BoutiqueSwitches::INVOICE_PIECES));
    }
}
