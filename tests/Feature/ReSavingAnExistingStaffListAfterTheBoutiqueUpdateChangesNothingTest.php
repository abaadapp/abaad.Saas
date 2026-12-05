<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\JobTitle;
use App\Models\User;
use App\Support\BoutiqueAccess;
use App\Support\Ledger;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\ConfirmPermissionsChange;
use Tests\TestCase;

/**
 * بعد نشر أفعال البوتيكات: يفتح المالك موظفًا قائمًا ويضغط «حفظ» دون أن يغيّر شيئًا،
 * فلا يتغيّر ما يبلغه الموظف — لا يخسر بابًا ولا يربح حسّاسًا. ومن لا يملك فعلًا لا يمنحه.
 */
class ReSavingAnExistingStaffListAfterTheBoutiqueUpdateChangesNothingTest extends TestCase
{
    use RefreshDatabase;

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
        Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        foreach ([['بائع', 'sales'], ['مدير', 'manager']] as [$name, $role]) {
            JobTitle::create(['business_id' => $this->shop->id, 'name' => $name, 'role' => $role]);
        }
        $this->owner = $this->make('admin', null, null);
    }

    private function make(string $role, ?array $permissions, ?string $known): User
    {
        $u = User::create(['business_id' => $this->shop->id, 'name' => 'موظف '.(++$this->n), 'email' => 's'.$this->n.'@abaad.om',
            'password' => bcrypt('x'), 'role' => $role, 'job_title' => $role === 'manager' ? 'مدير' : ($role === 'sales' ? 'بائع' : null), 'status' => 'نشط', 'permissions' => $permissions]);
        $u->forceFill(['permissions_known' => $known])->save();

        return $u->fresh();
    }

    /** @return array<string, bool> */
    private function reach(User $u): array
    {
        $u = $u->fresh();

        return [
            'door' => $u->allows('products'),
            'view' => BoutiqueAccess::view($u),
            'manage' => BoutiqueAccess::manage($u),
            'terms' => BoutiqueAccess::terms($u),
            'products' => BoutiqueAccess::products($u),
            'dues' => BoutiqueAccess::read($u),
            'issue' => BoutiqueAccess::issue($u),
            'pay' => BoutiqueAccess::pay($u),
            'decide' => BoutiqueAccess::decide($u),
        ];
    }

    public static function legacyLists(): array
    {
        return [
            'products only' => [['dashboard', 'orders', 'products']],
            'products and expenses' => [['dashboard', 'orders', 'products', 'expenses']],
            'with voucher actions' => [['dashboard', 'products', 'expenses', Permissions::INVOICE_APPROVE, Permissions::INVOICE_PAY]],
            'no products' => [['dashboard', 'orders']],
        ];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('legacyLists')]
    public function test_saving_the_list_the_screen_shows_changes_nothing_a_legacy_employee_reaches(array $list): void
    {
        $e = $this->make('sales', $list, null);
        $before = $this->reach($e);

        $shown = Permissions::shownList($e);
        $this->actingAs($this->owner)->put(route('admin.employees.update', $e->id), ConfirmPermissionsChange::to($e, [
            'name' => $e->name, 'job_title' => 'بائع', 'manual_permissions' => true, 'permissions' => $shown,
        ]))->assertSessionHasNoErrors();

        $this->assertSame($before, $this->reach($e));
    }

    public function test_a_default_role_employee_saved_again_without_a_list_keeps_the_role_reach(): void
    {
        $e = $this->make('manager', null, null);
        $before = $this->reach($e);

        $this->actingAs($this->owner)->put(route('admin.employees.update', $e->id), ['name' => $e->name, 'job_title' => 'مدير'])
            ->assertSessionHasNoErrors();

        $this->assertSame($before, $this->reach($e));
    }

    public function test_a_manager_cannot_grant_a_boutique_action_he_does_not_hold(): void
    {
        $manager = $this->make('manager', ['dashboard', 'orders', 'products', 'expenses'], Permissions::ACTIONS_VERSION);
        $target = $this->make('sales', ['dashboard', 'orders'], null);
        $this->assertFalse($manager->may(Permissions::BOUTIQUE_SETTLE));

        $this->actingAs($manager)->put(route('admin.employees.update', $target->id), ConfirmPermissionsChange::to($target, [
            'name' => $target->name, 'job_title' => 'بائع', 'manual_permissions' => true,
            'permissions' => ['dashboard', 'orders', 'products', Permissions::BOUTIQUE_SETTLE],
        ]))->assertForbidden();

        $this->assertFalse($target->fresh()->may(Permissions::BOUTIQUE_SETTLE));
        $this->assertFalse(BoutiqueAccess::issue($target->fresh()));
    }
}
