<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Setting;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Tests\TestCase;

/**
 * ═══ المصروفُ اليدويّ يُكتب مرّةً بمفتاحه — ولا شيءَ غيرُ المفتاح ═══
 *
 * نموذجُ المصروف يرسل مفتاحًا خفيًّا يبقى حتّى يُرى النجاح. فالمفتاحُ نفسُه بالطلب نفسِه يُجاب بما كُتب
 * أوّلَ مرّة (لا مصروفَ ولا حركةَ ولا قيدَ ولا خصمَ ولا مرجعَ ولا مرفقَ ثانيًا)؛ وبطلبٍ آخر يُردّ؛ ومفتاحان
 * مصروفان ولو تطابقا؛ وبلا مفتاحٍ يُكتب كما كان. والفهرسُ الفريد (متجر، مفتاح) خطُّ الدفاع الأخير.
 *
 * والطلبان في اللحظة نفسها على PostgreSQL: `TheSameManualExpenseSentAtOnceWritesOnceTest`.
 */
class AManualExpenseIsWrittenOnceByItsFormKeyTest extends TestCase
{
    use RefreshDatabase;

    private const MIGRATION = 'database/migrations/2027_01_11_090000_a_manual_expense_is_written_once_by_its_form_key.php';

    private const KEY = 'a1b2c3d4-0000-4000-8000-000000000001';

    /** @var array{bid: int, owner: User} */
    private array $a;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->a = $this->shop('owner@expense-key.om');
    }

    /** @return array{bid: int, owner: User} */
    private function shop(string $email): array
    {
        $business = Business::create(['name' => 'متجر '.$email, 'type' => 'عام', 'status' => 'نشط']);
        $bid = (int) $business->id;
        Currency::create(['business_id' => $bid, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($bid);
        Branch::create(['business_id' => $bid, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $bid, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $bid, 'name' => 'المالك', 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        return ['bid' => $bid, 'owner' => $owner];
    }

    /** @param array<string, mixed> $over */
    private function save(array $over = [], ?array $shop = null)
    {
        $shop ??= $this->a;

        return $this->actingAs($shop['owner'])->post(route('admin.expenses.store'), $over + [
            'type' => 'إيجار', 'amount' => '12.500', 'method' => 'نقدي', 'spent_at' => '2027-01-05',
        ]);
    }

    /** @return array{expenses: int, moves: int, entries: int, cash_out: float} */
    private function books(?int $bid = null): array
    {
        $bid ??= $this->a['bid'];
        $cash = Ledger::account($bid, 'cash');

        return [
            'expenses' => Expense::withTrashed()->where('business_id', $bid)->count(),
            'moves' => Transaction::where('business_id', $bid)->count(),
            'entries' => JournalEntry::where('business_id', $bid)->count(),
            'cash_out' => round((float) DB::table('journal_lines')->where('account_id', $cash->id)->sum('credit') - (float) DB::table('journal_lines')->where('account_id', $cash->id)->sum('debit'), 3),
        ];
    }

    public function test_the_same_request_sent_twice_writes_one_expense_one_movement_one_entry_and_one_deduction(): void
    {
        $this->save(['request_key' => self::KEY])->assertSessionHasNoErrors();
        $first = $this->books();
        $this->assertSame(['expenses' => 1, 'moves' => 1, 'entries' => 1, 'cash_out' => 12.5], $first);

        $again = $this->save(['request_key' => self::KEY]);
        $again->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'info');
        $this->assertStringContainsString('EXP-1001', (string) session('toast.msg'));

        $this->assertSame($first, $this->books(), 'الإعادةُ كتبت شيئًا');
        $this->assertSame(self::KEY, Expense::firstOrFail()->request_key);
    }

    public function test_a_response_lost_after_success_then_resent_whole_with_its_attachment_writes_nothing_twice(): void
    {
        $file = fn () => UploadedFile::fake()->createWithContent('bill.pdf', "%PDF-1.4\n%%EOF\n");
        $this->save(['request_key' => self::KEY, 'attachment' => $file()])->assertSessionHasNoErrors();
        $files = Storage::disk('local')->allFiles();
        $this->assertCount(1, $files);
        $first = $this->books();

        $this->save(['request_key' => self::KEY, 'attachment' => $file()])->assertSessionHas('toast.type', 'info');

        $this->assertSame($first, $this->books());
        $this->assertSame($files, Storage::disk('local')->allFiles(), 'مرفقٌ مكرَّر على القرص');
        $this->assertSame(1, Expense::whereNotNull('attachment')->count());
    }

    public function test_two_real_identical_expenses_with_two_keys_are_both_written(): void
    {
        $this->save(['request_key' => self::KEY])->assertSessionHas('toast.type', 'success');
        $this->save(['request_key' => 'a1b2c3d4-0000-4000-8000-000000000002'])->assertSessionHas('toast.type', 'success');

        $this->assertSame(['expenses' => 2, 'moves' => 2, 'entries' => 2, 'cash_out' => 25.0], $this->books());
        $this->assertSame(['EXP-1001', 'EXP-1002'], Expense::orderBy('id')->pluck('reference')->all());
    }

    public function test_a_request_without_a_key_works_as_it_always_did_and_twice_writes_twice(): void
    {
        $this->save()->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'success');
        $this->save()->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'success');

        $this->assertSame(['expenses' => 2, 'moves' => 2, 'entries' => 2, 'cash_out' => 25.0], $this->books());
        $this->assertSame(2, Expense::whereNull('request_key')->whereNull('request_fingerprint')->count());
    }

    public function test_the_same_key_with_other_details_writes_nothing_and_says_so(): void
    {
        $this->save(['request_key' => self::KEY])->assertSessionHasNoErrors();
        $first = $this->books();

        foreach ([['amount' => '99.000'], ['type' => 'كهرباء'], ['method' => 'تحويل بنكي'], ['status' => 'غير مدفوع']] as $other) {
            $this->save(['request_key' => self::KEY] + $other)->assertSessionHasErrors('amount');
            $this->assertSame($first, $this->books(), 'مفتاحٌ بتفاصيل أخرى كتب');
        }
        $this->assertSame('12.500', Expense::firstOrFail()->amount);
    }

    public function test_the_same_key_by_another_hand_of_the_shop_is_refused_not_replayed(): void
    {
        $this->save(['request_key' => self::KEY])->assertSessionHasNoErrors();
        $other = User::create(['business_id' => $this->a['bid'], 'name' => 'موظف', 'email' => 'staff@expense-key.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $first = $this->books();

        $this->save(['request_key' => self::KEY], ['bid' => $this->a['bid'], 'owner' => $other])->assertSessionHasErrors('amount');
        $this->assertSame($first, $this->books());
    }

    public function test_a_deleted_expense_is_not_recreated_by_resending_its_request(): void
    {
        $this->save(['request_key' => self::KEY])->assertSessionHasNoErrors();
        Expense::firstOrFail()->delete();
        $before = Expense::withTrashed()->count();

        $this->save(['request_key' => self::KEY])->assertSessionHas('toast.type', 'info');

        $this->assertSame($before, Expense::withTrashed()->count());
        $this->assertSame(0, Expense::count());
    }

    public function test_the_same_key_in_two_shops_is_two_independent_expenses(): void
    {
        $b = $this->shop('owner@expense-key-b.om');
        $this->save(['request_key' => self::KEY])->assertSessionHas('toast.type', 'success');
        $this->save(['request_key' => self::KEY], $b)->assertSessionHas('toast.type', 'success');

        $this->assertSame(1, $this->books($this->a['bid'])['expenses']);
        $this->assertSame(1, $this->books($b['bid'])['expenses']);
    }

    public function test_a_key_of_the_wrong_shape_is_refused_and_never_echoed(): void
    {
        foreach (['short', str_repeat('a', 65), 'has space in it!!', '<script>alert(1)</script>'] as $bad) {
            $r = $this->save(['request_key' => $bad]);
            $r->assertSessionHasErrors('request_key');
            $this->assertStringNotContainsString('<script>', (string) session('toast.msg'));
        }
        $this->assertSame(0, Expense::count());
    }

    public function test_a_past_expense_without_a_key_is_untouched_by_the_migration(): void
    {
        $migration = require base_path(self::MIGRATION);
        $migration->down();
        $this->assertFalse(Schema::hasColumn('expenses', 'request_key'));

        $id = DB::table('expenses')->insertGetId(['business_id' => $this->a['bid'], 'type' => 'قديم', 'amount' => '3.250', 'method' => 'نقدي', 'status' => 'مدفوع', 'spent_at' => '2026-11-01', 'reference' => 'EXP-1001', 'employee_name' => 'x', 'created_at' => '2026-11-01 10:00:00', 'updated_at' => '2026-11-01 10:00:00']);
        $before = (array) DB::table('expenses')->find($id);

        $migration->up();

        $after = (array) DB::table('expenses')->find($id);
        $this->assertNull($after['request_key']);
        $this->assertNull($after['request_fingerprint']);
        unset($after['request_key'], $after['request_fingerprint']);
        $this->assertSame($before, $after, 'المصروفُ التاريخيّ تغيّر');
        $this->assertTrue(Schema::hasIndex('expenses', ['business_id', 'request_key'], 'unique'));
        $migration->up(); // مرّتين بلا خطأ
    }

    public function test_the_migration_refuses_to_build_over_duplicate_keys_and_down_refuses_while_keys_exist(): void
    {
        $migration = require base_path(self::MIGRATION);
        $migration->down();
        $row = fn (string $ref) => ['business_id' => $this->a['bid'], 'type' => 'ق', 'amount' => '1.000', 'method' => 'نقدي', 'status' => 'مدفوع', 'spent_at' => '2026-11-01', 'reference' => $ref];
        Schema::table('expenses', fn ($t) => $t->string('request_key', 64)->nullable());
        DB::table('expenses')->insert([$row('EXP-1') + ['request_key' => 'dup-key-0001'], $row('EXP-2') + ['request_key' => 'dup-key-0001']]);

        try {
            $migration->up();
            $this->fail('بُني الفهرسُ فوق مفتاحٍ مكرَّر');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('dup-key-0001', $e->getMessage());
        }
        $this->assertSame(2, DB::table('expenses')->count(), 'حُذف صفٌّ');

        DB::table('expenses')->where('reference', 'EXP-2')->update(['request_key' => null]);
        $migration->up();
        $this->expectException(RuntimeException::class);
        $migration->down();
    }

    public function test_the_unique_index_alone_stops_a_second_write_of_one_key_in_one_shop(): void
    {
        $this->save(['request_key' => self::KEY])->assertSessionHasNoErrors();
        $this->expectException(UniqueConstraintViolationException::class);
        Expense::create(['business_id' => $this->a['bid'], 'type' => 'x', 'amount' => '1.000', 'method' => 'نقدي', 'status' => 'مدفوع', 'spent_at' => '2027-01-05', 'reference' => 'EXP-9', 'request_key' => self::KEY]);
    }
}
