<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\PaymentGateway;
use App\Models\User;
use Illuminate\Contracts\Debug\ExceptionHandler;
use Illuminate\Database\Eloquent\Model;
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

    public function test_a_whatsapp_token_is_not_left_in_the_session(): void
    {
        $this->actingAs($this->owner('super_admin'));
        $this->kept($this->post(route('super-admin.whatsapp.shared.connect'), ['waba_id' => '123', 'access_token' => 'EAA-synthetic-token-0123456789']),
            'phone_number_id', ['access_token' => 'EAA-synthetic-token-0123456789'], 'waba_id');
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
