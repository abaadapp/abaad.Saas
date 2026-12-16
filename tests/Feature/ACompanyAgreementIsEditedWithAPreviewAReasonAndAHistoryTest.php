<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Invoice;
use App\Models\PlatformAttachment;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\SubscriptionAgreement;
use App\Models\SubscriptionAgreementVersion;
use App\Models\User;
use App\Support\Addons\AddonOrders;
use App\Support\Addons\Catalog;
use App\Support\Agreements\AgreementEditor;
use App\Support\Billing;
use App\Support\PlanFeatures;
use App\Support\PlanLimits;
use App\Support\Signup\SignupRequests;
use App\Support\WhatsAppFeature;
use DomainException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;

/**
 * ملفُّ الشركة بعد الإنشاء: تعديلُ الاتفاق بمعاينةٍ وسببٍ وسجلّ، والفواتيرُ والمدفوعاتُ والمرفقات.
 */
class ACompanyAgreementIsEditedWithAPreviewAReasonAndAHistoryTest extends TestCase
{
    use RefreshDatabase;
    use SignupRequestFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Storage::fake('local');
        $this->seedPlans();
        $this->launch();
    }

    private function company(array $over = []): Business
    {
        return SignupRequests::create($this->ready($over), 'nada', 'Pa55word!x', $this->platform)['business'];
    }

    private function feature(array $state, string $key): array
    {
        return collect($state['features'])->firstWhere('key', $key);
    }

    public function test_the_state_names_the_source_of_every_feature(): void
    {
        $b = $this->company(['agreement' => ['custom' => true, 'features' => ['loyalty' => true]],
            'addons' => [['addon_id' => $this->addon('pos')->id, 'unit_price' => 2]]]);
        AddonOrders::grant($b, $this->addon('website'), 1, now()->addMonth()->toDateString(), 'منحةُ موقعٍ للتجربة', $this->platform);

        $state = AgreementEditor::state($b->fresh('plan'));

        $this->assertTrue($state['exists']);
        $this->assertSame(1, $state['version']);
        $this->assertSame(['custom'], $this->feature($state, 'loyalty')['sources']);
        $this->assertSame(['purchased'], $this->feature($state, Catalog::POS)['sources']);
        $this->assertSame(['grant'], $this->feature($state, 'website')['sources']);
        $this->assertTrue($this->feature($state, Catalog::POS)['open']);
        $this->assertSame('plan', $this->feature($state, Catalog::POS)['setting']);
        $this->assertSame([], $this->feature($state, 'reports_advanced')['sources'], 'closed: no source');
        foreach ($state['features'] as $f) {
            $this->assertSame(PlanFeatures::allows($b->fresh(), $f['key']), $f['open'], $f['key'].' shown ≠ enforced');
        }
        $this->assertSame('signup', $state['history'][0]['source']);
        $this->assertEquals(6.9, $state['agreed']['total']);

        // وما تفتحه الباقةُ وحدَها يُسمّى «من الباقة»
        $pro = SignupRequests::create($this->ready(['business' => ['name' => 'احترافيّ'], 'owner' => ['phone' => '9222 0000'],
            'subscription' => ['plan_id' => $this->plans['professional']->id], 'pricing' => ['plan_price' => 30]]), 'pro', 'Pa55word!x', $this->platform)['business'];
        $proState = AgreementEditor::state($pro->fresh('plan'));
        $this->assertSame(['plan'], $this->feature($proState, Catalog::POS)['sources']);
        $this->assertTrue($this->feature($proState, Catalog::POS)['open']);
    }

    public function test_a_preview_writes_nothing_and_an_apply_needs_a_reason_and_keeps_the_old_version(): void
    {
        $b = $this->company();
        $input = ['features' => ['loyalty' => 'on', Catalog::POS => 'on'], 'limits' => ['branches' => ['mode' => 'custom', 'value' => 3]], 'renewal_price' => 7.5];

        $preview = AgreementEditor::preview($b, $input);
        $this->assertCount(4, $preview['changes']);
        $this->assertSame(1, SubscriptionAgreement::where('business_id', $b->id)->value('version'));
        $this->assertFalse(PlanFeatures::allows($b->fresh(), Catalog::POS), 'a preview opens nothing');
        $this->assertSame(1, SubscriptionAgreementVersion::count());

        try {
            AgreementEditor::apply($b, $input, 'قصير', $this->platform, 1);
            $this->fail('applied without a reason');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('reason', $e->errors());
        }

        $before = SubscriptionAgreement::where('business_id', $b->id)->firstOrFail();
        $row = AgreementEditor::apply($b, $input, 'ترقيةٌ متَّفقٌ عليها مع العميل', $this->platform, 1);

        $b = $b->fresh('plan');
        $this->assertSame(2, $row->version);
        $this->assertTrue(PlanFeatures::allows($b, Catalog::POS));
        $this->assertTrue(PlanFeatures::allows($b, 'loyalty'));
        $this->assertSame(3, PlanLimits::cap($b, 'branches'));
        $this->assertEquals(7.5, Billing::price($b, 'monthly'));

        // الاتفاقُ الماليُّ الماضي لم يُمسّ
        $this->assertEquals((float) $before->agreed_total, (float) $row->agreed_total);
        $this->assertEquals((float) $before->plan_price, (float) $row->plan_price);
        $this->assertSame($before->terms['quote'], $row->terms['quote']);

        // والنسخةُ السابقةُ محفوظةٌ بحالها، والجديدةُ بسببها وما تغيّر
        $v1 = SubscriptionAgreementVersion::where('agreement_id', $row->id)->where('version', 1)->firstOrFail();
        $v2 = SubscriptionAgreementVersion::where('agreement_id', $row->id)->where('version', 2)->firstOrFail();
        $this->assertFalse($v1->state['features'][Catalog::POS]);
        $this->assertEquals(4.9, $v1->state['renewal_price']);
        $this->assertTrue($v2->state['features'][Catalog::POS]);
        $this->assertSame('ترقيةٌ متَّفقٌ عليها مع العميل', $v2->reason);
        $this->assertSame($this->platform->name, $v2->changed_by_name);
        $this->assertCount(4, $v2->changes);

        // ومن عاين نسخةً سبقه غيرُه إلى تعديلها لا يكتب فوقه
        $this->expectException(DomainException::class);
        AgreementEditor::apply($b, ['features' => ['website' => 'on']], 'تعديلٌ على نسخةٍ قديمة', $this->platform, 1);
    }

    public function test_a_paid_right_is_never_revoked_by_closing_the_feature(): void
    {
        $b = $this->company(['addons' => [['addon_id' => $this->addon('pos')->id, 'unit_price' => 2]]]);

        $preview = AgreementEditor::preview($b, ['features' => [Catalog::POS => 'off']]);
        $this->assertTrue($preview['changes'][0]['open_after'], 'the purchased entitlement keeps it open');
        $this->assertNotEmpty($preview['warnings']);

        AgreementEditor::apply($b, ['features' => [Catalog::POS => 'off']], 'إغلاقٌ بطلب الإدارة', $this->platform);
        $this->assertTrue(PlanFeatures::allows($b->fresh(), Catalog::POS));
    }

    public function test_lowering_a_limit_below_what_is_used_warns_and_deletes_nothing(): void
    {
        $b = $this->company(['agreement' => ['custom' => true, 'limits' => ['branches' => ['mode' => 'custom', 'value' => 5]]]]);
        foreach (['ثانٍ', 'ثالث'] as $name) {
            Branch::create(['business_id' => $b->id, 'name' => $name]);
        }
        $used = PlanLimits::used($b->id, 'branches');

        $preview = AgreementEditor::preview($b, ['limits' => ['branches' => ['mode' => 'custom', 'value' => 1]]]);
        $this->assertNotEmpty($preview['warnings']);

        AgreementEditor::apply($b, ['limits' => ['branches' => ['mode' => 'custom', 'value' => 1]]], 'تخفيضُ الحدّ باتفاق', $this->platform);
        $this->assertSame($used, Branch::where('business_id', $b->id)->count());
        $this->assertTrue(PlanLimits::reached($b->fresh(), 'branches'));
    }

    public function test_a_renewal_price_change_does_not_touch_an_issued_invoice(): void
    {
        $b = $this->company();
        $issued = Billing::renew($b->fresh(), 'monthly')['invoice'];
        $this->assertEquals(4.9, (float) $issued->amount);

        $preview = AgreementEditor::preview($b, ['renewal_price' => 9]);
        $this->assertStringContainsString($issued->number, implode(' ', $preview['warnings']));

        AgreementEditor::apply($b, ['renewal_price' => 9], 'سعرُ تجديدٍ جديدٌ متَّفق', $this->platform);
        $this->assertEquals(4.9, (float) $issued->fresh()->amount, 'an issued invoice keeps its amount');
        $this->assertEquals(9.0, Billing::price($b->fresh(), 'monthly'));
    }

    public function test_an_existing_shop_gets_only_what_was_edited_and_keeps_everything_else(): void
    {
        $this->shutLaunch();
        [$old] = $this->shop('basic', 'old@shop.om');
        $before = PlanFeatures::map($old);
        $this->assertTrue($before[Catalog::POS]);
        $this->assertFalse(AgreementEditor::state($old)['exists']);

        AgreementEditor::apply($old, ['limits' => ['employees' => ['mode' => 'custom', 'value' => 12]]], 'زيادةُ مستخدمين متَّفقٌ عليها', $this->platform, 0);

        $old = $old->fresh('plan');
        $this->assertSame($before, PlanFeatures::map($old), 'no feature moved for an existing customer');
        $this->assertSame(12, PlanLimits::cap($old, 'employees'));
        $row = SubscriptionAgreement::where('business_id', $old->id)->firstOrFail();
        $this->assertFalse($row->strict_integrations, 'their integrations are not separated');
        $this->assertSame([], $row->features);
        $this->assertTrue(WhatsAppFeature::canUseOwnNumber($old) === WhatsAppFeature::canUseOwnNumber($old->fresh()));
    }

    public function test_the_routes_preview_then_apply_and_only_a_platform_admin_reaches_them(): void
    {
        $b = $this->company();
        [, $merchant] = $this->shop('basic', 'm@x.om');

        $this->actingAs($merchant)->postJson(route('super-admin.businesses.agreement.preview', $b->id), ['features' => ['loyalty' => 'on']])->assertForbidden();

        $this->actingAs($this->platform)->postJson(route('super-admin.businesses.agreement.preview', $b->id), ['features' => ['loyalty' => 'on']])
            ->assertOk()->assertJsonPath('changes.0.key', 'loyalty')->assertJsonPath('version', 1);

        $this->actingAs($this->platform)->putJson(route('super-admin.businesses.agreement.update', $b->id), ['features' => ['loyalty' => 'on'], 'version' => 1])
            ->assertStatus(422);

        $this->actingAs($this->platform)->putJson(route('super-admin.businesses.agreement.update', $b->id), [
            'features' => ['loyalty' => 'on'], 'reason' => 'إضافةُ الولاء باتفاق', 'version' => 1,
        ])->assertOk()->assertJsonPath('agreement.version', 2);

        $this->actingAs($this->platform)->postJson(route('super-admin.businesses.agreement.preview', $b->id), ['features' => ['not_a_feature' => 'on']])
            ->assertStatus(422);
    }

    public function test_the_company_file_carries_its_documents_invoices_payments_attachments_and_activity(): void
    {
        $r = $this->ready(['pricing' => ['setup_fee' => 5], 'addons' => [['addon_id' => $this->addon('pos')->id, 'unit_price' => 2]]]);
        $this->actingAs($this->platform)->post(route('super-admin.signup-requests.attach', $r->id), [
            'file' => UploadedFile::fake()->create('cr.pdf', 40, 'application/pdf'), 'note' => 'السجلّ التجاري',
        ], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('attachments.0.name', 'cr.pdf');

        $b = SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform)['business'];

        $page = $this->actingAs($this->platform)->get(route('super-admin.businesses.show', $b->id))->assertOk()->viewData('page');
        $file = $page['props']['file'];

        $this->assertSame($r->id, $file['request']['id']);
        $doc = $file['request']['documents'][0];
        $this->assertSame('archived', $doc['pdf_status']);
        $this->assertNotNull($doc['invoice']['number']);
        $this->assertCount(1, $file['invoices'], 'one official invoice — the preliminary document is not an invoice');
        $this->assertEquals(11.9, $file['invoices'][0]['amount']);
        $this->assertSame($doc['number'], $file['invoices'][0]['document']['number']);
        $this->assertCount(1, $file['payments'], 'the payment is listed once, not once per paper');
        $this->assertEquals(11.9, $file['payments'][0]['amount']);
        $this->assertSame('تحويل بنكي', $file['payments'][0]['method']);
        $this->assertSame('cr.pdf', $file['attachments'][0]['name'], 'attached before the company existed — follows it');
        $this->assertNotEmpty($file['activity']);
        $this->assertTrue($page['props']['agreement']['exists']);
        $this->assertStringNotContainsString('platform-attachments/', json_encode($file), 'no disk path reaches the screen');

        // والفاتورةُ الرسميّة مفصَّلةٌ ببنود الاتفاق لا سطرٌ واحد
        $html = view('pdf.platform-invoice', [
            'invoice' => Invoice::with('business', 'plan')->findOrFail($file['invoices'][0]['id']),
            'quote' => $q = SignupRequestDocument::find($doc['id'])->snapshot['quote'],
            'lines' => array_values(array_filter($q['lines'], fn ($l) => $l['type'] !== 'discount')),
            'documentNumber' => $doc['number'],
            'platform' => ['app_name' => 'أبعاد', 'company' => '', 'email' => '', 'phone' => '', 'website' => ''],
        ])->render();
        $this->assertStringContainsString($this->addon('pos')->name, $html);
        $this->assertStringContainsString('رسوم التأسيس', $html);
        $this->assertStringContainsString($doc['number'], $html);
        $this->actingAs($this->platform)->get(route('super-admin.invoices.pdf', $file['invoices'][0]['number']))->assertOk();

        // مرفقٌ على ملفّ الشركة: يُرفع ويُنزَّل ويُحذف — ولمدير المنصّة وحدَه
        $this->actingAs($this->platform)->post(route('super-admin.businesses.attachments.store', $b->id), [
            'file' => UploadedFile::fake()->create('contract.pdf', 30, 'application/pdf'),
        ])->assertRedirect();
        $att = PlatformAttachment::where('business_id', $b->id)->where('name', 'contract.pdf')->firstOrFail();
        $this->actingAs($this->platform)->get(route('super-admin.platform-attachments.show', $att->id))->assertOk();
        $owner = User::where('business_id', $b->id)->firstOrFail();
        $this->actingAs($owner)->get(route('super-admin.platform-attachments.show', $att->id))->assertForbidden();
        $this->actingAs($this->platform)->post(route('super-admin.businesses.attachments.store', $b->id), [
            'file' => UploadedFile::fake()->create('evil.php', 5, 'text/x-php'),
        ])->assertSessionHasErrors('file');
        $this->actingAs($this->platform)->delete(route('super-admin.platform-attachments.destroy', $att->id))->assertRedirect();
        $this->assertFalse(Storage::disk('local')->exists($att->path));
    }

    public function test_a_shop_that_predates_signup_requests_opens_its_file_with_no_request(): void
    {
        [$old] = $this->shop('basic', 'old@shop.om');

        $page = $this->actingAs($this->platform)->get(route('super-admin.businesses.show', $old->id))->assertOk()->viewData('page');

        $this->assertNull($page['props']['file']['request']);
        $this->assertFalse($page['props']['agreement']['exists']);
        $this->assertSame(0, SignupRequest::count());
    }
}
