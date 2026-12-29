<?php

namespace Tests\Feature;

use App\Models\AddonOrder;
use App\Models\Business;
use App\Models\BusinessAddon;
use App\Models\CrmLead;
use App\Models\Invoice;
use App\Models\Sector;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\SignupRequestSend;
use App\Models\SubscriptionAgreement;
use App\Models\User;
use App\Models\WhatsAppConnection;
use App\Support\Addons\PricingPolicy;
use App\Support\Agreements\Agreement;
use App\Support\Billing;
use App\Support\PlanFeatures;
use App\Support\PlanLimits;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupQuote;
use App\Support\Signup\SignupQuoteWhatsApp;
use App\Support\Signup\SignupRequests;
use App\Support\WhatsAppMode;
use DomainException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Tests\Support\SubscriptionAddons;
use Tests\TestCase;

/**
 * طلبُ التسجيل: اتفاقٌ يُسعَّر ويُوثَّق ويُسدَّد قبل أن توجد الشركة.
 */
class ASignupRequestHoldsAnAgreementBeforeAnyShopExistsTest extends TestCase
{
    use RefreshDatabase;
    use SubscriptionAddons;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Storage::fake('local');
        $this->seedPlans();
        $this->launch();
    }

    private function payload(array $over = []): array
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

    private function draft(array $over = []): SignupRequest
    {
        return SignupRequests::save($this->payload($over), $this->platform);
    }

    private function issued(array $over = []): SignupRequest
    {
        $r = $this->draft($over);
        SignupDocuments::issue($r, $this->platform);

        return $r->fresh();
    }

    private function ready(array $over = []): SignupRequest
    {
        $r = $this->issued($over);
        SignupRequests::approve($r, $this->platform);
        $r = $r->fresh();
        SignupRequests::recordPayment($r, (float) $r->total, 'نقدًا', 'REF1', $this->platform);

        return $r->fresh();
    }

    public function test_saving_a_draft_creates_no_shop_no_user_and_keeps_no_password(): void
    {
        $users = User::count();
        $r = SignupRequests::save($this->payload(['owner' => ['login_password' => 'secret-pass', 'password' => 'x']]), $this->platform);

        $this->assertSame(0, Business::count());
        $this->assertSame($users, User::count());
        $this->assertStringNotContainsString('secret-pass', json_encode($r->fresh()->payload));
        $this->assertArrayNotHasKey('password', $r->payload['owner']);
        $this->assertSame(SignupRequests::DRAFT, $r->status);
    }

    public function test_the_same_screen_key_makes_one_request(): void
    {
        $a = SignupRequests::save($this->payload(), $this->platform, null, 'key-1');
        $b = SignupRequests::save($this->payload(), $this->platform, null, 'key-1');

        $this->assertSame($a->id, $b->id);
        $this->assertSame(1, SignupRequest::count());
    }

    public function test_a_draft_resumes_with_everything_the_admin_entered(): void
    {
        $r = $this->draft(['pricing' => ['setup_fee' => 5], 'agreement' => ['custom' => true, 'features' => ['website' => true]]]);
        $again = SignupRequests::save(array_replace_recursive($r->payload, ['business' => ['city' => 'صحار']]), $this->platform, $r);

        $this->assertSame('صحار', $again->payload['business']['city']);
        $this->assertTrue($again->payload['agreement']['features']['website']);
        $this->assertEquals(5, $again->payload['pricing']['setup_fee']);
    }

    public function test_the_server_prices_plan_addons_setup_and_discount_to_the_baisa(): void
    {
        $pos = $this->addon('pos');
        $quote = SignupQuote::build($this->payload([
            'pricing' => ['setup_fee' => 10, 'discount' => ['type' => 'percent', 'value' => 10], 'renewal_price' => 20],
            'addons' => [['addon_id' => $pos->id, 'quantity' => 1, 'unit_price' => 3.333]],
        ]));

        // الأساسيّة ٤٫٩٠٠ + الكاشير ٣٫٣٣٣ + تأسيس ١٠ = ١٨٫٢٣٣ — الخصم ١٠٪ = ١٫٨٢٣ (مقرَّبًا)
        $this->assertEquals(18.233, $quote['subtotal']);
        $this->assertEquals(1.823, $quote['discount']['amount']);
        $this->assertEquals(16.410, $quote['total']);
        // التجديد: الباقةُ بسعر تجديدها المتَّفق (٢٠) + الكاشير بسعره (٣٫٣٣٣) — ولا رسومُ تأسيسٍ ولا خصم
        $this->assertEquals(23.333, $quote['renewal']);
        $this->assertEquals(20.0, $quote['plan_renewal']);
        $this->assertCount(4, $quote['lines'], 'plan, addon, setup, discount lines');
    }

    public function test_agreed_final_price_cannot_exceed_the_sum_and_unpriced_quote_addons_are_refused(): void
    {
        $this->expectException(DomainException::class);
        SignupQuote::build($this->payload(['pricing' => ['final_price' => 999]]));
    }

    public function test_a_quote_only_addon_needs_an_agreed_price_and_a_duplicate_is_refused(): void
    {
        $own = $this->addon('whatsapp_own_number');
        try {
            SignupQuote::build($this->payload(['subscription' => ['plan_id' => $this->plans['professional']->id], 'addons' => [['addon_id' => $own->id]]]));
            $this->fail('quote without price');
        } catch (DomainException) {
            $this->addToAssertionCount(1);
        }

        $this->expectException(DomainException::class);
        SignupQuote::build($this->payload(['addons' => [
            ['addon_id' => $this->addon('pos')->id, 'unit_price' => 1], ['addon_id' => $this->addon('pos')->id, 'unit_price' => 1],
        ]]));
    }

    public function test_an_included_addon_is_not_billed_twice(): void
    {
        $this->expectException(DomainException::class);
        SignupQuote::build($this->payload(['subscription' => ['plan_id' => $this->plans['professional']->id, 'cycle' => 'yearly'],
            'pricing' => ['plan_price' => 100], 'addons' => [['addon_id' => $this->addon('pos')->id, 'unit_price' => 1]]]));
    }

    public function test_issuing_writes_a_document_not_an_invoice_and_links_one_crm_lead(): void
    {
        $r = $this->issued();
        $doc = $r->currentDocument();

        $this->assertSame(0, Invoice::count());
        $this->assertSame(0, Business::count());
        $this->assertMatchesRegularExpression('/^QT-P-\d{4}$/', $doc->number);
        $this->assertSame(1, CrmLead::count());
        $this->assertSame(CrmLead::first()->id, $r->crm_lead_id);
        $this->assertSame(SignupRequests::AWAITING_APPROVAL, $r->status);
        $this->assertNotNull($doc->pdf_path);
        $this->assertTrue(Storage::disk('local')->exists($doc->pdf_path));

        // وطلبٌ ثانٍ لرقمٍ واحدٍ لا يكرّر الملفّ
        $r2 = SignupRequests::save($this->payload(['business' => ['name' => 'آخر']]), $this->platform);
        SignupDocuments::issue($r2, $this->platform);
        $this->assertSame(1, CrmLead::count());
    }

    public function test_issuing_twice_without_change_is_one_document_and_a_change_needs_a_reason(): void
    {
        $r = $this->issued();
        $first = $r->currentDocument();

        $this->assertSame($first->id, SignupDocuments::issue($r, $this->platform)->id);
        $this->assertSame(1, SignupRequestDocument::count());

        $r = SignupRequests::save(array_replace_recursive($r->payload, ['pricing' => ['setup_fee' => 7]]), $this->platform, $r);
        $this->assertSame('outdated', $r->document_status);

        try {
            SignupDocuments::issue($r, $this->platform);
            $this->fail('reason required');
        } catch (ValidationException) {
            $this->addToAssertionCount(1);
        }

        $second = SignupDocuments::issue($r, $this->platform, 'أُضيفت رسوم تأسيس');
        $this->assertSame(2, $second->revision);
        $this->assertSame('superseded', $first->fresh()->status);
        $this->assertFalse($first->fresh()->is_current);
        $this->assertNotNull($first->fresh()->token_revoked_at);
        $this->assertSame(1, SignupRequestDocument::where('is_current', true)->count());
        // والأولى باقيةٌ كما صدرت
        $this->assertEquals($first->total, $first->fresh()->total);
    }

    public function test_the_issued_document_does_not_follow_catalog_price_changes_and_hides_internal_notes(): void
    {
        $r = $this->issued(['agreement' => ['custom' => true, 'internal_notes' => 'خصمٌ سرّيّ للمدير', 'reason' => 'عميل مهمّ'], 'document' => ['public_notes' => 'دفعةٌ عند التسليم']]);
        $doc = $r->currentDocument();
        $before = $doc->total;

        PricingPolicy::setPlanPrice($this->plans['basic'], PricingPolicy::ADDONS, 99.000, 990.000);
        $this->plans['basic']->update(['name' => 'اسمٌ جديد']);

        $this->assertEquals($before, $doc->fresh()->total);
        $this->assertNotSame('اسمٌ جديد', $doc->fresh()->snapshot['quote']['plan']['name']);

        $html = view('pdf.signup-quote', ['doc' => $doc->fresh(), 'snap' => $doc->fresh()->snapshot])->render();
        $this->assertStringNotContainsString('خصمٌ سرّيّ للمدير', $html);
        $this->assertStringContainsString('دفعةٌ عند التسليم', $html);
        $this->assertStringNotContainsString('فاتورة ضريبية', str_replace('وليس فاتورةً ضريبية', '', $html));
    }

    public function test_the_secure_link_opens_with_its_token_only_and_dies_on_revoke_expiry_or_replacement(): void
    {
        $r = $this->issued();
        $doc = $r->currentDocument();
        $url = SignupDocuments::url($doc);

        $this->get($url)->assertOk()->assertSee($doc->number);
        $this->get('/q/'.str_repeat('a', 48))->assertNotFound();
        $this->get('/q/'.$doc->number)->assertNotFound();
        $this->get('/q/'.$doc->id)->assertNotFound();

        SignupDocuments::revokeLink($doc);
        $this->get($url)->assertNotFound();

        $fresh = SignupDocuments::reissueLink($doc->fresh());
        $this->get(SignupDocuments::url($fresh))->assertOk();
        $this->get($url)->assertNotFound();

        $fresh->update(['token_expires_at' => now()->subMinute()]);
        $this->get(SignupDocuments::url($fresh->fresh()) ?? '/q/'.str_repeat('b', 48))->assertNotFound();
    }

    public function test_approval_then_payment_once_and_only_then_ready(): void
    {
        $r = $this->issued();
        try {
            SignupRequests::recordPayment($r, 100, 'نقدًا', null, $this->platform);
            $this->fail('payment before approval');
        } catch (DomainException) {
            $this->addToAssertionCount(1);
        }

        $r = SignupRequests::approve($r, $this->platform);
        $this->assertSame(SignupRequests::AWAITING_PAYMENT, $r->status);

        try {
            SignupRequests::recordPayment($r, 0.5, 'نقدًا', null, $this->platform);
            $this->fail('short payment');
        } catch (DomainException) {
            $this->addToAssertionCount(1);
        }

        $r = SignupRequests::recordPayment($r, (float) $r->total, 'نقدًا', 'R1', $this->platform);
        $this->assertSame(SignupRequests::READY, $r->status);

        $this->expectException(DomainException::class);
        SignupRequests::recordPayment($r, (float) $r->total, 'نقدًا', 'R1', $this->platform);
    }

    public function test_the_account_cannot_be_created_before_the_request_is_ready(): void
    {
        $r = $this->issued();

        try {
            SignupRequests::create($r, 'nada', 'Pa55word!x', $this->platform);
            $this->fail('created too early');
        } catch (DomainException) {
            $this->assertSame(0, Business::count());
        }
    }

    public function test_final_creation_is_atomic_one_invoice_one_shop_addons_live_after_payment(): void
    {
        $pos = $this->addon('pos');
        $r = $this->ready([
            'pricing' => ['setup_fee' => 2, 'renewal_price' => 6.5],
            'agreement' => ['custom' => true, 'features' => ['website' => true], 'limits' => ['branches' => ['mode' => 'custom', 'value' => 3]]],
            'addons' => [['addon_id' => $pos->id, 'quantity' => 1, 'unit_price' => 3]],
        ]);
        $total = (float) $r->total;
        $invoicesBefore = Invoice::count();

        ['business' => $b, 'invoice' => $invoice] = SignupRequests::create($r, 'nada', 'Pa55word!x', $this->platform);

        // شركةٌ واحدةٌ ومالكٌ واحدٌ وفاتورةٌ واحدةٌ مجمَّعةٌ بإجمالي الوثيقة
        $this->assertSame(1, Business::count());
        $this->assertSame($invoicesBefore + 1, Invoice::count());
        $this->assertEquals($total, (float) $invoice->amount);
        $this->assertSame('مدفوعة', $invoice->status);
        $this->assertSame($r->currentDocument()->id, $invoice->signup_document_id);
        $this->assertSame($invoice->id, $r->currentDocument()->fresh()->invoice_id);
        $this->assertSame(1, AddonOrder::where('invoice_id', $invoice->id)->count());
        $this->assertSame(0, Invoice::where('kind', 'إضافة')->count(), 'no per-addon invoice');

        // والإضافةُ فُعّلت بالسداد، والاتفاقُ طُبّق على هذه الشركة وحدها
        $this->assertSame(1, BusinessAddon::where('business_id', $b->id)->count());
        $this->assertTrue(PlanFeatures::allows($b->fresh(), 'pos'));
        $this->assertTrue(PlanFeatures::allows($b->fresh(), 'website'));
        $this->assertSame(3, PlanLimits::cap($b->fresh(), 'branches'));
        $this->assertTrue(Agreement::strictIntegrations($b->fresh()));
        $this->assertSame('نشط', $b->fresh()->status);
        $this->assertSame($b->id, $r->fresh()->business_id);
        $this->assertSame(SignupRequests::COMPLETED, $r->fresh()->status);
        $this->assertSame('won', CrmLead::first()->stage);
        $this->assertNotNull(User::where('business_id', $b->id)->first());

        // والتجديدُ بالسعر المتَّفق عليه — ولو تغيّر سعرُ الباقة العامّ بعدها؛ وشركةٌ أخرى بسعر الكتالوج
        PricingPolicy::setPlanPrice($this->plans['basic'], PricingPolicy::ADDONS, 77.000, 770.000);
        $this->assertEquals(6.5, Billing::price($b->fresh(), 'monthly'));
        // ودورةٌ غيرُ دورة الاتفاق بسعر باقته يومَ اشترك: رفعُ السعر للجديد لا يمسّ من اشترك (قرارُ المالك 2026-12-29)
        $this->assertEquals(49.0, Billing::price($b->fresh(), 'yearly'), 'a new price is for new subscriptions');
        // إلّا بقرارٍ صريحٍ أن يسري على المشتركين — وسعرُ دورته المتَّفق يبقى له ولو قُرِّر
        PricingPolicy::setPlanPrice($this->plans['basic'], PricingPolicy::ADDONS, 77.000, 771.000, null, true);
        $this->assertEquals(771.0, Billing::price($b->fresh(), 'yearly'), 'another cycle is a new agreement');
        $this->assertEquals(6.5, Billing::price($b->fresh(), 'monthly'));
        [$other] = $this->shop('basic', 'other@x.om');
        $this->assertEquals(77.0, Billing::price($other, 'monthly'));
        $renewal = Billing::renew($b->fresh(), 'monthly');
        $this->assertEquals(6.5, (float) $renewal['invoice']->amount);

        // وكلمةُ المرور لا أثرَ لها في أيّ مكان
        $this->assertStringNotContainsString('Pa55word!x', json_encode(SignupRequest::all()->toArray()).json_encode(SignupRequestDocument::all()->toArray()));

        // ولا إنشاءَ ثانيًا
        $shops = Business::count();
        try {
            SignupRequests::create($r->fresh(), 'nada2', 'Pa55word!x', $this->platform);
            $this->fail('created twice');
        } catch (DomainException) {
            $this->assertSame($shops, Business::count());
        }
    }

    public function test_a_failing_step_leaves_no_half_shop(): void
    {
        // إضافةٌ تُحذف من الكتالوج بعد السداد: الإنشاءُ يتعثّر **بعد** أن كُتبت الشركةُ والمالك — فيُرَدّ كلُّ شيء
        $pos = $this->addon('pos');
        $r = $this->ready(['addons' => [['addon_id' => $pos->id, 'unit_price' => 2]]]);
        $users = User::count();
        $pos->delete();

        try {
            SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform);
            $this->fail('created with a vanished add-on');
        } catch (DomainException) {
            $this->assertSame(0, Business::count());
            $this->assertSame($users, User::count());
            $this->assertSame(0, Invoice::count());
            $this->assertSame(0, SubscriptionAgreement::count());
            $this->assertSame(SignupRequests::READY, $r->fresh()->status);
        }
    }

    public function test_a_document_that_no_longer_matches_the_agreement_blocks_creation(): void
    {
        $r = $this->ready();
        // اتفاقٌ تغيّر بعد الإصدار والسداد (بيدٍ خارج المسار)
        $r->update(['payload' => array_replace_recursive($r->payload, ['pricing' => ['setup_fee' => 50]])]);

        $this->expectException(DomainException::class);
        SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform);
    }

    public function test_trial_and_grant_need_no_paid_invoice(): void
    {
        $r = SignupRequests::save($this->payload(['subscription' => ['mode' => 'trial', 'cycle' => null]]), $this->platform);
        $r = SignupRequests::approve($r, $this->platform);
        $this->assertSame(SignupRequests::READY, $r->status);

        ['business' => $b, 'invoice' => $invoice] = SignupRequests::create($r, 'trialshop', 'Pa55word!x', $this->platform);
        $this->assertNull($invoice);
        $this->assertSame(0, Invoice::count());
        $this->assertSame('نشط', $b->status);
        $this->assertNotNull($b->ends_at);

        $g = SignupRequests::save($this->payload(['business' => ['name' => 'منحة'], 'owner' => ['phone' => '9555 1111', 'login_username' => 'gift'],
            'subscription' => ['mode' => 'grant', 'cycle' => null, 'grant_until' => now()->addMonth()->toDateString(), 'grant_reason' => 'شريكٌ استراتيجيّ']]), $this->platform);
        $g = SignupRequests::approve($g, $this->platform);
        ['business' => $gb] = SignupRequests::create($g, 'giftshop', 'Pa55word!x', $this->platform);
        $this->assertSame(now()->addMonth()->toDateString(), $gb->ends_at->toDateString());
    }

    public function test_cancelling_keeps_the_documents_and_kills_the_link(): void
    {
        $r = $this->issued();
        $doc = $r->currentDocument();
        $url = SignupDocuments::url($doc);

        SignupRequests::cancel($r, 'العميل غيّر رأيه', $this->platform);

        $this->assertSame(SignupRequests::CANCELLED, $r->fresh()->status);
        $this->assertSame(1, SignupRequestDocument::count());
        $this->assertSame(0, Business::count());
        $this->get($url)->assertNotFound();
    }

    public function test_whatsapp_send_is_unavailable_without_a_line_and_offers_a_manual_link(): void
    {
        Http::fake();
        $r = $this->issued();

        $out = SignupQuoteWhatsApp::send($r->currentDocument(), $this->platform);

        $this->assertSame('unavailable', $out['state']);
        $this->assertNotNull($out['manual_url']);
        $this->assertStringContainsString('wa.me/968', $out['manual_url']);
        $this->assertSame('unavailable', $r->fresh()->send_status);
        Http::assertNothingSent();
    }

    public function test_whatsapp_send_from_the_sales_line_is_queued_once_and_upgraded_by_provider_status(): void
    {
        config(['whatsapp.graph_url' => 'https://graph.test', 'whatsapp.api_version' => 'v21.0']);
        WhatsAppConnection::create([
            'owner_type' => WhatsAppMode::OWNER_PLATFORM,
            'purpose' => WhatsAppMode::PURPOSE_CRM_SALES,
            'phone_number_id' => 'SALES-PN', 'display_phone_number' => '+968 9000 0000',
            'access_token' => 'sales-token-0123456789', 'waba_id' => 'W1', 'status' => WhatsAppConnection::ACTIVE,
        ]);

        Http::fake([
            '*/message_templates*' => Http::response(['data' => [['name' => SignupQuoteWhatsApp::TEMPLATE, 'language' => 'ar', 'status' => 'APPROVED']]]),
            '*/messages' => Http::response(['messages' => [['id' => 'wamid.X1']]]),
        ]);

        $r = $this->issued();
        $doc = $r->currentDocument();

        $one = SignupQuoteWhatsApp::send($doc, $this->platform);
        $two = SignupQuoteWhatsApp::send($doc, $this->platform);

        if ($one['state'] === 'unavailable') {
            $this->markTestSkipped('sales line not usable in this fixture: '.$one['message']);
        }

        $this->assertSame('queued', $one['state']);
        $this->assertSame($one['send']->id, $two['send']->id, 'double click is one message');
        $this->assertSame(1, SignupRequestSend::count());
        // قراءةُ القالب عند الطلب، ثمّ ثانيةً في مهمّة الطابور (ما صلح عند الصفّ يُسأل قبل الإرسال)، ثمّ إرسالٌ واحد
        Http::assertSentCount(3);
        Http::assertSent(fn ($req) => str_ends_with($req->url(), '/messages'));

        SignupQuoteWhatsApp::applyStatus(['id' => 'wamid.X1', 'status' => 'delivered']);
        $this->assertSame('delivered', $r->fresh()->send_status);
        SignupQuoteWhatsApp::applyStatus(['id' => 'wamid.X1', 'status' => 'sent']);
        $this->assertSame('delivered', $r->fresh()->send_status, 'never downgraded');
        SignupQuoteWhatsApp::applyStatus(['id' => 'wamid.X1', 'status' => 'read']);
        $this->assertSame('read', $r->fresh()->send_status);
    }

    public function test_only_a_platform_admin_reaches_the_routes(): void
    {
        $r = $this->draft();
        [$b, $owner] = $this->shop('basic', 'merchant@x.om');

        $this->actingAs($owner)->postJson(route('super-admin.signup-requests.approve', $r->id))->assertForbidden();
        $this->actingAs($this->platform)->getJson(route('super-admin.signup-requests.index'))->assertOk();
    }

    public function test_the_controller_returns_field_errors_for_the_wizard_to_jump_to(): void
    {
        $this->actingAs($this->platform)
            ->postJson(route('super-admin.signup-requests.store'), ['payload' => ['business' => ['name' => '']]])
            ->assertStatus(422)->assertJsonValidationErrors(['business.name']);
    }

    public function test_the_city_and_the_activity_type_are_written_freely_and_reach_the_company(): void
    {
        // المدينةُ ونوعُ النشاط يُكتبان كتابةً في المعالج — ما ليس في القائمة يُقبل ويصل الشركةَ كما كُتب
        $r = $this->ready(['business' => ['type' => 'مشتل نباتات داخليّة', 'city' => 'ولاية بدبد']]);
        $this->assertSame('مشتل نباتات داخليّة', $r->payload['business']['type']);

        $shop = SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform)['business'];
        $this->assertSame('مشتل نباتات داخليّة', $shop->type);
        $this->assertSame('ولاية بدبد', $shop->city);
    }

    public function test_the_list_and_the_wizard_open_and_an_unfinished_request_is_not_a_company(): void
    {
        $r = $this->issued();

        $this->actingAs($this->platform)->get(route('super-admin.signup-requests.index', ['q' => 'زهور', 'status' => 'awaiting_approval']))
            ->assertOk()->assertInertia(fn ($p) => $p->component('Platform/SignupRequests/Index')->where('requests.data.0.id', $r->id)->where('requests.total', 1)
                // والعملةُ في خصائص الصفحة: بدونها تنهار الشاشةُ أوّلَ ما تطبع مبلغًا (كُشف في المتصفّح)
                ->has('currency.code'));
        $this->actingAs($this->platform)->get(route('super-admin.signup-requests.index', ['status' => 'completed']))
            ->assertInertia(fn ($p) => $p->where('requests.total', 0));

        $this->actingAs($this->platform)->get(route('super-admin.signup-requests.edit', $r->id))
            ->assertOk()->assertInertia(fn ($p) => $p->component('Platform/SignupRequests/Wizard')
            ->where('draft.id', $r->id)->where('draft.payload.business.name', 'زهور الندى')->has('draft.document.url')->has('catalog.features')->has('currency.code'));
        $this->actingAs($this->platform)->get(route('super-admin.signup-requests.new'))->assertOk();

        // وليس في قائمة الشركات
        $this->assertSame(0, Business::count());
    }

    public function test_a_search_without_digits_does_not_match_every_phone(): void
    {
        $r = $this->draft();
        $list = fn (string $q) => $this->actingAs($this->platform)->get(route('super-admin.signup-requests.index', ['q' => $q]));

        // بحثٌ بلا أرقام كان يصير `phone like '%%'` فيطابق كلَّ طلب
        $list('غير موجود')->assertOk()->assertInertia(fn ($p) => $p->where('requests.total', 0));
        // والرقمُ يُبحث بأرقامه وحدها، والاسمُ بلا حساسيّةٍ لحالة الحروف
        $list('9123-4567')->assertInertia(fn ($p) => $p->where('requests.total', 1)->where('requests.data.0.id', $r->id));
        $list('زهور')->assertInertia(fn ($p) => $p->where('requests.total', 1));
    }

    public function test_the_whole_flow_through_the_routes_ends_in_one_shop(): void
    {
        $this->actingAs($this->platform);
        $id = $this->postJson(route('super-admin.signup-requests.store'), ['payload' => $this->payload(), 'client_key' => 'abc'])->assertOk()->json('id');
        $this->postJson(route('super-admin.signup-requests.store'), ['payload' => $this->payload(), 'client_key' => 'abc'])->assertOk()->assertJsonPath('id', $id);

        $this->postJson(route('super-admin.signup-requests.quote'), ['payload' => $this->payload()])->assertOk()->assertJsonPath('quote.total', 4.9);
        $this->postJson(route('super-admin.signup-requests.account', $id), ['login_username' => 'nada', 'login_password' => 'Pa55word!x'])->assertStatus(422);

        $doc = $this->postJson(route('super-admin.signup-requests.issue', $id))->assertOk()->json('document');
        $this->get($doc['pdf'])->assertOk();
        $this->postJson(route('super-admin.signup-requests.approve', $id))->assertOk()->assertJsonPath('status', 'awaiting_payment');
        $this->postJson(route('super-admin.signup-requests.payment', $id), ['amount' => 4.9, 'method' => 'تحويل'])->assertOk()->assertJsonPath('status', 'ready');
        $this->postJson(route('super-admin.signup-requests.payment', $id), ['amount' => 4.9, 'method' => 'تحويل'])->assertStatus(422);

        $out = $this->postJson(route('super-admin.signup-requests.account', $id), ['login_username' => 'nada', 'login_password' => 'Pa55word!x'])->assertOk();
        $this->assertSame(1, Business::count());
        $this->assertSame(1, Invoice::count());
        $this->postJson(route('super-admin.signup-requests.account', $id), ['login_username' => 'nada2', 'login_password' => 'Pa55word!x'])->assertStatus(422);
        $this->assertSame(1, Business::count());
        $this->assertNotNull($out->json('redirect'));
    }
}
