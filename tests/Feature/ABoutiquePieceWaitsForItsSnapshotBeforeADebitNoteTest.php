<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerDebitNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoiceRevision;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * قطعةُ بوتيكٍ لا يضيفها إشعارٌ مدين — حتى يُحفظ مستحقُّ صاحبها يومَ الإشعار.
 *
 * قرارُ المالك (2026-11-28): القطعةُ المضافةُ بإشعارٍ مدين يُحفظ سعرُها وعمولتُها
 * وصاحبُها يومَ الإشعار، في مكانٍ واحد هو لقطةُ نظام البوتيك (#271). وحتى يصل
 * ذلك تُردّ الإضافة — فلا تُكتب قطعةٌ بلا مستحقّ ثمّ تُحسب يومًا بنسبة يومٍ آخر.
 * وصنفُ المحلّ يُضاف كما كان، والبندُ القائمُ يُصحَّح ولو صار صنفُه اليومَ قطعةَ
 * بوتيك: لا تُسأل عنه بطاقتُه الآن.
 */
class ABoutiquePieceWaitsForItsSnapshotBeforeADebitNoteTest extends TestCase
{
    use RefreshDatabase;
    use TurnsOnAccountingPolicies;

    private Business $shop;

    private User $owner;

    private Customer $ministry;

    private Branch $branch;

    private Boutique $lama;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2025-09-20 12:00:00');
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'ورود البوتيك', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => 'vat_enabled'], ['value' => '0']);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'مسقط']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@boutique-dn.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->ministry = Customer::create(['business_id' => $this->shop->id, 'name' => 'وزارة', 'phone' => '91234567', 'allow_credit_sales' => true]);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->actingAs($this->owner);

        // تصحيحُ الفواتير سياسةٌ محاسبيّة مطفأةٌ افتراضًا — يختبرها هذا الملفُّ مشغّلةً لمتاجره (`CustomerInvoiceEdits::POLICY`)
        $this->turnOnPolicy(\App\Models\Business::pluck('id')->all(), \App\Support\CustomerInvoiceEdits::POLICY);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function issued(array $line): CustomerInvoice
    {
        $invoice = CustomerInvoices::create($this->shop->id, $this->ministry, ['issued_at' => '2025-09-10', 'branch_id' => $this->branch->id], [$line], $this->owner->id);

        return CustomerInvoices::issue($invoice, $this->owner->id);
    }

    /** النموذجُ كما تُرسله الشاشة لفاتورةٍ صادرة — وبندٌ يُضاف إن طُلب */
    private function form(CustomerInvoice $invoice, ?array $added = null, array $first = []): array
    {
        $invoice = $invoice->fresh('items');
        $lines = array_map(fn ($l) => [
            'key' => $l['key'], 'description' => $l['description'], 'quantity' => (float) $l['quantity'],
            'unit_price' => (float) $l['unit_price'], 'discount' => (float) $l['discount'], 'tax_rate' => (float) $l['tax_rate'],
        ], CustomerInvoiceEdits::state($invoice)['lines']);
        $lines[0] = array_merge($lines[0], $first);
        if ($added !== null) {
            $lines[] = $added;
        }

        return [
            'expected_revision' => (int) $invoice->revision,
            'edit_token' => 'tok-'.(++$this->n),
            'customer_id' => $invoice->customer_id,
            'issued_at' => $invoice->issued_at->toDateString(),
            'due_at' => optional($invoice->due_at)->toDateString(),
            'payment_terms_days' => $invoice->payment_terms_days,
            'branch_id' => $invoice->branch_id,
            'reason' => 'نُسي بندٌ في أمر الشراء',
            'basis' => CustomerInvoiceRevision::ERROR,
            'items' => $lines,
        ];
    }

    private function edit(CustomerInvoice $invoice, array $form)
    {
        return $this->put(route('admin.customerInvoices.update', $invoice->id), $form);
    }

    public function test_a_boutique_piece_is_not_added_by_a_debit_note_until_its_snapshot_has_a_home(): void
    {
        $piece = Product::create(['business_id' => $this->shop->id, 'name' => 'فستان لمى', 'price' => 40, 'cost' => 0, 'quantity' => 3, 'active' => true, 'boutique_id' => $this->lama->id]);
        $invoice = $this->issued(['description' => 'توريد زهور', 'quantity' => 2, 'unit_price' => 50]);
        $entries = JournalEntry::count();

        $this->edit($invoice, $this->form($invoice, ['product_id' => $piece->id, 'description' => 'فستان لمى', 'quantity' => 1, 'unit_price' => 40, 'tax_rate' => 0]))
            ->assertSessionHasErrors();

        // لا مستندَ ولا تعديلَ ولا قيدَ ولا حركةَ مخزون — والفاتورةُ كما صدرت
        $this->assertSame(0, CustomerDebitNote::count());
        $this->assertSame(0, CustomerInvoiceRevision::count());
        $this->assertSame($entries, JournalEntry::count());
        $this->assertSame(3, (int) $piece->fresh()->quantity);
        $this->assertEquals(100.0, (float) $invoice->fresh()->effectiveTotal());
    }

    public function test_the_shops_own_product_is_still_added_by_a_debit_note(): void
    {
        $rose = Product::create(['business_id' => $this->shop->id, 'name' => 'باقة ورد', 'price' => 10, 'cost' => 4, 'quantity' => 50, 'active' => true]);
        $invoice = $this->issued(['description' => 'توريد زهور', 'quantity' => 2, 'unit_price' => 50]);

        $this->edit($invoice, $this->form($invoice, ['product_id' => $rose->id, 'description' => 'باقة ورد', 'quantity' => 2, 'unit_price' => 10, 'tax_rate' => 0]))
            ->assertSessionHasNoErrors();

        $this->assertEquals(20.0, (float) CustomerDebitNote::sole()->amount);
    }

    public function test_an_issued_line_is_corrected_without_asking_its_product_card_today(): void
    {
        // صدر البندُ لصنف المحلّ، ثمّ صار الصنفُ قطعةَ بوتيك — والبندُ القائمُ يُصحَّح
        $rose = Product::create(['business_id' => $this->shop->id, 'name' => 'باقة ورد', 'price' => 10, 'cost' => 4, 'quantity' => 50, 'active' => true]);
        $invoice = $this->issued(['product_id' => $rose->id, 'description' => 'باقة ورد', 'quantity' => 2, 'unit_price' => 10]);
        $rose->forceFill(['boutique_id' => $this->lama->id])->save();

        $this->edit($invoice, $this->form($invoice, null, ['quantity' => 3]))->assertSessionHasNoErrors();

        $this->assertEquals(10.0, (float) CustomerDebitNote::sole()->amount);
    }
}
