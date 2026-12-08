<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\Ledger;
use App\Support\SupplierInvoices;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Tests\TestCase;

/**
 * ═══ سدادُ المورّد يُكتب مرّةً بمفتاحه — ولا شيءَ غيرُ المفتاح ═══
 *
 * نافذةُ السداد ترسل مفتاحًا خفيًّا يولد مع كلّ سدادٍ جديد ويبقى عند الإعادة. فالمفتاحُ نفسُه بالطلب
 * نفسِه يُجاب بما كُتب أوّلَ مرّة؛ وبطلبٍ آخر يُردّ؛ ومفتاحان سدادان ولو تطابقا. وبلا مفتاحٍ لا سداد.
 * والفهرسُ الفريد (متجر، مفتاح) في القاعدة نفسِها — فالمفتاحُ نفسُه في متجرين لا يصطدم.
 *
 * والطلبان في اللحظة نفسها على PostgreSQL: `TheSameMoneyDoorSentAtOnceWritesOnceTest`.
 */
class ASupplierPaymentIsWrittenOnceByItsKeyTest extends TestCase
{
    use RefreshDatabase;

    private const MIGRATION = 'database/migrations/2026_12_31_090000_a_supplier_payment_is_written_once.php';

    /** @var array{bid: int, owner: User, branch: Branch, invoice: SupplierInvoice} */
    private array $a;

    protected function setUp(): void
    {
        parent::setUp();

        $this->a = $this->shop('owner@supplier-key.om', 40);
    }

    /** @return array{bid: int, owner: User, branch: Branch, invoice: SupplierInvoice} */
    private function shop(string $email, float $subtotal): array
    {
        $business = Business::create(['name' => 'متجر '.$email, 'type' => 'عام', 'status' => 'نشط']);
        $bid = (int) $business->id;
        Currency::create(['business_id' => $bid, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($bid);
        $branch = Branch::create(['business_id' => $bid, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $bid, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $bid, 'name' => 'المالك', 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        $supplier = Supplier::create(['business_id' => $bid, 'name' => 'مورّد الورق']);
        $invoice = SupplierInvoices::create($bid, ['supplier_id' => $supplier->id, 'supplier_ref' => 'PP-'.$bid, 'issued_at' => '2027-02-10', 'subtotal' => $subtotal], $owner);
        SupplierInvoices::approve($invoice, $owner, 'بلا أمر شراء');
        $this->assertSame(SupplierInvoices::APPROVED, $invoice->fresh()->approval_status, 'الضابط: سندٌ معتمد');

        return ['bid' => $bid, 'owner' => $owner, 'branch' => $branch, 'invoice' => $invoice];
    }

    private function pay(array $extra = [], ?array $shop = null)
    {
        $s = $shop ?? $this->a;

        return $this->actingAs($s['owner'])->withSession(['current_branch' => $s['branch']->id])
            ->post(route('admin.purchases.invoices.pay', $s['invoice']->id), $extra + ['amount' => 10, 'paid_at' => '2027-02-11', 'from' => 'cash']);
    }

    private function payments(?array $shop = null): int
    {
        return DB::table('journal_entries')->where('business_id', ($shop ?? $this->a)['bid'])->where('source', 'سداد مورّد')->count();
    }

    private function paid(?array $shop = null): float
    {
        return (float) ($shop ?? $this->a)['invoice']->fresh()->paid;
    }

    public function test_two_genuine_identical_payments_with_their_own_keys_are_both_written(): void
    {
        $this->pay(['request_key' => 'pay-first'])->assertSessionHasNoErrors();
        $this->pay(['request_key' => 'pay-second'])->assertSessionHasNoErrors();

        $this->assertSame(20.0, $this->paid(), 'سدادان حقيقيّان لا يُدمجان');
        $this->assertSame(2, $this->payments());
        $this->assertSame(['pay-first', 'pay-second'], DB::table('journal_entries')->where('business_id', $this->a['bid'])
            ->where('source', 'سداد مورّد')->orderBy('id')->pluck('request_key')->all(), 'كلُّ قيدٍ يحمل مفتاحَه');
    }

    public function test_a_resend_after_the_commit_whose_answer_was_lost_gets_the_first_answer_and_writes_nothing(): void
    {
        // الأوّلُ التزم، والردُّ ضاع في الطريق — فالمتصفّحُ يعيد الطلبَ نفسَه بمفتاحه
        $this->pay(['request_key' => 'pay-once'])->assertSessionHasNoErrors()->assertSessionHas('toast.msg', __('سُجّل السداد'));
        $cash = round(Ledger::balance($this->a['bid'], 'cash'), 3);

        $this->pay(['request_key' => 'pay-once'])->assertSessionHasNoErrors()
            ->assertSessionHas('toast', ['msg' => __('سُجّل السداد'), 'type' => 'success']);

        $this->assertSame(10.0, $this->paid());
        $this->assertSame(1, $this->payments());
        $this->assertSame($cash, round(Ledger::balance($this->a['bid'], 'cash'), 3), 'لم يخرج من الصندوق شيءٌ ثانٍ');
    }

    public function test_a_full_payment_resent_after_its_commit_is_still_answered_as_written(): void
    {
        $this->pay(['request_key' => 'pay-all', 'amount' => 40])->assertSessionHasNoErrors();
        $this->assertSame(0.0, round($this->a['invoice']->fresh()->outstanding(), 3), 'الضابط: سُدّد كلُّه');

        // المستحقُّ صار صفرًا — والإعادةُ تُجاب بما كُتب لا بـ«المستحقّ صفر»
        $this->pay(['request_key' => 'pay-all', 'amount' => 40])->assertSessionHasNoErrors()
            ->assertSessionHas('toast.msg', __('سُجّل السداد'));
        $this->assertSame(1, $this->payments());
    }

    public function test_the_same_key_with_other_payment_data_is_refused_and_writes_nothing(): void
    {
        $this->pay(['request_key' => 'pay-moved'])->assertSessionHasNoErrors();

        foreach ([['amount' => 15], ['paid_at' => '2027-02-12'], ['from' => 'bank']] as $other) {
            $this->pay(['request_key' => 'pay-moved'] + $other)
                ->assertSessionHasErrors(['amount' => __('حدّث الصفحة ثم أعد تسجيل السداد.')]);
        }

        $this->assertSame(10.0, $this->paid());
        $this->assertSame(1, $this->payments());
    }

    public function test_the_same_key_in_two_shops_does_not_collide(): void
    {
        $b = $this->shop('owner@supplier-key-b.om', 40);

        $this->pay(['request_key' => 'pay-shared'])->assertSessionHasNoErrors();
        $this->pay(['request_key' => 'pay-shared'], $b)->assertSessionHasNoErrors();

        $this->assertSame([10.0, 10.0], [$this->paid(), $this->paid($b)], 'كلُّ متجرٍ سدّد سدادَه');
        $this->assertSame([1, 1], [$this->payments(), $this->payments($b)]);
    }

    public function test_a_retry_after_a_rolled_back_attempt_writes_once(): void
    {
        // المحاولةُ الأولى تسقط بعد أن كتبت قيدَها وقبل أن تلتزم — فتعود كلُّها
        $failed = false;
        Event::listen(QueryExecuted::class, function (QueryExecuted $q) use (&$failed) {
            if (! $failed && str_starts_with(strtolower($q->sql), 'insert into "journal_lines"')) {
                $failed = true;
                throw new RuntimeException('انقطع الاتّصال');
            }
        });

        $this->pay(['request_key' => 'pay-retry'])->assertSessionHasErrors('amount');
        $this->assertTrue($failed, 'الضابط: سقطت الأولى');
        $this->assertSame(0, $this->payments(), 'لم يبقَ من الأولى شيء');
        $this->assertSame(0.0, $this->paid());
        $this->assertSame(0, DB::table('journal_entries')->where('request_key', 'pay-retry')->count(), 'ولا مفتاحُها');

        $this->pay(['request_key' => 'pay-retry'])->assertSessionHasNoErrors()->assertSessionHas('toast.msg', __('سُجّل السداد'));
        $this->assertSame(10.0, $this->paid());
        $this->assertSame(1, $this->payments());
    }

    public function test_a_payment_without_a_key_is_refused(): void
    {
        $this->pay()->assertSessionHasErrors(['request_key' => __('حدّث الصفحة ثم أعد تسجيل السداد.')]);
        $this->pay(['request_key' => ''])->assertSessionHasErrors('request_key');

        $this->assertSame(0, $this->payments());
        $this->assertSame(0.0, $this->paid());
    }

    public function test_the_database_refuses_a_second_entry_with_the_same_key_in_one_shop(): void
    {
        $this->pay(['request_key' => 'pay-db'])->assertSessionHasNoErrors();
        $row = (array) DB::table('journal_entries')->where('request_key', 'pay-db')->first();

        $this->expectException(UniqueConstraintViolationException::class);
        DB::table('journal_entries')->insert(['number' => $row['number'].'-x'] + Arr::except($row, ['id', 'number']));
    }

    public function test_the_migration_goes_down_and_up_over_old_rows_and_refuses_duplicate_keys(): void
    {
        // قيودٌ قديمةٌ بلا مفتاح
        $this->actingAs($this->a['owner']);
        Ledger::post($this->a['bid'], 'قيدٌ قديم', [['account' => 'cash', 'debit' => 5], ['account' => 'payable', 'credit' => 5]]);
        $old = DB::table('journal_entries')->where('business_id', $this->a['bid'])->count();
        $migration = require base_path(self::MIGRATION);

        $migration->down();
        $this->assertFalse(Schema::hasColumn('journal_entries', 'request_key'));
        $migration->up();
        $this->assertTrue(Schema::hasColumn('journal_entries', 'request_key'));
        $this->assertSame($old, DB::table('journal_entries')->where('business_id', $this->a['bid'])->count(), 'لم يُمسّ صفٌّ قديم');

        // ومفتاحٌ مكرَّرٌ قبل الفهرس يوقفها — ولا يُحذف شيء
        $migration->down();
        Schema::table('journal_entries', fn ($t) => $t->string('request_key', 64)->nullable());
        DB::table('journal_entries')->where('business_id', $this->a['bid'])->update(['request_key' => 'twice']);
        try {
            $migration->up();
            $this->fail('بُني الفهرسُ فوق مفتاحٍ مكرَّر');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString($this->a['bid'].':twice', $e->getMessage());
        }
        $this->assertSame($old, DB::table('journal_entries')->where('business_id', $this->a['bid'])->where('request_key', 'twice')->count(), 'لم يُحذف صفٌّ ولم يُدمج');

        // ولا ينزل وفيه مفاتيح
        try {
            $migration->down();
            $this->fail('نزلت الهجرةُ وفي القاعدة مفاتيح');
        } catch (RuntimeException) {
        }
    }
}
