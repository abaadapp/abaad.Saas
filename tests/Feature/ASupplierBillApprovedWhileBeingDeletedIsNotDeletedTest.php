<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\Ledger;
use App\Support\SupplierBillMode;
use App\Support\SupplierInvoices;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * ═══ سندٌ اعتُمد بين فحص حذفه وحذفه لا يُحذف ═══
 *
 * `SupplierInvoiceController::destroy` كان يسأل «أمعتمَدٌ؟ أسُدّد منه؟ أله قيد؟» على نسخةٍ قُرئت بلا معاملةٍ ولا
 * قفل، ثمّ يحذف الصفّ. فاعتمادٌ يقع بين السؤال والحذف يرحّل قيدَ السند ثمّ يُمحى السندُ من تحته: ذمّةٌ للمورّد في
 * الدفتر بلا ورقةٍ تفسّرها. والأسئلةُ تُعاد الآن تحت قفل المتجر فالسند — ترتيبُ `SupplierInvoices::approve`.
 *
 * والترتيبُ يُصنع في عمليّةٍ واحدة: أوّلُ سؤالٍ عن قيد السند في طلب الحذف (وهو آخرُ الفحوص قبل القفل) يعتمده
 * بعده اعتمادٌ حقيقيّ — فالفحصُ المسبق يرى «منتظِر بلا قيد» والقفلُ يرى «معتمَد وله قيد».
 */
class ASupplierBillApprovedWhileBeingDeletedIsNotDeletedTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
    }

    /** @return array<string, array{?string, string}> */
    public static function modes(): array
    {
        return [
            'بلا طريقة (القديم)' => [null, SupplierBillMode::LEGACY],
            'التسوية الشهريّة' => [SupplierBillMode::MONTHLY, SupplierBillMode::MONTHLY],
        ];
    }

    private function pendingBill(?string $mode, string $expected, ?string $paper = null): SupplierInvoice
    {
        $this->shop = Business::create(['name' => 'متجر السندات', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        if ($mode !== null) {
            Setting::create(['business_id' => $this->shop->id, 'key' => SupplierBillMode::KEY,
                'value' => json_encode(['mode' => $mode, 'since' => '2020-01-01T00:00:00+04:00'])]);
        }
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o'.random_int(1, 99999).'@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($this->owner);
        $this->assertSame($expected, SupplierBillMode::of($this->shop->id));

        $supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);

        return SupplierInvoice::create(['business_id' => $this->shop->id, 'supplier_id' => $supplier->id,
            'supplier_ref' => 'R-'.random_int(1000, 99999), 'issued_at' => now()->toDateString(),
            'subtotal' => 300, 'tax' => 0, 'total' => 300, 'approval_status' => SupplierInvoices::PENDING,
            'purchase_nature' => $mode === null ? null : 'direct_nonstock', 'attachment' => $paper]);
    }

    #[DataProvider('modes')]
    public function test_a_bill_approved_between_the_check_and_the_delete_stays_with_its_entry(?string $mode, string $expected): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('supplier-bills/p.pdf', "%PDF-1.4\n%%EOF\n");
        $bill = $this->pendingBill($mode, $expected, 'supplier-bills/p.pdf');

        $approved = false;
        DB::listen(function (QueryExecuted $q) use (&$approved, $bill) {
            if ($approved || ! str_contains($q->sql, '"journal_entries"') || ! str_contains($q->sql, 'exists')) {
                return;
            }
            $approved = true;
            SupplierInvoices::approve($bill->fresh(), $this->owner);
        });

        $this->delete(route('admin.purchases.invoices.destroy', $bill->id))
            ->assertSessionHas('toast', ['msg' => 'سندٌ معتمَد لا يُحذف — أَلغِه فيُعكس قيدُه', 'type' => 'warning']);

        $this->assertTrue($approved, 'لم يقع الترتيبُ المقصود');

        $fresh = SupplierInvoice::find($bill->id);
        $this->assertNotNull($fresh, 'حُذف سندٌ اعتُمد وقيدُه في الدفتر');
        $this->assertSame(SupplierInvoices::APPROVED, $fresh->approval_status);
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)
            ->where('sourceable_type', SupplierInvoice::class)->where('sourceable_id', $bill->id)->count());
        // ولا قيدَ لسندِ مورّدٍ بلا سنده
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)
            ->where('sourceable_type', SupplierInvoice::class)
            ->whereNotIn('sourceable_id', SupplierInvoice::where('business_id', $this->shop->id)->pluck('id'))->count(), 'قيدٌ يتيم');
        $this->assertTrue(Storage::disk('local')->exists('supplier-bills/p.pdf'), 'مُحيت ورقةُ سندٍ باقٍ');
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);
    }

    #[DataProvider('modes')]
    public function test_a_pending_bill_nobody_touched_is_deleted_with_its_paper_as_before(?string $mode, string $expected): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('supplier-bills/p.pdf', "%PDF-1.4\n%%EOF\n");
        $bill = $this->pendingBill($mode, $expected, 'supplier-bills/p.pdf');
        $entries = JournalEntry::where('business_id', $this->shop->id)->count();

        $this->delete(route('admin.purchases.invoices.destroy', $bill->id))
            ->assertSessionHas('toast', ['msg' => 'حُذف السند', 'type' => 'warning']);

        $this->assertNull(SupplierInvoice::find($bill->id));
        $this->assertFalse(Storage::disk('local')->exists('supplier-bills/p.pdf'));
        $this->assertSame($entries, JournalEntry::where('business_id', $this->shop->id)->count());
    }

    public function test_an_approved_bill_is_still_refused_before_any_lock(): void
    {
        $bill = $this->pendingBill(null, SupplierBillMode::LEGACY);
        SupplierInvoices::approve($bill, $this->owner);

        $this->delete(route('admin.purchases.invoices.destroy', $bill->id))
            ->assertSessionHas('toast', ['msg' => 'سندٌ معتمَد لا يُحذف — أَلغِه فيُعكس قيدُه', 'type' => 'warning']);

        $this->assertNotNull(SupplierInvoice::find($bill->id));
    }

    public function test_a_bill_of_another_shop_is_not_found(): void
    {
        $theirs = $this->pendingBill(null, SupplierBillMode::LEGACY);
        $other = Business::create(['name' => 'متجر آخر', 'type' => 'عام', 'status' => 'نشط']);
        $this->actingAs(User::create(['business_id' => $other->id, 'name' => 'غريب', 'email' => 'x'.random_int(1, 99999).'@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']));

        $this->delete(route('admin.purchases.invoices.destroy', $theirs->id))->assertNotFound();
        $this->assertNotNull(SupplierInvoice::find($theirs->id));
    }
}
