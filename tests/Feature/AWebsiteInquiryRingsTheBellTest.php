<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\CrmLead;
use App\Models\CrmTask;
use App\Models\User;
use App\Support\Demo;
use App\Support\WebsiteLeadWhatsAppAlert;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * طلبُ الموقع يصل جرسَ التطبيق لمن يرى دفترَ المبيعات — بلا قالب ميتا ولا واتساب.
 *
 * مشتقٌّ من `CrmWebsiteInquiries::unreadMap` (لا جدولَ جديد)، وبابُه `canSee` نفسُه
 * بابُ الشارة. وإرسالُ واتساب الحقيقيّ مؤجَّلٌ: المستلمُ فارغٌ ولا اتّصالَ بميتا.
 */
class AWebsiteInquiryRingsTheBellTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private int $ip = 1;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Http::preventStrayRequests();
        Mail::fake();
        Queue::fake();
        config(['mail.default' => 'log', 'contact.leads_whatsapp_to' => null]);

        $this->admin = User::create([
            'name' => 'سالم', 'email' => 'a@abaad.om', 'password' => bcrypt('x'),
            'role' => 'super_admin', 'status' => 'active', 'business_id' => null,
        ]);
    }

    private function inquire(string $message = 'أريد نظام نقاط بيع لمحلّي.'): TestResponse
    {
        return $this->withServerVariables(['REMOTE_ADDR' => '10.0.1.'.$this->ip++])->post(route('website.contact'), [
            'name' => 'محمد', 'business_name' => 'ورد الخوير', 'phone' => '9123 4567',
            'email' => 'm@example.com', 'activity_type' => 'retail', 'message' => $message, 'locale' => 'ar',
        ], ['Origin' => 'https://abaadapp.om', 'Accept' => 'application/json'])->assertOk();
    }

    /** @return list<array<string, mixed>> صفوفُ الجرس لهذا المستخدم */
    private function bell(User $user): array
    {
        $this->actingAs($user);

        return array_values(array_filter(
            Demo::notificationFeed()['items'],
            fn ($i) => str_starts_with((string) $i['key'], 'crm-inquiry-'),
        ));
    }

    private function lead(): CrmLead
    {
        return CrmLead::where('phone', '96891234567')->firstOrFail();
    }

    private function merchant(string $role): User
    {
        $shop = Business::create(['name' => 'محل ورد', 'type' => 'محل ورود', 'status' => 'active']);

        return User::create([
            'name' => 'تاجر', 'email' => $role.'@shop.om', 'password' => bcrypt('x'),
            'role' => $role, 'status' => 'active', 'business_id' => $shop->id,
        ]);
    }

    public function test_an_authorised_user_sees_the_badge_and_the_bell_item_with_follow_up_state(): void
    {
        $this->inquire();
        $lead = $this->lead();
        $lead->forceFill(['assigned_to' => $this->admin->id])->save();
        CrmTask::create([
            'lead_id' => $lead->id, 'title' => 'اتّصال', 'status' => 'open',
            'due_at' => now()->addDay(), 'assigned_to' => $this->admin->id,
        ]);

        $items = $this->bell($this->admin);

        $this->assertCount(1, $items);
        $this->assertStringContainsString('المرحلة', $items[0]['text']);
        $this->assertStringContainsString('سالم', $items[0]['text']);
        $this->assertStringContainsString('المهمة التالية', $items[0]['text']);
        $this->assertStringContainsString((string) $lead->id, $items[0]['url']);
        $this->assertSame(1, \App\Support\CrmWebsiteInquiries::badge($this->admin));
    }

    public function test_a_merchant_and_a_non_super_user_see_neither(): void
    {
        $this->inquire();

        foreach (['admin', 'sales'] as $role) {
            $user = $this->merchant($role);
            $this->assertSame([], $this->bell($user));
            $this->assertSame(0, \App\Support\CrmWebsiteInquiries::badge($user));
            $this->assertFalse(\App\Support\CrmWebsiteInquiries::canSee($user));
        }
    }

    public function test_opening_the_file_clears_the_item_for_that_reader_only(): void
    {
        $other = User::create([
            'name' => 'مريم', 'email' => 'b@abaad.om', 'password' => bcrypt('x'),
            'role' => 'super_admin', 'status' => 'active', 'business_id' => null,
        ]);
        $this->inquire();

        $this->actingAs($this->admin)->get(route('super-admin.crm.leads.show', $this->lead()->id))->assertOk();

        $this->assertSame([], $this->bell($this->admin));
        $this->assertCount(1, $this->bell($other));
    }

    public function test_the_item_exists_with_the_template_unapproved_and_whatsapp_unconfigured(): void
    {
        $this->assertNull(config('contact.leads_whatsapp_to'));
        $this->assertNotSame('APPROVED', WebsiteLeadWhatsAppAlert::templateStatus());

        $this->inquire();

        $this->assertCount(1, $this->bell($this->admin));
        Http::assertNothingSent();
    }

    public function test_an_exact_resend_does_not_ring_twice_and_a_new_message_re_rings_the_same_row(): void
    {
        $this->inquire();
        $this->inquire();
        $this->assertCount(1, $this->bell($this->admin));

        $first = $this->bell($this->admin)[0]['key'];

        $this->inquire('رسالة مختلفة تمامًا.');
        $items = $this->bell($this->admin);
        $this->assertCount(1, $items);
        $this->assertNotSame($first, $items[0]['key']);
    }

    public function test_the_hourly_template_sync_does_not_call_meta_without_a_recipient(): void
    {
        // والمفتاحُ مفتوح: هنا يُحرس سببُ «لا مستلم» وحده — والمطفأُ له حارسُه
        config(['contact.leads_whatsapp_enabled' => true]);

        $this->assertSame(0, \Illuminate\Support\Facades\Artisan::call('crm:sync-website-lead-alert'));

        Http::assertNothingSent();
        $this->assertSame(
            WebsiteLeadWhatsAppAlert::SKIP_NO_RECIPIENT,
            WebsiteLeadWhatsAppAlert::syncTemplate()['reason'],
        );
    }
}
