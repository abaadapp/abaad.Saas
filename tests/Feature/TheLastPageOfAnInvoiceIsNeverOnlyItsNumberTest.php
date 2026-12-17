<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Order;
use App\Models\OrderItem;
use App\Support\Document\PaperSize;
use App\Support\Document\Pdf\MpdfDriver;
use App\Support\DocumentRenderer;
use App\Support\DocumentTemplates;
use App\Support\Pdf;
use App\Support\Platform\PlatformInvoiceDesign;
use App\Support\Platform\PlatformPaper;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * الصفحةُ الأخيرة من فاتورةٍ لا تكون رقمَها وحدَه.
 *
 * ═══ العطب ═══
 *
 * فاتورةُ اشتراكٍ عربيّة باثنين وأربعين بندًا خرجت وفي آخرها صفحةٌ ليس
 * عليها إلّا رقمُ الصفحة. والسبب في `MpdfDriver::blockHeight`: خاتمةُ
 * الورقة تحمل كتلةَ اسم النشاط للشاشة وحدها (`partials/docfoot`)، وهي
 * مخفيّةٌ في الـPDF — لكنّ ورقةَ القياس لا تحمل نمطَ الإخفاء، فقِيست
 * ٦٫٥ مم من لا شيء. فإن انتهى المحتوى وما بقي من الصفحة أقلُّ من ذلك
 * فتح `writeAnchored` صفحةً جديدةً لخاتمةٍ لا يُرسم منها شيء.
 *
 * ═══ ويُقرأ الملفُّ المطبوع لا الرسم ═══
 *
 * الصفحةُ الزائدة يصنعها المحرّكُ عند الرسم — لا أثرَ لها في HTML. فيُفكّ
 * مجرى كلّ صفحةٍ من الـPDF ويُعدّ ما عليها: سطورُ النصّ فوق الهامش السفليّ
 * (المحتوى)، وسطورُه داخل الهامش (تذييلُ المحرّك: رقمُ الصفحة)، ومربّعاتُ
 * الرمز. ويُقارن بالرسم نفسِه بلا علامة الخاتمة — أي بلا تثبيت: ما يُرسم
 * في الحالين واحد، والتثبيتُ يُزيح ولا يُسقط ولا يزيد.
 *
 * ═══ ولمَ يُمسح مدًى لا عيّنةٌ واحدة ═══
 *
 * الصفحةُ الزائدة تقع حين ينتهي المحتوى في آخر ستّة مليمتراتٍ من صفحة —
 * وأيُّ طولٍ يبلغ ذلك يتبدّل مع أوّل سطرٍ يُضاف إلى القالب. فعيّنةٌ واحدة
 * تصير بعد أوّل تعديلٍ في التصميم حارسًا لا يحرس شيئًا. والمدى يمرّ بالحدّ
 * أينما وقع.
 */
class TheLastPageOfAnInvoiceIsNeverOnlyItsNumberTest extends TestCase
{
    use RefreshDatabase;

    /** الهامشُ السفليّ لورقة A4 بالنقطة (٢٠ مم) — ما دونه تذييلُ المحرّك */
    private const FOOT = 57.0;

    private ?Business $shop = null;

    private ?Branch $branch = null;

    private int $serial = 0;

    /* ═══════════════════ بياناتٌ وهميّة ═══════════════════ */

    /** فاتورةُ اشتراكٍ من المنصّة — `$long` من بنودها بوصفٍ يلتفّ سطرًا ثانيًا */
    private function platform(int $items, string $language, int $long = 0): string
    {
        $ar = $language === 'ar';
        $tail = $ar
            ? ' — وصف طويل وهميّ يمتدّ إلى سطر ثانٍ داخل خانة البند حتى يزيد ارتفاع الصفّ قليلًا عن غيره'
            : ' — a long made-up description that wraps onto a second line inside the item cell so the row grows a little';

        $lines = [];
        for ($i = 1; $i <= $items; $i++) {
            $lines[] = [
                'type' => $i === 1 ? 'plan' : 'addon',
                'name' => ($ar ? 'بند اشتراك رقم ' : 'Subscription line ').$i.($i <= $long ? $tail : ''),
                'quantity' => 1, 'unit' => 5.0, 'total' => 5.0,
            ];
        }
        $total = 5.0 * $items;

        $snapshot = [
            'revision' => 1, 'language' => $language, 'issued_at' => '2026-12-01', 'valid_until' => '2026-12-31',
            'customer' => ['company' => 'شركة وهميّة', 'owner' => 'مسؤول وهميّ', 'phone' => '9000 0000', 'email' => 'sample@example.com'],
            'custom' => false, 'notes' => 'ملاحظة وهميّة.',
            'quote' => [
                'mode' => 'paid', 'cycle' => 'monthly', 'policy' => 'standard', 'plan' => ['id' => 0, 'name' => 'Plan', 'code' => 'sample'],
                'lines' => $lines, 'usage' => [], 'subtotal' => $total, 'discount' => ['type' => null, 'value' => null, 'amount' => 0.0],
                'tax' => ['rate' => 0.0, 'amount' => 0.0, 'applicable' => false], 'total' => $total, 'renewal' => $total, 'plan_renewal' => 5.0,
                'renewal_breakdown' => ['cycle' => 'monthly', 'plan' => 5.0, 'addons' => [], 'addons_total' => 0.0, 'total' => $total, 'one_time' => 0.0, 'first_cycle_discount' => 0.0, 'tax_on_renewal' => false],
                'currency' => 'OMR', 'limits' => [], 'features' => [],
            ],
            'paper' => ['version' => PlatformPaper::VERSION, 'design' => PlatformInvoiceDesign::snapshot(['language' => $language])],
        ];

        return PlatformPaper::html($snapshot, [
            'kind' => 'preliminary', 'number' => 'QT-P-0000', 'language' => $language, 'issued_at' => '2026-12-01',
            'due_at' => '2026-12-31', 'status' => 'unpaid', 'paid' => 0.0, 'remaining' => $total,
        ]);
    }

    /** فاتورةُ عميلٍ لدى تاجر — برمزِ تحقّقٍ في خاتمتها أو بلا رمز */
    private function sale(int $items, string $language, bool $code): string
    {
        app()->setLocale($language);

        $this->shop ??= Business::create(['name' => 'متجر وهميّ', 'type' => 'محل ورود', 'city' => 'مسقط', 'status' => 'نشط']);
        $this->branch ??= Branch::create(['business_id' => $this->shop->id, 'name' => 'الفرع الرئيسي']);

        $order = Order::create([
            'business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'branch' => 'الفرع الرئيسي',
            'number' => 'INV-9'.str_pad((string) ++$this->serial, 5, '0', STR_PAD_LEFT), 'status' => 'مكتمل',
            'customer_name' => 'زبون وهميّ', 'employee_name' => 'كاشير', 'payment_method' => 'نقدي',
            'subtotal' => 12 * $items, 'tax' => 0, 'total' => 12 * $items, 'ordered_at' => now(),
        ]);

        for ($i = 1; $i <= $items; $i++) {
            OrderItem::create([
                'order_id' => $order->id, 'name' => ($language === 'ar' ? 'صنف وهميّ ' : 'Sample item ').$i,
                'price' => 12, 'quantity' => 1, 'total' => 12,
            ]);
        }

        return DocumentRenderer::saleSheet(
            $this->shop->id,
            $order->load('items'),
            DocumentTemplates::settings($this->shop->id, 'sale'),
            $code ? ['paperUrl' => 'https://app.abaadapp.om/d/testcode'] : [],
        );
    }

    /* ═══════════════════ قراءةُ الملفّ المطبوع ═══════════════════ */

    /**
     * ما على كلّ صفحةٍ من الملفّ — بالمحرّك الفعليّ (mPDF).
     *
     * @return list<array{text: int, foot: int, marks: int}> سطورُ المحتوى، وسطورُ التذييل، ومربّعاتُ الرسم
     */
    private static function pages(string $html, bool $anchored = true): array
    {
        $pdf = Pdf::sheet(
            $anchored ? $html : str_replace('<!--abaad:close-->', '', $html),
            'p', PaperSize::A4, false, null, 'INV · متجر',
        )->getContent();

        preg_match_all('/stream\r?\n(.*?)endstream/s', $pdf, $raw);

        $pages = [];
        foreach ($raw[1] as $stream) {
            $stream = (string) (@gzuncompress($stream) ?: $stream);

            /* مجرى صفحةٍ فيه نصّ: تذييلُ المحرّك على كلّ صفحة، فلا تسقط واحدة */
            if (! str_contains($stream, 'BT')) {
                continue;
            }

            preg_match_all('/BT\s+([\d.-]+)\s+([\d.-]+)\s+Td/', $stream, $runs);
            $text = count(array_filter($runs[2], fn (string $y): bool => (float) $y >= self::FOOT));

            $pages[] = [
                'text' => $text,
                'foot' => count($runs[2]) - $text,
                'marks' => (int) preg_match_all('/ re\s+f/', $stream),
            ];
        }

        /* وعددُ المجارى هو عددُ الصفحات في فهرس الملفّ — وإلّا فالقراءةُ أخطأت */
        self::assertSame(
            substr_count($pdf, '/Type /Page') - substr_count($pdf, '/Type /Pages'),
            count($pages),
            'صفحاتُ الملفّ لا توافق ما قُرئ من مجاريها',
        );

        return $pages;
    }

    /**
     * @param  list<array{text: int, foot: int, marks: int}>  $pages
     * @param  list<array{text: int, foot: int, marks: int}>  $loose  الرسمُ نفسُه بلا تثبيت
     */
    private function assertWholeAndNoEmptyPage(array $pages, array $loose, string $what): void
    {
        foreach ($pages as $i => $page) {
            $this->assertGreaterThan(0, $page['foot'], "{$what}: الصفحة ".($i + 1).' بلا تذييلٍ ولا رقم صفحة');
            $this->assertSame($pages[0]['foot'], $page['foot'], "{$what}: تذييلُ الصفحة ".($i + 1).' غيرُ تذييل الأولى');
        }

        /* كلُّ ما يُرسم بلا تثبيتٍ مرسومٌ معه: البنودُ والمجاميعُ والملاحظات — لا سطرَ سقط ولا سطرَ تكرّر */
        $this->assertSame(
            array_sum(array_column($loose, 'text')),
            array_sum(array_column($pages, 'text')),
            "{$what}: سطورُ الورقة مع التثبيت غيرُها بلا تثبيت",
        );
    }

    /* ═══════════════════ السببُ نفسُه ═══════════════════ */

    /**
     * خاتمةٌ ليس فيها إلّا اسمُ النشاط المخفيّ تُقاس صفرًا.
     *
     * وهو أصلُ العطب: قِيست ٦٫٥ مم، فحُجز لها مكانٌ وفُتحت لها صفحة. وخاتمةٌ
     * فيها رمزٌ تبقى تُقاس — التثبيتُ لمثلها وُضع.
     */
    public function test_a_close_that_draws_nothing_takes_no_room(): void
    {
        $measure = new \ReflectionMethod(MpdfDriver::class, 'blockHeight');
        $preset = PaperSize::of(PaperSize::A4);

        foreach (['ar', 'en'] as $language) {
            $html = $this->platform(1, $language);
            $close = explode('<!--abaad:close-->', $html, 2)[1];

            $this->assertStringContainsString('<div class="docfoot">', $close, 'اسمُ النشاط للشاشة ذهب من الخاتمة — الحارسُ لا يقيس شيئًا');
            $this->assertStringNotContainsString('<barcode', $close);
            $this->assertSame(0.0, $measure->invoke(null, $html, $close, $preset), "خاتمةٌ لا يُرسم منها شيء قِيست ارتفاعًا ({$language})");
        }

        $html = $this->sale(1, 'ar', code: true);
        $close = explode('<!--abaad:close-->', $html, 2)[1];

        $this->assertStringContainsString('<barcode', $close);
        $this->assertGreaterThan(10.0, $measure->invoke(null, $html, $close, $preset), 'خاتمةٌ فيها رمزٌ لم تُقَس — فلا تُثبَّت');
    }

    /* ═══════════════════ فواتيرُ المنصّة ═══════════════════ */

    /** بندٌ واحد: صفحةٌ واحدة، عليها محتواها وتذييلُها */
    public function test_a_one_line_platform_invoice_is_one_page(): void
    {
        foreach (['ar', 'en'] as $language) {
            $html = $this->platform(1, $language);
            $pages = self::pages($html);

            $this->assertCount(1, $pages, "فاتورةٌ ببندٍ واحد تجاوزت صفحتها ({$language})");
            $this->assertGreaterThan(0, $pages[0]['text']);
            $this->assertWholeAndNoEmptyPage($pages, self::pages($html, anchored: false), "منصّة {$language} · بند واحد");
        }
    }

    /**
     * العيّنةُ التي أعادت العطب: اثنان وأربعون بندًا عربيًّا.
     *
     * قبل الإصلاح خمسُ صفحاتٍ خامستُها رقمُها وحدَه، وبعده أربع. والمقارنةُ
     * بالرسم بلا تثبيتٍ لا برقمٍ مثبَّت: الخاتمةُ هنا لا يُرسم منها شيء،
     * فالتثبيتُ لا حقَّ له في صفحة.
     */
    public function test_the_arabic_forty_two_line_invoice_ends_on_a_page_with_content(): void
    {
        $html = $this->platform(42, 'ar', long: 38);

        for ($i = 1; $i <= 42; $i++) {
            $this->assertMatchesRegularExpression('/بند اشتراك رقم '.$i.'(?!\d)/u', $html, "البند {$i} ليس في الورقة");
        }
        $this->assertStringContainsString('210.000', $html, 'إجماليُّ الفاتورة ليس في الورقة');

        $pages = self::pages($html);
        $loose = self::pages($html, anchored: false);

        $this->assertGreaterThan(1, count($pages), 'العيّنةُ لم تتجاوز صفحةً — لا تُختبر بها الصفحةُ الأخيرة');
        $this->assertGreaterThan(0, end($pages)['text'], 'الصفحةُ الأخيرة ليس عليها إلّا رقمُها');
        $this->assertCount(count($loose), $pages, 'التثبيتُ زاد صفحةً على ورقةٍ لا خاتمةَ تُرسم فيها');
        $this->assertWholeAndNoEmptyPage($pages, $loose, 'منصّة ar · 42 بندًا');
    }

    /**
     * وعند حدّ الصفحة أينما وقع — بالعربيّة والإنجليزيّة.
     *
     * اثنان وأربعون بندًا، وعددُ ما يلتفّ منها سطرين يزيد واحدًا واحدًا: فيمرّ
     * آخرُ المحتوى بكلّ موضعٍ من الصفحة، ومنها آخرُ مليمتراتها.
     */
    public function test_no_length_of_platform_invoice_grows_a_page_for_nothing(): void
    {
        foreach (['ar', 'en'] as $language) {
            for ($long = 0; $long <= 42; $long++) {
                $pages = self::pages($this->platform(42, $language, $long));

                foreach ($pages as $i => $page) {
                    $this->assertGreaterThan(
                        0,
                        $page['text'],
                        "منصّة {$language} · 42 بندًا منها {$long} طويلة: الصفحة ".($i + 1).' من '.count($pages).' ليس عليها إلّا رقمُها',
                    );
                }
            }
        }
    }

    /* ═══════════════════ فواتيرُ العملاء لدى التجّار ═══════════════════ */

    /**
     * بلا رمز: الخاتمةُ لا يُرسم منها شيء — فالحكمُ حكمُ فاتورة المنصّة.
     *
     * من صنفٍ واحد إلى خمسةٍ وأربعين: يمرّ بحدّ الصفحة الأولى والثانية.
     */
    public function test_no_length_of_customer_invoice_grows_a_page_for_nothing(): void
    {
        foreach (['ar', 'en'] as $language) {
            for ($items = 1; $items <= 45; $items++) {
                $html = $this->sale($items, $language, code: false);
                $pages = self::pages($html);

                foreach ($pages as $i => $page) {
                    $this->assertGreaterThan(
                        0,
                        $page['text'],
                        "عميل {$language} · {$items} صنفًا: الصفحة ".($i + 1).' من '.count($pages).' ليس عليها إلّا رقمُها',
                    );
                }

                if ($items === 1) {
                    $this->assertCount(1, $pages, "فاتورةُ عميلٍ بصنفٍ واحد تجاوزت صفحتها ({$language})");
                }
            }
        }
    }

    /**
     * وبرمزٍ في خاتمتها: الرمزُ مرّةً واحدة، وكلُّ السطور، وكلُّ صفحةٍ بتذييلها.
     *
     * صنفٌ واحد، ثمّ ما حول حدّ الصفحة الأولى، ثمّ ما حول حدّ الثانية. وصفحةٌ
     * أخيرةٌ عليها الرمزُ وسطرُه صفحةٌ بمحتوى — لا تُحذف: الخاتمةُ لا تُشطر،
     * فإن لم يتّسع لها ما بقي نزلت كاملةً إلى صفحتها.
     */
    public function test_a_customer_invoice_with_a_code_keeps_it_once_and_whole(): void
    {
        foreach (['ar', 'en'] as $language) {
            foreach ([1, 10, 11, 12, 40, 41, 42] as $items) {
                $what = "عميل {$language} · {$items} صنفًا برمز";
                $html = $this->sale($items, $language, code: true);

                $this->assertSame(1, substr_count($html, '<barcode'), "{$what}: الرمزُ ليس واحدًا في الرسم");
                for ($i = 1; $i <= $items; $i++) {
                    $this->assertMatchesRegularExpression('/'.($language === 'ar' ? 'صنف وهميّ ' : 'Sample item ').$i.'(?!\d)/u', $html, "{$what}: الصنف {$i} ليس في الورقة");
                }

                $pages = self::pages($html);
                $loose = self::pages($html, anchored: false);

                /* الرمزُ مئاتُ المربّعات، وما سواه في الصفحة خطوطٌ تُعدّ على الأصابع */
                $coded = array_keys(array_filter($pages, fn (array $p): bool => $p['marks'] > 100));

                $this->assertSame([count($pages) - 1], $coded, "{$what}: الرمزُ ليس مرّةً واحدةً في الصفحة الأخيرة");
                $this->assertGreaterThan(0, end($pages)['text'], "{$what}: الصفحةُ الأخيرة رمزٌ بلا سطر");
                $this->assertLessThanOrEqual(count($loose) + 1, count($pages), "{$what}: التثبيتُ زاد أكثرَ من صفحة الخاتمة");
                $this->assertWholeAndNoEmptyPage($pages, $loose, $what);

                if ($items === 1) {
                    $this->assertCount(1, $pages, "{$what}: تجاوزت صفحتها");
                }
            }
        }
    }
}
