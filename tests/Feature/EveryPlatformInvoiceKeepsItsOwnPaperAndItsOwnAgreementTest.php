<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\BusinessAddon;
use App\Models\CrmLead;
use App\Models\Invoice;
use App\Models\PlatformAttachment;
use App\Models\PlatformDocument;
use App\Models\PlatformDocumentTemplate;
use App\Models\PlatformInvoiceSend;
use App\Models\Setting;
use App\Models\SignupRequestSend;
use App\Models\Subscription;
use App\Models\User;
use App\Support\Addons\AddonOrders;
use App\Support\Addons\Catalog;
use App\Support\Addons\Entitlements;
use App\Support\Addons\IntegrationAddons;
use App\Support\Agreements\Agreement;
use App\Support\Agreements\UnifiedAgreement;
use App\Support\Billing;
use App\Support\Platform\InvoiceSends;
use App\Support\Platform\PlatformPaper;
use App\Support\Platform\SubscriptionFile;
use App\Support\PlatformDocuments;
use App\Support\Signup\SignupRequests;
use App\Support\TenantTables;
use DomainException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Tests\Support\SignsUnifiedAgreements;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;

/**
 * كلُّ فاتورةٍ جديدةٍ للمنصّة — تجديدًا أو ترقيةً أو إضافةً أو عدّةَ إضافات — تُرسم بمحرّك ورق فاتورة العميل من
 * لقطةٍ تُجمَّد يومَ إصدارها، وتعرف الاتفاقيةَ أو الملحقَ الذي يحكمها هي، وتُحفظ نسختُها عند سدادها، وتُرسَل
 * باختيار المدير من رقم أبعاد بلا قالب — لشركةٍ من طلب تسجيلٍ أو قائمةٍ قبله.
 *
 * بياناتٌ وهميّةٌ كلُّها؛ `Http::fake` فلا رسالةَ حقيقيّةً تخرج.
 */
class EveryPlatformInvoiceKeepsItsOwnPaperAndItsOwnAgreementTest extends TestCase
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

    private function requireSignature(bool $on = true): void
    {
        Setting::updateOrCreate(['business_id' => null, 'key' => UnifiedAgreement::SETTING], ['value' => $on ? '1' : '0']);
    }

    /** بياناتٌ وهميّة: سجلٌّ تجاريّ ورقمٌ ضريبيّ للمنصّة */
    private function sellerIdentity(): array
    {
        return ['legal_cr' => '1234567', 'billing_vat_number' => 'OM1100009999'];
    }

    private function paper(Invoice $invoice): string
    {
        [$snapshot, $doc] = PlatformPaper::forInvoice($invoice->fresh());

        return PlatformPaper::html($snapshot, $doc);
    }

    /** شركةٌ من طلب تسجيلٍ باتفاقيةٍ موقّعةٍ وفاتورةٍ أولى مدفوعة */
    private function signedCompany(): array
    {
        $r = $this->ready();
        $agreement = UnifiedAgreement::issue($this->currentDoc($r), $this->platform);
        $this->clientSigns($agreement->plainToken)->assertOk();
        $out = SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform);

        return [$out['business']->fresh(), $out['invoice']->fresh(), $agreement->fresh(), $r->fresh()];
    }

    private function twoAddons(Business $shop): array
    {
        // التكاملُ المفصول (واتساب API) لمن اتفاقُه يفصله؛ والشركةُ القائمةُ قبله تشتري ما تعرضه باقتُها
        $second = Agreement::strictIntegrations($shop->fresh())
            ? ['addon' => $this->addon(Catalog::WA_API), 'cycle' => 'monthly', 'unit_price' => 5.0]
            : ['addon' => $this->addon('website'), 'cycle' => 'monthly'];

        return AddonOrders::orderManyFor($shop->fresh(), [['addon' => $this->addon('pos'), 'cycle' => 'monthly'], $second], $this->platform);
    }

    private function sign(PlatformDocument $doc): void
    {
        $this->clientSigns(PlatformDocuments::reissueToken($doc))->assertOk();
    }

    // ─────────────────────────── اللقطةُ المجمَّدة والمحرّكُ الواحد ───────────────────────────

    public function test_a_renewal_invoice_is_drawn_by_the_paper_engine_from_its_own_frozen_snapshot(): void
    {
        [$shop] = $this->shop();
        $invoice = Billing::renew($shop, 'monthly')['invoice']->fresh();

        $this->assertSame('renewal', $invoice->paper['purpose']);
        $this->assertSame(PlatformPaper::VERSION, $invoice->paper['paper']['version']);
        $this->assertSame((float) $invoice->amount, (float) $invoice->paper['quote']['total']);
        $this->assertNotNull(PlatformPaper::forInvoice($invoice), 'تُرسم بمحرّك الورق لا بالقالب القديم');

        $html = $this->paper($invoice);
        $this->assertStringContainsString($invoice->number, $html);
        $this->assertStringContainsString('تجديد اشتراك', $html);
        $this->assertStringStartsWith('%PDF', $this->get(route('super-admin.businesses.final-invoice', [$shop->id, 'invoice' => $invoice->id]))->assertOk()->getContent());
    }

    public function test_what_was_issued_does_not_move_when_prices_design_language_or_the_company_change(): void
    {
        [$shop] = $this->shop();
        $renewal = Billing::renew($shop, 'monthly')['invoice'];
        $addons = $this->twoAddons($shop)['invoice'];
        $before = [$this->paper($renewal), $this->paper($addons)];

        $this->plans['basic']->update(['monthly_price' => 99, 'name' => 'اسمٌ جديدٌ للباقة']);
        $this->addon('pos')->update(['monthly_price' => 77, 'name' => 'اسمٌ جديد']);
        foreach (['platform_invoice_primary' => '#ff0000', 'platform_invoice_footer' => 'تذييلٌ جديد', 'platform_invoice_language' => 'en', 'company' => 'شركةٌ أخرى'] as $k => $v) {
            Setting::updateOrCreate(['business_id' => null, 'key' => $k], ['value' => $v]);
        }
        $shop->update(['name' => 'اسمٌ جديدٌ للشركة', 'phone' => '90000000']);

        $this->assertSame($before, [$this->paper($renewal), $this->paper($addons)], 'ما صدر لا يقرأ الكتالوجَ ولا الإعدادَ ولا ملفَّ الشركة بعد إصداره');
    }

    public function test_an_upgrade_invoice_freezes_the_plan_it_moves_to(): void
    {
        [$shop] = $this->shop();
        $invoice = Billing::upgrade($shop, $this->plans['professional'], 'yearly')['invoice']->fresh();

        $this->assertSame('upgrade', $invoice->paper['purpose']);
        $this->assertSame($this->plans['professional']->name, $invoice->paper['quote']['plan']['name']);
        $this->assertSame('yearly', $invoice->paper['quote']['cycle']);
        $this->assertStringContainsString($this->plans['professional']->name, $this->paper($invoice));
    }

    public function test_an_invoice_issued_while_the_paper_is_english_is_worded_in_english_whoever_issues_it(): void
    {
        Setting::updateOrCreate(['business_id' => null, 'key' => 'platform_invoice_language'], ['value' => 'en']);
        [$shop] = $this->shop();
        app()->setLocale('ar');

        $invoice = Billing::renew($shop, 'monthly')['invoice']->fresh();

        $this->assertSame('en', $invoice->paper['language']);
        $this->assertStringStartsWith('Subscription renewal', $invoice->paper['quote']['lines'][0]['name']);
        $this->assertSame('ar', app()->getLocale(), 'لغةُ الجلسة تُعاد');
    }

    public function test_one_addon_gets_its_own_frozen_invoice_and_several_addons_share_one(): void
    {
        [$shop] = $this->shop();
        $one = AddonOrders::orderFor($shop->fresh(), $this->addon('pos'), 'monthly', 1, $this->platform);
        $single = Invoice::findOrFail($one->invoice_id);
        $this->assertSame('addon', $single->paper['purpose']);
        $this->assertCount(1, $single->paper['quote']['lines']);
        AddonOrders::cancel($one);

        $out = $this->twoAddons($shop);
        $invoice = $out['invoice'];
        $this->assertSame(Billing::KIND_ADDON, $invoice->kind);
        $this->assertCount(2, $invoice->paper['quote']['lines'], 'سطرٌ لكلّ إضافةٍ في فاتورةٍ واحدة');
        $this->assertSame(round(array_sum(array_map(fn ($o) => (float) $o->amount, $out['orders'])), 3), (float) $invoice->amount);
        $this->assertSame([$invoice->id, $invoice->id], array_map(fn ($o) => (int) $o->invoice_id, $out['orders']));

        // سدادٌ واحدٌ يفعّل الاثنتين — ولا شيءَ قبله
        $this->assertSame(0, BusinessAddon::where('business_id', $shop->id)->count());
        Billing::markPaid($invoice);
        $this->assertSame(2, BusinessAddon::where('business_id', $shop->id)->count());
        // وطلبٌ واحدٌ من فاتورةٍ مشتركةٍ لا يُلغى وحدَه
        $again = $this->twoAddonsFor($this->shop('basic', 'b@shop.om')[0]);
        $this->expectException(DomainException::class);
        AddonOrders::cancel($again['orders'][0]);
    }

    private function twoAddonsFor(Business $shop): array
    {
        return $this->twoAddons($shop);
    }

    public function test_a_paid_invoice_is_kept_in_the_company_file_with_its_hash_and_a_failed_keep_can_be_retried(): void
    {
        [$shop] = $this->shop();
        $invoice = Billing::renew($shop, 'monthly')['invoice'];
        $this->assertSame('not_due', SubscriptionFile::archiveState($invoice->fresh()));

        Billing::markPaid($invoice);

        $row = PlatformAttachment::where('business_id', $shop->id)->where('kind', SubscriptionFile::FINAL_INVOICE)->sole();
        $this->assertSame($invoice->number, $row->ref);
        $this->assertSame(hash('sha256', Storage::disk('local')->get($row->path)), $row->sha256);
        $this->assertSame('kept', SubscriptionFile::archiveState($invoice->fresh()));

        // ضاع الملفّ: الحالُ تقول ذلك، وإعادةُ المحاولة تحفظ نسخةً موسومةً بأنّها أُعيد توليدُها
        Storage::disk('local')->delete($row->path);
        $this->assertSame('lost', SubscriptionFile::archiveState($invoice->fresh()));
        $out = $this->postJson(route('super-admin.businesses.archive-invoice', [$shop->id, $invoice->id]))->assertOk()->json();
        $this->assertSame('regenerated', $out['archive']);
        $this->assertSame(2, PlatformAttachment::where('kind', SubscriptionFile::FINAL_INVOICE)->count(), 'الصفُّ القديمُ يبقى شاهدًا');
    }

    public function test_an_invoice_issued_before_the_snapshot_keeps_its_old_template(): void
    {
        [$shop] = $this->shop();
        $old = Billing::issue($shop, 4.9);

        $this->assertNull($old->fresh()->paper);
        $this->assertNull(PlatformPaper::forInvoice($old->fresh()), 'لا لقطةَ: تبقى بقالبها القديم');
        $this->assertNull(PlatformPaper::shareUrl($old->fresh()));
        $this->get('/pdf/platform-invoice/'.$old->number);
        $this->assertStringStartsWith('%PDF', SubscriptionFile::invoicePdf($old->fresh()));
    }

    // ─────────────────────────── الربطُ الصريح ───────────────────────────

    public function test_each_invoice_shows_the_agreement_or_addendum_that_is_really_its_own(): void
    {
        [$shop, $first, $agreement] = $this->signedCompany();
        $bought = $this->twoAddons($shop);
        $addendum = UnifiedAgreement::addendumOf($bought['invoice']);
        $this->sign($addendum);
        Billing::markPaid($bought['invoice']);
        $renewal = Billing::renew($shop->fresh(), 'monthly')['invoice'];
        Billing::markPaid($renewal);

        $this->assertSame($agreement->id, (int) $first->fresh()->agreement_document_id, 'الفاتورةُ الأولى تعرف اتفاقيتَها');
        $this->assertSame($addendum->id, (int) $bought['invoice']->fresh()->agreement_document_id, 'وفاتورةُ الإضافات تعرف ملحقَها');

        $a = SubscriptionFile::linked($first->fresh());
        $this->assertSame([$agreement->id, [], [$addendum->id]], [$a['agreement']->id, $a['own'], array_map(fn ($d) => $d->id, $a['addenda'])]);
        $b = SubscriptionFile::linked($bought['invoice']->fresh());
        $this->assertSame([$agreement->id, [$addendum->id]], [$b['agreement']->id, array_map(fn ($d) => $d->id, $b['own'])]);
        // تجديدٌ بالسعر نفسِه: لا اتفاقيةَ جديدةً تُنسب إليه — ولا تُستعار له اتفاقيةُ غيره
        $c = SubscriptionFile::linked($renewal->fresh());
        $this->assertSame([null, []], [$c['agreement'], $c['own']]);

        $state = $this->getJson(route('super-admin.businesses.send-documents.state', [$shop->id, 'invoice' => $bought['invoice']->id]))->assertOk()->json('file');
        $this->assertSame($bought['invoice']->number, $state['invoice']['number']);
        $this->assertSame($addendum->number, $state['own'][0]['number']);
        $this->assertCount(3, $state['invoices'], 'كلُّ فواتير الشركة تُعرض ليختار المديرُ منها');
        $this->assertSame(['renewal', 'addon', 'first'], array_column($state['invoices'], 'kind'));

        // ملفُّ فاتورة الإضافات: هي واتفاقيتُها الأصليّة وملحقُها — وملفُّ التجديد يُرفض بسببه
        $this->get(route('super-admin.businesses.subscription-file', [$shop->id, 'invoice' => $bought['invoice']->id]))->assertOk();
        $refused = $this->get(route('super-admin.businesses.subscription-file', [$shop->id, 'invoice' => $renewal->id]));
        $refused->assertStatus(422);
        $this->assertStringContainsString('لا اتفاقيةَ موقّعةً ولا ملحقَ مرتبطٌ', $refused->getContent());
    }

    public function test_an_invoice_of_another_company_is_never_reached_through_this_one(): void
    {
        [$mine] = $this->shop();
        [$other] = $this->shop('basic', 'other@shop.om');
        $foreign = Billing::renew($other, 'monthly')['invoice'];

        $this->get(route('super-admin.businesses.final-invoice', [$mine->id, 'invoice' => $foreign->id]))->assertNotFound();
        $this->getJson(route('super-admin.businesses.send-documents.state', [$mine->id, 'invoice' => $foreign->id]))->assertNotFound();
        $this->postJson(route('super-admin.businesses.archive-invoice', [$mine->id, $foreign->id]))->assertNotFound();
        $this->postJson(route('super-admin.businesses.send-documents', $mine->id), ['kinds' => ['invoice'], 'invoice' => $foreign->id])->assertNotFound();
    }

    // ─────────────────────────── الملحقُ التلقائيّ وحارسُ التفعيل ───────────────────────────

    public function test_several_addons_bought_at_once_get_one_addendum_prepared_with_the_invoice(): void
    {
        [$shop, , $agreement] = $this->signedCompany();
        $bought = $this->twoAddons($shop);

        $addendum = PlatformDocument::where('kind', PlatformDocument::KIND_ADDENDUM)->sole();
        $this->assertSame([$agreement->id, $bought['invoice']->id, PlatformDocument::SENT], [(int) $addendum->parent_document_id, (int) $addendum->invoice_id, $addendum->status]);
        $this->assertEqualsCanonicalizing(array_map(fn ($o) => $o->id, $bought['orders']), $addendum->order_ids);
        $titles = array_column($addendum->composed, 'key');
        $this->assertContains('terms:pos', $titles);
        $this->assertContains('terms:'.Catalog::WA_API, $titles);
        $this->assertNotContains('terms:instagram', $titles, 'لا شروطَ لخدمةٍ لم تُشترَ');
        $this->assertNotContains('terms:general', $titles, 'الشروطُ العامّة وُقّعت في الاتفاقية الأصليّة — لا يُعاد طلبُها');

        // وطلبُه ثانيةً يعيد القائمَ نفسَه
        $this->assertSame($addendum->id, UnifiedAgreement::invoiceAddendum($bought['invoice'], $this->platform)->id);
        $this->assertSame(1, PlatformDocument::where('kind', PlatformDocument::KIND_ADDENDUM)->count());
    }

    public function test_with_the_policy_on_new_services_do_not_open_before_the_matching_addendum_is_signed_and_the_invoice_paid(): void
    {
        [$shop] = $this->signedCompany();
        $this->requireSignature();
        $bought = $this->twoAddons($shop);

        try {
            Billing::markPaid($bought['invoice']);
            $this->fail('سُجّل سدادٌ يفعّل خدمةً قبل توقيع ملحقها');
        } catch (DomainException $e) {
            $this->assertStringContainsString('ملحقَ الاتفاقية', $e->getMessage());
        }
        $this->assertSame(Billing::UNPAID, $bought['invoice']->fresh()->status);
        $this->assertSame(0, BusinessAddon::where('business_id', $shop->id)->count());
        Entitlements::flush();
        $this->assertFalse($this->allows($shop, Catalog::POS));

        // والتوقيعُ وحدَه لا يفعّل
        $this->sign(UnifiedAgreement::addendumOf($bought['invoice']));
        $this->assertSame(0, BusinessAddon::where('business_id', $shop->id)->count());

        Billing::markPaid($bought['invoice']);
        $this->assertSame(2, BusinessAddon::where('business_id', $shop->id)->count());
        $this->assertTrue($this->allows($shop, Catalog::POS));
    }

    public function test_with_the_policy_on_a_renewal_at_the_same_price_needs_no_new_signature(): void
    {
        [$shop] = $this->signedCompany();
        $this->requireSignature();

        $first = Billing::renew($shop->fresh(), 'monthly')['invoice'];
        $this->assertFalse(UnifiedAgreement::consentNeeded($first));
        Billing::markPaid($first);
        $this->assertSame(Billing::PAID, $first->fresh()->status);
        $this->assertSame(0, PlatformDocument::where('kind', PlatformDocument::KIND_ADDENDUM)->count(), 'لا ملحقَ لتجديدٍ بالشروط نفسِها');

        // وإضافةٌ تُجدَّد بسعرها: كذلك
        $bought = AddonOrders::orderFor($shop->fresh(), $this->addon('pos'), 'monthly', 1, $this->platform);
        $this->sign(UnifiedAgreement::addendumOf(Invoice::find($bought->invoice_id)));
        Billing::markPaid(Invoice::find($bought->invoice_id));
        $renewal = AddonOrders::renew(BusinessAddon::where('business_id', $shop->id)->sole());
        Billing::markPaid(Invoice::find($renewal->invoice_id));
        $this->assertSame(Billing::PAID, Invoice::find($renewal->invoice_id)->status);
    }

    public function test_with_the_policy_on_a_plan_upgrade_and_a_changed_renewal_price_need_consent(): void
    {
        [$shop] = $this->signedCompany();
        $this->requireSignature();

        $upgrade = Billing::upgrade($shop->fresh(), $this->plans['professional'], 'monthly')['invoice'];
        $this->assertTrue(UnifiedAgreement::consentNeeded($upgrade));
        try {
            Billing::markPaid($upgrade);
            $this->fail('ترقيةٌ سرت بلا موافقة');
        } catch (DomainException) {
        }
        $addendum = UnifiedAgreement::invoiceAddendum($upgrade->fresh(), $this->platform);
        $this->assertSame($upgrade->id, (int) $addendum->invoice_id);
        $this->assertEmpty($addendum->order_ids);
        $this->clientSigns($addendum->plainToken)->assertOk();
        Billing::markPaid($upgrade);
        $this->assertSame($this->plans['professional']->id, (int) $shop->fresh()->plan_id);

        // تجديدٌ بسعرٍ غيرِ سعر الدورة السابقة: تغييرٌ جوهريّ
        $this->plans['professional']->update(['monthly_price' => (float) $this->plans['professional']->monthly_price + 5]);
        $renewal = Billing::renew($shop->fresh(), 'monthly')['invoice'];
        $this->assertTrue(UnifiedAgreement::consentNeeded($renewal));
        $this->expectException(DomainException::class);
        Billing::markPaid($renewal);
    }

    public function test_with_the_policy_off_nothing_new_is_asked_of_an_existing_company(): void
    {
        [$shop] = $this->shop();
        $bought = $this->twoAddons($shop);

        $this->assertSame(0, PlatformDocument::count(), 'شركةٌ قائمةٌ بلا اتفاقيةٍ والشرطُ مطفأ: لا ملحقَ يُفرض');
        Billing::markPaid($bought['invoice']);
        $this->assertSame(2, BusinessAddon::where('business_id', $shop->id)->count());
        Billing::markPaid(Billing::upgrade($shop->fresh(), $this->plans['professional'], 'monthly')['invoice']);
        $this->assertSame($this->plans['professional']->id, (int) $shop->fresh()->plan_id);
    }

    public function test_an_addendum_dies_when_its_offer_changes_before_signing_and_a_new_one_is_issued(): void
    {
        [$shop] = $this->signedCompany();
        $order = AddonOrders::orderFor($shop->fresh(), $this->addon('pos'), 'monthly', 1, $this->platform);
        $old = UnifiedAgreement::addendumOf(Invoice::find($order->invoice_id));
        $token = PlatformDocuments::reissueToken($old);

        // السعرُ تغيّر: يُلغى الطلبُ وفاتورتُه ويُصدَر غيرُه
        AddonOrders::cancel($order, 'تغيّر السعر');
        $this->assertSame(PlatformDocument::CANCELLED, $old->fresh()->status);
        $this->assertNotSame(200, $this->clientSigns($token)->status(), 'رابطُ ملحقٍ أُلغي لا يُوقَّع');

        $again = AddonOrders::orderFor($shop->fresh(), $this->addon('pos'), 'monthly', 1, $this->platform, 3.0, 'سعرٌ خاصّ متّفق عليه');
        $new = UnifiedAgreement::addendumOf(Invoice::find($again->invoice_id));
        $this->assertNotSame($old->id, $new->id);
        $this->assertSame('3.000', (string) $new->amount);
    }

    public function test_special_terms_that_are_missing_or_unapproved_block_the_binding_document_and_say_why(): void
    {
        [$shop] = $this->signedCompany();
        // شروطُ نقطة البيع تعود مسوّدةً، وقالبُ واتساب API يُحذف
        PlatformDocumentTemplate::serviceTerms()->where('service_code', 'pos')->update(['legal_status' => PlatformDocumentTemplate::LEGAL_DRAFT]);
        PlatformDocumentTemplate::serviceTerms()->where('service_code', Catalog::WA_API)->delete();
        $this->requireSignature();

        $bought = $this->twoAddons($shop);
        $this->assertNull(UnifiedAgreement::addendumOf($bought['invoice']), 'لا ملحقَ ملزمًا من شروطٍ غيرِ معتمدة');
        $blockers = implode(' | ', UnifiedAgreement::invoiceAddendumBlockers($bought['invoice']));
        $this->assertStringContainsString('غير معتمدةٍ قانونيًّا', $blockers);
        $this->assertStringContainsString('تلزمها شروطٌ خاصّة ولا قالبَ', $blockers, 'قالبٌ محذوفٌ لخدمةٍ لازمةِ الشروط يمنع — لا يُسقَط بصمت');

        $pending = $this->getJson(route('super-admin.businesses.send-documents.state', [$shop->id, 'invoice' => $bought['invoice']->id]))->json('file.pending_addendum');
        $this->assertSame('none', $pending['status']);
        $this->assertNotEmpty($pending['blockers']);

        $this->expectException(DomainException::class);
        Billing::markPaid($bought['invoice']);
    }

    public function test_a_service_without_special_terms_is_covered_by_the_general_terms_alone(): void
    {
        $this->assertTrue(UnifiedAgreement::needsSpecialTerms('pos'));
        $this->assertTrue(UnifiedAgreement::needsSpecialTerms(Catalog::INSTAGRAM));
        $this->assertFalse(UnifiedAgreement::needsSpecialTerms('loyalty'));
        $this->assertSame(['general'], UnifiedAgreement::services(['quote' => ['features' => [['key' => 'loyalty'], ['key' => 'marketing_tools']], 'lines' => []]]));
        // وبندٌ ماليٌّ مخصّصٌ باسم خدمةٍ لا يجرّ شروطَها ولا يفتحها
        $this->assertSame(['general'], UnifiedAgreement::services(['quote' => ['features' => [], 'lines' => [['type' => 'custom', 'name' => 'نقطة البيع', 'code' => 'custom:1']]]]));
    }

    // ─────────────────────────── الإرسال ───────────────────────────

    private function window(Business $shop, bool $open = true): CrmLead
    {
        return CrmLead::create([
            'name' => 'عميلٌ قائم', 'phone' => InvoiceSends::phone($shop), 'phone_raw' => $shop->phone,
            'whatsapp_window_at' => $open ? now() : now()->subDays(3),
        ]);
    }

    public function test_an_old_companys_chosen_invoice_and_its_final_link_leave_inside_the_window_with_no_template(): void
    {
        $this->salesLine();
        Http::fake([
            '*/media' => Http::response(['id' => 'MEDIA-1']),
            '*/messages' => Http::sequence()->push(['messages' => [['id' => 'wamid.1']]])->push(['messages' => [['id' => 'wamid.2']]]),
        ]);
        [$shop] = $this->shop();
        $this->window($shop);
        Billing::markPaid(Billing::renew($shop, 'monthly')['invoice']);
        $second = Billing::renew($shop->fresh(), 'yearly')['invoice'];
        Billing::markPaid($second);
        Http::assertNothingSent();

        $out = $this->postJson(route('super-admin.businesses.send-documents', $shop->id), ['kinds' => ['invoice', 'link'], 'invoice' => $second->id])->assertOk()->json();

        $this->assertSame(['queued', 'queued'], array_column($out['made'], 'state'));
        $this->assertSame([$second->id, $second->id], PlatformInvoiceSend::orderBy('id')->pluck('invoice_id')->map(fn ($i) => (int) $i)->all());
        $this->assertSame(0, SignupRequestSend::count());
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/messages') && ($r['type'] ?? null) === 'document' && $r['document']['filename'] === 'invoice-'.$second->number.'.pdf');
        $link = PlatformPaper::shareUrl($second->fresh());
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/messages') && ($r['type'] ?? null) === 'text' && str_contains($r['text']['body'], $link) && ! str_contains($r['text']['body'], '/q/'));
        Http::assertNotSent(fn ($r) => str_contains($r->url(), 'message_templates') || ($r['type'] ?? null) === 'template');
        $this->assertSame($link, $out['link_url']);

        InvoiceSends::applyStatus(['id' => 'wamid.1', 'status' => 'delivered']);
        $this->assertSame('delivered', PlatformInvoiceSend::where('provider_message_id', 'wamid.1')->value('status'));
    }

    public function test_outside_the_window_nothing_leaves_and_manual_sharing_is_not_written_as_sent(): void
    {
        $this->salesLine();
        Http::fake();
        [$shop] = $this->shop();
        $this->window($shop, open: false);
        $invoice = Billing::renew($shop, 'monthly')['invoice'];
        Billing::markPaid($invoice);

        $state = $this->getJson(route('super-admin.businesses.send-documents.state', [$shop->id, 'invoice' => $invoice->id]))->assertOk()->json();
        $this->assertFalse($state['window_open']);
        $this->assertStringContainsString('نافذة محادثة واتساب', $state['blocked']['link']);
        $this->assertTrue($state['has']['invoice'] && $state['has']['link'], 'الملفُّ والرابطُ متاحان للمشاركة اليدويّة');
        $this->assertFalse($state['has']['contract']);
        $this->assertStringContainsString('/pi/', $state['link_url']);
        $this->assertStringStartsWith('https://wa.me/', $state['chat_url']);

        $out = $this->postJson(route('super-admin.businesses.send-documents', $shop->id), ['kinds' => ['invoice'], 'invoice' => $invoice->id])->assertOk()->json();
        $this->assertSame('unavailable', $out['made'][0]['state']);
        Http::assertNothingSent();
        $this->assertSame(0, PlatformInvoiceSend::whereIn('status', ['queued', 'sent', 'delivered', 'read'])->count());
    }

    public function test_the_secure_link_shows_the_final_paid_invoice_itself_and_dies_with_a_cancelled_invoice(): void
    {
        [$shop] = $this->shop();
        $invoice = Billing::renew($shop, 'monthly')['invoice'];
        $this->assertNull(PlatformPaper::shareUrl($invoice->fresh()), 'رابطُ الفاتورة النهائيّة قبل السداد');
        $this->assertNull($invoice->fresh()->share_token_hash, 'كُتب رمزٌ لفاتورةٍ لم تُسدَّد');

        Billing::markPaid($invoice);
        $url = PlatformPaper::shareUrl($invoice->fresh());
        $this->assertSame($url, PlatformPaper::shareUrl($invoice->fresh()), 'الرابطُ نفسُه في كلّ مرّة');
        $this->assertStringNotContainsString($invoice->number, $url);

        auth()->forgetGuards();
        $page = $this->get($url)->assertOk();
        $page->assertHeader('X-Robots-Tag', 'noindex, nofollow');
        $this->assertStringContainsString($invoice->number, $page->getContent());
        $this->assertStringStartsWith('%PDF', $this->get($url.'/pdf')->assertOk()->getContent());
        $this->get(route('platform-invoice.show', str_repeat('a', 48)))->assertNotFound();

        Invoice::whereKey($invoice->id)->update(['status' => Billing::CANCELLED]);
        $this->get($url)->assertNotFound();
        $this->get($url.'/pdf')->assertNotFound();
    }

    // ─────────────────────────── الإرسالُ لما بعد السداد ───────────────────────────

    public function test_nothing_is_sent_to_the_customer_about_an_unpaid_invoice_by_the_server_the_screen_or_the_job(): void
    {
        $this->salesLine();
        Http::fake(['*/media' => Http::response(['id' => 'M']), '*/messages' => Http::response(['messages' => [['id' => 'wamid.U']]])]);
        [$shop] = $this->shop();
        $this->window($shop);
        $invoice = Billing::renew($shop, 'monthly')['invoice'];

        // الشاشة: الزرُّ مغلق وكلُّ نوعٍ يقول السبب، والتحميلُ اليدويّ باقٍ
        $state = $this->getJson(route('super-admin.businesses.send-documents.state', [$shop->id, 'invoice' => $invoice->id]))->assertOk()->json();
        $this->assertFalse($state['paid']);
        foreach (InvoiceSends::KINDS as $kind) {
            $this->assertStringContainsString('لم تُسدَّد بعد', (string) $state['blocked'][$kind], $kind);
        }
        $this->assertNull($state['link_url']);
        $this->assertSame('unavailable', $state['link']['state']);
        $this->assertStringStartsWith('%PDF', $this->get($state['file']['invoice']['url'])->assertOk()->getContent(), 'المعاينةُ والتحميلُ قبل السداد');

        // الخادم: الطلبُ يُكتب «غير متاح» ولا مهمّةَ تُصفّ
        $out = $this->postJson(route('super-admin.businesses.send-documents', $shop->id), ['kinds' => ['invoice', 'link'], 'invoice' => $invoice->id])->assertOk()->json();
        $this->assertSame(['unavailable', 'unavailable'], array_column($out['made'], 'state'));
        Http::assertNothingSent();

        // المهمّة: صفٌّ صُفَّ والفاتورةُ مدفوعةٌ ثمّ لم تعد كذلك قبل أن تعمل — لا يخرج شيء
        $row = PlatformInvoiceSend::create([
            'business_id' => $shop->id, 'invoice_id' => $invoice->id, 'kind' => InvoiceSends::INVOICE, 'language' => 'ar',
            'phone' => InvoiceSends::phone($shop), 'status' => 'queued',
        ]);
        $this->assertFalse(InvoiceSends::deliver($row)['ok']);
        $this->assertSame('unavailable', $row->fresh()->status);
        $this->assertStringContainsString('لم تُسدَّد بعد', (string) $row->fresh()->error);
        Http::assertNothingSent();

        // وبعد تأكيد السداد يخرج
        Billing::markPaid($invoice);
        $paid = $this->postJson(route('super-admin.businesses.send-documents', $shop->id), ['kinds' => ['invoice'], 'invoice' => $invoice->id])->assertOk()->json();
        $this->assertSame('queued', collect($paid['made'])->last()['state']);
        $this->assertTrue($paid['paid']);
    }

    // ─────────────────────────── لا فاتورةَ جديدةً بلا لقطة ───────────────────────────

    public function test_a_new_invoice_is_issued_with_its_snapshot_or_not_at_all_and_a_retry_makes_one_invoice(): void
    {
        [$shop] = $this->shop();
        $fail = true;
        Invoice::saving(function (Invoice $i) use (&$fail) {
            if ($fail && $i->isDirty('paper')) {
                throw new RuntimeException('disk full');
            }
        });

        try {
            Billing::renew($shop, 'monthly');
            $this->fail('فاتورةٌ صدرت بلا لقطة');
        } catch (DomainException $e) {
            $this->assertStringContainsString('تعذّر تثبيتُ بيانات الفاتورة', $e->getMessage());
        }
        $this->assertSame(0, Invoice::where('business_id', $shop->id)->count(), 'بقيت فاتورةٌ يتيمة');
        $this->assertSame(0, Subscription::where('business_id', $shop->id)->whereNotNull('invoice_id')->where('status', Billing::SUB_PENDING)->count());
        try {
            AddonOrders::orderManyFor($shop->fresh(), [['addon' => $this->addon('pos'), 'cycle' => 'monthly']], $this->platform);
            $this->fail('فاتورةُ إضافةٍ صدرت بلا لقطة');
        } catch (DomainException) {
        }
        $this->assertSame(0, Invoice::where('business_id', $shop->id)->count());

        // إعادةُ المحاولة: فاتورةٌ واحدةٌ بالمبلغ نفسِه وبلقطتها — ولا رقمَ أُحرق
        $fail = false;
        $next = Billing::nextNumber();
        $invoice = Billing::renew($shop->fresh(), 'monthly')['invoice']->fresh();
        $this->assertSame(1, Invoice::where('business_id', $shop->id)->count());
        $this->assertSame($next, $invoice->number);
        $this->assertNotNull($invoice->paper);
        $lines = $invoice->paper['quote']['lines'];
        $this->assertEqualsWithDelta((float) $invoice->amount, array_sum(array_column($lines, 'total')), 0.0005, 'البنودُ لا تساوي الإجمالي');
        $this->assertEqualsWithDelta((float) $invoice->amount, (float) $invoice->paper['quote']['total'], 0.0005);
    }

    public function test_lines_that_do_not_add_up_to_the_invoice_are_refused_and_an_old_invoice_is_left_alone(): void
    {
        [$shop] = $this->shop();
        $old = Billing::issue($shop, 12.345);
        $before = $old->fresh()->getAttributes();

        try {
            PlatformPaper::freeze($old, 'renewal', [['name' => 'بندٌ ناقص', 'unit' => 12.0]]);
            $this->fail('جُمّدت ورقةٌ تخالف مبلغَ فاتورتها');
        } catch (DomainException $e) {
            $this->assertStringContainsString('لا تساوي مبلغَها', $e->getMessage());
        }
        try {
            PlatformPaper::freeze($old, 'renewal', []);
            $this->fail('جُمّدت ورقةٌ بلا بنود');
        } catch (DomainException) {
        }
        $this->assertSame($before, $old->fresh()->getAttributes(), 'مُسّت فاتورةٌ قائمة');
        $this->assertNull(PlatformPaper::forInvoice($old->fresh()), 'الفاتورةُ القديمةُ تبقى على قالبها');
    }

    // ─────────────────────────── حمايةُ رابط الفاتورة ───────────────────────────

    public function test_the_platform_admin_revokes_and_reissues_an_invoice_link_and_the_old_one_dies_while_the_invoice_stays(): void
    {
        [$shop] = $this->shop();
        $invoice = Billing::renew($shop, 'monthly')['invoice'];
        Billing::markPaid($invoice);
        $first = PlatformPaper::shareUrl($invoice->fresh());
        $paper = $invoice->fresh()->paper;
        $kept = PlatformAttachment::where('business_id', $shop->id)->orderBy('id')->get(['id', 'sha256', 'path'])->toArray();
        $this->assertNotSame([], $kept, 'أصلُ الفاتورة المدفوعة لم يُحفظ');

        // الإلغاء: الرابطُ لا يفتح، ولا يُنشأ غيرُه وحدَه، والإرسالُ به ممنوع
        $state = $this->postJson(route('super-admin.businesses.invoice-link.revoke', [$shop->id, $invoice->id]))->assertOk()->json();
        $this->assertSame('revoked', $state['link']['state']);
        $this->assertNull($state['link_url']);
        $this->assertStringContainsString('ملغى', (string) $state['blocked']['link']);
        $this->assertNull(PlatformPaper::shareUrl($invoice->fresh()), 'عاد الرابطُ الملغى وحدَه');
        $this->assertNull($invoice->fresh()->share_token_hash);

        // إعادةُ الإصدار: رابطٌ آخر بعمرٍ جديد، والسابقُ ميّت
        $again = $this->postJson(route('super-admin.businesses.invoice-link.reissue', [$shop->id, $invoice->id]), ['days' => 7])->assertOk()->json();
        $second = $again['link_url'];
        $this->assertSame('active', $again['link']['state']);
        $this->assertSame(now()->addDays(7)->toDateString(), $again['link']['expires_at']);
        $this->assertNotSame($first, $second);
        // وإعادةُ إصدارٍ فوق رابطٍ حيّ تُبطله كذلك
        $third = $this->postJson(route('super-admin.businesses.invoice-link.reissue', [$shop->id, $invoice->id]))->assertOk()->json('link_url');
        $this->assertSame(now()->addDays(PlatformPaper::LINK_DAYS_DEFAULT)->toDateString(), $invoice->fresh()->share_expires_at->toDateString());

        // الفاتورةُ نفسُها وأصلُها وبصمتُه كما كانت
        $this->assertSame($paper, $invoice->fresh()->paper);
        $this->assertSame($kept, PlatformAttachment::where('business_id', $shop->id)->orderBy('id')->get(['id', 'sha256', 'path'])->toArray());

        auth()->forgetGuards();
        $this->get($first)->assertNotFound();
        $this->get($first.'/pdf')->assertNotFound();
        $this->get($second)->assertNotFound();
        $this->get($third)->assertOk();
    }

    public function test_an_invoice_link_expires_by_the_platform_setting_and_is_reissued_not_revived(): void
    {
        Setting::updateOrCreate(['business_id' => null, 'key' => PlatformPaper::LINK_DAYS_SETTING], ['value' => '3']);
        [$shop] = $this->shop();
        $invoice = Billing::renew($shop, 'monthly')['invoice'];
        Billing::markPaid($invoice);
        $url = PlatformPaper::shareUrl($invoice->fresh());
        $this->assertSame(now()->addDays(3)->toDateString(), $invoice->fresh()->share_expires_at->toDateString());
        $this->get($url)->assertOk();

        $this->travel(4)->days();
        $this->assertSame('expired', PlatformPaper::shareState($invoice->fresh()));
        $this->assertNull(PlatformPaper::shareUrl($invoice->fresh()));
        $this->assertStringContainsString('انتهت صلاحيّةُ', (string) InvoiceSends::contentBlocker($invoice->fresh(), InvoiceSends::LINK));
        $this->get($url)->assertNotFound();
        $this->get($url.'/pdf')->assertNotFound();

        $new = PlatformPaper::reissueShare($invoice->fresh());
        $this->assertNotSame($url, $new);
        $this->get($new)->assertOk();
        $this->get($url)->assertNotFound();
    }

    public function test_an_invoice_link_never_opens_or_changes_another_companys_invoice(): void
    {
        [$mine] = $this->shop();
        [$other] = $this->shop('basic', 'other-link@shop.om');
        $a = Billing::renew($mine, 'monthly')['invoice'];
        $b = Billing::renew($other, 'monthly')['invoice'];
        Billing::markPaid($a);
        Billing::markPaid($b);
        $urlA = PlatformPaper::shareUrl($a->fresh());
        $urlB = PlatformPaper::shareUrl($b->fresh());

        // فاتورةُ شركةٍ أخرى لا تُلغى ولا يُعاد إصدارُ رابطها من ملفّ هذه
        $this->postJson(route('super-admin.businesses.invoice-link.revoke', [$mine->id, $b->id]))->assertNotFound();
        $this->postJson(route('super-admin.businesses.invoice-link.reissue', [$mine->id, $b->id]))->assertNotFound();
        $this->assertNotNull($b->fresh()->share_token_hash);

        // ورابطُ هذه يفتح فاتورتَها وحدَها — وإلغاؤه لا يمسّ رابطَ الأخرى
        $this->assertStringContainsString($a->number, $this->get($urlA)->assertOk()->getContent());
        $this->assertStringNotContainsString($b->number, $this->get($urlA)->getContent());
        PlatformPaper::revokeShare($a->fresh());
        $this->get($urlA)->assertNotFound();
        $this->assertStringContainsString($b->number, $this->get($urlB)->assertOk()->getContent());

        // وغيرُ مدير المنصّة لا يبلغ البابين
        $this->actingAs(User::factory()->create(['business_id' => $mine->id, 'role' => 'owner']));
        $this->postJson(route('super-admin.businesses.invoice-link.reissue', [$mine->id, $a->id]))->assertForbidden();
        $this->assertNull($a->fresh()->share_token_hash);
    }

    public function test_the_commercial_registration_and_tax_number_print_on_a_new_invoice_once_they_are_set(): void
    {
        [$shop] = $this->shop();
        $bare = $this->paper(Billing::renew($shop, 'monthly')['invoice']);
        $this->assertStringNotContainsString('1234567', $bare);

        [$other] = $this->shop('basic', 'cr-vat@shop.om');
        foreach ($this->sellerIdentity() as $key => $value) {
            Setting::updateOrCreate(['business_id' => null, 'key' => $key], ['value' => $value]);
        }
        $html = $this->paper(Billing::renew($other, 'monthly')['invoice']);
        $this->assertStringContainsString('1234567', $html, 'السجلُّ التجاريّ');
        $this->assertStringContainsString('OM1100009999', $html, 'الرقمُ الضريبيّ');
        // وما صدر قبل ضبطهما لا يتغيّر
        $this->assertStringNotContainsString('1234567', $this->paper(Invoice::where('business_id', $shop->id)->firstOrFail()));
    }

    public function test_after_the_company_exists_the_signup_link_send_carries_the_final_invoice_link(): void
    {
        $this->salesLine();
        Http::fake(['*/messages' => Http::response(['messages' => [['id' => 'wamid.L']]])]);
        [, $first, , $r] = $this->signedCompany();
        CrmLead::whereKey($r->crm_lead_id)->update(['whatsapp_window_at' => now()]);

        $this->postJson(route('super-admin.signup-requests.send', $r->id), ['kind' => 'link'])->assertOk();

        $final = PlatformPaper::shareUrl($first->fresh());
        Http::assertSent(fn ($req) => str_ends_with($req->url(), '/messages') && str_contains($req['text']['body'] ?? '', $final));
        Http::assertNotSent(fn ($req) => str_contains($req['text']['body'] ?? '', '/q/'));
    }

    public function test_nothing_touches_a_merchants_books_or_other_companies(): void
    {
        [$shop] = $this->shop();
        [$other] = $this->shop('basic', 'other@shop.om');
        $counts = fn () => array_map(fn ($t) => \DB::table($t)->count(), ['customer_invoices', 'orders', 'journal_entries', 'branch_stocks']);
        $before = $counts();

        Billing::markPaid(Billing::renew($shop, 'monthly')['invoice']);
        Billing::markPaid($this->twoAddons($shop)['invoice']);

        $this->assertSame($before, $counts(), 'فاتورةُ المنصّة لا تكتب فاتورةَ عميلٍ ولا قيدًا ولا حركةَ مخزون');
        $this->assertSame(0, Invoice::where('business_id', $other->id)->count());
        $this->assertSame(0, PlatformAttachment::where('business_id', $other->id)->count());
        $this->assertSame(0, Subscription::where('business_id', $other->id)->where('status', Billing::SUB_PENDING)->count());
    }

    /**
     * قرارُ المالك: سجلُّ الإرسال سجلُّ المنصّة — خارجَ نسخة التاجر المنفردة، وداخلَ النسخة الكاملة.
     *
     * والنسخةُ الكاملة `pg_dump` للقاعدة كلِّها بلا استثناء جدول، وأرشيفُ الملفّات يحمل `storage/app/private`
     * (أصولُ الفواتير والاتفاقياتُ الموقّعة والتواقيع). فمن استثنى جدولًا من النسخة الكاملة أو أخرج المجلّدَ
     * من الأرشيف أسقط هذا الحارس.
     */
    public function test_the_send_log_stays_out_of_a_merchants_own_backup_and_inside_the_whole_platform_backup(): void
    {
        $this->assertArrayHasKey('platform_invoice_sends', TenantTables::NOT_MINE);
        $this->assertNotContains('platform_invoice_sends', TenantTables::all());

        $dump = (string) file_get_contents(base_path('ops/backup/abaad-backup.sh'));
        $this->assertStringContainsString('pg_dump -Fc --no-password "$DB"', $dump);
        $this->assertDoesNotMatchRegularExpression('/--exclude-table|--exclude-schema|\s-T\s|--schema-only|--table[ =]/', $dump);

        $files = (string) file_get_contents(base_path('ops/backup/abaad-backup'));
        $this->assertStringContainsString('storage/app/public storage/app/private .env', $files);
        $this->assertSame(1, preg_match_all('/--exclude=(\S+)/', $files, $m), 'أرشيفُ الملفّات يستثني مجلّدَ النسخ وحده');
        $this->assertSame('storage/app/private/backups', $m[1][0]);

        // وما يحفظه الأرشيف هو حيث تُكتب أصولُ الفواتير والاتفاقياتُ الموقّعة.
        $this->assertSame(storage_path('app/private'), config('filesystems.disks.local.root'));
    }
}
