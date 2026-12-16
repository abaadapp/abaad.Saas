<?php

namespace Tests\Feature;

use App\Models\AddonOrder;
use App\Models\BusinessAddon;
use App\Models\Invoice;
use App\Models\Setting;
use App\Support\Addons\Catalog;
use App\Support\Addons\Entitlements;
use App\Support\Addons\IntegrationAddons;
use App\Support\Addons\PricingPolicy;
use App\Support\Agreements\UnifiedAgreement;
use App\Support\PlanFeatures;
use App\Support\Platform\PlatformPaper;
use App\Support\Signup\SignupQuote;
use App\Support\Signup\SignupRequests;
use DomainException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;

/**
 * بندٌ ماليٌّ مخصّصٌ في عرض التسجيل: يأخذ مالًا ولا يفتح شيئًا.
 *
 * اسمٌ وعددٌ وسعرُ وحدةٍ ومرّةً أو يتكرّر مع الدورة — كسطرٍ يُضاف إلى فاتورة عميل. يدخل المجموعَ والخصمَ والضريبةَ
 * كرسوم التأسيس، ويتجدّد إن تكرّر، ولا يمرّ من الكتالوج: فبندٌ اسمُه «نقطة البيع» لا يفتح نقطةَ البيع ولا يُنشئ
 * إضافةً ولا طلبَ إضافة. بياناتٌ وهميّةٌ كلُّها.
 */
class ACustomFinancialLineChargesMoneyAndOpensNothingTest extends TestCase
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

    /** @param  array<int, array<string, mixed>>  $lines */
    private function quote(array $lines, array $pricing = []): array
    {
        return SignupQuote::build($this->payload(['pricing' => ['custom_lines' => $lines] + $pricing]));
    }

    private function base(array $pricing = []): array
    {
        return SignupQuote::build($this->payload(['pricing' => $pricing]));
    }

    public function test_the_quote_totals_include_custom_lines_once_and_never_in_the_renewal(): void
    {
        $base = $this->base();
        $q = $this->quote([
            ['name' => 'تدريب الموظّفين', 'quantity' => 2, 'unit' => 7.5, 'recurring' => false],
            ['name' => 'تهيئةُ البيانات', 'quantity' => 1, 'unit' => 3],
        ]);

        $this->assertEqualsWithDelta($base['subtotal'] + 18.0, $q['subtotal'], 0.0005);
        $this->assertEqualsWithDelta($base['total'] + 18.0, $q['total'], 0.0005);

        $custom = array_values(array_filter($q['lines'], fn ($l) => $l['type'] === 'custom'));
        $this->assertSame(['custom:1', 'custom:2'], array_column($custom, 'code'));
        $this->assertSame([15.0, 3.0], array_column($custom, 'total'));
        $this->assertSame([false, false], array_column($custom, 'recurring'));

        // لا شيءَ منها يدخل التجديد: فاتورةُ التجديد لا تحمل بنودًا مخصّصة، فلا يُوعَد بما لا يُفوتَر
        $this->assertEqualsWithDelta($base['renewal'], $q['renewal'], 0.0005);
        $rb = $q['renewal_breakdown'];
        $this->assertSame(0.0, (float) $rb['custom_total']);
        $this->assertSame($base['renewal_breakdown']['addons_total'], $rb['addons_total'], 'بندٌ مخصّصٌ ليس إضافة');
        // والمرّةُ الواحدةُ تُقيَّد لها وحدَها، ولا تُسمّى «رسوم تأسيس»
        $this->assertSame(18.0, $rb['custom_one_time']);
        $this->assertSame($base['renewal_breakdown']['one_time'], $rb['one_time']);
    }

    public function test_a_custom_line_that_claims_to_recur_is_refused(): void
    {
        $this->expectException(DomainException::class);
        $this->quote([['name' => 'دعمٌ شهريّ', 'quantity' => 1, 'unit' => 3, 'recurring' => true]]);
    }

    public function test_the_discount_and_the_tax_apply_to_a_custom_line_as_they_do_to_a_setup_fee(): void
    {
        Setting::updateOrCreate(['business_id' => null, 'key' => 'platform_vat_rate'], ['value' => '5']);
        $base = $this->base(['discount' => ['type' => 'percent', 'value' => 10]]);
        $q = $this->quote([['name' => 'خدمةٌ إضافيّة', 'quantity' => 1, 'unit' => 20, 'recurring' => false]], ['discount' => ['type' => 'percent', 'value' => 10]]);

        // الخصمُ والضريبةُ على المجموع كلِّه: (20 − 2) × 1.05 = 18.9
        $this->assertEqualsWithDelta($base['discount']['amount'] + 2.0, $q['discount']['amount'], 0.0005);
        $this->assertEqualsWithDelta($base['total'] + 18.9, $q['total'], 0.0015);
        $this->assertTrue($q['tax']['applicable']);
    }

    public function test_a_custom_line_never_becomes_a_feature_an_entitlement_or_a_limit(): void
    {
        $base = $this->base();
        $q = $this->quote([
            ['name' => $this->addon('website')->name, 'quantity' => 1, 'unit' => 5, 'recurring' => false],
            ['name' => 'POS', 'quantity' => 1, 'unit' => 5, 'recurring' => false],
        ]);

        $this->assertSame($base['features'], $q['features']);
        $this->assertSame($base['entitlements'], $q['entitlements']);
        $this->assertSame($base['limits'], $q['limits']);
    }

    public function test_a_line_named_like_an_addon_opens_nothing_after_the_whole_journey(): void
    {
        $pos = $this->addon('pos');
        $shop = SignupRequests::create($this->ready([
            'pricing' => ['custom_lines' => [
                ['name' => $pos->name, 'quantity' => 1, 'unit' => 4, 'recurring' => false],
                ['name' => 'POS', 'quantity' => 2, 'unit' => 1.5, 'recurring' => false],
                ['name' => 'نقطة البيع', 'quantity' => 1, 'unit' => 2, 'recurring' => false],
            ]],
        ])->fresh(), 'custline', 'Pa55word!x', $this->platform)['business']->fresh();

        // لا إضافةَ ولا طلبَ إضافةٍ ولا قدرة
        $this->assertSame(0, BusinessAddon::where('business_id', $shop->id)->count());
        $this->assertSame(0, AddonOrder::where('business_id', $shop->id)->count());
        $this->assertFalse(Entitlements::has($shop, Catalog::POS));
        $this->assertFalse(PlanFeatures::allows($shop, Catalog::POS), 'الأساسيّةُ بلا كاشير، والبندُ المخصّصُ لا يفتحه');

        // والمالُ دُفع: الباقةُ + 4 + 3 + 2
        $invoice = Invoice::where('business_id', $shop->id)->sole();
        $plan = (float) PricingPolicy::planPriceFor($shop, $this->plans['basic'], 'monthly');
        $this->assertEqualsWithDelta($plan + 9.0, (float) $invoice->amount, 0.0005);
    }

    public function test_the_issued_document_freezes_the_line_and_the_agreement_and_the_final_invoice_print_it(): void
    {
        $r = $this->issued(['pricing' => ['custom_lines' => [['name' => 'تهيئةٌ خاصّة بالعميل', 'quantity' => 3, 'unit' => 2.25, 'recurring' => false]]]]);
        $doc = $r->currentDocument();
        $custom = array_values(array_filter($doc->snapshot['quote']['lines'], fn ($l) => $l['type'] === 'custom'));

        $this->assertCount(1, $custom);
        $this->assertSame('تهيئةٌ خاصّة بالعميل', $custom[0]['name']);
        $this->assertSame(6.75, $custom[0]['total']);
        // لا تُحسب خدمةً تغطّيها الاتفاقيّة
        $this->assertSame(UnifiedAgreement::services(['quote' => $doc->snapshot['quote']]), UnifiedAgreement::services(['quote' => $this->base()]));

        // والمسوّدةُ تحتفظ به، وتعديلُه يُسقط مطابقةَ الوثيقة (اتفاقٌ تغيّر)
        $this->assertCount(1, $r->fresh()->payload['pricing']['custom_lines']);
        $edited = $this->edit($r, ['pricing' => ['custom_lines' => [['name' => 'تهيئةٌ خاصّة بالعميل', 'quantity' => 4, 'unit' => 2.25, 'recurring' => false]]]]);
        $this->assertSame('outdated', $edited->document_status);

        // والفاتورةُ الرسميّةُ تطبعه صفًّا عاديًّا
        $shop = SignupRequests::create($this->ready(['pricing' => ['custom_lines' => [['name' => 'تهيئةٌ خاصّة بالعميل', 'quantity' => 3, 'unit' => 2.25, 'recurring' => false]]]])->fresh(), 'frozen', 'Pa55word!x', $this->platform)['business'];
        $invoice = Invoice::where('business_id', $shop->id)->sole();
        [$snapshot, $meta] = PlatformPaper::forInvoice($invoice);
        $html = PlatformPaper::html($snapshot, $meta);

        $this->assertStringContainsString('تهيئةٌ خاصّة بالعميل', $html);
        $this->assertStringContainsString('6.750', $html);
    }

    /** @return array<string, array{0: array<string, mixed>}> */
    public static function invalid(): array
    {
        $ok = ['name' => 'بندٌ سليم', 'quantity' => 1, 'unit' => 1.0, 'recurring' => false];

        return [
            'اسمٌ قصير' => [['name' => 'ب'] + $ok],
            'اسمٌ طويل' => [['name' => str_repeat('ب', 121)] + $ok],
            'عددٌ صفر' => [['quantity' => 0] + $ok],
            'عددٌ فوق 999' => [['quantity' => 1000] + $ok],
            'عددٌ كسريّ' => [['quantity' => 1.5] + $ok],
            'سعرٌ سالب' => [['unit' => -1] + $ok],
            'أربعُ منازل' => [['unit' => 1.2345] + $ok],
        ];
    }

    #[DataProvider('invalid')]
    public function test_invalid_lines_are_rejected_when_saving_and_when_quoting(array $line): void
    {
        $this->expectException(ValidationException::class);
        $this->draft(['pricing' => ['custom_lines' => [$line]]]);
    }

    #[DataProvider('invalid')]
    public function test_the_quote_itself_refuses_an_invalid_line_even_if_the_form_let_it_through(array $line): void
    {
        $this->expectException(DomainException::class);
        $this->quote([$line]);
    }

    public function test_more_than_ten_lines_are_refused(): void
    {
        $line = ['name' => 'بندٌ سليم', 'quantity' => 1, 'unit' => 1, 'recurring' => false];

        $this->assertCount(10, array_filter($this->quote(array_fill(0, 10, $line))['lines'], fn ($l) => $l['type'] === 'custom'));

        try {
            $this->draft(['pricing' => ['custom_lines' => array_fill(0, 11, $line)]]);
            $this->fail('أحد عشر بندًا يُرفض');
        } catch (ValidationException) {
            $this->expectException(DomainException::class);
            $this->quote(array_fill(0, 11, $line));
        }
    }
}
