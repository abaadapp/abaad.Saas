<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\CrmLead;
use App\Models\Invoice;
use App\Models\PlatformAttachment;
use App\Models\PlatformDocument;
use App\Models\PlatformInvoiceSend;
use App\Models\Setting;
use App\Models\SignupRequest;
use App\Models\User;
use App\Support\Addons\AddonOrders;
use App\Support\Addons\Catalog;
use App\Support\Addons\IntegrationAddons;
use App\Support\Agreements\UnifiedAgreement;
use App\Support\Billing;
use App\Support\Platform\InvoiceSends;
use App\Support\Platform\SubscriptionFile;
use App\Support\PlatformDocuments;
use App\Support\Signup\SignupRequests;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Mpdf\Mpdf;
use Tests\Support\SignsUnifiedAgreements;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;

/**
 * بعد التوقيع والسداد: فاتورةٌ نهائيّةٌ واحدةٌ تُحفظ بأصلها، وملفُّ اشتراكٍ كاملٌ يضمّها إلى الاتفاقية الموقّعة،
 * وإرسالٌ باختيار المدير من رقم أبعاد داخل نافذة المحادثة وحدَها — بلا قالب Meta.
 *
 * بياناتٌ وهميّةٌ كلُّها؛ `Http::fake` فلا رسالةَ حقيقيّةً تخرج.
 */
class TheSubscriptionFileIsKeptWholeAndSentOnlyWhenAskedTest extends TestCase
{
    use RefreshDatabase;
    use SignsUnifiedAgreements;
    use SignupRequestFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Storage::fake('local');
        Storage::fake('public');
        $this->seedPlans();
        IntegrationAddons::seed();
        $this->launch();
        $this->seedTerms();
        $this->approveTerms();
        $this->actingAs($this->platform);
    }

    /** أساسيّةٌ + موقعٌ + واتساب بزنس + إنستقرام: خدماتٌ عدّةٌ باتفاقيةٍ واحدةٍ وتوقيعٍ واحد ثمّ سداد */
    private function services(): array
    {
        return [
            'agreement' => ['custom' => true, 'reason' => 'اتفاقٌ خاصّ'],
            'addons' => [
                ['addon_id' => $this->addon('website')->id],
                ['addon_id' => $this->addon(Catalog::WA_BUSINESS_APP)->id, 'unit_price' => 4],
                ['addon_id' => $this->addon(Catalog::INSTAGRAM)->id, 'unit_price' => 3],
            ],
        ];
    }

    /** @return array{0: Business, 1: Invoice, 2: PlatformDocument, 3: SignupRequest} */
    private function signedPaidCompany(bool $window = true): array
    {
        $r = $this->ready($this->services());
        $agreement = UnifiedAgreement::issue($this->currentDoc($r), $this->platform);
        $this->clientSigns($agreement->plainToken)->assertOk();
        if ($window) {
            CrmLead::whereKey($r->crm_lead_id)->update(['whatsapp_window_at' => now()]);
        }
        $out = SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform);

        return [$out['business'], $out['invoice'], $agreement->fresh(), $r->fresh()];
    }

    private function pages(string $pdf): int
    {
        $path = tempnam(sys_get_temp_dir(), 'pg-');
        file_put_contents($path, $pdf);
        try {
            return (new Mpdf(['tempDir' => storage_path('framework/cache/mpdf')]))->setSourceFile($path);
        } finally {
            @unlink($path);
        }
    }

    public function test_many_services_one_agreement_one_signature_then_one_paid_final_invoice_kept_with_its_hash(): void
    {
        [$shop, $invoice, $agreement] = $this->signedPaidCompany();

        $this->assertSame(1, Invoice::where('business_id', $shop->id)->count(), 'فاتورةٌ نهائيّةٌ واحدةٌ لكلّ الخدمات');
        $this->assertSame(Billing::PAID, $invoice->status);
        $this->assertSame(1, PlatformDocument::where('client_business_id', $shop->id)->where('kind', 'agreement')->count(), 'اتفاقيةٌ واحدة');
        $this->assertSame('signed', $agreement->status);

        $kept = PlatformAttachment::where('business_id', $shop->id)->where('kind', SubscriptionFile::FINAL_INVOICE)->get();
        $this->assertCount(1, $kept, 'حُفظت الفاتورةُ النهائيّة في ملفّ الشركة ساعةَ الإنشاء');
        $bytes = Storage::disk('local')->get($kept[0]->path);
        $this->assertStringStartsWith('%PDF', $bytes);
        $this->assertSame(hash('sha256', $bytes), $kept[0]->sha256);
        $this->assertSame($invoice->number, $kept[0]->ref);

        // التحميلُ يقدّم الأصلَ المحفوظ نفسَه — ولا يحفظ ثانيةً
        $res = $this->get(route('super-admin.businesses.final-invoice', $shop->id))->assertOk();
        $this->assertSame($bytes, $res->getContent());
        $this->assertSame(1, PlatformAttachment::where('kind', SubscriptionFile::FINAL_INVOICE)->count());
    }

    public function test_a_design_change_after_payment_does_not_redraw_the_kept_invoice(): void
    {
        [$shop] = $this->signedPaidCompany();
        $before = $this->get(route('super-admin.businesses.final-invoice', $shop->id))->getContent();

        Setting::updateOrCreate(['business_id' => null, 'key' => 'platform_invoice_primary'], ['value' => '#ff0000']);
        Setting::updateOrCreate(['business_id' => null, 'key' => 'platform_invoice_footer'], ['value' => 'تذييلٌ جديد']);

        $this->assertSame($before, $this->get(route('super-admin.businesses.final-invoice', $shop->id))->getContent());
    }

    public function test_the_full_file_is_the_invoice_then_the_signed_agreement_and_leaves_the_originals_alone(): void
    {
        [$shop, $invoice, $agreement] = $this->signedPaidCompany();
        $invoicePdf = SubscriptionFile::invoicePdf($invoice);
        $agreementPdf = SubscriptionFile::agreementPdf($agreement);
        $hash = $agreement->pdf_hash;

        $res = $this->get(route('super-admin.businesses.subscription-file', $shop->id))->assertOk();
        $full = $res->getContent();

        $this->assertStringStartsWith('%PDF', $full);
        $this->assertSame('application/pdf', $res->headers->get('Content-Type'));
        $this->assertSame($this->pages($invoicePdf) + $this->pages($agreementPdf), $this->pages($full), 'كلُّ صفحات الأصلَين — لا أكثر ولا أقلّ');

        $row = PlatformAttachment::where('business_id', $shop->id)->where('kind', SubscriptionFile::FULL)->sole();
        $this->assertSame(hash('sha256', $full), $row->sha256);

        // نسخةٌ إضافيّة: الأصلان وبصمتاهما كما هما
        $this->assertSame($hash, $agreement->fresh()->pdf_hash);
        $this->assertTrue(PlatformDocuments::intact($agreement->fresh()));
        $this->assertSame($agreementPdf, SubscriptionFile::agreementPdf($agreement->fresh()));
        $this->assertSame($invoicePdf, SubscriptionFile::invoicePdf($invoice->fresh()));

        // والطلبُ الثاني بالأجزاء نفسِها: الملفُّ المحفوظ نفسُه — لا صفَّ جديدًا
        $this->assertSame($full, $this->get(route('super-admin.businesses.subscription-file', $shop->id))->getContent());
        $this->assertSame(1, PlatformAttachment::where('kind', SubscriptionFile::FULL)->count());
    }

    public function test_without_a_signed_agreement_the_full_file_is_refused_with_its_reason_and_each_part_still_downloads(): void
    {
        $r = $this->ready();
        $shop = SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform)['business'];

        $res = $this->get(route('super-admin.businesses.subscription-file', $shop->id));
        $res->assertStatus(422);
        $this->assertStringContainsString('لا اتفاقيةَ موقّعةً', $res->getContent());
        $this->assertSame(0, PlatformAttachment::where('kind', SubscriptionFile::FULL)->count());

        $this->get(route('super-admin.businesses.final-invoice', $shop->id))->assertOk();
        $state = $this->getJson(route('super-admin.businesses.send-documents.state', $shop->id))->assertOk()->json();
        $this->assertNotEmpty($state['file']['missing']);
        $this->assertNull($state['file']['agreement']);
    }

    public function test_one_signed_addendum_for_several_addons_joins_the_full_file_as_a_new_copy(): void
    {
        [$shop] = $this->signedPaidCompany();
        $first = $this->get(route('super-admin.businesses.subscription-file', $shop->id))->getContent();

        // إضافتان في عمليّةٍ واحدة: فاتورةٌ واحدةٌ وملحقٌ واحدٌ يُجهَّز معها تلقائيًّا
        $bought = AddonOrders::orderManyFor($shop->fresh(), [
            ['addon' => $this->addon('pos'), 'cycle' => 'monthly'],
            ['addon' => $this->addon(Catalog::WA_API), 'cycle' => 'monthly', 'unit_price' => 5.0],
        ], $this->platform);
        $this->assertSame(1, PlatformDocument::where('kind', 'addendum')->count(), 'ملحقٌ واحدٌ لكلّ الإضافات');
        $addendum = UnifiedAgreement::addendumOf($bought['invoice']);
        $this->assertSame($bought['invoice']->id, (int) $addendum->invoice_id);
        $addendum->plainToken = PlatformDocuments::reissueToken($addendum);

        // ملحقٌ لم يُوقَّع لا يدخل الملف
        $this->assertSame($first, $this->get(route('super-admin.businesses.subscription-file', $shop->id))->getContent());

        $this->clientSigns($addendum->plainToken)->assertOk();
        $with = $this->get(route('super-admin.businesses.subscription-file', $shop->id))->getContent();

        $this->assertGreaterThan($this->pages($first), $this->pages($with), 'الملحقُ الموقَّع أُضيف');
        $this->assertSame(2, PlatformAttachment::where('kind', SubscriptionFile::FULL)->count(), 'النسخةُ السابقة باقية');
        // وبلا الملحقات يعود الملفُّ الأوّل
        $this->assertSame($first, $this->get(route('super-admin.businesses.subscription-file', [$shop->id, 'addenda' => 0]))->getContent());
    }

    public function test_a_lost_or_altered_kept_file_is_never_served_as_the_original_and_is_kept_again(): void
    {
        [$shop, $invoice] = $this->signedPaidCompany();
        $row = PlatformAttachment::where('kind', SubscriptionFile::FINAL_INVOICE)->sole();

        Storage::disk('local')->put($row->path, '%PDF-altered');
        $state = $this->getJson(route('super-admin.businesses.send-documents.state', $shop->id))->json();
        $this->assertSame('lost', $state['file']['invoice']['archive'], 'ملفٌّ تغيّر لا يُقال عنه محفوظ');

        $bytes = $this->get(route('super-admin.businesses.final-invoice', $shop->id))->assertOk()->getContent();
        $this->assertNotSame('%PDF-altered', $bytes);
        $this->assertSame(2, PlatformAttachment::where('kind', SubscriptionFile::FINAL_INVOICE)->count(), 'السجلُّ القديم باقٍ والجديدُ هو المقروء');
        // والنسخةُ الجديدةُ موسومةٌ بأنّها أُعيد توليدُها — لا تُقدَّم على أنّها الأصلُ الأوّل
        $this->assertSame('regenerated', $this->getJson(route('super-admin.businesses.send-documents.state', $shop->id))->json('file.invoice.archive'));
        $this->assertStringContainsString('أُعيد توليدُها', PlatformAttachment::where('kind', SubscriptionFile::FINAL_INVOICE)->latest('id')->first()->note);

        Storage::disk('local')->delete(PlatformAttachment::where('kind', SubscriptionFile::FINAL_INVOICE)->latest('id')->first()->path);
        $this->assertTrue(SubscriptionFile::archiveInvoice($invoice->fresh()), 'إعادةُ المحاولة تحفظ');
    }

    public function test_creating_the_company_twice_makes_one_company_one_invoice_and_one_kept_copy(): void
    {
        [$shop, , , $r] = $this->signedPaidCompany();

        try {
            SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform);
            $this->fail('لا إنشاءَ ثانيًا');
        } catch (ValidationException|\DomainException) {
        }

        $this->assertSame(1, Business::where('id', $shop->id)->count());
        $this->assertSame(1, Invoice::where('business_id', $shop->id)->count());
        $this->assertSame(1, PlatformAttachment::where('kind', SubscriptionFile::FINAL_INVOICE)->count());
    }

    public function test_inside_the_window_the_admins_choice_leaves_from_abaads_number_with_no_template(): void
    {
        $this->salesLine();
        Http::fake([
            '*/media' => Http::sequence()->push(['id' => 'MEDIA-I'])->push(['id' => 'MEDIA-C']),
            '*/messages' => Http::sequence()->push(['messages' => [['id' => 'wamid.I']]])->push(['messages' => [['id' => 'wamid.C']]]),
            '*/message_templates*' => Http::response(['data' => []]),
        ]);
        [$shop, $invoice, $agreement] = $this->signedPaidCompany();
        // لا شيءَ خرج آليًّا عند السداد أو الإنشاء
        $this->assertSame(0, PlatformInvoiceSend::count());
        Http::assertNothingSent();

        $out = $this->postJson(route('super-admin.businesses.send-documents', $shop->id), ['kinds' => ['invoice', 'contract']])->assertOk()->json();

        $this->assertSame(['invoice', 'contract'], array_column($out['made'], 'kind'));
        // قبولُ Meta للطلب ليس تسليمًا
        $this->assertSame(['queued', 'queued'], PlatformInvoiceSend::orderBy('id')->pluck('status')->all());
        $this->assertSame(['wamid.I', 'wamid.C'], PlatformInvoiceSend::orderBy('id')->pluck('provider_message_id')->all());
        Http::assertNotSent(fn ($req) => str_contains($req->url(), 'message_templates'));
        Http::assertNotSent(fn ($req) => str_ends_with($req->url(), '/messages') && ($req['type'] ?? null) === 'template');
        Http::assertSent(fn ($req) => str_ends_with($req->url(), '/messages') && ($req['type'] ?? null) === 'document'
            && $req['document']['id'] === 'MEDIA-I' && $req['document']['filename'] === 'invoice-'.$invoice->number.'.pdf');
        Http::assertSent(fn ($req) => str_ends_with($req->url(), '/messages') && ($req['type'] ?? null) === 'document'
            && $req['document']['id'] === 'MEDIA-C' && $req['document']['filename'] === 'agreement-'.$agreement->number.'.pdf');

        // والحالُ الحقيقيّة تأتي من Meta وحدَه
        InvoiceSends::applyStatus(['id' => 'wamid.I', 'status' => 'delivered']);
        $this->assertSame('delivered', PlatformInvoiceSend::where('provider_message_id', 'wamid.I')->value('status'));
        $this->assertSame('queued', PlatformInvoiceSend::where('provider_message_id', 'wamid.C')->value('status'));
    }

    public function test_the_full_file_is_sent_as_one_document_inside_the_window(): void
    {
        $this->salesLine();
        Http::fake(['*/media' => Http::response(['id' => 'MEDIA-F']), '*/messages' => Http::response(['messages' => [['id' => 'wamid.F']]])]);
        [$shop, $invoice] = $this->signedPaidCompany();

        $this->postJson(route('super-admin.businesses.send-documents', $shop->id), ['kinds' => ['file']])->assertOk();

        $this->assertSame('file', PlatformInvoiceSend::sole()->kind);
        Http::assertSent(fn ($req) => str_ends_with($req->url(), '/messages') && ($req['document']['filename'] ?? null) === 'subscription-'.$invoice->number.'.pdf');
    }

    public function test_outside_the_window_nothing_is_sent_and_the_manual_ways_are_offered_without_counting_as_sent(): void
    {
        $this->salesLine();
        Http::fake();
        [$shop] = $this->signedPaidCompany(window: false);

        $state = $this->getJson(route('super-admin.businesses.send-documents.state', $shop->id))->assertOk()->json();
        $this->assertFalse($state['window_open']);
        $this->assertStringContainsString('نافذة محادثة واتساب', $state['blocked']['invoice']);
        $this->assertStringStartsWith('https://wa.me/', $state['chat_url']);

        $out = $this->postJson(route('super-admin.businesses.send-documents', $shop->id), ['kinds' => ['invoice']])->assertOk()->json();

        $this->assertSame('unavailable', $out['made'][0]['state']);
        $this->assertSame('unavailable', PlatformInvoiceSend::sole()->status);
        $this->assertNull(PlatformInvoiceSend::sole()->provider_message_id);
        Http::assertNothingSent();
        // فتحُ المحادثة أو تحميلُ الملفّ لا يكتب صفَّ إرسالٍ ناجح
        $this->get(route('super-admin.businesses.final-invoice', $shop->id))->assertOk();
        $this->assertSame(0, PlatformInvoiceSend::whereIn('status', ['sent', 'delivered', 'read'])->count());
    }

    public function test_a_send_meta_refuses_is_recorded_as_failed_with_its_reason(): void
    {
        $this->salesLine();
        Http::fake(['*/media' => Http::response(['id' => 'MEDIA-X']), '*/messages' => Http::response(['error' => ['message' => 'Re-engagement message', 'code' => 131047]], 400)]);
        [$shop] = $this->signedPaidCompany();

        $this->postJson(route('super-admin.businesses.send-documents', $shop->id), ['kinds' => ['invoice']])->assertOk();

        $row = PlatformInvoiceSend::sole();
        $this->assertSame('failed', $row->status);
        $this->assertNotEmpty($row->error);
    }

    public function test_an_unpaid_or_unsigned_file_is_not_queued_and_an_unknown_kind_is_refused(): void
    {
        $this->salesLine();
        Http::fake();
        $r = $this->ready();
        CrmLead::whereKey($r->crm_lead_id)->update(['whatsapp_window_at' => now()]);
        $shop = SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform)['business'];

        $out = $this->postJson(route('super-admin.businesses.send-documents', $shop->id), ['kinds' => ['contract']])->assertOk()->json();
        $this->assertSame('unavailable', $out['made'][0]['state']);
        $this->assertStringContainsString('لا اتفاقيةَ موقّعةً', (string) $out['made'][0]['message']);

        $this->postJson(route('super-admin.businesses.send-documents', $shop->id), ['kinds' => ['everything']])->assertStatus(422);
        Http::assertNothingSent();
    }

    public function test_only_the_platform_admin_reaches_the_file_and_the_send(): void
    {
        [$shop] = $this->signedPaidCompany();
        auth()->forgetGuards();

        $this->get(route('super-admin.businesses.subscription-file', $shop->id))->assertRedirect();
        $this->postJson(route('super-admin.businesses.send-documents', $shop->id), ['kinds' => ['invoice']])->assertStatus(401);

        $merchant = User::where('business_id', $shop->id)->first();
        $this->actingAs($merchant);
        $this->assertContains($this->get(route('super-admin.businesses.final-invoice', $shop->id))->status(), [302, 403, 404]);
    }
}
