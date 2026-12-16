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

    public function test_the_word_copy_carries_every_group_in_both_languages(): void
    {
        $rows = $this->rows();
        $this->assertGreaterThanOrEqual(8, $rows->count());

        $r = $this->get(route('super-admin.service-terms.book', ['format' => 'doc']));
        $r->assertOk();
        $this->assertStringContainsString('application/msword', (string) $r->headers->get('Content-Type'));
        $this->assertStringContainsString('.doc', (string) $r->headers->get('Content-Disposition'));
        $html = html_entity_decode((string) $r->getContent(), ENT_QUOTES | ENT_HTML5);
        $this->assertStringContainsString('noindex, nofollow', $html);

        foreach ($rows as $t) {
            $this->assertStringContainsString((string) $t->title, $html, $t->service_code);
            $this->assertStringContainsString((string) $t->title_en, $html, $t->service_code);
            foreach ([$t->terms, $t->terms_en] as $list) {
                foreach ($list ?? [] as $c) {
                    if (($c['h'] ?? '') !== '') {
                        $this->assertStringContainsString($c['h'], $html, $t->service_code);
                    }
                }
            }
        }
    }

    public function test_drafts_are_labelled_as_drafts_and_approved_groups_as_approved(): void
    {
        $html = html_entity_decode((string) $this->get(route('super-admin.service-terms.book', ['format' => 'doc']))->getContent(), ENT_QUOTES | ENT_HTML5);
        $this->assertStringContainsString('مسوّدة', $html);
        $this->assertStringContainsString('DRAFTS', $html);
        $this->assertStringNotContainsString('<b>معتمدة</b>', $html);

        $t = $this->rows()->first();
        $t->forceFill(['legal_status' => PlatformDocumentTemplate::LEGAL_APPROVED, 'legal_approved_version' => $t->version, 'legal_approved_hash' => $t->contentHash()])->save();
        $html = html_entity_decode((string) $this->get(route('super-admin.service-terms.book', ['format' => 'doc']))->getContent(), ENT_QUOTES | ENT_HTML5);
        $this->assertStringContainsString('<b>معتمدة</b>', $html);
    }

    public function test_a_group_without_english_says_so(): void
    {
        $t = $this->rows()->first();
        $t->forceFill(['terms_en' => []])->save();
        $html = (string) $this->get(route('super-admin.service-terms.book', ['format' => 'doc']))->getContent();
        $this->assertStringContainsString('No English text yet', $html);
    }

    public function test_it_changes_nothing_in_the_database(): void
    {
        $before = $this->fingerprint();
        $this->get(route('super-admin.service-terms.book'))->assertOk();
        $this->get(route('super-admin.service-terms.book', ['format' => 'doc']))->assertOk();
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
