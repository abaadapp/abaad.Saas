<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\TestCase;

/**
 * المعالجة (ب) للحالة ٣ مطفأةٌ (كما تُشحن): مساراتُ الخصم والتصحيح والإلغاء على فاتورة طلبٍ فيه قطعةُ بوتيك — وعلى طلبٍ عاديّ — تكتب
 * وتقول ما يكتبه main حرفًا. البصمةُ أدناه (قيودٌ وإشعاراتٌ ورسائلُ وأحوال) أُخذت بتشغيل هذا الملفّ نفسِه على main 369310373
 * (`KEYOFF_WRITE=<ملف>`) وتُقارَن هنا بـ`cmp`. لا يستعمل الملفُّ إلّا ما في main، فيجري عليه كما يجري هنا.
 */
class CaseThreeKeyOffAsMainTest extends TestCase
{
    use RefreshDatabase;

    private const FIXTURE = __DIR__.'/fixtures/case3-key-off-as-main.json';

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Customer $hotel;

    private Product $bag;

    private Product $rose;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر البصمة', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'fp@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111171', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);
        $lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->bag = $this->product('حقيبة لمى', 80, $lama->id);
        $this->rose = $this->product('ورد', 10);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, ?int $boutique = null): Product
    {
        $p = Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $p->id, 'quantity' => 50]);

        return $p;
    }

    private function billed(array $lines): array
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => array_map(fn ($l) => ['id' => $l[0]->id, 'name' => $l[0]->name, 'qty' => $l[1], 'price' => (float) $l[0]->price], $lines),
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id, 'client_uuid' => uniqid('k', true),
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        return [CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh(), $order];
    }

    private function door($invoice, array $form): array
    {
        session()->forget('errors');
        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', $form + ['reason' => 'سبب', 'tax_amount' => 0, 'token' => 'k-'.(++$this->n)]);
        $errors = session('errors');

        return match (true) {
            $errors === null => [],
            is_array($errors) => collect($errors)->flatten()->filter(fn ($v) => $v !== ':message')->values()->all(),
            default => collect($errors->getBag('default')->toArray())->flatten()->all(),
        };
    }

    private function attempt(callable $do): ?string
    {
        try {
            $do();
        } catch (RuntimeException $e) {
            return class_basename($e).': '.$e->getMessage();
        }

        return null;
    }

    /** ما يُرى بعد كلّ خطوة: القيودُ بسطورها، والإشعاراتُ، والذمّةُ، وحالُ الطلب — بلا أرقامٍ تعريفيّة */
    private function state(): array
    {
        $bid = (int) $this->shop->id;
        $lines = DB::table('journal_lines as l')->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')->join('accounts as a', 'a.id', '=', 'l.account_id')
            ->where('e.business_id', $bid)->orderBy('e.id')->orderBy('l.id')
            ->get(['e.source', 'e.reversed_at', 'e.reverses_id', 'a.code', 'l.debit', 'l.credit'])
            ->map(fn ($r) => [$r->source, $r->reversed_at !== null, $r->reverses_id !== null, $r->code, round((float) $r->debit, 3), round((float) $r->credit, 3)])->all();

        return [
            'lines' => $lines,
            'notes' => CustomerCreditNote::where('business_id', $bid)->orderBy('id')->get()->map(fn ($n) => [$n->source, (string) $n->basis, round((float) $n->amount, 3), DB::table('customer_credit_note_orders')->where('customer_credit_note_id', $n->id)->count()])->all(),
            'receivable' => round(Ledger::balance($bid, 'receivable'), 3),
            'sales' => round(Ledger::balance($bid, 'sales'), 3),
            'returns' => round(Ledger::balance($bid, 'sales_returns'), 3),
            'orders' => Order::where('business_id', $bid)->orderBy('id')->pluck('status')->all(),
            'stock' => BranchStock::where('business_id', $bid)->orderBy('product_id')->pluck('quantity')->map(fn ($q) => (float) $q)->all(),
        ];
    }

    private function fingerprint(): array
    {
        $out = [];
        // طلبُ قطعة بوتيك (80) + ورد (40): خصمٌ غيرُ مسمّى داخل بنوده العاديّة، ثمّ إلغاؤه، وتسميةُ الطلب، وتصحيحُ وسيلة الدفع
        [$invoice, $order] = $this->billed([[$this->bag, 1], [$this->rose, 4]]);
        $out['issued'] = $this->state();
        $out['discount_unnamed'] = [$this->door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT]), $this->state()];
        $out['cancel_after_it'] = [$this->attempt(fn () => OrderCorrection::cancel($order->fresh(), 'إلغاء')), $this->state()];
        $out['name_on_discount_door'] = [$this->door($invoice, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id]), $this->state()];
        $out['name_on_error_door'] = [$this->door($invoice, ['amount' => 5, 'basis' => CustomerCreditNote::ERROR, 'order_id' => $order->id]), $this->state()];
        $out['name_on_error_service'] = [$this->attempt(fn () => CustomerInvoices::creditNote($invoice->fresh(), 5, 0, 'سبب', $this->owner->id, basis: CustomerCreditNote::ERROR, forOrderId: $order->id)), $this->state()];
        $out['correction'] = [$this->attempt(fn () => OrderCorrection::setPaymentMethod($order->fresh(), 'بطاقة', 'خطأ وسيلة')), $this->state()];

        // وطلبٌ عاديٌّ بلا بوتيك: خصمٌ غيرُ مسمّى ثمّ إلغاؤه (مردود)، وطلبٌ آخر بلا إشعار يُلغى ويعكس
        [$plain, $plainOrder] = $this->billed([[$this->rose, 4]]);
        $out['plain_discount'] = [$this->door($plain, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT]), $this->state()];
        $out['plain_cancel_refused'] = [$this->attempt(fn () => OrderCorrection::cancel($plainOrder->fresh(), 'إلغاء')), $this->state()];
        [, $clean] = $this->billed([[$this->rose, 2]]);
        $out['clean_cancel'] = [$this->attempt(fn () => OrderCorrection::cancel($clean->fresh(), 'إلغاء')), $this->state()];

        return json_decode((string) json_encode($out, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION), true);
    }

    public function test_with_the_key_off_the_discount_correction_and_cancel_paths_are_what_main_writes_and_says(): void
    {
        $now = $this->fingerprint();

        if (($out = getenv('KEYOFF_WRITE')) !== false && $out !== '') {
            file_put_contents($out, json_encode($now, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION | JSON_PRETTY_PRINT)."\n");
            $this->markTestIncomplete('كُتبت البصمة: '.$out);
        }

        $this->assertFileExists(self::FIXTURE, 'بصمةُ main غائبة');
        $this->assertSame(json_decode((string) file_get_contents(self::FIXTURE), true), $now);
    }
}
