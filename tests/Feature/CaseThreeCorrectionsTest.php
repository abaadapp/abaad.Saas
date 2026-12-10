<?php

namespace Tests\Feature;

use App\Exceptions\LedgerRefused;
use App\Models\Account;
use App\Models\CustomerCreditNote;
use App\Models\JournalEntry;
use App\Models\OrderItemAddon;
use App\Support\Books;
use App\Support\DocumentEntryMatch;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Tests\Support\CarriesCase3Shop;
use Tests\TestCase;

/**
 * العكسُ الجزئيّ للإلغاء وحده: كلُّ مسارٍ آخر يمرّ بـ`syncBooks` (عكسٌ كاملٌ ثمّ إعادةُ ترحيل) على طلبٍ سُمّي عنه خصمٌ
 * إمّا صحيحٌ بقيد الخصم الحيّ، وإمّا مرفوضٌ صراحةً — ولا ثالث. (ملاحظةُ المراجع المستقلّ على 498d99c69.)
 */
class CaseThreeCorrectionsTest extends TestCase
{
    use CarriesCase3Shop;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->case3Shop();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function discounted(): array
    {
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);
        $order = $invoice->orders()->firstOrFail();
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id]));

        return [$invoice, $order];
    }

    private function netRevenue(): float
    {
        return round($this->c3Book('sales') - $this->c3Book('sales_returns'), 3);
    }

    public function test_a_payment_method_correction_on_a_discounted_order_keeps_the_discount_and_the_cancel_still_ends_at_zero(): void
    {
        [$invoice, $order] = $this->discounted();

        OrderCorrection::setPaymentMethod($order->fresh(), 'بطاقة', 'خطأ وسيلة');

        // البيعةُ عُكست كاملةً وأُعيد ترحيلُها بـ120 وقيدُ الخصم حيّ: 110 لا 120
        $this->assertSame(110.0, $this->c3Book('receivable'));
        $this->assertSame(110.0, $this->netRevenue());
        $this->assertSame(110.0, round($invoice->fresh()->outstanding(), 3));
        $this->assertSame([], DocumentEntryMatch::mismatches((int) $this->shop->id), 'a correction reversal is not a false alarm');

        $this->assertNull($this->c3Cancel($order));
        $this->assertSame(0.0, $this->c3Book('receivable'));
        $this->assertSame(0.0, $this->netRevenue());
        $this->assertSame([], DocumentEntryMatch::mismatches((int) $this->shop->id));
    }

    public function test_every_other_correction_of_a_billed_order_is_refused_and_moves_nothing(): void
    {
        [$invoice, $order] = $this->discounted();
        $this->shop->forceFill(['order_notes_and_edits_enabled' => true])->save();
        $rose = $order->items()->where('product_id', $this->rose->id)->firstOrFail();
        $entries = DB::table('journal_entries')->count();

        foreach ([
            fn () => OrderCorrection::setQuantity($order->fresh(), $rose, 2, 'تصحيح'),
            fn () => OrderCorrection::setAddonQuantity($order->fresh(), new OrderItemAddon, 1, 'تصحيح'),
            fn () => OrderCorrection::addLine($order->fresh(), ['product_id' => $this->rose->id, 'quantity' => 1], 'إضافة'),
            fn () => OrderCorrection::replaceLine($order->fresh(), $rose, ['product_id' => $this->rose->id, 'quantity' => 1], 'استبدال'),
        ] as $i => $try) {
            try {
                $try();
                $this->fail('caller '.$i.' must refuse a billed order');
            } catch (RuntimeException|ValidationException $e) {
                // (الإضافةُ الوهميّة تُردّ أوّلًا بأنّها ليست من الطلب — وكلُّ مسارٍ حقيقيٌّ يبدأ بـ`assertNotBilled`)
                $this->assertNotSame('', $e->getMessage(), 'caller '.$i);
                if ($i !== 1) {
                    $this->assertStringContainsString('فاتورة عميل', $e->getMessage(), 'caller '.$i);
                }
            }
        }
        $this->assertSame($entries, DB::table('journal_entries')->count());
        $this->assertSame(110.0, $this->c3Book('receivable'));
    }

    public function test_the_guard_catches_the_old_bug_a_partial_reversal_followed_by_a_full_repost(): void
    {
        [$invoice, $order] = $this->discounted();

        // ما كان يقع: عكسٌ جزئيٌّ ثمّ إعادةُ ترحيلٍ بالإجمالي الكامل (تصحيح وسيلة الدفع)
        Books::unpostSale($order->fresh(), null, 'x', cancelling: true);
        Books::recordSale($order->fresh(['items.addons']));

        $this->assertSame(120.0, $this->c3Book('receivable'), 'the discount silently disappeared');
        $found = DocumentEntryMatch::mismatches((int) $this->shop->id);
        $this->assertNotSame([], $found, 'the guard sees what totals alone hide');
        $this->assertStringContainsString($invoice->fresh()->number, implode(' ', $found));
    }

    public function test_the_cancel_follows_the_real_revenue_account_of_the_sale_entry(): void
    {
        [$invoice, $order] = $this->discounted();
        // بيعةُ موقعٍ إلكترونيّ: إيرادُها 4100 غير «sales» (حسابٌ آخر من نوع الإيراد)
        $web = Account::where('business_id', $this->shop->id)->where('system_key', 'sales_website')->first();
        if ($web === null) {
            $this->markTestSkipped('لا حسابَ sales_website في هذه الشجرة');
        }
        $sale = JournalEntry::where('source', Books::SALE)->whereNull('reverses_id')->firstOrFail();
        $line = $sale->lines()->whereHas('account', fn ($q) => $q->where('system_key', 'sales'))->firstOrFail();
        $line->update(['account_id' => $web->id]);

        $this->assertNull($this->c3Cancel($order));
        $this->assertSame(0.0, $this->c3Book('sales_website') - $this->c3Book('sales_returns'));
        $this->assertSame(0.0, $this->c3Book('receivable'));
    }

    public function test_a_sale_debited_to_cash_is_refused_with_a_reason_and_moves_nothing(): void
    {
        [$invoice, $order] = $this->discounted();
        $cash = Account::where('business_id', $this->shop->id)->where('system_key', 'cash')->firstOrFail();
        $sale = JournalEntry::where('source', Books::SALE)->whereNull('reverses_id')->firstOrFail();
        $sale->lines()->where('debit', '>', 0)->update(['account_id' => $cash->id]);
        $entries = DB::table('journal_entries')->count();

        $this->assertStringContainsString('لا يتّسع لعكسه جزئيًّا', (string) $this->c3Cancel($order));
        $this->assertSame($entries, DB::table('journal_entries')->count());
        $this->assertNotSame('cancelled', $order->fresh()->status);
    }

    public function test_a_partial_reversal_that_would_leave_fewer_than_two_lines_refuses_and_writes_nothing(): void
    {
        $sale = Ledger::post($this->shop->id, 'بيعة', [['account' => 'receivable', 'debit' => 5.0], ['account' => 'sales', 'credit' => 5.0]], null, 'مبيعات');
        $n = DB::table('journal_entries')->count();

        try {
            Ledger::reversePartly($sale, ['receivable' => 5.0, 'sales' => 5.0]);
            $this->fail('must refuse');
        } catch (LedgerRefused $e) {
            $this->assertStringContainsString('سطران', $e->getMessage());
        }
        $this->assertSame($n, DB::table('journal_entries')->count());
        $this->assertNull($sale->fresh()->reversed_at, 'the entry is not flagged as reversed');
    }
}
