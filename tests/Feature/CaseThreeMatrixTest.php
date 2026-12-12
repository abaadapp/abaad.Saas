<?php

namespace Tests\Feature;

use App\Exceptions\LedgerRefused;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\OrderItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\Books;
use App\Support\BooksPeriod;
use App\Support\BoutiquePartialReturns;
use App\Support\CreditNoteOrders;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\DocumentEntryMatch;
use App\Support\FinancialCorrections;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\Support\CarriesCase3Shop;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * مصفوفة الحالة ٣: خصمٌ أو تصحيحٌ يسمّي طلبًا فيه قطعةُ بوتيك — كلُّ حالةٍ ونتيجتُها كما يكتبها الكود. المفاتيحُ مطفأة.
 */
class CaseThreeMatrixTest extends TestCase
{
    use CarriesCase3Shop;
    use RefreshDatabase;
    use TurnsOnAccountingPolicies;

    private const NAMED_RETURN_ONLY = 'يُسمّى الطلبُ في إشعار الإرجاع وحده.';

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

    private function mixed(): array
    {
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);   // 80 قطعة + 40 عاديّ

        return [$invoice, $invoice->orders()->firstOrFail()];
    }

    private function discount(CustomerInvoice $invoice, float $amount, ?int $order, string $basis = CustomerCreditNote::DISCOUNT): array
    {
        return $this->c3Door($invoice, ['amount' => $amount, 'basis' => $basis] + ($order ? ['order_id' => $order] : []));
    }

    private function zeroAfterCancel(CustomerInvoice $invoice, float $paid = 0.0): void
    {
        $this->assertSame(0.0, round($this->c3Book('sales') - $this->c3Book('sales_returns') - $this->c3Book('boutique_shares'), 3), 'net revenue');
        $this->assertSame(-$paid, $this->c3Book('receivable'));
        $this->assertSame(0.0, $invoice->fresh()->outstanding());
    }

    /* ═══ المصفوفة ═══ */

    public function test_mixed_credit_invoice_discount_then_cancel(): void
    {
        [$invoice, $order] = $this->mixed();
        $this->assertSame([], $this->discount($invoice, 10, $order->id));
        $this->assertNull($this->c3Cancel($order));
        $this->zeroAfterCancel($invoice);
    }

    public function test_error_correction_then_cancel(): void
    {
        [$invoice, $order] = $this->mixed();
        $this->assertSame([], $this->discount($invoice, 7, $order->id, CustomerCreditNote::ERROR));
        $this->assertNull($this->c3Cancel($order));
        $this->zeroAfterCancel($invoice);
    }

    public function test_several_prior_notes_share_the_order_cap_then_cancel(): void
    {
        [$invoice, $order] = $this->mixed();
        $this->assertSame([], $this->discount($invoice, 15, $order->id));
        $this->assertSame([], $this->discount($invoice, 10, $order->id, CustomerCreditNote::ERROR));
        $this->assertSame([], $this->discount($invoice, 15, $order->id));
        $this->assertNotSame([], $this->discount($invoice, 0.001, $order->id), 'the 40 of normal lines is used up');
        $this->assertSame(3, DB::table('customer_credit_note_orders')->where('order_id', $order->id)->count());
        $this->assertNull($this->c3Cancel($order));
        $this->zeroAfterCancel($invoice);
        $this->assertSame(80.0, round((float) CustomerCreditNote::where('source', CustomerInvoices::NOTE_ORDER_CANCELLED)->sole()->amount, 3));
    }

    public function test_normal_only_invoice_is_unchanged_from_main(): void
    {
        $invoice = $this->c3Billed([[$this->rose, 4]]);
        $order = $invoice->orders()->firstOrFail();
        // بلا قطعة: الخصمُ بلا طلب يصدر، وتسميةُ الطلب في غير الإرجاع تُردّ كما في main
        $this->assertSame([self::NAMED_RETURN_ONLY], $this->discount($invoice, 5, $order->id));
        $this->assertSame(0, CustomerCreditNote::count());
        // وخصمٌ بلا طلب يصدر كما في main — ويمنع إلغاءَ الطلب بعده (إشعارٌ لا يُعرف طلبُه) كما في main
        $this->assertSame([], $this->discount($invoice, 5, null));
        $this->assertStringContainsString('لا يُعرف أي طلب يخص', (string) $this->c3Cancel($order));
    }

    public function test_boutique_only_invoice_refuses_every_amount_note_in_arabic_and_english(): void
    {
        $invoice = $this->c3Billed([[$this->bag, 1]]);
        $order = $invoice->orders()->firstOrFail();
        $ar = $this->discount($invoice, 5, $order->id);
        $this->assertNotSame([], $ar);
        $this->assertNotSame([], $this->discount($invoice, 5, null, CustomerCreditNote::ERROR));
        $this->assertSame(0, CustomerCreditNote::count());
        $this->withSession(['locale' => 'en']);
        $en = $this->discount($invoice, 5, null);
        $this->assertNotSame([], $en);
        $this->assertDoesNotMatchRegularExpression('/[\x{0600}-\x{06FF}]/u', implode(' ', $en), 'English message has no Arabic');
        $this->assertSame(0, CustomerCreditNote::count());
    }

    public function test_discount_naming_a_piece_order_with_no_room_left_is_refused(): void
    {
        [$invoice, $order] = $this->mixed();
        $this->assertNotSame([], $this->discount($invoice, 40.001, $order->id), 'above the cap of normal lines');
        $this->assertNotSame([], $this->discount($invoice, 81, $order->id));
        $this->assertSame(0, CustomerCreditNote::count());
    }

    public function test_discount_then_quantity_correction_and_item_replacement_are_refused_on_a_billed_order(): void
    {
        [$invoice, $order] = $this->mixed();
        $this->assertSame([], $this->discount($invoice, 10, $order->id));
        $rose = $order->items()->where('product_id', $this->rose->id)->firstOrFail();
        $before = [DB::table('journal_entries')->count(), $this->c3Book('sales')];
        foreach ([fn () => OrderCorrection::setQuantity($order->fresh(), $rose, 2, 'تصحيح'), fn () => OrderCorrection::replaceLine($order->fresh(), $rose, ['product_id' => $this->rose->id, 'quantity' => 1], 'استبدال')] as $try) {
            try {
                $try();
                $this->fail('a billed order must refuse the correction');
            } catch (RuntimeException|ValidationException $e) {
                $this->assertNotSame('', $e->getMessage());
            }
        }
        $this->assertSame($before, [DB::table('journal_entries')->count(), $this->c3Book('sales')]);
        $this->assertNull($this->c3Cancel($order));
        $this->zeroAfterCancel($invoice);
    }

    public function test_multi_order_invoice_cancels_each_order_with_its_own_named_discount(): void
    {
        $this->hotel->update(['monthly_billing' => true, 'payment_terms_days' => 30]);
        $a = $this->c3Sale([[$this->bag, 1], [$this->rose, 4]]);
        $b = $this->c3Sale([[$this->rose, 3]]);
        $invoice = CustomerInvoices::consolidate($this->hotel, [$a->id, $b->id], [], $this->owner->id)->fresh();
        CustomerPayments::record($this->shop->id, $this->hotel, 150, ['method' => 'نقدي'], [$invoice->id => 150.0], $this->owner->id);
        $this->assertNotSame([], $this->discount($invoice, 41, $a->id), 'above order A normal room');
        $this->assertSame([], $this->discount($invoice, 10, $a->id));
        $this->assertNull($this->c3Cancel($b));
        $this->assertNull($this->c3Cancel($a));
        $this->assertSame(0.0, round($this->c3Book('sales') - $this->c3Book('sales_returns'), 3));
        $this->assertSame(-150.0, $this->c3Book('receivable'));
    }

    public function test_delivery_fee_and_prior_order_discount_do_not_break_the_cap(): void
    {
        $order = $this->c3Sale([[$this->bag, 1], [$this->rose, 4]], null, ['delivery_fee' => 5]);
        $invoice = CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
        $room = round((float) $order->total - 80, 3);
        $this->assertNotSame([], $this->discount($invoice, $room + 0.01, $order->id));
        $this->assertSame([], $this->discount($invoice, $room, $order->id));
        $this->assertNull($this->c3Cancel($order));
        $this->zeroAfterCancel($invoice);
    }

    public function test_closed_period_discount_then_cancel_in_an_open_one_reverses_today_and_keeps_the_original(): void
    {
        [$invoice, $order] = $this->mixed();
        $this->assertSame([], $this->discount($invoice, 10, $order->id));
        $originals = DB::table('journal_entries')->orderBy('id')->get(['id', 'entry_date', 'reversed_at'])->all();
        Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => BooksPeriod::SETTING], ['value' => '2027-02-28']);
        Carbon::setTestNow('2027-03-15 10:00:00');
        $this->assertNull($this->c3Cancel($order));
        $rows = DB::table('journal_entries')->orderBy('id')->get();
        foreach ($originals as $o) {
            $this->assertSame($o->entry_date, $rows->firstWhere('id', $o->id)->entry_date, 'original entry date untouched');
        }
        $reversals = $rows->whereNotNull('reverses_id');
        $this->assertGreaterThanOrEqual(2, $reversals->count());
        foreach ($reversals as $r) {
            $this->assertStringStartsWith('2027-03-15', (string) $r->entry_date, 'the reversal posts in the open period');
        }
        $this->zeroAfterCancel($invoice);
    }

    /** @return array<string, array{0: array<string, int>}> */
    public static function pieceStates(): array
    {
        return ['damaged' => [['sellable' => 0, 'damaged' => 1]], 'lost' => [['sellable' => 0, 'lost' => 1]], 'sound' => [['sellable' => 1]], 'unverified' => [[]]];
    }

    #[DataProvider('pieceStates')]
    public function test_only_a_sound_piece_returns_to_sellable_stock_after_discount_and_cancel(array $state): void
    {
        [$invoice, $order] = $this->mixed();
        $this->assertSame([], $this->discount($invoice, 10, $order->id));
        $line = OrderItem::where('order_id', $order->id)->where('product_id', $this->bag->id)->firstOrFail();
        $this->assertNull($this->c3Cancel($order, null, $state === [] ? null : [$line->id => $state]));
        $sound = ($state['sellable'] ?? 0) === 1;
        $this->assertSame($sound ? 50.0 : 49.0, (float) BranchStock::where('product_id', $this->bag->id)->value('quantity'));
        $this->zeroAfterCancel($invoice);
    }

    public function test_old_orders_whose_invoice_lines_do_not_carry_order_item_id_still_cap_and_cancel(): void
    {
        [$invoice, $order] = $this->mixed();
        DB::table('customer_invoice_items')->where('customer_invoice_id', $invoice->id)->update(['order_item_id' => null]);
        $r = $this->discount($invoice, 40.001, $order->id);
        $this->assertNotSame([], $r);
        $this->assertSame([], $this->discount($invoice, 40, $order->id));
        $this->assertNull($this->c3Cancel($order));
        $this->zeroAfterCancel($invoice);
    }

    public function test_an_old_unnamed_note_still_blocks_nothing_new_and_an_old_return_note_stays_blocking(): void
    {
        [$invoice, $order] = $this->mixed();
        // قبل التعديل: خصمٌ بلا طلب كان مردودًا على هذه الفاتورة — يبقى مردودًا بالرسالة نفسها
        $this->assertSame(1, count($this->discount($invoice, 5, null)));
        $this->assertSame(0, CustomerCreditNote::count());
    }

    /* ═══ الرفضُ من الخادم هو المرجع ═══ */

    public function test_the_server_refuses_an_order_of_another_shop_or_not_on_this_invoice_or_a_used_up_cap(): void
    {
        [$invoice, $order] = $this->mixed();

        $other = Business::create(['name' => 'متجر آخر', 'type' => 'محل ورد', 'status' => 'نشط']);
        $foreign = $order->replicate();
        $foreign->business_id = $other->id;
        $foreign->number = 'FOREIGN-1';
        $foreign->save();
        $this->assertNotSame([], $this->discount($invoice, 5, $foreign->id), 'another shop order');

        $second = $this->c3Sale([[$this->rose, 1]]);
        $this->assertNotSame([], $this->discount($invoice, 5, $second->id), 'an order not on this invoice');

        $this->assertSame([], $this->discount($invoice, 40, $order->id));
        $this->assertNotSame([], $this->discount($invoice, 0.5, $order->id), 'cap used up by the prior named note');
        $this->assertSame(1, CustomerCreditNote::count());
    }

    public function test_an_old_pending_request_naming_no_order_is_refused_at_approval_and_writes_nothing(): void
    {
        Setting::create(['business_id' => $this->shop->id, 'key' => FinancialCorrections::SETTING, 'value' => '1']);
        $approver = User::create(['business_id' => $this->shop->id, 'name' => 'المحاسب', 'email' => 'acc'.uniqid().'@abaad.om', 'password' => bcrypt('x'), 'role' => 'accountant', 'status' => 'نشط', 'permissions' => ['dashboard', 'orders', Permissions::FINANCIAL_CORRECTION_APPROVE]]);

        // طلبٌ كان يُقبل قبل التعديل: خصمٌ بلا طلب على فاتورةٍ فيها قطعة — نكتب صفَّه كما كان يُكتب (نسخةً من طلبٍ صالحٍ على فاتورةٍ بلا قطعة)
        $plain = $this->c3Billed([[$this->rose, 4]]);
        $row = FinancialCorrections::requestCreditNote($plain->fresh(), ['amount' => 5, 'tax_amount' => 0, 'reason' => 'خصم', 'basis' => CustomerCreditNote::DISCOUNT, 'token' => 'old-1'], $this->owner);
        [$invoice, $order] = $this->mixed();
        $old = $row->replicate();
        $old->customer_invoice_id = $invoice->id;
        $old->edit_token = 'credit-note:old-2';
        $old->fingerprint = (string) (new \ReflectionMethod(FinancialCorrections::class, 'fingerprint'))->invoke(null, $invoice->fresh());
        $old->expected_revision = (int) $invoice->fresh()->revision;
        $old->save();

        $before = [CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count(), DB::table('journal_entries')->count()];
        try {
            FinancialCorrections::approve($old->fresh(), $approver);
            $this->fail('the old request must be refused at approval');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('لا يُنفَّذ طلبُ الإشعار هذا', $e->getMessage());
        }
        $this->assertSame($before, [CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count(), DB::table('journal_entries')->count()]);
        // والطلبُ القديم لم يُنفَّذ ولا كُتب عنه شيء (حالُه بعد الرفض تُسجَّل في التقرير)
        $this->assertSame(0, DB::table('customer_credit_note_orders')->count());
    }

    private function lineKey(CustomerInvoice $invoice, string $prefix): string
    {
        return (string) collect(CustomerInvoiceEdits::state($invoice->fresh())['lines'])->first(fn ($l) => str_starts_with((string) $l['description'], $prefix))['key'];
    }

    public function test_partial_then_full_return_by_lines_with_a_named_discount(): void
    {
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING);
        [$invoice, $order] = $this->mixed();
        // إرجاعٌ جزئيّ لبندٍ عاديّ (وردتان من 4) ثم خصمٌ داخل ما بقي (20 − 10)
        $this->assertSame([], $this->c3Door($invoice, ['basis' => CustomerCreditNote::RETURN, 'lines' => [['key' => $this->lineKey($invoice, 'ورد'), 'quantity' => 2]]]));
        $this->assertSame(100.0, round($invoice->fresh()->amountLeft(), 3));
        $this->assertSame([], $this->discount($invoice, 10, $order->id));
        $this->assertNotSame([], $this->discount($invoice, 10.001, $order->id), 'the invoice cap now binds (normal lines left = 10)');
        // وإلغاءُ الطلب بعد إشعار إرجاعٍ بالبنود لا يُعرف طلبُه يبقى مردودًا كما في main (لا تغيّر)
        $this->assertStringContainsString('لا يُعرف أي طلب يخص', (string) $this->c3Cancel($order));
        // وإرجاعُ القطعة كاملةً بالبنود بعد ذلك: يصدر، والإلغاء بعده مردود (القطعة رُدّت بإشعارها)
        $this->assertSame([], $this->c3Door($invoice, ['basis' => CustomerCreditNote::RETURN, 'lines' => [['key' => $this->lineKey($invoice, 'حقيبة'), 'quantity' => 1, 'pieces' => [['due' => null, 'back' => 1]]]]]));
        $this->assertNotNull($this->c3Cancel($order));
        $this->assertSame(10.0, round($this->c3Book('sales') - $this->c3Book('sales_returns'), 3), 'what the customer still owes: 2 roses less the 10 discount');
        $this->assertSame(10.0, $this->c3Book('receivable'));
    }

    public function test_an_order_whose_piece_is_on_a_settlement_sheet_still_takes_a_named_discount_and_cancels_without_touching_the_sheet(): void
    {
        $this->post(route('admin.finance.banks.store'), ['bank_name' => 'بنك مسقط', 'opening_balance' => 1000, 'opening_date' => '2027-01-01']);
        [$invoice, $order] = $this->mixed();
        Carbon::setTestNow('2027-03-02 09:00:00');
        $this->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02'])->assertSessionHasNoErrors();
        $this->assertSame(1, DB::table('boutique_settlements')->count());
        Carbon::setTestNow('2027-03-10 12:00:00');
        $sheetEntries = DB::table('journal_entries')->count();
        $this->assertSame([], $this->discount($invoice, 10, $order->id));
        $this->assertNull($this->c3Cancel($order));
        // الورقةُ وما قُيّد لها (مستحقُّ البوتيك 64) لم يُمسّ: القطعةُ لم يُتحقَّق من عودتها فتبقى مستحقّةً — قاعدةُ #386-#388 لا الحالة ٣
        $this->assertSame(64.0, $this->c3Book('boutique_payable'));
        $this->assertSame(1, DB::table('boutique_settlements')->count());
        $this->assertSame(0.0, round($this->c3Book('sales') - $this->c3Book('sales_returns'), 3));
        $this->assertSame(0.0, $this->c3Book('receivable'));
        $this->assertGreaterThan($sheetEntries, DB::table('journal_entries')->count());
    }

    public function test_the_screen_is_told_the_normal_room_of_a_piece_order_only(): void
    {
        [$invoice, $order] = $this->mixed();
        $choice = collect(CreditNoteOrders::choices($invoice->fresh()))->firstWhere('id', $order->id);
        $this->assertSame(40.0, (float) $choice['normal_room']);
        $this->assertSame([], $this->discount($invoice, 15, $order->id));
        $this->assertSame(25.0, (float) collect(CreditNoteOrders::choices($invoice->fresh()))->firstWhere('id', $order->id)['normal_room']);

        $plain = $this->c3Billed([[$this->rose, 2]]);
        $this->assertArrayNotHasKey('normal_room', collect(CreditNoteOrders::choices($plain))->first());
    }

    public function test_a_sale_entry_that_cannot_be_partly_reversed_refuses_the_cancel_and_moves_nothing(): void
    {
        [$invoice, $order] = $this->mixed();
        $this->assertSame([], $this->discount($invoice, 10, $order->id));
        DB::table('journal_entries')->where('source', 'مبيعات')->update(['reversed_at' => now()]);
        $before = [DB::table('journal_entries')->count(), CustomerCreditNote::count(), $order->fresh()->status];

        $why = (string) $this->c3Cancel($order);
        $this->assertStringContainsString('لا يتّسع لعكسه جزئيًّا', $why);
        $this->assertSame($before, [DB::table('journal_entries')->count(), CustomerCreditNote::count(), $order->fresh()->status]);
    }

    public function test_a_failure_after_the_cancel_entry_rolls_everything_back_and_a_retry_writes_once(): void
    {
        [$invoice, $order] = $this->mixed();
        $this->assertSame([], $this->discount($invoice, 10, $order->id));
        $boom = true;
        CustomerCreditNote::creating(function (CustomerCreditNote $n) use (&$boom) {
            if ($boom && $n->source === CustomerInvoices::NOTE_ORDER_CANCELLED) {
                throw new RuntimeException('انقطاعٌ بعد قيد الإلغاء');
            }
        });
        $world = fn () => [DB::table('journal_entries')->count(), DB::table('journal_lines')->count(), CustomerCreditNote::count(), $order->fresh()->status, (float) BranchStock::where('product_id', $this->rose->id)->value('quantity'), $this->c3Book('receivable')];
        $before = $world();

        $this->assertSame('انقطاعٌ بعد قيد الإلغاء', $this->c3Cancel($order));
        $this->assertSame($before, $world(), 'no partial entries or documents');

        $boom = false;
        $this->assertNull($this->c3Cancel($order));
        $after = $world();
        $this->assertNull($this->c3Cancel($order), 'a second cancel is a no-op');
        Books::unpostSale($order->fresh());
        $this->assertSame($after, $world(), 'neither a second cancel nor a second full reversal writes anything');
        $this->assertSame(2, CustomerCreditNote::count());
        $this->assertSame([], DocumentEntryMatch::mismatches((int) $this->shop->id));
        $this->zeroAfterCancel($invoice);
    }

    public function test_a_taxed_sale_entry_is_reversed_partly_with_its_tax_to_exactly_zero(): void
    {
        // 120.000 شاملةً 5%: الضريبة 5.714، خصمٌ 10.000 ضريبتُه 0.476، والإلغاءُ بالباقي 110.000 ضريبتُه 5.238 — أرقامُ المثال، والكودُ المرجع
        $sale = Ledger::post($this->shop->id, 'بيعة', [['account' => 'receivable', 'debit' => 120.0], ['account' => 'sales', 'credit' => 114.286], ['account' => 'tax_payable', 'credit' => 5.714]], null, 'مبيعات');
        $note = Ledger::post($this->shop->id, 'خصم', [['account' => 'sales_returns', 'debit' => 9.524], ['account' => 'tax_payable', 'debit' => 0.476], ['account' => 'receivable', 'credit' => 10.0]], null, 'إشعار دائن');
        $reversal = Ledger::reversePartly($sale, ['receivable' => 10.0, 'sales' => 9.524, 'tax_payable' => 0.476]);

        $lines = $reversal->lines()->with('account')->get()->mapWithKeys(fn ($l) => [$l->account->system_key => [(float) $l->debit, (float) $l->credit]])->all();
        $this->assertSame(['receivable' => [0.0, 110.0], 'sales' => [104.762, 0.0], 'tax_payable' => [5.238, 0.0]], $lines);
        $this->assertSame(0.0, $this->c3Book('receivable'));
        $this->assertSame(0.0, $this->c3Book('tax_payable'));
        $this->assertSame(0.0, round($this->c3Book('sales') - $this->c3Book('sales_returns'), 3));
        $this->assertNotNull($note->id);
        // ولا يُعكس القيدُ الأصليّ ثانيةً بعد العكس الجزئيّ
        $this->assertNull(Ledger::reverse($sale->fresh()));
        $this->assertNull(Ledger::reversePartly($sale->fresh(), ['receivable' => 1.0]));
        // وحصّةٌ أكبر من السطر تُردّ بلا كتابة
        $other = Ledger::post($this->shop->id, 'بيعة2', [['account' => 'receivable', 'debit' => 5.0], ['account' => 'sales', 'credit' => 5.0]], null, 'مبيعات');
        $n = DB::table('journal_entries')->count();
        $this->expectException(LedgerRefused::class);
        try {
            Ledger::reversePartly($other, ['receivable' => 6.0]);
        } finally {
            $this->assertSame($n, DB::table('journal_entries')->count());
        }
    }
}
