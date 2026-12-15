<?php

namespace Tests\Support;

use App\Models\Sector;
use App\Models\SignupRequest;
use App\Models\WhatsAppConnection;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupRequests;
use App\Support\WhatsAppMode;

/** طلباتُ تسجيلٍ جاهزةٌ للاختبار — مسوّدةً فصادرةً فمعتمدةً فمدفوعة. بياناتٌ وهميّةٌ كلُّها */
trait SignupRequestFixtures
{
    use SubscriptionAddons;

    protected function payload(array $over = []): array
    {
        $sector = Sector::query()->where('active', true)->first() ?? Sector::create(['name' => 'ورد', 'name_en' => 'Flowers', 'active' => true]);

        return array_replace_recursive([
            'business' => ['name' => 'زهور الندى', 'type' => 'محل ورود', 'sector_id' => $sector->id, 'city' => 'مسقط'],
            'owner' => ['name' => 'سالم', 'phone' => '9123 4567', 'email' => 'salem@example.om', 'login_username' => 'nada'],
            'subscription' => ['mode' => 'paid', 'plan_id' => $this->plans['basic']->id, 'cycle' => 'monthly'],
            'agreement' => ['custom' => false],
            'pricing' => [],
            'addons' => [],
        ], $over);
    }

    protected function draft(array $over = []): SignupRequest
    {
        return SignupRequests::save($this->payload($over), $this->platform);
    }

    protected function issued(array $over = []): SignupRequest
    {
        $r = $this->draft($over);
        SignupDocuments::issue($r, $this->platform);

        return $r->fresh();
    }

    protected function approved(array $over = []): SignupRequest
    {
        return SignupRequests::approve($this->issued($over), $this->platform)->fresh();
    }

    protected function ready(array $over = []): SignupRequest
    {
        $r = $this->approved($over);
        if ($r->status === SignupRequests::AWAITING_PAYMENT) {
            SignupRequests::recordPayment($r, (float) $r->total, 'تحويل بنكي', 'REF1', $this->platform);
        }

        return $r->fresh();
    }

    /** يعدّل المسوّدة كما يفعل المديرُ من المعالج */
    protected function edit(SignupRequest $r, array $over): SignupRequest
    {
        return SignupRequests::save(array_replace_recursive((array) $r->fresh()->payload, $over), $this->platform, $r->fresh());
    }

    protected function salesLine(): WhatsAppConnection
    {
        config(['whatsapp.graph_url' => 'https://graph.test', 'whatsapp.api_version' => 'v21.0']);

        return WhatsAppConnection::create([
            'owner_type' => WhatsAppMode::OWNER_PLATFORM,
            'purpose' => WhatsAppMode::PURPOSE_CRM_SALES,
            'phone_number_id' => 'SALES-PN', 'display_phone_number' => '+968 9000 0000',
            'access_token' => 'sales-token-0123456789', 'waba_id' => 'W1', 'status' => WhatsAppConnection::ACTIVE,
        ]);
    }
}
