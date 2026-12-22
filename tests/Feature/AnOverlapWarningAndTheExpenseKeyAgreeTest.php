<?php

namespace Tests\Feature;

use App\Models\ActivityLog as ActivityRow;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\SupplierInvoice;
use App\Support\SupplierBillMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\StockPurchaseScenario;
use Tests\TestCase;

/**
 * المراجعة المجمَّعة: تنبيهُ التكرار (#458) ومفتاحُ طلب المصروف (#464) في `ExpenseController::store` معًا.
 *
 * ١) الطلبُ المردودُ بالتنبيه (422) لا يكتب شيئًا فلا يحجز المفتاح.
 * ٢) الإصرارُ (`acknowledge_overlap`) بالمفتاح نفسِه يكتب مصروفًا واحدًا — البصمةُ لا تشمل حقلَي الإقرار — ويحفظ `overlap_ack`.
 * ٣) إعادةُ الطلب المُقَرّ بالمفتاح نفسِه: لا مصروفَ ثانٍ ولا قيدَ ولا نشاطَ ثانٍ (لا سطرَ «سجّل» ولا سطرَ «رغم تنبيه»).
 * ٤) وإعادتُه بلا إقرار تُردّ إعادةً لا تنبيهًا: فحصُ المفتاح يسبق كتلةَ التنبيه.
 */
class AnOverlapWarningAndTheExpenseKeyAgreeTest extends TestCase
{
    use RefreshDatabase, StockPurchaseScenario;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function logs(string $like): int
    {
        return ActivityRow::where('business_id', $this->shop->id)->where('description', 'like', "%$like%")->count();
    }

    public function test_a_warned_expense_acknowledged_with_the_same_key_is_written_once_and_its_replay_writes_nothing(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'OV-1', 'issued_at' => '2027-02-05',
            'subtotal' => 120.5, 'tax' => 0, 'purchase_nature' => 'direct_nonstock',
        ])->assertSessionHasNoErrors();
        $bill = SupplierInvoice::where('business_id', $this->shop->id)->firstOrFail();
        $this->post(route('admin.purchases.invoices.approve', $bill->id))->assertSessionHasNoErrors();

        $body = ['type' => 'مواد خام', 'amount' => 120.5, 'method' => 'نقدي', 'spent_at' => '2027-02-12', 'request_key' => 'overlap-key-0001'];
        $entries0 = JournalEntry::where('business_id', $this->shop->id)->count();

        // ١) التنبيه: 422 ولا شيء مكتوب
        $this->postJson(route('admin.expenses.store'), $body)->assertStatus(422)->assertJsonValidationErrors('overlap');
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());
        $this->assertSame($entries0, JournalEntry::where('business_id', $this->shop->id)->count());

        // ٢) الإصرارُ بالمفتاح نفسِه: يُكتب مرّةً بإقراره
        $this->post(route('admin.expenses.store'), $body + ['acknowledge_overlap' => 1, 'overlap_reason' => 'دفعةٌ أخرى'])
            ->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'success');
        $expense = Expense::where('business_id', $this->shop->id)->sole();
        $this->assertSame('overlap-key-0001', $expense->request_key);
        $this->assertSame([$bill->id], $expense->overlap_ack['invoices']);
        $this->assertSame('دفعةٌ أخرى', $expense->overlap_ack['note']);
        $entries1 = JournalEntry::where('business_id', $this->shop->id)->count();
        $this->assertSame($entries0 + 1, $entries1);
        $this->assertSame(1, $this->logs('سجّل مصروف مواد خام'));
        $this->assertSame(1, $this->logs('رغم تنبيه'));

        // ٣) إعادةُ الطلب المُقَرّ: لا مصروفَ ولا قيدَ ولا نشاطَ ثانٍ
        $this->post(route('admin.expenses.store'), $body + ['acknowledge_overlap' => 1, 'overlap_reason' => 'دفعةٌ أخرى'])
            ->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'info');
        // ٤) وبلا إقرار: إعادةٌ لا تنبيه
        $this->post(route('admin.expenses.store'), $body)->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'info');

        $this->assertSame(1, Expense::where('business_id', $this->shop->id)->count());
        $this->assertSame($entries1, JournalEntry::where('business_id', $this->shop->id)->count());
        $this->assertSame(1, $this->logs('سجّل مصروف مواد خام'));
        $this->assertSame(1, $this->logs('رغم تنبيه'));
    }
}
