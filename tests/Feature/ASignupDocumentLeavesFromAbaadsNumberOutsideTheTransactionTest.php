<?php

namespace Tests\Feature;

use App\Jobs\SendSignupQuoteWhatsApp;
use App\Models\CrmLead;
use App\Models\Setting;
use App\Models\SignupRequest;
use App\Models\SignupRequestSend;
use App\Models\User;
use App\Support\PlatformBilling;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupQuoteWhatsApp;
use App\Support\Signup\SignupRequests;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;

/**
 * إرسالُ الوثيقة من رقم أبعاد: خارجَ المعاملة، بالطابور، رابطًا أو ملفًّا — ولا رسالةَ حقيقيّةٌ هنا (HTTP مزيَّف).
 */
class ASignupDocumentLeavesFromAbaadsNumberOutsideTheTransactionTest extends TestCase
{
    use RefreshDatabase;
    use SignupRequestFixtures {
        issued as issuedOutsideTheWindow;
    }

    /**
     * وثيقةٌ صادرةٌ والعميلُ كتب لرقم أبعاد للتوّ — نافذةُ المحادثة مفتوحة.
     *
     * الإرسالُ الآليّ صار داخلَ النافذة وحدَها (قرار المالك 2026-12-17: لا قالبَ Meta لهذا المسار)؛ فاختباراتُ
     * آليّة الإرسال (الطابور، عدمُ التكرار، حالُ التسليم) تجري داخلَها. وما خارجَها له اختبارُه بالاسم.
     */
    protected function issued(array $over = []): SignupRequest
    {
        $r = $this->issuedOutsideTheWindow($over);
        CrmLead::whereKey($r->crm_lead_id)->update(['whatsapp_window_at' => now()]);

        return $r;
    }

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Storage::fake('local');
        Storage::fake('public');
        $this->seedPlans();
        $this->launch();
    }

    private function approvedTemplates(array $names = [SignupQuoteWhatsApp::TEMPLATE, SignupQuoteWhatsApp::TEMPLATE_PDF]): array
    {
        return ['data' => array_map(fn ($n) => ['name' => $n, 'language' => 'ar', 'status' => 'APPROVED'], $names)];
    }

    public function test_the_request_only_queues_a_row_and_a_job_and_calls_nobody(): void
    {
        $this->salesLine();
        Queue::fake();
        Http::fake(['*/message_templates*' => Http::response($this->approvedTemplates())]);
        $r = $this->issued();

        $out = SignupQuoteWhatsApp::send($r->currentDocument(), $this->platform);

        $this->assertSame('queued', $out['state']);
        $this->assertNull($out['send']->provider_message_id);
        $this->assertSame('queued', $r->fresh()->send_status, 'accepted for sending is not sent');
        Queue::assertPushed(SendSignupQuoteWhatsApp::class, fn ($job) => $job->sendId === $out['send']->id);
        Http::assertNotSent(fn ($req) => str_ends_with($req->url(), '/messages'));
    }

    public function test_meta_is_called_outside_any_transaction_of_the_request(): void
    {
        $this->salesLine();
        $base = DB::transactionLevel();
        $levels = [];
        Http::fake([
            '*/message_templates*' => Http::response($this->approvedTemplates()),
            '*/messages' => function () use (&$levels) {
                $levels[] = DB::transactionLevel();

                return Http::response(['messages' => [['id' => 'wamid.OUT']]]);
            },
        ]);
        $r = $this->issued();

        SignupQuoteWhatsApp::send($r->currentDocument(), $this->platform);

        $this->assertSame([$base], $levels, 'the external call ran with no request transaction open');
        $this->assertSame('wamid.OUT', SignupRequestSend::first()->provider_message_id);
        $this->assertSame(1, SignupRequestSend::first()->attempts);
    }

    public function test_a_rolled_back_request_sends_nothing(): void
    {
        $this->salesLine();
        Http::fake([
            '*/message_templates*' => Http::response($this->approvedTemplates()),
            '*/messages' => Http::response(['messages' => [['id' => 'wamid.NEVER']]]),
        ]);
        $r = $this->issued();

        DB::beginTransaction();
        SignupQuoteWhatsApp::send($r->currentDocument(), $this->platform);
        DB::rollBack();

        Http::assertNotSent(fn ($req) => str_ends_with($req->url(), '/messages'));
        $this->assertSame(0, SignupRequestSend::count(), 'no message without its record, no record without its commit');
    }

    public function test_a_status_that_arrives_before_the_message_id_is_written_is_not_lost(): void
    {
        $this->salesLine();
        Http::fake([
            '*/message_templates*' => Http::response($this->approvedTemplates()),
            '*/messages' => function () {
                // إشعارُ Meta يسبق عودةَ الردّ: المعرّفُ لم يُكتب على الصفّ بعد
                SignupQuoteWhatsApp::applyStatus(['id' => 'wamid.EARLY', 'status' => 'sent']);
                SignupQuoteWhatsApp::applyStatus(['id' => 'wamid.EARLY', 'status' => 'delivered']);

                return Http::response(['messages' => [['id' => 'wamid.EARLY']]]);
            },
        ]);
        $r = $this->issued();

        SignupQuoteWhatsApp::send($r->currentDocument(), $this->platform);

        $row = SignupRequestSend::first();
        $this->assertSame('delivered', $row->status);
        $this->assertNotNull($row->delivered_at);
        $this->assertSame('delivered', $r->fresh()->send_status);

        // وإشعارٌ لرسالةٍ ليست لنا لا يُحفظ حين لا إرسالَ ينتظر معرّفَه
        SignupQuoteWhatsApp::applyStatus(['id' => 'wamid.OTHER', 'status' => 'sent']);
        $this->assertSame([], (array) Cache::get('signup-quote-status:'.hash('sha256', 'wamid.OTHER'), []));
    }

    public function test_two_requests_at_once_and_a_retried_job_make_one_message(): void
    {
        $this->salesLine();
        Http::fake([
            '*/message_templates*' => Http::response($this->approvedTemplates()),
            '*/messages' => Http::response(['messages' => [['id' => 'wamid.ONE']]]),
        ]);
        $r = $this->issued();
        $doc = $r->currentDocument();

        $one = SignupQuoteWhatsApp::send($doc, $this->platform);
        $two = SignupQuoteWhatsApp::send($doc, $this->platform);
        $this->assertSame($one['send']->id, $two['send']->id);

        // المهمّةُ تُعاد (عاملٌ مات بعد الإرسال): لا تُرسل ثانيةً
        (new SendSignupQuoteWhatsApp($one['send']->id))->handle();

        Http::assertSentCount(1); // رسالةٌ واحدة — ولا قراءةَ قالبٍ بعد قرار 2026-12-17 (كانت 3: قراءتا القالب + الرسالة)
        $this->assertSame(1, SignupRequestSend::count());
    }

    public function test_a_job_that_died_between_meta_and_the_record_is_marked_unconfirmed_not_resent(): void
    {
        $this->salesLine();
        Queue::fake();
        Http::fake(['*/message_templates*' => Http::response($this->approvedTemplates()), '*/messages' => Http::response(['messages' => [['id' => 'wamid.X']]])]);
        $r = $this->issued();
        $row = SignupQuoteWhatsApp::send($r->currentDocument(), $this->platform)['send'];

        // محاولةٌ سابقةٌ حجزت الصفَّ وكلّمت Meta ثمّ ماتت قبل أن تكتب المعرّف
        Cache::put(SendSignupQuoteWhatsApp::claimKey($row->id), 'sending', now()->addHour());
        (new SendSignupQuoteWhatsApp($row->id))->handle();

        $this->assertSame('failed', $row->fresh()->status);
        $this->assertStringContainsString('قبل تأكيده', (string) $row->fresh()->error);
        Http::assertNotSent(fn ($req) => str_ends_with($req->url(), '/messages'));
        $this->assertSame('failed', $r->fresh()->send_status);
    }

    public function test_a_refusal_from_meta_is_a_failure_with_its_reason_and_a_network_error_is_retryable(): void
    {
        $this->salesLine();
        Http::fake([
            '*/message_templates*' => Http::response($this->approvedTemplates()),
            '*/messages' => Http::response(['error' => ['code' => 131026, 'message' => 'Message undeliverable']], 400),
        ]);
        $r = $this->issued();
        $out = SignupQuoteWhatsApp::send($r->currentDocument(), $this->platform);

        $row = $out['send']->fresh();
        $this->assertSame('failed', $row->status);
        $this->assertNotNull($row->error);
        $this->assertNotNull($row->failed_at);
        $this->assertSame('failed', $r->fresh()->send_status);

        // فشلٌ ثمّ إعادةُ إرسالٍ من المدير: صفٌّ جديد
        Http::fake(['*/message_templates*' => Http::response($this->approvedTemplates()), '*/messages' => Http::response(['messages' => [['id' => 'wamid.R']]])]);
        $again = SignupQuoteWhatsApp::send($r->currentDocument(), $this->platform);
        $this->assertNotSame($row->id, $again['send']->id);
        $this->assertSame(2, SignupRequestSend::count());
    }

    public function test_inside_the_conversation_window_the_link_and_the_file_leave_without_a_template(): void
    {
        $this->salesLine();
        Http::fake([
            '*/media' => Http::response(['id' => 'MEDIA-1']),
            '*/messages' => Http::sequence()->push(['messages' => [['id' => 'wamid.T']]])->push(['messages' => [['id' => 'wamid.D']]]),
            '*/message_templates*' => Http::response(['data' => []]),
        ]);
        $r = $this->issued();
        CrmLead::whereKey($r->crm_lead_id)->update(['whatsapp_window_at' => now()]);
        $doc = $r->currentDocument();

        $link = SignupQuoteWhatsApp::send($doc, $this->platform, 'ar', SignupQuoteWhatsApp::LINK);
        $file = SignupQuoteWhatsApp::send($doc, $this->platform, 'ar', SignupQuoteWhatsApp::PDF);

        $this->assertSame('queued', $link['state']);
        $this->assertSame('queued', $file['state']);
        $this->assertNotSame($link['send']->id, $file['send']->id, 'a link and a file are two messages');
        Http::assertNotSent(fn ($req) => str_contains($req->url(), 'message_templates'));
        Http::assertSent(fn ($req) => str_ends_with($req->url(), '/messages') && ($req['type'] ?? null) === 'text' && str_contains((string) $req['text']['body'], '/q/'));
        Http::assertSent(fn ($req) => str_ends_with($req->url(), '/media'));
        Http::assertSent(fn ($req) => str_ends_with($req->url(), '/messages') && ($req['type'] ?? null) === 'document'
            && $req['document']['id'] === 'MEDIA-1' && $req['document']['filename'] === $doc->number.'.pdf');
    }

    /**
     * كان خارجَ النافذة يخرج بقالب Meta معتمَد. قرارُ المالك النهائيّ (2026-12-17): لا يُنشأ القالبان ولا يُقدَّمان،
     * واعتمادُ قالبٍ ليس شرطًا لشيء — فخارجَ النافذة لا إرسالَ آليًّا ولو وُجد قالبٌ معتمَد، ويُدلّ على اليدويّ.
     */
    public function test_outside_the_window_nothing_is_sent_no_template_is_read_and_the_manual_way_is_offered(): void
    {
        $this->salesLine();
        $r = $this->issuedOutsideTheWindow();
        $doc = $r->currentDocument();
        Queue::fake();
        Http::fake([
            '*/message_templates*' => Http::response($this->approvedTemplates()),
            '*/media' => Http::response(['id' => 'MEDIA-2']),
            '*/messages' => Http::response(['messages' => [['id' => 'wamid.P']]]),
        ]);

        foreach ([SignupQuoteWhatsApp::LINK, SignupQuoteWhatsApp::PDF] as $kind) {
            $out = SignupQuoteWhatsApp::send($doc, $this->platform, 'ar', $kind);
            $this->assertSame('unavailable', $out['state'], $kind);
            $this->assertStringContainsString('مغلقة', (string) $out['message']);
            $this->assertStringNotContainsString('قالب', (string) $out['message']);
            $this->assertNotNull($out['manual_url']);
        }
        $this->assertSame('unavailable', $r->fresh()->send_status, 'فتحُ واتساب أو نسخُ الرابط ليس إرسالًا');
        Queue::assertNothingPushed();
        Http::assertNothingSent();
    }

    public function test_a_file_that_was_never_archived_is_not_sent_as_if_it_were(): void
    {
        $this->salesLine();
        Http::fake(['*/message_templates*' => Http::response($this->approvedTemplates())]);
        $r = $this->issued();
        $doc = $r->currentDocument();
        Storage::disk('local')->delete($doc->pdf_path);

        $out = SignupQuoteWhatsApp::send($doc->fresh(), $this->platform, 'ar', SignupQuoteWhatsApp::PDF);

        $this->assertSame('unavailable', $out['state']);
        $this->assertStringContainsString('لم يُؤرشف', (string) $out['message']);
    }

    public function test_the_templates_are_prepared_and_nothing_is_submitted_to_meta(): void
    {
        Http::fake();
        $templates = SignupQuoteWhatsApp::templates();

        $this->assertCount(4, $templates);
        $this->assertSame(['abaad_signup_quote', 'abaad_signup_quote_pdf'], array_values(array_unique(array_column($templates, 'name'))));
        $pdf = collect($templates)->firstWhere('name', SignupQuoteWhatsApp::TEMPLATE_PDF);
        $this->assertSame('DOCUMENT', $pdf['components'][0]['format']);
        Http::assertNothingSent();
    }

    public function test_the_lead_file_shows_the_document_and_sales_can_open_and_send_it_but_not_another_leads(): void
    {
        $this->salesLine();
        $sales = User::create(['business_id' => null, 'name' => 'مبيعات', 'email' => 'sales@abaad.test', 'password' => bcrypt('x'), 'role' => 'platform_sales', 'status' => 'نشط']);
        $r = $this->issued();
        $doc = $r->currentDocument();
        $other = $this->issued(['business' => ['name' => 'غيرُه'], 'owner' => ['phone' => '9000 1111']]);

        // الوثيقةُ في ملفّ العميل المحتمل قبل أن توجد شركة
        $page = $this->actingAs($sales)->get(route('super-admin.crm.leads.show', $r->crm_lead_id))->assertOk()->viewData('page');
        $shown = $page['props']['signupRequests'];
        $this->assertCount(1, $shown);
        $this->assertSame($doc->number, $shown[0]['documents'][0]['number']);
        $this->assertSame('زهور الندى', $shown[0]['company_name']);
        $this->assertNull($shown[0]['documents'][0]['edit'], 'editing the agreement is the platform admin\'s');
        $this->assertStringContainsString('/crm/leads/'.$r->crm_lead_id.'/signup-documents/', $shown[0]['documents'][0]['pdf']);

        $this->actingAs($sales)->get(route('super-admin.crm.leads.signup-documents.pdf', [$r->crm_lead_id, $doc->id]))
            ->assertOk()->assertHeader('Content-Type', 'application/pdf');
        // وثيقةُ عميلٍ آخر من ملفّ هذا العميل: 404
        $this->actingAs($sales)->get(route('super-admin.crm.leads.signup-documents.pdf', [$r->crm_lead_id, $other->currentDocument()->id]))->assertNotFound();
        // وموظّفُ المبيعات لا يبلغ شاشةَ الطلب ولا اعتمادَه
        $this->actingAs($sales)->postJson(route('super-admin.signup-requests.approve', $r->id))->assertForbidden();

        Http::fake(['*/message_templates*' => Http::response($this->approvedTemplates()), '*/messages' => Http::response(['messages' => [['id' => 'wamid.CRM']]])]);
        $this->actingAs($sales)->post(route('super-admin.crm.leads.signup-documents.send', [$r->crm_lead_id, $doc->id]), ['kind' => 'link'])->assertRedirect();
        $this->assertSame('wamid.CRM', SignupRequestSend::where('document_id', $doc->id)->value('provider_message_id'));

        // وتاجرٌ لا يبلغ شيئًا من ذلك
        [, $merchant] = $this->shop('basic', 'm@x.om');
        $this->actingAs($merchant)->get(route('super-admin.crm.leads.signup-documents.pdf', [$r->crm_lead_id, $doc->id]))->assertForbidden();
    }

    public function test_billing_settings_are_empty_until_written_and_then_frozen_into_the_document(): void
    {
        $this->assertSame(0.0, PlatformBilling::vatRate());
        $this->assertNull(PlatformBilling::snapshot()['bank']);

        $this->actingAs($this->platform)->post(route('super-admin.settings.update'), [
            'invoice_payment_methods' => "تحويل بنكي\nنقدًا", 'billing_bank_name' => 'بنك تجريبيّ', 'billing_bank_account_name' => 'شركة تجريبيّة',
            'billing_bank_iban' => 'OM00TEST0000000000000', 'signup_quote_valid_days' => 10, 'signup_quote_footer' => 'شكرًا لثقتكم',
        ])->assertSessionHasNoErrors();
        $this->actingAs($this->platform)->post(route('super-admin.settings.billingLogo'), ['logo' => UploadedFile::fake()->image('logo.png', 60, 60)])
            ->assertSessionHasNoErrors();
        $this->assertNotNull(PlatformBilling::logoUrl());
        $this->actingAs($this->platform)->post(route('super-admin.settings.update'), ['platform_vat_rate' => 250])->assertSessionHasErrors('platform_vat_rate');

        $r = $this->issued();
        $doc = $r->currentDocument();
        $snap = $doc->snapshot;
        $this->assertSame('بنك تجريبيّ', $snap['platform']['bank']['bank']);
        $this->assertSame(now()->addDays(10)->toDateString(), $snap['valid_until']);
        $html = view('pdf.signup-quote', ['doc' => $doc, 'snap' => $snap])->render();
        $this->assertStringContainsString('OM00TEST0000000000000', $html);
        $this->assertStringContainsString('شكرًا لثقتكم', $html);
        $this->assertStringContainsString('data:image/png;base64', $html);

        // وتعديلُ الإعداد بعد الإصدار لا يغيّر ما صدر
        Setting::where('key', 'billing_bank_name')->update(['value' => 'بنكٌ آخر']);
        $this->assertSame('بنك تجريبيّ', $doc->fresh()->snapshot['platform']['bank']['bank']);
        $this->assertSame($doc->id, SignupDocuments::issue($r->fresh(), $this->platform)->id);
        $this->assertSame('issued', SignupRequests::save($r->payload, $this->platform, $r->fresh())->document_status);
    }
}
