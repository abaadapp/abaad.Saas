<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * متجرٌ لم يختر طريقةً لسندات الموردين يبقى قيدُه حرفًا كما كان — اعتمادًا وسدادًا وإلغاءً، مسجَّلًا ضريبيًّا وغيرَ مسجَّل.
 *
 * حارسٌ كُتب أوّلًا ويمرّ على main كما يمرّ بعد الميزة: القيودُ المتوقَّعة مكتوبةٌ في الاختبار نفسِه لا مقروءةٌ من الكود.
 * ولا يقرأ أيَّ عمودٍ جديد، فيعمل على الفرعين.
 */
class AShopWithoutAModeKeepsTodaysSupplierBillPostingsTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private Supplier $supplier;

    private Business $shop;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function shop(bool $vat): void
    {
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => $vat ? '1' : '0']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o'.random_int(1, 99999).'@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);
        $this->actingAs($this->owner);
    }

    private function invoice(float $subtotal, float $tax): SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'G-'.random_int(1000, 99999),
            'issued_at' => '2027-02-10', 'subtotal' => $subtotal, 'tax' => $tax,
        ])->assertSessionHasNoErrors();

        return SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    /** @return list<array{string, list<string>}> مصدرُ كلّ قيدٍ وسطورُه «حساب:مدين:دائن» مرتَّبةً */
    private function postings(): array
    {
        return JournalEntry::where('business_id', $this->shop->id)->with('lines.account')->orderBy('id')->get()
            ->map(function (JournalEntry $e) {
                $lines = $e->lines->map(fn ($l) => $l->account->system_key.':'.number_format((float) $l->debit, 3, '.', '').':'.number_format((float) $l->credit, 3, '.', ''))
                    ->sort()->values()->all();

                return [(string) $e->source, $lines];
            })->all();
    }

    public function test_an_unregistered_shop_posts_the_whole_amount_to_inventory_and_pays_from_cash(): void
    {
        $this->shop(false);
        $inv = $this->invoice(100, 5);
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.invoices.pay', $inv->id), [
            'amount' => 40, 'paid_at' => '2027-02-10', 'from' => 'cash', 'request_key' => 'k-1',
        ])->assertSessionHasNoErrors();

        $this->assertSame([
            ['سند مورّد', ['inventory:105.000:0.000', 'payable:0.000:105.000']],
            ['سداد مورّد', ['cash:0.000:40.000', 'payable:40.000:0.000']],
        ], $this->postings());
        $this->assertSame(40.0, (float) $inv->fresh()->paid);
    }

    public function test_a_registered_shop_posts_the_tax_to_input_tax_and_the_rest_to_inventory(): void
    {
        $this->shop(true);
        $inv = $this->invoice(100, 5);
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();

        $this->assertSame([
            ['سند مورّد', ['inventory:100.000:0.000', 'payable:0.000:105.000', 'tax_input:5.000:0.000']],
        ], $this->postings());
    }

    public function test_cancelling_an_unpaid_invoice_reverses_the_same_lines(): void
    {
        $this->shop(true);
        $inv = $this->invoice(100, 5);
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.invoices.cancel', $inv->id), ['reason' => 'خطأ'])->assertSessionHasNoErrors();

        $p = $this->postings();
        $this->assertCount(2, $p);
        $this->assertSame(['inventory:0.000:100.000', 'payable:105.000:0.000', 'tax_input:0.000:5.000'], $p[1][1]);
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());
    }
}
