<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Tests\TestCase;

/**
 * ═══ إشعارُ الدائن يُكتب مرّةً برمز نموذجه — في القاعدة لا في الذاكرة المؤقّتة وحدها ═══
 *
 * كان النموذجُ المُرسَل مرّتين يُحرس بقفلٍ ورقمٍ في الذاكرة المؤقّتة ليومٍ واحد: تُفرَّغ فيصدر
 * إشعارٌ ثانٍ بالطلب نفسِه. الآن الرمزُ وبصمتُه على الإشعار: الرمزُ نفسُه بالطلب نفسِه يُجاب
 * بالإشعار الأوّل، وبطلبٍ آخر يُردّ، ورمزان إشعاران. والفهرسُ الفريد (متجر، رمز) في القاعدة.
 *
 * والطلبان في اللحظة نفسها على PostgreSQL: `TheSameCreditNoteSentAtOnceOnPostgresIsWrittenOnceTest`.
 */
class ACreditNoteIsWrittenOnceByItsFormKeyTest extends TestCase
{
    use RefreshDatabase;

    private const MIGRATION = 'database/migrations/2027_01_03_090000_a_credit_note_is_written_once_by_its_form_key.php';

    /** @var array{bid: int, owner: User, invoice: CustomerInvoice} */
    private array $a;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');

        $this->a = $this->shop('owner@cn-key.om');
    }

    /** @return array{bid: int, owner: User, invoice: CustomerInvoice} */
    private function shop(string $email): array
    {
        $business = Business::create(['name' => 'متجر '.$email, 'type' => 'عام', 'status' => 'نشط']);
        $bid = (int) $business->id;
        Currency::create(['business_id' => $bid, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($bid);
        $branch = Branch::create(['business_id' => $bid, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $bid, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $bid, 'name' => 'المالك', 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $customer = Customer::create(['business_id' => $bid, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true]);

        $invoice = CustomerInvoices::create($bid, $customer, ['branch_id' => $branch->id], [
            ['description' => 'توريد', 'quantity' => 1, 'unit_price' => 40],
        ], $owner->id);

        return ['bid' => $bid, 'owner' => $owner, 'invoice' => CustomerInvoices::issue($invoice, $owner->id)];
    }

    private function note(array $extra = [], ?array $shop = null)
    {
        $s = $shop ?? $this->a;

        return $this->actingAs($s['owner'])->post(route('admin.customerInvoices.creditNote', $s['invoice']->id),
            $extra + ['amount' => 10, 'reason' => 'تصحيح', 'basis' => CustomerCreditNote::ERROR]);
    }

    private function notes(?array $shop = null): int
    {
        return CustomerCreditNote::where('business_id', ($shop ?? $this->a)['bid'])->count();
    }

    private function entries(?array $shop = null): int
    {
        return DB::table('journal_entries')->where('business_id', ($shop ?? $this->a)['bid'])->count();
    }

    public function test_the_key_and_its_fingerprint_are_written_on_the_note(): void
    {
        $this->note(['token' => 'cn-a'])->assertSessionHasNoErrors();

        $note = CustomerCreditNote::sole();
        $this->assertSame('cn-a', $note->request_key);
        $this->assertSame(CustomerInvoices::creditNoteFingerprint($this->a['bid'], (int) $this->a['invoice']->id,
            ['amount' => '10', 'basis' => CustomerCreditNote::ERROR]), $note->request_fingerprint);
    }

    public function test_a_resend_after_the_cache_is_gone_gets_the_first_note_and_writes_nothing(): void
    {
        $this->note(['token' => 'cn-lost'])->assertSessionHasNoErrors();
        $entries = $this->entries();
        // الذاكرةُ المؤقّتة فُرّغت (نشرٌ أو خادمٌ آخر) — كان هذا يُصدر إشعارًا ثانيًا
        Cache::flush();

        $number = CustomerCreditNote::sole()->number;
        $this->note(['token' => 'cn-lost'])->assertSessionHasNoErrors()
            ->assertSessionHas('toast.msg', __('أُصدر إشعار الدائن :n', ['n' => $number]));
        $this->assertSame([1, $entries], [$this->notes(), $this->entries()]);
    }

    public function test_a_full_note_resent_after_its_commit_is_answered_as_written(): void
    {
        // الإشعارُ الأوّل جعل الباقي صفرًا: لو سُئل الحدُّ قبل الرمز لرُدّ عن إشعارٍ صدر
        $this->note(['token' => 'cn-full', 'amount' => 40])->assertSessionHasNoErrors();
        Cache::flush();

        $this->note(['token' => 'cn-full', 'amount' => 40])->assertSessionHasNoErrors();
        $this->assertSame(1, $this->notes());
    }

    public function test_the_same_key_with_other_note_data_is_refused_and_writes_nothing(): void
    {
        $this->note(['token' => 'cn-other'])->assertSessionHasNoErrors();
        Cache::flush();
        $entries = $this->entries();

        foreach ([['amount' => 11], ['basis' => CustomerCreditNote::DISCOUNT]] as $other) {
            $this->note($other + ['token' => 'cn-other'])
                ->assertSessionHasErrors(['amount' => __('هذا النموذج أصدر إشعارًا بطلبٍ آخر — حدّث الصفحة ثم أعد إصدار الإشعار.')]);
        }
        $this->assertSame([1, $entries], [$this->notes(), $this->entries()]);
        $this->assertSame(10.0, (float) CustomerCreditNote::sole()->amount);
    }

    public function test_two_genuine_notes_with_their_own_keys_are_both_written(): void
    {
        $this->note(['token' => 'cn-1'])->assertSessionHasNoErrors();
        $this->note(['token' => 'cn-2'])->assertSessionHasNoErrors();

        $this->assertSame(2, $this->notes());
    }

    public function test_the_same_key_in_two_shops_does_not_collide(): void
    {
        $b = $this->shop('owner-b@cn-key.om');
        $this->note(['token' => 'cn-shared'])->assertSessionHasNoErrors();
        $this->note(['token' => 'cn-shared'], $b)->assertSessionHasNoErrors();

        $this->assertSame([1, 1], [$this->notes(), $this->notes($b)]);
    }

    public function test_the_service_answers_the_same_key_with_the_same_note_and_refuses_another_request(): void
    {
        $invoice = $this->a['invoice'];
        $fp = CustomerInvoices::creditNoteFingerprint($this->a['bid'], (int) $invoice->id, ['amount' => 5, 'basis' => CustomerCreditNote::ERROR]);
        $issue = fn (float $amount, string $fp) => CustomerInvoices::creditNote($invoice->fresh(), $amount, 0, 'تصحيح', $this->a['owner']->id,
            basis: CustomerCreditNote::ERROR, requestKey: 'svc', requestFingerprint: $fp);

        $first = $issue(5, $fp);
        $entries = $this->entries();
        $this->assertSame((int) $first->id, (int) $issue(5, $fp)->id);
        $this->assertSame([1, $entries], [$this->notes(), $this->entries()]);

        try {
            $issue(6, CustomerInvoices::creditNoteFingerprint($this->a['bid'], (int) $invoice->id, ['amount' => 6, 'basis' => CustomerCreditNote::ERROR]));
            $this->fail('كُتب إشعارٌ آخر برمزٍ كتب إشعارًا');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('بطلبٍ آخر', $e->getMessage());
        }
        $this->assertSame([1, $entries], [$this->notes(), $this->entries()]);
    }

    public function test_a_note_without_a_key_is_written_as_before_and_old_notes_stay_keyless(): void
    {
        $invoice = $this->a['invoice'];
        foreach ([1, 2] as $_) {
            CustomerInvoices::creditNote($invoice->fresh(), 5, 0, 'تصحيح', $this->a['owner']->id, basis: CustomerCreditNote::ERROR);
        }

        $this->assertSame(2, CustomerCreditNote::whereNull('request_key')->whereNull('request_fingerprint')->count());
    }

    public function test_the_fingerprint_reads_the_request_not_its_spelling(): void
    {
        $fp = fn (array $d) => CustomerInvoices::creditNoteFingerprint(1, 2, $d);
        $base = ['amount' => '10', 'basis' => 'return', 'pieces' => ['5' => ['quantity' => '1', 'sellable' => 1], '3' => ['quantity' => 0]]];

        $this->assertSame($fp($base), $fp(['basis' => 'return', 'amount' => 10.0, 'reason' => 'غيرُه', 'pieces' => [3 => ['quantity' => '0'], 5 => ['sellable' => '1', 'quantity' => 1]]]));
        $this->assertNotSame($fp($base), $fp(['pieces' => [5 => ['quantity' => 2, 'sellable' => 1], 3 => ['quantity' => 0]]] + $base));
        $this->assertNotSame($fp($base), $fp(['amount' => 10.001] + $base));
        $this->assertNotSame($fp($base), CustomerInvoices::creditNoteFingerprint(1, 3, $base));
    }

    public function test_the_database_refuses_a_second_note_with_the_same_key_in_one_shop(): void
    {
        $this->note(['token' => 'cn-db'])->assertSessionHasNoErrors();
        $row = (array) DB::table('customer_credit_notes')->where('request_key', 'cn-db')->first();

        $this->expectException(UniqueConstraintViolationException::class);
        DB::table('customer_credit_notes')->insert(['number' => $row['number'].'-x'] + Arr::except($row, ['id', 'number']));
    }

    public function test_the_migration_goes_down_and_up_over_old_rows_and_refuses_duplicate_keys(): void
    {
        $invoice = $this->a['invoice'];
        foreach ([1, 2] as $_) {
            CustomerInvoices::creditNote($invoice->fresh(), 5, 0, 'قديم', $this->a['owner']->id, basis: CustomerCreditNote::ERROR);
        }
        $old = $this->notes();
        $migration = require base_path(self::MIGRATION);

        $migration->down();
        $this->assertFalse(Schema::hasColumn('customer_credit_notes', 'request_key'));
        $migration->up();
        $this->assertTrue(Schema::hasColumn('customer_credit_notes', 'request_fingerprint'));
        $this->assertSame($old, $this->notes(), 'لم يُمسّ صفٌّ قديم');

        // ورمزٌ مكرَّرٌ قبل الفهرس يوقفها — ولا يُحذف شيء
        $migration->down();
        Schema::table('customer_credit_notes', fn ($t) => $t->string('request_key', 64)->nullable());
        DB::table('customer_credit_notes')->where('business_id', $this->a['bid'])->update(['request_key' => 'twice']);
        try {
            $migration->up();
            $this->fail('بُني الفهرسُ فوق رمزٍ مكرَّر');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString($this->a['bid'].':twice', $e->getMessage());
        }
        $this->assertSame($old, CustomerCreditNote::where('request_key', 'twice')->count(), 'لم يُحذف صفٌّ ولم يُدمج');

        // ولا ينزل وفيه رموز
        try {
            $migration->down();
            $this->fail('نزلت الهجرةُ وفي القاعدة رموز');
        } catch (RuntimeException) {
        }
    }
}
