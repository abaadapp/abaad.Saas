<?php

namespace Tests\Feature;

use App\Models\PlatformDocument;
use App\Models\SignupRequest;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Tests\Support\RacesInRealProcesses;
use Tests\Support\SignsUnifiedAgreements;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;

/**
 * يدان على وثيقةٍ مبدئيّةٍ واحدة — عمليّتان حقيقيّتان على PostgreSQL — تُنتجان اتفاقيةً واحدة.
 *
 * فهرسُ (`signup_document_id`, `kind`) الجزئيُّ وقفلُ صفّ الطلب معًا: الثانيةُ تنتظر أو تصطدم فتعيد ما كتبته الأولى.
 * ويُتخطّى على SQLite كأخواته (لا معاملتان مفتوحتان معًا فيها).
 */
class TwoHandsOnOneUnifiedAgreementMakeOneAgreementTest extends TestCase
{
    use DatabaseTruncation;
    use RacesInRealProcesses;
    use SignsUnifiedAgreements;
    use SignupRequestFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        Storage::fake('local');
        $this->seedPlans();
        $this->launch();
        $this->seedTerms();
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            foreach (SignupRequest::pluck('ref') as $ref) {
                File::deleteDirectory(storage_path('app/private/signup-requests/'.$ref));
            }
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    private const ISSUE = <<<'PHP'
        $by = App\Models\User::findOrFail($ids['by']);
        $doc = App\Models\SignupRequestDocument::findOrFail($ids['doc']);
        $agreement = App\Support\Agreements\UnifiedAgreement::issue($doc, $by);
        return 'agreement:'.$agreement->id;
    PHP;

    public function test_two_issues_of_one_document_at_once_make_one_agreement(): void
    {
        $r = $this->issued();
        $this->approveTerms();
        $doc = $this->currentDoc($r);

        $outs = $this->raceInProcesses([self::ISSUE, self::ISSUE], ['by' => $this->platform->id, 'doc' => $doc->id]);

        $this->assertSame(1, PlatformDocument::where('kind', 'agreement')->count(), implode(' | ', $outs));
        $this->assertSame($outs[0], $outs[1], 'اليدان أخذتا الاتفاقيةَ نفسَها');
        $this->assertStringStartsWith('agreement:', $outs[0]);
        $this->assertSame($doc->snapshot_hash, PlatformDocument::where('kind', 'agreement')->value('source_hash'));
    }
}
