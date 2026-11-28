<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\JobTitle;
use App\Models\Order;
use App\Models\Plan;
use App\Models\User;
use App\Support\BackupService;
use App\Support\Books;
use App\Support\Demo;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * «عرض الأرقام المالية في لوحة التحكم» — بيد صاحب النشاط، ومن الخادم.
 *
 * ═══ ما يُحرس ═══
 *
 *   ١. الموجودُ يوم النشر (العمودُ فارغ) يرى ما كان يراه بالحرف — كلُّ دورٍ
 *      افتراضيّ، والصلاحيّاتُ المخصّصة.
 *   ٢. المُطفَأ لا يصله رقمٌ ماليّ — لا في الصفحة، ولا في النبضة، ولا في
 *      `/app`، ولا في إعادة تحميلٍ جزئيّة يطلب فيها المفاتيحَ بنفسه. ويبقى
 *      له ما ليس مالًا: عددُ الطلبات والعملاء والمنخفضُ من المخزون والأزرار.
 *   ٣. صاحبُ النشاط يرى دائمًا، ولو كُتب في صفّه `false`.
 *   ٤. السحبُ والتطبيقُ مفتوح يسري من النبضة التالية، والمنحُ كذلك.
 *   ٥. يمنحه صاحبُ النشاط وحده: لا مديرٌ يملك الموظّفين، ولا أحدٌ لنفسه، ولا
 *      متجرٌ آخر.
 *   ٦. الموظّفُ الجديد لا يراها حتى تُمنح — على كلّ باقة، ومن شاشة المتجر
 *      ومن المنصّة.
 *   ٧. لا يمسّ قسمًا آخر: الطلباتُ تُقرأ بمبالغها كما كانت.
 *   ٨. النسخةُ الاحتياطيّة تُعيد ما منحه صاحبُ النشاط أو سحبه، ونسخةٌ أقدمُ
 *      من العمود لا تبدّل شيئًا.
 *
 * والمبلغُ المزروع مميّزٌ (٧٬٦٥٤٫٣٢١) فيُبحث عنه في الردّ كلِّه نصًّا: رقمٌ
 * يتسرّب من أيّ مفتاحٍ يُرى، لا من المفاتيح التي نعرفها وحدها.
 */
class TheDashboardMoneyIsTheOwnersToShowTest extends TestCase
{
    use RefreshDatabase;

    private const AMOUNT = 7654.321;

    private Business $shop;

    private Branch $branch;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        $this->shop = Business::create(['name' => 'ورد الخوير', 'type' => 'محل ورود', 'status' => 'نشط', 'phone' => '91234567']);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = $this->user('admin', 'owner');

        $order = Order::create([
            'business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'channel' => 'pos',
            'number' => 'INV-MONEY-1', 'status' => 'مكتمل', 'payment_status' => 'مدفوع', 'is_held' => false,
            'payment_method' => 'نقدي', 'subtotal' => self::AMOUNT, 'discount' => 0, 'tax' => 0, 'total' => self::AMOUNT,
            'ordered_at' => now(),
        ]);
        // وبندٌ بالمبلغ نفسه: «أفضل المنتجات» يقرأ البنود لا الطلب
        DB::table('order_items')->insert([
            'order_id' => $order->id, 'product_id' => null, 'name' => 'بوكيه', 'price' => self::AMOUNT,
            'cost' => 0, 'quantity' => 1, 'total' => self::AMOUNT, 'created_at' => now(), 'updated_at' => now(),
        ]);
        Books::recordSale($order);
    }

    private function user(string $role, string $name, ?array $permissions = null, ?bool $money = null, ?Business $shop = null): User
    {
        return User::create([
            'business_id' => ($shop ?? $this->shop)->id, 'name' => $name, 'email' => $name.'@money.om',
            'password' => bcrypt('password'), 'role' => $role, 'status' => 'نشط',
            'permissions' => $permissions, 'dashboard_money' => $money,
        ]);
    }

    /** المبلغُ المزروع في أيّ صورةٍ يُكتب بها — رقمًا خامًا، أو منسَّقًا بعملة المتجر */
    private function assertNoMoney(string $body, string $where): void
    {
        $this->assertStringNotContainsString('7654.321', $body, "{$where}: المبلغُ خامًا");
        $this->assertStringNotContainsString('7,654.321', $body, "{$where}: المبلغُ منسَّقًا");
        $this->assertStringNotContainsString(json_encode(Demo::money(self::AMOUNT), JSON_UNESCAPED_UNICODE), $body, "{$where}: بطاقة مال");
    }

    /** @return array<string, mixed> */
    private function dashboard(User $user): array
    {
        return $this->actingAs($user)->get(route('admin.dashboard'))->assertOk()->viewData('page')['props'];
    }

    private function pulse(User $user): TestResponse
    {
        return $this->actingAs($user)->getJson(route('admin.dashboard.stats'))->assertOk();
    }

    /* ═════════════════ ١ · الموجودُ يرى ما كان يراه ═════════════════ */

    public function test_everyone_from_before_the_switch_sees_exactly_what_they_saw(): void
    {
        $people = [
            'manager' => $this->user('manager', 'manager'),
            'accountant' => $this->user('accountant', 'accountant'),
            'inventory' => $this->user('inventory', 'inventory'),
            'sales' => $this->user('sales', 'sales'),
            'delivery' => $this->user('delivery', 'delivery'),
            'custom' => $this->user('sales', 'custom', ['dashboard', 'orders']),
        ];

        foreach ($people as $who => $user) {
            $this->assertNull($user->fresh()->dashboard_money, "{$who}: العمودُ فارغ");
            $this->assertTrue(Permissions::seesDashboardMoney($user->fresh()), $who);

            $props = $this->dashboard($user);
            $this->assertFalse($props['moneyHidden'], $who);
            $this->assertNotNull($props['salesSeries'], "{$who}: الرسم");
            $this->assertStringContainsString('7,654.321', json_encode($props, JSON_UNESCAPED_UNICODE), "{$who}: مبيعات اليوم كما كانت");
            $this->assertArrayHasKey('total', $props['recentOrders'][0], "{$who}: إجماليُّ الطلب");
            $this->assertSame(self::AMOUNT, $props['topProducts'][0]['revenue'] ?? null, "{$who}: أفضل المنتجات");

            $this->assertFalse($this->pulse($user)->json('moneyHidden'), "{$who}: النبضة");
            $app = $this->actingAs($user)->get('/app')->viewData('page')['props'];
            $this->assertSame('مبيعات اليوم', $app['cards'][0]['label'], "{$who}: /app");
            $this->assertFalse($app['moneyHidden'], "{$who}: /app");
        }
    }

    /* ═════════════════ ٢ · المُطفَأ لا يصله رقم ═════════════════ */

    public function test_switched_off_the_dashboard_sends_counts_and_no_money(): void
    {
        $clerk = $this->user('sales', 'clerk', null, false);

        $props = $this->dashboard($clerk);
        $this->assertTrue($props['moneyHidden']);
        $this->assertSame(['عدد الطلبات', 'عدد العملاء', 'منتجات منخفضة المخزون'], array_column($props['stats'], 'label'));
        $this->assertSame('1', $props['stats'][0]['value'], 'عددُ الطلبات باقٍ');
        $this->assertNull($props['salesSeries']);
        $this->assertNull($props['paymentDistribution']);
        $this->assertSame([], array_values(array_intersect(array_column($props['statCatalog'], 'key'), ['daily_sales', 'monthly_expenses', 'today_profit'])));
        $this->assertSame('INV-MONEY-1', $props['recentOrders'][0]['id'], 'الطلبُ باقٍ');
        $this->assertArrayNotHasKey('total', $props['recentOrders'][0], 'بلا إجماليّه');
        $this->assertSame([], $props['topProducts']);
        $this->assertSame([], $props['topEmployees']);
        $this->assertNoMoney(json_encode($props, JSON_UNESCAPED_UNICODE), 'اللوحة');

        $pulse = $this->pulse($clerk);
        $this->assertTrue($pulse->json('moneyHidden'));
        $this->assertNoMoney($pulse->getContent(), 'النبضة');

        $app = $this->actingAs($clerk)->get('/app')->assertOk()->viewData('page')['props'];
        $this->assertTrue($app['moneyHidden']);
        $this->assertSame(['طلبات اليوم', 'عدد العملاء', 'منتجات منخفضة المخزون'], array_column($app['cards'], 'label'));
        $this->assertSame('1', $app['cards'][0]['value']);
        $this->assertSame(['orders', 'customers', 'sales'], array_column($app['links'], 'key'), 'الأزرارُ كما كانت');
        $this->assertNoMoney(json_encode($app, JSON_UNESCAPED_UNICODE), '/app');
    }

    /** ومن يطلب المفاتيحَ بنفسه في إعادة تحميلٍ جزئيّة لا يأخذ إلّا ما يأخذه في الصفحة */
    public function test_a_partial_reload_asking_for_the_money_keys_gets_no_money(): void
    {
        $clerk = $this->user('sales', 'clerk', null, false);
        $version = $this->actingAs($clerk)->get(route('admin.dashboard'))->viewData('page')['version'];

        foreach ([
            [route('admin.dashboard'), 'Admin/Dashboard', 'stats,salesSeries,paymentDistribution,recentOrders,topProducts,topEmployees,statCatalog,moneyHidden'],
            ['/app', 'Admin/AppHome', 'cards,links,moneyHidden'],
        ] as [$url, $component, $keys]) {
            $response = $this->actingAs($clerk)->get($url, [
                'X-Inertia' => 'true',
                'X-Inertia-Version' => (string) $version,
                'X-Inertia-Partial-Component' => $component,
                'X-Inertia-Partial-Data' => $keys,
            ])->assertOk();

            $this->assertSame($component, $response->json('component'));
            $this->assertTrue($response->json('props.moneyHidden'), $component);
            $this->assertNoMoney($response->getContent(), "{$component} جزئيًّا");
        }
    }

    /* ═════════════════ ٣ · صاحبُ النشاط يرى دائمًا ═════════════════ */

    public function test_the_owner_always_sees_even_with_false_in_the_row(): void
    {
        $this->owner->forceFill(['dashboard_money' => false])->save();

        $this->assertTrue(Permissions::seesDashboardMoney($this->owner->fresh()));
        $this->assertFalse($this->dashboard($this->owner->fresh())['moneyHidden']);
        $this->assertStringContainsString('7,654.321', $this->pulse($this->owner->fresh())->getContent());

        // ومتجرٌ له صاحبا نشاط: الثاني يرى المفتاحَ مُشعَلًا مقفلًا في صفّ الأوّل، ولا يكتب فيه
        $this->owner->forceFill(['dashboard_money' => null, 'job_title' => 'مدير عام'])->save();
        $partner = $this->user('admin', 'partner');
        $this->assertTrue(Permissions::isOwner($partner));

        $field = $this->actingAs($partner)->get(route('admin.employees.edit', $this->owner->id))->assertOk()->viewData('page')['props']['dashboardMoney'];
        $this->assertTrue($field['always'], 'صفُّ صاحب النشاط لا يُقرأ كصفّ موظّف');
        $this->assertFalse($field['can_grant']);

        $this->actingAs($partner)->put(route('admin.employees.update', $this->owner->id), $this->employeeForm($this->owner, false, 'مدير عام', 'admin'))
            ->assertSessionHasErrors(['dashboard_money' => 'صاحب النشاط يرى الأرقام المالية دائمًا — لا تُعدَّل صلاحيته.']);
        $this->assertNull($this->owner->fresh()->dashboard_money);
    }

    /* ═════════════════ ٤ · السحبُ والمنحُ والتطبيقُ مفتوح ═════════════════ */

    public function test_withdrawing_while_open_stops_the_money_at_the_next_pulse(): void
    {
        $clerk = $this->user('sales', 'clerk');
        $this->assertStringContainsString('7,654.321', $this->pulse($clerk)->getContent(), 'قبل السحب');

        $clerk->forceFill(['dashboard_money' => false])->save();
        $after = $this->pulse($clerk);
        $this->assertTrue($after->json('moneyHidden'), 'النبضةُ التالية تُسقط ما بقي');
        $this->assertNoMoney($after->getContent(), 'بعد السحب');
        $this->assertNoMoney(json_encode($this->actingAs($clerk)->get('/app')->viewData('page')['props'], JSON_UNESCAPED_UNICODE), '/app بعد السحب');

        $clerk->forceFill(['dashboard_money' => true])->save();
        $this->assertStringContainsString('7,654.321', $this->pulse($clerk)->getContent(), 'بعد المنح');
    }

    /* ═════════════════ ٥ · صاحبُ النشاط وحده يمنح ═════════════════ */

    private function employeeForm(User $u, mixed $money, string $title = 'بائع', string $role = 'sales'): array
    {
        JobTitle::firstOrCreate(['business_id' => $u->business_id, 'name' => $title], ['role' => $role]);

        return [
            'name' => $u->name, 'job_title' => $title, 'phone' => '',
            'manual_permissions' => $u->permissions !== null, 'permissions' => $u->permissions ?? [],
            'dashboard_money' => $money,
        ];
    }

    public function test_only_the_owner_grants_or_withdraws_and_no_one_for_themselves(): void
    {
        $clerk = $this->user('sales', 'clerk');
        $manager = $this->user('manager', 'manager');
        $refused = 'صلاحية عرض الأرقام المالية في لوحة التحكم يمنحها صاحب النشاط وحده.';

        // صاحبُ النشاط يسحب ثمّ يمنح
        $this->actingAs($this->owner)->put(route('admin.employees.update', $clerk->id), $this->employeeForm($clerk, false))->assertSessionHasNoErrors();
        $this->assertFalse($clerk->fresh()->dashboard_money);
        $this->actingAs($this->owner)->put(route('admin.employees.update', $clerk->id), $this->employeeForm($clerk, true))->assertSessionHasNoErrors();
        $this->assertTrue($clerk->fresh()->dashboard_money);

        // ومديرٌ يملك الموظّفين لا يمنح ولا يسحب — والقيمةُ كما هي
        $this->actingAs($manager)->put(route('admin.employees.update', $clerk->id), $this->employeeForm($clerk, false))
            ->assertSessionHasErrors(['dashboard_money' => $refused]);
        $this->assertTrue($clerk->fresh()->dashboard_money);

        // ويحفظ ما سواها: القيمةُ كما وصلته لا تُردّ
        $this->actingAs($manager)->put(route('admin.employees.update', $clerk->id), $this->employeeForm($clerk, true))->assertSessionHasNoErrors();
        $this->actingAs($manager)->put(route('admin.employees.update', $clerk->id), $this->employeeForm($clerk, null))->assertSessionHasNoErrors();
        $this->assertTrue($clerk->fresh()->dashboard_money);

        // ولا أحدَ لنفسه — بوظيفته هو. ويردّه حارسُ «حسابك الخاص» قبل هذا الحقل، والنتيجةُ واحدة: لا يتبدّل
        $manager->forceFill(['job_title' => 'مدير'])->save();
        $this->actingAs($manager)->put(route('admin.employees.update', $manager->id), $this->employeeForm($manager, false, 'مدير', 'manager'))
            ->assertSessionHasErrors();
        $this->assertNull($manager->fresh()->dashboard_money);

        // ومتجرٌ آخر لا يمسّ موظّفَه
        $other = Business::create(['name' => 'متجر آخر', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $other->id, 'name' => 'الرئيسي']);
        $otherOwner = $this->user('admin', 'other-owner', null, null, $other);
        $this->actingAs($otherOwner)->put(route('admin.employees.update', $clerk->id), $this->employeeForm($clerk, false))->assertNotFound();
        $this->assertTrue($clerk->fresh()->dashboard_money);
        $this->assertNoMoney(json_encode($this->dashboard($otherOwner), JSON_UNESCAPED_UNICODE), 'مالكُ متجرٍ آخر لا يرى مالَ هذا');
    }

    /* ═════════════════ ٦ · الجديدُ لا يراها حتى تُمنح ═════════════════ */

    private function onPlan(?array $capabilities): void
    {
        $plan = Plan::create(['name' => 'باقة', 'monthly_price' => 9.9, 'yearly_price' => 99, 'capabilities' => $capabilities, 'max_employees' => 0]);
        $this->shop->update(['plan_id' => $plan->id]);
    }

    private function newEmployee(string $username, mixed $money = null, ?User $actor = null)
    {
        JobTitle::firstOrCreate(['business_id' => $this->shop->id, 'name' => 'بائع'], ['role' => 'sales']);

        return $this->actingAs($actor ?? $this->owner)->postJson(route('admin.employees.store'), array_merge([
            'name' => 'موظف '.$username, 'job_title' => 'بائع', 'branch' => 'الرئيسي', 'branches' => [],
            'phone' => '', 'login_username' => $username, 'password' => '', 'status' => true,
            'monthly_target' => '', 'basic_salary' => '', 'allowances' => '',
            'manual_permissions' => false, 'permissions' => [],
        ], $money === null ? [] : ['dashboard_money' => $money]));
    }

    public function test_a_new_employee_starts_without_the_money_on_every_plan(): void
    {
        foreach (['الأساسية' => [], 'الاحترافية' => ['custom_permissions']] as $plan => $capabilities) {
            $this->onPlan($capabilities);
            $tag = $capabilities === [] ? 'basic' : 'pro';

            $this->newEmployee("plain{$tag}")->assertSessionHasNoErrors();
            $plain = User::where('business_id', $this->shop->id)->where('name', "موظف plain{$tag}")->firstOrFail();
            $this->assertFalse($plain->dashboard_money, "{$plan}: الجديدُ لا يراها");
            $this->assertTrue($this->dashboard($plain)['moneyHidden'], "{$plan}: ولوحتُه بلا مال");

            $this->newEmployee("granted{$tag}", true)->assertSessionHasNoErrors();
            $this->assertTrue(User::where('name', "موظف granted{$tag}")->firstOrFail()->dashboard_money, "{$plan}: صاحبُ النشاط يمنح عند الإضافة");

            // والمفتاحُ في الشاشة لصاحب النشاط على كلّ باقة
            $field = $this->actingAs($this->owner)->get(route('admin.employees.edit', $plain->id))->viewData('page')['props']['dashboardMoney'];
            $this->assertSame(['value' => false, 'sees' => false, 'can_grant' => true, 'always' => false], $field, $plan);
        }

        // ومديرٌ يضيف موظّفًا لا يمنحه المال
        $manager = $this->user('manager', 'manager');
        $this->newEmployee('bymanager', true, $manager)->assertJsonValidationErrors('dashboard_money');
        $this->newEmployee('bymanager2', null, $manager)->assertSessionHasNoErrors();
        $this->assertFalse(User::where('name', 'موظف bymanager2')->firstOrFail()->dashboard_money);
        $this->assertFalse($this->actingAs($manager)->get(route('admin.employees.create'))->viewData('page')['props']['dashboardMoney']['can_grant']);
    }

    public function test_staff_the_platform_adds_start_without_the_money(): void
    {
        $platform = User::create(['business_id' => null, 'name' => 'مدير المنصة', 'email' => 'root@money.om', 'password' => bcrypt('password'), 'role' => 'super_admin', 'status' => 'نشط']);

        $this->actingAs($platform)->post(route('super-admin.users.store'), [
            'name' => 'موظف من المنصة', 'email' => 'staff@money.om', 'role' => 'sales',
            'business_id' => $this->shop->id, 'password' => 'password-123',
        ])->assertSessionHasNoErrors();

        $this->assertFalse(User::where('email', 'staff@money.om')->firstOrFail()->dashboard_money);
    }

    /* ═════════════════ ٧ · لا يمسّ قسمًا آخر ═════════════════ */

    public function test_other_sections_keep_their_own_permissions_and_their_money(): void
    {
        $clerk = $this->user('sales', 'clerk', null, false);

        $orders = $this->actingAs($clerk)->get(route('admin.orders.index'))->assertOk();
        $this->assertStringContainsString('7654.321', json_encode($orders->viewData('page')['props']), 'الطلباتُ بمبالغها كما كانت');
        $this->actingAs($clerk)->get(route('admin.customers.index'))->assertOk();
        $this->actingAs($clerk)->get(route('admin.finance.paymentLinks'))->assertForbidden();
    }

    /* ═════════════════ ٨ · النسخةُ الاحتياطيّة ═════════════════ */

    private function restoreFrom(string $json): void
    {
        $this->actingAs($this->owner)->post(route('admin.backup.restore'), [
            'backup' => UploadedFile::fake()->createWithContent('backup.json', $json), 'confirm' => true,
        ])->assertRedirect()->assertSessionHasNoErrors();
    }

    public function test_a_restore_brings_back_what_the_owner_set_and_an_older_file_changes_nothing(): void
    {
        Storage::fake('local');
        $off = $this->user('sales', 'off', null, false);
        $on = $this->user('sales', 'on', null, true);
        $before = $this->user('sales', 'before');

        $json = BackupService::json($this->shop->id);

        // بعد النسخة تبدّل كلُّ شيء — والاستعادةُ تُعيده كما كان يومَها
        DB::table('users')->where('id', $off->id)->update(['dashboard_money' => true]);
        DB::table('users')->where('id', $on->id)->update(['dashboard_money' => false]);
        DB::table('users')->where('id', $before->id)->update(['dashboard_money' => false]);

        $this->restoreFrom($json);

        $this->assertFalse($off->fresh()->dashboard_money, 'المسحوبُ عاد يرى بعد الاستعادة');
        $this->assertTrue($on->fresh()->dashboard_money);
        $this->assertNull($before->fresh()->dashboard_money);

        // ونسخةٌ أُخذت قبل العمود لا تحمله — فلا تمنح أحدًا ولا تسحب منه
        $old = json_decode($json, true);
        foreach ($old['users'] as &$row) {
            unset($row['dashboard_money']);
        }
        unset($row);
        DB::table('users')->where('id', $off->id)->update(['dashboard_money' => true]);
        DB::table('users')->where('id', $on->id)->update(['dashboard_money' => false]);

        $this->restoreFrom(json_encode($old, JSON_UNESCAPED_UNICODE));

        $this->assertTrue($off->fresh()->dashboard_money, 'نسخةٌ قديمة بدّلت ما منحه صاحبُ النشاط بعدها');
        $this->assertFalse($on->fresh()->dashboard_money, 'نسخةٌ قديمة بدّلت ما سحبه صاحبُ النشاط بعدها');
    }
}
