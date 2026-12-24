<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\Bank;
use App\Support\Ledger;
use App\Support\SupplierBillMode;
use App\Support\SupplierInvoices;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * ═══ سندٌ أُلغي بين قراءته وقفله لا يُسدَّد ═══
 *
 * `SupplierInvoiceController::pay` (المتجرُ بلا طريقة، والمتجرُ الذي اختار التسويةَ الشهريّة — كلاهما يمرّ بالفرع
 * القديم) كان يسأل «أمعتمَدٌ؟» على نسخةٍ قُرئت قبل المعاملة، ثمّ يقفل المتجرَ والسندَ ويعيد سؤالَ المستحقّ والمفتاح
 * وحدهما. فإلغاءٌ يقع بين القراءة والقفل يمضي بعده السداد: نقدٌ يخرج مقابل سندٍ ملغًى عُكس قيدُه، ولا شاشةَ في هذا
 * الوضع تعكس الدفعة. والصرفُ المباشر يعيد السؤال تحت القفل (`SupplierPayments::postPayment`) فيُحرَس هنا كما هو.
 *
 * والترتيبُ يُصنع في عمليّةٍ واحدة: أوّلُ قراءةٍ للسند في طلب السداد يُلغيه قبلها إلغاءٌ حقيقيّ (`SupplierInvoices::cancel`
 * بعكس قيده) — فالفحصُ المسبق يرى «معتمَد» والقفلُ يرى «ملغاة». والتداخلُ الحقيقيّ بعمليّتين على PostgreSQL في
 * `TwoHandsCancellingAndPayingOneSupplierBillTest`.
 */
class ASupplierBillCancelledWhileBeingPaidIsNotPaidTest extends TestCase
{
    use RefreshDatabase;

    private const REFUSAL = 'لا يُسدَّد سندٌ لم يُعتمد — اعتمده أوّلًا.';

    private Business $shop;

    private User $owner;

    private ?BankAccount $bank = null;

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
            'الصرف المباشر' => [SupplierBillMode::DIRECT, SupplierBillMode::DIRECT],
        ];
    }

    private function scene(?string $mode, string $expected): SupplierInvoice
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

        // الطريقةُ هي المقصودة — لا يمرّ اختبارٌ على فرعٍ غير فرعه
        $this->assertSame($expected, SupplierBillMode::of($this->shop->id));

        Ledger::post($this->shop->id, 'رصيد افتتاحي', [
            ['account' => 'cash', 'debit' => 1000],
            ['account' => 'capital', 'credit' => 1000],
        ]);
        if ($mode === SupplierBillMode::DIRECT) {
            $this->post(route('admin.finance.banks.store'), ['bank_name' => 'بنك', 'opening_balance' => 1000, 'opening_date' => '2020-01-01'])->assertSessionHasNoErrors();
            $this->bank = BankAccount::where('business_id', $this->shop->id)->firstOrFail();
        }

        $supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);
        $bill = SupplierInvoice::create(['business_id' => $this->shop->id, 'supplier_id' => $supplier->id,
            'supplier_ref' => 'R-'.random_int(1000, 99999), 'issued_at' => now()->toDateString(),
            'subtotal' => 300, 'tax' => 0, 'total' => 300, 'approval_status' => SupplierInvoices::PENDING,
            // ومتجرٌ بلا طريقةٍ لا يصنّف سنداته (الطبيعةُ بعد الاختيار)
            'purchase_nature' => $mode === null ? null : 'direct_nonstock']);

        return SupplierInvoices::approve($bill, $this->owner);
    }

    /** @return array{cash: float, bank: ?float} */
    private function money(): array
    {
        return [
            'cash' => Ledger::balance($this->shop->id, 'cash'),
            'bank' => $this->bank ? round(Bank::leaf($this->shop->id, $this->bank->id)->balance(), 3) : null,
        ];
    }

    private function payload(): array
    {
        return ['amount' => 300, 'paid_at' => now()->toDateString(), 'from' => $this->bank ? 'bank' : 'cash',
            'request_key' => 'PAY-CANCEL-RACE'] + ($this->bank ? ['bank_account_id' => $this->bank->id] : []);
    }

    #[DataProvider('modes')]
    public function test_a_bill_cancelled_between_the_check_and_the_lock_is_refused_and_nothing_leaves_the_till(?string $mode, string $expected): void
    {
        $bill = $this->scene($mode, $expected);
        $before = $this->money();
        $entries = JournalEntry::where('business_id', $this->shop->id)->count();

        // أوّلُ قراءةٍ للسند في طلب السداد: يدٌ أخرى تُلغيه إلغاءً حقيقيًّا (قيدُه يُعكس) قبل أن يبلغ الطلبُ قفلَه
        $cancelled = false;
        DB::listen(function (QueryExecuted $q) use (&$cancelled, $bill) {
            if ($cancelled || ! str_starts_with($q->sql, 'select * from "supplier_invoices"')) {
                return;
            }
            $cancelled = true;
            SupplierInvoices::cancel($bill->fresh(), 'أُلغي أثناء السداد', $this->owner);
        });

        $this->post(route('admin.purchases.invoices.pay', $bill->id), $this->payload())
            ->assertSessionHasErrors(['amount' => self::REFUSAL]);

        $this->assertTrue($cancelled, 'لم يقع الترتيبُ المقصود');

        $fresh = $bill->fresh();
        $this->assertSame(SupplierInvoices::CANCELLED, $fresh->approval_status, 'السندُ بقي ملغًى');
        $this->assertSame(0.0, (float) $fresh->paid, 'لا مدفوعَ على سندٍ ملغًى');
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->where('source', 'سداد مورّد')->count(), 'قيدُ سدادٍ على سندٍ ملغًى');
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->where('request_key', 'PAY-CANCEL-RACE')->count());
        $this->assertSame($before, $this->money(), 'خرج مالٌ مقابل سندٍ ملغًى');

        // قيدُ السند معكوسٌ وعكسُه قائم — والإلغاءُ وحده كتب: قيدٌ واحد هو العكس
        $posted = JournalEntry::where('business_id', $this->shop->id)->where('source', 'سند مورّد')
            ->where('sourceable_type', SupplierInvoice::class)->where('sourceable_id', $bill->id)->whereNull('reverses_id')->sole();
        $this->assertNotNull($posted->reversed_at);
        $this->assertSame(1, JournalEntry::where('reverses_id', $posted->id)->count());
        $this->assertSame($entries + 1, JournalEntry::where('business_id', $this->shop->id)->count());
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);
    }

    #[DataProvider('modes')]
    public function test_an_approved_bill_untouched_by_a_cancel_is_still_paid_as_before(?string $mode, string $expected): void
    {
        $bill = $this->scene($mode, $expected);

        $this->post(route('admin.purchases.invoices.pay', $bill->id), $this->payload())->assertSessionHasNoErrors();

        $this->assertSame(300.0, (float) $bill->fresh()->paid);
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->where('source', 'سداد مورّد')->count());
    }
}
