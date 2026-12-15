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
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use App\Support\OrderStatus;
use App\Support\Receivables;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\RacesInRealProcesses;
use Tests\Support\TurnsOnAccountingPolicies;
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
    use DatabaseTruncation, RacesInRealProcesses, TurnsOnAccountingPolicies;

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

    /** إرجاعٌ بالبنود (بابُه يقفل الرفوفَ أوّلًا) يسمّي الطلبَ — بند واحد بكمّيّة ١ */
    private const NOTE_BY_LINES = <<<'PHP'
Illuminate\Support\Facades\DB::statement("SET lock_timeout = '20s'");
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
app('session')->put('current_branch', $ids['branch']);
$request = Illuminate\Http\Request::create('/admin/customer-invoices/'.$ids['invoice'].'/credit-note', 'POST', [], [], [],
    ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'],
    json_encode(['reason' => 'رُدّت باقات', 'basis' => 'return', 'token' => 'race-'.$ids['invoice'], 'lines' => [['key' => $ids['line'], 'quantity' => 1]], 'order_id' => $ids['order']]));
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
$body = json_decode((string) $response->getContent(), true);
return 'http '.$response->getStatusCode().' '.(is_array($body) ? (string) ($body['message'] ?? '') : '');
PHP;

    /** تسميةُ إشعارٍ صدر بلا طلب بعد صدوره (`CreditNoteOrders::link`) */
    private const LINK = <<<'PHP'
Illuminate\Support\Facades\DB::statement("SET lock_timeout = '20s'");
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
try {
    App\Support\CreditNoteOrders::link(App\Models\CustomerCreditNote::findOrFail($ids['note']), $ids['order'], 'تحقّقتُ من سند الاستلام', $ids['owner']);
    return 'linked';
} catch (App\Support\CreditNoteOrderRefused $e) {
    return 'refused: '.$e->getMessage();
}
PHP;

    /** قبضٌ عند تسليم الطلب نفسِه (`CollectOnDelivery`) */
    private const COLLECT = <<<'PHP'
Illuminate\Support\Facades\DB::statement("SET lock_timeout = '20s'");
$user = App\Models\User::findOrFail($ids['owner']);
auth()->setUser($user);
try {
    App\Support\CollectOnDelivery::collect(App\Models\Order::findOrFail($ids['order']), $user, ['amount' => 40, 'method' => 'نقدي', 'request_key' => 'dl-'.$ids['order']]);
    return 'collected';
} catch (App\Support\CollectionRefused $e) {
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

    #[DataProvider('orderings')]
    public function test_a_return_by_lines_naming_an_order_and_its_cancel_finish_one_after_the_other(string $who, array $gaps): void
    {
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES);
        [$order, $ids] = $this->billedOrder();
        $ids['line'] = (string) collect(CustomerInvoiceEdits::state(CustomerInvoice::findOrFail($ids['invoice']))['lines'])->first(fn ($l) => $l['parent_key'] === null)['key'];
        $stock = (int) $this->vase->fresh()->quantity;

        [$held, $note, $cancel] = $this->raceInProcesses([self::HOLD_SHOP, self::NOTE_BY_LINES, self::CANCEL], $ids, [InvoiceLoyalty::RETURN_RULES], $gaps);

        $this->assertSame('held', $held);
        $this->assertDoesNotMatchRegularExpression('/deadlock|40P01/i', $note.$cancel, 'جمودٌ: '.json_encode([$note, $cancel], JSON_UNESCAPED_UNICODE));
        $manual = CustomerCreditNote::where('customer_invoice_id', $ids['invoice'])->where('source', CustomerInvoices::NOTE_MANUAL)->count();
        $byCancel = CustomerCreditNote::where('customer_invoice_id', $ids['invoice'])->where('source', CustomerInvoices::NOTE_ORDER_CANCELLED)->count();

        if ($who === 'note-first') {
            $this->assertStringStartsWith('http 302', $note);
            $this->assertStringContainsString('رُدّ منه بإشعار دائن سُمّي عنه', $cancel);
            $this->assertSame([1, 0, 1], [$manual, $byCancel, CustomerCreditNoteOrder::where('order_id', $order->id)->count()]);
            $this->assertSame(OrderStatus::COMPLETED, $order->fresh()->status);
            $this->assertSame($stock, (int) $this->vase->fresh()->quantity);
        } else {
            $this->assertSame('cancelled', $cancel);
            $this->assertStringStartsWith('http 422', $note);
            $this->assertNotSame('http 422 ', $note, 'الرفضُ بلا رسالة');
            $this->assertSame([0, 1, 0], [$manual, $byCancel, CustomerCreditNoteOrder::where('order_id', $order->id)->count()]);
            $this->assertSame($stock + 4, (int) $this->vase->fresh()->quantity);
        }
        $this->assertBooksBalanced();
    }

    #[DataProvider('orderings')]
    public function test_naming_an_issued_note_later_and_the_cancel_finish_one_after_the_other(string $who, array $gaps): void
    {
        [$order, $ids] = $this->billedOrder();
        $this->actingAs($this->owner)->withSession(['current_branch' => $ids['branch']])->post('/admin/customer-invoices/'.$ids['invoice'].'/credit-note', [
            'amount' => 12, 'tax_amount' => 0, 'reason' => 'رُدّت باقات', 'basis' => CustomerCreditNote::RETURN, 'token' => 'pre-'.$ids['invoice'],
        ])->assertSessionHasNoErrors();
        $ids['note'] = (int) CustomerCreditNote::latest('id')->value('id');
        $stock = (int) $this->vase->fresh()->quantity;

        // والإلغاءُ يُردّ قبل المعاملة لإشعارٍ لم يُسمَّ بعد، فالسباقُ مع القبض عند تسليم الطلب نفسِه (بابٌ آخر يمسك الطلبَ)
        [$held, $link, $collect] = $this->raceInProcesses([self::HOLD_SHOP, self::LINK, self::COLLECT], $ids, [], $gaps);

        $this->assertSame('held', $held);
        $this->assertDoesNotMatchRegularExpression('/deadlock|40P01/i', $link.$collect, 'جمودٌ: '.json_encode([$link, $collect], JSON_UNESCAPED_UNICODE));
        $this->assertContains($link, ['linked'], 'التسمية: '.$link.' | '.$collect);
        $this->assertSame(1, CustomerCreditNoteOrder::where('order_id', $order->id)->count());
        $this->assertSame($stock, (int) $this->vase->fresh()->quantity);
        $this->assertBooksBalanced();
    }

    #[DataProvider('orderings')]
    public function test_a_collection_on_delivery_and_the_cancel_of_the_same_order_never_deadlock(string $who, array $gaps): void
    {
        [$order, $ids] = $this->billedOrder();

        [$held, $collect, $cancel] = $this->raceInProcesses([self::HOLD_SHOP, self::COLLECT, self::CANCEL], $ids, [], $gaps);

        $this->assertSame('held', $held);
        $this->assertDoesNotMatchRegularExpression('/deadlock|40P01/i', $collect.$cancel, 'جمودٌ: '.json_encode([$collect, $cancel], JSON_UNESCAPED_UNICODE));
        // القبضُ يسبق فيُقبض ثمّ يُحكم الإلغاءُ بما بعده، أو الإلغاءُ يسبق فيُرَدّ القبضُ بأنّ الطلب ملغى — ولا ثالث
        $this->assertTrue($collect === 'collected' || str_contains($collect, 'ملغى'), 'القبضُ: '.$collect);
        $this->assertSame($cancel === 'cancelled' ? OrderStatus::CANCELLED : OrderStatus::COMPLETED, $order->fresh()->status);
        if (str_contains($collect, 'ملغى')) {
            $this->assertSame('cancelled', $cancel);
            $this->assertSame(0, DB::table('customer_payments')->where('business_id', $this->shop->id)->count(), 'قبضٌ على طلبٍ ملغى');
        }
        $this->assertBooksBalanced();
    }
}
