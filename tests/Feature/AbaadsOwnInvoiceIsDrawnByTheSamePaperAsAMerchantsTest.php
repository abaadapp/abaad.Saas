<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Invoice;
use App\Models\Setting;
use App\Models\SignupRequestDocument;
use App\Models\User;
use App\Support\Addons\IntegrationAddons;
use App\Support\Billing;
use App\Support\Document\Pdf\Driver;
use App\Support\Pdf;
use App\Support\Platform\PlatformInvoiceDesign;
use App\Support\PlatformBilling;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupRequests;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;

/**
 * وثائقُ اشتراك أبعاد (المبدئيّة والفاتورة الرسميّة) تُرسم بورقة فاتورة التاجر نفسِها — لا بقالبٍ قديمٍ موازٍ.
 *
 * وتصميمُها مجمَّدٌ مع كلّ وثيقة: تغييرُه لا يمسّ ما صدر، ولا يلمس بيانَ تاجرٍ ولا يكتب فاتورةَ عميلٍ ولا دفترًا.
 * بياناتٌ وهميّةٌ كلُّها.
 */
class AbaadsOwnInvoiceIsDrawnByTheSamePaperAsAMerchantsTest extends TestCase
{
    use RefreshDatabase;
    use SignupRequestFixtures;

    private const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Storage::fake('local');
        $this->seedPlans();
        IntegrationAddons::seed();
        $this->launch();
        $this->platformIdentity();
    }

    private function setPlatform(string $key, string $value): void
    {
        Setting::updateOrCreate(['business_id' => null, 'key' => $key], ['value' => $value]);
    }

    private function platformIdentity(): void
    {
        foreach ([
            'legal_name' => 'مشاريع الذهلي الجديدة', 'legal_cr' => '1234567', 'legal_address' => 'مسقط — الخوير', 'phone' => '+968 2400 0000',
            'official_email' => 'billing@abaad.example', 'billing_vat_number' => 'OM1100000001',
            'billing_bank_name' => 'بنك الاختبار', 'billing_bank_account_name' => 'مشاريع الذهلي', 'billing_bank_account_number' => '0011223344',
            'billing_bank_iban' => 'OM810000000011223344', 'invoice_payment_methods' => 'تحويل بنكي أو دفع إلكتروني',
            PlatformBillingKeys::LOGO => self::PNG,
        ] as $k => $v) {
            $this->setPlatform($k, $v);
        }
    }

    /** يصدر وثيقةً مبدئيّةً بإضافةٍ مدفوعة وملاحظاتٍ للعميل */
    private function issueOne(string $name = 'زهور الندى'): SignupRequestDocument
    {
        $r = $this->draft([
            'business' => ['name' => $name], 'owner' => ['phone' => '9123 4'.random_int(100, 999)],
            'addons' => [['addon_id' => $this->addon('website')->id]],
            'document' => ['public_notes' => 'ملاحظة للعميل: التسليم خلال يومين'],
        ]);
        SignupDocuments::issue($r, $this->platform);

        return $r->fresh()->currentDocument();
    }

    private function capture(callable $fn): string
    {
        $fake = new class implements Driver
        {
            public string $html = '';

            public function sheet(string $html, string $name, array $preset, bool $landscape = false, ?string $runningHeader = null, ?string $context = null): Response
            {
                $this->html = $html;

                return response('%PDF-fake', 200, ['Content-Type' => 'application/pdf']);
            }

            public function strip(string $html, string $name, int $widthMm): Response
            {
                return response('%PDF-fake');
            }

            public function stripHeight(string $html, int $widthMm): float
            {
                return 1.0;
            }
        };
        $was = Pdf::swap($fake);
        try {
            $fn();
        } finally {
            Pdf::swap($was);
        }

        return $fake->html;
    }

    public function test_a_a_preliminary_document_is_drawn_by_the_merchant_layout_with_every_required_field(): void
    {
        $this->setPlatform('platform_vat_rate', '5');
        $doc = $this->issueOne();
        $html = SignupDocuments::html($doc);

        // هيكلُ فاتورة التاجر نفسُه: الخيطُ ومنطقةُ الخاتمة والفاصل
        $this->assertStringContainsString('class="brandrule"', $html);
        $this->assertStringContainsString('closezone', $html);
        $this->assertStringContainsString('class="paper"', $html);
        $this->assertStringNotContainsString('pill ', $html, 'لا بقايا القالب القديم');

        foreach ([
            'data:image/png;base64,iVBOR',      // الشعار
            'مشاريع الذهلي الجديدة', '1234567', 'OM1100000001', 'مسقط — الخوير', // المُصدِر
            'زهور الندى',                       // العميل
            $doc->number, now()->toDateString(), (string) $doc->snapshot['valid_until'],
            'OMR', 'الباقة', 'شهريًّا',
            'ملاحظة للعميل: التسليم خلال يومين',
            'تحويل بنكي أو دفع إلكتروني', 'بنك الاختبار', '0011223344', 'OM810000000011223344',
            // المرجعُ كاملًا في مجموعاتٍ من تسعة: كلمةٌ واحدةٌ طويلةٌ توسّع عمودَها فتركب على عمود البائع
            implode(' ', str_split($doc->request->ref, 9)),
            'وليس فاتورةً ضريبية',              // ليست فاتورة ضريبيّة ولا إيرادًا
        ] as $needle) {
            $this->assertStringContainsString($needle, $html, "غابت: {$needle}");
        }

        $q = $doc->snapshot['quote'];
        foreach ($q['lines'] as $line) {
            if ($line['type'] !== 'discount') {
                $this->assertStringContainsString($line['name'], $html);
            }
        }
        $this->assertStringContainsString(number_format((float) $q['total'], 3), $html);
        $this->assertStringContainsString(number_format((float) $q['renewal'], 3), $html, 'مبلغ التجديد');
        $this->assertStringContainsString('الضريبة', $html);
        $this->assertDoesNotMatchRegularExpression('/[٠-٩]/u', $html);
    }

    public function test_b_the_preview_the_archive_and_the_public_link_are_one_paper(): void
    {
        $r = $this->draft(['addons' => [['addon_id' => $this->addon('website')->id]]]);

        $preview = $this->actingAs($this->platform)
            ->postJson(route('super-admin.signup-requests.preview-paper'), ['payload' => $r->payload, 'request_id' => $r->id])
            ->assertOk()->assertJsonStructure(['html', 'totals', 'size'])->json();

        SignupDocuments::issue($r, $this->platform);
        $doc = $r->fresh()->currentDocument();

        $this->assertSame('archived', $doc->pdf_status, 'ملفٌّ حقيقيّ كُتب بالمحرّك');
        $this->assertSame(SignupDocuments::html($doc), $preview['html'], 'المعاينةُ هي الورقةُ التي تصدر');
        $this->assertSame('A4', $preview['size']);
        $this->assertEquals((float) $doc->total, (float) $preview['totals']['total']);

        $archived = $this->capture(fn () => SignupDocuments::render($doc));
        $this->assertSame($preview['html'], $archived, 'ما يُرسم للـPDF هو ما عُرض');

        auth()->forgetGuards();
        $public = $this->get(SignupDocuments::url($doc))->assertOk()->getContent();
        $this->assertSame($preview['html'], $public);
    }

    public function test_c_a_later_design_change_never_moves_an_issued_document_but_a_new_one_takes_it(): void
    {
        $doc = $this->issueOne('الأولى');
        $before = SignupDocuments::html($doc);

        PlatformInvoiceDesign::save([
            'display_name' => 'أبعاد الجديدة', 'language' => 'en', 'primary' => '#aa0000', 'accent' => '#00aa00',
            'header' => 'ترويسة جديدة', 'footer' => 'تذييل جديد', 'font_scale' => 'كبير', 'show_logo' => false,
        ]);
        $this->setPlatform('billing_logo', 'data:image/png;base64,AAAA');
        $this->setPlatform('legal_name', 'اسم آخر');

        $this->assertSame($before, SignupDocuments::html($doc->fresh()));
        $this->assertSame($before, $this->capture(fn () => SignupDocuments::render($doc->fresh())));

        $new = $this->issueOne('الثانية');
        $html = SignupDocuments::html($new);
        $this->assertStringContainsString('أبعاد الجديدة', $html);
        $this->assertStringContainsString('#aa0000', $html);
        $this->assertStringNotContainsString('data:image/png;base64,iVBOR', $html, 'الشعارُ أُطفئ');
        $this->assertNotSame($before, $html);
        $this->assertSame('en', $new->snapshot['language']);
    }

    public function test_d_an_old_snapshot_without_paper_keeps_its_legacy_blade_and_row(): void
    {
        $doc = $this->issueOne();
        $snap = $doc->snapshot;
        unset($snap['paper']);
        DB::table('signup_request_documents')->where('id', $doc->id)->update(['snapshot' => json_encode($snap, JSON_UNESCAPED_UNICODE)]);
        $old = SignupRequestDocument::find($doc->id);
        $row = DB::table('signup_request_documents')->where('id', $doc->id)->first();

        $html = SignupDocuments::html($old);

        $this->assertStringNotContainsString('class="brandrule"', $html);
        $this->assertStringContainsString('هذا عرض اشتراكٍ مبدئيّ صادرٌ عن أبعاد', $html);
        $this->assertEquals($row, DB::table('signup_request_documents')->where('id', $doc->id)->first(), 'الصفّ لم يُمسّ');

        // وإعادةُ الأرشفة لا تُعيد رسمَ ما أُرشف
        $this->assertSame($doc->pdf_status, $old->fresh()->pdf_status);
    }

    public function test_e_the_final_invoice_shows_paid_and_remaining_and_the_request_ref(): void
    {
        $r = $this->ready(['addons' => [['addon_id' => $this->addon('website')->id]]]);
        $business = SignupRequests::create($r->fresh(), 'finalone', 'Pa55word!x', $this->platform)['business'];
        $invoice = Invoice::where('business_id', $business->id)->sole();
        $this->assertSame(Billing::PAID, $invoice->status);

        $res = $this->actingAs($this->platform)->getJson(route('super-admin.invoices.paper', $invoice->number))->assertOk();
        $html = $res->json('html');
        $this->assertSame('A4', $res->json('size'));
        $this->assertStringContainsString('class="brandrule"', $html);
        $this->assertStringContainsString($invoice->number, $html);
        $this->assertStringContainsString(implode(' ', str_split($r->ref, 9)), $html);
        $this->assertStringContainsString('مدفوع', $html);
        $this->assertStringContainsString('0.000', $html, 'الباقي صفر');

        $invoice->update(['status' => Billing::UNPAID]);
        $unpaid = $this->actingAs($this->platform)->getJson(route('super-admin.invoices.paper', $invoice->number))->json('html');
        $this->assertStringContainsString('الرصيد المستحق', $unpaid);
        $this->assertStringContainsString(number_format((float) $invoice->amount, 3), $unpaid);
        $this->assertStringContainsString('بانتظار السداد', $unpaid);

        // والملفُّ يمرّ من الورقة نفسِها
        $pdfHtml = $this->capture(fn () => $this->actingAs($this->platform)->get(route('super-admin.invoices.pdf', $invoice->number))->assertOk());
        $this->assertSame($unpaid, $pdfHtml);
    }

    public function test_f_mandatory_seller_fields_cannot_be_hidden(): void
    {
        $this->setPlatform('platform_vat_rate', '5');
        PlatformInvoiceDesign::save(['show_cr' => false, 'show_vat_no' => false, 'show_notes' => false, 'show_bank' => false]);

        $s = PlatformInvoiceDesign::settings();
        $this->assertTrue($s['show_cr']);
        $this->assertTrue($s['show_vat_no']);
        $this->assertFalse($s['show_notes']);

        $html = SignupDocuments::html($this->issueOne());
        $this->assertStringContainsString('1234567', $html);
        $this->assertStringContainsString('OM1100000001', $html);
        $this->assertStringContainsString('مشاريع الذهلي الجديدة', $html);
        $this->assertStringNotContainsString('0011223344', $html, 'الحسابُ البنكيّ اختياريّ');
    }

    public function test_g_issuing_and_previewing_write_no_customer_invoice_ledger_stock_or_loyalty(): void
    {
        $tables = ['customer_invoices', 'customer_invoice_items', 'journal_entries', 'journal_lines', 'inventory_movements', 'stock_adjustments', 'point_transactions'];
        $r = $this->draft();
        $this->actingAs($this->platform)->postJson(route('super-admin.signup-requests.preview-paper'), ['payload' => $r->payload])->assertOk();
        $this->actingAs($this->platform)->postJson(route('super-admin.platform-invoice-design.preview'), ['language' => 'en'])->assertOk();
        SignupDocuments::issue($r, $this->platform);

        foreach ($tables as $t) {
            $this->assertSame(0, DB::table($t)->count(), $t);
        }
    }

    public function test_h_design_lives_in_platform_rows_and_never_touches_a_merchants_settings(): void
    {
        $shop = Business::create(['name' => 'محلُّ الورد', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        foreach (['invoice_display_name' => 'اسم التاجر', 'invoice_language' => 'en', 'tpl_customer_invoice_footer' => 'تذييلي', 'document_primary' => '#123456'] as $k => $v) {
            Setting::create(['business_id' => $shop->id, 'key' => $k, 'value' => $v]);
        }
        $merchant = fn () => Setting::whereNotNull('business_id')->orderBy('id')->get(['business_id', 'key', 'value'])->toArray();
        $before = $merchant();

        $this->actingAs($this->platform)->postJson(route('super-admin.platform-invoice-design.save'), [
            'display_name' => 'أبعاد', 'language' => 'en', 'primary' => '#0a0a0a', 'footer' => 'x',
        ])->assertOk();
        $this->issueOne();

        $this->assertSame($before, $merchant());
        $mine = Setting::where('key', 'like', 'platform_invoice_%')->get();
        $this->assertGreaterThan(0, $mine->count());
        $this->assertTrue($mine->every(fn ($s) => $s->business_id === null));
        $this->assertSame(0, Setting::whereNull('business_id')->where('key', 'like', 'tpl_customer_invoice_%')->count());
    }

    public function test_i_the_endpoints_are_for_the_platform_admin_only(): void
    {
        $shop = Business::create(['name' => 'محلُّ الورد', 'type' => 'عام', 'status' => 'نشط']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'مالك', 'email' => 'o@x.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $doc = $this->issueOne();
        $calls = [
            ['postJson', route('super-admin.signup-requests.preview-paper'), ['payload' => $doc->request->payload]],
            ['getJson', route('super-admin.platform-invoice-design.show'), []],
            ['postJson', route('super-admin.platform-invoice-design.save'), ['language' => 'en']],
            ['postJson', route('super-admin.platform-invoice-design.preview'), ['language' => 'en']],
            ['getJson', route('super-admin.invoices.paper', 'INV-X'), []],
        ];

        foreach ($calls as [$m, $url, $data]) {
            $this->actingAs($owner)->{$m}($url, $data)->assertForbidden();
        }
        auth()->forgetGuards();
        foreach ($calls as [$m, $url, $data]) {
            $this->assertContains($this->{$m}($url, $data)->status(), [401, 403, 302], $url);
        }
        $this->assertSame([], Setting::where('key', 'platform_invoice_language')->get()->all());
    }
}

/** مفاتيحُ إعدادات الفوترة — كي لا يُكرَّر نصُّ الاسم في الاختبار */
final class PlatformBillingKeys
{
    public const LOGO = PlatformBilling::LOGO;
}
