<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\JobTitle;
use App\Models\User;
use App\Support\IssuedPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * كلمةُ الموظّف المولَّدة تُعرض مرّةً، ولا تُقرأ في صفّ الجلسة.
 *
 * كانت تُومَض نصًّا صريحًا، وصفُّ `sessions` غيرُ معمًّى. والاختبارُ على جدول الجلسات نفسِه
 * لا على ذاكرة الاختبار: يُقرأ الصفُّ كما يحفظه الخادم.
 */
class AnIssuedPasswordIsNeverReadableInTheSessionTest extends TestCase
{
    use RefreshDatabase;

    private User $staff;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        config(['session.driver' => 'database', 'session.encrypt' => false]);
        // ما حُلّ أثناء الترحيل يحمل جلسةَ الذاكرة — يُنسى ليُبنى على جدول الجلسات
        foreach (['session', 'session.store', 'redirect'] as $made) {
            $this->app->forgetInstance($made);
        }

        $shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        JobTitle::create(['business_id' => $shop->id, 'name' => 'كاشير', 'role' => 'cashier']);
        $person = fn (string $name, string $role) => User::create([
            'business_id' => $shop->id, 'name' => $name, 'email' => $role.'@shop.test', 'password' => bcrypt('x'), 'role' => $role, 'status' => 'نشط',
        ]);
        $this->staff = $person('موظّف', 'cashier');
        $this->actingAs($person('المالك', 'admin'));
    }

    /** تُعرض صحيحةً في الطلب التالي ثمّ تزول، ولا تظهر في صفّ الجلسة قبلَ ذلك ولا بعده */
    private function shownOnceAndNeverStored(User $employee): void
    {
        $row = $this->row();
        $this->assertStringContainsString(IssuedPassword::FLASH, $row, 'لم تُومَض الكلمةُ — الاختبارُ لا يقيس شيئًا');

        $page = route('admin.employees.show', $employee->id);
        $shown = $this->get($page)->assertOk()->inertiaProps('flash.password');
        $this->assertIsString($shown);
        $this->assertTrue(Hash::check($shown, $employee->fresh()->password), 'المعروضةُ ليست كلمةَ الموظّف');

        $this->assertStringNotContainsString($shown, $row, 'الكلمةُ مقروءةٌ في صفّ الجلسة');
        $this->assertStringNotContainsString($shown, $this->row());
        $this->assertNull($this->get($page)->assertOk()->inertiaProps('flash.password'), 'تُعرض مرّةً واحدة');
    }

    private function row(): string
    {
        $rows = DB::table('sessions')->pluck('payload');
        $this->assertNotEmpty($rows);

        return $rows->map(fn ($payload) => base64_decode($payload))->implode("\n");
    }

    public function test_a_new_employees_password(): void
    {
        $this->post(route('admin.employees.store'), [
            'name' => 'جديد', 'login_username' => 'jadid', 'job_title' => 'كاشير', 'branch' => 'الرئيسي', 'branches' => [],
            'password' => '', 'manual_permissions' => false, 'permissions' => [],
        ])->assertSessionHasNoErrors();

        $this->shownOnceAndNeverStored(User::where('name', 'جديد')->firstOrFail());
    }

    public function test_a_reset_password(): void
    {
        $this->post(route('admin.employees.resetPassword', $this->staff->id))->assertRedirect();

        $this->shownOnceAndNeverStored($this->staff);
    }

    /** ما لا يُفتح — مفتاحٌ تبدّل، أو كلمةٌ أُومضت قبل النشر — لا يكسر الشاشة ولا يُعرض */
    public function test_what_cannot_be_opened_is_not_shown(): void
    {
        $this->withSession([IssuedPassword::FLASH => 'not-sealed-1'])
            ->get(route('admin.employees.show', $this->staff->id))->assertOk()
            ->assertInertia(fn ($page) => $page->where('flash.password', null));
        $this->assertNull(IssuedPassword::open(null));
    }

    /** الحارس: لا أحدَ يومضها باسمها من خارج `IssuedPassword` */
    public function test_nobody_flashes_it_by_hand(): void
    {
        $by = collect(File::allFiles(app_path()))
            ->filter(fn ($file) => str_contains($file->getContents(), "'issued_password'"))
            ->map->getFilename()->values()->all();
        $this->assertSame(['IssuedPassword.php'], $by);
    }
}
