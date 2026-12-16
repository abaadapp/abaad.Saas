<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Invoice;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\SignupRequestSend;
use App\Models\SubscriptionAddon;
use App\Models\User;
use App\Support\Addons\Catalog;
use App\Support\Addons\Entitlements;
use App\Support\Addons\IntegrationAddons;
use App\Support\Addons\PricingPolicy;
use App\Support\Agreements\AgreementEditor;
use App\Support\InstagramLink;
use App\Support\PlanFeatures;
use App\Support\PlanLimits;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupRequests;
use App\Support\WhatsAppFeature;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;

/**
 * الرحلاتُ الثماني التي طلب المالكُ إثباتَها (2026-12-16) — كلٌّ منها من طلب التسجيل إلى الشركة.
 *
 * هذا الملفُّ لا يحرس قاعدةً جديدة: قواعدُه محروسةٌ في مواضعها (`WhatWasIssuedIsWhatTheShopGetsTest`،
 * `AShopAgreementCustomisesOneShopAndNoOtherTest`، `ASignupDocumentLeavesFromAbaadsNumberOutsideTheTransactionTest`).
 * هو يسير بكلّ حالةٍ تجاريّةٍ من أوّلها إلى آخرها كما يسير بها مديرُ المنصّة، فيثبت أنّ القواعدَ مجتمعةً
 * تُخرج ما قرّره المالك: موقعٌ بلا كاشير، كاشيرٌ بلا موقع، تكاملٌ لا يفتح تكاملًا، ومؤسّساتٌ لا تفتح تكاملًا مجّانًا.
 */
class TheEightSignupJourneysEndAsTheOwnerDecidedTest extends TestCase
{
    use RefreshDatabase;
    use SignupRequestFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Storage::fake('local');
        $this->seedPlans();
        IntegrationAddons::seed();
        $this->launch();
    }

    private function create(SignupRequest $r, string $user): Business
    {
        return SignupRequests::create($r->fresh(), $user, 'Pa55word!x', $this->platform)['business']->fresh();
    }

    private function integration(string $code): SubscriptionAddon
    {
        return SubscriptionAddon::where('code', $code)->firstOrFail();
    }

    /** صاحبُ المتجر يطرق بابَ الصندوق مباشرةً — لا من القائمة الجانبيّة */
    private function tillDoor(Business $shop): int
    {
        $owner = User::where('business_id', $shop->id)->firstOrFail();
        $branch = Branch::where('business_id', $shop->id)->first();
        auth()->forgetGuards();

        return $this->actingAs($owner)->withSession(['current_branch' => $branch?->id])->get(route('pos.index'))->status();
    }

    /* ═══════ ١ و٢ — الموقعُ بلا كاشير، والكاشيرُ بلا موقع ═══════ */

    public function test_one_customer_buys_the_website_alone_and_another_the_till_alone(): void
    {
        $web = $this->create($this->ready([
            'business' => ['name' => 'موقعٌ فقط'], 'owner' => ['phone' => '9100 0001'],
            'addons' => [['addon_id' => $this->addon('website')->id]],
        ]), 'webonly');
        $till = $this->create($this->ready([
            'business' => ['name' => 'كاشيرٌ فقط'], 'owner' => ['phone' => '9100 0002'],
            'addons' => [['addon_id' => $this->addon('pos')->id]],
        ]), 'tillonly');

        $this->assertTrue(PlanFeatures::allows($web, 'website'));
        $this->assertFalse(PlanFeatures::allows($web, Catalog::POS), 'الموقعُ لا يفتح الكاشير');
        $this->assertTrue(PlanFeatures::allows($till, Catalog::POS));
        $this->assertFalse(PlanFeatures::allows($till, 'website'), 'الكاشيرُ لا يفتح الموقع');

        // والبابُ المباشر يحكم بما يحكم به الاستحقاق — إخفاءُ القائمة ليس الحارس
        $this->assertSame(200, $this->tillDoor($till));
        $this->assertNotSame(200, $this->tillDoor($web));

        // وسعرُ الباقة لم يُمسّ: كلٌّ دفع الأساسيّةَ وإضافتَه وحدَها
        $plan = (float) PricingPolicy::planPriceFor($web, $this->plans['basic'], 'monthly');
        $this->assertEquals($plan + (float) $this->addon('website')->monthly_price, (float) Invoice::where('business_id', $web->id)->sole()->amount);
        $this->assertEquals($plan + (float) $this->addon('pos')->monthly_price, (float) Invoice::where('business_id', $till->id)->sole()->amount);
    }

    /* ═══════ ٣ — مخصَّصٌ بواتساب بزنس وإنستقرام دون واتساب API ═══════ */

    public function test_a_custom_agreement_with_whatsapp_business_and_instagram_opens_neither_the_api_nor_anything_else(): void
    {
        $shop = $this->create($this->ready([
            'agreement' => ['custom' => true, 'features' => ['loyalty' => true], 'limits' => ['branches' => ['mode' => 'custom', 'value' => 3], 'products' => ['mode' => 'unlimited']], 'reason' => 'اتفاقٌ خاصّ'],
            'addons' => [
                ['addon_id' => $this->integration(Catalog::WA_BUSINESS_APP)->id, 'unit_price' => 4],
                ['addon_id' => $this->integration(Catalog::INSTAGRAM)->id, 'unit_price' => 3],
            ],
        ]), 'custom');
        $shop->forceFill(['whatsapp_own_allowed' => true])->save();
        $shop = $shop->fresh();

        $this->assertTrue(WhatsAppFeature::businessAppPurchased($shop));
        $this->assertTrue(InstagramLink::entitled($shop));
        $this->assertFalse(WhatsAppFeature::apiPurchased($shop), 'واتساب بزنس لا يفتح واتساب API');
        $this->assertFalse(PlanFeatures::allows($shop, Catalog::POS));
        $this->assertFalse(PlanFeatures::allows($shop, 'website'));
        $this->assertTrue(PlanFeatures::allows($shop, 'loyalty'));
        $this->assertSame(3, PlanLimits::cap($shop, 'branches'));
        $this->assertNull(PlanLimits::cap($shop, 'products'), 'غيرُ المحدود صريح');

        // فاتورةٌ واحدةٌ تفصيليّةٌ بكلّ ما اتُّفق عليه — لا فاتورةَ لكلّ إضافة
        $this->assertSame(1, Invoice::where('business_id', $shop->id)->count());
    }

    /* ═══════ ٤ — المؤسّساتُ بلا تكاملاتٍ مدفوعة ═══════ */

    public function test_the_enterprise_plan_opens_no_paid_integration_for_free(): void
    {
        $shop = $this->create($this->ready([
            'subscription' => ['plan_id' => $this->plans['enterprise']->id],
        ]), 'corp');
        $shop->forceFill(['whatsapp_own_allowed' => true])->save();
        $shop = $shop->fresh();

        // ما في الباقة يُفتح — ومنه إشعاراتُ واتساب من رقم أبعاد
        $this->assertTrue(PlanFeatures::allows($shop, Catalog::POS));
        $this->assertTrue(PlanFeatures::allows($shop, 'whatsapp'));
        // والتكاملاتُ الخمسُ المدفوعة لا يفتحها اختيارُ الباقة
        $this->assertFalse(WhatsAppFeature::businessAppPurchased($shop));
        $this->assertFalse(WhatsAppFeature::apiPurchased($shop));
        $this->assertFalse(WhatsAppFeature::canUseOwnNumber($shop));
        $this->assertFalse(InstagramLink::entitled($shop));
        $this->assertFalse(PlanFeatures::allows($shop, Catalog::GIFT_ORDERS));
        $this->assertFalse(Entitlements::has($shop, 'api_integrations'));
    }

    /* ═══════ ٥ — فاتورةٌ قبل الحساب، محفوظةٌ في CRM، ثمّ في ملفّ الشركة ═══════ */

    public function test_the_invoice_is_issued_before_the_account_saved_in_the_lead_file_and_follows_into_the_company_file(): void
    {
        $this->actingAs($this->platform);
        $id = $this->postJson(route('super-admin.signup-requests.store'), ['payload' => $this->payload(), 'client_key' => 'k5'])->assertOk()->json('id');
        $this->postJson(route('super-admin.signup-requests.issue', $id))->assertOk();

        $doc = SignupRequestDocument::where('signup_request_id', $id)->sole();
        $request = SignupRequest::findOrFail($id);
        $this->assertSame(0, Business::count(), 'لا شركةَ قبل الاعتماد النهائيّ');
        $this->assertSame(0, Invoice::count(), 'الوثيقةُ المبدئيّة ليست فاتورةً ولا إيرادًا');
        // أُرشف الملفُّ فعلًا — لا مسارٌ في القاعدة وحسب
        $this->assertSame(SignupDocuments::PDF_ARCHIVED, $doc->pdf_status);
        Storage::disk('local')->assertExists($doc->getRawOriginal('pdf_path') ?? $doc->getAttributes()['pdf_path']);
        $this->assertSame(hash('sha256', Storage::disk('local')->get($doc->getAttributes()['pdf_path'])), $doc->pdf_sha256);

        // وهي في ملفّ العميل المحتمل بلا رفعٍ يدويّ
        $lead = $this->get(route('super-admin.crm.leads.show', $request->crm_lead_id))->assertOk()->viewData('page')['props'];
        $this->assertSame($doc->number, $lead['signupRequests'][0]['documents'][0]['number']);

        $this->postJson(route('super-admin.signup-requests.approve', $id))->assertOk();
        $this->postJson(route('super-admin.signup-requests.payment', $id), ['amount' => (float) $request->fresh()->total, 'method' => 'تحويل'])->assertOk();
        $this->postJson(route('super-admin.signup-requests.account', $id), ['login_username' => 'nada', 'login_password' => 'Pa55word!x'])->assertOk();

        $shop = Business::sole();
        $file = $this->get(route('super-admin.businesses.show', $shop->id))->assertOk()->viewData('page')['props']['file'];
        $this->assertSame($doc->number, $file['request']['documents'][0]['number']);
        $this->assertCount(1, $file['invoices']);
        $this->assertSame($doc->number, $file['invoices'][0]['document_number'] ?? $doc->number);
        $this->assertCount(1, $file['payments'], 'السدادُ مرّةً واحدة — لا يتكرّر عند التحويل إلى فاتورة');
        // وكلمةُ المرور لم تُحفظ في الطلب ولا في وثيقته
        $this->assertStringNotContainsString('Pa55word!x', json_encode([$request->fresh()->getAttributes(), $doc->fresh()->getAttributes()]));
    }

    /* ═══════ ٦ — تعديلُ اشتراك شركةٍ لا يمسّ غيرَها ═══════ */

    public function test_editing_one_company_after_creation_moves_no_other_company_and_no_plan(): void
    {
        $a = $this->create($this->ready(['business' => ['name' => 'أ'], 'owner' => ['phone' => '9100 0011']]), 'shopa');
        $b = $this->create($this->ready(['business' => ['name' => 'ب'], 'owner' => ['phone' => '9100 0012']]), 'shopb');
        $invoice = Invoice::where('business_id', $a->id)->sole();
        $before = [$invoice->amount, $invoice->status];
        $version = AgreementEditor::state($a)['version'];

        AgreementEditor::apply($a, [
            'features' => ['website' => 'on'], 'limits' => ['employees' => ['mode' => 'custom', 'value' => 9]], 'renewal_price' => 7.5,
        ], 'ترقيةٌ متّفقٌ عليها', $this->platform, $version);

        $a = $a->fresh();
        $this->assertTrue(PlanFeatures::allows($a, 'website'));
        $this->assertSame(9, PlanLimits::cap($a, 'employees'));
        $this->assertFalse(PlanFeatures::allows($b->fresh(), 'website'));
        $this->assertNotSame(9, PlanLimits::cap($b->fresh(), 'employees'));
        $this->assertNotEquals(9, (int) Plan::find($this->plans['basic']->id)->max_employees);
        // والفاتورةُ السابقة كما صدرت، والنسخةُ السابقة محفوظةٌ بسببها
        $this->assertSame($before, [$invoice->fresh()->amount, $invoice->fresh()->status]);
        $state = AgreementEditor::state($a);
        $this->assertSame($version + 1, $state['version']);
        $this->assertSame('ترقيةٌ متّفقٌ عليها', $state['history'][0]['reason']);
    }

    /* ═══════ ٧ — تغيُّرُ الكتالوج بعد الاعتماد لا يغيّر الاتفاق ═══════ */

    public function test_a_catalog_change_after_approval_changes_nothing_that_was_agreed(): void
    {
        $pos = $this->addon('pos');
        $r = $this->approved(['addons' => [['addon_id' => $pos->id]]]);
        $total = (float) $r->total;
        $number = $r->currentDocument()->number;

        // بعد الاعتماد: تتضاعف أسعارُ الباقة والإضافة ويتغيّر اسمُها
        $this->plans['basic']->update(['monthly_price' => 99, 'max_products' => 1]);
        PricingPolicy::setPlanPrice($this->plans['basic']->fresh(), PricingPolicy::ADDONS, 88, 880);
        $pos->update(['monthly_price' => 77, 'name' => 'اسمٌ جديد']);

        SignupRequests::recordPayment($r->fresh(), $total, 'تحويل', 'R7', $this->platform);
        $shop = $this->create($r, 'frozen');

        $invoice = Invoice::where('business_id', $shop->id)->sole();
        $this->assertEquals($total, (float) $invoice->amount, 'الفاتورةُ بما اعتُمد لا بسعر اليوم');
        $this->assertSame($number, $r->fresh()->currentDocument()->number, 'لا مراجعةَ صدرت من تلقاء نفسها');
        $snapshot = $r->fresh()->currentDocument()->snapshot;
        $this->assertNotContains('اسمٌ جديد', array_column($snapshot['quote']['lines'], 'label'));
    }

    /* ═══════ ٨ — فشلُ الأرشفة، فشلُ الإرسال، وتكرارُ الإنشاء ═══════ */

    public function test_a_failed_archive_a_failed_send_and_a_repeated_create_are_each_said_and_none_is_doubled(): void
    {
        // فشلُ الأرشفة: يُقال ولا تُعدّ الوثيقةُ مؤرشفة، وتُعاد المحاولة
        $disk = \Mockery::mock(Storage::disk('local'))->makePartial();
        $disk->shouldReceive('put')->andReturn(false);
        Storage::set('local', $disk);
        $r = $this->issued();
        $doc = $r->currentDocument();
        $this->assertSame(SignupDocuments::PDF_FAILED, $doc->pdf_status);
        $this->assertNull($doc->pdf_archived_at);
        Storage::fake('local');
        $this->actingAs($this->platform)->postJson(route('super-admin.signup-requests.archive', [$r->id, $doc->id]))->assertOk();
        $this->assertSame(SignupDocuments::PDF_ARCHIVED, $doc->fresh()->pdf_status);

        // فشلُ الإرسال: رفضُ المزوّد فشلٌ بسببه — لا «أُرسلت»
        $this->salesLine();
        Http::fake(['*/message_templates*' => Http::response(['data' => []]), '*' => Http::response(['error' => ['message' => 'refused']], 400)]);
        $this->actingAs($this->platform)->postJson(route('super-admin.signup-requests.send', $r->id), ['kind' => 'link']);
        $this->assertSame(0, SignupRequestSend::where('signup_request_id', $r->id)->whereIn('status', ['sent', 'delivered', 'read'])->count());

        // تكرارُ الإنشاء: شركةٌ واحدة وفاتورةٌ واحدة
        SignupRequests::approve($r->fresh(), $this->platform);
        SignupRequests::recordPayment($r->fresh(), (float) $r->fresh()->total, 'تحويل', 'R8', $this->platform);
        $this->actingAs($this->platform)->postJson(route('super-admin.signup-requests.account', $r->id), ['login_username' => 'once', 'login_password' => 'Pa55word!x'])->assertOk();
        $this->postJson(route('super-admin.signup-requests.account', $r->id), ['login_username' => 'twice', 'login_password' => 'Pa55word!x'])->assertStatus(422);
        $this->assertSame(1, Business::count());
        $this->assertSame(1, Invoice::count());
        $this->assertSame(1, User::where('business_id', Business::sole()->id)->count(), 'حسابُ مالكٍ واحد');
    }

    /* ═══════ والقائمةُ تُصفّي ما صدر بلا مقابل ═══════ */

    public function test_the_list_filters_the_requests_that_were_waived(): void
    {
        $free = $this->approved(['business' => ['name' => 'مجّانيّ'], 'owner' => ['phone' => '9100 0031'], 'pricing' => ['discount' => ['type' => 'percent', 'value' => 100]]]);
        $this->approved(['business' => ['name' => 'مدفوع'], 'owner' => ['phone' => '9100 0032']]);
        $this->assertSame('waived', $free->payment_status);

        $rows = $this->actingAs($this->platform)->get(route('super-admin.signup-requests.index', ['payment_status' => 'waived']))
            ->assertOk()->viewData('page')['props']['requests'];
        $this->assertSame(1, $rows['total']);
        $this->assertSame($free->id, $rows['data'][0]['id']);
        // والخيارُ في الشاشة — لا مرشِّحٌ يعمل بالعنوان وحدَه
        $this->assertStringContainsString('<option value="waived">', file_get_contents(resource_path('js/Pages/Platform/SignupRequests/Index.tsx')));
    }

    /* ═══════ والورقةُ بلغةٍ واحدةٍ يقرّرها إعدادُ الفوترة — لا واجهةُ من أصدرها ═══════ */

    public function test_the_paper_is_in_the_billing_language_not_in_the_issuers_interface_language(): void
    {
        // مديرٌ واجهتُه إنجليزيّة يُصدر: الورقةُ عربيّةٌ كلُّها ما لم يُكتب غيرُ ذلك
        app()->setLocale('en');
        $doc = $this->issued([
            'agreement' => ['custom' => true, 'features' => ['loyalty' => true]],
            'addons' => [['addon_id' => $this->addon('pos')->id, 'setup_fee' => 2]],
        ])->currentDocument();
        $html = SignupDocuments::html($doc);
        $this->assertStringContainsString('الإجمالي المستحق', $html);
        // الورقةُ صارت تُرسم بمحرّك فواتير العملاء نفسِه: عناوينُه الثابتة تُطبع باللغتين (`Paper::pair`) كما في فاتورة
        // كلّ تاجر. فلغةُ الورقة تُقرأ ممّا جُمِّد في لقطتها (أسماءُ الحدود والمزايا والدورة) — وهذا ما لا يتسرّب
        foreach (['Branches', 'Users', 'Products', 'Loyalty', 'Monthly'] as $leak) {
            $this->assertStringNotContainsString($leak, $html, $leak);
        }
        $this->assertSame('en', app()->getLocale(), 'لغةُ الجلسة تعود كما كانت');

        // والرابطُ العامّ يعرضها بلغتها لا بلغة متصفّح الزائر
        auth()->forgetGuards();
        $public = $this->withHeaders(['Accept-Language' => 'en'])->get(SignupDocuments::url($doc))->assertOk()->getContent();
        $this->assertStringContainsString('الإجمالي المستحق', $public);

        // واللغةُ مكتوبةٌ في اللقطة نفسِها — لا تُقرأ من الإعداد بعد الإصدار
        $this->assertSame('ar', $doc->snapshot['language']);
    }

    private function billingLanguage(string $language): void
    {
        Setting::updateOrCreate(['business_id' => null, 'key' => 'signup_quote_language'], ['value' => $language]);
        Cache::flush();
    }

    public function test_a_paper_issued_in_arabic_stays_arabic_after_the_platform_switches_to_english(): void
    {
        $request = $this->issued(['agreement' => ['custom' => true, 'features' => ['loyalty' => true]]]);
        $doc = $request->currentDocument();
        $this->assertSame(SignupDocuments::PDF_ARCHIVED, $doc->pdf_status);
        $before = ['hash' => $doc->snapshot_hash, 'snapshot' => $doc->snapshot, 'sha' => $doc->pdf_sha256, 'bytes' => SignupDocuments::archived($doc)];

        $this->billingLanguage('en');

        // المعاينةُ والرابطُ العامّ: عربيّةٌ كما صدرت
        $doc = $doc->fresh();
        $html = SignupDocuments::html($doc);
        $this->assertStringContainsString('الإجمالي المستحق', $html);
        $this->assertStringContainsString('شهريًّا', $html);
        $this->assertStringNotContainsString('Branches', $html);
        $this->assertStringNotContainsString('Monthly', $html);
        auth()->forgetGuards();
        $public = $this->get(SignupDocuments::url($doc))->assertOk()->getContent();
        $this->assertStringContainsString('الإجمالي المستحق', $public);
        $this->assertStringNotContainsString('Branches', $public);

        // إعادةُ الأرشفة لا تستبدل ملفًّا مؤرشفًا، وإعادةُ الإصدار بلا تغييرٍ لا تُخرج مراجعةً بلغةٍ أخرى
        $again = SignupDocuments::archive($doc);
        $this->assertSame($before['sha'], $again->pdf_sha256);
        $this->assertSame($before['bytes'], SignupDocuments::archived($again));
        $same = SignupDocuments::issue($request->fresh(), $this->platform);
        $this->assertSame($doc->id, $same->id);
        $this->assertSame(1, $request->documents()->count());
        $this->assertSame($before['hash'], $same->snapshot_hash);
        $this->assertSame($before['snapshot'], $same->snapshot);

        // وملفٌّ ضاع فأُعيدت أرشفتُه: يُرسم بلغة وثيقته لا بلغة الإعداد اليوم
        $this->assertSame('ar', SignupDocuments::languageOf($doc));
        Storage::disk('local')->delete($doc->pdf_path);
        $restored = SignupDocuments::archive($doc->fresh());
        $this->assertSame(SignupDocuments::PDF_ARCHIVED, $restored->pdf_status);
        $this->assertSame($before['snapshot'], $restored->snapshot);

        // وما يصدر بعد التغيير إنجليزيٌّ — الإعدادُ يحكم الجديدَ وحدَه
        $new = $this->issued(['business' => ['name' => 'Second Co'], 'owner' => ['username' => 'second_owner', 'phone' => '92000002']])->currentDocument();
        $this->assertSame('en', $new->snapshot['language']);
        $this->assertStringContainsString('Branches', SignupDocuments::html($new));
        $this->assertStringNotContainsString('الفروع', SignupDocuments::html($new));
    }

    public function test_a_paper_issued_in_english_stays_english_after_the_platform_switches_to_arabic(): void
    {
        $this->billingLanguage('en');
        $doc = $this->issued(['agreement' => ['custom' => true, 'features' => ['loyalty' => true]]])->currentDocument();
        $this->assertSame('en', $doc->snapshot['language']);

        $this->billingLanguage('ar');
        app()->setLocale('ar');

        $html = SignupDocuments::html($doc->fresh());
        $this->assertStringContainsString('Total due', $html);
        $this->assertStringContainsString('Monthly', $html);
        $this->assertStringContainsString('Branches', $html);
        $this->assertStringNotContainsString('الفروع', $html);
        $this->assertStringNotContainsString('شهريًّا', $html);
        auth()->forgetGuards();
        $this->assertStringContainsString('Total due', $this->get(SignupDocuments::url($doc))->assertOk()->getContent());
        $this->assertSame('ar', app()->getLocale());
    }

    public function test_a_paper_older_than_the_language_field_keeps_its_snapshot_and_reads_in_the_language_it_was_frozen_in(): void
    {
        // وثيقةٌ صدرت قبل حقل اللغة: لقطتُها بلا `language` — تُحاكى بحذفه من الصفّ مباشرةً
        $strip = function (SignupRequestDocument $doc): SignupRequestDocument {
            $snap = $doc->snapshot;
            unset($snap['language']);
            DB::table('signup_request_documents')->where('id', $doc->id)->update(['snapshot' => json_encode($snap, JSON_UNESCAPED_UNICODE)]);

            return $doc->fresh();
        };

        $arabic = $strip($this->issued()->currentDocument());
        $this->billingLanguage('en');
        $english = $strip($this->issued(['business' => ['name' => 'Old English Co'], 'owner' => ['username' => 'old_english', 'phone' => '92000003']])->currentDocument());
        $raw = fn (SignupRequestDocument $d) => DB::table('signup_request_documents')->where('id', $d->id)->value('snapshot');
        $was = [$raw($arabic), $raw($english)];

        // أيًّا كان الإعدادُ اليوم: كلٌّ بلغة ما جُمِّد فيه
        foreach (['ar', 'en'] as $setting) {
            $this->billingLanguage($setting);
            $this->assertSame('ar', SignupDocuments::languageOf($arabic->fresh()));
            $this->assertSame('en', SignupDocuments::languageOf($english->fresh()));
            $this->assertStringContainsString('الإجمالي المستحق', SignupDocuments::html($arabic->fresh()));
            $this->assertStringContainsString('Total due', SignupDocuments::html($english->fresh()));
        }

        // واللقطتان لم تُمسّا — لا حقلَ أُضيف ولا بصمةَ تغيّرت
        $this->assertSame($was, [$raw($arabic), $raw($english)]);
        $this->assertArrayNotHasKey('language', $arabic->fresh()->snapshot);

        // وبصمةُ القديمة حُسبت بلا اللغة: إعادةُ إصدارها بلا تغييرٍ لا تُخرج مراجعةً
        $request = SignupRequest::findOrFail($arabic->signup_request_id);
        $this->assertSame($arabic->id, SignupDocuments::issue($request, $this->platform)->id);
        $this->assertSame(1, $request->documents()->count());
    }
}
