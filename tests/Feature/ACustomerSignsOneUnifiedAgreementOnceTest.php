<?php

namespace Tests\Feature;

use App\Http\Controllers\SuperAdmin\DocumentController;
use App\Models\ActivityLog;
use App\Models\AddonOrder;
use App\Models\PlatformDocument;
use App\Models\PlatformDocumentTemplate;
use App\Models\Setting;
use App\Models\User;
use App\Support\Addons\AddonOrders;
use App\Support\Addons\Catalog;
use App\Support\Addons\Entitlements;
use App\Support\Addons\IntegrationAddons;
use App\Support\Agreements\ServiceTermsDrafts;
use App\Support\Agreements\UnifiedAgreement;
use App\Support\PlanFeatures;
use App\Support\PlatformDocuments;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupRequests;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Tests\Support\SignsUnifiedAgreements;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;

/**
 * اتفاقيةٌ واحدةٌ يوقّعها العميلُ مرّةً عن الباقة وكلّ خدماتها — على محرّك التوقيع القائم.
 *
 * بياناتٌ وهميّةٌ كلُّها؛ لا شبكةَ ولا واتساب. ولا يعتمد الاختبارُ نصًّا قانونيًّا إلّا بما يكتبه هو في قاعدته.
 */
class ACustomerSignsOneUnifiedAgreementOnceTest extends TestCase
{
    use RefreshDatabase;
    use SignsUnifiedAgreements;
    use SignupRequestFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Storage::fake('local');
        $this->seedPlans();
        IntegrationAddons::seed();
        $this->launch();
        $this->seedTerms();
        $this->actingAs($this->platform);
    }

    /** أساسيّةٌ + موقعٌ + واتساب بزنس + إنستقرام — بالاتفاق المخصَّص */
    private function threeServices(array $over = []): array
    {
        return array_replace_recursive([
            'agreement' => ['custom' => true, 'reason' => 'اتفاقٌ خاصّ'],
            'addons' => [
                ['addon_id' => $this->addon('website')->id],
                ['addon_id' => $this->addon(Catalog::WA_BUSINESS_APP)->id, 'unit_price' => 4],
                ['addon_id' => $this->addon(Catalog::INSTAGRAM)->id, 'unit_price' => 3],
            ],
        ], $over);
    }

    private function sectionKeys(PlatformDocument $a): array
    {
        return array_values(array_map(fn ($s) => $s['key'], $a->composed));
    }

    private function issueAgreement(array $over = []): array
    {
        $r = $this->issued($this->threeServices($over));
        $this->approveTerms();
        $a = UnifiedAgreement::issue($this->currentDoc($r), $this->platform);

        return [$r, $a];
    }

    /* ═══ أيُّ خدماتٍ تدخل ═══ */

    public function test_basic_plus_website_whatsapp_business_and_instagram_shows_general_and_exactly_those_services(): void
    {
        $r = $this->issued($this->threeServices());
        $codes = UnifiedAgreement::services((array) $this->currentDoc($r)->snapshot);

        $this->assertSame(['general', 'website', 'whatsapp_business_app', 'instagram'], $codes);
        $this->assertNotContains('pos', $codes);
        $this->assertNotContains('whatsapp_api', $codes);

        $this->approveTerms();
        $a = UnifiedAgreement::issue($this->currentDoc($r), $this->platform);
        $terms = array_values(array_filter($this->sectionKeys($a), fn ($k) => str_starts_with($k, 'terms:')));
        $this->assertSame(['terms:general', 'terms:website', 'terms:whatsapp_business_app', 'terms:instagram'], $terms);
        $this->assertSame(['general', 'website', 'whatsapp_business_app', 'instagram'], array_keys($a->terms_versions));
    }

    public function test_enterprise_without_paid_integrations_shows_no_integration_terms(): void
    {
        $r = $this->issued(['subscription' => ['plan_id' => $this->plans['enterprise']->id]]);
        $codes = UnifiedAgreement::services((array) $this->currentDoc($r)->snapshot);

        $this->assertContains('general', $codes);
        $this->assertContains('pos', $codes, 'ما في الباقة يُذكر');
        $this->assertSame([], array_intersect($codes, [Catalog::WA_BUSINESS_APP, Catalog::WA_API, Catalog::INSTAGRAM, 'api_integrations']));
    }

    public function test_a_service_the_subscription_does_not_hold_never_appears_in_the_composed_text(): void
    {
        [, $a] = $this->issueAgreement();
        $text = json_encode($a->composed, JSON_UNESCAPED_UNICODE);

        $this->assertStringContainsString('واتساب بزنس', $text);
        $this->assertStringNotContainsString('WhatsApp Business Platform', $text, 'شروط واتساب API');
        $this->assertStringNotContainsString('شروط خدمة الكاشير', $text);
        $this->assertStringContainsString('Meta', $text, 'تنبيهُ موافقة Meta المستقلّة');
    }

    /* ═══ الأرقام ═══ */

    public function test_the_financial_summary_is_the_preliminary_documents_numbers_exactly(): void
    {
        [$r, $a] = $this->issueAgreement(['pricing' => ['discount' => ['type' => 'fixed', 'value' => 1]]]);
        $doc = $this->currentDoc($r);
        $q = $doc->snapshot['quote'];
        $fin = collect($a->composed)->firstWhere('key', 'financial');

        $this->assertEquals($q['total'], $fin['figures']['total']);
        $this->assertEquals($q['subtotal'], $fin['figures']['subtotal']);
        $this->assertEquals($q['discount'], $fin['figures']['discount']);
        $this->assertEquals($q['tax'], $fin['figures']['tax']);
        $this->assertEquals($q['renewal'], $fin['figures']['renewal']);
        $this->assertCount(count($q['lines']), $fin['rows']);
        foreach ($q['lines'] as $i => $line) {
            $this->assertEquals($line['total'], $fin['figures']['lines'][$i]['total']);
            $this->assertStringContainsString(number_format((float) $line['total'], 3, '.', ''), $fin['rows'][$i][3]);
        }
        $this->assertStringContainsString(number_format((float) $q['total'], 3, '.', ''), end($fin['foot'])[1]);
        $this->assertEquals($doc->total, $a->amount);
        $this->assertSame($doc->snapshot_hash, $a->source_hash);
    }

    /* ═══ المنع قبل الاعتماد القانونيّ ═══ */

    public function test_unapproved_terms_block_issuing_and_say_which(): void
    {
        $r = $this->issued($this->threeServices());
        $doc = $this->currentDoc($r);

        $blockers = UnifiedAgreement::blockers($doc);
        $this->assertNotSame([], $blockers);
        $this->assertStringContainsString('general', implode(' ', $blockers));
        $this->assertStringContainsString('website', implode(' ', $blockers));
        try {
            UnifiedAgreement::issue($doc, $this->platform);
            $this->fail('لا اتفاقيةَ ملزمةً بمسوّدة');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('agreement', $e->errors());
        }
        $this->assertSame(0, PlatformDocument::whereNotNull('kind')->count());

        // واحدٌ ناقصٌ يكفي للمنع
        $this->approveTerms(['general', 'website', 'instagram']);
        $this->assertCount(1, UnifiedAgreement::blockers($doc));
        $this->assertStringContainsString('whatsapp_business_app', UnifiedAgreement::blockers($doc)[0]);
    }

    public function test_editing_an_approved_text_returns_it_to_draft_and_blocks_again(): void
    {
        [$r] = $this->issueAgreement();
        $t = PlatformDocumentTemplate::serviceTerms()->where('service_code', 'website')->firstOrFail();
        $v = $t->version;
        $this->assertTrue($t->legallyApproved());

        $terms = $t->terms;
        $terms[0]['b'] .= ' تعديل.';
        $this->put(route('super-admin.service-terms.update', $t->id), [
            'title' => $t->title, 'title_en' => $t->title_en, 'section_sort' => $t->section_sort,
            'terms' => $terms, 'terms_en' => $t->terms_en,
        ])->assertSessionHasNoErrors();

        $t = $t->fresh();
        $this->assertSame($v + 1, $t->version);
        $this->assertSame('draft', $t->legal_status);
        $this->assertFalse($t->legallyApproved());
        $this->assertNull($t->legal_approved_at);
        $this->assertSame($v + 1, $t->versions()->first()->version, 'الإصدارُ الجديد في السجلّ');
        $this->assertNotSame([], UnifiedAgreement::blockers($this->currentDoc($r)));

        // والترتيبُ وحدَه لا يُسقط اعتمادًا
        $this->approveTerms(['website']);
        $t = PlatformDocumentTemplate::serviceTerms()->where('service_code', 'website')->firstOrFail();
        $this->put(route('super-admin.service-terms.update', $t->id), [
            'title' => $t->title, 'title_en' => $t->title_en, 'section_sort' => 25, 'terms' => $t->terms, 'terms_en' => $t->terms_en,
        ])->assertSessionHasNoErrors();
        $this->assertTrue($t->fresh()->legallyApproved());
    }

    public function test_legal_approval_records_who_when_and_which_version_and_refuses_a_draft_marker(): void
    {
        $t = PlatformDocumentTemplate::serviceTerms()->where('service_code', 'pos')->firstOrFail();

        // الوسمُ ما زال في النصّ: لا اعتماد
        $this->post(route('super-admin.service-terms.approve', $t->id), ['version' => $t->version])->assertSessionHasErrors('version');
        $this->assertFalse($t->fresh()->legallyApproved());

        $strip = fn (array $rows) => array_values(array_filter($rows, fn ($i) => ! str_starts_with($i['h'], '[')));
        $this->put(route('super-admin.service-terms.update', $t->id), [
            'title' => $t->title, 'title_en' => $t->title_en, 'section_sort' => $t->section_sort,
            'terms' => $strip($t->terms), 'terms_en' => $strip($t->terms_en),
        ])->assertSessionHasNoErrors();
        $t = $t->fresh();

        // نسخةٌ قديمةٌ من الشاشة لا تعتمد نصًّا لم تعاينه
        $this->post(route('super-admin.service-terms.approve', $t->id), ['version' => $t->version - 1])->assertSessionHasErrors('version');
        // ومن ليس مديرَ منصّةٍ عامًّا لا يعتمد
        $this->actingAs(User::create(['name' => 'تاجر', 'email' => 'm@x.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']))
            ->post(route('super-admin.service-terms.approve', $t->id), ['version' => $t->version])->assertForbidden();

        $this->actingAs($this->platform)->post(route('super-admin.service-terms.approve', $t->id), ['version' => $t->version])->assertSessionHasNoErrors();
        $t = $t->fresh();
        $this->assertTrue($t->legallyApproved());
        $this->assertSame($this->platform->id, $t->legal_approved_by);
        $this->assertSame($t->version, $t->legal_approved_version);
        $this->assertNotNull($t->legal_approved_at);
        $this->assertSame($t->contentHash(), $t->legal_approved_hash);
    }

    public function test_the_seeded_texts_are_drafts_never_approved_and_hidden_from_the_document_templates(): void
    {
        $codes = ['general', 'pos', 'website', 'whatsapp_business_app', 'whatsapp_api', 'instagram', 'gift_orders', 'api_integrations'];
        $rows = PlatformDocumentTemplate::serviceTerms()->get();
        $this->assertEqualsCanonicalizing($codes, $rows->pluck('service_code')->all());
        foreach ($rows as $t) {
            $this->assertSame('draft', $t->legal_status);
            $this->assertFalse($t->legallyApproved());
            $this->assertNull($t->legal_approved_at);
            $this->assertTrue($t->hasDraftMarker(), $t->service_code);
            $this->assertNotSame([], $t->terms_en);
        }
        foreach (['whatsapp_business_app', 'whatsapp_api', 'instagram'] as $c) {
            $this->assertStringContainsString('Meta', json_encode(PlatformDocumentTemplate::serviceTerms()->where('service_code', $c)->first()->terms_en), $c);
        }
        $general = PlatformDocumentTemplate::serviceTerms()->where('service_code', 'general')->first();
        $this->assertGreaterThanOrEqual(15, count($general->terms));
        // لا يُعدّ ضمن قوالب المستندات ولا يُصدر منه مستندٌ مفرد
        $this->assertSame(0, PlatformDocumentTemplate::whereNotNull('service_code')->count());
        $this->assertSame(8, DB::table('platform_document_templates')->whereNotNull('service_code')->count());
        // وسجلُّ الإصدارات الأوّل مكتوب
        $this->assertSame(1, $general->versions()->count());
        // والبذرُ مكرّرًا لا يكرّر
        $this->assertSame([], ServiceTermsDrafts::run());
    }

    /* ═══ واحدةٌ فقط ═══ */

    public function test_a_double_click_makes_one_agreement(): void
    {
        $r = $this->issued($this->threeServices());
        $this->approveTerms();
        $doc = $this->currentDoc($r);

        $first = UnifiedAgreement::issue($doc, $this->platform);
        $second = UnifiedAgreement::issue($doc, $this->platform);

        $this->assertSame($first->id, $second->id);
        $this->assertNotNull($first->plainToken);
        $this->assertNull($second->plainToken, 'الرمزُ لا يُعاد');
        $this->assertSame(1, PlatformDocument::where('kind', 'agreement')->count());
        $this->assertSame($r->id, $first->signup_request_id);
        $this->assertSame($doc->id, $first->signup_document_id);
    }

    public function test_the_database_itself_refuses_a_second_live_agreement_for_one_document(): void
    {
        [, $a] = $this->issueAgreement();
        $this->expectException(UniqueConstraintViolationException::class);
        PlatformDocument::create($a->only(['title', 'terms', 'client']) + [
            'number' => 'X-DUP', 'token' => 'dup'.str_repeat('x', 20), 'kind' => 'agreement', 'status' => 'sent',
            'signup_document_id' => $a->signup_document_id, 'created_at' => now(),
        ]);
    }

    /* ═══ تغيّر الوثيقة قبل التوقيع ═══ */

    public function test_a_new_revision_before_signing_kills_the_old_link_and_needs_a_new_agreement(): void
    {
        [$r, $a] = $this->issueAgreement();
        $token = $a->plainToken;
        $this->get(route('documents.sign', $token))->assertOk();

        $this->edit($r, ['pricing' => ['plan_price' => 11]]);
        // تعديلُ المسوّدة بعد الإصدار يُسقط الاتفاقية غير الموقّعة فورًا
        $this->assertSame('cancelled', $a->fresh()->status);
        $this->get(route('documents.sign', $token))->assertOk()->assertSee('أُلغي هذا المستند');
        $this->clientSigns($token)->assertStatus(422);

        SignupDocuments::issue($r->fresh(), $this->platform, 'تعديلُ سعر الباقة');
        $new = UnifiedAgreement::issue($this->currentDoc($r), $this->platform);
        $this->assertNotSame($a->id, $new->id);
        $this->assertSame(2, $this->currentDoc($r)->revision);
        $this->assertSame($this->currentDoc($r)->snapshot_hash, $new->source_hash);
        $this->get(route('documents.sign', $new->plainToken))->assertOk()->assertSee('data-section="financial"', false);
        $this->assertSame(2, PlatformDocument::where('kind', 'agreement')->count());
        $this->assertSame(1, PlatformDocument::where('kind', 'agreement')->where('status', 'sent')->count());
    }

    public function test_a_reissued_document_is_noticed_even_when_nobody_called_supersede(): void
    {
        // السطرُ الواحد في SignupDocuments لم يُضف بعد: الرابطُ يموت عند أوّل فتحٍ مع ذلك
        [$r, $a] = $this->issueAgreement();
        $token = $a->plainToken;
        $r = $this->edit($r, ['business' => ['name' => 'اسمٌ آخر']]);
        PlatformDocument::whereKey($a->id)->update(['status' => 'sent', 'cancelled_at' => null]); // كأنّ الإلغاء لم يقع
        SignupDocuments::issue($r->fresh(), $this->platform, 'تغيير اسم الشركة');

        $this->assertTrue(UnifiedAgreement::superseded($a->fresh()));
        $this->get(route('documents.sign', $token))->assertOk()->assertSee('أُلغي هذا المستند');
        $this->assertSame('cancelled', $a->fresh()->status);
        $this->assertSame(1, UnifiedAgreement::supersede($r->fresh()) + 1, 'لا شيءَ آخر يُلغى');
    }

    /* ═══ التوقيع مرّةً واحدة ═══ */

    public function test_signing_stores_name_role_consent_versions_hash_and_the_archived_paper_and_cannot_be_repeated(): void
    {
        [$r, $a] = $this->issueAgreement();
        $page = $this->get(route('documents.sign', $a->plainToken))->assertOk();
        $page->assertSee('dir="rtl"', false)->assertSee($a->number)->assertSee('name="signer_role"', false)
            ->assertSee('id="agree"', false)->assertSee('id="sig"', false)
            ->assertSee('وليس شهادةً صادرةً عن مزوّد خدمات ثقةٍ مرخَّص');
        $this->assertSame(1, substr_count($page->getContent(), 'type="checkbox"'), 'إقرارٌ واحد');
        $this->assertSame(1, substr_count($page->getContent(), '<canvas'), 'توقيعٌ واحد');

        $this->clientSigns($a->plainToken, ['signer_role' => ''])->assertStatus(422);
        $this->assertSame('sent', $a->fresh()->status);

        $this->clientSigns($a->plainToken, ['client' => ['name' => 'سالم الهنائي', 'biz' => 'اسمٌ مزوَّر']])->assertOk();
        $signed = $a->fresh();
        $this->assertSame('signed', $signed->status);
        $this->assertSame('المالك', $signed->signer_role);
        $this->assertSame('سالم الهنائي', $signed->client['name']);
        $this->assertSame('زهور الندى', $signed->client['biz'], 'بيانُ الشركة لا يُعدَّل عند التوقيع');
        $this->assertSame(UnifiedAgreement::CONSENT_VERSION, $signed->consent_version);
        $this->assertSame(UnifiedAgreement::consent('ar'), $signed->consent_text);
        $this->assertNotNull($signed->signed_at);
        $this->assertNotNull($signed->signer_ip);
        $this->assertStringStartsWith('documents/'.$signed->id.'/', $signed->signature_path);
        $this->assertTrue(PlatformDocuments::intact($signed));
        $this->assertNotNull($signed->pdf_path);
        Storage::disk('local')->assertExists($signed->pdf_path);
        $this->assertTrue(ActivityLog::where('description', 'like', 'وقّع العميل المستند: '.$signed->number.'%')->exists(), 'أثرُ التوقيع في السجلّ');

        // ثانيةٌ: مرفوضةٌ ولا تكتب
        $before = $signed->content_hash;
        $this->clientSigns($a->plainToken, ['signer_role' => 'مدير'])->assertStatus(409);
        $this->assertSame($before, $a->fresh()->content_hash);
        $this->assertSame('المالك', $a->fresh()->signer_role);
    }

    public function test_after_signing_nothing_modifies_or_cancels_it_and_tampering_is_detected(): void
    {
        [$r, $a] = $this->issueAgreement();
        $this->clientSigns($a->plainToken)->assertOk();
        $signed = $a->fresh();
        $this->assertTrue(PlatformDocuments::intact($signed));

        // لا إلغاءَ من الشاشة ولا من النموذج
        $this->post(route('super-admin.documents.cancel', $signed->id))->assertSessionHasErrors('document');
        $this->assertSame(0, UnifiedAgreement::supersede($r->fresh()));
        $this->edit($r, ['business' => ['name' => 'بعد التوقيع']]);
        $this->assertSame('signed', $signed->fresh()->status);
        foreach (['title' => 'مزوَّر', 'status' => 'cancelled', 'signer_role' => 'مدير'] as $col => $v) {
            try {
                $signed->fresh()->update([$col => $v]);
                $this->fail("تعديلُ $col بعد التوقيع");
            } catch (\LogicException $e) {
                $this->assertSame($signed->content_hash, $signed->fresh()->content_hash);
            }
        }
        // ولا رابطَ جديدًا لموقَّعة
        $this->post(route('super-admin.signup-requests.agreement.link', $r->id))->assertSessionHasErrors('agreement');

        // التلاعبُ بالسجلّ بتجاوز النموذج تكشفه البصمة: النصُّ، والصفة، وعدادُ الأسعار
        foreach ([
            ['composed', fn ($c) => json_encode(array_merge(json_decode($c, true), [['key' => 'x', 'type' => 'text', 'title' => 'x', 'text' => 'y']]))],
            ['signer_role', fn () => 'مدير عام'],
            ['source_hash', fn () => str_repeat('a', 64)],
            ['language', fn () => 'en'],
        ] as [$col, $mut]) {
            $orig = DB::table('platform_documents')->where('id', $signed->id)->value($col);
            DB::table('platform_documents')->where('id', $signed->id)->update([$col => $mut($orig)]);
            $this->assertFalse(PlatformDocuments::intact($signed->fresh()), "تغيّر $col");
            DB::table('platform_documents')->where('id', $signed->id)->update([$col => $orig]);
            $this->assertTrue(PlatformDocuments::intact($signed->fresh()), "عاد $col");
        }
    }

    public function test_the_signature_of_one_document_cannot_be_used_on_another(): void
    {
        [, $a] = $this->issueAgreement();
        $r2 = $this->issued($this->threeServices(['business' => ['name' => 'شركة أخرى'], 'owner' => ['phone' => '9555 0000']]));
        $b = UnifiedAgreement::issue($this->currentDoc($r2), $this->platform);

        [$tokenA, $tokenB] = [$a->plainToken, $b->plainToken];
        $this->clientSigns($tokenA)->assertOk();
        $a = $a->fresh();

        // رمزُ A لا يوقّع B: يصيب A (موقَّعةً) ويرفض، وB تبقى كما هي
        $this->clientSigns($tokenA)->assertStatus(409);
        $this->assertSame('sent', $b->fresh()->status);
        $this->assertNull($b->fresh()->signature_path);
        // وكوكي A على رابط B لا يفتح شيئًا (النسخةُ مفتاحٌ للموقِّع على مستندٍ بعينه)
        $this->withCookie(PlatformDocument::COPY_COOKIE, 'any-key')->get(route('documents.sign', $tokenB))->assertOk();
        $this->assertNull($b->fresh()->copy_key_hash);

        // توقيعُ كلٍّ في مجلّد مستنده
        $this->clientSigns($tokenB, ['signature' => $this->signaturePng(500, 180, 25)])->assertOk();
        $a = $a->fresh();
        $b = $b->fresh();
        $this->assertNotSame($a->signature_path, $b->signature_path);
        $this->assertStringStartsWith('documents/'.$a->id.'/', $a->signature_path);
        $this->assertStringStartsWith('documents/'.$b->id.'/', $b->signature_path);
        $this->assertTrue(PlatformDocuments::intact($a) && PlatformDocuments::intact($b));

        // سجلُّ B يشير إلى توقيع A: تفشل
        $bytesA = Storage::disk('local')->get($a->signature_path);
        DB::table('platform_documents')->where('id', $b->id)->update(['signature_path' => $a->signature_path]);
        $this->assertFalse(PlatformDocuments::intact($b->fresh()), 'مسارُ توقيع مستندٍ آخر');
        DB::table('platform_documents')->where('id', $b->id)->update(['signature_path' => $b->signature_path]);
        $this->assertTrue(PlatformDocuments::intact($b->fresh()));

        // وملفُّ A بدل ملفّ B: تفشل
        $bytesB = Storage::disk('local')->get($b->signature_path);
        Storage::disk('local')->put($b->signature_path, $bytesA);
        $this->assertFalse(PlatformDocuments::intact($b->fresh()), 'صورةُ A مكانَ صورة B');
        Storage::disk('local')->put($b->signature_path, $bytesB);
        $this->assertTrue(PlatformDocuments::intact($b->fresh()));
    }

    /* ═══ الرمز ═══ */

    public function test_a_new_token_is_stored_hashed_old_plaintext_links_still_open_and_a_link_can_be_reissued(): void
    {
        [$r, $a] = $this->issueAgreement();
        $token = $a->plainToken;
        $row = DB::table('platform_documents')->where('id', $a->id)->first();

        $this->assertSame(hash('sha256', $token), $row->token_hash);
        $this->assertNotSame($token, $row->token);
        $this->assertStringNotContainsString($token, json_encode((array) $row));
        $this->get(route('documents.sign', $token))->assertOk();
        // الأعمدةُ المخزَّنةُ لا تفتح شيئًا: لا البصمةُ ولا القيمةُ البديلة في عمود الرمز القديم
        $this->get(route('documents.sign', substr($row->token_hash, 0, 32)))->assertNotFound();
        $this->get(route('documents.sign', $row->token))->assertNotFound();

        // رابطٌ قديمٌ بنصٍّ صريحٍ لمستندٍ بلا kind يعمل كما كان
        $legacy = PlatformDocument::create([
            'number' => 'AB-LEGACY-1', 'title' => 'عقد قديم', 'terms' => [['h' => 'ب', 'b' => 'نص']], 'client' => ['name' => 'قديم'],
            'token' => 'legacyplaintexttoken0123456789ab', 'status' => 'sent', 'expires_at' => now()->addDay(),
        ]);
        $this->get(route('documents.sign', 'legacyplaintexttoken0123456789ab'))->assertOk()->assertSee('عقد قديم');
        $this->assertNull($legacy->kind);

        // تجديدُ الرابط: القديمُ يموت والجديدُ يعمل
        $res = $this->postJson(route('super-admin.signup-requests.agreement.link', $r->id))->assertOk();
        $new = basename(parse_url($res->json('sign_url'), PHP_URL_PATH));
        $this->assertNotSame($token, $new);
        $this->get(route('documents.sign', $token))->assertNotFound();
        $this->get(route('documents.sign', $new))->assertOk();
        $this->assertSame(hash('sha256', $new), DB::table('platform_documents')->where('id', $a->id)->value('token_hash'));
    }

    /* ═══ البوّابة: لا شركةَ مدفوعةً قبل التوقيع ═══ */

    private function gate(bool $on): void
    {
        Setting::updateOrCreate(['business_id' => null, 'key' => UnifiedAgreement::SETTING], ['value' => $on ? '1' : '0']);
    }

    public function test_with_the_gate_on_a_paid_request_cannot_create_the_company_until_signed(): void
    {
        $this->gate(true);
        $r = $this->ready($this->threeServices());
        $this->approveTerms();

        try {
            SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform);
            $this->fail('لا شركةَ بلا توقيع');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('agreement', $e->errors());
        }
        $this->assertNull($r->fresh()->business_id);

        $a = UnifiedAgreement::issue($this->currentDoc($r), $this->platform);
        try {
            SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform);
            $this->fail('اتفاقيةٌ غيرُ موقَّعة');
        } catch (ValidationException) {
            $this->assertNull($r->fresh()->business_id);
        }

        $this->clientSigns($a->plainToken)->assertOk();
        // وسجلٌّ تغيّر بعد التوقيع لا يُقبل
        PlatformDocument::whereKey($a->id)->update(['source_hash' => str_repeat('b', 64)]);
        try {
            SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform);
            $this->fail('اتفاقيةٌ عُبث بها');
        } catch (ValidationException) {
            $this->assertNull($r->fresh()->business_id);
        }
        PlatformDocument::whereKey($a->id)->update(['source_hash' => $this->currentDoc($r)->snapshot_hash]);

        $before = PlatformDocument::count();
        $shop = SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform)['business'];
        $this->assertSame($before, PlatformDocument::count(), 'لا صفوفَ مكرّرة');
        $this->assertSame($shop->id, $a->fresh()->client_business_id, 'الاتفاقيةُ في ملفّ الشركة');
        $this->assertSame(1, PlatformDocument::where('client_business_id', $shop->id)->count());
        $this->assertSame('signed', $a->fresh()->status);
        $this->assertTrue(PlatformDocuments::intact($a->fresh()), 'الربطُ لا يمسّ البصمة');
        // وتظهر في قائمة ملفّ الشركة نفسها
        $rows = DocumentController::forCompany($shop->id);
        $this->assertSame(1, $rows['count']);
    }

    public function test_with_the_gate_on_trial_grant_and_waived_requests_still_create(): void
    {
        $this->gate(true);

        // التجربةُ والمنحةُ بلا وثيقةٍ ولا سداد: تُعتمد مسوّدةً فتصير جاهزة
        $trial = SignupRequests::approve(SignupRequests::save($this->payload(['subscription' => ['mode' => 'trial'], 'owner' => ['phone' => '9111 0001']]), $this->platform), $this->platform);
        $this->assertSame('ready', $trial->status);
        $this->assertNotNull(SignupRequests::create($trial->fresh(), 'trial1', 'Pa55word!x', $this->platform)['business']);

        $grant = SignupRequests::approve(SignupRequests::save($this->payload([
            'subscription' => ['mode' => 'grant', 'grant_until' => now()->addMonths(3)->toDateString(), 'grant_reason' => 'منحة'],
            'owner' => ['phone' => '9111 0002'], 'business' => ['name' => 'منحة'],
        ]), $this->platform), $this->platform);
        $this->assertNotNull(SignupRequests::create($grant->fresh(), 'grant1', 'Pa55word!x', $this->platform)['business']);

        $free = $this->ready(['pricing' => ['plan_price' => 0, 'renewal_price' => 0], 'owner' => ['phone' => '9111 0003'], 'business' => ['name' => 'مجّاني']]);
        $this->assertSame('waived', $free->payment_status);
        $this->assertNotNull(SignupRequests::create($free->fresh(), 'free1', 'Pa55word!x', $this->platform)['business']);
        $this->assertSame(0, PlatformDocument::whereNotNull('kind')->count());
    }

    public function test_with_the_gate_off_everything_behaves_as_before(): void
    {
        $this->assertFalse(UnifiedAgreement::required());
        $r = $this->ready($this->threeServices());
        $shop = SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform)['business'];
        $this->assertNotNull($shop);
        $this->assertSame(0, PlatformDocument::whereNotNull('kind')->count());
        $this->gate(false);
        $this->assertFalse(UnifiedAgreement::required());
    }

    /* ═══ ما يعرضه المدير ═══ */

    public function test_the_admin_reads_the_state_blockers_and_preview_and_issues_through_the_routes(): void
    {
        $r = $this->issued($this->threeServices());
        $state = $this->getJson(route('super-admin.signup-requests.agreement', $r->id))->assertOk();
        $this->assertFalse($state->json('agreement.exists'));
        $this->assertNotSame([], $state->json('blockers'));
        $this->assertSame(['general', 'website', 'whatsapp_business_app', 'instagram'], $state->json('services'));
        $this->assertStringContainsString('data-section="financial"', $state->json('preview_html'));
        $this->postJson(route('super-admin.signup-requests.agreement.issue', $r->id))->assertStatus(422);

        $this->approveTerms();
        $res = $this->postJson(route('super-admin.signup-requests.agreement.issue', $r->id), ['name' => 'سالم الهنائي'])->assertCreated();
        $this->assertStringContainsString('/sign/', $res->json('sign_url'));
        $again = $this->postJson(route('super-admin.signup-requests.agreement.issue', $r->id))->assertOk();
        $this->assertNull($again->json('sign_url'));
        $this->assertSame($res->json('id'), $again->json('id'));

        $state = $this->getJson(route('super-admin.signup-requests.agreement', $r->id))->assertOk();
        $this->assertTrue($state->json('agreement.exists'));
        $this->assertSame('sent', $state->json('agreement.status'));
        $this->assertTrue($state->json('agreement.source_matches'));
        $this->assertSame([], $state->json('blockers'));

        $this->clientSigns(basename(parse_url($res->json('sign_url'), PHP_URL_PATH)))->assertOk();
        $f = UnifiedAgreement::forRequest($r->fresh());
        $this->assertSame('signed', $f['status']);
        $this->assertSame('المالك', $f['signer_role']);
        $this->assertSame('سالم الهنائي', $f['signer_name']);
        $this->assertTrue($f['intact']);
        $this->assertNotNull($f['signed_at']);
        $this->assertSame(route('super-admin.documents.pdf', $f['id']), $f['pdf_url']);
        $this->get($f['pdf_url'])->assertOk()->assertHeader('Content-Type', 'application/pdf');
    }

    /* ═══ اللغة ═══ */

    public function test_an_english_document_composes_and_renders_in_english_ltr_and_arabic_stays_rtl(): void
    {
        Setting::updateOrCreate(['business_id' => null, 'key' => 'signup_quote_language'], ['value' => 'en']);
        [, $a] = $this->issueAgreement();
        $this->assertSame('en', $a->language);

        foreach ($a->composed as $section) {
            $this->assertSame(0, preg_match('/\p{Arabic}/u', $section['title']), 'عنوانٌ عربيٌّ في اتفاقيةٍ إنجليزيّة: '.$section['title']);
        }
        $general = collect($a->composed)->firstWhere('key', 'terms:general');
        $this->assertSame('General Subscription Terms', $general['title']);
        $this->assertSame('Parties:', $general['items'][0]['h']);
        $this->assertStringNotContainsString('الطرفان', json_encode($general['items'], JSON_UNESCAPED_UNICODE));
        $this->assertSame(0, preg_match('/\p{Arabic}/u', json_encode(collect($a->composed)->firstWhere('key', 'financial')['head'], JSON_UNESCAPED_UNICODE)));

        $page = $this->get(route('documents.sign', $a->plainToken))->assertOk();
        $page->assertSee('<html lang="en" dir="ltr">', false)->assertSee('Subscription &amp; Services Agreement', false)
            ->assertSee('An electronic signature captured by Abaad');

        // العربيّةُ: rtl والإقرارُ بالعربيّة
        Setting::updateOrCreate(['business_id' => null, 'key' => 'signup_quote_language'], ['value' => 'ar']);
        [, $b] = $this->issueAgreement(['business' => ['name' => 'عربيّة'], 'owner' => ['phone' => '9777 1111']]);
        $this->assertSame('ar', $b->language);
        $this->get(route('documents.sign', $b->plainToken))->assertOk()->assertSee('<html lang="ar" dir="rtl">', false);
    }

    /* ═══ الملحق ═══ */

    public function test_three_addons_after_the_account_exists_make_one_addendum_with_only_the_new_terms_and_activate_nothing(): void
    {
        $this->approveTerms();
        $r = $this->ready(['subscription' => ['plan_id' => $this->plans['professional']->id]]);
        $shop = SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform)['business']->fresh();

        $gift = AddonOrders::orderFor($shop, $this->addon('gift_orders'), 'monthly', 1, $this->platform);
        $api = AddonOrders::orderFor($shop, $this->addon('api_integrations'), 'monthly', 1, $this->platform, 25.0);
        $branch = AddonOrders::orderFor($shop, $this->addon('extra_branch'), 'monthly', 2, $this->platform);

        $before = Entitlements::has($shop, 'api_integrations');
        $doc = UnifiedAgreement::addendum($shop, [$gift, $api, $branch], $this->platform);
        $again = UnifiedAgreement::addendum($shop, [$branch, $gift, $api], $this->platform);

        $this->assertSame($doc->id, $again->id, 'ثلاثُ إضافاتٍ في عمليّةٍ واحدة: ملحقٌ واحد');
        $this->assertSame(1, PlatformDocument::where('kind', 'addendum')->count());
        $this->assertSame('addendum', $doc->kind);
        $this->assertSame($shop->id, $doc->client_business_id);
        $this->assertEqualsCanonicalizing([$gift->id, $api->id, $branch->id], $doc->order_ids);
        $keys = $this->sectionKeys($doc);
        $this->assertContains('terms:gift_orders', $keys);
        $this->assertContains('terms:api_integrations', $keys);
        $this->assertNotContains('terms:general', $keys);
        $this->assertNotContains('terms:pos', $keys);
        $this->assertSame(['original', 'services', 'effect', 'terms:gift_orders', 'terms:api_integrations', 'acknowledgement'], $keys);

        // لا تفعيلَ: لا استحقاقَ جديدًا ولا قدرةً، والطلباتُ على حالها
        $this->assertSame($before, Entitlements::has($shop, 'api_integrations'));
        $this->assertFalse(PlanFeatures::allows($shop->fresh(), Catalog::GIFT_ORDERS));
        $this->assertSame(['invoiced', 'invoiced', 'invoiced'], AddonOrder::whereIn('id', [$gift->id, $api->id, $branch->id])->orderBy('id')->pluck('status')->all());

        // الاتفاقيةُ الأصليّةُ مذكورةٌ حين وُجدت: يوقّع العميل فيرتبط الملحقُ بها
        $this->clientSigns($doc->plainToken)->assertOk();
        $this->assertTrue(PlatformDocuments::intact($doc->fresh()));
        $this->assertSame('signed', $doc->fresh()->status);
    }

    public function test_the_addendum_names_the_signed_agreement_it_follows_and_is_blocked_by_unapproved_terms(): void
    {
        $r = $this->issued(['subscription' => ['plan_id' => $this->plans['professional']->id]]);
        $this->approveTerms(['general', 'pos', 'website']);
        $a = UnifiedAgreement::issue($this->currentDoc($r), $this->platform);
        $this->clientSigns($a->plainToken)->assertOk();
        $r = $this->ready(['subscription' => ['plan_id' => $this->plans['professional']->id]]);
        $shop = SignupRequests::create($r->fresh(), 'nada2', 'Pa55word!x', $this->platform)['business']->fresh();
        PlatformDocument::whereKey($a->id)->update(['client_business_id' => $shop->id]);

        $gift = AddonOrders::orderFor($shop, $this->addon('gift_orders'), 'monthly', 1, $this->platform);
        $this->assertNotSame([], UnifiedAgreement::addendumBlockers($shop, [$gift]), 'شروط الهدايا لم تُعتمد');
        $this->postJson(route('super-admin.businesses.addendum', $shop->id))->assertStatus(422);

        $this->approveTerms(['gift_orders']);
        $res = $this->postJson(route('super-admin.businesses.addendum', $shop->id))->assertCreated();
        $doc = PlatformDocument::findOrFail($res->json('id'));
        $this->assertSame($a->id, $doc->parent_document_id);
        $original = collect($doc->composed)->firstWhere('key', 'original');
        $this->assertSame($a->number, $original['rows'][0][1]);
    }

    /* ═══ ما كان يعمل يبقى ═══ */

    public function test_a_legacy_document_has_no_kind_and_an_unchanged_hash_shape(): void
    {
        $legacy = PlatformDocument::create([
            'number' => 'AB-LEG-2', 'title' => 'قديم', 'terms' => [], 'client' => ['name' => 'س'], 'token' => str_repeat('q', 32), 'status' => 'sent',
        ]);
        $this->assertNull($legacy->kind);
        $this->assertFalse($legacy->isUnified());
        $this->assertNull(PlatformDocuments::findByToken('nope'));
        $this->assertSame($legacy->id, PlatformDocuments::findByToken(str_repeat('q', 32))->id);
        $this->assertSame(0, PlatformDocumentTemplate::count() - PlatformDocumentTemplate::withoutGlobalScopes()->whereNull('service_code')->count());
    }

    public function test_the_templates_screen_lists_the_service_terms_apart_from_the_document_templates(): void
    {
        $this->get(route('super-admin.documents.templates'))->assertOk()->assertInertia(fn ($p) => $p
            ->has('serviceTerms', 8)->where('canApprove', true)
            ->where('serviceTerms.0.code', 'general')->where('serviceTerms.0.status', 'draft')->where('serviceTerms.0.draft_marker', true)
            ->has('serviceTerms.0.versions', 1)
            ->where('templates', fn ($list) => collect($list)->every(fn ($t) => ! str_contains($t['name'], 'شروط'))));
        $this->get(route('super-admin.documents.index'))->assertOk()->assertInertia(fn ($p) => $p
            ->where('templates', fn ($list) => collect($list)->pluck('id')->intersect(PlatformDocumentTemplate::serviceTerms()->pluck('id'))->isEmpty()));
        $t = PlatformDocumentTemplate::serviceTerms()->first();
        $this->get(route('super-admin.service-terms.preview', $t->id))->assertOk()->assertSee($t->title)->assertSee('مسوّدة — لم تُعتمد');
    }

    public function test_the_admin_page_of_an_agreement_never_shows_a_dead_link_and_renews_it_on_demand(): void
    {
        [, $a] = $this->issueAgreement();
        $token = $a->plainToken;

        $page = $this->get(route('super-admin.documents.show', $a->id))->assertOk();
        $page->assertInertia(fn ($p) => $p->where('document.link', null)->where('document.whatsapp', null)->where('document.kind', 'agreement')
            ->where('document.reissue_url', route('super-admin.agreements.link', $a->id)));
        $this->assertStringNotContainsString('/sign/', $page->getContent());

        // تجديدُه من الصفحة: الرابطُ الجديدُ يُرى مرّةً في الجلسة، والقديمُ يموت
        $this->post(route('super-admin.agreements.link', $a->id))->assertRedirect();
        $new = session('agreement_link');
        $this->assertNotNull($new);
        $this->get(route('super-admin.documents.show', $a->id))->assertInertia(fn ($p) => $p->where('document.link', $new)->where('document.whatsapp', fn ($w) => str_contains((string) $w, rawurlencode($new))));
        $this->get(route('documents.sign', $token))->assertNotFound();
        $this->get($new)->assertOk();
        // ومن فتح الصفحةَ بعدها لا يرى الرابط ثانيةً
        $this->get(route('super-admin.documents.show', $a->id))->assertInertia(fn ($p) => $p->where('document.link', null));
    }
}
