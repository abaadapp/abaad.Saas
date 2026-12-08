<?php

namespace Tests\Feature;

use App\Jobs\SendWebsiteLeadWhatsAppAlert;
use App\Models\CrmLead;
use App\Models\CrmNote;
use App\Models\Setting;
use App\Models\WhatsAppConnection;
use App\Support\WebsiteLeadWhatsAppAlert;
use App\Support\WhatsAppMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * تنبيهُ واتساب لطلبات الموقع ينتظر مفتاحَ المالك — ولو اعتمدت ميتا القالب.
 *
 * كلُّ شيءٍ هنا جاهزٌ للإرسال: خطُّ المبيعات موصولٌ صالح، والمستلمُ مكتوب،
 * والقالبُ «APPROVED». والمفتاحُ وحده (`contact.leads_whatsapp_enabled`) مطفأ —
 * وهو الافتراض. فلا يُصفّ تنبيه، ولا يخرج من عاملٍ صُفّ قبل الإطفاء، ولا تُسأل
 * ميتا عن القالب من الجدولة الساعيّة. والطلبُ نفسُه في CRM على كلّ حال.
 */
class TheWebsiteLeadAlertWaitsForTheOwnerSwitchTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // أيُّ نداءٍ لميتا — إرسالًا أو سؤالًا — يُسقط الاختبار
        Http::preventStrayRequests();

        config([
            'mail.default' => 'log',
            'contact.leads_whatsapp_to' => '9555 0101',
        ]);

        WhatsAppConnection::create([
            'owner_type' => WhatsAppMode::OWNER_PLATFORM,
            'purpose' => WhatsAppMode::PURPOSE_CRM_SALES,
            'phone_number_id' => 'SALES-PN',
            'waba_id' => 'WABA-SALES',
            'display_phone_number' => '+968 7200 0000',
            'access_token' => 'sales-token-never-printed-0123456789',
            'status' => WhatsAppConnection::ACTIVE,
        ]);

        Setting::create([
            'business_id' => null,
            'key' => WebsiteLeadWhatsAppAlert::STATUS_SETTING,
            'value' => json_encode(['status' => 'APPROVED']),
        ]);
    }

    private function inquire(): void
    {
        $this->post(route('website.contact'), [
            'name' => 'محمد', 'business_name' => 'ورد الخوير', 'phone' => '9123 4567',
            'email' => 'm@example.com', 'activity_type' => 'retail',
            'message' => 'أريد نظام نقاط بيع لمحلّي.', 'locale' => 'ar',
        ], ['Origin' => 'https://abaadapp.om', 'Accept' => 'application/json'])->assertOk();
    }

    public function test_the_switch_is_off_unless_the_server_file_turns_it_on(): void
    {
        $this->assertFalse(config('contact.leads_whatsapp_enabled'));
        $this->assertFalse(WebsiteLeadWhatsAppAlert::enabled());

        foreach (['.env.example', '.env.production.example'] as $file) {
            $this->assertStringContainsString(
                "WEBSITE_LEAD_WHATSAPP_ENABLED=false\n",
                (string) file_get_contents(base_path($file)),
                "{$file} يكتب المفتاحَ مطفأً",
            );
        }
    }

    public function test_an_approved_template_and_a_recipient_send_nothing_while_the_switch_is_off(): void
    {
        Bus::fake();

        $this->inquire();

        // الطلبُ في الدفتر — والتنبيهُ لم يُصفّ
        $this->assertSame(1, CrmLead::count());
        $this->assertSame(1, CrmNote::count());
        Bus::assertNotDispatched(SendWebsiteLeadWhatsAppAlert::class);

        $this->assertSame(
            ['skip' => WebsiteLeadWhatsAppAlert::SKIP_DISABLED],
            WebsiteLeadWhatsAppAlert::ready(),
        );

        // وعاملٌ صُفّ قبل الإطفاء لا يُرسل حين يصل دورُه
        $note = CrmNote::firstOrFail();
        (new SendWebsiteLeadWhatsAppAlert($note->lead_id, $note->id))->handle();

        Http::assertNothingSent();
    }

    public function test_the_hourly_sync_does_not_ask_meta_while_the_switch_is_off(): void
    {
        $this->assertSame(0, Artisan::call('crm:sync-website-lead-alert'));
        $out = Artisan::output();
        $this->assertStringContainsString('Owner switch enabled: no', $out);
        $this->assertStringContainsString('Alert would send: no ('.WebsiteLeadWhatsAppAlert::SKIP_DISABLED.')', $out);

        $this->assertSame(WebsiteLeadWhatsAppAlert::SKIP_DISABLED, WebsiteLeadWhatsAppAlert::syncTemplate()['reason']);

        Http::assertNothingSent();

        // والحالُ المحفوظ لا يُمسّ
        $this->assertSame('APPROVED', WebsiteLeadWhatsAppAlert::templateStatus());
    }

    public function test_turning_the_switch_on_is_what_opens_the_send(): void
    {
        config(['contact.leads_whatsapp_enabled' => true]);
        Bus::fake();

        $this->inquire();

        Bus::assertDispatched(SendWebsiteLeadWhatsAppAlert::class);
        $this->assertArrayHasKey('line', WebsiteLeadWhatsAppAlert::ready());
    }
}
