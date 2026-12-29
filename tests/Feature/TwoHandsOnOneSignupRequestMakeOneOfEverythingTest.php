<?php

namespace Tests\Feature;

use App\Models\AddonOrder;
use App\Models\Business;
use App\Models\CrmLead;
use App\Models\Invoice;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\SignupRequestSend;
use App\Models\SubscriptionAgreement;
use App\Support\Signup\SignupRequests;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Tests\Support\RacesInRealProcesses;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;

/**
 * التزامنُ على طلب التسجيل — بعمليّتَين حقيقيّتَين على PostgreSQL، لا بمحاكاة.
 *
 * كلُّ يدٍ عمليّةُ PHP مستقلّةٌ باتّصالها ومعاملتها، تنطلقان في اللحظة نفسِها. ويُثبَت: وثيقةٌ واحدةٌ لإصدارَين،
 * رقمان مختلفان لطلبَين، وثيقةٌ لا تُعلَّم «مطابقةً» فوق مسوّدةٍ عُدِّلت في أثناء إصدارها، شركةٌ واحدةٌ
 * وفاتورةٌ واحدةٌ لإنشاءَين، وصفُّ إرسالٍ واحدٌ لضغطتَين.
 */
class TwoHandsOnOneSignupRequestMakeOneOfEverythingTest extends TestCase
{
    use DatabaseTruncation;
    use RacesInRealProcesses;
    use SignupRequestFixtures;

    /** @var list<string> */
    private array $refs = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->seedPlans();
        $this->launch();
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            // العمليّاتُ الأخرى تكتب ملفّاتِ PDF على القرص الحقيقيّ — تُزال، والجداولُ تُفرَّغ
            foreach (SignupRequest::pluck('ref')->merge($this->refs) as $ref) {
                File::deleteDirectory(storage_path('app/private/signup-requests/'.$ref));
            }
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    private const ISSUE = <<<'PHP'
        $by = App\Models\User::findOrFail($ids['by']);
        $doc = App\Support\Signup\SignupDocuments::issue(App\Models\SignupRequest::findOrFail($ids['requests'][$hand] ?? $ids['requests'][0]), $by, $ids['reason'] ?? null);
        return 'doc:'.$doc->number;
    PHP;

    public function test_two_issues_of_one_request_at_once_make_one_document(): void
    {
        $r = $this->draft();

        $outs = $this->raceInProcesses([self::ISSUE, self::ISSUE], ['by' => $this->platform->id, 'requests' => [$r->id]]);

        $this->assertSame(1, SignupRequestDocument::where('signup_request_id', $r->id)->count(), implode(' | ', $outs));
        $this->assertSame($outs[0], $outs[1], 'both hands got the same document');
        $this->assertStringStartsWith('doc:QT-P-', $outs[0]);
        $this->assertSame('issued', $r->fresh()->document_status);
        $this->assertTrue(SignupRequests::documentMatches($r->fresh()));
    }

    public function test_two_requests_issued_at_once_get_two_numbers(): void
    {
        $a = $this->draft();
        $b = $this->draft(['business' => ['name' => 'آخر'], 'owner' => ['phone' => '9555 0000']]);

        $outs = $this->raceInProcesses([self::ISSUE, self::ISSUE], ['by' => $this->platform->id, 'requests' => [$a->id, $b->id]]);

        foreach ($outs as $out) {
            $this->assertStringStartsWith('doc:QT-P-', $out, implode(' | ', $outs));
        }
        $this->assertNotSame($outs[0], $outs[1]);
        $this->assertSame(2, SignupRequestDocument::count());
        $this->assertSame(2, SignupRequestDocument::distinct()->count('number'));
    }

    public function test_an_issue_racing_an_edit_never_leaves_a_document_marked_as_matching_other_terms(): void
    {
        $r = $this->draft();

        $edit = <<<'PHP'
            $by = App\Models\User::findOrFail($ids['by']);
            $r = App\Models\SignupRequest::findOrFail($ids['requests'][0]);
            $payload = array_replace_recursive((array) $r->payload, ['pricing' => ['setup_fee' => 9]]);
            App\Support\Signup\SignupRequests::save($payload, $by, $r);
            return 'saved';
        PHP;

        for ($round = 0; $round < 3; $round++) {
            $outs = $this->raceInProcesses([self::ISSUE, $edit], ['by' => $this->platform->id, 'requests' => [$r->id]], [], [1 => $round * 0.02]);
            $fresh = $r->fresh();
            $doc = $fresh->currentDocument();
            $this->assertNotNull($doc, implode(' | ', $outs));

            // إمّا صدرت بعد التعديل فتحمله، وإمّا قبله فعُلِّمت غيرَ مطابقة — ولا ثالث
            $carries = collect($doc->snapshot['quote']['lines'])->contains(fn ($l) => $l['type'] === 'setup');
            if ($fresh->document_status === 'issued') {
                $this->assertTrue($carries, 'issued and matching, yet missing the edit: '.implode(' | ', $outs));
                $this->assertTrue(SignupRequests::documentMatches($fresh));
            } else {
                $this->assertSame('outdated', $fresh->document_status);
                $this->assertFalse($carries);
                $this->assertSame(SignupRequests::DRAFT, $fresh->status);
            }

            // تُعاد الجولة من مسوّدةٍ نظيفة
            $this->refs[] = $r->ref;
            $r = $this->draft(['owner' => ['phone' => '9600 000'.$round]]);
        }
    }

    public function test_two_creates_at_once_make_one_shop_one_owner_one_invoice(): void
    {
        $r = $this->ready(['addons' => [['addon_id' => $this->addon('pos')->id, 'unit_price' => 2]]]);

        $create = <<<'PHP'
            $by = App\Models\User::findOrFail($ids['by']);
            $out = App\Support\Signup\SignupRequests::create(App\Models\SignupRequest::findOrFail($ids['requests'][0]), 'nada'.$hand, 'Pa55word!x', $by);
            return 'shop:'.$out['business']->id;
        PHP;

        $outs = $this->raceInProcesses([$create, $create], ['by' => $this->platform->id, 'requests' => [$r->id]]);

        $this->assertSame(1, Business::count(), implode(' | ', $outs));
        $this->assertSame(1, Invoice::count());
        $this->assertSame(1, count(array_filter($outs, fn ($o) => str_starts_with($o, 'shop:'))), implode(' | ', $outs));
        $this->assertSame(1, SubscriptionAgreement::count());
        $this->assertSame(1, AddonOrder::count());
        $this->assertSame(SignupRequests::COMPLETED, $r->fresh()->status);
    }

    public function test_two_payments_at_once_are_recorded_once(): void
    {
        $r = $this->approved();

        $pay = <<<'PHP'
            $by = App\Models\User::findOrFail($ids['by']);
            App\Support\Signup\SignupRequests::recordPayment(App\Models\SignupRequest::findOrFail($ids['requests'][0]), 4.9, 'نقدًا', 'H'.$hand, $by);
            return 'paid';
        PHP;

        $outs = $this->raceInProcesses([$pay, $pay], ['by' => $this->platform->id, 'requests' => [$r->id]]);

        $this->assertSame(1, count(array_filter($outs, fn ($o) => $o === 'paid')), implode(' | ', $outs));
        $this->assertEquals(4.9, (float) $r->fresh()->paid_amount);
    }

    public function test_two_send_clicks_at_once_queue_one_row(): void
    {
        $r = $this->issued();

        // بلا خطّ مبيعات: الصفُّ «غير متاح» — والمقصودُ هنا قفلُ الطلب: ضغطتان لا تكتبان صفَّين في المدّة نفسها حين يُقبل الإرسال
        $send = <<<'PHP'
            $by = App\Models\User::findOrFail($ids['by']);
            Illuminate\Support\Facades\Http::fake([
                '*/message_templates*' => Illuminate\Support\Facades\Http::response(['data' => [['name' => 'abaad_signup_quote', 'language' => 'ar', 'status' => 'APPROVED']]]),
                '*/messages' => Illuminate\Support\Facades\Http::response(['messages' => [['id' => 'wamid.RACE'.$hand]]]),
            ]);
            Illuminate\Support\Facades\Queue::fake();
            $doc = App\Models\SignupRequest::findOrFail($ids['requests'][0])->currentDocument();
            $out = App\Support\Signup\SignupQuoteWhatsApp::send($doc, $by);
            return 'send:'.$out['send']->id.':'.$out['state'];
        PHP;
        $this->salesLine();
        // الإرسالُ الآليّ داخلَ نافذة المحادثة وحدَها (قرارُ المالك: لا قالبَ Meta لهذا المسار) — فيُقبل هنا ليُختبر القفل
        CrmLead::whereKey($r->crm_lead_id)->update(['whatsapp_window_at' => now()]);

        $outs = $this->raceInProcesses([$send, $send], ['by' => $this->platform->id, 'requests' => [$r->id]]);

        $this->assertSame(1, SignupRequestSend::count(), implode(' | ', $outs));
        $this->assertSame($outs[0], $outs[1]);
        $this->assertStringEndsWith(':queued', $outs[0]);
    }

    public function test_two_upgrades_of_one_trial_at_once_make_one_invoice_and_no_second_shop(): void
    {
        $r = $this->draft(['subscription' => ['mode' => 'trial', 'plan_id' => null]]);
        SignupRequests::approve($r, $this->platform);
        $shop = SignupRequests::create($r->fresh(), 'trialrace', 'Pa55word!x', $this->platform)['business'];

        $start = <<<'PHP'
            return 'r:'.App\Support\Signup\SignupRequests::startConversion(App\Models\Business::findOrFail($ids['shop']), App\Models\User::findOrFail($ids['by']))->id;
        PHP;
        $outs = $this->raceInProcesses([$start, $start], ['by' => $this->platform->id, 'shop' => $shop->id]);
        $this->assertSame($outs[0], $outs[1], 'one open upgrade for a company');

        $up = SignupRequest::where('converts_business_id', $shop->id)->sole();
        $up = SignupRequests::save(array_replace_recursive((array) $up->payload, ['subscription' => ['plan_id' => $this->plans['basic']->id], 'addons' => [['addon_id' => $this->addon('pos')->id]]]), $this->platform, $up);
        \App\Support\Signup\SignupDocuments::issue($up, $this->platform);
        $up = SignupRequests::approve($up->fresh(), $this->platform);
        SignupRequests::recordPayment($up, (float) $up->total, 'تحويل', 'R', $this->platform);

        $convert = <<<'PHP'
            return 'shop:'.App\Support\Signup\SignupRequests::convert(App\Models\SignupRequest::findOrFail($ids['request']), App\Models\User::findOrFail($ids['by']))['business']->id;
        PHP;
        $outs = $this->raceInProcesses([$convert, $convert], ['by' => $this->platform->id, 'request' => $up->id]);

        $this->assertCount(1, array_filter($outs, fn ($o) => $o === 'shop:'.$shop->id), implode(' | ', $outs));
        $this->assertSame(1, DB::table('businesses')->count());
        $this->assertSame(1, DB::table('invoices')->count());
        $this->assertSame(1, DB::table('subscriptions')->count());
        $this->assertSame(1, DB::table('business_addons')->count());
    }
}
