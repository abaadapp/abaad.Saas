<?php

namespace Tests\Feature;

use App\Jobs\PurgeBusiness;
use App\Models\Business;
use App\Models\CrmLead;
use App\Models\PlatformAttachment;
use App\Models\PlatformInvoiceSend;
use App\Models\PurgeRun;
use App\Models\SignupRequestDocument;
use App\Models\SignupRequestSend;
use App\Support\BusinessPurge;
use App\Support\Platform\InvoiceSends;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupQuoteWhatsApp;
use App\Support\Signup\SignupRequests;
use Closure;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use PDOException;
use RuntimeException;
use Tests\Support\SignsUnifiedAgreements;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;
use Throwable;

/**
 * سببُ السقوط يُحفظ على صفّه بلا نصّ القاعدة.
 *
 * مهمّةٌ تسقط تكتب سببَها في عمودٍ تعرضه شاشاتُ المنصّة: حذفُ شركة، وإرسالُ فاتورةٍ أو ملفّ
 * طلب، وأرشفةُ وثيقة. وكان يُكتب نصُّ الاستثناء كما هو — ومنه جملةُ SQL بقيمها. فيُحفظ
 * «أعد المحاولة» ويُقيَّد العطبُ كاملًا في السجلّ (`Refusal`)، ويبقى رفضُنا المكتوبُ كما هو.
 *
 * بياناتٌ وهميّةٌ كلُّها؛ `Http::fake` فلا رسالةَ حقيقيّةً تخرج.
 */
class AStoredFailureNeverHoldsDatabaseTextTest extends TestCase
{
    use RefreshDatabase;
    use SignsUnifiedAgreements;
    use SignupRequestFixtures;

    private const SAID = 'تعذّر إتمام العمليّة الآن — أعد المحاولة، وإن تكرّر ذلك فتواصل مع الدعم.';

    private const LEAKS = ['SQLSTATE', 'select *', 'جدول_سرّيّ', 'synthetic-value-77', 'Connection:'];

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Storage::fake('local');
        Storage::fake('public');
        Exceptions::fake();
    }

    private static function broken(): QueryException
    {
        return new QueryException('pgsql', 'select * from جدول_سرّيّ where note = ?', ['synthetic-value-77'], new PDOException('SQLSTATE[42P01]: Undefined table'));
    }

    /** يسقط عند أوّل مرورٍ من هنا مرّةً واحدة — فالكتابةُ التي تسجّل السقوطَ نفسَه تمرّ */
    private static function breaksOnce(Throwable $e, ?Closure $when = null): Closure
    {
        $armed = true;

        return function ($model) use (&$armed, $e, $when) {
            if ($armed && ($when === null || $when($model))) {
                $armed = false;
                throw $e;
            }
        };
    }

    private function clean(?string $stored, string $screen): void
    {
        $this->assertSame(self::SAID, $stored);
        $this->assertStringContainsString(self::SAID, $screen, 'الشاشةُ لا تعرض السبب — الاختبارُ لا يقيس شيئًا');
        foreach (self::LEAKS as $leak) {
            $this->assertStringNotContainsString($leak, $screen);
        }
        // والعطبُ يُقيَّد كاملًا لمن يصلحه
        Exceptions::assertReported(fn (QueryException $e) => str_contains($e->getMessage(), 'جدول_سرّيّ'));
    }

    private static function text(mixed $json): string
    {
        return json_encode($json, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }

    /* ═══════════ حذفُ الشركة ═══════════ */

    private function purging(string $status): PurgeRun
    {
        // قرصٌ مؤقّتٌ يقوم مقامَ التخزين المستقلّ، ومفتاحٌ يُنسى بانتهاء الاختبار
        Storage::fake('offsite-test');
        config([
            'filesystems.disks.offsite-test' => ['driver' => 'local', 'root' => storage_path('framework/testing/disks/offsite-test')],
            'purge.enabled' => true, 'purge.key' => base64_encode(random_bytes(32)), 'purge.assume_worker' => true,
            'purge.offsite.disk' => 'offsite-test', 'purge.offsite.prefix' => 'purges',
        ]);
        $shop = Business::create(['name' => 'متجر', 'type' => 'محل ورد', 'status' => 'نشط']);

        return PurgeRun::create(['business_id' => $shop->id, 'business_name' => 'متجر', 'requested_by_name' => 'مدير', 'status' => $status, 'stage' => PurgeRun::QUEUED]);
    }

    private function purgeScreens(PurgeRun $run): string
    {
        $this->seedPlans();
        $this->actingAs($this->platform);

        return self::text([
            $this->getJson(route('super-admin.businesses.purgeStatus', $run->business_id))->assertOk()->json(),
            $this->get(route('super-admin.businesses.purges'))->assertOk()->inertiaProps('runs'),
        ]);
    }

    public function test_a_purge_that_breaks_while_running(): void
    {
        $run = $this->purging(PurgeRun::PENDING);
        PurgeRun::updating(self::breaksOnce(self::broken(), fn ($r) => $r->stage === PurgeRun::ARCHIVING));

        try {
            BusinessPurge::execute($run);
            $this->fail('لم يسقط الحذف');
        } catch (QueryException) {
            // يُرفع كما هو ليراه الطابور
        }

        $this->assertSame(PurgeRun::FAILED, $run->fresh()->status);
        $this->clean($run->fresh()->error, $this->purgeScreens($run));
    }

    public function test_a_purge_job_that_dies_before_it_starts(): void
    {
        $run = $this->purging(PurgeRun::RUNNING);
        (new PurgeBusiness($run->id))->failed(self::broken());

        $this->clean($run->fresh()->error, $this->purgeScreens($run));

        // وسببٌ ليس من القاعدة يبقى كما قيل
        $other = $this->purging(PurgeRun::RUNNING);
        (new PurgeBusiness($other->id))->failed(new RuntimeException('انتهت المهلة'));
        $this->assertSame('انتهت المهلة', $other->fresh()->error);
    }

    /* ═══════════ أرشفةُ العروض ═══════════ */

    public function test_a_quote_that_could_not_be_archived(): void
    {
        $this->seedPlans();
        $this->launch();
        $this->actingAs($this->platform);
        $doc = $this->issued()->currentDocument();
        $archiveAgain = function (Throwable $e) use ($doc) {
            $doc->fresh()->update(['pdf_status' => SignupDocuments::PDF_FAILED, 'pdf_error' => null]);
            SignupRequestDocument::updating(self::breaksOnce($e, fn ($d) => $d->pdf_status === SignupDocuments::PDF_ARCHIVED));

            return self::text($this->postJson(route('super-admin.signup-requests.archive', [$doc->signup_request_id, $doc->id]))->assertStatus(422)->json());
        };

        $screen = $archiveAgain(self::broken());
        $this->clean($doc->fresh()->pdf_error, $screen);

        $this->assertStringContainsString('القرصُ ممتلئ', $archiveAgain(new RuntimeException('القرصُ ممتلئ')));
        $this->assertSame('القرصُ ممتلئ', $doc->fresh()->pdf_error);
    }

    /* ═══════════ إرسالُ الفاتورة وملفّ الطلب ═══════════ */

    /** شركةٌ مدفوعةٌ موقّعةٌ ونافذةُ محادثتها مفتوحة */
    private function paid(): array
    {
        $this->seedPlans();
        $this->launch();
        $this->seedTerms();
        $this->approveTerms();
        $this->actingAs($this->platform);
        $this->salesLine();
        Http::fake();
        $r = $this->ready();
        CrmLead::whereKey($r->crm_lead_id)->update(['whatsapp_window_at' => now()]);
        $out = SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform);

        return [$out['business'], $r->fresh()];
    }

    public function test_an_invoice_that_could_not_be_sent(): void
    {
        [$shop] = $this->paid();
        PlatformAttachment::retrieved(self::breaksOnce(self::broken()));

        $screen = self::text($this->postJson(route('super-admin.businesses.send-documents', $shop->id), ['kinds' => [InvoiceSends::INVOICE]])->assertOk()->json());

        $row = PlatformInvoiceSend::sole();
        $this->assertSame('failed', $row->status);
        $this->clean($row->error, $screen);
    }

    public function test_a_signup_file_that_could_not_be_sent(): void
    {
        [, $r] = $this->paid();
        PlatformAttachment::retrieved(self::breaksOnce(self::broken()));

        $out = SignupQuoteWhatsApp::send($r->currentDocument(), $this->platform, 'ar', SignupQuoteWhatsApp::INVOICE);

        $row = SignupRequestSend::sole();
        $this->assertSame('failed', $row->status);
        $this->clean($row->error, self::text([$out['message'], $this->getJson(route('super-admin.signup-requests.edit', $r->id))->getContent()]));
        Http::assertNothingSent();
    }
}
