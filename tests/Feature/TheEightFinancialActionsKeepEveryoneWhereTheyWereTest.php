<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Branch;
use App\Models\Business;
use App\Models\JobTitle;
use App\Models\JournalEntry;
use App\Models\Plan;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * العمليّاتُ الماليّةُ الثماني أفعالًا بأسمائها — والخيارُ «هـ» بشروط صاحب النظام (#294).
 *
 * ═══ ما يُثبَت ═══
 *
 *   ١ — صباحَ النشر لا يتغيّر أحد: لكلّ دورٍ ولكلّ شكلِ قائمةٍ يدويّة، ما يبلغه من
 *       الثماني بعد التحديث هو ما كان يبلغه بأقسامه قبله — لا زيادةَ ولا نقصان.
 *   ٢ — والوراثةُ لا تتجاوز ما كان: قسمٌ لم يكن يفتح العمليّة لا يورّثها.
 *   ٣ — ومن يحفظ صاحبُ النشاط صلاحياتِه بعدها تُقرأ قائمتُه حرفًا بحرف: ما لم
 *       يُؤشَّر مرفوضٌ على بابه ولو بقي قسمُه، ولا يعود بحفظةٍ ثانية.
 *   ٤ — والحفظُ بلا تغيير — والاسمُ والهاتف — لا يمسّ الصلاحيات.
 *   ٥ — والموظّفُ الجديد لا يُمنح منها شيئًا بوظيفته — إلّا ما أُشّر له.
 *   ٦ — وتبديلُ الوظيفة قرارٌ جديد: لا يرث به ما لم يكن يفعله، ولا تنقص به قائمتُه.
 *   ٧ — والفعلُ على الحقل حيث البابُ حقولٌ كثيرة: تاريخا الإقفال، وكميّةُ المنتج.
 *   ٨ — ونسخةٌ قادمة تُورِث من حُفظ قبلها وحده. والباقةُ ومتجرٌ آخر كما كانا.
 */
class TheEightFinancialActionsKeepEveryoneWhereTheyWereTest extends TestCase
{
    use RefreshDatabase;

    /** الفعلُ ← الأقسامُ التي كانت تفتح عمليّتَه — باليد لا من `Permissions` */
    private const OP_SECTIONS = [
        'journal.reverse' => ['finance'],
        'books.close' => ['settings'],
        'bank.reconcile' => ['finance'],
        'paymob.settle' => ['finance'],
        'expense.delete' => ['expenses'],
        'purchase.delete' => ['purchases'],
        'stock.adjust' => ['inventory', 'products'],
        'stock.count' => ['inventory'],
    ];

    /** القسمُ ← الأدوارُ التي تفتحه بلا قائمة — باليد كما في `EachFinancialOperationAnswersToItsSectionTodayTest` */
    private const SECTION_ROLES = [
        'finance' => ['admin', 'manager', 'accountant'],
        'settings' => ['admin', 'manager'],
        'expenses' => ['admin', 'manager', 'accountant'],
        'purchases' => ['admin', 'manager', 'accountant', 'inventory'],
        'inventory' => ['admin', 'manager', 'inventory'],
        'products' => ['admin', 'manager', 'inventory', 'sales'],
    ];

    private const ROLES = ['admin', 'manager', 'accountant', 'inventory', 'sales', 'delivery', 'cashier'];

    /** أشكالُ قوائم يدويّة — الدورُ تحتها لا يقول شيئًا */
    private const LISTS = [
        ['cashier', ['dashboard', 'finance']],
        ['cashier', ['dashboard', 'settings']],
        ['cashier', ['dashboard', 'expenses', 'settings']],
        ['cashier', ['dashboard', 'purchases']],
        ['cashier', ['dashboard', 'inventory']],
        ['sales', ['dashboard', 'products']],
        ['manager', ['dashboard', 'orders', 'customers']],
        ['accountant', ['dashboard', 'reports']],
        ['admin', ['dashboard', 'finance']],
        ['inventory', ['dashboard', 'pos']],
    ];

    /** بابٌ لكلّ عمليّةٍ بابُها كاملًا — والمعرّفُ صفرٌ: من يمرّ يبلغ ٤٠٤ أو تحقّقًا، ومن لا يمرّ ٤٠٣ */
    private const DOORS = [
        'journal.reverse' => ['post', 'admin.finance.journal.reverse', ['id' => 0], ['finance']],
        'bank.reconcile' => ['post', 'admin.bank.rematch', [], ['finance']],
        'paymob.settle' => ['post', 'admin.finance.paymobSettlements.retry', ['id' => 0], ['finance']],
        'expense.delete' => ['delete', 'admin.expenses.destroy', ['id' => 0], ['expenses']],
        'purchase.delete' => ['delete', 'admin.purchases.destroy', ['id' => 0], ['purchases']],
        'stock.adjust' => ['post', 'admin.inventory.adjustments.store', [], ['inventory']],
        'stock.count' => ['post', 'admin.inventory.stocktake.apply', [], ['inventory']],
    ];

    private Business $shop;

    private User $owner;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-11-20 10:00:00');
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'ورد الخيار الخامس', 'type' => 'محل ورود', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach ([['صاحب النشاط', 'admin'], ['كاشير', 'cashier'], ['محاسب', 'accountant'], ['مدير', 'manager'], ['بائع', 'sales']] as [$name, $role]) {
            JobTitle::create(['business_id' => $this->shop->id, 'name' => $name, 'role' => $role]);
        }
        $this->owner = $this->user('admin', null, 'صاحب النشاط');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** موظّفٌ كما هو في القاعدة اليوم — لم تُحفظ صلاحياتُه بعد التسمية (`permissions_known` فارغ) */
    private function user(string $role, ?array $permissions = null, ?string $title = null, ?Business $shop = null): User
    {
        $this->n++;

        return User::create([
            'business_id' => ($shop ?? $this->shop)->id, 'name' => 'موظّف '.$this->n, 'email' => 'e5-'.$this->n.'@abaadapp.om',
            'password' => bcrypt('password12345'), 'role' => $role, 'status' => 'نشط', 'permissions' => $permissions,
            'job_title' => $title ?? ['admin' => 'صاحب النشاط', 'cashier' => 'كاشير', 'accountant' => 'محاسب', 'manager' => 'مدير', 'sales' => 'بائع'][$role] ?? null,
        ]);
    }

    private function known(User $user): User
    {
        $user->forceFill(['permissions_known' => Permissions::ACTIONS_VERSION])->save();

        return $user->fresh();
    }

    /** ما تفتحه القائمةُ أو الدورُ من الأقسام — قبل التحديث، باليد */
    private function hadSection(User $user, string $section): bool
    {
        return is_array($user->permissions)
            ? in_array($section, $user->permissions, true)
            : in_array($user->role, self::SECTION_ROLES[$section] ?? [], true);
    }

    private function didBefore(User $user, string $op): bool
    {
        return collect(self::OP_SECTIONS[$op])->contains(fn ($s) => $this->hadSection($user, $s));
    }

    private function passes(User $as, string $op): bool
    {
        [$method, $route, $params] = self::DOORS[$op];
        $status = $this->actingAs($as)->{$method}(route($route, $params), [])->getStatusCode();
        $this->assertLessThan(500, $status, "{$route} انفجر بـ{$status}");

        return $status !== 403;
    }

    /** ما يرسله نموذجُ «تعديل الموظّف» — بما تعرضه الشاشةُ له مؤشَّرًا */
    private function form(User $employee, array $over = []): array
    {
        return array_merge([
            'name' => $employee->name, 'job_title' => $employee->job_title, 'branch' => $employee->branch,
            'phone' => $employee->phone, 'login_username' => strstr($employee->email, '@', true),
            'password' => '', 'status' => true, 'monthly_target' => '', 'basic_salary' => '', 'allowances' => '',
            'manual_permissions' => $employee->permissions !== null,
            'permissions' => Permissions::shownList($employee) ?? Permissions::shownRoleGrants($employee),
        ], $over);
    }

    /* ═══════════ ١ و٢ — صباحَ النشر: كما كان، لا أوسع ═══════════ */

    public function test_on_deploy_day_every_role_and_every_list_reaches_exactly_what_it_did(): void
    {
        $people = [
            ...array_map(fn ($r) => $this->user($r), self::ROLES),
            ...array_map(fn ($l) => $this->user($l[0], $l[1]), self::LISTS),
        ];
        $wrong = [];

        foreach ($people as $user) {
            $who = $user->role.' '.json_encode($user->permissions, JSON_UNESCAPED_UNICODE);
            foreach (array_keys(self::OP_SECTIONS) as $op) {
                if ($user->may($op) !== $this->didBefore($user, $op)) {
                    $wrong[] = "{$who} ← {$op}: ".($user->may($op) ? 'اتّسع' : 'ضاق');
                }
            }
            foreach (self::DOORS as $op => $door) {
                $expected = collect($door[3])->every(fn ($s) => $this->hadSection($user, $s));
                if ($this->passes($user, $op) !== $expected) {
                    $wrong[] = "{$who} ← باب {$op}";
                }
            }
        }

        $this->assertSame([], $wrong);
    }

    public function test_inheritance_reaches_only_the_sections_of_each_operation(): void
    {
        // «المنتجات» تورّث تسويةَ الكميّة من نموذج المنتج — لا الجردَ ولا شاشةَ المخزون
        $sales = $this->user('sales', ['dashboard', 'products']);
        $this->assertTrue($sales->may('stock.adjust'));
        $this->assertFalse($sales->may('stock.count'));
        $this->assertFalse($this->passes($sales, 'stock.adjust'), 'فتح «المنتجات» بابَ تسوية «المخزون»');

        // و«الإعدادات» وحدها لا تحذف مصروفًا، و«المالية» لا تُقفل الدفاتر
        $this->assertFalse($this->user('cashier', ['dashboard', 'settings'])->may('expense.delete'));
        $this->assertFalse($this->user('cashier', ['dashboard', 'finance'])->may('books.close'));
    }

    /* ═══════════ ٣ — بعد الحفظ: حرفًا بحرف ═══════════ */

    public function test_a_saved_list_is_read_literally_and_an_unticked_action_stays_denied(): void
    {
        $clerk = $this->user('cashier', ['dashboard', 'finance']);
        $this->assertTrue($this->passes($clerk, 'journal.reverse'));

        // صاحبُ النشاط ينزع «عكس قيد يدوي» ويُبقي «المالية» وما سواه
        $list = array_values(array_diff(Permissions::shownList($clerk), ['journal.reverse']));
        $this->actingAs($this->owner)->put(route('admin.employees.update', $clerk->id), $this->form($clerk, ['permissions' => $list]))
            ->assertSessionHasNoErrors();

        $clerk = $clerk->fresh();
        $this->assertSame(Permissions::ACTIONS_VERSION, $clerk->permissions_known);
        $this->assertTrue($clerk->allows('finance'), 'نُزع القسمُ مع الفعل');
        $this->assertFalse($clerk->may('journal.reverse'));
        $this->assertFalse($this->passes($clerk, 'journal.reverse'), 'عاد الفعلُ بالقسم');
        $this->assertTrue($this->passes($clerk, 'bank.reconcile'), 'المؤشَّرُ كُتب صريحًا فبقي');

        // وحفظةٌ ثانيةٌ بلا تغيير لا تُعيده
        $this->actingAs($this->owner)->put(route('admin.employees.update', $clerk->id), $this->form($clerk))->assertSessionHasNoErrors();
        $this->assertFalse($clerk->fresh()->may('journal.reverse'));
    }

    public function test_a_named_grant_opens_the_operation_and_nothing_beside_it(): void
    {
        $clerk = $this->known($this->user('cashier', ['dashboard', 'finance', 'journal.reverse']));

        $this->assertTrue($this->passes($clerk, 'journal.reverse'));
        $this->assertFalse($this->passes($clerk, 'bank.reconcile'));
        $this->assertFalse($this->passes($clerk, 'paymob.settle'));

        // والفعلُ وحده لا يفتح بابًا: بلا «المالية» يردّه قسمُه
        $alone = $this->known($this->user('cashier', ['dashboard', 'journal.reverse']));
        $this->assertFalse($this->passes($alone, 'journal.reverse'));
    }

    /* ═══════════ ٤ — الحفظُ بلا تغيير ═══════════ */

    public function test_saving_a_name_or_a_phone_leaves_the_permissions_as_they_were(): void
    {
        $listed = $this->user('cashier', ['dashboard', 'finance', 'expenses']);
        $byRole = $this->user('accountant');

        foreach ([$listed, $byRole] as $employee) {
            $before = $employee->getRawOriginal('permissions');
            $this->actingAs($this->owner)->put(route('admin.employees.update', $employee->id), $this->form($employee, [
                'name' => 'اسمٌ آخر', 'phone' => '91234567',
            ]))->assertSessionHasNoErrors();

            $after = $employee->fresh();
            $this->assertSame('اسمٌ آخر', $after->name);
            $this->assertSame($before, $after->getRawOriginal('permissions'), 'كُتبت القائمةُ بحفظة الاسم');
            $this->assertNull($after->permissions_known, 'صار يُقرأ حرفًا بحفظة الاسم');
            foreach (array_keys(self::OP_SECTIONS) as $op) {
                $this->assertSame($employee->may($op), $after->may($op), "تغيّر {$op} بحفظة الاسم");
            }
        }
    }

    /* ═══════════ ٥ — الموظّفُ الجديد ═══════════ */

    public function test_a_new_employee_gets_no_sensitive_action_by_role_only_what_is_ticked(): void
    {
        $this->actingAs($this->owner)->post(route('admin.employees.store'), [
            'name' => 'محاسبٌ جديد', 'job_title' => 'محاسب', 'login_username' => 'new-acc', 'password' => 'password12345',
            'manual_permissions' => false, 'permissions' => Permissions::roleGrants('accountant'),
        ])->assertSessionHasNoErrors();
        $accountant = User::where('email', 'new-acc@abaadapp.om')->firstOrFail();

        $this->assertSame(Permissions::ACTIONS_VERSION, $accountant->permissions_known);
        $this->assertTrue($accountant->allows('finance'));
        foreach (array_keys(self::OP_SECTIONS) as $op) {
            $this->assertFalse($accountant->may($op), "وُلد بـ{$op} من وظيفته");
        }

        $this->actingAs($this->owner)->post(route('admin.employees.store'), [
            'name' => 'محاسبٌ ثانٍ', 'job_title' => 'محاسب', 'login_username' => 'new-acc-2', 'password' => 'password12345',
            'manual_permissions' => true, 'permissions' => [...Permissions::roleGrants('accountant'), 'journal.reverse'],
        ])->assertSessionHasNoErrors();
        $second = User::where('email', 'new-acc-2@abaadapp.om')->firstOrFail();
        $this->assertTrue($second->may('journal.reverse'));
        $this->assertFalse($second->may('bank.reconcile'));
    }

    /* ═══════════ ٦ — تبديلُ الوظيفة ═══════════ */

    public function test_a_role_change_is_a_new_decision_and_keeps_a_hand_picked_list_whole(): void
    {
        // محاسبٌ يتبع وظيفتَه يُرفع مديرًا: لا يرث بها «إقفال الدفاتر» ولا غيرها — تُمنح بالاسم
        $accountant = $this->user('accountant');
        $this->assertTrue($accountant->may('journal.reverse'));
        $this->assertFalse($accountant->may('books.close'));

        $promote = $this->form($accountant, ['job_title' => 'مدير']);

        // بلا تأكيدٍ يُردّ الحفظُ كلُّه — ولا يُكتب شيء (#294، الشرط ٢ من موجز المالك الرابع)
        $this->actingAs($this->owner)->putJson(route('admin.employees.update', $accountant->id), $promote)
            ->assertStatus(422)->assertJsonValidationErrors(['permissions_change', 'permissions_change_fingerprint']);
        $this->assertSame(['accountant', null], [$accountant->fresh()->role, $accountant->fresh()->permissions_known]);

        // وتأكيدٌ ببصمةٍ لا تطابق الحالَ الآن يُردّ كذلك
        $this->actingAs($this->owner)->putJson(route('admin.employees.update', $accountant->id), $promote + [
            'permissions_change_confirmed' => true, 'permissions_change_fingerprint' => 'v1:dashboard>dashboard,finance',
        ])->assertStatus(422);
        $this->assertSame('accountant', $accountant->fresh()->role);

        // والمقارنةُ تقول ما يُسحب وما يُمنح، والتأكيدُ ببصمتها يمضي
        $plan = Permissions::permissionsPlan($accountant->fresh(), 'manager', true, null);
        $this->assertContains('journal.reverse', array_diff($plan['before'], $plan['after']), 'المقارنةُ لا تقول إنّ «عكس قيد يدوي» يُسحب');
        $this->assertContains('settings', array_diff($plan['after'], $plan['before']), 'المقارنةُ لا تقول إنّ «الإعدادات» تُمنح');
        $this->actingAs($this->owner)->put(route('admin.employees.update', $accountant->id), $promote + [
            'permissions_change_confirmed' => true, 'permissions_change_fingerprint' => $plan['fingerprint'],
        ])->assertSessionHasNoErrors();
        $manager = $accountant->fresh();
        $this->assertSame('manager', $manager->role);
        $this->assertSame(Permissions::ACTIONS_VERSION, $manager->permissions_known);
        $this->assertFalse($manager->may('books.close'), 'ورث بالترقية ما لم يكن يفعله');
        $this->assertFalse($manager->may('journal.reverse'), 'وظيفةُ المدير لا تمنح الثمانيَ لمن يُحفظ اليوم');

        // ومن قائمتُه يدويّة: تُكتب بما يرثه أوّلًا، فلا ينقص منها شيء
        $listed = $this->user('cashier', ['dashboard', 'finance']);
        $this->actingAs($this->owner)->put(route('admin.employees.update', $listed->id), [
            'name' => $listed->name, 'job_title' => 'بائع', 'login_username' => strstr($listed->email, '@', true),
        ])->assertSessionHasNoErrors();
        $listed = $listed->fresh();
        $this->assertSame('sales', $listed->role);
        foreach (['journal.reverse', 'bank.reconcile', 'paymob.settle'] as $op) {
            $this->assertTrue($listed->may($op), "نقص {$op} بتبديل الوظيفة");
        }
        $this->assertContains('journal.reverse', $listed->permissions);
    }

    /* ═══════════ ٧ — الفعلُ على الحقل ═══════════ */

    public function test_the_closing_dates_ask_for_books_close_only_when_they_change(): void
    {
        $clerk = $this->known($this->user('cashier', ['dashboard', 'settings']));
        $saved = fn (string $key) => Setting::where('business_id', $this->shop->id)->where('key', $key)->value('value');

        // حفظُ إعدادٍ آخر — والتاريخان كما هما — يمضي
        $this->actingAs($clerk)->post(route('admin.settings.update'), ['inv_prefix' => 'SAL', 'books_closed_through' => null])
            ->assertSessionHasNoErrors();
        $this->assertSame('SAL', $saved('inv_prefix'));

        // وتغييرُ أحدهما يُردّ — ولا يُكتب شيءٌ من الحفظة
        $this->actingAs($clerk)->post(route('admin.settings.update'), ['inv_prefix' => 'XXX', 'books_closed_through' => '2026-10-31'])
            ->assertSessionHasErrors('books_closed_through');
        $this->assertNull($saved('books_closed_through'));
        $this->assertSame('SAL', $saved('inv_prefix'));

        // ومن مُنحه بالاسم يُقفل
        $closer = $this->known($this->user('cashier', ['dashboard', 'settings', 'books.close']));
        $this->actingAs($closer)->post(route('admin.settings.update'), ['books_closed_through' => '2026-10-31'])->assertSessionHasNoErrors();
        $this->assertSame('2026-10-31', $saved('books_closed_through'));
    }

    public function test_a_products_quantity_asks_for_stock_adjust_only_when_it_changes(): void
    {
        $product = Product::create(['business_id' => $this->shop->id, 'name' => 'باقة ورد', 'price' => 10, 'cost' => 4, 'quantity' => 5]);
        $clerk = $this->known($this->user('sales', ['dashboard', 'products']));

        // السعرُ يُصحَّح والكميّةُ كما هي
        $this->actingAs($clerk)->put(route('admin.products.update', $product->id), ['name' => 'باقة ورد', 'price' => 12, 'cost' => 4, 'quantity' => 5])
            ->assertSessionHasNoErrors();
        $this->assertEquals(12, (float) $product->fresh()->price);

        // والكميّةُ لا تُسوّى بلا الفعل — من النموذج ولا من التعديل السريع
        $this->actingAs($clerk)->put(route('admin.products.update', $product->id), ['name' => 'باقة ورد', 'price' => 12, 'cost' => 4, 'quantity' => 9])
            ->assertSessionHasErrors('quantity');
        $this->actingAs($clerk)->patch(route('admin.products.quick', $product->id), ['quantity' => 9])->assertSessionHasErrors('quantity');
        $this->assertSame(5, (int) $product->fresh()->quantity);

        // ومن يرثه من «المنتجات» — قبل الحفظ — يسوّيها كما كان
        $legacy = $this->user('sales', ['dashboard', 'products']);
        $this->actingAs($legacy)->patch(route('admin.products.quick', $product->id), ['quantity' => 9])->assertSessionHasNoErrors();
        $this->assertSame(9, (int) $product->fresh()->quantity);
    }

    /* ═══════════ ٨ — نسخةٌ قادمة، والباقة، ومتجرٌ آخر، ومن يمسّ من ═══════════ */

    public function test_a_future_action_is_inherited_only_by_whoever_was_saved_before_it(): void
    {
        // فعلٌ يُسمّى في «2027-03» لعمليّةٍ قائمة: يرثه من حُفظ قبلها، لا من حُفظ يومها أو بعدها
        $this->assertTrue(Permissions::savedBefore(null, '2027-03'));
        $this->assertTrue(Permissions::savedBefore(Permissions::ACTIONS_VERSION, '2027-03'));
        $this->assertFalse(Permissions::savedBefore('2027-03', '2027-03'));
        $this->assertFalse(Permissions::savedBefore('2027-05', '2027-03'));

        // والثماني اليوم لا يرثها من حُفظ بنسختها
        foreach (Permissions::INHERITED_FROM_SECTIONS as $rule) {
            $this->assertFalse(Permissions::savedBefore(Permissions::ACTIONS_VERSION, $rule['since']));
        }
    }

    public function test_a_plan_without_custom_permissions_still_saves_a_legacy_list_untouched(): void
    {
        $plan = Plan::create(['name' => 'الأساسية', 'monthly_price' => 9.9, 'yearly_price' => 99, 'capabilities' => []]);
        $this->shop->update(['plan_id' => $plan->id]);
        $listed = $this->user('cashier', ['dashboard', 'finance']);

        // النموذجُ يرسل القائمةَ ومعها ما يرثه — وليس ذلك تخصيصًا جديدًا يُردّ
        $this->actingAs($this->owner)->put(route('admin.employees.update', $listed->id), $this->form($listed, ['name' => 'كاشير الباقة']))
            ->assertSessionHasNoErrors();
        $this->assertSame(['dashboard', 'finance'], $listed->fresh()->permissions);
    }

    public function test_another_shops_door_answers_as_it_did(): void
    {
        $other = Business::create(['name' => 'متجر الجار', 'type' => 'محل ورود', 'status' => 'نشط']);
        Ledger::seedChart($other->id);
        $account = fn (string $code) => Account::where('business_id', $this->shop->id)->where('code', $code)->firstOrFail();
        $entry = Ledger::post($this->shop->id, 'قيدٌ يدويّ', [
            ['account' => $account('5900'), 'debit' => 30.0, 'credit' => 0.0],
            ['account' => $account('1200'), 'debit' => 0.0, 'credit' => 30.0],
        ], Carbon::parse('2026-11-19'), 'يدوي', null, $this->owner->id);

        $neighbour = $this->known($this->user('cashier', ['dashboard', 'finance', 'journal.reverse'], null, $other));
        $this->actingAs($neighbour)->post(route('admin.finance.journal.reverse', $entry->id), ['reason' => 'ليس قيدي'])->assertNotFound();
        $this->assertFalse(JournalEntry::where('reverses_id', $entry->id)->exists());
    }

    public function test_who_touches_whom_and_who_assigns_which_role_stay_as_they_were(): void
    {
        // مديرُ فرعٍ مخصَّصٌ يحمل ما يحمله المحاسبُ — يمسّه ويُسند وظيفتَه كما كان
        $lead = $this->user('manager', [...Permissions::roleGrants('accountant'), 'dashboard', 'employees']);
        $accountant = $this->user('accountant');

        $this->assertTrue(Permissions::mayTouch($lead, $accountant));
        $this->assertTrue(Permissions::mayAssignRole($lead, 'accountant'));
    }

    public function test_the_migration_never_drops_a_saved_version_and_rolls_an_empty_column_back_and_forth(): void
    {
        $migration = require database_path('migrations/2026_12_11_090000_a_staff_list_remembers_the_actions_it_was_saved_with.php');
        $saved = $this->user('accountant', [...Permissions::SECTIONS]);
        $saved->forceFill(['permissions_known' => Permissions::ACTIONS_VERSION])->save();
        $before = \Illuminate\Support\Facades\DB::table('users')->orderBy('id')->get()->map(fn ($r) => (array) $r)->all();

        // قائمةٌ حُفظت بنسختها: إسقاطُ العمود يعيدها «كما كانت» فترث ما نُزع — فيُردّ
        try {
            $migration->down();
            $this->fail('أُسقط عمودُ النسخة وفيه قائمةٌ محفوظة');
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString('أرجِع الكود وحده', $e->getMessage());
        }
        $this->assertSame($before, \Illuminate\Support\Facades\DB::table('users')->orderBy('id')->get()->map(fn ($r) => (array) $r)->all(), 'تغيّر صفٌّ برفض');
        $this->assertFalse($saved->fresh()->may(Permissions::BOOKS_CLOSE), 'ورثت القائمةُ المحفوظة بعد الرفض');

        // وفارغًا يُسقط ويعود كما كان
        \Illuminate\Support\Facades\DB::table('users')->update(['permissions_known' => null]);
        $migration->down();
        $this->assertFalse(\Illuminate\Support\Facades\Schema::hasColumn('users', 'permissions_known'));
        $migration->up();
        $this->assertTrue(\Illuminate\Support\Facades\Schema::hasColumn('users', 'permissions_known'));
    }
}
