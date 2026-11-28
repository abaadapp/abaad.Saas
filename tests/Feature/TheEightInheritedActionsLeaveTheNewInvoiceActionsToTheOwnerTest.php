<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * تكاملٌ: الخيار «هـ» في #294 مع أفعال #195 و#196 و#285.
 *
 * القائمةُ المحفوظةُ قبل #294 ترث الأفعالَ الماليّةَ الثمانية من أقسامها — لأنّها كانت تُفعل
 * بها أمس. وأفعالُ تصحيح الفواتير (#195) واعتمادِ التصحيح (#196) وربطِ الإشعار بطلبه (#285)
 * جديدةٌ لم يفعلها أحدٌ بقسمه يومًا: فلا تُورَث، ولا يملكها بدوره إلّا صاحبُ النشاط، ومن
 * سواه يُمنحها باسمها.
 */
class TheEightInheritedActionsLeaveTheNewInvoiceActionsToTheOwnerTest extends TestCase
{
    use RefreshDatabase;

    private const NEW = [
        Permissions::CUSTOMER_INVOICE_EDIT_DRAFT,
        Permissions::CUSTOMER_INVOICE_EDIT_ISSUED,
        Permissions::CUSTOMER_INVOICE_EDIT_PAID,
        Permissions::CUSTOMER_INVOICE_CORRECT_PERIOD,
        Permissions::CUSTOMER_INVOICE_HISTORY,
        Permissions::FINANCIAL_CORRECTION_APPROVE,
        Permissions::CUSTOMER_CREDIT_NOTE_LINK,
    ];

    private Business $shop;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->shop = Business::create(['name' => 'ورود التكامل', 'type' => 'عام', 'status' => 'نشط']);
    }

    private function employee(string $role, ?array $permissions = null, ?string $known = null): User
    {
        $user = User::create([
            'business_id' => $this->shop->id, 'name' => 'موظف '.(++$this->n), 'email' => 'e'.$this->n.'@integration.om',
            'password' => bcrypt('x'), 'role' => $role, 'status' => 'نشط', 'permissions' => $permissions,
        ]);
        $user->forceFill(['permissions_known' => $known])->save();

        return $user->fresh();
    }

    public function test_by_role_only_the_owner_holds_the_new_invoice_actions(): void
    {
        foreach (array_keys(Permissions::MAP) as $role) {
            $user = $this->employee($role);
            foreach (self::NEW as $action) {
                $this->assertSame($role === 'admin', $user->may($action), $role.' ← '.$action);
            }
        }
    }

    public function test_a_list_saved_before_inherits_the_eight_and_none_of_the_new(): void
    {
        // قائمةٌ قديمةٌ تملك كلَّ ما تُورَث منه القواعد: أقسامَها، وأفعالَها إن ورثت قاعدةٌ من فعلٍ
        // (`actions` — لا تُفترض: قاعدةٌ ترث من فعلٍ لا يرثها من يملك الأقسام وحدها)
        $every = array_values(array_unique([...Permissions::SECTIONS,
            ...collect(Permissions::INHERITED_FROM_SECTIONS)->flatMap(fn (array $r) => $r['actions'] ?? [])->all()]));
        $legacy = $this->employee('accountant', $every);

        // الثمانيةُ تُورَث من أقسامها: كانت تُفعل بها أمس
        foreach (array_keys(Permissions::INHERITED_FROM_SECTIONS) as $action) {
            $this->assertTrue($legacy->may($action), 'لم يُورَث '.$action);
        }
        // والجديدةُ لا: لم يفعلها أحدٌ بقسمه يومًا
        foreach (self::NEW as $action) {
            $this->assertFalse($legacy->may($action), 'وُرث فعلٌ جديد: '.$action);
        }
    }

    public function test_a_list_saved_after_holds_exactly_what_it_names(): void
    {
        $every = Permissions::SECTIONS;
        $named = $this->employee('accountant', [...$every, Permissions::FINANCIAL_CORRECTION_APPROVE, Permissions::JOURNAL_REVERSE], Permissions::ACTIONS_VERSION);

        $this->assertTrue($named->may(Permissions::FINANCIAL_CORRECTION_APPROVE));
        $this->assertTrue($named->may(Permissions::JOURNAL_REVERSE));
        // وما لم يُسمَّ لا يُورَث بعد الحفظ — ولو كان قسمُه في القائمة
        $this->assertFalse($named->may(Permissions::BOOKS_CLOSE));
        foreach (array_diff(self::NEW, [Permissions::FINANCIAL_CORRECTION_APPROVE]) as $action) {
            $this->assertFalse($named->may($action), $action);
        }
    }
}
