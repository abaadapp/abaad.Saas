<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Bank;
use App\Support\Boutiques;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\Receivables;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * رحلةُ البوتيك كلِّها ببيانات اصطناعيّة — من البضاعة إلى السداد — والمفاتيحُ المحاسبيّةُ كلُّها مطفأة
 * (هذا ما يجري في الإنتاج اليوم؛ لا مفتاحَ يُشغَّل هنا ولا كودَ يُمسّ).
 *
 * ما لا يُغطّى، وسببُه:
 *  - الإرجاعُ بالبنود (`lines`) مطفأٌ بسياسةٍ محاسبيّة تنتظر اعتماد المحاسب، فيُثبَت هنا أنّ بابَه يُردّ ولا يكتب شيئًا؛
 *    وإشعارُ إرجاعٍ بمبلغٍ وحده على فاتورةٍ فيها قطعةُ بوتيك مردودٌ أيضًا (الثغرة ١ أُغلقت بقرار المالك: يُسمّى المُرجَع بالبنود أو يُلغى الطلب)، فلا مرتجعَ مقيَّدًا في هذه الرحلة وتبقى الورقةُ كاملة.
 *  - لذلك لا يتحرّك مخزونٌ ولا حصّةُ البوتيك — لأنّ شيئًا لم يُرجَع، ولا يُقاس «الإجماليّ − العمولة − المرتجعات» إلّا بمرتجعاتٍ صفر لأنّ الورقة لا تخصم شيئًا ما دامت المفاتيحُ مطفأة.
 *  - لا بوتيك بقيد استحقاقٍ يومَ البيع (boutique_sale_accrual) ولا ذمّةٍ لفواتير العملاء (boutique_invoice_dues): مطفآن.
 */
class ABoutiqueJourneyFromGoodsToPayoutKeepsEveryBooksTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Customer $hotel;

    private Boutique $lama;

    private Product $bag;

    private Product $rose;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر الرحلة', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'journey@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111111', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 10, 'active' => true]);
        foreach (['bag' => ['حقيبة لمى', 50, $this->lama->id], 'rose' => ['ورد', 10, null]] as $k => [$name, $price, $b]) {
            $this->{$k} = Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $b]);
            BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $this->{$k}->id, 'quantity' => 50]);
        }
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function bal(string $key): float
    {
        return round(Ledger::balance($this->shop->id, $key), 3) + 0.0;
    }

    private function bank(): float
    {
        return round(Bank::leaf($this->shop->id)->balance(), 3);
    }

    private function shelf(Product $p): int
    {
        return (int) BranchStock::where('branch_id', $this->branch->id)->where('product_id', $p->id)->value('quantity');
    }

    /** كلُّ ما قد تكتبه خطوةٌ لا يجب أن تكتب */
    private function written(): array
    {
        return [
            'entries' => JournalEntry::where('business_id', $this->shop->id)->count(),
            'lines' => DB::table('journal_lines')->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')->where('journal_entries.business_id', $this->shop->id)->count(),
            'sheets' => BoutiqueSettlement::where('business_id', $this->shop->id)->count(),
            'expenses' => Expense::where('business_id', $this->shop->id)->count(),
            'notes' => CustomerCreditNote::where('business_id', $this->shop->id)->count(),
            'stock' => BranchStock::where('business_id', $this->shop->id)->orderBy('product_id')->pluck('quantity')->map(fn ($q) => (float) $q)->all(),
            'cash' => $this->bal('cash'), 'bank' => $this->bank(), '2160' => $this->bal('boutique_payable'),
        ];
    }

    private function statement(): array
    {
        $st = Boutiques::statement($this->shop->id, $this->lama->id, '2027-02');

        return ['qty' => (float) $st['quantity'], 'gross' => (float) $st['gross'], 'commission' => (float) $st['commission'], 'net' => (float) $st['net'], 'lines' => (int) $st['lines_count']];
    }

    private function assertTrialBalanced(string $when): void
    {
        $tb = Ledger::trialBalance($this->shop->id);
        $this->assertSame(round(array_sum(array_column($tb['accounts'], 'debit')), 3), round(array_sum(array_column($tb['accounts'], 'credit')), 3), 'ميزانُ المراجعة مختلٌّ '.$when);
    }

    private function creditSale(): CustomerInvoice
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $this->bag->id, 'name' => 'حقيبة لمى', 'qty' => 2, 'price' => 50.0], ['id' => $this->rose->id, 'name' => 'ورد', 'qty' => 2, 'price' => 10.0]],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id, 'client_uuid' => 'journey-credit',
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        return CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
    }

    private function cashSale(): void
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $this->bag->id, 'name' => 'حقيبة لمى', 'qty' => 1, 'price' => 50.0]],
            'payment_method' => 'نقدي', 'client_uuid' => 'journey-cash',
        ])->assertOk();
    }

    public function test_the_whole_journey_keeps_every_book_to_the_baisa(): void
    {
        // ١) المتجر يستضيف بوتيكًا بعمولة ١٠٪ وقطعتُه مربوطةٌ به
        $this->assertTrue(Boutiques::hosts($this->shop));
        $this->assertSame([10.0, $this->lama->id], [(float) $this->lama->fresh()->commission_rate, (int) $this->bag->fresh()->boutique_id]);
        $this->assertNull($this->rose->fresh()->boutique_id);
        $this->assertSame(0.0, (float) $this->statement()['gross']);
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count());
        $this->post(route('admin.finance.banks.store'), ['bank_name' => 'بنك مسقط', 'opening_balance' => 1000, 'opening_date' => '2027-01-01'])->assertSessionHasNoErrors();
        $opening = $this->written();
        $this->assertSame(1000.0, $opening['bank']);
        $this->assertTrialBalanced('بعد فتح البنك');

        // ٢) بيعٌ من الصندوق: آجلٌ للفندق (حقيبتان وورد) ونقديٌّ (حقيبة)
        $invoice = $this->creditSale();
        $this->cashSale();
        $this->assertSame([120.0, 170.0, 50.0], [$this->bal('receivable'), $this->bal('sales'), $this->bal('cash')]);
        $this->assertSame(120.0, round(Receivables::customerOutstanding($this->shop->id, $this->hotel->id), 3));
        $this->assertSame([47, 48], [$this->shelf($this->bag), $this->shelf($this->rose)]);
        $this->assertSame(0.0, $this->bal('boutique_payable'), 'لا استحقاقَ يومَ البيع والمفتاحُ مطفأ');
        $this->assertSame(['qty' => 3.0, 'gross' => 150.0, 'commission' => 15.0, 'net' => 135.0, 'lines' => 1], $this->statement());
        $this->assertTrialBalanced('بعد البيع');

        // ٣) المرتجع: بابُ البنود مردودٌ ولا يكتب، وإشعارُ الإرجاع بمبلغ يُكتب مرّةً واحدة
        $before = $this->written();
        $first = CustomerInvoiceEdits::state($invoice)['lines'][0]['key'];
        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['reason' => 'أعاد الفندق حقيبة', 'basis' => CustomerCreditNote::RETURN, 'token' => 'j-lines', 'lines' => [['key' => $first, 'quantity' => 1]]])
            ->assertSessionHasErrors('lines');
        $this->assertSame($before, $this->written(), 'الإرجاعُ بالبنود مطفأ: لا يُكتب شيء');

        // وإشعارُ الإرجاع بمبلغٍ وحده على فاتورةٍ فيها قطعةُ بوتيك يُردّ (الثغرة ١ أُغلقت) ولا يكتب شيئًا — لا إشعار ولا قيد ولا رفّ ولا رمزٌ محروق
        $note = fn () => $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['amount' => 50, 'tax_amount' => 0, 'reason' => 'أعاد الفندق حقيبة', 'basis' => CustomerCreditNote::RETURN, 'token' => 'j-amount'])->assertSessionHasErrors('amount');
        $note();
        $note(); // الضغطةُ المكرّرة بالرمز نفسِه تُردّ بالسبب نفسِه
        $this->assertSame(0, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count(), 'لا إشعار');
        $this->assertSame($before, $this->written(), 'الإشعارُ المردود كتب');
        $this->assertSame([120.0, 0.0, 170.0], [round(Receivables::customerOutstanding($this->shop->id, $this->hotel->id), 3), $this->bal('sales_returns'), $this->bal('sales')]);
        $this->assertSame(120.0, $this->bal('receivable'));
        $this->assertSame(0.0, $this->bal('boutique_payable'));
        // فلا مرتجعَ جرى: حصّةُ البوتيك كاملةٌ وهي صحيحةٌ لأنّ القطعةَ لم تُردّ
        $this->assertSame(['qty' => 3.0, 'gross' => 150.0, 'commission' => 15.0, 'net' => 135.0, 'lines' => 1], $this->statement());
        $this->assertTrialBalanced('بعد المرتجع المردود');

        // ٤) تُصدَر ورقةُ الشهر: الأرقامُ = الإجماليّ − العمولة (ولا مرتجعَ يُخصم)
        Carbon::setTestNow('2027-03-02 09:00:00');
        $this->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02'])->assertSessionHasNoErrors();
        $sheet = BoutiqueSettlement::where('business_id', $this->shop->id)->sole();
        $this->assertSame([150.0, 15.0, 135.0], [(float) $sheet->gross, (float) $sheet->commission, (float) $sheet->net]);
        $this->assertSame(round((float) $sheet->gross - (float) $sheet->commission, 3), round((float) $sheet->net, 3));
        $expense = Expense::findOrFail($sheet->expense_id);
        $this->assertSame([135.0, Expense::UNPAID], [(float) $expense->amount, $expense->status]);
        $this->assertSame(135.0, $this->bal('boutique_payable'), 'دينٌ من يوم الإصدار');
        $this->assertSame([1000.0, 50.0], [$this->bank(), $this->bal('cash')], 'لم يخرج مال');
        $this->assertSame(0, $this->statement()['lines'], 'لا بيعَ غيرَ مُسوّى');
        $this->assertTrialBalanced('بعد الإصدار');

        // إعادةُ الإصدار لا تكتب
        $afterIssue = $this->written();
        $this->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02']);
        $this->assertSame($afterIssue, $this->written(), 'إعادةُ الإصدار كتبت');

        // ٥) السداد: يخرج من البنك ويُغلق الدين
        Carbon::setTestNow('2027-03-05 11:00:00');
        $this->post(route('admin.expenses.paid', $expense->id), ['method' => 'تحويل بنكي'])->assertSessionHasNoErrors();
        $this->assertSame(Expense::PAID, $expense->fresh()->status);
        $this->assertSame([865.0, 50.0, 0.0], [$this->bank(), $this->bal('cash'), $this->bal('boutique_payable')]);
        $this->assertTrialBalanced('بعد السداد');

        // ٦) إعادةُ السداد لا تكتب
        $afterPay = $this->written();
        $this->post(route('admin.expenses.paid', $expense->id), ['method' => 'تحويل بنكي']);
        $this->assertSame($afterPay, $this->written(), 'إعادةُ السداد كتبت');
        $this->assertSame(865.0, $this->bank());

        // لا قيدَ مشتركًا مرّتين، ولا ورقةَ بلا قيدها الواحد
        $dupes = JournalEntry::where('business_id', $this->shop->id)->whereNotNull('sourceable_id')
            ->select('source', 'sourceable_type', 'sourceable_id', DB::raw('COUNT(*) as n'))
            ->groupBy('source', 'sourceable_type', 'sourceable_id')->havingRaw('COUNT(*) > 1')->get();
        $this->assertCount(0, $dupes, 'قيدٌ مشتركٌ مرّتين: '.$dupes->toJson());
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->where('source', Boutiques::ACCRUAL)->count());
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced']);
    }
}
