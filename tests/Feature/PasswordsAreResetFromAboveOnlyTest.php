<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\JobTitle;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/** سياسةُ كلمات المرور بقرار المالك — انظر `App\Support\PasswordPolicy`. */
class PasswordsAreResetFromAboveOnlyTest extends TestCase
{
    use RefreshDatabase;

    private const OLD = 'old-secret-1';

    private const NEW = 'new-secret-2';

    private Business $shop;

    private User $owner;

    private User $manager;

    private User $cashier;

    private User $platform;

    protected function setUp(): void
    {
        parent::setUp();
        config(['session.driver' => 'database']);
        // البريدُ مضبوطٌ: فلا يُقفل بابُ الاستعادة إلّا بالسياسة
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.test']);

        $this->shop = $this->shop('متجري');
        $this->owner = $this->user('owner', 'admin', $this->shop);
        // يملك قسمَ الموظفين كلَّه — ومع ذلك لا يغيّر كلمة
        $this->manager = $this->user('manager', 'manager', $this->shop, ['dashboard', 'employees', 'settings', 'pos']);
        $this->cashier = $this->user('cashier', 'cashier', $this->shop);
        $this->platform = $this->user('root', 'super_admin', null);
    }

    private function shop(string $name): Business
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        JobTitle::create(['business_id' => $shop->id, 'name' => 'كاشير', 'role' => 'cashier']);

        return $shop;
    }

    private function user(string $name, string $role, ?Business $shop, ?array $permissions = null): User
    {
        return User::create([
            'business_id' => $shop?->id, 'name' => $name, 'email' => $name.($shop?->id ?? 0).'@abaadapp.om', 'role' => $role,
            'job_title' => 'كاشير', 'status' => 'نشط', 'password' => self::OLD, 'permissions' => $permissions,
        ]);
    }

    private function openSession(User $user, string $id): void
    {
        DB::table('sessions')->insert(['id' => $id, 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);
    }

    private function assertPassword(User $user, string $password): void
    {
        $this->assertTrue(Hash::check($password, $user->fresh()->password), $user->name);
    }

    private function employeeForm(User $user, array $more = []): array
    {
        return $more + ['name' => $user->name, 'job_title' => 'كاشير', 'phone' => '91234567'];
    }

    public function test_the_owner_resets_his_staff_and_they_are_signed_out_everywhere(): void
    {
        $this->openSession($this->cashier, 'till');
        $before = $this->cashier->fresh()->remember_token;

        $this->actingAs($this->owner)->post(route('admin.employees.resetPassword', $this->cashier->id))->assertRedirect();

        $this->assertFalse(Hash::check(self::OLD, $this->cashier->fresh()->password));
        $this->assertDatabaseMissing('sessions', ['id' => 'till']);
        $this->assertNotSame($before, $this->cashier->fresh()->remember_token);
    }

    public function test_the_owner_types_a_password_in_the_employee_form(): void
    {
        $this->openSession($this->cashier, 'till');

        $this->actingAs($this->owner)->put(route('admin.employees.update', $this->cashier->id), $this->employeeForm($this->cashier, ['password' => self::NEW]))
            ->assertSessionHasNoErrors();

        $this->assertPassword($this->cashier, self::NEW);
        $this->assertDatabaseMissing('sessions', ['id' => 'till']);
    }

    public function test_a_manager_with_the_whole_staff_section_resets_nobody(): void
    {
        $this->actingAs($this->manager)->post(route('admin.employees.resetPassword', $this->cashier->id))->assertForbidden();
        $this->put(route('admin.employees.update', $this->cashier->id), $this->employeeForm($this->cashier, ['password' => self::NEW]))
            ->assertSessionHasErrors('password');

        $this->assertPassword($this->cashier, self::OLD);
        // ويبقى له ما كان: تعديلُ بياناته بلا كلمة
        $this->put(route('admin.employees.update', $this->cashier->id), $this->employeeForm($this->cashier, ['phone' => '99887766']))
            ->assertSessionHasNoErrors();
        $this->assertStringContainsString('99887766', (string) $this->cashier->fresh()->phone);
    }

    public function test_the_screens_draw_the_button_for_the_owner_alone(): void
    {
        $sees = fn (User $as, bool $may) => $this->actingAs($as)->get(route('admin.employees.show', $this->cashier->id))
            ->assertInertia(fn (AssertableInertia $page) => $page->where('may_reset_password', $may));
        $sees($this->owner, true);
        $sees($this->manager, false);

        $this->actingAs($this->manager)->get(route('admin.employees.edit', $this->cashier->id))
            ->assertInertia(fn (AssertableInertia $page) => $page->where('employee.may_set_password', false));
    }

    public function test_an_owner_never_reaches_another_shop_nor_a_partner(): void
    {
        $other = $this->user('stranger', 'cashier', $this->shop('الجار'));
        $partner = $this->user('partner', 'admin', $this->shop);

        $this->actingAs($this->owner)->post(route('admin.employees.resetPassword', $other->id))->assertNotFound();
        $this->post(route('admin.employees.resetPassword', $partner->id))->assertForbidden();

        $this->assertPassword($other, self::OLD);
        $this->assertPassword($partner, self::OLD);
    }

    public function test_an_admin_whose_permissions_were_narrowed_is_not_an_owner(): void
    {
        $narrowed = $this->user('narrowed', 'admin', $this->shop, ['dashboard', 'employees']);

        $this->actingAs($narrowed)->put(route('profile.update'), $this->profile($narrowed))->assertSessionHasErrors('password');
        $this->assertPassword($narrowed, self::OLD);
    }

    private function profile(User $user): array
    {
        return ['name' => $user->name, 'email' => $user->email, 'current_password' => self::OLD, 'password' => self::NEW, 'password_confirmation' => self::NEW];
    }

    public function test_the_owner_changes_his_own_and_his_other_devices_sign_in_again(): void
    {
        $this->openSession($this->owner, 'old-phone');
        $this->openSession($this->cashier, 'till');

        $this->actingAs($this->owner)->put(route('profile.update'), $this->profile($this->owner))->assertSessionHasNoErrors();

        $this->assertPassword($this->owner, self::NEW);
        $this->assertDatabaseMissing('sessions', ['id' => 'old-phone']);
        $this->assertDatabaseHas('sessions', ['id' => 'till']);
        $this->assertAuthenticatedAs($this->owner);
        $this->get(route('profile.edit'))->assertOk();
    }

    public function test_no_employee_changes_his_own(): void
    {
        foreach ([$this->manager, $this->user('sales', 'sales', $this->shop, ['dashboard']), $this->user('agent', 'platform_sales', null)] as $user) {
            $this->actingAs($user)->get(route('profile.edit'))->assertInertia(fn (AssertableInertia $page) => $page->where('changes_password', false));
            $this->put(route('profile.update'), $this->profile($user))->assertSessionHasErrors('password');
            $this->assertPassword($user, self::OLD);
        }
        $this->actingAs($this->cashier)->put(route('profile.update'), $this->profile($this->cashier));
        $this->assertPassword($this->cashier, self::OLD);
    }

    private function hire(array $more = []): array
    {
        return $more + ['name' => 'جديد', 'login_username' => 'new-one', 'job_title' => 'كاشير'];
    }

    public function test_a_manager_adds_an_employee_whose_first_password_the_owner_issues(): void
    {
        // المدير: الكلمةُ في الطلب تُردّ، ولا يُضاف أحد
        $this->actingAs($this->manager)->post(route('admin.employees.store'), $this->hire(['password' => self::NEW]))->assertSessionHasErrors('password');
        $this->assertDatabaseMissing('users', ['name' => 'جديد']);
        $this->get(route('admin.employees.create'))->assertInertia(fn (AssertableInertia $page) => $page->where('may_set_password', false));

        // وبلا كلمة: يُضاف، ولا تصل المولَّدةُ شاشتَه ولا جلستَه
        $this->post(route('admin.employees.store'), $this->hire())->assertSessionHasNoErrors()->assertSessionMissing('issued_password');
        $made = User::where('name', 'جديد')->sole();
        $this->get(route('admin.employees.show', $made->id))->assertInertia(fn (AssertableInertia $page) => $page->where('flash.password', null)->where('may_reset_password', false));

        // وصاحبُ النشاط يُصدرها، فيدخل بها الموظف
        $this->actingAs($this->owner)->post(route('admin.employees.resetPassword', $made->id))->assertSessionHas('issued_password');
        $issued = null;
        $this->get(route('admin.employees.show', $made->id))->assertInertia(function (AssertableInertia $page) use (&$issued) {
            $issued = $page->toArray()['props']['flash']['password'];
        });
        $this->post(route('logout'));
        $this->post(route('login.attempt'), ['email' => $made->email, 'password' => $issued]);
        $this->assertAuthenticatedAs($made);
    }

    public function test_a_narrowed_admin_does_not_issue_the_first_password_and_the_owner_still_does(): void
    {
        $narrowed = $this->user('narrowed', 'admin', $this->shop, ['dashboard', 'employees', 'pos']);
        $this->actingAs($narrowed)->post(route('admin.employees.store'), $this->hire(['password' => self::NEW]))->assertSessionHasErrors('password');

        $this->actingAs($this->owner)->post(route('admin.employees.store'), $this->hire(['password' => self::NEW]))->assertSessionHasNoErrors();
        $this->assertPassword(User::where('name', 'جديد')->sole(), self::NEW);
        $this->post(route('admin.employees.store'), $this->hire(['name' => 'آخر', 'login_username' => 'other-one']))->assertSessionHas('issued_password');
    }

    public function test_the_platform_resets_merchants_and_staff_and_signs_them_out(): void
    {
        foreach ([$this->owner, $this->cashier] as $user) {
            $this->openSession($user, 'device-'.$user->id);
            $this->actingAs($this->platform)->put(route('super-admin.users.update', $user->id), [
                'name' => $user->name, 'email' => $user->email, 'role' => $user->role, 'business_id' => $this->shop->id, 'password' => self::NEW,
            ])->assertSessionHasNoErrors();

            $this->assertPassword($user, self::NEW);
            $this->assertDatabaseMissing('sessions', ['id' => 'device-'.$user->id]);
        }
    }

    public function test_recovery_is_closed_everywhere_even_with_mail_set_up(): void
    {
        $this->get(route('login'))->assertInertia(fn (AssertableInertia $page) => $page->where('canRecover', false));
        $this->get(route('password.request'))->assertNotFound();
        $this->post(route('password.email'), ['email' => $this->owner->email])->assertNotFound();
        $this->get(route('password.reset', str_repeat('a', 64)))->assertNotFound();
        $this->post(route('password.update'), ['token' => 'x', 'email' => $this->owner->email, 'password' => self::NEW, 'password_confirmation' => self::NEW])->assertNotFound();
        $this->post(route('recovery.start'), ['identifier' => 'owner'])->assertNotFound();
        $this->get(route('recovery.verify', str_repeat('a', 40)))->assertNotFound();
        $this->post(route('recovery.check'))->assertNotFound();
        $this->post(route('recovery.resend'))->assertNotFound();
        $this->get(route('recovery.password', str_repeat('a', 40)))->assertNotFound();
        $this->post(route('recovery.password.store'))->assertNotFound();

        $this->actingAs($this->owner)->post(route('admin.settings.recovery.start'))->assertNotFound();
        $this->post(route('admin.settings.recovery.confirm'))->assertNotFound();
        $this->actingAs($this->platform)->post(route('super-admin.businesses.recovery.set', $this->shop->id))->assertNotFound();
        $this->post(route('super-admin.businesses.recovery.resend', $this->shop->id))->assertNotFound();
        $this->assertPassword($this->owner, self::OLD);
    }

    public function test_every_link_and_code_issued_before_is_dead_and_nothing_else_moved(): void
    {
        DB::table('password_reset_tokens')->insert(['email' => $this->owner->email, 'token' => 'x', 'created_at' => now()]);
        $challenge = DB::table('password_recovery_challenges')->insertGetId(['user_id' => $this->owner->id, 'business_id' => $this->shop->id, 'token' => hash('sha256', 't'), 'state' => 'otp_sent', 'expires_at' => now()->addHour(), 'created_at' => now(), 'updated_at' => now()]);
        DB::table('password_recovery_otps')->insert(['challenge_id' => $challenge, 'purpose' => 'password_reset', 'target_email' => 'a@b.test', 'otp_hash' => 'x', 'expires_at' => now()->addHour(), 'created_at' => now(), 'updated_at' => now()]);
        $users = DB::table('users')->orderBy('id')->get()->toArray();

        (require database_path('migrations/2027_01_18_090000_no_recovery_link_or_code_is_left_alive.php'))->up();

        $this->assertSame(0, DB::table('password_reset_tokens')->count());
        $this->assertSame(0, DB::table('password_recovery_challenges')->whereNull('used_at')->count());
        $this->assertSame(0, DB::table('password_recovery_otps')->whereNull('used_at')->count());
        $this->assertEquals($users, DB::table('users')->orderBy('id')->get()->toArray());
    }
}
