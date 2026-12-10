<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerCreditNoteOrder;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\OrderStatus;
use App\Support\Receivables;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * إشعارُ إرجاعٍ يسمّي طلبًا وإلغاءُ ذلك الطلب نفسِه معًا — من عمليّتين حقيقيّتين باتّصالين منفصلين (PostgreSQL وحدها).
 *
 * ═══ الجمودُ الذي كان (40P01) ═══
 *
 * الإلغاءُ (وكلُّ تصحيحٍ في `OrderCorrection`) يمسك صفَّ الطلب `FOR UPDATE` أوّلًا ثمّ يطلب المتجر.
 * والإشعارُ يمسك المتجرَ أوّلًا، ثمّ يكتب سطرَ `customer_credit_note_orders` فيطلب القاعدةُ ضمنًا قفلَ
 * `FOR KEY SHARE` على صفّ الطلب (المفتاحُ الأجنبيّ) — وهو يتعارض مع `FOR UPDATE`. فكلٌّ ينتظر ما في يد الآخر.
 * وهو قائمٌ في main لإشعارٍ عاديٍّ بلا بوتيك.
 *
 * ═══ كيف يُحبَس التوقيت ═══
 *
 * يدٌ ثالثة تمسك المتجرَ ثانيتين ونصفًا، والإشعارُ والإلغاءُ يصلان في أثنائه بفارقٍ محسوب: فمن سبق منهما
 * في الاصطفاف على المتجر هو من يناله حين يُفرج عنه. ولا إعادةَ محاولةٍ في الكود — `lock_timeout` هنا
 * في الاختبار وحده حتى لا يعلق التشغيلُ إن عاد خلل.
 */
class ACreditNoteNamingAnOrderAndItsCancelAtOnceNeverDeadlockTest extends TestCase
{
    use DatabaseTruncation, RacesInRealProcesses;

    private Business $shop;

    private User $owner;

    private Customer $company;

    private Product $vase;

    /** يدٌ تمسك المتجرَ ثمّ تُفرج — فيصطفّ الإشعارُ والإلغاءُ خلفها */
    private const HOLD_SHOP = <<<'PHP'
Illuminate\Support\Facades\DB::statement("SET lock_timeout = '20s'");
Illuminate\Support\Facades\DB::beginTransaction();
Illuminate\Support\Facades\DB::table('businesses')->where('id', $ids['shop'])->lockForUpdate()->first();
usleep(2_500_000);
Illuminate\Support\Facades\DB::commit();
return 'held';
PHP;

    /** إشعارُ إرجاعٍ بمبلغ ١٢ يسمّي الطلبَ — من بابه نفسِه (المتحكّم) */
    private const NOTE = <<<'PHP'
Illuminate\Support\Facades\DB::statement("SET lock_timeout = '20s'");
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
app('session')->put('current_branch', $ids['branch']);
$request = Illuminate\Http\Request::create('/admin/customer-invoices/'.$ids['invoice'].'/credit-note', 'POST', [], [], [],
    ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'],
    json_encode(['reason' => 'رُدّت باقات', 'basis' => 'return', 'token' => 'race-'.$ids['invoice'], 'amount' => 12, 'tax_amount' => 0, 'order_id' => $ids['order']]));
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
$body = json_decode((string) $response->getContent(), true);
return 'http '.$response->getStatusCode().' '.(is_array($body) ? (string) ($body['message'] ?? '') : '');
PHP;

    /** إلغاءُ الطلب — بابُ التصحيح نفسُه */
    private const CANCEL = <<<'PHP'
Illuminate\Support\Facades\DB::statement("SET lock_timeout = '20s'");
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
try {
    App\Support\OrderCorrection::cancel(App\Models\Order::findOrFail($ids['order']), 'إلغاء');
    return 'cancelled';
} catch (RuntimeException $e) {
    return 'refused: '.$e->getMessage();
}
PHP;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'زهور الجمود', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'dl@race.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->company = Customer::create(['business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92111116', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->vase = Product::create(['business_id' => $this->shop->id, 'name' => 'مزهريّة', 'price' => 10, 'cost' => 4, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true]);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }
        parent::tearDown();
    }

    /** طلبُ أربعِ مزهريّاتٍ آجل — وفاتورتُه الصادرة */
    private function billedOrder(): array
    {
        $this->actingAs($this->owner);
        $this->withSession(['current_branch' => (int) Branch::value('id')])->postJson('/pos/checkout', [
            'items' => [['id' => $this->vase->id, 'name' => $this->vase->name, 'qty' => 4, 'price' => 10]],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->company->id, 'client_uuid' => uniqid('r', true),
        ])->assertOk();
        $order = Order::latest('id')->firstOrFail();
        $invoice = CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();

        return [$order, ['shop' => $this->shop->id, 'invoice' => $invoice->id, 'order' => $order->id, 'owner' => $this->owner->id, 'branch' => (int) Branch::value('id')]];
    }

    private function assertBooksBalanced(): void
    {
        $this->assertSame(0, DB::table('journal_lines')->selectRaw('journal_entry_id')->groupBy('journal_entry_id')->havingRaw('ROUND(SUM(debit) - SUM(credit), 3) <> 0')->get()->count(), 'قيدٌ غير متوازن');
        $this->assertTrue(Receivables::reconcile($this->shop->id)['balanced'], 'الذمم تطابق الدفتر');
    }

    /** @return list<array{0: string, 1: list<float>}> الأولى للإشعار والثانية للإلغاء */
    public static function orderings(): array
    {
        return [
            'الإشعارُ يسبق في الاصطفاف' => ['note-first', [0.0, 0.6, 1.2]],
            'الإلغاءُ يسبق في الاصطفاف' => ['cancel-first', [0.0, 1.2, 0.6]],
        ];
    }

    #[DataProvider('orderings')]
    public function test_a_plain_refund_naming_an_order_and_its_cancel_finish_one_after_the_other(string $who, array $gaps): void
    {
        [$order, $ids] = $this->billedOrder();
        $stock = (int) $this->vase->fresh()->quantity;

        [$held, $note, $cancel] = $this->raceInProcesses([self::HOLD_SHOP, self::NOTE, self::CANCEL], $ids, [], $gaps);

        $this->assertSame('held', $held);
        $this->assertDoesNotMatchRegularExpression('/deadlock|40P01/i', $note.$cancel, 'جمودٌ بين الإشعار والإلغاء: '.json_encode([$note, $cancel], JSON_UNESCAPED_UNICODE));
        $manual = CustomerCreditNote::where('customer_invoice_id', $ids['invoice'])->where('source', CustomerInvoices::NOTE_MANUAL)->count();
        $byCancel = CustomerCreditNote::where('customer_invoice_id', $ids['invoice'])->where('source', CustomerInvoices::NOTE_ORDER_CANCELLED)->count();

        if ($who === 'note-first') {
            // الإشعارُ صدر وسمّى الطلبَ، فرُدّ الإلغاءُ برسالته الواضحة ولم يتحرّك شيءٌ منه
            $this->assertStringStartsWith('http 302', $note);
            $this->assertStringStartsWith('refused: ', $cancel);
            $this->assertStringContainsString('رُدّ منه بإشعار دائن سُمّي عنه', $cancel);
            $this->assertSame([1, 0, 1], [$manual, $byCancel, CustomerCreditNoteOrder::where('order_id', $order->id)->count()]);
            $this->assertSame(OrderStatus::COMPLETED, $order->fresh()->status);
            $this->assertSame($stock, (int) $this->vase->fresh()->quantity, 'الرفُّ لم يتحرّك');
            $this->assertEqualsWithDelta(12.0, Ledger::balance($this->shop->id, 'sales_returns'), 0.0005);
        } else {
            // الإلغاءُ سبق فنُفّذ بإشعاره الآليّ الوحيد، وردّ الإشعارُ اليدويّ بأنّ الطلب ملغى ولم يُكتب منه شيء
            $this->assertSame('cancelled', $cancel);
            $this->assertStringStartsWith('http 422', $note);
            // بإشعار الإلغاء الآليّ صارت الفاتورةُ مردودةً كلُّها — فيُردّ الإشعارُ اليدويّ بسقفها قبل أن يسأل عن الطلب
            $this->assertStringContainsString('رُدّت الفاتورة كلها بإشعارات سابقة', $note);
            $this->assertSame([0, 1, 0], [$manual, $byCancel, CustomerCreditNoteOrder::where('order_id', $order->id)->count()]);
            $this->assertSame(OrderStatus::CANCELLED, $order->fresh()->status);
            $this->assertSame($stock + 4, (int) $this->vase->fresh()->quantity, 'الرفُّ عاد مرّةً واحدة');
            $this->assertEqualsWithDelta(0.0, Ledger::balance($this->shop->id, 'receivable'), 0.0005);
        }
        $this->assertBooksBalanced();
    }
}
