<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * النموذجُ نفسُه (الرمزُ نفسُه) يصل مرّتين في اللحظة نفسِها — ضغطتان أو إعادةُ طلب — من عمليّتين حقيقيّتين
 * باتّصالين منفصلين: يصدر إشعارٌ واحد، والدفترُ متوازن، ومستحقُّ البوتيك يُنقص مرّةً واحدة (أو لا يُمسّ).
 *
 * يمرّ الطلبُ من باب `POST /admin/customer-invoices/{id}/credit-note` الحقيقيّ. وقفلُ الذاكرة المؤقّتة (`Cache::lock`)
 * لا يشتركان فيه — لكلّ عمليّةٍ ذاكرتُها — فالحارسُ المُختبَر هنا قفلُ المتجر والفهرسُ الفريد (متجر، رمز) في القاعدة وحدهما.
 * وسياسةُ مستحقّات الفواتير مشغّلةٌ في الاختبار وحده. وعلى PostgreSQL وحدها.
 */
class TheSameCreditNoteRequestAtOnceWritesOneNoteTest extends TestCase
{
    use DatabaseTruncation, RacesInRealProcesses, TurnsOnAccountingPolicies;

    private Business $shop;

    private User $owner;

    private Customer $hotel;

    private Boutique $lama;

    private Product $silver;

    private Product $vase;

    private const POST = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
app('session')->put('current_branch', $ids['branch']);
$request = Illuminate\Http\Request::create('/admin/customer-invoices/'.$ids['invoice'].'/credit-note', 'POST', [], [], [],
    ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'], json_encode($ids['payload']));
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
return 'http '.$response->getStatusCode();
PHP;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'إشعارٌ مرّتين', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'note@conc.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111114', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->silver = Product::create(['business_id' => $this->shop->id, 'name' => 'قطعة فضّة', 'price' => 10, 'cost' => 0, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->lama->id]);
        $this->vase = Product::create(['business_id' => $this->shop->id, 'name' => 'مزهريّة', 'price' => 10, 'cost' => 4, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        $this->turnOnPolicy($this->shop->id, BoutiqueSwitches::INVOICE_DUES);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }
        parent::tearDown();
    }

    private function invoice(Product $p, int $qty): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->hotel, [], [
            ['product_id' => $p->id, 'description' => $p->name, 'quantity' => $qty, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id)->fresh();
    }

    private function assertBooksBalanced(): void
    {
        $this->assertSame(0, DB::table('journal_lines')->selectRaw('journal_entry_id')->groupBy('journal_entry_id')->havingRaw('ROUND(SUM(debit) - SUM(credit), 3) <> 0')->get()->count(), 'قيدٌ غير متوازن');
    }

    public function test_the_same_return_of_boutique_pieces_sent_twice_at_once_writes_one_note_and_cuts_the_due_once(): void
    {
        foreach ([0.0, 0.004, 0.012] as $round => $gap) {
            $invoice = $this->invoice($this->silver, 10);
            $item = (int) $invoice->items()->value('id');
            $due = Ledger::balance($this->shop->id, 'boutique_payable');
            $notes = CustomerCreditNote::count();

            $payload = ['reason' => 'عادت قطعتان', 'basis' => CustomerCreditNote::RETURN, 'token' => 'same-form-'.$round, 'amount' => 20, 'tax_amount' => 0,
                'pieces' => [$item => ['quantity' => 2, 'sellable' => 2]]];
            $outs = $this->raceInProcesses([self::POST, self::POST], ['invoice' => $invoice->id, 'owner' => $this->owner->id, 'branch' => (int) Branch::value('id'), 'payload' => $payload],
                [BoutiqueSwitches::INVOICE_DUES], [0.0, $gap]);

            $this->assertSame(['http 302', 'http 302'], $outs, 'لا خطأَ خادمٍ ولا جمود — جولة '.$round);
            $this->assertSame($notes + 1, CustomerCreditNote::count(), 'إشعارٌ واحد — جولة '.$round);
            $this->assertEqualsWithDelta($due - 16.0, Ledger::balance($this->shop->id, 'boutique_payable'), 0.0005, 'مستحقُّ البوتيك يُنقص مرّةً: 2 × 10 × 80%');
            $this->assertSame(2.0, (float) DB::table('boutique_invoice_lines')->where('customer_invoice_id', $invoice->id)->value('returned_quantity'), 'ما رُدّ قطعتان لا أربع');
        }
        $this->assertBooksBalanced();
    }

    public function test_the_same_money_note_sent_twice_at_once_writes_one_note_and_leaves_the_boutique_due_alone(): void
    {
        $due = Ledger::balance($this->shop->id, 'boutique_payable');
        foreach ([0.0, 0.004, 0.012] as $round => $gap) {
            $invoice = $this->invoice($this->vase, 10);
            $notes = CustomerCreditNote::count();
            $payload = ['reason' => 'خصمٌ للعميل', 'basis' => CustomerCreditNote::DISCOUNT, 'token' => 'same-money-'.$round, 'amount' => 20, 'tax_amount' => 0];
            $outs = $this->raceInProcesses([self::POST, self::POST], ['invoice' => $invoice->id, 'owner' => $this->owner->id, 'branch' => (int) Branch::value('id'), 'payload' => $payload],
                [BoutiqueSwitches::INVOICE_DUES], [0.0, $gap]);

            $this->assertSame(['http 302', 'http 302'], $outs, 'جولة '.$round);
            $this->assertSame($notes + 1, CustomerCreditNote::count(), 'إشعارٌ واحد — جولة '.$round);
            $this->assertEqualsWithDelta(20.0, (float) CustomerCreditNote::latest('id')->value('amount'), 0.0005);
        }
        $this->assertEqualsWithDelta($due, Ledger::balance($this->shop->id, 'boutique_payable'), 0.0005, 'صنفٌ بلا بوتيك: المستحقُّ لا يتحرّك');
        $this->assertBooksBalanced();
    }
}
