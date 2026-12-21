<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Books;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * مرجعُ المصروف (EXP) ومرجعُ حركته (TRX) لا يُعطيان مرّتين — ولو حُذف صاحبُهما.
 *
 * ═══ ما كان ═══
 *
 * المرجعُ التالي «آخرُ مرجعٍ + ١»، والآخِرُ يُقرأ من غير المحذوف. فإن حُذف آخرُ مصروفٍ (وهو في السلّة
 * يُستعاد) أخذ المصروفُ الجديد مرجعَه نفسَه — وبعد الاستعادة مصروفان بمرجعٍ واحد، وحركتان بمرجعٍ واحد:
 * التاجر لا يعرف أيَّ صفٍّ يُصحّح. (والسباقُ بين يدين في اللحظة نفسها يثبته
 * `TwoHandsSavingAnExpenseAtOnceBothFinishTest` على PostgreSQL.)
 *
 * ═══ ما يثبته ═══
 *   1. بعد حذف آخر مصروف: الجديد يأخذ الرقم الذي يليه، من شاشة المصروفات ومن شاشة الماليّة.
 *   2. بعد استعادة المحذوف: كلُّ مرجعٍ لصفٍّ واحد.
 *   3. ما كُتب قبلُ لا يُمسّ: مراجعُه ومبالغُه وقيودُه كما هي.
 *   4. ولكلّ متجرٍ ترقيمُه.
 */
class AnExpenseReferenceIsNeverHandedOutTwiceTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-10-20 10:00:00');
        [$this->shop, $this->owner] = $this->shop('متجري', 'o@abaad.om');
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array{0: Business, 1: User} */
    private function shop(string $name, string $mail): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => $mail, 'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط']);

        return [$shop, $owner];
    }

    private function spend(string $amount = '300'): Expense
    {
        $this->post(route('admin.expenses.store'), ['type' => 'إيجار', 'amount' => $amount, 'spent_at' => '2026-10-05', 'method' => 'نقدي'])
            ->assertSessionHasNoErrors();

        return Expense::where('business_id', auth()->user()->business_id)->latest('id')->firstOrFail();
    }

    /** @return array<string, list<string>> كلُّ مراجع المتجر، حيِّها ومحذوفِها */
    private function references(Business $shop): array
    {
        return [
            'EXP' => Expense::withTrashed()->where('business_id', $shop->id)->orderBy('id')->pluck('reference')->all(),
            'TRX' => Transaction::withTrashed()->where('business_id', $shop->id)->orderBy('id')->pluck('reference')->all(),
            'JV' => JournalEntry::where('business_id', $shop->id)->orderBy('id')->pluck('number')->all(),
        ];
    }

    private function assertEveryReferenceIsOneRow(Business $shop, string $when): void
    {
        foreach ($this->references($shop) as $kind => $refs) {
            $this->assertSame($refs, array_values(array_unique($refs)), "$when: مرجعُ $kind واحدٌ لصفّين — ".implode(',', $refs));
        }
    }

    public function test_a_deleted_last_expense_does_not_lend_its_references_to_the_next_one(): void
    {
        $this->spend();
        $this->spend();
        $last = $this->spend();
        $this->assertSame(['EXP-1001', 'EXP-1002', 'EXP-1003'], $this->references($this->shop)['EXP']);
        $this->assertSame(['TRX-000001', 'TRX-000002', 'TRX-000003'], $this->references($this->shop)['TRX']);

        $this->delete(route('admin.expenses.destroy', $last->id))->assertSessionHasNoErrors();
        $this->assertSoftDeleted($last);

        $next = $this->spend('120');
        $this->assertSame('EXP-1004', $next->reference, 'المصروفُ الجديد أخذ مرجعَ المحذوف');
        $this->assertSame('TRX-000004', $next->transaction->reference, 'حركةُ الجديد أخذت مرجعَ حركة المحذوف');

        $this->post(route('admin.expenses.restore', $last->id))->assertSessionHasNoErrors();
        $this->assertNotSoftDeleted($last);
        $this->assertEveryReferenceIsOneRow($this->shop, 'بعد الاستعادة');
    }

    public function test_the_finance_screen_counts_a_deleted_expense_too(): void
    {
        $this->spend();
        $last = $this->spend();
        $this->delete(route('admin.expenses.destroy', $last->id))->assertSessionHasNoErrors();

        $move = Books::recordMovement($this->shop->id, ['kind' => 'expense', 'amount' => 45.5, 'expense_type' => 'إيجار', 'occurred_at' => '2026-10-06'], $this->owner->id, $this->owner->name);

        $this->assertSame('TRX-000003', $move->reference);
        $this->assertSame('EXP-1003', Expense::where('transaction_id', $move->id)->value('reference'));
        $this->post(route('admin.expenses.restore', $last->id))->assertSessionHasNoErrors();
        $this->assertEveryReferenceIsOneRow($this->shop, 'بعد الاستعادة');
    }

    public function test_what_was_written_before_is_left_exactly_as_it_was(): void
    {
        $first = $this->spend('300');
        $second = $this->spend('12.345');
        $snapshot = fn () => [
            Expense::withTrashed()->where('business_id', $this->shop->id)->whereIn('id', [$first->id, $second->id])->orderBy('id')->get()->map->getAttributes()->all(),
            Transaction::withTrashed()->where('business_id', $this->shop->id)->whereIn('id', [$first->transaction_id, $second->transaction_id])->orderBy('id')->get()->map->getAttributes()->all(),
            JournalEntry::where('business_id', $this->shop->id)->where('sourceable_type', (new Expense)->getMorphClass())->whereIn('sourceable_id', [$first->id, $second->id])->orderBy('id')->get()->map->getAttributes()->all(),
            JournalLine::whereIn('journal_entry_id', JournalEntry::where('business_id', $this->shop->id)->where('sourceable_type', (new Expense)->getMorphClass())->whereIn('sourceable_id', [$first->id, $second->id])->pluck('id'))->orderBy('id')->get()->map->getAttributes()->all(),
        ];
        $before = $snapshot();
        // اللقطةُ لا تُقبل فارغة: حارسٌ يقارن فراغًا بفراغ لا يحرس شيئًا
        $this->assertNotEmpty($before[2], 'لا قيودَ للمصروفين في اللقطة');
        $this->assertNotEmpty($before[3], 'لا سطورَ قيودٍ للمصروفين في اللقطة');

        $third = $this->spend('7');
        $this->delete(route('admin.expenses.destroy', $third->id))->assertSessionHasNoErrors();
        $this->spend('8');
        Books::recordMovement($this->shop->id, ['kind' => 'expense', 'amount' => 9, 'expense_type' => 'إيجار'], $this->owner->id, $this->owner->name);

        $this->assertSame($before, $snapshot(), 'صفٌّ قديمٌ تغيّر');
    }

    public function test_each_shop_keeps_its_own_numbering(): void
    {
        $this->spend();
        $this->spend();
        [$other, $otherOwner] = $this->shop('متجرٌ آخر', 'o2@abaad.om');

        $this->actingAs($otherOwner);
        $theirs = $this->spend('55');
        $this->assertSame('EXP-1001', $theirs->reference);
        $this->assertSame('TRX-000001', $theirs->transaction->reference);
        $this->assertSame((int) $other->id, (int) $theirs->business_id);

        $this->actingAs($this->owner);
        $this->assertSame('EXP-1003', $this->spend()->reference);
        $this->assertEveryReferenceIsOneRow($this->shop, 'متجري');
        $this->assertEveryReferenceIsOneRow($other, 'المتجر الآخر');
    }
}
