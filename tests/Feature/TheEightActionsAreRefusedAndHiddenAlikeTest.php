<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\ImportBatch;
use App\Models\JobTitle;
use App\Models\Plan;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\Supplier;
use App\Models\User;
use App\Support\Ledger;
use App\Support\Permissions;
use App\Support\PurchaseOrders;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Route;
use Tests\Support\ConfirmPermissionsChange;
use Tests\TestCase;

/**
 * العمليّاتُ الثماني: الخادمُ يردّ، والشاشةُ لا ترسم ما يُردّ — بالسؤال نفسِه (#294).
 *
 * ═══ ما يُثبَت (موجزا المالك الرابع والخامس) ═══
 *
 *   ١ — كلُّ بابٍ عليه `may:` أحدِ الثمانية يُردّ بـ403 لمن يملك قسمَه ولا يملك فعلَه،
 *       ويمرّ لمن يملكهما — والأبوابُ تُقرأ من المسارات نفسِها، فبابٌ يُضاف يُسأل.
 *   ٢ — وعلامةُ كلّ زرٍّ مخفيٍّ من الخادم بـ`User::may` نفسِه: التسويات، وكميّةُ المنتج
 *       في التعديل والقائمة، والتراجعُ عن الاستيراد، والمحذوفات، وعكسُ القيد، وحذفُ أمر الشراء.
 *   ٣ — وحقلٌ ليس من الصلاحيات لا يمسّها: الاسمُ والهاتفُ واسمُ الدخول وكلمةُ المرور
 *       والحالةُ والهدفُ والراتبُ والفرعُ وإسنادُ الفروع.
 *   ٤ — وما سُحب لا يعود: لا بالوراثة ولا بتبديل الوظيفة.
 *   ٥ — والباقاتُ كلُّها والمتاجرُ والفروعُ والأدوار: كما كانت يومَ النشر.
 *   ٦ — و«الأرقام المالية في اللوحة» (#298) لا يمسّها حفظُ صلاحيات، ولا يفتحها فعلٌ من
 *       الثمانية. و`/app` (#290) يسأل الأسئلةَ نفسَها، والملفُّ التعريفيّ لا يمنح شيئًا.
 */
class TheEightActionsAreRefusedAndHiddenAlikeTest extends TestCase
{
    use RefreshDatabase;

    private const EIGHT = [
        'journal.reverse', 'books.close', 'bank.reconcile', 'paymob.settle',
        'expense.delete', 'purchase.delete', 'stock.adjust', 'stock.count',
    ];

    private Business $shop;

    private User $owner;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-11-20 10:00:00');
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'ورد الأبواب', 'type' => 'محل ورود', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach ([['صاحب النشاط', 'admin'], ['كاشير', 'cashier'], ['محاسب', 'accountant'], ['مدير', 'manager'], ['أمين مخزن', 'inventory'], ['بائع', 'sales'], ['سائق', 'delivery']] as [$name, $role]) {
            JobTitle::create(['business_id' => $this->shop->id, 'name' => $name, 'role' => $role]);
        }
        $this->owner = $this->user('admin', null, 'صاحب النشاط');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function user(string $role, ?array $permissions = null, ?string $title = null, ?string $known = null, ?Business $shop = null): User
    {
        $this->n++;
        $user = User::create([
            'business_id' => ($shop ?? $this->shop)->id, 'name' => 'موظّف '.$this->n, 'email' => 'doors-'.$this->n.'@abaadapp.om',
            'password' => bcrypt('password12345'), 'role' => $role, 'status' => 'نشط', 'permissions' => $permissions,
            'job_title' => $title ?? ['admin' => 'صاحب النشاط', 'cashier' => 'كاشير', 'accountant' => 'محاسب', 'manager' => 'مدير', 'inventory' => 'أمين مخزن', 'sales' => 'بائع', 'delivery' => 'سائق'][$role],
        ]);
        if ($known !== null) {
            $user->forceFill(['permissions_known' => $known])->save();
        }

        return $user->fresh();
    }

    /** كلُّ مسارٍ يحرسه أحدُ الثمانية بـ`may:` — من جدول المسارات نفسِه */
    private static function guardedRoutes(): array
    {
        return collect(Route::getRoutes())->map(function ($route) {
            $may = collect($route->gatherMiddleware())->first(fn ($m) => is_string($m) && str_starts_with($m, 'may:') && in_array(substr($m, 4), self::EIGHT, true));

            return $may === null ? null : [
                'name' => $route->getName(), 'method' => strtolower(collect($route->methods())->first(fn ($m) => $m !== 'HEAD')),
                'params' => collect($route->parameterNames())->mapWithKeys(fn ($p) => [$p => 0])->all(), 'action' => substr($may, 4),
            ];
        })->filter()->values()->all();
    }

    private function knock(User $as, array $door): int
    {
        $status = $this->actingAs($as)->{$door['method']}(route($door['name'], $door['params']), [])->getStatusCode();
        $this->assertLessThan(500, $status, "{$door['name']} انفجر بـ{$status}");

        return $status;
    }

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

    /* ═══════════ ١ — كلُّ بابٍ يُسأل مباشرةً ═══════════ */

    public function test_every_guarded_door_refuses_a_direct_request_without_its_action_and_opens_with_it(): void
    {
        $doors = self::guardedRoutes();
        $this->assertGreaterThanOrEqual(22, count($doors), 'نقصت أبوابٌ محروسة');

        $without = $this->user('cashier', Permissions::SECTIONS, null, Permissions::ACTIONS_VERSION);
        $with = $this->user('cashier', [...Permissions::SECTIONS, ...self::EIGHT], null, Permissions::ACTIONS_VERSION);
        $wrong = [];

        foreach ($doors as $door) {
            if ($this->knock($without, $door) !== 403) {
                $wrong[] = "{$door['name']} مرّ بلا {$door['action']}";
            }
            if ($this->knock($with, $door) === 403) {
                $wrong[] = "{$door['name']} رُدّ ومعه {$door['action']}";
            }
        }

        $this->assertSame([], $wrong);
    }

    /* ═══════════ ٢ — علامةُ كلّ زرٍّ من الخادم ═══════════ */

    public function test_the_screens_receive_each_flag_from_the_same_question_the_door_asks(): void
    {
        $product = Product::create(['business_id' => $this->shop->id, 'name' => 'باقة ورد', 'price' => 10, 'cost' => 4, 'quantity' => 5]);
        $sections = ['dashboard', 'finance', 'products', 'purchases', 'settings', 'expenses'];
        $without = $this->user('cashier', $sections, null, Permissions::ACTIONS_VERSION);
        $with = $this->user('cashier', [...$sections, ...self::EIGHT], null, Permissions::ACTIONS_VERSION);

        foreach ([[$without, false], [$with, true]] as [$who, $may]) {
            $this->actingAs($who)->get(route('admin.finance.paymentLinks'))->assertOk()
                ->assertInertia(fn ($p) => $p->where('may_settle', $may));
            $this->actingAs($who)->get(route('admin.products.edit', $product->id))->assertOk()
                ->assertInertia(fn ($p) => $p->where('mayAdjustStock', $may));
            $this->actingAs($who)->get(route('admin.products.index'))->assertOk()
                ->assertInertia(fn ($p) => $p->where('mayAdjustStock', $may));
            $this->actingAs($who)->get(route('admin.settings.trash'))->assertOk()
                ->assertInertia(fn ($p) => $p->where('mayRestoreExpenses', $may));

            $mayActions = $this->actingAs($who)->get(route('admin.dashboard'))->viewData('page')['props']['auth']['mayActions'] ?? [];
            foreach (self::EIGHT as $action) {
                $this->assertSame($may, in_array($action, $mayActions, true), "mayActions ← {$action}");
            }
        }
    }

    public function test_a_journal_entry_and_a_purchase_order_draw_their_buttons_only_for_whoever_may(): void
    {
        $account = fn (string $code) => Account::where('business_id', $this->shop->id)->where('code', $code)->firstOrFail();
        Ledger::post($this->shop->id, 'قيدٌ يدويّ', [
            ['account' => $account('5900'), 'debit' => 30.0, 'credit' => 0.0],
            ['account' => $account('1200'), 'debit' => 0.0, 'credit' => 30.0],
        ], Carbon::parse('2026-11-19'), 'يدوي', null, $this->owner->id);
        $supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد الخليج']);
        $po = PurchaseOrder::create([
            'business_id' => $this->shop->id, 'number' => PurchaseOrders::nextNumber($this->shop->id),
            'supplier_id' => $supplier->id, 'supplier_name' => $supplier->name, 'status' => PurchaseOrders::SENT, 'total' => 10, 'ordered_at' => now(),
        ]);

        foreach ([[false, ['dashboard', 'finance', 'purchases']], [true, ['dashboard', 'finance', 'purchases', 'journal.reverse', 'purchase.delete']]] as [$may, $list]) {
            $who = $this->user('cashier', $list, null, Permissions::ACTIONS_VERSION);
            $entries = $this->actingAs($who)->get(route('admin.finance.journal'))->viewData('page')['props']['entries'];
            $this->assertSame($may, collect($entries)->contains(fn ($e) => $e['mayReverse']), 'عكسُ القيد');
            $this->actingAs($who)->get(route('admin.purchases.show', $po->id))->assertOk()
                ->assertInertia(fn ($p) => $p->where('can.delete', $may));
        }
    }

    public function test_undoing_an_import_that_moved_stock_is_flagged_and_refused_without_stock_adjust(): void
    {
        $product = Product::create(['business_id' => $this->shop->id, 'name' => 'باقة ورد', 'price' => 10, 'cost' => 4, 'quantity' => 8]);
        ImportBatch::create([
            'business_id' => $this->shop->id, 'user_id' => $this->owner->id, 'type' => 'products', 'file' => 'stock.csv',
            'added' => 0, 'updated' => 1, 'payload' => ['updated' => [['id' => $product->id, 'before' => ['price' => 10], 'moved' => 3]]],
        ]);
        $without = $this->user('cashier', ['dashboard', 'products'], null, Permissions::ACTIONS_VERSION);

        $this->actingAs($without)->get(route('admin.products.index'))->assertOk()
            ->assertInertia(fn ($p) => $p->where('lastImport.moves_stock', true)->where('mayAdjustStock', false));

        // والبابُ نفسُه يردّه — ولا تُعاد الكميّة
        $this->actingAs($without)->post(route('admin.products.import.undo'))->assertRedirect();
        $this->assertSame(8, (int) $product->fresh()->quantity);
        $this->assertNull(ImportBatch::where('business_id', $this->shop->id)->value('undone_at'));
    }

    /* ═══════════ ٣ — حقلٌ ليس من الصلاحيات لا يمسّها ═══════════ */

    public function test_no_non_permission_field_changes_the_permissions_or_the_vocabulary(): void
    {
        $branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'فرع الخوير']);
        $changes = [
            'الاسم' => ['name' => 'اسمٌ آخر'],
            'الهاتف' => ['phone' => '91234567'],
            'اسم الدخول' => ['login_username' => null],
            'كلمة المرور' => ['password' => 'a-new-password-123'],
            'الحالة' => ['status' => false],
            'الهدف الشهري' => ['monthly_target' => '500'],
            'الراتب والبدلات' => ['basic_salary' => '300', 'allowances' => '50'],
            'الفرع المكتوب' => ['branch' => 'فرع الخوير'],
            'إسناد الفروع' => ['branches' => [$branch->id]],
            'ظهور المال في اللوحة' => ['dashboard_money' => false],
        ];

        foreach ($changes as $what => $over) {
            foreach ([$this->user('cashier', ['dashboard', 'finance', 'expenses']), $this->user('accountant')] as $employee) {
                $raw = $employee->getRawOriginal('permissions');
                $before = array_map(fn ($a) => $employee->may($a), self::EIGHT);

                // واسمُ الدخول فريدٌ في المتجر — يُكتب لكلّ موظّفٍ اسمٌ جديدٌ له
                $over = array_key_exists('login_username', $over) ? ['login_username' => 'renamed-'.$employee->id] : $over;
                $this->actingAs($this->owner)->put(route('admin.employees.update', $employee->id), $this->form($employee, $over))
                    ->assertSessionHasNoErrors();

                $after = $employee->fresh();
                $this->assertSame($raw, $after->getRawOriginal('permissions'), "{$what} كتب القائمة");
                $this->assertNull($after->permissions_known, "{$what} قلب نسخةَ المفردات");
                $this->assertSame($before, array_map(fn ($a) => $after->may($a), self::EIGHT), "{$what} غيّر ما يملكه");
            }
        }
    }

    /* ═══════════ ٤ — ما سُحب لا يعود ═══════════ */

    public function test_a_withdrawn_action_never_comes_back_by_inheritance_or_by_a_role_change(): void
    {
        $clerk = $this->user('cashier', ['dashboard', 'finance']);
        $this->assertTrue($clerk->may('journal.reverse'));

        // يُمنح صراحةً ثمّ يُسحب
        $this->actingAs($this->owner)->put(route('admin.employees.update', $clerk->id), $this->form($clerk, [
            'permissions' => [...Permissions::shownList($clerk), 'books.close'],
        ]))->assertSessionHasNoErrors();
        $clerk = $clerk->fresh();
        $this->actingAs($this->owner)->put(route('admin.employees.update', $clerk->id), $this->form($clerk, [
            'permissions' => array_values(array_diff($clerk->permissions, ['journal.reverse'])),
        ]))->assertSessionHasNoErrors();
        $this->assertFalse($clerk->fresh()->may('journal.reverse'));

        // ثمّ حفظةٌ بلا تغيير، ثمّ تبديلُ وظيفة، ثمّ حفظةٌ أخرى — ولا يعود
        foreach ([[], ['job_title' => 'محاسب'], ['job_title' => 'مدير'], []] as $over) {
            $clerk = $clerk->fresh();
            $this->actingAs($this->owner)->put(route('admin.employees.update', $clerk->id), ConfirmPermissionsChange::to($clerk, $this->form($clerk, $over)))
                ->assertSessionHasNoErrors();
            $this->assertFalse($clerk->fresh()->may('journal.reverse'), 'عاد بعد '.json_encode($over, JSON_UNESCAPED_UNICODE));
        }

        // ومن يتبع وظيفتَه: يُنقل إلى «خصّص» بلا الفعل، ثمّ يعود إلى وظيفته، ثمّ تُبدَّل — ولا يعود
        $accountant = $this->user('accountant');
        $this->actingAs($this->owner)->put(route('admin.employees.update', $accountant->id), ConfirmPermissionsChange::to($accountant, $this->form($accountant, [
            'manual_permissions' => true, 'permissions' => array_values(array_diff(Permissions::shownRoleGrants($accountant), ['journal.reverse'])),
        ])))->assertSessionHasNoErrors();
        foreach ([['manual_permissions' => false], ['job_title' => 'مدير']] as $over) {
            $accountant = $accountant->fresh();
            $this->actingAs($this->owner)->put(route('admin.employees.update', $accountant->id), ConfirmPermissionsChange::to($accountant, $this->form($accountant, $over)))
                ->assertSessionHasNoErrors();
            $this->assertFalse($accountant->fresh()->may('journal.reverse'), 'عاد بعد '.json_encode($over, JSON_UNESCAPED_UNICODE));
        }
    }

    /* ═══════════ ٥ — الباقاتُ والمتاجرُ والفروعُ والأدوار ═══════════ */

    public function test_every_plan_every_role_and_every_branch_scope_keep_deploy_day_as_it_was(): void
    {
        $sections = ['finance' => ['admin', 'manager', 'accountant'], 'settings' => ['admin', 'manager'], 'expenses' => ['admin', 'manager', 'accountant'],
            'purchases' => ['admin', 'manager', 'accountant', 'inventory'], 'inventory' => ['admin', 'manager', 'inventory'], 'products' => ['admin', 'manager', 'inventory', 'sales']];
        $opSections = ['journal.reverse' => ['finance'], 'books.close' => ['settings'], 'bank.reconcile' => ['finance'], 'paymob.settle' => ['finance'],
            'expense.delete' => ['expenses'], 'purchase.delete' => ['purchases'], 'stock.adjust' => ['inventory', 'products'], 'stock.count' => ['inventory']];
        $plans = [
            'بلا باقة' => null,
            'لا تبيع التخصيص' => Plan::create(['name' => 'الأساسية', 'monthly_price' => 9.9, 'yearly_price' => 99, 'capabilities' => []]),
            'تبيع التخصيص' => Plan::create(['name' => 'الاحترافية', 'monthly_price' => 19.9, 'yearly_price' => 199, 'capabilities' => ['custom_permissions']]),
        ];
        $branch = Branch::where('business_id', $this->shop->id)->firstOrFail();
        $wrong = [];

        foreach ($plans as $planName => $plan) {
            $this->shop->update(['plan_id' => $plan?->id]);
            foreach (['admin', 'manager', 'accountant', 'inventory', 'sales', 'delivery', 'cashier'] as $role) {
                $user = $this->user($role);
                $user->branches()->sync([$branch->id]); // موظّفٌ مسنَدٌ إلى فرع
                $user = $user->fresh();
                foreach ($opSections as $op => $secs) {
                    $expected = collect($secs)->contains(fn ($s) => in_array($role, $sections[$s], true));
                    if ($user->may($op) !== $expected) {
                        $wrong[] = "{$planName} · {$role} · {$op}";
                    }
                }
            }
        }
        $this->assertSame([], $wrong);

        // وباقةٌ لا تبيع التخصيص لا يُمنح فيها أحدُ الثمانية بالاسم لمن يتبع وظيفتَه
        $this->shop->update(['plan_id' => $plans['لا تبيع التخصيص']->id]);
        $clerk = $this->user('cashier');
        $this->actingAs($this->owner)->put(route('admin.employees.update', $clerk->id), ConfirmPermissionsChange::to($clerk, $this->form($clerk, [
            'manual_permissions' => true, 'permissions' => [...Permissions::roleGrants('cashier'), 'finance', 'journal.reverse'],
        ])))->assertSessionHasErrors('permissions');
        $this->assertFalse($clerk->fresh()->may('journal.reverse'));
    }

    public function test_one_shop_never_reaches_another_shops_employees_or_doors(): void
    {
        $other = Business::create(['name' => 'متجر الجار', 'type' => 'محل ورود', 'status' => 'نشط']);
        Ledger::seedChart($other->id);
        JobTitle::create(['business_id' => $other->id, 'name' => 'كاشير', 'role' => 'cashier']);
        $theirs = $this->user('cashier', ['dashboard', 'finance'], 'كاشير', null, $other);

        // صاحبُ هذا المتجر لا يمسّ موظّفَ الجار: لا يقرؤه ولا يمنحه ولا يسحب منه
        $this->actingAs($this->owner)->get(route('admin.employees.edit', $theirs->id))->assertNotFound();
        $this->actingAs($this->owner)->put(route('admin.employees.update', $theirs->id), $this->form($theirs, [
            'permissions' => ['dashboard', 'finance', 'journal.reverse', 'books.close'],
        ]))->assertNotFound();
        $this->assertSame(['dashboard', 'finance'], $theirs->fresh()->permissions);
        $this->assertNull($theirs->fresh()->permissions_known);

        // وفعلٌ في متجرٍ لا يفتح بابًا في الآخر: مصروفُ هذا المتجر لا يُحذف من الجار
        $expense = Expense::create(['business_id' => $this->shop->id, 'type' => 'إيجار', 'description' => 'لنا', 'amount' => 10,
            'method' => 'نقدي', 'status' => Expense::PAID, 'spent_at' => '2026-11-19']);
        $neighbour = $this->user('cashier', ['dashboard', 'expenses', 'expense.delete'], 'كاشير', Permissions::ACTIONS_VERSION, $other);
        $this->actingAs($neighbour)->delete(route('admin.expenses.destroy', $expense->id))->assertNotFound();
        $this->assertNotNull(Expense::find($expense->id));
    }

    /* ═══════════ ٦ — مالُ اللوحة (#298) و`/app` (#290) ═══════════ */

    public function test_dashboard_money_is_untouched_by_permission_saves_and_hidden_whatever_actions_are_held(): void
    {
        foreach ([null, false, true] as $money) {
            $clerk = $this->user('cashier', ['dashboard', 'finance']);
            $clerk->forceFill(['dashboard_money' => $money])->save();
            $clerk = $clerk->fresh();

            // حفظُ صلاحياتٍ وتبديلُ وظيفةٍ لا يمسّان العمود — والنموذجُ لا يرسله
            $form = $this->form($clerk, ['permissions' => [...Permissions::shownList($clerk), 'books.close']]);
            unset($form['dashboard_money']);
            $this->actingAs($this->owner)->put(route('admin.employees.update', $clerk->id), $form)->assertSessionHasNoErrors();
            $clerk = $clerk->fresh();
            $this->actingAs($this->owner)->put(route('admin.employees.update', $clerk->id), ConfirmPermissionsChange::to($clerk, $this->form($clerk, ['job_title' => 'محاسب'])))
                ->assertSessionHasNoErrors();
            $this->assertSame($money, $clerk->fresh()->dashboard_money, 'مسّ حفظُ الصلاحيات عمودَ المال');
        }

        // ومن حُجب عنه المالُ لا يراه ولو ملك الثمانيةَ كلَّها
        $hidden = $this->user('cashier', ['dashboard', 'finance', 'settings', ...self::EIGHT], null, Permissions::ACTIONS_VERSION);
        $hidden->forceFill(['dashboard_money' => false])->save();
        $this->assertFalse(Permissions::seesDashboardMoney($hidden->fresh()));
    }

    public function test_the_app_entry_grants_nothing_and_a_refused_action_stays_refused_through_it(): void
    {
        $clerk = $this->user('cashier', ['dashboard', 'finance'], null, Permissions::ACTIONS_VERSION);

        $app = $this->actingAs($clerk)->get(route('admin.dashboard.app'));
        $this->assertLessThan(500, $app->getStatusCode());
        if ($app->getStatusCode() === 200 && $app->viewData('page') !== null) {
            $this->assertNotContains('journal.reverse', $app->viewData('page')['props']['auth']['mayActions'] ?? []);
        }

        // والبابُ نفسُه — من التطبيق أو من المتصفّح — يُردّ
        $this->actingAs($clerk)->withHeaders(['Referer' => url('/app')])
            ->post(route('admin.finance.journal.reverse', 0), ['reason' => 'من التطبيق'])->assertForbidden();
        $this->assertFalse($clerk->fresh()->may('journal.reverse'));

        // والملفُّ التعريفيّ للتطبيق ثابتٌ لا يعرف أحدًا ولا يمنح صلاحية
        $manifest = json_decode(file_get_contents(public_path('brand/abaad/manifest.webmanifest')), true, 512, JSON_THROW_ON_ERROR);
        foreach (['permissions', 'mayActions', 'abilities', 'user', 'auth'] as $key) {
            $this->assertArrayNotHasKey($key, $manifest);
        }
    }
}
