<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use App\Models\WhatsAppBillingEvent;
use App\Support\WhatsAppBillingTrials;
use App\Support\WhatsAppMerchantLink;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * ‏‏مدير المنصّة يُطلق نقلَ التجّار إلى تطبيق أبعاد بقرارٍ مكتوب بلا تجربةٍ حقيقيّة (WA-LAUNCH، قرارُ المالك 2026-12-12).
 *
 * ما يبقى قائمًا: كلُّ رقمٍ جديد مقفلٌ حتى تُراجَع فوترتُه. ويُرجَع عن الإطلاق بإعادة القفل. وبلا سببٍ مكتوبٍ وإقرارٍ
 * لا يُفتح، وغيرُ مدير المنصّة لا يستطيع.
 */
class TheOwnerCanLaunchWhatsAppByDecisionWithoutATrialTest extends TestCase
{
    use RefreshDatabase;

    private User $super;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        // ‏‏وربطُ الضغطة مهيّأٌ على الخادم: تطبيقُ أبعاد وسرُّه ورقمُ الإعداد (وإلا يُرفض اختيارُ الطريق ولو أُطلق النقل)
        config(['whatsapp.app_id' => '1082481610822941', 'whatsapp.app_secret' => 'test-secret-not-a-real-one', 'whatsapp.config_id' => '1493317082731215']);
        $this->super = User::create([
            'name' => 'مدير المنصّة', 'email' => 'root@abaadapp.om', 'password' => bcrypt('password12345'), 'role' => 'super_admin', 'status' => 'نشط',
        ]);
    }

    private function launch(array $over = [])
    {
        return $this->actingAs($this->super)->post(route('super-admin.whatsapp.billing-lock.launch'), $over + [
            'reason' => 'قررتُ الإطلاق بعد مراجعة رقم سعود', 'acknowledge' => true,
        ]);
    }

    public function test_it_is_locked_until_a_trial_passes_or_the_owner_decides(): void
    {
        $this->assertFalse(WhatsAppBillingTrials::launched());
        $this->assertFalse(WhatsAppMerchantLink::set(WhatsAppMerchantLink::ABAAD_APP)['ok']);
        $this->assertSame(1, WhatsAppMerchantLink::pilotMax());
    }

    public function test_a_written_decision_with_an_acknowledgement_opens_the_path_for_everyone(): void
    {
        $this->launch()->assertSessionHasNoErrors();

        $this->assertTrue(WhatsAppBillingTrials::launched());
        $this->assertSame(WhatsAppMerchantLink::PILOT_MAX, WhatsAppMerchantLink::pilotMax());
        $set = WhatsAppMerchantLink::set(WhatsAppMerchantLink::ABAAD_APP);
        $this->assertTrue($set['ok'], (string) $set['message']);

        $state = WhatsAppBillingTrials::state();
        $this->assertTrue($state['launched']);
        $this->assertSame('مدير المنصّة', $state['decision']['by']);
        $this->assertStringContainsString('سعود', $state['decision']['why']);
        $this->assertSame(1, WhatsAppBillingEvent::where('event', 'launched_by_decision')->count());
    }

    public function test_it_needs_a_real_reason_and_the_acknowledgement(): void
    {
        $this->launch(['reason' => 'قصير'])->assertSessionHasErrors('reason');
        $this->launch(['acknowledge' => false])->assertSessionHasErrors('acknowledge');
        $this->launch(['reason' => ''])->assertSessionHasErrors('reason');

        $this->assertFalse(WhatsAppBillingTrials::launched());
        $this->assertNull(Setting::where('key', WhatsAppBillingTrials::DECISION_KEY)->first());
    }

    public function test_only_the_platform_manager_can_decide(): void
    {
        $shop = User::create(['name' => 'تاجر', 'email' => 'shop@x.om', 'password' => bcrypt('password12345'), 'role' => 'admin', 'status' => 'نشط']);

        $this->actingAs($shop)->post(route('super-admin.whatsapp.billing-lock.launch'), ['reason' => 'محاولة من تاجر لا تُقبل', 'acknowledge' => true])->assertForbidden();

        $this->assertFalse(WhatsAppBillingTrials::launched());
    }

    public function test_a_second_launch_is_refused_and_relock_takes_it_back_completely(): void
    {
        $this->launch()->assertSessionHasNoErrors();
        $this->launch(['reason' => 'محاولةٌ ثانية بعد الإطلاق'])->assertSessionHasErrors('reason');

        $this->actingAs($this->super)->post(route('super-admin.whatsapp.billing-lock.relock'), ['reason' => 'أعدت القفل للمراجعة'])->assertSessionHasNoErrors();

        $this->assertFalse(WhatsAppBillingTrials::launched());
        $this->assertNull(WhatsAppBillingTrials::decision());
        $this->assertSame(1, WhatsAppMerchantLink::pilotMax());
        $this->assertSame(WhatsAppMerchantLink::OWN_APP, WhatsAppMerchantLink::mode(), 'عاد الجددُ إلى تطبيقاتهم');
    }
}
