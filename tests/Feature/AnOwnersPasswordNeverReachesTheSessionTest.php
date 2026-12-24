<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Sector;
use App\Models\User;
use App\Support\MerchantAccount;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * كلمةُ مرور مالك المتجر لا تُكتب في جدول `sessions` — نجح الحفظُ أو رُدّ، ومن أيّ بابٍ دخلت.
 *
 * صفُّ الجلسة غيرُ معمًّى: من قرأ نسخةً احتياطيّة منه قرأ الكلمة. وكانت تُكتب فيه من بابين:
 *   - نجاحُ «حساب الدخول»: الرسالةُ نفسُها تحملها.
 *   - وكلُّ رفضٍ في نماذج الشركة وطلب التسجيل: `_old_input`.
 *
 * وتُقرأ الجلسةُ هنا من صفّها في القاعدة كما هي مخزَّنة، لا من `session()` وحدها.
 */
class AnOwnersPasswordNeverReachesTheSessionTest extends TestCase
{
    use RefreshDatabase;

    private const PASSWORD = 'Synthetic-Owner-9';

    private Business $shop;

    protected function setUp(): void
    {
        parent::setUp();
        // الجلسةُ في القاعدة كالإنتاج — ومن بُني قبل هذا السطر (أثناء الهجرات) يُعاد بناؤه عليها
        config(['session.driver' => 'database']);
        $this->app->make('session')->forgetDrivers();
        foreach (['session.store', 'redirect', 'auth'] as $made) {
            $this->app->forgetInstance($made);
        }

        $this->actingAs(User::create(['name' => 'المدير', 'email' => 'super@platform.test', 'password' => bcrypt('x'), 'role' => 'super_admin', 'status' => 'نشط']));
        $this->shop = Business::create(['name' => 'زهرة مسقط', 'type' => 'محل ورود', 'status' => 'نشط', 'sector_id' => $this->sector()]);
        MerchantAccount::create($this->shop, 'zahra', 'an-older-password');
        User::create(['name' => 'سابق', 'email' => MerchantAccount::email('taken'), 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
    }

    private function sector(): int
    {
        return (int) (Sector::query()->value('id') ?? Sector::create(['name' => 'ورود', 'slug' => 'flowers'])->id);
    }

    /** لا الكلمةُ ولا ترميزُها في صفٍّ واحد من `sessions`، ولا في ما تحمله الجلسةُ الآن */
    private function assertNowhere(string $password = self::PASSWORD): void
    {
        $rows = DB::table('sessions')->pluck('payload');
        $this->assertNotEmpty($rows, 'لم تُكتب جلسةٌ في القاعدة — الاختبارُ لا يقيس شيئًا');
        foreach ($rows as $payload) {
            $this->assertStringNotContainsString($password, (string) base64_decode($payload), 'كلمةُ مرور المالك مكتوبةٌ نصًّا في صفّ الجلسة');
        }
        $this->assertStringNotContainsString($password, (string) json_encode(session()->all(), JSON_UNESCAPED_UNICODE));
    }

    private function account(array $data): TestResponse
    {
        return $this->from(route('super-admin.businesses.show', $this->shop->id))->post(route('super-admin.businesses.account', $this->shop->id), $data);
    }

    // ───── نجاح ─────

    public function test_a_password_that_was_saved_is_not_in_the_success_message(): void
    {
        $this->account(['login_username' => 'zahra', 'login_password' => self::PASSWORD])->assertSessionHasNoErrors();

        $this->assertStringContainsString('تم تحديث حساب الدخول', session('toast')['msg']);
        $this->assertTrue(Hash::check(self::PASSWORD, MerchantAccount::owner($this->shop)->password), 'والكلمةُ حُفظت فعلًا');
        $this->assertNowhere();
    }

    public function test_a_password_saved_with_the_business_form_is_not_left_behind(): void
    {
        $this->put(route('super-admin.businesses.update', $this->shop->id), [
            'name' => 'زهرة مسقط', 'type' => 'محل ورود', 'status' => 'نشط', 'login_username' => 'zahra', 'login_password' => self::PASSWORD,
        ])->assertSessionHasNoErrors();

        $this->assertTrue(Hash::check(self::PASSWORD, MerchantAccount::owner($this->shop)->password));
        $this->assertNowhere();
    }

    // ───── رفض ─────

    /** المحقّقُ يردّ الاسمَ أو قِصَرَ الكلمة: الاثنان يعيدان المدخلات إلى النموذج */
    public function test_a_refused_account_form_does_not_keep_it(): void
    {
        $this->account(['login_username' => '', 'login_password' => self::PASSWORD]);
        $this->assertNowhere();

        $this->account(['login_username' => 'zahra', 'login_password' => 'Sh0rt!'])->assertSessionHasErrors('login_password');
        $this->assertNowhere('Sh0rt!');

        $this->account(['login_username' => 'taken', 'login_password' => self::PASSWORD])->assertSessionHasErrors('login_username');
        $this->assertNowhere();
    }

    /** `back()->withInput()` من المتحكّم نفسِه — بابٌ لا يسأل `dontFlash` */
    public function test_a_new_business_refused_by_the_controller_does_not_keep_it(): void
    {
        $form = ['name' => 'ياسمين صلالة', 'type' => 'محل ورود', 'status' => 'نشط', 'sector_id' => $this->sector(), 'subscription_mode' => 'paid', 'cycle' => 'monthly', 'login_username' => 'yasmin', 'login_password' => self::PASSWORD];

        $this->post(route('super-admin.businesses.store'), $form)->assertSessionHasErrors('plan_id');
        $this->assertSame('ياسمين صلالة', session()->getOldInput('name'), 'وما ليس سرًّا يعود إلى حقله');
        $this->assertNowhere();

        $this->post(route('super-admin.businesses.store'), ['name' => ''] + $form)->assertSessionHasErrors('name');
        $this->assertNowhere();
        $this->assertDatabaseMissing('businesses', ['name' => 'ياسمين صلالة']);
    }

    public function test_a_refused_business_update_does_not_keep_it(): void
    {
        $this->put(route('super-admin.businesses.update', $this->shop->id), [
            'name' => '', 'type' => 'محل ورود', 'status' => 'نشط', 'login_username' => 'zahra', 'login_password' => self::PASSWORD,
        ])->assertSessionHasErrors('name');

        $this->assertSame('محل ورود', session()->getOldInput('type'));
        $this->assertNowhere();
    }

    /** ومعالجُ التسجيل: حسابُ المالك يُكتب عند إنشاء الشركة من الطلب */
    public function test_a_refused_signup_account_does_not_keep_it(): void
    {
        $this->from(route('super-admin.signup-requests.index'))
            ->post(route('super-admin.signup-requests.account', 1), ['login_username' => '', 'login_password' => self::PASSWORD])
            ->assertSessionHasErrors('login_username');

        $this->assertNowhere();
    }
}
