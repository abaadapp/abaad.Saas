<?php

namespace Tests\Feature;

use App\Models\PlatformDocumentTemplate;
use App\Models\User;
use App\Support\Agreements\ServiceTermsDrafts;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * كتابُ شروط الخدمات — كلُّ المجموعات بلغتيها في مستندٍ واحدٍ لمراجعة المحامي.
 *
 * قراءةٌ فقط: لا يغيّر صفًّا ولا يعتمد شيئًا. بياناتٌ وهميّةٌ.
 */
class TheLegalTermsBookCarriesAllEightGroupsInBothLanguagesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        ServiceTermsDrafts::run();
        $this->actingAs(User::create([
            'business_id' => null, 'name' => 'مدير المنصة', 'email' => 'platform@book.om',
            'password' => bcrypt('x'), 'role' => 'super_admin', 'status' => 'نشط',
        ]));
    }

    private function rows()
    {
        return PlatformDocumentTemplate::serviceTerms()->orderBy('section_sort')->orderBy('id')->get();
    }

    private function fingerprint(): string
    {
        return hash('sha256', json_encode(PlatformDocumentTemplate::query()->orderBy('id')->get()->toArray()));
    }

    public function test_the_default_format_is_a_pdf(): void
    {
        $r = $this->get(route('super-admin.service-terms.book'));
        $r->assertOk();
        $this->assertStringStartsWith('%PDF', (string) $r->getContent());
        $this->assertStringContainsString('noindex', (string) $r->headers->get('X-Robots-Tag'));
    }

    private function openDocx(string $bytes): array
    {
        $tmp = tempnam(sys_get_temp_dir(), 'tbk');
        file_put_contents($tmp, $bytes);
        try {
            $zip = new \ZipArchive;
            $this->assertTrue($zip->open($tmp) === true, 'not a valid zip');
            $doc = $zip->getFromName('word/document.xml');
            $types = $zip->getFromName('[Content_Types].xml');
            $zip->close();
        } finally {
            @unlink($tmp);
        }
        $this->assertNotFalse($doc);
        $this->assertNotFalse($types);

        return [$doc, $types];
    }

    private function docxXml(string $format = 'docx'): string
    {
        $r = $this->get(route('super-admin.service-terms.book', ['format' => $format]));
        $r->assertOk();

        return $this->openDocx((string) $r->getContent())[0];
    }

    private function docxText(): string
    {
        $dom = new \DOMDocument;
        $this->assertTrue($dom->loadXML($this->docxXml()), 'document.xml is not well-formed');

        return $dom->documentElement->textContent;
    }

    public function test_the_word_copy_is_a_real_docx_with_every_group_in_both_languages(): void
    {
        $rows = $this->rows();
        $this->assertGreaterThanOrEqual(8, $rows->count());

        $r = $this->get(route('super-admin.service-terms.book', ['format' => 'docx']));
        $r->assertOk();
        $this->assertStringContainsString('application/vnd.openxmlformats-officedocument.wordprocessingml.document', (string) $r->headers->get('Content-Type'));
        $this->assertStringContainsString('.docx', (string) $r->headers->get('Content-Disposition'));
        $this->assertStringStartsWith('PK', (string) $r->getContent());

        [$xml, $types] = $this->openDocx((string) $r->getContent());
        $this->assertStringContainsString('wordprocessingml.document.main+xml', $types);
        $dom = new \DOMDocument;
        $this->assertTrue($dom->loadXML($xml), 'document.xml is not well-formed');
        $text = $dom->documentElement->textContent;

        $this->assertStringContainsString('<w:bidi/>', $xml);
        $this->assertStringContainsString('<w:rtl/>', $xml);
        $this->assertStringContainsString('DRAFTS', $text);
        foreach ($rows as $t) {
            $this->assertStringContainsString((string) $t->title, $text, $t->service_code);
            $this->assertStringContainsString((string) $t->title_en, $text, $t->service_code);
            foreach ([$t->terms, $t->terms_en] as $list) {
                foreach ($list ?? [] as $c) {
                    if (($c['h'] ?? '') !== '') {
                        $this->assertStringContainsString($c['h'], $text, $t->service_code);
                    }
                }
            }
        }
    }

    public function test_the_old_doc_alias_returns_the_same_real_docx(): void
    {
        $r = $this->get(route('super-admin.service-terms.book', ['format' => 'doc']));
        $r->assertOk();
        $this->assertStringStartsWith('PK', (string) $r->getContent());
        $this->assertStringContainsString('.docx', (string) $r->headers->get('Content-Disposition'));
    }

    public function test_drafts_are_labelled_as_drafts_and_approved_groups_as_approved(): void
    {
        $text = $this->docxText();
        $this->assertStringContainsString('مسوّدة', $text);
        $this->assertStringContainsString('DRAFTS', $text);
        $this->assertStringNotContainsString(': معتمدة / Approved', $text);

        $t = $this->rows()->first();
        $t->forceFill(['legal_status' => PlatformDocumentTemplate::LEGAL_APPROVED, 'legal_approved_version' => $t->version, 'legal_approved_hash' => $t->contentHash()])->save();
        $this->assertStringContainsString(': معتمدة / Approved', $this->docxText());
    }

    public function test_a_group_without_english_says_so(): void
    {
        $t = $this->rows()->first();
        $t->forceFill(['terms_en' => []])->save();
        $this->assertStringContainsString('No English text yet', $this->docxText());
    }

    public function test_the_pdf_contents_code_column_does_not_wrap(): void
    {
        $html = view('agreements.terms-book', ['rows' => $this->rows(), 'date' => '2026-01-01'])->render();
        $this->assertStringContainsString('white-space: nowrap', $html);
        $this->assertStringContainsString('class="code"', $html);
    }

    public function test_it_changes_nothing_in_the_database(): void
    {
        $before = $this->fingerprint();
        $this->get(route('super-admin.service-terms.book'))->assertOk();
        $this->get(route('super-admin.service-terms.book', ['format' => 'docx']))->assertOk();
        $this->assertSame($before, $this->fingerprint());
    }

    public function test_someone_who_is_not_a_super_admin_is_refused(): void
    {
        $this->actingAs(User::create([
            'business_id' => null, 'name' => 'موظف', 'email' => 'staff@book.om',
            'password' => bcrypt('x'), 'role' => 'staff', 'status' => 'نشط',
        ]));
        $r = $this->get(route('super-admin.service-terms.book'));
        $this->assertTrue($r->isForbidden() || $r->isRedirection(), 'status '.$r->getStatusCode());
        $this->assertStringNotContainsString('%PDF', (string) $r->getContent());
    }
}
