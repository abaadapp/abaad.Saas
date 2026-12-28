<?php

namespace Tests\Feature;

use App\Mail\RecoveryOtpMail;
use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * رمزُ الاستعادة لا يُكتب نصًّا في القاعدة — لا في جدوله ولا في جدول الذاكرة — وما فيها لا يفتح بابًا.
 */
class ARecoveryTokenIsStoredAsAFingerprintTest extends TestCase
{
    use RefreshDatabase;

    private const MIGRATION = 'migrations/2027_01_16_090000_a_recovery_challenge_keeps_a_fingerprint_not_its_token.php';

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        // الذاكرةُ جدولٌ في القاعدة كالإنتاج
        config(['auth.recovery_by_mail' => true]); // البابُ مقفلٌ بقرار المالك (`PasswordPolicy`)؛ وهنا يُفحص الكودُ خلفه
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.test', 'cache.default' => 'database']);
        $this->app->make('cache')->forgetDriver();
        Mail::fake();

        $shop = Business::create(['name' => 'محل ورد', 'type' => 'محل ورود', 'status' => 'نشط']);
        $this->owner = User::create([
            'business_id' => $shop->id, 'name' => 'المالك', 'email' => 'ward@abaadapp.om', 'password' => bcrypt('old-password'),
            'role' => 'admin', 'status' => 'نشط', 'recovery_email' => 'owner@example.test', 'recovery_email_verified_at' => now(),
        ]);
    }

    private function start(): string
    {
        return basename((string) $this->post(route('recovery.start'), ['email' => $this->owner->email])->headers->get('Location'));
    }

    private function code(): string
    {
        return (string) Mail::sent(RecoveryOtpMail::class)->last()->code;
    }

    private function save(string $challenge)
    {
        return $this->post(route('recovery.password.store'), ['challenge' => $challenge, 'password' => 'new-password-9', 'password_confirmation' => 'new-password-9']);
    }

    private function stored(): string
    {
        return (string) DB::table('password_recovery_challenges')->latest('id')->value('token');
    }

    public function test_the_token_is_in_no_table_and_what_is_stored_opens_nothing(): void
    {
        $token = $this->start();
        $this->assertSame(48, strlen($token));
        $this->assertNotSame($token, $this->stored());

        foreach (['password_recovery_challenges', 'password_recovery_otps', 'cache'] as $table) {
            $rows = DB::table($table)->get();
            $this->assertNotEmpty($rows, $table.' فارغ — الاختبارُ لا يقيس شيئًا');
            $this->assertStringNotContainsString($token, (string) json_encode($rows), "رمزُ المحاولة نصًّا في {$table}");
        }

        $this->post(route('recovery.check'), ['challenge' => $token, 'code' => $this->code()])->assertRedirect(route('recovery.password', ['challenge' => $token]));
        // المحاولةُ مأذونٌ لها الآن — ومن قرأ الجدولَ لا يعيّن كلمةً بما فيه
        $this->get(route('recovery.password', ['challenge' => $this->stored()]))->assertRedirect(route('password.request'));
        $this->save($this->stored())->assertSessionHasErrors('password');
        $this->assertTrue(Hash::check('old-password', $this->owner->fresh()->password));

        $this->get(route('recovery.password', ['challenge' => $token]))->assertOk()->assertInertia(fn ($p) => $p->where('challenge', $token));
        $this->save($token)->assertRedirect(route('login'));
        $this->assertTrue(Hash::check('new-password-9', $this->owner->fresh()->password));
    }

    public function test_a_second_attempt_still_closes_the_first(): void
    {
        $first = $this->start();
        $second = $this->start();

        $this->get(route('recovery.verify', ['challenge' => $first]))->assertRedirect(route('password.request'));
        $this->get(route('recovery.verify', ['challenge' => $second]))->assertOk();
    }

    /** ومن استُعمل رمزُه يُغلق بابُه */
    public function test_a_finished_recovery_closes_its_door(): void
    {
        $token = $this->start();
        $this->post(route('recovery.check'), ['challenge' => $token, 'code' => $this->code()]);
        $this->save($token)->assertRedirect(route('login'));

        $this->get(route('recovery.verify', ['challenge' => $token]))->assertRedirect(route('password.request'));
    }

    /** محاولةٌ كُتبت نصًّا قبل النشر: تُبصَم مكانَها فيُتمّها صاحبُها، وإعادةُ الترحيل لا تُفسدها */
    public function test_an_attempt_open_at_the_deploy_is_still_finished_by_its_owner(): void
    {
        $token = $this->start();
        DB::table('password_recovery_challenges')->update(['token' => $token]); // كما كان main يكتبها
        $migration = require database_path(self::MIGRATION);

        $migration->up();
        $migration->up();
        $this->assertNotSame($token, $this->stored());

        $this->post(route('recovery.check'), ['challenge' => $token, 'code' => $this->code()])->assertSessionHasNoErrors();
        $this->save($token)->assertRedirect(route('login'));
        $this->assertTrue(Hash::check('new-password-9', $this->owner->fresh()->password));
    }

    /** والتراجعُ يُقفل المفتوحَ: البصمةُ لا تُردّ إلى رمزها */
    public function test_rolling_back_closes_what_is_open(): void
    {
        $this->start();
        (require database_path(self::MIGRATION))->down();

        $this->assertSame(0, DB::table('password_recovery_challenges')->whereNull('used_at')->count());
        $this->assertTrue(Schema::hasColumn('password_recovery_challenges', 'token'));
    }

    /** ورمزُ رابط الرسالة في جدوله بصمةٌ من Laravel — يُحرَس كي لا يُبدَّل */
    public function test_a_reset_link_is_stored_as_a_hash_too(): void
    {
        $token = Password::broker()->createToken($this->owner);
        $stored = (string) DB::table('password_reset_tokens')->where('email', $this->owner->email)->value('token');

        $this->assertNotSame('', $stored);
        $this->assertNotSame($token, $stored);
        $this->assertTrue(Hash::check($token, $stored));
    }
}
