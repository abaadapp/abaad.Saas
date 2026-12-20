<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\SupplierSettlement;
use App\Models\User;
use App\Support\Ledger;
use App\Support\SupplierBillState;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use PHPUnit\Framework\Attributes\DataProvider;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * حالةُ سند المورّد المعروضة تُشتقّ في مكانٍ واحد (`SupplierBillState`) — والتصفيةُ على الخادم تعكسها.
 *
 * يُحرَس: كلُّ حالةٍ من الثمانٍ بجدولٍ (الملغى والمرفوض والمسودّة والمدفوع كلّيًّا وجزئيًّا وضمن التسوية ومستحقّ ومعتمد)،
 * وأنّ «التسوية الجاهزة» تنقل السندَ من «ضمن التسوية» إلى «مستحق»، وأنّ `scope` و`of` يتّفقان على كلّ سند،
 * وأنّ المتجرَ غيرَ المختار لا تصله خاصّيّةٌ جديدة (الصفحةُ كما كانت)، وأنّ المختارَ تصله الحقولُ بمرشِّحاتها، وعزلَ المتاجر.
 */
class TheSupplierBillStateIsDerivedOnceTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Supplier $supplier;

    private Branch $branch;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        // 10 شباط بتوقيت مسقط — شهرُ كانون الثاني جاهز وشباط يتجمّع
        Carbon::setTestNow('2027-02-10 10:00:00');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function shop(?string $mode = 'monthly'): void
    {
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o'.random_int(1, 99999).'@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);
        $this->actingAs($this->owner);

        if ($mode) {
            $this->post(route('admin.purchases.settings.billMode'), ['mode' => $mode, 'confirm' => 1])->assertSessionHasNoErrors();
        }
    }

    private function settlement(string $month): SupplierSettlement
    {
        return SupplierSettlement::firstOrCreate(
            ['business_id' => $this->shop->id, 'month' => $month, 'sequence' => 1],
            ['status' => 'مفتوحة'],
        );
    }

    /** سندٌ بحالته مباشرةً — الاشتقاقُ هو المختبَر لا مسارُ الإدخال */
    private function bill(array $over = []): SupplierInvoice
    {
        return SupplierInvoice::create($over + [
            'business_id' => $this->shop->id, 'supplier_id' => $this->supplier->id,
            'supplier_ref' => 'B-'.(++$this->n), 'issued_at' => '2027-01-15',
            'subtotal' => 100, 'tax' => 0, 'total' => 100, 'paid' => 0, 'status' => 'غير مدفوع',
            'approval_status' => 'معتمد', 'approved_at' => now(), 'purchase_nature' => 'direct_nonstock',
        ]);
    }

    /** @return array<string, array{0: array<string, mixed>, 1: string}> */
    public static function states(): array
    {
        return [
            'مسودة' => [['approval_status' => 'بانتظار الاعتماد', 'approved_at' => null], SupplierBillState::DRAFT],
            'مرفوض' => [['approval_status' => 'مرفوض', 'approved_at' => null], SupplierBillState::REJECTED],
            'ملغى' => [['approval_status' => 'ملغاة'], SupplierBillState::CANCELLED],
            'مدفوع بالكامل' => [['paid' => 100, 'status' => 'مدفوع'], SupplierBillState::PAID],
            'مدفوع جزئيًا' => [['paid' => 40, 'status' => 'جزئي'], SupplierBillState::PARTLY_PAID],
            'معتمد بلا استحقاق' => [['due_at' => '2027-03-01'], SupplierBillState::APPROVED],
            'معتمد بلا تاريخ' => [[], SupplierBillState::APPROVED],
            'مستحق بالتاريخ' => [['due_at' => '2027-02-10'], SupplierBillState::DUE],
            'مستحق متأخّر' => [['due_at' => '2027-01-20'], SupplierBillState::DUE],
        ];
    }

    /**
     */
    #[DataProvider('states')]
    public function test_each_state_is_derived_from_the_bill(array $over, string $expected): void
    {
        $this->shop('direct');
        $bill = $this->bill($over + ['settlement_mode' => 'direct']);

        $this->assertSame($expected, SupplierBillState::of($bill->fresh()));
        $this->assertTrue(SupplierInvoice::where('id', $bill->id)->where(fn ($q) => SupplierBillState::scope($q, $expected))->exists(), 'التصفيةُ تعكس الاشتقاق');

        foreach (SupplierBillState::ALL as $other) {
            if ($other !== $expected) {
                $this->assertFalse(SupplierInvoice::where('id', $bill->id)->where(fn ($q) => SupplierBillState::scope($q, $other))->exists(), "ولا تُعدّه «{$other}»");
            }
        }
    }

    public function test_a_monthly_bill_is_in_the_settlement_until_its_month_ends_then_due(): void
    {
        $this->shop('monthly');
        $jan = $this->settlement('2027-01');
        $feb = $this->settlement('2027-02');

        // شباط يتجمّع — لم يبلغ بدايةَ الشهر التالي
        $inFeb = $this->bill(['settlement_mode' => 'monthly', 'settlement_id' => $feb->id, 'issued_at' => '2027-02-02', 'due_at' => '2027-02-05']);
        // كانون الثاني جاهز (بدأ شباط) ولم يُسدَّد منه شيء
        $inJan = $this->bill(['settlement_mode' => 'monthly', 'settlement_id' => $jan->id]);
        // مسدَّدٌ بعضُه: حالةُ الدفع تغلب
        $part = $this->bill(['settlement_mode' => 'monthly', 'settlement_id' => $jan->id, 'paid' => 30, 'status' => 'جزئي']);

        $this->assertSame(SupplierBillState::IN_SETTLEMENT, SupplierBillState::of($inFeb->fresh()), 'ولو حلّ استحقاقُه: التسويةُ هي التي تسدّد');
        $this->assertSame(SupplierBillState::DUE, SupplierBillState::of($inJan->fresh()));
        $this->assertSame(SupplierBillState::PARTLY_PAID, SupplierBillState::of($part->fresh()));

        // ومن الحدّ نفسِه: لحظةُ بداية الشهر بتوقيت مسقط (20:00 بتوقيت UTC من آخر يوم)
        Carbon::setTestNow(Carbon::parse('2027-02-28 19:59:59', 'UTC'));
        $this->assertSame(SupplierBillState::IN_SETTLEMENT, SupplierBillState::of($this->bill(['settlement_mode' => 'monthly', 'settlement_id' => $feb->id])->fresh()));
        Carbon::setTestNow(Carbon::parse('2027-02-28 20:00:00', 'UTC'));
        $this->assertSame(SupplierBillState::DUE, SupplierBillState::of($this->bill(['settlement_mode' => 'monthly', 'settlement_id' => $feb->id])->fresh()));
    }

    public function test_the_filter_and_the_derivation_agree_on_every_bill(): void
    {
        $this->shop('monthly');
        $jan = $this->settlement('2027-01');
        $feb = $this->settlement('2027-02');
        foreach (self::states() as [$over]) {
            $this->bill($over + ['settlement_mode' => 'direct']);
        }
        $this->bill(['settlement_mode' => 'monthly', 'settlement_id' => $jan->id]);
        $this->bill(['settlement_mode' => 'monthly', 'settlement_id' => $feb->id]);
        $this->bill(['settlement_mode' => 'monthly', 'settlement_id' => $feb->id, 'due_at' => '2027-02-01']);

        $all = SupplierInvoice::where('business_id', $this->shop->id)->with('settlement')->get();
        $seen = [];

        foreach (SupplierBillState::ALL as $state) {
            $byScope = SupplierInvoice::where('business_id', $this->shop->id)->where(fn ($q) => SupplierBillState::scope($q, $state))->pluck('id')->sort()->values()->all();
            $byOf = $all->filter(fn ($i) => SupplierBillState::of($i) === $state)->pluck('id')->sort()->values()->all();
            $this->assertSame($byOf, $byScope, "«{$state}»: التصفيةُ تطابق الاشتقاق");
            $seen = array_merge($seen, $byScope);
        }

        $this->assertCount($all->count(), array_unique($seen), 'كلُّ سندٍ في حالةٍ واحدة بالضبط');
    }

    public function test_an_unchosen_shop_gets_none_of_the_new_props(): void
    {
        $this->shop(null);
        $this->bill();

        $this->get(route('admin.purchases.invoices', ['state' => 'مستحق', 'nature' => 'stock', 'branch' => 1]))->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('Admin/Purchases/Invoices')
                ->missing('supplierBills')->missing('billSettings')->missing('stockProducts')
                ->missing('invoices.0.bill')
                ->where('filters', fn ($f) => ! isset($f['state']) && ! isset($f['nature']) && ! isset($f['branch']))
                ->has('invoices', 1));

        $id = SupplierInvoice::where('business_id', $this->shop->id)->value('id');
        $this->get(route('admin.purchases.invoices.show', $id))->assertOk()
            ->assertInertia(fn (Assert $p) => $p->missing('supplierBills')->missing('invoice.bill'));
    }

    public function test_the_current_mode_comes_only_when_the_dialog_asks_for_it(): void
    {
        $this->shop(null);

        // لا في الحمولة الأولى
        $this->get(route('admin.purchases.invoices'))->assertInertia(fn (Assert $p) => $p->missing('billSettings'));
        // وبطلبٍ جزئيٍّ نالها
        $version = $this->get(route('admin.purchases.invoices'))->viewData('page')['version'];
        $this->get(route('admin.purchases.invoices'), ['X-Inertia' => 'true', 'X-Inertia-Version' => (string) $version,
            'X-Inertia-Partial-Component' => 'Admin/Purchases/Invoices', 'X-Inertia-Partial-Data' => 'billSettings'])
            ->assertOk()->assertJsonPath('props.billSettings.mode', null);
    }

    public function test_a_chosen_shop_gets_state_nature_branch_account_and_settlement(): void
    {
        $this->shop('monthly');
        $jan = $this->settlement('2027-01');
        $bill = $this->bill(['settlement_mode' => 'monthly', 'settlement_id' => $jan->id, 'branch_id' => $this->branch->id, 'purchase_nature' => 'stock']);
        $other = $this->bill(['branch_id' => null, 'purchase_nature' => 'operating', 'expense_type' => 'إيجار']);

        $this->get(route('admin.purchases.invoices'))->assertOk()->assertInertia(fn (Assert $p) => $p
            ->where('supplierBills.mode', 'monthly')
            ->has('supplierBills.since')
            ->has('supplierBills.natures', 5)
            ->where('supplierBills.natures.3.available', false)
            ->where('supplierBills.natures.3.note', fn ($n) => str_contains($n, 'البوتيك'))
            ->where('supplierBills.natures.4.available', false)
            ->where('supplierBills.banner.id', $jan->id)
            ->where('supplierBills.banner.needs_approval', true)
            ->has('supplierBills.branches', 1)
            ->missing('stockProducts')->etc());

        // وبمرشِّحاتها
        $ids = fn (array $q) => collect($this->get(route('admin.purchases.invoices', $q))->inertiaProps('invoices'))->pluck('id')->all();
        $this->assertSame([$bill->id], $ids(['nature' => 'stock']));
        $this->assertSame([$bill->id], $ids(['branch' => $this->branch->id]));
        $this->assertSame([$other->id], $ids(['nature' => 'operating']));
        $this->assertSame([$bill->id], $ids(['state' => SupplierBillState::DUE, 'nature' => 'stock']));

        $row = collect($this->get(route('admin.purchases.invoices'))->inertiaProps('invoices'))->firstWhere('id', $bill->id);
        $this->assertSame(['state', 'nature', 'branch', 'branch_id', 'account', 'paid', 'remaining', 'approved_at', 'last_paid_at', 'settlement'], array_keys($row['bill']));
        $this->assertSame(SupplierBillState::DUE, $row['bill']['state']);
        $this->assertSame($jan->id, $row['bill']['settlement']['id']);
        $this->assertSame(100.0, (float) $row['bill']['remaining']);
    }

    public function test_the_show_page_carries_the_bill_for_a_chosen_shop_only(): void
    {
        $this->shop('direct');
        $bill = $this->bill(['settlement_mode' => 'direct', 'branch_id' => $this->branch->id]);

        $this->get(route('admin.purchases.invoices.show', $bill->id))->assertOk()->assertInertia(fn (Assert $p) => $p
            ->where('invoice.bill.state', SupplierBillState::APPROVED)
            ->where('invoice.bill.branch', 'الرئيسي')
            ->where('supplierBills.mode', 'direct')
            ->where('supplierBills.canReverse', true)->etc());
    }

    public function test_another_shops_bills_never_appear(): void
    {
        $this->shop('monthly');
        $mine = $this->bill();
        $myShop = $this->shop;
        $this->shop('monthly');
        $theirs = $this->bill();

        $ids = collect($this->get(route('admin.purchases.invoices', ['state' => SupplierBillState::APPROVED]))->inertiaProps('invoices'))->pluck('id')->all();
        $this->assertSame([$theirs->id], $ids);
        $this->assertNotSame($myShop->id, $this->shop->id);
        $this->get(route('admin.purchases.invoices.show', $mine->id))->assertNotFound();
    }
}
