<?php

namespace Tests\Feature;

use App\Models\JournalLine;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\StockPurchaseScenario;
use Tests\TestCase;

/**
 * ‏‏توصيفٌ (characterization) لا حارسُ سلوكٍ مرغوب — دراسةُ «ضريبة غير المسجَّل» على المشتريات المخزونية.
 *
 * ما يُثبَّت هنا هو ما يحدث اليوم بالأبواب الحقيقيّة لمتجرٍ **لم يختر طريقةً لسندات الموردين** (وهو سلوكُ main):
 * أمرُ شراء ← استلامٌ معتمَد ← سندُ مورّد معتمَد ← بيعُ كلّ الكمّيّة من نقطة البيع. المورّدُ يفرض ٥٪ على ١٠×١٠.
 *
 * المقيس:
 *  • المسجَّل في ضريبة القيمة المضافة: المخزونُ ١٠٠ والضريبةُ المستردّة ٥ في ‎1250‎ — بطاقةُ التكلفة والدفترُ متّفقان، ولا بقيّة.
 *  • غيرُ المسجَّل: المخزونُ في الدفتر ١٠٥ (الضريبةُ جزءٌ من الثمن) وبطاقةُ التكلفة ١٠ (قبل الضريبة) ⇒ بعد بيع كلّ شيءٍ
 *    تبقى ٥٫٠٠٠ في حساب المخزون بلا بضاعةٍ على الرفّ، وتكلفةُ المبيعات ١٠٠ لا ١٠٥ ⇒ الربحُ مضخَّمٌ بخمسة.
 *  • غيرُ المتتبَّع: ‎`shelve`‎ يزيد كمّيّتَه ١٠ ويدخل الرفَّ رغم أنّه لا يُعدّ على رفّ (وبيعُه لا يخصمها) — ثغرةٌ قائمة في main.
 *
 * (حُدِّث بعد قرار المالك: ضريبةُ غير المسجَّل تدخل التكلفة، وغيرُ المتتبَّع بلا كمّيّة — القياسُ صار ضمانًا.)
 * لا تغييرَ للسلوك هنا — القياسُ وحده. والخياراتُ في ملحق المواصفة «دراسة ضريبة غير المسجَّل». فإن تغيّر رقمٌ هنا فقد
 * تغيّرت المعالجةُ، وذلك قرارُ المالك لا اختبارٌ يُعدَّل.
 */
class TheUnregisteredShopsTaxOnStockPurchasesIsMeasuredTest extends TestCase
{
    use RefreshDatabase, StockPurchaseScenario;

    protected function tearDown(): void
    {
        \Illuminate\Support\Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array<string, float|int|bool> */
    private function run10x10(bool $vat, bool $tracked): array
    {
        $this->openShop($vat, null, 'قياس'.random_int(1, 99999));
        $p = $this->makeProduct($tracked);
        $po = $this->placeOrder($p, 10, 10, 5);
        $this->receiveOrder($po);
        $inv = $this->billOrder($po);
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();
        $ledgerAfterBill = $this->bal('inventory');
        $card = (float) $p->fresh()->cost;
        $this->sellOnTill($p, 10);

        $rows = JournalLine::query()->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->where('accounts.business_id', $this->shop->id)->whereIn('accounts.type', ['إيراد', 'مصروف'])
            ->get(['accounts.type', 'journal_lines.debit', 'journal_lines.credit']);

        return [
            'ledger_inventory_after_bill' => $ledgerAfterBill,
            'card_cost' => $card,
            'tax_input' => $this->bal('tax_input'),
            'payable' => -$this->bal('payable'),
            'cogs' => $this->bal('cogs'),
            'inventory_left_after_selling_all' => $this->bal('inventory'),
            'ledger_net_profit' => round($rows->sum(fn ($r) => $r->credit - $r->debit), 3),
            'qty_on_card_after_selling_all' => (int) $p->fresh()->quantity,
            'balanced' => $this->trialBalanced(),
        ];
    }

    public function test_registered_shop_card_and_ledger_agree_and_nothing_is_left_behind(): void
    {
        $m = $this->run10x10(vat: true, tracked: true);

        $this->assertSame(100.0, $m['ledger_inventory_after_bill']);
        $this->assertSame(10.0, $m['card_cost']);
        $this->assertSame(5.0, $m['tax_input']);
        $this->assertSame(105.0, $m['payable']);
        $this->assertSame(100.0, $m['cogs']);
        $this->assertSame(0.0, $m['inventory_left_after_selling_all']);
        $this->assertSame(100.0, $m['ledger_net_profit']);
        $this->assertSame(0, $m['qty_on_card_after_selling_all']);
        $this->assertTrue($m['balanced']);
    }

    public function test_unregistered_shop_card_cost_carries_the_tax_so_cogs_and_inventory_close_to_zero(): void
    {
        $m = $this->run10x10(vat: false, tracked: true);

        $this->assertSame(105.0, $m['ledger_inventory_after_bill'], 'الدفتر يدين المخزونَ بالإجمالي شاملًا الضريبة');
        $this->assertSame(10.5, $m['card_cost'], 'البطاقةُ بتكلفة الوحدة شاملةً الضريبةَ غيرَ المستردّة (قرارُ المالك)');
        $this->assertSame(0.0, $m['tax_input']);
        $this->assertSame(105.0, $m['payable']);
        $this->assertSame(105.0, $m['cogs'], 'تكلفةُ المبيعات تساوي ما دُفع: ١٠٥');
        $this->assertSame(0.0, $m['inventory_left_after_selling_all'], 'لا بقيّةَ عالقةً في المخزون بعد بيع كلّ الكمّيّة');
        $this->assertSame(95.0, $m['ledger_net_profit'], 'الربحُ بعد الضريبة غيرِ المستردّة لا قبلها');
        $this->assertTrue($m['balanced']);
    }

    public function test_an_untracked_product_gets_no_quantity_from_a_receipt_and_keeps_the_last_actual_cost(): void
    {
        foreach ([true, false] as $vat) {
            $m = $this->run10x10($vat, tracked: false);

            // قرارُ المالك: غيرُ المتتبَّع لا تزيد كمّيّتُه بالاستلام ويحدّث تكلفتَه الأخيرةَ وحدَها
            $this->assertSame(0, $m['qty_on_card_after_selling_all'], 'الاستلام لا يزيد كمّيّةَ منتجٍ لا يُعدّ على رفّ');
            $this->assertSame($vat ? 10.0 : 10.5, $m['card_cost']);
            $this->assertSame($vat ? 100.0 : 105.0, $m['cogs']);
            $this->assertSame(0.0, $m['inventory_left_after_selling_all']);
            $this->assertTrue($m['balanced']);
        }
    }
}
