<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\JobTitle;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\Ledger;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * صلاحيةُ «اعتماد الجرد المعتمد» (`stock.countApprove`) لا تُعرض في «صلاحيات الموظفين» ما دامت
 * سياسةُ خصم المخزون (`invoice_stock`) غيرَ متاحة — وهي شرطُ ظهور شاشة الجرد نفسُه (`InvoiceStock::screenOpen`).
 *
 * ═══ ما يُحرس ═══
 *
 *   - غيرُ متاحة: الفعلُ غائبٌ عن قائمة الشاشتين (`actions`)، ولا صفَّ له في اللوحة.
 *   - والإخفاءُ عرضٌ لا نزع: تعريفُ الفعل في `Permissions::ACTIONS` باقٍ، وما حُفظ لموظّفٍ يبقى في قائمته
 *     ويُحفظ كما هو، ولا تتغيّر به حفظةٌ لا تمسّه.
 *   - متاحةً (في سجلّ الاختبار وحده): الفعلُ يظهر.
 *   - جرد المخزون العاديّ (`stock.count`) وتسويته (`stock.adjust`) لا يتأثّران في الحالين، ولا إخفاءُ أفعال البوتيكات.
 */
class TheStockCountApprovalIsHiddenFromTheStaffBoardWhileUnavailableTest extends TestCase
{
    use RefreshDatabase;
    use TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = $this->user('admin', null);
    }

    protected function tearDown(): void
    {
        $this->tearDownTurnsAccountingPoliciesOn();
        parent::tearDown();
    }

    private function user(string $role, ?array $permissions): User
    {
        $user = User::create([
            'business_id' => $this->shop->id, 'name' => 'موظف '.(++$this->n), 'email' => 'staff-sc'.$this->n.'@abaad.om',
            'password' => bcrypt('x'), 'role' => $role, 'status' => 'نشط', 'permissions' => $permissions,
        ]);
        $user->forceFill(['permissions_known' => $permissions === null ? null : Permissions::ACTIONS_VERSION])->save();

        return $user->fresh();
    }

    public function test_the_action_is_not_drawn_on_either_staff_screen_while_the_policy_is_unavailable(): void
    {
        $this->assertFalse(AccountingPolicies::available('invoice_stock'), 'كما تُشحن: غير متاحة');
        $clerk = $this->user('sales', ['dashboard', 'products', 'stock.count']);

        $this->actingAs($this->owner->fresh())->get(route('admin.employees.edit', $clerk->id))->assertOk()
            ->assertInertia(fn ($p) => $p->where('actions', fn ($actions) => ! collect($actions)->has(Permissions::STOCK_COUNT_APPROVE)
                && collect($actions)->has('stock.count') && collect($actions)->has('stock.adjust')));

        $this->assertArrayNotHasKey(Permissions::STOCK_COUNT_APPROVE, Permissions::actionLabelsFor($this->shop));
        $this->assertArrayHasKey('stock.count', Permissions::actionLabelsFor($this->shop));
        $this->assertArrayHasKey('stock.adjust', Permissions::actionLabelsFor($this->shop));
    }

    public function test_hiding_is_display_only_the_definition_and_a_saved_grant_stay(): void
    {
        $this->assertArrayHasKey(Permissions::STOCK_COUNT_APPROVE, Permissions::ACTIONS, 'التعريفُ لا يُحذف');

        JobTitle::create(['business_id' => $this->shop->id, 'name' => 'بائع', 'role' => 'sales']);
        $holder = $this->user('sales', ['dashboard', 'stock.count', Permissions::STOCK_COUNT_APPROVE]);
        $holder->forceFill(['job_title' => 'بائع'])->save();
        $holder = $holder->fresh();

        // الشاشةُ لا ترسمه، وقائمةُ الموظّف تحمله فيعود في حفظةٍ كما هي
        $this->actingAs($this->owner->fresh())->get(route('admin.employees.edit', $holder->id))->assertOk()
            ->assertInertia(fn ($p) => $p->where('actions', fn ($actions) => ! collect($actions)->has(Permissions::STOCK_COUNT_APPROVE))
                ->where('employee.permissions', fn ($list) => in_array(Permissions::STOCK_COUNT_APPROVE, collect($list)->all(), true)));

        // حفظةٌ تغيّر اسمَه وتُرسل القائمةَ كما عرضتها الشاشةُ: لا يُكتب شيءٌ من الصلاحيات
        $form = [
            'name' => 'اسمٌ جديد', 'job_title' => $holder->job_title, 'branch' => $holder->branch, 'phone' => $holder->phone,
            'login_username' => strstr($holder->email, '@', true), 'password' => '', 'status' => true,
            'monthly_target' => '', 'basic_salary' => '', 'allowances' => '', 'manual_permissions' => true,
            'permissions' => Permissions::shownList($holder),
        ];
        $this->actingAs($this->owner->fresh())->put(route('admin.employees.update', $holder->id), $form)->assertSessionHasNoErrors();
        $this->assertContains(Permissions::STOCK_COUNT_APPROVE, (array) $holder->fresh()->permissions, 'المحفوظُ يبقى');
        $this->assertSame('اسمٌ جديد', $holder->fresh()->name);
    }

    public function test_the_action_appears_when_the_policy_is_made_available_in_the_test_registry_only(): void
    {
        $this->policyOn($this->shop->id, 'invoice_stock', false);
        $this->assertTrue(AccountingPolicies::available('invoice_stock'));

        $clerk = $this->user('sales', ['dashboard']);
        $this->actingAs($this->owner->fresh())->get(route('admin.employees.edit', $clerk->id))->assertOk()
            ->assertInertia(fn ($p) => $p->where('actions', fn ($actions) => collect($actions)->has(Permissions::STOCK_COUNT_APPROVE)));
        $this->assertArrayHasKey(Permissions::STOCK_COUNT_APPROVE, Permissions::actionLabelsFor($this->shop));

        // ويعود مخفيًّا حين يرجع السجلّ إلى ما يُشحن
        AccountingPolicies::fake(null);
        $this->assertArrayNotHasKey(Permissions::STOCK_COUNT_APPROVE, Permissions::actionLabelsFor($this->shop));
    }

    public function test_the_boutique_actions_hiding_is_unaffected(): void
    {
        $this->assertArrayHasKey(Permissions::BOUTIQUE_PRODUCTS, Permissions::actionLabelsFor($this->shop), 'متجرٌ يؤوي بوتيكات');

        $plain = Business::create(['name' => 'بلا بوتيكات', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => false]);
        $this->assertArrayNotHasKey(Permissions::BOUTIQUE_PRODUCTS, Permissions::actionLabelsFor($plain));
    }
}
