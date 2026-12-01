<?php

namespace Tests\Feature;

use App\Support\BoutiqueSwitches;
use App\Support\InvoiceLoyalty;
use App\Support\AccountingPolicies;
use App\Exceptions\SettlementRefused;
use App\Models\ActivityLog;
use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueInvoiceReturn;
use App\Models\BoutiquePriceAgreement;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueReturnNetting;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoiceItem;
use App\Models\Expense;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\Transaction;
use App\Models\User;
use App\Support\BilledOrderCancel;
use App\Support\BoutiqueHolds;
use App\Support\BoutiqueMoney;
use App\Support\BoutiqueMovements;
use App\Support\BoutiquePartialReturns;
use App\Support\BoutiqueReturns;
use App\Support\Boutiques;
use App\Support\BoutiqueSales;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * قطعةُ بوتيكٍ منفردة تُرجَع بإشعارٍ قبل أن تحملها ورقة — تُخصم من ورقتها القادمة، مرّةً، بالبيسة.
 *
 * البندُ كما بِيع (الطلبُ المفوتَر لا تُعدَّل بنودُه)، وما رُدّ منه صفٌّ في `boutique_return_nettings`
 * تطرحه الحاسبةُ الموحّدة في الكشف والورقة والتقرير وملخّص المبيعات وسجلّ الحركات معًا، وتختمه
 * الورقةُ التي تحمله مرّةً واحدة. ولا مطالبةَ ولا خفضَ ورقةٍ مسدَّدة ولا قيدَ على 2160 أو 1370 ولا
 * حركةَ في السجلّ. والمفتاحُ يحكم الكتابة وحدها؛ والقراءةُ تطرح ما كُتب أيًّا كان. ولا بابَ يعكسه
 * ثانيةً: لا إلغاءُ الطلب، ولا تغييرُ البند، ولا إشعارٌ يتجاوز ما بقي، ولا مرتجعُ ما بعد الورقة.
 */
class APieceReturnedBeforeItsSheetIsNettedFromItTest extends TestCase
{
    use RefreshDatabase;
    use TurnsOnAccountingPolicies;

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Customer $hotel;

    private Boutique $lama;

    private Boutique $noor;

    /** @var array<string, Product> */
    private array $p = [];

    protected function setUp(): void
    {
        parent::setUp();
        foreach (array_keys((array) config('storefront')) as $key) {
            if (str_starts_with($key, 'ribbon_') && str_ends_with($key, '_businesses')) {
                config(['storefront.'.$key => []]);
            }
        }
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create([
            'name' => 'متجر الخصم', 'type' => 'محل ورد', 'status' => 'نشط',
            'boutiques_enabled' => true, 'boutique_components_enabled' => true, 'order_notes_and_edits_enabled' => true,
        ]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'netting@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111113', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);

        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->noor = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك نور', 'commission_rate' => 12.5, 'active' => true]);
        $this->p['bag'] = $this->product('حقيبة', 50, $this->lama->id);
        $this->p['ring'] = $this->product('خاتم', 12, $this->lama->id);
        $this->p['scarf'] = $this->product('وشاح', 13.335, $this->noor->id);
        $this->p['pin'] = $this->product('دبوس', 1.005, $this->noor->id);
        $this->p['rose'] = $this->product('ورد', 10, null);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══ أدوات ═══ */

    private function product(string $name, float $price, ?int $boutique): Product
    {
        $p = Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1,
            'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $p->id, 'quantity' => 50]);

        return $p;
    }

    private function on(): void
    {
        // إرجاعُ القطع وخصمُ ما لم تحمله ورقةٌ، والإرجاعُ بالبنود (#292) الذي يمرّان به — ثلاثُ سياساتٍ مستقلّة، مطفأةٌ افتراضًا
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING);
    }

    private function off(): void
    {
        // إرجاعُ القطع وخصمُها مطفآن — وقواعدُ نقاط الإرجاع مشغّلة، فالردُّ ردُّ القطعة لا ردُّ الإرجاع بالبنود
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES);
        DB::table('settings')->where('business_id', $this->shop->id)
            ->whereIn('key', [AccountingPolicies::PREFIX.BoutiquePartialReturns::POLICY, AccountingPolicies::PREFIX.BoutiquePartialReturns::NETTING])->delete();
    }

    /** بيعٌ آجلٌ للفندق من الصندوق — ثمّ فاتورةُ عميلٍ صادرةٌ عنه */
    private function billed(array $lines): CustomerInvoice
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => array_map(fn ($l) => ['id' => $this->p[$l[0]]->id, 'name' => $this->p[$l[0]]->name, 'qty' => $l[1], 'price' => (float) $this->p[$l[0]]->price], $lines),
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id, 'client_uuid' => uniqid('n', true),
        ])->assertOk();

        return CustomerInvoices::issue(CustomerInvoices::fromOrder($this->order(), [], $this->owner->id), $this->owner->id)->fresh();
    }

    private function order(): Order
    {
        return Order::where('business_id', $this->shop->id)->where('is_held', false)->latest('id')->firstOrFail();
    }

    private function key(CustomerInvoice $invoice, string $product): string
    {
        return (string) collect(CustomerInvoiceEdits::state($invoice->fresh())['lines'])
            ->first(fn ($l) => $l['description'] === $this->p[$product]->name && $l['parent_key'] === null)['key'];
    }

    private function item(string $product): OrderItem
    {
        return OrderItem::where('product_id', $this->p[$product]->id)->latest('id')->firstOrFail();
    }

    /** إشعارُ إرجاعٍ بالبنود — قطعةُ البوتيك بحالها */
    private function giveBack(CustomerInvoice $invoice, string $product, int $qty, array $state): CustomerCreditNote
    {
        return CustomerInvoices::creditNote($invoice->fresh(), 0, 0, 'أعاد الفندق قطعة', $this->owner->id, basis: CustomerCreditNote::RETURN,
            returnLines: [['key' => $this->key($invoice, $product), 'quantity' => $qty, 'pieces' => [['due' => null] + $state]]]);
    }

    private function sheet(Boutique $b): BoutiqueSettlement
    {
        Carbon::setTestNow('2027-03-02 09:00:00');

        return Boutiques::settle($this->shop, $b, '2027-02');
    }

    private function statement(Boutique $b): array
    {
        return Boutiques::statement($this->shop->id, $b->id, '2027-02');
    }

    private function sold(Boutique $b): array
    {
        return Boutiques::soldTotals($this->shop->id, $b, Carbon::parse('2027-02-01'), null, null, Carbon::parse('2027-02-28 23:59:59'));
    }

    private function summary(Boutique $b): array
    {
        return BoutiqueSales::summary($this->shop->id, BoutiqueSales::filters(Request::create('/', 'GET', ['period' => '2027-02', 'boutique' => (string) $b->id]), $this->shop->id));
    }

    private function rows(Boutique $b): array
    {
        return BoutiqueSales::rows($this->shop->id, BoutiqueSales::filters(Request::create('/', 'GET', ['period' => '2027-02', 'boutique' => (string) $b->id]), $this->shop->id))->items();
    }

    private function register(Boutique $b): array
    {
        return BoutiqueMovements::page($this->shop->id, $b->id, BoutiqueMovements::filters(Request::create('/', 'GET', ['period' => '2027-02'])), $this->owner);
    }

    private function shelf(string $product): int
    {
        return (int) BranchStock::where('branch_id', $this->branch->id)->where('product_id', $this->p[$product]->id)->value('quantity');
    }

    /** سطورُ القيود على حسابٍ من حسابات النظام — عددُها ومجموعُها */
    private function lines(string $account): array
    {
        $q = DB::table('journal_lines')->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->where('accounts.business_id', $this->shop->id)->where('accounts.system_key', $account);

        return [(clone $q)->count(), round((float) (clone $q)->sum('journal_lines.credit') - (float) (clone $q)->sum('journal_lines.debit'), 3)];
    }

    /** أرقامُ البوتيك كلُّها في الشاشات — لتُقارن قبل حدثٍ وبعده */
    private function everything(Boutique $b): array
    {
        $register = $this->register($b);

        return [
            'statement' => $this->statement($b),
            'sold' => $this->sold($b),
            'summary' => $this->summary($b),
            'rows' => $this->rows($b),
            'register' => [$register['rows'], $register['closing'], $register['balance']],
            'effects' => BoutiqueMovements::effects($this->shop->id, $b->id),
            'window' => BoutiqueSales::invoice($this->shop->id, (int) $this->order()->id),
        ];
    }

    /** إشعارٌ مكتوبٌ بيد — لبابٍ لا تبلغه الشاشة (`apply` وحده) */
    private function note(CustomerInvoice $invoice, array $items): CustomerCreditNote
    {
        return CustomerCreditNote::create([
            'business_id' => $this->shop->id, 'customer_invoice_id' => $invoice->id, 'number' => 'CN-HAND-'.uniqid(),
            'amount' => 1, 'tax_amount' => 0, 'issued_at' => now()->toDateString(), 'reason' => 'بيد', 'source' => CustomerInvoices::NOTE_MANUAL,
            'basis' => CustomerCreditNote::RETURN,
            // والسياستان كما يحفظهما الإصدارُ على بند القطع (`CustomerInvoices::returnLines`)
            'items' => array_map(fn (array $i) => isset($i['boutique']) ? $i + ['boutique_policy' => BoutiquePartialReturns::policy($this->shop->id)] : $i, $items),
        ]);
    }

    /* ═══ يُخصم من ورقته بالبيسة ═══ */

    public function test_a_piece_back_before_its_sheet_is_left_out_of_it_to_the_baisa_and_stamped_once(): void
    {
        $this->on();
        $invoice = $this->billed([['scarf', 3], ['rose', 1]]);
        $shelf = $this->shelf('scarf');
        $scarf = $this->item('scarf');

        $note = $this->giveBack($invoice, 'scarf', 1, ['back' => 1]);

        // صفٌّ واحد بلقطة البند، ينتظر ورقته — والقطعةُ عادت إلى الرفّ
        $row = BoutiqueReturnNetting::sole();
        $this->assertSame(
            [$note->id, $scarf->id, $this->noor->id, 1, 13.335, 'وشاح', 12.5, 13.335, BoutiqueReturn::SELLABLE, BoutiqueReturnNetting::NETTING, null],
            [(int) $row->customer_credit_note_id, (int) $row->order_item_id, (int) $row->boutique_id, $row->quantity, (float) $row->gross, $row->name, (float) $row->rate, (float) $row->unit_price, $row->condition, $row->status, $row->boutique_settlement_id],
        );
        $this->assertSame($shelf + 1, $this->shelf('scarf'));
        $this->assertSame(['quantity' => 1, 'gross_b' => 13335], BoutiqueMoney::netted($this->shop->id, [$scarf->id])[$scarf->id]);
        $this->assertSame(0, BoutiqueReturn::count(), 'كُتب مرتجعُ ما بعد الورقة لقطعةٍ لم تحملها ورقة');

        // ٤٠٫٠٠٥ − ١٣٫٣٣٥ = ٢٦٫٦٧٠، وعمولتُه ١٢٫٥٪ = ٣٫٣٣٣٧٥ ← ٣٫٣٣٤ (مرّةً على البند)، وصافيه ٢٣٫٣٣٦
        $s = $this->statement($this->noor);
        $this->assertSame([1, 2.0, 26.67, 3.334, 23.336], [$s['lines_count'], $s['quantity'], $s['gross'], $s['commission'], $s['net']]);
        $sold = $this->sold($this->noor);
        $this->assertSame([2.0, 26.67, 3.334, 23.336], [$sold['quantity'], $sold['gross'], $sold['commission'], $sold['net']]);
        $summary = $this->summary($this->noor)['standalone'];
        $this->assertSame([2.0, 26.67, 3.334, 23.336], [$summary['quantity'], $summary['gross'], $summary['commission'], $summary['net']]);
        $line = collect($this->rows($this->noor))->firstWhere('product', 'وشاح');
        $this->assertSame([2.0, 26.67, 3.334, 23.336], [$line['quantity'], $line['amount'], $line['commission'], $line['net']]);
        $window = BoutiqueSales::invoice($this->shop->id, (int) $this->order()->id);
        $this->assertSame(23.336, collect($window['shares']['boutiques'])->firstWhere('name', 'بوتيك نور')['standalone_net']);
        $this->assertSame(23.336, BoutiqueMovements::balance($this->shop->id, $this->noor->id)['unsettled']);
        $this->assertSame(23.336, BoutiqueMovements::effects($this->shop->id, $this->noor->id));

        // والورقةُ تحمل ما بقي بالبيسة — ومصروفُها وقيدُها كذلك
        [$payableLines, $payable] = $this->lines('boutique_payable');
        $sheet = $this->sheet($this->noor);
        $this->assertSame([26.67, 3.334, 23.336, 1], [(float) $sheet->gross, (float) $sheet->commission, (float) $sheet->net, (int) $sheet->lines_count]);
        $this->assertSame(23.336, (float) Expense::findOrFail($sheet->expense_id)->amount);
        $this->assertSame([$payableLines + 1, round($payable + 23.336, 3)], $this->lines('boutique_payable'));

        // وتختمه مرّةً — والكشفُ والتقريرُ بعدها كالورقة
        $row->refresh();
        $this->assertSame([BoutiqueReturnNetting::NETTED, $sheet->id], [$row->status, (int) $row->boutique_settlement_id]);
        $this->assertSame(0, $this->statement($this->noor)['lines_count']);
        $this->assertSame(23.336, $this->sold($this->noor)['net']);
        $this->assertSame(['quantity' => 1, 'gross_b' => 13335], BoutiqueMoney::netted($this->shop->id, [$scarf->id])[$scarf->id], 'الخصمُ يُقرأ بعد الورقة أيضًا');

        // وورقةٌ ثانيةٌ لا تجد ما تحمله، ولا تختمه ثانيةً
        try {
            Boutiques::settle($this->shop, $this->noor, '2027-02');
            $this->fail('صدرت ورقةٌ بلا بيع');
        } catch (SettlementRefused) {
        }
        $this->assertSame((int) $sheet->id, (int) $row->fresh()->boutique_settlement_id);

        // وبيعٌ جديدٌ في الشهر تحمله ورقةٌ ثانية — بصافيه هو، لا يُخصم منه ما خُصم من الأولى
        Carbon::setTestNow('2027-02-25 12:00:00');
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $this->p['scarf']->id, 'name' => 'وشاح', 'qty' => 1, 'price' => 13.335]], 'payment_method' => 'نقدي', 'client_uuid' => 'later',
        ])->assertOk();
        $second = $this->sheet($this->noor);
        $this->assertSame([13.335, 1.667, 11.668], [(float) $second->gross, (float) $second->commission, (float) $second->net]);
        $this->assertSame([(int) $sheet->id, 1], [(int) $row->fresh()->boutique_settlement_id, BoutiqueReturnNetting::where('boutique_settlement_id', $second->id)->count() + 1]);
    }

    public function test_a_netting_stamped_between_reading_and_stamping_refuses_the_whole_sheet(): void
    {
        $this->on();
        $invoice = $this->billed([['bag', 2]]);
        $this->giveBack($invoice, 'bag', 1, ['back' => 1]);
        $row = BoutiqueReturnNetting::sole();

        // يدٌ أخرى تختمه بين قراءة الورقة صفوفَها وختمها — فلا يُختم مرّتين ولا تصدر الورقة بلا ختمه
        $done = false;
        DB::listen(function ($q) use (&$done, $row) {
            if (! $done && str_contains($q->sql, 'boutique_return_nettings') && str_starts_with(strtolower(ltrim($q->sql)), 'select "id"')) {
                $done = true;
                DB::table('boutique_return_nettings')->where('id', $row->id)->update(['boutique_settlement_id' => 424242]); // رقمٌ مقصود: ورقةٌ أخرى ختمته
            }
        });

        try {
            $this->sheet($this->lama);
            $this->fail('صدرت ورقةٌ ختمت ما ختمته غيرُها');
        } catch (SettlementRefused) {
        }
        $this->assertTrue($done);
        $this->assertSame(0, BoutiqueSettlement::count());
        $this->assertSame([BoutiqueReturnNetting::NETTING, null], [$row->fresh()->status, $row->fresh()->boutique_settlement_id]);
    }

    public function test_one_then_the_rest_before_the_sheet_leave_nothing_of_that_line_and_add_up_to_the_baisa(): void
    {
        $this->on();
        $invoice = $this->billed([['scarf', 3], ['pin', 2]]);
        $shelf = $this->shelf('scarf');

        $this->giveBack($invoice, 'scarf', 1, ['damaged' => 1]);
        $this->giveBack($invoice, 'scarf', 2, ['back' => 1, 'lost' => 1]);

        // تراكميًّا: ثلثٌ ثمّ ثلثان — والأخيرةُ تأخذ ما بقي، فتجمع البندَ بالبيسة
        $rows = BoutiqueReturnNetting::orderBy('id')->get();
        $this->assertSame([[BoutiqueReturn::DAMAGED, 13.335], [BoutiqueReturn::SELLABLE, 13.335], [BoutiqueReturn::PENDING, 13.335]],
            $rows->map(fn ($r) => [$r->condition, (float) $r->gross])->all());
        $this->assertSame(40005, (int) $rows->sum(fn ($r) => BoutiqueMoney::baisa($r->gross)));
        $this->assertSame($shelf + 1, $this->shelf('scarf'), 'دخل الرفَّ ما تلف أو لم يعد');

        // البندُ لا يبقى منه شيء — والدبوسان ٢٫٠١٠ بعمولة ٠٫٢٥١ وصافي ١٫٧٥٩
        $s = $this->statement($this->noor);
        $scarf = collect($s['lines'])->firstWhere('name', 'وشاح');
        $this->assertSame([0.0, 0.0, 0.0, 0.0], [$scarf['quantity'], $scarf['gross'], $scarf['commission'], $scarf['net']]);
        $this->assertSame([2.01, 0.251, 1.759], [$s['gross'], $s['commission'], $s['net']]);

        $sheet = $this->sheet($this->noor);
        $this->assertSame([2.01, 0.251, 1.759, 2], [(float) $sheet->gross, (float) $sheet->commission, (float) $sheet->net, (int) $sheet->lines_count]);
        $this->assertSame(3, BoutiqueReturnNetting::where('boutique_settlement_id', $sheet->id)->where('status', BoutiqueReturnNetting::NETTED)->count());

        // ولا رابعة
        $this->expectException(ValidationException::class);
        $this->giveBack($invoice, 'scarf', 1, ['back' => 1]);
    }

    public function test_the_agreed_price_is_netted_by_the_pieces_left(): void
    {
        $this->on();
        $this->turnOnPolicy($this->shop->id, BoutiqueSwitches::AGREED_PRICE);
        BoutiquePriceAgreement::create(['business_id' => $this->shop->id, 'boutique_id' => $this->lama->id, 'product_id' => $this->p['ring']->id,
            'price' => 10, 'starts_on' => '2027-02-01', 'reference' => 'اتفاق الخاتم']);
        $invoice = $this->billed([['ring', 3]]);
        $this->assertSame(10.0, (float) $this->item('ring')->boutique_agreed_price);

        $this->giveBack($invoice, 'ring', 1, ['back' => 1]);
        // وباقي الفاتورة يُحصَّل: بالسياسة لا تحمل الورقةُ ما لم يكتمل تحصيلُه
        $payment = CustomerPayments::record($this->shop->id, $this->hotel, 24, ['method' => 'نقدي'], [$invoice->id => 24]);

        // خاتمان بيعا باثني عشر: الإجماليُّ ٢٤، والمتّفقُ عليه ١٠ × ٢ = ٢٠ وفرقُه ٤ للمتجر، والعمولةُ ٤، وللبوتيك ١٦
        $line = collect($this->statement($this->lama)['lines'])->firstWhere('name', 'خاتم');
        $this->assertSame([2.0, 24.0, 4.0, 4.0, 16.0], [$line['quantity'], $line['gross'], $line['adjustment'], $line['commission'], $line['net']]);
        // والقاعدةُ تقول ما تقوله الصفوف: التقريرُ وملخّصُ المبيعات وسجلُّ الحركات
        $sold = $this->sold($this->lama);
        $this->assertSame([2.0, 24.0, 4.0, 16.0], [$sold['quantity'], $sold['gross'], $sold['commission'], $sold['net']]);
        $this->assertSame(16.0, $this->summary($this->lama)['standalone']['net']);
        $this->assertSame(16.0, BoutiqueMovements::balance($this->shop->id, $this->lama->id)['unsettled']);
        $sheet = $this->sheet($this->lama);
        $this->assertSame([24.0, 4.0, 4.0, 16.0], [(float) $sheet->gross, (float) $sheet->adjustment, (float) $sheet->commission, (float) $sheet->net]);

        // وأُلغي التحصيلُ بعد الورقة: يُعلَّق ما حملته منه وحده — لا ما رُدّ قبلها (`BoutiqueHolds`)
        CustomerPayments::cancel($payment, 'خطأ في التحصيل');
        $this->assertSame(16.0, BoutiqueHolds::heldOn($sheet->id));
    }

    /* ═══ بندٌ له لقطةٌ في فاتورته (#278): يعكسه #271، لا يُخصم هنا ═══ */

    public function test_a_piece_with_a_mirror_line_on_its_invoice_never_gets_a_netting_row(): void
    {
        $this->on();
        $invoice = $this->billed([['bag', 2]]);
        $ciItem = CustomerInvoiceItem::where('customer_invoice_id', $invoice->id)->where('order_item_id', $this->item('bag')->id)->firstOrFail();
        $mirror = BoutiqueInvoiceLine::create([
            'business_id' => $this->shop->id, 'boutique_id' => $this->lama->id, 'boutique_name' => 'بوتيك لمى',
            'customer_invoice_id' => $invoice->id, 'customer_invoice_item_id' => $ciItem->id, 'branch_id' => $this->branch->id,
            'product_id' => $this->p['bag']->id, 'name' => 'حقيبة', 'quantity' => 2, 'unit_price' => 50, 'list_price' => 50, 'gross' => 100,
            'discount' => 0, 'tax_rate' => 0, 'tax_inclusive' => false, 'tax_amount' => 0, 'rule' => BoutiqueMoney::AS_RECORDED,
            'base' => 100, 'rate' => 20, 'commission' => 20, 'net' => 80, 'issued_at' => now(),
        ]);

        // الشاشةُ تردّه إلى «قطع البوتيك» في الإشعار — فلا إشعارَ ولا خصم
        try {
            $this->giveBack($invoice, 'bag', 1, ['back' => 1]);
            $this->fail('أُرجعت بالبنود قطعةٌ لها لقطةٌ في فاتورتها');
        } catch (ValidationException $e) {
            $this->assertStringContainsString('قطع البوتيك', (string) collect($e->errors())->flatten()->first());
        }

        // وإن بلغ الكاتبَ إشعارٌ بها: يعكسها بلقطتها مرّةً، ولا يكتب خصمًا — ولا ثانيةً بإعادته
        $note = $this->note($invoice, [[
            'key' => 'i'.$ciItem->id, 'description' => 'حقيبة', 'quantity_before' => 2, 'quantity_after' => 1, 'order_item_id' => $this->item('bag')->id,
            'boutique' => [['due' => null, 'kind' => 'standalone', 'name' => 'حقيبة', 'boutique' => 'بوتيك لمى', 'pieces' => 1, 'back' => 1, 'damaged' => 0, 'lost' => 0]],
        ]]);
        BoutiquePartialReturns::apply($invoice, $note);
        BoutiquePartialReturns::apply($invoice, $note);

        $this->assertSame(0, BoutiqueReturnNetting::count());
        $this->assertSame(1, BoutiqueInvoiceReturn::where('customer_credit_note_id', $note->id)->count());
        $this->assertSame([1.0, 40.0], [(float) $mirror->fresh()->returned_quantity, (float) $mirror->fresh()->returned_net]);
        $this->assertSame([], BoutiqueMoney::netted($this->shop->id, [$this->item('bag')->id]));
        $this->assertSame(80.0, $this->statement($this->lama)['net'], 'خُصم من بند الطلب ما عكسته لقطتُه');
    }

    /* ═══ لا مطالبة ولا خفض ولا قيد ولا حركة ═══ */

    public function test_a_netting_is_never_a_claim_a_reduction_a_ledger_line_or_a_movement(): void
    {
        $this->on();
        $invoice = $this->billed([['bag', 2]]);
        $receivable = $this->lines('boutique_receivable');
        $payable = $this->lines('boutique_payable');
        $before = $this->register($this->lama);
        $kinds = collect($before['rows'])->pluck('kind')->all();

        $this->giveBack($invoice, 'bag', 1, ['lost' => 1]);

        $this->assertSame([$receivable, $payable], [$this->lines('boutique_receivable'), $this->lines('boutique_payable')], 'قُيّد الخصمُ على 1370 أو 2160');
        $this->assertSame(0, BoutiqueReturns::claims($this->shop->id, $this->lama->id)->count());
        $this->assertSame(0, BoutiqueReturn::count());
        $after = $this->register($this->lama);
        $this->assertSame($kinds, collect($after['rows'])->pluck('kind')->all(), 'صار الخصمُ حركةً في السجلّ');
        $this->assertSame([80.0, 40.0], [collect($before['rows'])->firstWhere('kind', 'recorded')['amount'], collect($after['rows'])->firstWhere('kind', 'recorded')['amount']]);
        $this->assertSame(0.0, $after['balance']['claims']);
        $this->assertSame(number_format($after['balance']['net'], 3), number_format(BoutiqueMovements::effects($this->shop->id, $this->lama->id), 3));

        // والورقةُ بصافيها: لا خفضَ عليها ولا خصمَ مطالبة — وتُسدَّد كما صدرت
        $sheet = $this->sheet($this->lama);
        $expense = Expense::findOrFail($sheet->expense_id);
        $this->assertSame([40.0, 0.0, 40.0, []], [(float) $expense->amount, BoutiqueReturns::reductions($expense), BoutiqueReturns::payable($expense), BoutiqueReturns::unpaidReductions($this->shop->id)]);
        Carbon::setTestNow('2027-03-05 11:00:00');
        $this->post(route('admin.finance.banks.store'), ['bank_name' => 'بنك مسقط', 'opening_balance' => 1000, 'opening_date' => '2027-01-01'])->assertSessionHasNoErrors();
        $this->post(route('admin.expenses.paid', $expense->id), ['method' => 'تحويل بنكي'])->assertSessionHasNoErrors();
        // سُدّدت كما صدرت: أربعون — وصفُّها في «الحركات» سياسةُ السلسلة المستقلّة (`BoutiqueSwitches::CASH_ROWS`) المطفأة هنا
        $this->assertSame([Expense::PAID, 40.0], [$expense->fresh()->status, (float) $expense->fresh()->amount]);
        $this->assertSame(0, Transaction::where('kind', Transaction::BOUTIQUE_SHEET)->count());
        $this->assertSame(0.0, round(Ledger::balance($this->shop->id, 'boutique_payable'), 3) + 0.0);
        $this->assertSame([$receivable[0], 0.0], [$this->lines('boutique_receivable')[0], round(Ledger::balance($this->shop->id, 'boutique_receivable'), 3) + 0.0]);
        $this->assertSame(0, BoutiqueReturns::claims($this->shop->id, $this->lama->id)->count());
    }

    /* ═══ المفتاحُ يحكم الكتابة لا القراءة ═══ */

    public function test_the_switch_decides_the_writing_and_never_the_reading(): void
    {
        $this->on();
        $invoice = $this->billed([['bag', 2], ['pin', 3]]);
        $this->giveBack($invoice, 'bag', 1, ['back' => 1]);
        $on = [$this->everything($this->lama), $this->everything($this->noor)];

        $this->off();
        $this->assertNull(BoutiquePartialReturns::policy($this->shop->id)[BoutiquePartialReturns::POLICY]);
        $this->assertSame($on, [$this->everything($this->lama), $this->everything($this->noor)], 'أطفأ المفتاحُ قراءةَ ما كُتب');

        // والمطفأُ لا يكتب جديدًا: الدبوسُ قبل ورقته يُردّ بنصّه كما كان
        try {
            $this->giveBack($invoice, 'pin', 1, ['back' => 1]);
            $this->fail('كُتب خصمٌ والمفتاحُ مطفأ');
        } catch (ValidationException $e) {
            $this->assertStringContainsString('لا تُرجَع بإشعار', (string) collect($e->errors())->flatten()->first());
        }
        $this->assertSame(1, BoutiqueReturnNetting::count());

        // والورقةُ بالمفتاح مطفأً تخصم ما كُتب وتختمه
        $sheet = $this->sheet($this->lama);
        $this->assertSame([50.0, 40.0], [(float) $sheet->gross, (float) $sheet->net]);
        $this->assertSame((int) $sheet->id, (int) BoutiqueReturnNetting::sole()->boutique_settlement_id);
    }

    public function test_with_the_switch_off_a_piece_before_its_sheet_is_refused_as_before(): void
    {
        // الإرجاعُ بالبنود مشغّل، وإرجاعُ القطع مطفأ — والمطفأُ كلُّه يحرسه `ABoutiquePieceReturnFollowsItsThreeKeysTest`
        $this->off();
        $invoice = $this->billed([['bag', 2]]);

        try {
            $this->giveBack($invoice, 'bag', 1, ['back' => 1]);
            $this->fail('أُرجعت قطعةٌ والمفتاحُ مطفأ');
        } catch (ValidationException $e) {
            $this->assertSame(__('«:d» فيه قطعة بوتيك من طلب — لا تُرجَع بإشعار: الإشعار لا يسأل أعادت القطعة إلى الرف، ولا يعكس مستحق صاحبها. أرجِعها بإلغاء طلبها فيُسأل عن كل قطعة.', ['d' => 'حقيبة']),
                (string) collect($e->errors())->flatten()->first());
        }
        $this->assertSame([0, 0], [CustomerCreditNote::count(), BoutiqueReturnNetting::count()]);

        // والكاتبُ نفسُه لا يكتب والمفتاحُ مطفأ — ولو بلغه إشعارٌ من بابٍ آخر
        $item = $this->item('bag');
        $ciItem = CustomerInvoiceItem::where('customer_invoice_id', $invoice->id)->where('order_item_id', $item->id)->firstOrFail();
        $note = $this->note($invoice, [[
            'key' => 'i'.$ciItem->id, 'description' => 'حقيبة', 'quantity_before' => 2, 'quantity_after' => 1, 'order_item_id' => $item->id,
            'boutique' => [['due' => null, 'kind' => 'standalone', 'name' => 'حقيبة', 'boutique' => 'بوتيك لمى', 'pieces' => 1, 'back' => 1, 'damaged' => 0, 'lost' => 0]],
        ]]);
        $shelf = $this->shelf('bag');
        try {
            BoutiquePartialReturns::apply($invoice, $note);
            $this->fail('كتب الكاتبُ والمفتاحُ مطفأ');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('لا تُرجَع بإشعار', $e->getMessage());
        }
        $this->assertSame([0, $shelf], [BoutiqueReturnNetting::count(), $this->shelf('bag')]);
    }

    public function test_a_boutique_only_invoice_is_not_told_it_has_loyalty_points(): void
    {
        $this->on();
        $invoice = $this->billed([['bag', 1]]);

        // تُعرض بنودُ الإرجاع لأجل القطعة — وسببُها ليس النقاط، فلا تقول الشاشةُ «لهذه الفاتورة نقاط ولاء»
        $page = $this->get('/admin/customer-invoices/'.$invoice->id)->assertOk()->viewData('page')['props']['invoice'];
        $this->assertNotNull($page['return_lines']);
        $this->assertFalse($page['return_lines_for_loyalty']);
    }

    /* ═══ مرّةً واحدة، وقطعٌ كاملة، ومن طلبٍ وحده ═══ */

    public function test_running_the_writer_again_writes_nothing_and_moves_no_stock_twice(): void
    {
        $this->on();
        $invoice = $this->billed([['bag', 2]]);
        $note = $this->giveBack($invoice, 'bag', 1, ['back' => 1]);
        $state = fn () => [BoutiqueReturnNetting::count(), $this->shelf('bag'), DB::table('inventory_movements')->count(), ActivityLog::count()];
        $was = $state();

        BoutiquePartialReturns::apply($invoice->fresh(), $note->fresh());
        $this->assertSame($was, $state());

        // والقاعدةُ وراءه: الإشعارُ والبندُ والحالُ لا تتكرّر
        $row = BoutiqueReturnNetting::sole();
        $this->expectException(QueryException::class);
        BoutiqueReturnNetting::create(collect($row->getAttributes())->except(['id', 'created_at', 'updated_at'])->all());
    }

    public function test_the_writer_takes_whole_pieces_only(): void
    {
        $this->on();
        $invoice = $this->billed([['bag', 2]]);
        $item = $this->item('bag');
        $ciItem = CustomerInvoiceItem::where('customer_invoice_id', $invoice->id)->where('order_item_id', $item->id)->firstOrFail();
        $note = $this->note($invoice, [[
            'key' => 'i'.$ciItem->id, 'description' => 'حقيبة', 'quantity_before' => 2, 'quantity_after' => 0.5, 'order_item_id' => $item->id,
            'boutique' => [['due' => null, 'kind' => 'standalone', 'name' => 'حقيبة', 'boutique' => 'بوتيك لمى', 'pieces' => 1.5, 'back' => 1.5, 'damaged' => 0, 'lost' => 0]],
        ]]);
        $shelf = $this->shelf('bag');

        try {
            BoutiquePartialReturns::apply($invoice, $note);
            $this->fail('خُصم نصفُ قطعة');
        } catch (ValidationException $e) {
            $this->assertStringContainsString('عددًا صحيحًا', (string) collect($e->errors())->flatten()->first());
        }
        $this->assertSame([0, $shelf], [BoutiqueReturnNetting::count(), $this->shelf('bag')]);
    }

    public function test_a_manual_invoice_line_is_never_this_writers(): void
    {
        $this->on();
        $invoice = $this->billed([['bag', 1]]);
        $note = $this->note($invoice, [[
            'key' => 'i999', 'description' => 'بند يدوي', 'quantity_before' => 1, 'quantity_after' => 0, 'order_item_id' => null,
            'boutique' => [['due' => null, 'kind' => 'standalone', 'name' => 'بند يدوي', 'boutique' => 'بوتيك لمى', 'pieces' => 1, 'back' => 1, 'damaged' => 0, 'lost' => 0]],
        ]]);

        try {
            BoutiquePartialReturns::apply($invoice, $note);
            $this->fail('كتب الإرجاعُ الجزئيّ لبند فاتورةٍ بلا طلب');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('لا طلب وراءه', $e->getMessage());
        }
        $this->assertSame(0, BoutiqueReturnNetting::count());
    }

    /* ═══ ولا بابَ يعكس ما خُصم ثانيةً ═══ */

    public function test_no_cancel_decrease_replace_or_later_note_reverses_a_netted_piece_twice(): void
    {
        $this->on();
        // والوردُ يسع ما يُسمّى عن الطلب (#285) — فيبلغ الكاتبَ سؤالُ ما بقي من القطعة نفسِها
        $invoice = $this->billed([['bag', 2], ['rose', 6]]);
        $this->giveBack($invoice, 'bag', 1, ['back' => 1]);
        $order = $this->order();
        $bag = $this->item('bag');
        $figures = fn () => [BoutiqueMoney::netted($this->shop->id, [$bag->id]), $this->statement($this->lama)['net'], $this->shelf('bag'), (int) $bag->fresh()->quantity, $order->fresh()->status];
        $was = $figures();

        // والفاتورةُ صادرة: الإلغاءُ مردود، وتغييرُ البند مردود
        $this->assertNotNull(BilledOrderCancel::refusal($order->fresh()));
        $this->assertRefused(fn () => OrderCorrection::cancel($order->fresh(), 'ألغاه الزبون'));
        $this->assertRefused(fn () => OrderCorrection::setQuantity($order->fresh(), $bag->fresh(), 1, 'أعاد واحدة'));
        $this->assertSame($was, $figures());

        // وأُلغيت الفاتورةُ بعد الإشعار: يبقى الطلبُ مردودَ الإلغاء والتغيير — باسم القطعة وإشعارها
        CustomerInvoices::cancel($invoice->fresh(), 'خطأ في الفاتورة', $this->owner->id);
        $why = 'رُدّ من الطلب '.$order->number;
        $this->assertStringContainsString($why, (string) BilledOrderCancel::refusal($order->fresh()));
        $this->assertRefused(fn () => OrderCorrection::cancel($order->fresh(), 'ألغاه الزبون'), $why);
        $this->assertRefused(fn () => OrderCorrection::setQuantity($order->fresh(), $bag->fresh(), 1, 'أعاد واحدة'), $why);
        $this->assertRefused(fn () => OrderCorrection::replaceLine($order->fresh(), $bag->fresh(), ['product_id' => $this->p['ring']->id, 'qty' => 1], 'استبدال'), $why);
        $this->assertSame($was, $figures());
        $this->assertNull(BoutiquePartialReturns::nettedRefusal($order->fresh(), $this->item('rose')), 'رُدّ بندٌ لم يُخصم منه شيء');

        // وفاتورةٌ جديدةٌ للطلب: لا يُرجَع منها أكثرُ ممّا بقي من القطعة — وما بقي يُرجَع
        $again = CustomerInvoices::issue(CustomerInvoices::fromOrder($order->fresh(), [], $this->owner->id), $this->owner->id)->fresh();
        try {
            $this->giveBack($again, 'bag', 2, ['back' => 2]);
            $this->fail('أُرجعت القطعةُ نفسُها مرّتين');
        } catch (ValidationException $e) {
            $this->assertStringContainsString('رُدّ منها 1 من 2', (string) collect($e->errors())->flatten()->first());
        }
        $this->giveBack($again, 'bag', 1, ['back' => 1]);
        $this->assertSame(['quantity' => 2, 'gross_b' => 100000], BoutiqueMoney::netted($this->shop->id, [$bag->id])[$bag->id]);
        $this->assertSame(0.0, $this->statement($this->lama)['net']);
    }

    public function test_a_note_after_the_sheet_reverses_only_what_the_sheet_carried(): void
    {
        $this->on();
        $this->noor->update(['returns_terms' => BoutiqueReturns::TERMS_ALL, 'returns_terms_ref' => 'اتفاقية نور — البند 7']);
        // ثلاثةُ دبابيس بـ١٫٠٠٥ ونسبة ١٢٫٥٪: عمولةُ الواحد ٠٫١٢٥٦٢٥ — فيظهر كلُّ خطأٍ في الأساس بيسةً
        $invoice = $this->billed([['pin', 3]]);
        $this->giveBack($invoice, 'pin', 1, ['back' => 1]);
        $sheet = $this->sheet($this->noor);
        // حملت الورقةُ دبوسين: ٢٫٠١٠ − ٠٫٢٥١ = ١٫٧٥٩
        $this->assertSame(1.759, (float) $sheet->net);
        Carbon::setTestNow('2027-03-10 12:00:00');

        // ثانيةٌ بعد الورقة: ممّا حملته (١٫٧٥٩ − ٠٫٨٧٩ = ٠٫٨٨٠)، وثالثةٌ تأخذ ما بقي (٠٫٨٧٩) — فتجمع الورقةَ بالبيسة
        $this->giveBack($invoice, 'pin', 1, ['back' => 1]);
        $this->giveBack($invoice, 'pin', 1, ['damaged' => 1]);
        $notes = BoutiqueReturn::orderBy('id')->get();
        $this->assertSame([[1.005, 0.88], [1.005, 0.879]], $notes->map(fn ($n) => [(float) $n->gross, (float) $n->amount])->all());
        $this->assertSame(1759, (int) $notes->sum(fn ($n) => BoutiqueMoney::baisa($n->amount)), 'عُكس من البوتيك غيرُ ما حملته ورقته');

        // ولا رابعة: الثلاثُ رُدّت
        $this->expectException(ValidationException::class);
        $this->giveBack($invoice, 'pin', 1, ['back' => 1]);
    }

    /* ═══ ولا قراءةَ لكلّ بند ═══ */

    public function test_the_sheet_and_its_screens_read_the_nettings_once_whatever_the_number_of_lines(): void
    {
        $this->on();
        // كلُّ قياسٍ من الحال نفسِها: يُزرع ويُقاس ثمّ يُرجَع، فلا يفرق بين القياسين إلّا عددُ البنود
        $count = function (int $n): array {
            DB::beginTransaction();
            foreach (range(1, $n) as $i) {
                $this->p["piece{$i}"] = $this->product("قطعة {$i}", 3 + $i / 1000, $this->lama->id);
            }
            $invoice = $this->billed(array_map(fn ($i) => ["piece{$i}", 2], range(1, $n)));
            CustomerInvoices::creditNote($invoice, 0, 0, 'أعاد الفندق قطعًا', $this->owner->id, basis: CustomerCreditNote::RETURN,
                returnLines: array_map(fn ($i) => ['key' => $this->key($invoice, "piece{$i}"), 'quantity' => 1, 'pieces' => [['due' => null, 'back' => 1]]], range(1, $n)));
            $this->assertSame($n, BoutiqueReturnNetting::where('status', BoutiqueReturnNetting::NETTING)->count());

            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->statement($this->lama);
            $this->sold($this->lama);
            $this->summary($this->lama);
            $this->rows($this->lama);
            $this->register($this->lama);
            BoutiqueSales::invoice($this->shop->id, (int) $this->order()->id);
            $sheet = Boutiques::settle($this->shop, $this->lama, '2027-02');
            $log = DB::getQueryLog();
            DB::disableQueryLog();
            $this->assertSame($n, BoutiqueReturnNetting::where('boutique_settlement_id', $sheet->id)->count());
            DB::rollBack();

            return [count($log), count(array_filter($log, fn ($q) => str_contains($q['query'], 'boutique_return_nettings')))];
        };

        [$fewAll, $fewNetting] = $count(2);
        [$manyAll, $manyNetting] = $count(6);

        $this->assertSame($fewNetting, $manyNetting, 'قراءةُ الخصم تكبر مع عدد البنود');
        $this->assertSame($fewAll, $manyAll, 'تكبر الاستعلاماتُ مع عدد البنود');
        $this->assertSame(0, BoutiqueReturnNetting::count());
    }

    /**
     * وكلُّ قارئٍ للحاسبة في النظام يقرأ الخصم — بالضمّ في القاعدة، أو بالتحميل للصفوف.
     *
     * `BoutiqueMoney::sql` بلا خصمٍ قسمةُ البند وحده كما كانت (يقارنها بالكود
     * `OneCalculationForEveryBoutiqueBaisaTest`): فقارئٌ جديدٌ ينساه يقرأ قطعةً رُدّت كأنّها بيعت.
     */
    public function test_every_reader_of_the_calculator_reads_the_nettings(): void
    {
        $readers = 0;
        foreach (File::allFiles(app_path()) as $file) {
            if ($file->getFilename() === 'BoutiqueMoney.php') {
                continue;
            }
            $src = (string) file_get_contents($file->getPathname());
            preg_match_all('/BoutiqueMoney::sql\(([^)]*)\)/', $src, $m);
            foreach ($m[1] as $args) {
                $readers++;
                $this->assertMatchesRegularExpression('/,\s*true\s*$/', $args, $file->getRelativePathname().': BoutiqueMoney::sql('.$args.') لا يقرأ الخصم');
            }
            if (preg_match_all('/BoutiqueMoney::item\(/', $src) > 0) {
                $readers++;
                $this->assertStringContainsString('BoutiqueMoney::preloadNetted(', $src, $file->getRelativePathname().' يقرأ البنود بلا خصمها');
            }
        }
        $this->assertGreaterThanOrEqual(8, $readers);
    }

    /** يُردّ بابٌ — برسالته إن قيلت — ولا يتحرّك شيء */
    private function assertRefused(callable $act, ?string $says = null): void
    {
        try {
            DB::transaction(fn () => $act());
            $this->fail('مرّ بابٌ يعكس قطعةً خُصمت');
        } catch (RuntimeException $e) {
            if ($says !== null) {
                $this->assertStringContainsString($says, $e->getMessage());
            }
        }
    }
}
