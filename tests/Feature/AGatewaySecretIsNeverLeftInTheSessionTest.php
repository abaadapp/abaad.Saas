<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\PaymentGateway;
use App\Models\Sector;
use App\Models\User;
use App\Support\MerchantAccount;
use Illuminate\Contracts\Debug\ExceptionHandler;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Illuminate\Testing\TestResponse;
use ReflectionProperty;
use Tests\TestCase;

/**
 * سرُّ الربط لا يبقى في الجلسة.
 *
 * يُخزَّن معمًّى في جدوله — وكان رقمُ تكاملٍ خاطئٌ يُرسَل معه يكفي ليُكتب نصًّا صريحًا في
 * `_old_input` داخل صفّ `sessions`: Laravel يحفظ المدخَلات عند كلّ رفض، ولا يستثني إلّا
 * كلماتِ السرّ بأسمائها المعتادة. والمفاتيحُ هنا اصطناعيّة.
 */
class AGatewaySecretIsNeverLeftInTheSessionTest extends TestCase
{
    use RefreshDatabase;

    private const SECRETS = ['secret_key' => 'sk-synthetic-1', 'hmac_secret' => 'hm-synthetic-2', 'api_key' => 'ak-synthetic-3'];

    private function owner(string $role = 'admin', ?int $shop = null): User
    {
        return User::create(['business_id' => $shop, 'name' => 'المالك', 'email' => uniqid().'@shop.test', 'password' => bcrypt('x'), 'role' => $role, 'status' => 'نشط']);
    }

    private function merchant(): Business
    {
        $shop = Business::create(['name' => 'متجر', 'type' => 'محل ورد', 'status' => 'نشط', 'tier' => 'gold']);
        $this->actingAs($this->owner(shop: $shop->id));

        return $shop;
    }

    /** @param  array<string, string>  $secrets */
    private function kept(TestResponse $response, string $field, array $secrets, string $harmless): void
    {
        $response->assertSessionHasErrors($field);
        $session = json_encode(session()->all(), JSON_UNESCAPED_UNICODE);
        foreach ($secrets as $name => $value) {
            $this->assertStringNotContainsString($value, $session, "بقي {$name} في الجلسة نصًّا صريحًا");
        }
        // وما ليس سرًّا يعود إلى حقله كما كان
        $this->assertNotNull(session()->getOldInput($harmless));
    }

    public function test_a_wrong_integration_number_does_not_leave_the_paymob_keys_in_the_session(): void
    {
        $shop = $this->merchant();
        $this->kept($this->post(route('admin.integrations.paymob.save'), [
            'public_key' => 'pk-synthetic', 'card_integration_id' => 'ليس رقمًا', ...self::SECRETS,
        ]), 'card_integration_id', self::SECRETS, 'card_integration_id');
        $this->assertSame(0, PaymentGateway::where('business_id', $shop->id)->count());
    }

    /** ورفضُ التشغيل الناقص يقع بعد الحفظ — وجوابُه رفضٌ كذلك */
    public function test_switching_on_an_incomplete_gateway_does_not_leave_them_either(): void
    {
        $this->merchant();
        $this->kept($this->post(route('admin.integrations.paymob.save'), ['active' => '1', ...self::SECRETS]), 'active', self::SECRETS, 'active');
    }

    /** كلمةٌ جديدةٌ رُفضت: رمزُ الاستعادة ما زال صالحًا، فلا يبقى بجانب البريد في الجلسة */
    public function test_a_refused_new_password_does_not_leave_the_reset_token_in_the_session(): void
    {
        // البابُ مقفلٌ بقرار المالك (`PasswordPolicy`)؛ وهنا يُفحص الكودُ خلفه
        config(['auth.recovery_by_mail' => true, 'mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.test']);
        $token = str_repeat('r', 64);
        $this->kept($this->post(route('password.update'), [
            'token' => $token, 'email' => 'owner@shop.test', 'password' => 'قصيرة', 'password_confirmation' => 'أخرى',
        ]), 'password', ['token' => $token], 'email');
    }

    public function test_a_whatsapp_token_is_not_left_in_the_session(): void
    {
        $this->actingAs($this->owner('super_admin'));
        $this->kept($this->post(route('super-admin.whatsapp.shared.connect'), ['waba_id' => '123', 'access_token' => 'EAA-synthetic-token-0123456789']),
            'phone_number_id', ['access_token' => 'EAA-synthetic-token-0123456789'], 'waba_id');
    }

    /** `back()->withInput()` في المتحكّم لا تسأل `dontFlash` — فنموذجُ شركةٍ رُدّ لباقتها كان يترك كلمةَ مالكها */
    public function test_an_owners_password_is_not_left_in_the_platform_managers_session(): void
    {
        $this->actingAs($this->owner('super_admin'));
        $sector = Sector::query()->value('id') ?? Sector::create(['name' => 'ورود', 'slug' => 'flowers'])->id;
        $this->kept($this->post(route('super-admin.businesses.store'), [
            'name' => 'زهرة مسقط', 'type' => 'محل ورود', 'status' => 'نشط', 'sector_id' => $sector, 'subscription_mode' => 'paid', 'cycle' => 'monthly',
            'login_username' => 'zahra', 'login_password' => 'synthetic-owner-pass-1',
        ]), 'plan_id', ['login_password' => 'synthetic-owner-pass-1'], 'name');
        $this->assertSame(0, Business::where('name', 'زهرة مسقط')->count());
    }

    /** وكذلك كلمةُ موظّفٍ رُدّ نموذجُه لاسمٍ محجوز، وكلمةُ مستخدمٍ في المنصّة */
    public function test_an_employees_password_is_not_left_in_his_managers_session(): void
    {
        $this->merchant();
        User::create(['name' => 'سابق', 'email' => MerchantAccount::email('taken'), 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->kept($this->post(route('admin.employees.store'), [
            'name' => 'موظّف', 'login_username' => 'taken', 'job_title' => 'كاشير', 'password' => 'Synthetic-staff-1', 'status' => 'نشط',
        ]), 'login_username', ['password' => 'Synthetic-staff-1'], 'name');
    }

    /** والمدخلُ المتداخل كالمستوي، وما ليس سرًّا يعود كاملًا */
    public function test_a_nested_secret_goes_and_the_rest_comes_back(): void
    {
        $this->app['router']->middleware('web')->post('/__probe', fn () => back()->withInput());
        $this->withoutMiddleware(ValidateCsrfToken::class)->post('/__probe', [
            'gateway' => ['public_key' => 'pk', 'secret_key' => 'synthetic-nested'], 'items' => [['description' => 'بند']], 'note' => null,
        ]);
        $this->assertSame(['gateway' => ['public_key' => 'pk'], 'items' => [['description' => 'بند']], 'note' => null], session()->get('_old_input'));
    }

    /**
     * الحارس: كلُّ عمودٍ نخزّنه معمًّى ويُكتب من نموذجٍ باسمه مستثنًى من الجلسة.
     * فمفتاحُ مزوّدٍ جديد لا يُنسى.
     */
    public function test_every_encrypted_column_a_form_writes_is_kept_out_of_the_session(): void
    {
        $handler = app(ExceptionHandler::class);
        $kept = (new ReflectionProperty($handler, 'dontFlash'))->getValue($handler);

        $encrypted = [];
        foreach (File::files(app_path('Models')) as $file) {
            $class = 'App\\Models\\'.$file->getFilenameWithoutExtension();
            if (is_subclass_of($class, Model::class) && ! (new \ReflectionClass($class))->isAbstract()) {
                $encrypted = [...$encrypted, ...array_keys(array_filter((new $class)->getCasts(), fn ($cast) => is_string($cast) && str_starts_with($cast, 'encrypted')))];
            }
        }
        $this->assertContains('secret_key', $encrypted, 'لم تُقرأ الأعمدةُ المعمّاة — تبدّل مكانُها؟');

        $source = collect(File::allFiles(app_path()))->map->getContents()->implode("\n");
        $written = array_filter(array_unique($encrypted), fn ($column) => preg_match("/'".preg_quote($column, '/')."' *=> *\[ *'(nullable|required|sometimes)/", $source) === 1);

        $this->assertSame([], array_values(array_diff($written, $kept)), 'عمودٌ معمًّى يُكتب من نموذجٍ ولا يُستثنى من الجلسة — أضفه إلى dontFlash في bootstrap/app.php');
    }
}
