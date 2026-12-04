<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\User;
use App\Support\BoutiqueSwitches;
use App\Support\Ledger;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * ‏«حركات البوتيك» (#276) شاشةٌ ماليّةٌ جديدة — ولا يصل إليها موظّفٌ قائمٌ وحده (U§8).
 *
 * - سياسةُ صفوف مال البوتيكات مطفأة (يومَ النشر): لا شاشةَ لأحد — ٤٠٤ للمالك نفسِه، ولا لوحةَ تُرسم.
 * - مشغّلة: لصاحب النشاط بدوره، ولغيره باسمه (`Permissions::BOUTIQUE_MOVEMENTS_VIEW`) — لا يرثها
 *   قسمٌ ولا دور. فكلُّ موظّفٍ قائمٍ بكلّ قسمٍ له لا يصلها حتى يُسمّى لها.
 */
class TheBoutiqueMovementsScreenOpensOnlyBehindItsPolicyAndItsActionTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Boutique $boutique;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = $this->staff('admin');
        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
    }

    private function staff(string $role, ?array $permissions = null, ?string $known = null): User
    {
        $user = User::create([
            'business_id' => $this->shop->id, 'name' => 'موظّف '.(++$this->n), 'email' => 'mov-'.$this->n.'@abaadapp.om',
            'password' => bcrypt('x'), 'role' => $role, 'status' => 'نشط', 'permissions' => $permissions,
        ]);
        $user->forceFill(['permissions_known' => $known])->save();

        return $user->fresh();
    }

    private function open(User $as): int
    {
        return $this->actingAs($as)->getJson(route('admin.boutiques.movements', ['id' => $this->boutique->id, 'period' => '2027-02']))->getStatusCode();
    }

    /** @return array<string, mixed> */
    private function props(User $as): array
    {
        return $this->actingAs($as)->get(route('admin.boutiques.show', $this->boutique->id))->viewData('page')['props'];
    }

    /** موظّفون قائمون بكلّ دورٍ، وبكلّ قسمٍ يُعطى — كما يكونون يومَ النشر */
    private function existing(): array
    {
        return array_merge(
            array_map(fn ($r) => $this->staff($r), ['manager', 'accountant', 'inventory', 'sales', 'cashier', 'delivery']),
            [$this->staff('accountant', Permissions::SECTIONS), $this->staff('manager', Permissions::SECTIONS, Permissions::ACTIONS_VERSION)],
        );
    }

    public function test_with_its_policy_off_the_screen_does_not_exist_for_anyone(): void
    {
        $this->assertSame(404, $this->open($this->owner));
        // ولا مفتاحَ في الصفحة أصلًا — كما في main
        $this->assertArrayNotHasKey('canSeeMovements', $this->props($this->owner), 'أُرسل مفتاحُ اللوحة والسياسةُ مطفأة');
        // ومن لا يملك فعلَها يُردّ أوّلًا (٤٠٣) كسائر أبواب القسم في main؛ ومن يملكه لا يجد شيئًا (٤٠٤)
        foreach ($this->existing() as $user) {
            $this->assertSame(403, $this->open($user), $user->role);
        }
        $named = $this->staff('accountant', ['products', 'expenses', Permissions::BOUTIQUE_MOVEMENTS_VIEW], Permissions::ACTIONS_VERSION);
        $this->assertSame(404, $this->open($named), 'صاحبُ الفعل والسياسةُ مطفأة');
    }

    public function test_with_its_policy_on_the_owner_opens_it_and_no_existing_staff_reaches_it(): void
    {
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::CASH_ROWS);

        $this->assertSame(200, $this->open($this->owner));
        $this->assertTrue($this->props($this->owner)['canSeeMovements']);
        foreach ($this->existing() as $user) {
            $this->assertNotSame(200, $this->open($user), 'موظّفٌ قائمٌ وصل شاشةً ماليّةً جديدة وحده: '.$user->role);
            $this->assertFalse($user->may(Permissions::BOUTIQUE_MOVEMENTS_VIEW), $user->role);
        }
    }

    public function test_someone_else_reaches_it_only_when_named_for_it(): void
    {
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::CASH_ROWS);

        $named = $this->staff('accountant', ['products', 'expenses', Permissions::BOUTIQUE_DUES, Permissions::BOUTIQUE_MOVEMENTS_VIEW], Permissions::ACTIONS_VERSION);
        $this->assertTrue($named->may(Permissions::BOUTIQUE_MOVEMENTS_VIEW));
        $this->assertSame(200, $this->open($named));
    }

    public function test_the_action_is_the_owners_and_no_section_or_role_inherits_it(): void
    {
        $this->assertSame(['admin'], Permissions::ACTION_ROLES[Permissions::BOUTIQUE_MOVEMENTS_VIEW]);
        $this->assertArrayNotHasKey(Permissions::BOUTIQUE_MOVEMENTS_VIEW, Permissions::INHERITED_FROM_SECTIONS);
        $this->assertNotContains(Permissions::BOUTIQUE_MOVEMENTS_VIEW, array_merge(...array_values(Permissions::LEGACY_SECTION_ACTIONS)));
    }
}
