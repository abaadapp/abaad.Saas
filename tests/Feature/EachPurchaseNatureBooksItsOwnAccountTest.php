<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Product;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\Ledger;
use App\Support\Profitability;
use App\Support\SupplierBillMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * طبيعةُ الشراء على سند المورّد توجّه قيدَ اعتماده — لمتجرٍ اختار طريقتَه وحده.
 *
 * تشغيليّةٌ ← حسابُ نوع المصروف، مباشرةٌ غيرُ مخزونيّة ← 5150، مخزونيّةٌ ← المخزون (بتجاوزٍ إن لم تُستلم).
 * والتكلفةُ تصل الربحَ مرّةً واحدة، والسدادُ لا يغيّره. وما يُردّ لا يكتب شيئًا.
 */
class EachPurchaseNatureBooksItsOwnAccountTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Supplier $supplier;

    private Branch $branch;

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

    private function shop(bool $vat, ?string $mode = SupplierBillMode::DIRECT): void
    {
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => $vat ? '1' : '0']);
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

    private function store(array $over = []): ?SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.store'), $over + [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'N-'.random_int(1000, 99999),
            'issued_at' => '2027-02-10', 'subtotal' => 100, 'tax' => 5,
        ]);

        return SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->first();
    }

    /** @return list<string> سطورُ آخرِ قيدٍ للمتجر «حساب:مدين:دائن» مرتَّبة */
    private function lastEntry(): array
    {
        $e = JournalEntry::where('business_id', $this->shop->id)->with('lines.account')->latest('id')->firstOrFail();

        return $e->lines->map(fn ($l) => $l->account->system_key.':'.number_format((float) $l->debit, 3, '.', '').':'.number_format((float) $l->credit, 3, '.', ''))
            ->sort()->values()->all();
    }

    private function nothingWritten(): void
    {
        $this->assertSame(0, SupplierInvoice::where('business_id', $this->shop->id)->count());
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count());
    }

    private function profit(): array
    {
        return Profitability::summary($this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01'));
    }

    /** صافي الدفتر: إيراد − مصروف من السطور مباشرةً (قائمةُ دخلٍ مستقلّة عن اللوحة) */
    private function ledgerNet(): float
    {
        $rows = JournalLine::query()->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->where('accounts.business_id', $this->shop->id)->whereIn('accounts.type', ['إيراد', 'مصروف'])
            ->get(['accounts.type', 'journal_lines.debit', 'journal_lines.credit']);

        return round($rows->sum(fn ($r) => $r->type === 'إيراد' ? $r->credit - $r->debit : $r->credit - $r->debit), 3);
    }

    public function test_operating_posts_the_expense_type_account_for_both_vat_states(): void
    {
        foreach ([[false, ['payable:0.000:105.000', 'rent:105.000:0.000']], [true, ['payable:0.000:105.000', 'rent:100.000:0.000', 'tax_input:5.000:0.000']]] as [$vat, $expected]) {
            $this->shop($vat);
            $inv = $this->store(['purchase_nature' => 'operating', 'expense_type' => 'إيجار']);
            $this->assertSame('operating', $inv->purchase_nature);
            $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();
            $this->assertSame($expected, $this->lastEntry());
        }
    }

    public function test_direct_nonstock_posts_to_direct_purchases_for_both_vat_states(): void
    {
        foreach ([[false, ['direct_purchases:105.000:0.000', 'payable:0.000:105.000']], [true, ['direct_purchases:100.000:0.000', 'payable:0.000:105.000', 'tax_input:5.000:0.000']]] as [$vat, $expected]) {
            $this->shop($vat);
            $inv = $this->store(['purchase_nature' => 'direct_nonstock']);
            $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();
            $this->assertSame($expected, $this->lastEntry());
        }
    }

    public function test_stock_without_a_receipt_is_blocked_until_an_override_then_posts_inventory(): void
    {
        $this->shop(true);
        $inv = $this->store(['purchase_nature' => 'stock', 'branch_id' => $this->branch->id]);
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasErrors('approve');
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count());

        $this->post(route('admin.purchases.invoices.approve', $inv->id), ['override_reason' => 'بضاعة وصلت'])->assertSessionHasNoErrors();
        $this->assertSame(['inventory:100.000:0.000', 'payable:0.000:105.000', 'tax_input:5.000:0.000'], $this->lastEntry());
    }

    /** قرارُ المالك 2026-12-29: من اختار طريقتَه لا يُسجَّل له سندٌ بلا طبيعة — يُسأل في الخادم لا في الشاشة وحدها */
    public function test_a_bill_without_a_nature_is_refused_in_a_chosen_shop(): void
    {
        $this->shop(false);
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'NO-NATURE', 'issued_at' => '2027-02-05', 'subtotal' => 100, 'tax' => 5,
        ])->assertSessionHasErrors('purchase_nature');
        $this->assertSame(0, SupplierInvoice::where('business_id', $this->shop->id)->count());
    }

    /** وما كُتب معلَّقًا قبل الاختيار يُصنَّف عند اعتماده — وإلّا قُيّد مخزونًا ولم تبلغ تكلفتُه الربح */
    public function test_a_bill_written_before_the_choice_is_classified_when_it_is_approved(): void
    {
        $this->shop(false);
        $inv = SupplierInvoice::create(['business_id' => $this->shop->id, 'supplier_id' => $this->supplier->id, 'supplier_ref' => 'OLD-1',
            'issued_at' => '2027-02-05', 'subtotal' => 100, 'tax' => 5, 'total' => 105, 'approval_status' => 'بانتظار الاعتماد']);
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasErrors('purchase_nature');
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count());
        $this->post(route('admin.purchases.invoices.approve', $inv->id), ['purchase_nature' => 'direct_nonstock'])->assertSessionHasNoErrors();
        $this->assertSame(['direct_purchases:105.000:0.000', 'payable:0.000:105.000'], $this->lastEntry());
    }

    public function test_the_cost_reaches_profit_once_and_paying_never_changes_it(): void
    {
        foreach (['operating', 'direct_nonstock'] as $nature) {
            $this->shop(true);
            $before = $this->profit();
            $inv = $this->store(['purchase_nature' => $nature, 'expense_type' => 'صيانة']);
            $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();

            $after = $this->profit();
            $this->assertSame(round($before['expenses'] + 100, 3), round($after['expenses'], 3), $nature);
            $this->assertSame(round($before['net_profit'] - 100, 3), round($after['net_profit'], 3), $nature);
            $this->assertSame(-100.0, $this->ledgerNet(), 'قائمة الدخل من الدفتر: '.$nature);

            $this->post(route('admin.purchases.invoices.pay', $inv->id), [
                'amount' => 105, 'paid_at' => '2027-02-10', 'from' => 'cash', 'request_key' => 'p-'.$nature,
            ])->assertSessionHasNoErrors();
            $this->assertSame(round($after['net_profit'], 3), round($this->profit()['net_profit'], 3), 'السداد غيّر الربح');
            $this->assertSame(-100.0, $this->ledgerNet());
            $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());
        }
    }

    public function test_stock_purchase_never_touches_profit_at_approval(): void
    {
        $this->shop(true);
        $before = $this->profit();
        $inv = $this->store(['purchase_nature' => 'stock', 'branch_id' => $this->branch->id]);
        $this->post(route('admin.purchases.invoices.approve', $inv->id), ['override_reason' => 'x'])->assertSessionHasNoErrors();
        $this->assertSame($before['net_profit'], $this->profit()['net_profit']);
        $this->assertSame(0.0, $this->ledgerNet());
    }

    public function test_refusals_write_nothing(): void
    {
        $this->shop(false);
        $costly = Product::create(['business_id' => $this->shop->id, 'name' => 'صنف', 'price' => 10, 'cost' => 4]);
        $free = Product::create(['business_id' => $this->shop->id, 'name' => 'خدمة', 'price' => 10, 'cost' => 0]);

        foreach ([
            ['purchase_nature' => 'boutique'],
            ['purchase_nature' => 'fixed_asset'],
            ['purchase_nature' => 'operating'],
            ['purchase_nature' => 'stock'],
            ['purchase_nature' => 'operating', 'expense_type' => 'إيجار', 'product_id' => $costly->id],
            ['purchase_nature' => 'direct_nonstock', 'product_id' => $costly->id],
        ] as $payload) {
            $this->store($payload);
            $this->nothingWritten();
        }

        // وما سوى ذلك يمرّ: صنفٌ بلا تكلفة في بطاقته
        $this->assertNotNull($this->store(['purchase_nature' => 'direct_nonstock', 'product_id' => $free->id]));
    }

    public function test_an_unchosen_shop_cannot_name_a_nature(): void
    {
        $this->shop(false, null);
        $this->store(['purchase_nature' => 'operating', 'expense_type' => 'إيجار']);
        $this->nothingWritten();

        // ومن لم يسمّ طبيعةً يمضي كما كان، ولو أرسل حقولَها
        $inv = $this->store(['branch_id' => $this->branch->id, 'expense_type' => 'إيجار']);
        $this->assertNull($inv->purchase_nature);
        $this->assertNull($inv->expense_type);
        $this->assertNull($inv->branch_id);
    }

    public function test_another_shops_branch_and_product_are_refused(): void
    {
        $this->shop(false);
        $other = Business::create(['name' => 'جار', 'type' => 'عام', 'status' => 'نشط']);
        $theirBranch = Branch::create(['business_id' => $other->id, 'name' => 'ب']);
        $theirProduct = Product::create(['business_id' => $other->id, 'name' => 'ص', 'price' => 1, 'cost' => 0]);

        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'X1', 'issued_at' => '2027-02-10', 'subtotal' => 10,
            'purchase_nature' => 'stock', 'branch_id' => $theirBranch->id,
        ])->assertSessionHasErrors('branch_id');
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'X2', 'issued_at' => '2027-02-10', 'subtotal' => 10,
            'purchase_nature' => 'direct_nonstock', 'product_id' => $theirProduct->id,
        ])->assertSessionHasErrors('product_id');
        $this->nothingWritten();
    }

    public function test_another_shops_invoice_is_out_of_reach(): void
    {
        $this->shop(false);
        $inv = $this->store(['purchase_nature' => 'direct_nonstock']);
        $this->shop(false);
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertNotFound();
        $this->assertSame(0, JournalEntry::where('business_id', $inv->business_id)->count());
    }

    public function test_a_closed_period_and_a_filed_vat_period_refuse_and_write_nothing(): void
    {
        foreach (['books_closed_through', 'vat_filed_through'] as $key) {
            $this->shop(true);
            $inv = $this->store(['purchase_nature' => 'operating', 'expense_type' => 'إيجار']);
            Setting::create(['business_id' => $this->shop->id, 'key' => $key, 'value' => '2027-02-28']);
            $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasErrors('approve');
            $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count(), $key);
            $this->assertNotSame('معتمد', $inv->fresh()->approval_status);
        }
    }

    public function test_the_mode_is_snapshotted_on_the_invoice_and_a_switch_never_moves_an_approved_one(): void
    {
        $this->shop(false, SupplierBillMode::DIRECT);
        $a = $this->store(['purchase_nature' => 'direct_nonstock']);
        $this->post(route('admin.purchases.invoices.approve', $a->id))->assertSessionHasNoErrors();
        $b = $this->store(['purchase_nature' => 'direct_nonstock']);

        $this->post(route('admin.purchases.settings.billMode'), ['mode' => 'monthly', 'confirm' => 1])->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.invoices.approve', $b->id))->assertSessionHasNoErrors();

        $this->assertSame('direct', $a->fresh()->settlement_mode);
        $this->assertSame('monthly', $b->fresh()->settlement_mode);
    }

    public function test_the_mode_needs_confirmation_and_the_toggle_permission_and_is_logged(): void
    {
        $this->shop(false, null);
        $this->post(route('admin.purchases.settings.billMode'), ['mode' => 'direct'])->assertSessionHasErrors('confirm');
        $this->assertNull(SupplierBillMode::chosen($this->shop->id));

        $clerk = User::create(['business_id' => $this->shop->id, 'name' => 'م', 'email' => 'c@abaad.om', 'password' => bcrypt('x'),
            'role' => 'custom', 'status' => 'نشط', 'permissions' => ['dashboard', 'purchases']]);
        $this->actingAs($clerk)->post(route('admin.purchases.settings.billMode'), ['mode' => 'direct', 'confirm' => 1])->assertForbidden();
        $this->assertNull(SupplierBillMode::chosen($this->shop->id));

        $this->actingAs($this->owner)->post(route('admin.purchases.settings.billMode'), ['mode' => 'direct', 'confirm' => 1])->assertSessionHasNoErrors();
        $this->assertSame('direct', SupplierBillMode::chosen($this->shop->id));
        $this->assertSame(1, ActivityLog::where('business_id', $this->shop->id)->where('description', 'like', '%طريقة سندات الموردين%')->count());

        // وإعادةُ الاختيار نفسِه لا تُكتب ولا تُقيَّد
        $this->post(route('admin.purchases.settings.billMode'), ['mode' => 'direct', 'confirm' => 1])->assertSessionHasNoErrors();
        $this->assertSame(1, ActivityLog::where('business_id', $this->shop->id)->where('description', 'like', '%طريقة سندات الموردين%')->count());

        // والإعدادُ في متجرٍ لا يمسّ جاره
        $other = Business::create(['name' => 'جار', 'type' => 'عام', 'status' => 'نشط']);
        $this->assertNull(SupplierBillMode::chosen($other->id));
    }

    public function test_the_saud_config_shop_stays_legacy_saud_until_it_chooses(): void
    {
        $this->shop(false, null);
        $this->assertSame(SupplierBillMode::LEGACY, SupplierBillMode::of($this->shop->id));
        config(['storefront.saud_purchases_expense_link_businesses' => [$this->shop->id]]);
        $this->assertSame(SupplierBillMode::LEGACY_SAUD, SupplierBillMode::of($this->shop->id));
    }
}
