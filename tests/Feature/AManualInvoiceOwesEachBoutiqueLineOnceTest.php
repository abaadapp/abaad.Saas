<?php

namespace Tests\Feature;

use App\Exceptions\SettlementRefused;
use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoiceItem;
use App\Models\CustomerInvoiceRevision;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use RuntimeException;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * الإصلاحُ من الجذر لفاتورة العميل اليدويّة (#368 يتيح `boutique_invoice_dues`، والكتابةُ نفسُها من main: `BoutiqueInvoiceDues::snapshot`).
 *
 * مشغّلةً (في الاختبار وحده): فاتورةٌ بلا طلبٍ فيها أصنافُ بوتيك تكتب لقطةً واحدةً لكلّ بند، وحصّتُها
 * = الإجماليّ − نصفٌ‑إلى‑أعلى(الإجماليّ × النسبة، 3). مثالُ المالك: 15 × 7.000 + 2 × 10.000 بنسبة 10٪ → 112.500،
 * وبندٌ 12.000 بنسبة 20٪ → 9.600. وتصل الورقةَ التاليةَ مرّةً، ولا يكرّرها إعادةُ الإصدار ولا التعديلُ ولا
 * الاستبدالُ ولا الإلغاء، والإرجاعُ بالبنود يُنقصها مرّةً. وفاتورةٌ مربوطةٌ بطلب لا لقطةَ لها: الطلبُ يملك المستحقّ.
 */
class AManualInvoiceOwesEachBoutiqueLineOnceTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Boutique $lama;

    private Boutique $reem;

    private Product $seven;

    private Product $ten;

    private Product $twelve;

    private Product $mine;

    private Customer $customer;

    private int $tokens = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'متجر الجذر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'root@dues.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 10, 'active' => true]);
        $this->reem = Boutique::create(['business_id' => $this->shop->id, 'name' => 'ريم', 'commission_rate' => 20, 'active' => true]);
        $this->seven = $this->product('سوار', 7, $this->lama);
        $this->ten = $this->product('عقد', 10, $this->lama);
        $this->twelve = $this->product('عطر', 12, $this->reem);
        $this->mine = $this->product('ورد', 5);
        $this->customer = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92223344', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, ?Boutique $boutique = null): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 0, 'quantity' => 500, 'alert_qty' => 0,
            'active' => true, 'published' => true, 'boutique_id' => $boutique?->id]);
    }

    /** @param  list<array{0: Product, 1: float, 2?: float}>  $lines */
    private function draft(array $lines, ?Customer $customer = null): CustomerInvoice
    {
        return CustomerInvoices::create($this->shop->id, $customer ?? $this->customer, ['branch_id' => $this->branch->id], array_map(fn ($l) => [
            'product_id' => $l[0]->id, 'description' => $l[0]->name, 'quantity' => $l[1], 'unit_price' => $l[2] ?? (float) $l[0]->price,
        ], $lines), $this->owner->id);
    }

    private function issue(CustomerInvoice $invoice): CustomerInvoice
    {
        return CustomerInvoices::issue($invoice, $this->owner->id);
    }

    private function pay(CustomerInvoice $invoice, ?Customer $customer = null): void
    {
        $invoice = $invoice->fresh();
        CustomerPayments::record($this->shop->id, $customer ?? $this->customer, (float) $invoice->total, ['method' => 'نقدي'], [$invoice->id => (float) $invoice->total], $this->owner->id);
    }

    /** ما لبوتيكٍ حيًّا على بنود الفواتير (غيرُ الملغى، ناقصًا ما رُدّ) */
    private function live(Boutique $b): float
    {
        return round((float) BoutiqueInvoiceLine::where('business_id', $this->shop->id)->where('boutique_id', $b->id)->whereNull('voided_at')
            ->get()->sum(fn ($l) => (float) $l->net - (float) $l->returned_net), 3);
    }

    private function sheetRefused(Boutique $b): void
    {
        try {
            Boutiques::settle($this->shop->fresh(), $b, now()->format('Y-m'));
            $this->fail('صدرت ورقةٌ ثانيةٌ تحمل ما حملته الأولى');
        } catch (SettlementRefused) {
        }
    }

    private function form(CustomerInvoice $invoice, ?float $qty): array
    {
        $invoice = $invoice->fresh('items');

        return [
            'expected_revision' => (int) $invoice->revision,
            'edit_token' => 'root-'.(++$this->tokens),
            'customer_id' => $invoice->customer_id,
            'issued_at' => $invoice->issued_at->toDateString(),
            'due_at' => optional($invoice->due_at)->toDateString(),
            'payment_terms_days' => $invoice->payment_terms_days,
            'branch_id' => $invoice->branch_id,
            'reason' => 'تصحيح الكمية حسب أمر الشراء',
            'basis' => CustomerInvoiceRevision::ERROR,
            'items' => $invoice->items->map(fn ($i) => [
                'item_id' => $i->id, 'description' => $i->description, 'quantity' => $qty ?? (float) $i->quantity,
                'unit_price' => (float) $i->unit_price, 'discount' => (float) $i->discount, 'tax_rate' => (float) $i->tax_rate,
            ])->all(),
        ];
    }

    public function test_the_owner_example_writes_one_snapshot_per_line_and_reaches_the_next_sheet_once(): void
    {
        $lines = [...array_fill(0, 15, [$this->seven, 1]), ...array_fill(0, 2, [$this->ten, 1]), [$this->twelve, 1], [$this->mine, 1]];
        $invoice = $this->issue($this->draft($lines));

        $rows = BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->orderBy('id')->get();
        $this->assertCount(18, $rows, 'لقطةٌ لكلّ بندٍ بوتيكيّ — لا لبند المتجر');
        $this->assertSame(18, $rows->pluck('customer_invoice_item_id')->unique()->count(), 'بندٌ واحدٌ لا يُلتقط مرّتين');
        $this->assertNull(BoutiqueInvoiceLine::where('customer_invoice_item_id', CustomerInvoiceItem::where('customer_invoice_id', $invoice->id)->where('product_id', $this->mine->id)->value('id'))->first());

        // الحصّة = الإجماليّ − نصفٌ‑إلى‑أعلى(الإجماليّ × النسبة)، بندًا بندًا
        $per = $rows->map(fn ($l) => [(int) $l->boutique_id, round((float) $l->gross, 3), round((float) $l->commission, 3), round((float) $l->net, 3)])->countBy(fn ($r) => implode('|', $r))->all();
        $this->assertSame([
            $this->lama->id.'|7|0.7|6.3' => 15,
            $this->lama->id.'|10|1|9' => 2,
            $this->reem->id.'|12|2.4|9.6' => 1,
        ], $per);
        $this->assertSame([112.5, 9.6], [$this->live($this->lama), $this->live($this->reem)]);

        // إعادةُ الإصدار لا تكتب ثانيةً
        try {
            $this->issue(CustomerInvoice::findOrFail($invoice->id));
        } catch (RuntimeException) {
        }
        $this->assertSame(18, BoutiqueInvoiceLine::where('business_id', $this->shop->id)->count());

        // قبل التحصيل لا تحمله ورقة؛ وبعده الورقةُ التالية تحمله مرّةً
        $this->pay($invoice);
        $sheetA = Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02');
        $sheetB = Boutiques::settle($this->shop->fresh(), $this->reem, '2027-02');
        $this->assertSame([125.0, 12.5, 112.5], [(float) $sheetA->gross, (float) $sheetA->commission, (float) $sheetA->net]);
        $this->assertSame([12.0, 2.4, 9.6], [(float) $sheetB->gross, (float) $sheetB->commission, (float) $sheetB->net]);
        $this->assertSame(17, BoutiqueInvoiceLine::where('boutique_settlement_id', $sheetA->id)->count());
        $this->assertSame(1, BoutiqueInvoiceLine::where('boutique_settlement_id', $sheetB->id)->count());

        // ولا ورقةَ ثانية تحمله
        $this->sheetRefused($this->lama);
        $this->sheetRefused($this->reem);
        $this->assertSame(2, BoutiqueSettlement::where('business_id', $this->shop->id)->count());
    }

    public function test_the_half_baisa_rounds_up_line_by_line(): void
    {
        // 3.335 × 10٪ = 0.3335 → 0.334 (نصفٌ إلى أعلى)، فالحصّة 3.001 — والعائمُ قد يعطي 0.333
        $invoice = $this->issue($this->draft([[$this->seven, 1, 3.335], [$this->seven, 1, 7.035]]));
        $rows = BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->orderBy('id')->get();

        $this->assertSame([[3.335, 0.334, 3.001], [7.035, 0.704, 6.331]],
            $rows->map(fn ($l) => [round((float) $l->gross, 3), round((float) $l->commission, 3), round((float) $l->net, 3)])->all());
    }

    public function test_a_draft_edited_before_issue_is_snapshotted_once_at_issue(): void
    {
        $this->policyOn((int) $this->shop->id, CustomerInvoiceEdits::POLICY);
        $draft = $this->draft([[$this->seven, 1]]);
        $this->assertSame(0, BoutiqueInvoiceLine::where('business_id', $this->shop->id)->count(), 'المسودّةُ لا لقطةَ لها');

        CustomerInvoiceEdits::apply($draft, $this->form($draft, 3), $this->owner);
        $this->assertSame(0, BoutiqueInvoiceLine::where('business_id', $this->shop->id)->count(), 'وتعديلُها لا يكتب لقطة');

        $this->issue($draft->fresh());
        $rows = BoutiqueInvoiceLine::where('business_id', $this->shop->id)->get();
        $this->assertCount(1, $rows);
        $this->assertSame([3.0, 21.0, 18.9], [(float) $rows[0]->quantity, (float) $rows[0]->gross, (float) $rows[0]->net]);
    }

    public function test_a_correction_of_an_issued_invoice_reduces_its_line_once_and_writes_no_new_snapshot(): void
    {
        $this->policyOn((int) $this->shop->id, CustomerInvoiceEdits::POLICY);
        $invoice = $this->issue($this->draft([[$this->seven, 3]]));
        $this->assertSame(18.9, $this->live($this->lama));

        CustomerInvoiceEdits::apply($invoice->fresh(), $this->form($invoice, 2), $this->owner);

        $rows = BoutiqueInvoiceLine::where('business_id', $this->shop->id)->get();
        $this->assertCount(1, $rows, 'التصحيحُ لا يكتب لقطةً ثانية');
        $this->assertSame([1.0, 12.6], [(float) $rows[0]->returned_quantity, $this->live($this->lama)]);

        // والنموذجُ نفسُه بعد حفظه لا يُنقص ثانيةً (نسختُه تغيّرت)
        try {
            CustomerInvoiceEdits::apply($invoice->fresh(), ['expected_revision' => 0] + $this->form($invoice, 2), $this->owner);
        } catch (\Throwable) {
        }
        $this->assertSame(12.6, $this->live($this->lama));

        $this->pay($invoice);
        $sheet = Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02');
        $this->assertSame(12.6, (float) $sheet->net);
    }

    public function test_a_replaced_invoice_moves_its_dues_to_the_new_one_without_doubling(): void
    {
        $this->policyOn((int) $this->shop->id, CustomerInvoiceEdits::POLICY);
        $other = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة ثانية', 'phone' => '92225566', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $old = $this->issue($this->draft([[$this->seven, 1], [$this->twelve, 1]]));

        $draft = CustomerInvoiceEdits::replace($old->fresh(), $other, 'العميل الصحيح', $this->owner);
        $this->assertSame(0, BoutiqueInvoiceLine::where('customer_invoice_id', $old->id)->whereNull('voided_at')->count(), 'القديمةُ أُبطلت لقطاتُها');
        $this->assertSame([0.0, 0.0], [$this->live($this->lama), $this->live($this->reem)]);

        $new = $this->issue($draft->fresh());
        $this->assertSame(2, BoutiqueInvoiceLine::where('customer_invoice_id', $new->id)->count());
        $this->assertSame([6.3, 9.6], [$this->live($this->lama), $this->live($this->reem)]);

        $this->pay($new, $other);
        $this->assertSame(6.3, (float) Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02')->net);
        $this->assertSame(9.6, (float) Boutiques::settle($this->shop->fresh(), $this->reem, '2027-02')->net);
        $this->sheetRefused($this->lama);
    }

    public function test_a_cancelled_invoice_leaves_nothing_for_a_sheet(): void
    {
        $invoice = $this->issue($this->draft([[$this->seven, 2]]));
        CustomerInvoices::cancel($invoice->fresh(), 'خطأ', $this->owner->id);

        $this->assertSame(0.0, $this->live($this->lama));
        $this->assertSame(1, BoutiqueInvoiceLine::where('business_id', $this->shop->id)->count(), 'الإلغاءُ لا يكتب لقطة');
        $this->sheetRefused($this->lama);
    }

    public function test_an_itemised_return_before_the_sheet_reduces_the_due_once(): void
    {
        $lines = [...array_fill(0, 15, [$this->seven, 1]), ...array_fill(0, 2, [$this->ten, 1]), [$this->twelve, 1]];
        $invoice = $this->issue($this->draft($lines));
        $item = (int) CustomerInvoiceItem::where('customer_invoice_id', $invoice->id)->where('product_id', $this->ten->id)->orderBy('id')->value('id');
        // كلُّ قطعةٍ تُسمّى — والصفرُ جوابٌ مقبول
        $pieces = CustomerInvoiceItem::where('customer_invoice_id', $invoice->id)->pluck('id')
            ->mapWithKeys(fn ($id) => [(int) $id => (int) $id === $item ? ['quantity' => 1, 'sellable' => 1] : ['quantity' => 0]])->all();

        foreach ([1, 2] as $_) {
            $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['amount' => 10, 'reason' => 'عاد العقد', 'basis' => CustomerCreditNote::RETURN, 'pieces' => $pieces, 'token' => 'same-form'])->assertSessionHasNoErrors();
        }
        $this->assertSame(1, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count(), 'النموذجُ نفسُه مرّتين = إشعارٌ واحد');
        $this->assertSame(103.5, $this->live($this->lama), '112.500 − 9.000 مرّةً واحدة');

        $this->pay($invoice);
        $this->assertSame(103.5, (float) Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02')->net);
        $this->assertSame(9.6, (float) Boutiques::settle($this->shop->fresh(), $this->reem, '2027-02')->net);
    }

    public function test_an_invoice_for_an_order_writes_no_snapshot_and_the_order_carries_the_due_once(): void
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $this->seven->id, 'name' => $this->seven->name, 'qty' => 1, 'price' => 7.0]],
            'payment_method' => 'نقدي',
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $order->update(['customer_id' => $this->customer->id]);

        // ١) بجدول الربط (`customer_invoice_orders`)
        $invoice = CustomerInvoices::fromOrder($order->fresh(), ['customer_id' => $this->customer->id], $this->owner->id);
        $this->assertTrue($invoice->coversOrders());
        $this->assertSame(0, BoutiqueInvoiceLine::where('business_id', $this->shop->id)->count(), 'الطلبُ يملك المستحقّ');

        // ٢) بندٌ يحمل `order_item_id` بلا ربط — يُبنى مباشرةً (لا بابَ يكتبه هكذا اليوم): لا يُلتقط
        $draft = $this->draft([[$this->seven, 1], [$this->twelve, 1]]);
        CustomerInvoiceItem::where('customer_invoice_id', $draft->id)->where('product_id', $this->seven->id)
            ->update(['order_item_id' => OrderItem::where('order_id', $order->id)->value('id')]);
        $this->issue($draft->fresh());
        $this->assertSame([$this->twelve->id], BoutiqueInvoiceLine::where('business_id', $this->shop->id)->pluck('product_id')->map(fn ($i) => (int) $i)->all());

        // والورقةُ تحمل حصّةَ بند الطلب مرّةً من الطلب نفسه
        $sheet = Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02');
        $this->assertSame([7.0, 6.3], [(float) $sheet->gross, (float) $sheet->net]);
        $this->assertSame(1, OrderItem::where('boutique_settlement_id', $sheet->id)->count());
        $this->sheetRefused($this->lama);
    }
}
