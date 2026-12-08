<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerCreditNoteOrder;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\CreditNoteOrders;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use App\Support\Permissions;
use App\Support\Receivables;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use LogicException;
use RuntimeException;
use Tests\TestCase;

/**
 * إرجاعٌ بعد إرجاعٍ عن طلبٍ واحد يُنقص كلَّ شيءٍ مرّةً واحدة (`CreditNoteOrders`).
 *
 * ═══ ما يُحرس ═══
 *
 *   - ثلاثةُ إشعاراتٍ جزئيّةٍ عن طلبٍ واحد حتى ما بقي منه بالضبط: الإيرادُ
 *     والضريبةُ يُردّان مرّةً، والطلبُ لا يُلغى فوقها في أيّ خطوة، والطلبُ الآخر
 *     على الفاتورة يُلغى مرّةً. (وإنقاصُ بنده في يومه — الإلغاءُ الجزئيّ — يردّه #308.)
 *   - والمسارُ الآمن لما بقي: إشعارٌ آخرُ مسمّى بما بقي — لا إلغاءٌ ولا تعديل.
 *   - والمخزونُ لا يتحرّك بالإشعار (يتحرّك بإلغاء الطلب الآخر وحده)، ولا النقاط.
 *   - ومن قُيِّد بفرعٍ يسمّي طلبَ فرعه وحده — عند الإصدار وبعده.
 *   - وسجلُّ التسمية لا يُعدَّل ولا يُحذف، والكودُ لا يكتب عليه غيرَ الإنشاء.
 */
class ARepeatedReturnOnOneOrderMovesEachThingOnceTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Customer $company;

    private Product $roses;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        $this->shop = Business::create(['name' => 'زهور الإرجاع', 'type' => 'عام', 'status' => 'نشط', 'order_notes_and_edits_enabled' => true]);
        Currency::create([
            'business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني',
            'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true,
        ]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '1']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_rate', 'value' => '5']);

        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'مالك الإرجاع', 'email' => 'owner@repeated.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->roses = Product::create([
            'business_id' => $this->shop->id, 'name' => 'باقة ورد',
            'price' => 10, 'cost' => 4, 'quantity' => 500, 'active' => true,
        ]);
        $this->company = Customer::create([
            'language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة الإرجاع',
            'allow_credit_sales' => true, 'monthly_billing' => true, 'payment_terms_days' => 30,
        ]);
        $this->actingAs($this->owner);
    }

    /* ═══ أدوات ═══ */

    private function sell(int $qty): Order
    {
        $this->postJson('/pos/checkout', [
            'items' => [['id' => $this->roses->id, 'name' => 'باقة ورد', 'qty' => $qty, 'price' => 10]],
            'payment_method' => 'نقدي',
            'credit' => true,
            'customer_id' => $this->company->id,
        ])->assertOk();

        return Order::latest('id')->first();
    }

    /** @return array{0: CustomerInvoice, 1: Order, 2: Order} */
    private function month(): array
    {
        $a = $this->sell(8);
        $b = $this->sell(5);
        $invoice = CustomerInvoices::consolidate($this->company, [$a->id, $b->id], [], $this->owner->id);

        return [$invoice, $a->fresh(), $b->fresh()];
    }

    private function issueNote(CustomerInvoice $invoice, float $amount, float $tax, ?int $orderId)
    {
        static $n = 0;

        return $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'amount' => $amount, 'tax_amount' => $tax > 0 ? $tax : \Tests\Support\ReturnNote::taxOf($invoice, $amount), 'order_id' => $orderId,
            'reason' => 'رُدّت باقات', 'basis' => CustomerCreditNote::RETURN, 'token' => 'rep-'.(++$n),
        ]);
    }

    private function cancel(Order $order): ?string
    {
        try {
            OrderCorrection::cancel($order->fresh(), 'ألغت الشركة الطلب');

            return null;
        } catch (RuntimeException $e) {
            return $e->getMessage();
        }
    }

    /** المالُ والمخزونُ والنقاط — بالبيسة */
    private function books(CustomerInvoice $invoice): array
    {
        return [
            'notes' => CustomerCreditNote::where('customer_invoice_id', $invoice->id)->orderBy('id')->get(['amount', 'tax_amount', 'source'])->toArray(),
            'owed' => $invoice->fresh()->outstanding(),
            'receivable' => round(Ledger::balance($this->shop->id, 'receivable'), 3),
            'sales' => round(Ledger::balance($this->shop->id, 'sales'), 3),
            'sales_returns' => round(Ledger::balance($this->shop->id, 'sales_returns'), 3),
            'tax_payable' => round(Ledger::balance($this->shop->id, 'tax_payable'), 3),
            'stock' => (int) $this->roses->fresh()->quantity,
            'movements' => DB::table('inventory_movements')->where('business_id', $this->shop->id)->count(),
            'points' => [(int) DB::table('customers')->where('id', $this->company->id)->value('points'), DB::table('point_transactions')->where('business_id', $this->shop->id)->count()],
            'orders' => Order::where('business_id', $this->shop->id)->orderBy('id')->pluck('status')->all(),
        ];
    }

    /* ═══ ١ · إرجاعٌ بعد إرجاع حتى آخره ═══ */

    public function test_three_partial_returns_reach_the_rest_exactly_and_the_order_never_cancels_or_shrinks_on_top(): void
    {
        [$invoice, $a, $b] = $this->month();
        $this->assertGreaterThan(0, (float) $a->tax, 'المتجرُ بضريبة — وإلّا لم يُختبر ردُّها مرّة');
        $start = $this->books($invoice);

        $shares = [[20.0, round(20 * (float) $a->tax / (float) $a->total, 3)], [30.0, round(30 * (float) $a->tax / (float) $a->total, 3)]];
        foreach ($shares as [$amount, $tax]) {
            $this->issueNote($invoice, $amount, $tax, $a->id)->assertSessionHasNoErrors();

            // في كلّ خطوة: الطلبُ لا يُلغى فوق إشعاره — ولا يتحرّك شيء. (وإنقاصُ بنده في
            // يومه يردّه #308 `ABilledOrderIsNotShrunkBehindItsInvoiceTest`.)
            $before = $this->books($invoice);
            $this->assertNotNull($this->cancel($a), 'أُلغي طلبٌ رُدّ منه بإشعار');
            $this->assertSame($before, $this->books($invoice), 'تحرّك مالٌ أو مخزونٌ برفض');
        }

        // والمسارُ الآمن لما بقي: إشعارٌ مسمّى به — مبلغًا وضريبة كما يقولهما `room`
        $rest = CreditNoteOrders::room($a->fresh());
        $this->assertEqualsWithDelta((float) $a->total - 50, $rest['amount'], 0.0005);
        $this->issueNote($invoice, $rest['amount'], $rest['tax'], $a->id)->assertSessionHasNoErrors();
        $this->assertSame(['amount' => 0.0, 'tax' => 0.0], CreditNoteOrders::room($a->fresh()));

        // وبعد آخره: لا بيسةَ فوقه
        $count = CustomerCreditNote::count();
        $this->issueNote($invoice, 0.001, 0, $a->id)->assertSessionHasErrors('order_id');
        $this->assertSame($count, CustomerCreditNote::count());

        // والطلبُ الآخر يُلغى مرّة — فيعود مخزونُه ويُردّ مالُه
        $this->assertNull($this->cancel($b));
        // وإلغاؤه ثانيةً لا يحرّك شيئًا — يُردّ أو يمرّ بلا أثر
        $once = $this->books($invoice);
        $this->cancel($b->fresh());
        $this->assertSame($once, $this->books($invoice), 'أُلغي طلبٌ مرّتين');

        $end = $this->books($invoice);
        // الإيرادُ: ما رُدّ = الطلبان كلاهما، مرّةً — لا أكثر ولا أقلّ
        $this->assertEqualsWithDelta(0.0, $end['owed'], 0.0005, 'الفاتورةُ لم تصل إلى الصفر بالضبط');
        $this->assertEqualsWithDelta($start['receivable'] - (float) $a->total - (float) $b->total, $end['receivable'], 0.0005);
        // والضريبةُ رُدّت كلُّها مرّة: لا ضريبةَ باقيةً على بيعٍ رُدّ كلُّه، ولا سالبة
        $this->assertEqualsWithDelta(0.0, $end['tax_payable'], 0.0005, 'الضريبةُ رُدّت مرّتين أو لم تُردّ');
        $this->assertEqualsWithDelta(0.0, $end['sales'] - $end['sales_returns'] + 0.0, 0.0005, 'صافي الإيراد ليس صفرًا');
        // والمخزون: الإشعارُ لا يحرّكه — الإلغاءُ وحده أعاد الخمس
        $this->assertSame($start['stock'] + 5, $end['stock']);
        // والنقاط: الإشعارُ بالمبلغ لا يمسّ ما كسبه الطلب على main (و#292 يجعل الإرجاعَ على
        // ورقةٍ مسّت الولاء بالبنود فيردّه) — والإلغاءُ ردّ كسبَ الطلب الآخر مرّةً، لا أكثر
        $earnedB = (int) DB::table('point_transactions')->where('order_id', $b->id)->where('type', 'earn')->sum('points');
        $this->assertGreaterThan(0, $earnedB);
        $this->assertSame($start['points'][0] - $earnedB, $end['points'][0], 'رُدّ كسبُ الطلب أكثر من مرّة أو لم يُردّ');
        $this->assertSame($start['points'][1] + 1, $end['points'][1], 'حركةُ نقاطٍ غيرُ ردّ الإلغاء');
        $this->assertSame([$start['orders'][0], Order::CANCELLED], [$end['orders'][0], $end['orders'][1]], 'المسمّى باقٍ، والآخرُ ملغى');
        $this->assertSame(3, CustomerCreditNoteOrder::where('order_id', $a->id)->count());
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced'], 'الذمم تطابق الدفتر');
    }

    /* ═══ ٢ · الفرع ═══ */

    public function test_a_branch_bound_accountant_names_only_orders_of_their_branch_at_issue_and_later(): void
    {
        $khuwair = Branch::create(['business_id' => $this->shop->id, 'name' => 'الخوير']);
        $seeb = Branch::create(['business_id' => $this->shop->id, 'name' => 'السيب']);
        [$invoice, $a, $b] = $this->month();
        DB::table('orders')->where('id', $a->id)->update(['branch_id' => $khuwair->id]);
        DB::table('orders')->where('id', $b->id)->update(['branch_id' => $seeb->id]);

        $accountant = User::create([
            'business_id' => $this->shop->id, 'name' => 'محاسب الخوير', 'email' => 'khuwair@repeated.om',
            'password' => bcrypt('x'), 'role' => 'accountant', 'status' => 'نشط',
            'permissions' => ['orders', Permissions::CUSTOMER_CREDIT_NOTE, Permissions::CUSTOMER_CREDIT_NOTE_LINK],
        ]);
        $accountant->branches()->sync([$khuwair->id]);
        $this->actingAs($accountant);

        // عند الإصدار: طلبُ فرعٍ آخر يُردّ — ولا إشعارَ ولا سطرَ ولا قيد
        $before = $this->books($invoice);
        $this->issueNote($invoice, 10, 0, $b->id)->assertSessionHasErrors('order_id');
        $this->assertSame($before, $this->books($invoice));
        $this->assertSame(0, CustomerCreditNoteOrder::count());

        // وطلبُ فرعه يُسمّى
        $this->issueNote($invoice, 10, 0, $a->id)->assertSessionHasNoErrors();
        $this->assertSame((int) $a->id, (int) CustomerCreditNoteOrder::sole()->order_id);

        // وبعد الإصدار: إشعارٌ بلا طلب لا يُسمّى عن طلب فرعٍ آخر
        $this->actingAs($this->owner);
        $this->issueNote($invoice, 10, 0, null)->assertSessionHasNoErrors();
        $loose = CustomerCreditNote::latest('id')->first();
        $this->actingAs($accountant);
        $this->post('/admin/customer-invoices/credit-notes/'.$loose->id.'/order', ['order_id' => $b->id, 'reason' => 'تحقّقت'])
            ->assertSessionHasErrors('order_id');
        $this->assertSame(1, CustomerCreditNoteOrder::count());

        // وصاحبُ النشاط — لم يُقيَّد بفرع — يسمّيه
        $this->actingAs($this->owner);
        $this->post('/admin/customer-invoices/credit-notes/'.$loose->id.'/order', ['order_id' => $b->id, 'reason' => 'تحقّقت'])
            ->assertSessionHasNoErrors();
        $this->assertSame(2, CustomerCreditNoteOrder::count());
    }

    /* ═══ ٣ · سجلُّ التدقيق ═══ */

    public function test_the_naming_trail_cannot_be_edited_or_deleted_and_no_code_writes_on_it_but_create(): void
    {
        [$invoice, $a] = $this->month();
        $this->issueNote($invoice, 10, 0, $a->id)->assertSessionHasNoErrors();
        $link = CustomerCreditNoteOrder::sole();
        $row = (array) DB::table('customer_credit_note_orders')->where('id', $link->id)->first();

        foreach ([fn () => $link->update(['reason' => 'مُبدَّل']), fn () => $link->forceFill(['amount' => 999])->save(), fn () => $link->delete()] as $i => $try) {
            try {
                $try();
                $this->fail('عُدّل سجلُّ التدقيق أو حُذف — '.$i);
            } catch (LogicException) {
            }
            $this->assertSame($row, (array) DB::table('customer_credit_note_orders')->where('id', $link->id)->first(), 'تغيّر السطر — '.$i);
        }

        // والكودُ لا يكتب على الجدول إلّا إنشاءً — ومحوُ النشاط كلّه يمرّ بقائمة `BusinessPurge`
        $offenders = [];
        foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(app_path())) as $file) {
            if (! str_ends_with($file->getPathname(), '.php')) {
                continue;
            }
            foreach (file($file->getPathname()) as $n => $line) {
                if (preg_match('/(customer_credit_note_orders\'\)|CustomerCreditNoteOrder::|orderLink\(\))[^;]*->(update|delete|forceDelete|truncate|increment|decrement|upsert)\(/', $line)) {
                    $offenders[] = str_replace(base_path().'/', '', $file->getPathname()).':'.($n + 1);
                }
            }
        }
        $this->assertSame([], $offenders, 'كودٌ يعدّل سجلَّ التسمية أو يحذفه');
    }
}
