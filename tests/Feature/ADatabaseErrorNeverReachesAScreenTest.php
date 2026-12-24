<?php

namespace Tests\Feature;

use App\Jobs\SendWhatsAppMessage;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerPayment;
use App\Models\Expense;
use App\Models\Project;
use App\Models\Quotation;
use App\Models\User;
use App\Models\WhatsAppMessage;
use App\Support\Ledger;
use App\Support\Refusal;
use App\Support\WhatsAppStatus;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use PDOException;
use RuntimeException;
use Tests\TestCase;

/**
 * خطأُ القاعدة لا يبلغ شاشة.
 *
 * `QueryException` ترث `RuntimeException`، فكلُّ `catch (RuntimeException $e)` يعرض
 * `$e->getMessage()` كان يعرض نصَّ SQL بقيمه ومضيفِ القاعدة ومنفذها واسمها — ولا يُقيَّد
 * في السجلّ شيء. والرفضُ المكتوبُ ليُقرأ يبقى كما هو.
 */
class ADatabaseErrorNeverReachesAScreenTest extends TestCase
{
    use RefreshDatabase;

    private const SAID = 'تعذّر إتمام العمليّة الآن — أعد المحاولة، وإن تكرّر ذلك فتواصل مع الدعم.';

    private Business $shop;

    private Customer $buyer;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'محل ورد', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Ledger::seedChart($this->shop->id);
        $this->buyer = Customer::create(['business_id' => $this->shop->id, 'name' => 'مصنع صحار', 'phone' => '91234567']);
        $this->actingAs(User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@shop.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]));
        Exceptions::fake();
    }

    /** عطبُ قاعدةٍ حقيقيّ لحظةَ الكتابة: جملةٌ فيها قيمةٌ من بيانات العميل */
    private function breakOn(string $model): void
    {
        $model::creating(fn () => DB::select('select * from جدول_لا_وجود_له where phone = ?', ['91234567']));
    }

    private function hidden(TestResponse $response, string $field): void
    {
        $response->assertSessionHasErrors([$field => self::SAID]);
        $seen = json_encode(session()->all(), JSON_UNESCAPED_UNICODE).$response->getContent();
        foreach (['SQLSTATE', 'select *', 'جدول_لا_وجود_له', 'Connection:', 'Database:'] as $leak) {
            $this->assertStringNotContainsString($leak, $seen, "بلغ الشاشةَ «{$leak}»");
        }
        // والعطبُ يُقيَّد كاملًا لمن يصلحه — مرّةً ولو قيل في الحقل والتنبيه
        Exceptions::assertReportedCount(1);
        Exceptions::assertReported(fn (QueryException $e) => str_contains($e->getMessage(), 'جدول_لا_وجود_له'));
    }

    /** رسالةٌ سقطت مهمّتُها بعطبٍ في القاعدة: سببُها يُخزَّن على صفّها ويقرؤه التاجر */
    public function test_a_failed_whatsapp_message_hides_it(): void
    {
        $queued = fn (string $key) => WhatsAppMessage::create([
            'business_id' => $this->shop->id, 'recipient_phone' => '96891234567', 'event_type' => 'test', 'source_mode' => 'abaad_shared', 'template_name' => 'probe',
            'language_code' => 'ar', 'dedupe_key' => $key, 'status' => WhatsAppStatus::QUEUED, 'quota_consumed' => false,
        ]);
        $message = $queued('probe:db');
        (new SendWhatsAppMessage($message->id))->failed(new QueryException('pgsql', 'select * from جدول_لا_وجود_له where phone = ?', ['91234567'], new PDOException('SQLSTATE[42P01]: Undefined table')));

        $this->assertSame(WhatsAppStatus::FAILED, $message->fresh()->status);
        $this->assertSame(self::SAID, $message->fresh()->error_message);
        Exceptions::assertReported(fn (QueryException $e) => str_contains($e->getMessage(), 'جدول_لا_وجود_له'));

        // وشاشةُ التاجر نفسُها: تعرض السببَ المكتوب ولا شيءَ من نصّ القاعدة
        $screen = json_encode($this->get(route('admin.integrations.whatsapp'))->assertOk()->inertiaProps('automation.delivery'), JSON_UNESCAPED_UNICODE);
        $this->assertStringContainsString(self::SAID, $screen);
        foreach (['SQLSTATE', 'select *', 'جدول_لا_وجود_له'] as $leak) {
            $this->assertStringNotContainsString($leak, $screen);
        }

        // وسببٌ ليس من القاعدة يبقى كما قيل
        $other = $queued('probe:other');
        (new SendWhatsAppMessage($other->id))->failed(new RuntimeException('انتهت المهلة'));
        $this->assertSame('انتهت المهلة', $other->fresh()->error_message);
    }

    public function test_a_quotation_hides_it(): void
    {
        $this->breakOn(Quotation::class);
        $this->hidden($this->post(route('admin.quotations.store'), [
            'customer_id' => $this->buyer->id, 'items' => [['description' => 'نقل', 'quantity' => 1, 'unit_price' => 5]],
        ]), 'items');
    }

    public function test_a_project_hides_it(): void
    {
        $this->breakOn(Project::class);
        $this->hidden($this->post(route('admin.projects.store'), ['name' => 'مشروع']), 'name');
    }

    public function test_a_collection_hides_it(): void
    {
        $this->breakOn(CustomerPayment::class);
        $this->hidden($this->post(route('admin.customerPayments.store'), [
            'customer_id' => $this->buyer->id, 'amount' => 5, 'method' => 'نقدي', 'request_key' => (string) Str::uuid(),
        ]), 'amount');
    }

    public function test_an_expense_hides_it_from_the_field_and_from_the_shops_own_log(): void
    {
        $this->breakOn(Expense::class);
        $this->hidden($this->post(route('admin.expenses.store'), [
            'type' => 'أخرى', 'amount' => 5, 'method' => 'نقدي', 'spent_at' => now()->toDateString(), 'status' => 'مدفوع',
        ]), 'amount');
        $this->assertSame(0, DB::table('activity_logs')->where('description', 'like', '%SQLSTATE%')->count());
    }

    /** الحالُ الذي كُشف به: مبلغٌ يفيض عن عمود الإجماليّ — SQLite لا يضبط سعةَ العمود */
    public function test_an_amount_wider_than_its_column_is_said_without_the_sql(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            $this->markTestSkipped('سعةُ العمود يضبطها PostgreSQL وحده.');
        }
        $response = $this->post(route('admin.quotations.store'), [
            'customer_id' => $this->buyer->id, 'items' => [['description' => 'نقل', 'quantity' => 9999999, 'unit_price' => 99999999]],
        ]);
        $response->assertSessionHasErrors(['items' => self::SAID]);
        $this->assertStringNotContainsString('SQLSTATE', json_encode(session()->all()));
        $this->assertSame(0, Quotation::count());
    }

    public function test_our_own_refusal_is_said_word_for_word_and_is_not_reported(): void
    {
        $this->assertSame('العرض محوَّلٌ من قبل', Refusal::message(new RuntimeException('العرض محوَّلٌ من قبل')));
        Exceptions::assertNothingReported();
    }

    public function test_a_database_error_wrapped_in_a_refusal_is_still_hidden(): void
    {
        try {
            DB::select('select * from جدول_لا_وجود_له');
        } catch (QueryException $e) {
            $this->assertSame(self::SAID, Refusal::message(new RuntimeException('سقط: '.$e->getMessage(), 0, $e)));
            // ومن لفّه بنصٍّ كتبه هو يُقال نصُّه
            $this->assertSame('مدفوعةٌ حُجزت للتوّ', Refusal::message(new RuntimeException('مدفوعةٌ حُجزت للتوّ', 0, $e)));
        }
    }

    /**
     * الحارس: قوسٌ واسعٌ في متحكّمٍ يسأل `Refusal::message` ولا يقرأ `getMessage()` بنفسه.
     * (ما يُكتب في `Log` لنا لا للشاشة.)
     */
    public function test_no_controller_reads_a_wide_exceptions_text_itself(): void
    {
        $wide = ['RuntimeException', 'Exception', 'Throwable', 'PDOException', 'QueryException'];
        $found = [];
        foreach (File::allFiles(app_path('Http')) as $file) {
            $source = $file->getContents();
            preg_match_all('/catch\s*\(([^)$]+)\$(\w+)\)\s*\{/', $source, $catches, PREG_SET_ORDER | PREG_OFFSET_CAPTURE);
            foreach ($catches as [$head, $types, $name]) {
                $types = array_map(fn ($t) => ltrim(trim($t), '\\'), explode('|', $types[0]));
                if (! array_intersect($types, $wide)) {
                    continue;
                }
                $at = $start = $head[1] + strlen($head[0]);
                for ($depth = 1; $depth > 0; $at++) {
                    $depth += ['{' => 1, '}' => -1][$source[$at]] ?? 0;
                }
                foreach (explode("\n", substr($source, $start, $at - $start)) as $line) {
                    if (str_contains($line, '$'.$name[0].'->getMessage()') && ! str_contains($line, 'Log::')) {
                        $found[] = $file->getRelativePathname().': '.trim($line);
                    }
                }
            }
        }
        $this->assertSame([], $found, 'نصُّ استثناءٍ واسعٍ يُعرض كما هو — استعمل App\Support\Refusal::message');
    }
}
