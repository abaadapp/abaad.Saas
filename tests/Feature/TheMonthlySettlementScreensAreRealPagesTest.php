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
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * شاشتا التسوية الشهرية صفحتا Inertia (كانتا JSON): قائمةٌ وتفصيل — بصلاحياتٍ مستقلّة وعزلٍ للمتجر.
 *
 * يُحرَس: الصفحتان تُفتحان بخاصّيّاتهما لمن له `invoice.view`، ومن لا عرضَ له 403، وغيرُ المختار 404، وتسويةُ متجرٍ آخر 404،
 * وأعلامُ الأفعال (اعتماد/سداد/عكس) تتبع الصلاحيات المستقلّة، ومن طلب JSON صراحةً نال الخاصّيّات نفسَها (أدواتٌ وطلباتٌ سابقة).
 */
class TheMonthlySettlementScreensAreRealPagesTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Supplier $supplier;

    private int $n = 0;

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

    private function shop(?string $mode = 'monthly'): void
    {
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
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

    private function bill(string $month = '2027-01'): SupplierSettlement
    {
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'P-'.(++$this->n), 'issued_at' => $month.'-15',
            'subtotal' => 100, 'tax' => 0, 'purchase_nature' => 'direct_nonstock',
        ])->assertSessionHasNoErrors();
        $i = SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $this->post(route('admin.purchases.invoices.approve', $i->id))->assertSessionHasNoErrors();

        return SupplierSettlement::where('business_id', $this->shop->id)->where('month', $month)->firstOrFail();
    }

    private function user(string $mail, array $perms): User
    {
        return User::create(['business_id' => $this->shop->id, 'name' => $mail, 'email' => $mail.'@abaad.om',
            'password' => bcrypt('x'), 'role' => 'custom', 'status' => 'نشط', 'permissions' => array_merge(['dashboard', 'purchases'], $perms)]);
    }

    public function test_the_list_and_the_detail_are_inertia_pages_with_the_shapes_the_ui_reads(): void
    {
        $this->shop();
        $s = $this->bill();

        $this->get(route('admin.purchases.settlements'))->assertOk()->assertInertia(fn (Assert $p) => $p
            ->component('Admin/Purchases/Settlements')
            ->where('canApprove', true)->where('canPay', true)->where('canReverse', true)
            ->has('settlements', 1, fn (Assert $r) => $r->where('id', $s->id)->where('month', '2027-01')->where('needs_approval', true)
                ->where('supplementary', false)->where('count', 1)->where('total', 100)->where('due', 100)->etc())
            ->where('today', '2027-02-10')->has('banks'));

        $this->get(route('admin.purchases.settlements.show', $s->id))->assertOk()->assertInertia(fn (Assert $p) => $p
            ->component('Admin/Purchases/SettlementShow')
            ->where('settlement.id', $s->id)
            ->where('settlement.stored_status', 'مفتوحة')
            ->has('settlement.invoices', 1, fn (Assert $r) => $r->where('payable', true)->where('remaining', 100)->where('nature', 'direct_nonstock')->etc())
            ->has('settlement.oldest_first', 1)->has('settlement.payments', 0)->has('settlement.banks')
            ->where('canApprove', true));
    }

    public function test_json_is_still_answered_with_the_same_props_for_who_asks_for_it(): void
    {
        $this->shop();
        $s = $this->bill();

        $this->getJson(route('admin.purchases.settlements'))->assertOk()->assertJsonPath('settlements.0.id', $s->id);
        $this->getJson(route('admin.purchases.settlements.show', $s->id))->assertOk()->assertJsonPath('settlement.id', $s->id);
    }

    public function test_the_action_flags_follow_independent_permissions_and_a_user_without_view_is_refused(): void
    {
        $this->shop();
        $s = $this->bill();

        $cases = [
            'vw' => [[Permissions::INVOICE_VIEW], [false, false, false]],
            'ap' => [[Permissions::INVOICE_VIEW, Permissions::INVOICE_APPROVE], [true, false, false]],
            'py' => [[Permissions::INVOICE_VIEW, Permissions::INVOICE_PAY], [false, true, false]],
            'rv' => [[Permissions::INVOICE_VIEW, Permissions::INVOICE_PAY, Permissions::JOURNAL_REVERSE], [false, true, true]],
        ];

        foreach ($cases as $mail => [$perms, [$approve, $pay, $reverse]]) {
            $this->actingAs($this->user($mail, $perms))->get(route('admin.purchases.settlements.show', $s->id))
                ->assertInertia(fn (Assert $p) => $p->where('canApprove', $approve)->where('canPay', $pay)->where('canReverse', $reverse)->etc());
        }

        $this->actingAs($this->user('nb', []))->get(route('admin.purchases.settlements'))->assertForbidden();
        $this->actingAs($this->user('nb2', []))->get(route('admin.purchases.settlements.show', $s->id))->assertForbidden();
    }

    public function test_an_unchosen_shop_gets_404_and_another_shops_settlement_is_404(): void
    {
        $this->shop();
        $mine = $this->bill();
        $this->shop(null);
        $this->get(route('admin.purchases.settlements'))->assertNotFound();

        $this->shop();
        $this->get(route('admin.purchases.settlements.show', $mine->id))->assertNotFound();
    }

    public function test_the_invoices_page_banner_shows_the_ready_settlement(): void
    {
        $this->shop();
        $s = $this->bill();

        $this->get(route('admin.purchases.invoices'))->assertInertia(fn (Assert $p) => $p
            ->where('supplierBills.banner.id', $s->id)->where('supplierBills.banner.due', 100)->where('supplierBills.banner.needs_approval', true)->etc());

        // شهرٌ يتجمّع لا يُنبَّه به
        Carbon::setTestNow('2027-01-20 10:00:00');
        $this->get(route('admin.purchases.invoices'))->assertInertia(fn (Assert $p) => $p->where('supplierBills.banner', null)->etc());
    }
}
