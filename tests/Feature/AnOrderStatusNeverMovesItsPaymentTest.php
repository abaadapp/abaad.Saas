<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\StorePaymentIntent;
use App\Models\User;
use App\Support\BoutiqueReturns;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\MarketingSettings;
use App\Support\OrderCorrection;
use App\Support\OrderPaymentState;
use App\Support\OrderStatus;
use App\Support\OrderTransition;
use App\Support\Store\WebCheckout;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * حالُ السداد من التحصيلات وحدها — لا يحرّكها نقلُ الطلب ولا تسليمُه.
 *
 * طلبُ الدفع عند الاستلام يُسلَّم قبل أن يُسجَّل مالُه، وقد لا يُسجَّل. فلو قرأ العرضُ
 * «تم التسليم» أو «مكتمل» دليلًا على القبض، لقال «مدفوع» عن مالٍ لم يصل، ولَما طُلب الباقي.
 *
 * فكلُّ نقلٍ يقبله `OrderStatus::canMove` — ما عدا الإلغاء، وله حالُه — يُجرى على طلبٍ من كلّ
 * نوع، ويُقارن قبله وبعده: حالُ السداد ومبالغُه كما تقرؤها الشاشة، وحقلُ البيعة الآجلة،
 * والباقي، والتحصيلاتُ والتخصيصاتُ والإشعاراتُ والحركاتُ والقيود. لا يتغيّر منها شيء.
 * ثمّ يُمشى الطلبُ في مساريه كلِّه من بابَي النقل (صفحة الطلب ولوحة التجهيز).
 */
class AnOrderStatusNeverMovesItsPaymentTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Product $vase;

    private Product $ring;

    private int $phone = 0;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (array_keys((array) config('storefront')) as $key) {
            if (str_starts_with($key, 'ribbon_') && str_ends_with($key, '_businesses')) {
                config(['storefront.'.$key => []]);
            }
        }
        app()->setLocale('ar');
        Carbon::setTestNow(Carbon::parse('2027-02-10 10:00:00', 'Asia/Muscat'));
        $this->shop = Business::create(['name' => 'متجر النقل', 'type' => 'عام', 'status' => 'نشط', 'site_slug' => 'paywalk', 'tier' => 'gold',
            'storefront_theme' => Business::THEME_RIBBON, 'boutiques_enabled' => true, 'order_notes_and_edits_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        MarketingSettings::save($this->shop->id, 'website', ['store_on' => '1', 'store_pay_cod' => '1']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'paywalk@abaad.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true, 'returns_terms' => BoutiqueReturns::TERMS_ALL, 'returns_terms_ref' => 'ع 1']);
        $this->vase = Product::create(['business_id' => $this->shop->id, 'name' => 'مزهرية', 'price' => 15, 'cost' => 5, 'quantity' => 500, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        $this->ring = Product::create(['business_id' => $this->shop->id, 'name' => 'خاتم', 'price' => 10, 'cost' => 0, 'quantity' => 500, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $lama->id]);
        $this->actingAs($this->owner);
        session(['current_branch' => null]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function payload(string $pay): array
    {
        $this->phone++;

        return [
            'items' => [['id' => $this->vase->id, 'variant_id' => null, 'qty' => 1], ['id' => $this->ring->id, 'variant_id' => null, 'qty' => 1]],
            'fulfil' => 'pickup', 'pay' => $pay, 'name' => 'مريم', 'phone' => '968991500'.str_pad((string) $this->phone, 2, '0', STR_PAD_LEFT), 'date' => '2027-02-11',
        ];
    }

    private function collect(CustomerInvoice $invoice, float $amount, array $extra = []): void
    {
        CustomerPayments::record($this->shop->id, Customer::findOrFail($invoice->customer_id), $amount, $extra + ['method' => 'نقدي'], [$invoice->id => $amount], $this->owner->id);
    }

    /** طلبٌ من كلّ نوعٍ يمسّه العرض — واسمُه ليُقال في الرسالة */
    private function order(string $kind): Order
    {
        $cod = fn () => WebCheckout::place($this->shop->fresh(), $this->payload('cod'), 'ar');
        $invoice = fn (Order $o) => CustomerInvoices::consolidate(Customer::findOrFail($o->fresh()->customer_id), [$o->id], [], $this->owner->id);

        return match ($kind) {
            // دفعٌ عند الاستلام لم يُفوتَر ولم يُقبض منه شيء
            'cod-unpaid' => $cod(),
            // فاتورتُه صدرت وقُبض منها عشرة
            'cod-partial' => tap($cod(), fn (Order $o) => $this->collect($invoice($o), 10)),
            // سُدّت فاتورتُه بشيكٍ لم يُصرف
            'cod-cheque' => tap($cod(), function (Order $o) use ($invoice) {
                $bank = BankAccount::firstOrCreate(['business_id' => $this->shop->id, 'bank_name' => 'بنك مسقط'], ['label' => 'الرئيسي', 'active' => true, 'is_primary' => true]);
                $this->collect($invoice($o), 25, ['method' => 'شيك', 'bank_account_id' => $bank->id, 'occurred_at' => now()->toDateString()]);
            }),
            // بيعةُ صندوقٍ نقديّة زادت بعد بيعها وبقي فرقُها على العميل (`balance_due`)
            'till-balance' => (function () {
                $this->phone++;
                $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
                    'items' => [['id' => $this->vase->id, 'name' => 'مزهرية', 'qty' => 1, 'price' => 15]],
                    'payment_method' => 'نقدي', 'client_uuid' => 'paywalk-till-'.$this->phone,
                ])->assertOk();
                $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
                OrderCorrection::setQuantity($order->fresh(), $order->items()->firstOrFail(), 2, 'أخذ قطعةً ثانية', OrderCorrection::SETTLE_DUE);
                $this->assertSame(15.0, (float) $order->fresh()->balance_due);

                return $order->fresh();
            })(),
            // دُفع ببطاقته عند الطلب
            'web-card' => (function () {
                $payload = $this->payload('card');
                $intent = StorePaymentIntent::create(['business_id' => $this->shop->id, 'reference' => 'paywalk-'.$this->phone, 'amount' => 25, 'currency' => 'OMR',
                    'status' => StorePaymentIntent::PAID, 'provider_transaction_id' => (string) (880000 + $this->phone), 'payload' => $payload, 'lang' => 'ar']);

                return WebCheckout::place($this->shop->fresh(), $payload, 'ar', paid: true, intent: $intent);
            })(),
        };
    }

    /** ما يقوله العرضُ وما يكتبه المال — قبل النقل وبعده */
    private function snapshot(Order $order): array
    {
        $o = DB::table('orders')->where('id', $order->id)->first();
        $bid = $this->shop->id;

        return [
            'pay' => OrderPaymentState::of($order->fresh()),
            'payment_status' => $o->payment_status,
            'payment_method' => $o->payment_method,
            'balance_due' => (float) $o->balance_due,
            'paid_after_sale' => (float) $o->paid_after_sale,
            'total' => (float) $o->total,
            'payments' => DB::table('customer_payments')->where('business_id', $bid)->count(),
            'allocations' => DB::table('customer_payment_allocations')->count(),
            'notes' => DB::table('customer_credit_notes')->count(),
            'transactions' => DB::table('transactions')->where('business_id', $bid)->count(),
            'entries' => DB::table('journal_entries')->where('business_id', $bid)->count(),
            'lines' => round((float) DB::table('journal_lines')->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
                ->where('journal_entries.business_id', $bid)->sum('journal_lines.debit'), 3),
            'stock' => DB::table('products')->where('business_id', $bid)->orderBy('id')->pluck('quantity')->all(),
        ];
    }

    /** كلُّ نقلٍ يقبله النظام ما عدا الإلغاء — `[من، إلى]` */
    private function moves(): array
    {
        $moves = [];
        foreach (OrderStatus::ALL as $from) {
            foreach (OrderStatus::ALL as $to) {
                if ($to !== OrderStatus::CANCELLED && $from !== $to && OrderStatus::canMove($from, $to)) {
                    $moves[] = [$from, $to];
                }
            }
        }

        return $moves;
    }

    public function test_every_status_move_leaves_the_payment_state_and_the_money_as_they_were(): void
    {
        $moves = $this->moves();
        $this->assertGreaterThanOrEqual(15, count($moves), 'خريطةُ النقل أقصرُ ممّا يُنتظر');
        $this->assertContains([OrderStatus::OUT_FOR_DELIVERY, OrderStatus::DELIVERED], $moves);
        $this->assertContains([OrderStatus::READY, OrderStatus::PICKED_UP], $moves);
        $this->assertContains([OrderStatus::DELIVERED, OrderStatus::COMPLETED], $moves);

        foreach (['cod-unpaid', 'cod-partial', 'cod-cheque', 'till-balance', 'web-card'] as $kind) {
            foreach ($moves as [$from, $to]) {
                $order = $this->order($kind);
                // الحالُ «من» تُكتب مباشرةً — الإعدادُ لا يمرّ بالنقل الذي يُختبر
                DB::table('orders')->where('id', $order->id)->update(['status' => $from]);
                $before = $this->snapshot($order);

                $this->assertNull(OrderTransition::apply($order->fresh(), $to), "{$kind}: «{$from}» ← «{$to}» رُدّ");
                $this->assertSame($to, $order->fresh()->status);
                $this->assertSame($before, $this->snapshot($order), "{$kind}: نقلُ «{$from}» إلى «{$to}» غيّر حالَ السداد أو المال");
            }
        }
    }

    public function test_a_cod_order_delivered_without_a_collection_stays_unpaid_with_its_whole_remainder(): void
    {
        $order = $this->order('cod-unpaid');
        $order->forceFill(['fulfillment_type' => 'delivery'])->save();

        // من بابَي النقل: صفحةُ الطلب، ثمّ لوحةُ التجهيز — حتى «مكتمل»
        $walk = [
            ['admin.orders.status', OrderStatus::CONFIRMED],
            ['admin.preparation.move', OrderStatus::PREPARING],
            ['admin.preparation.move', OrderStatus::READY],
            ['admin.orders.status', OrderStatus::OUT_FOR_DELIVERY],
            ['admin.preparation.move', OrderStatus::DELIVERY_FAILED],
            ['admin.preparation.move', OrderStatus::OUT_FOR_DELIVERY],
            ['admin.preparation.move', OrderStatus::DELIVERED],
            ['admin.orders.status', OrderStatus::COMPLETED],
        ];
        $before = $this->snapshot($order);
        foreach ($walk as [$route, $status]) {
            $this->post(route($route, $order->number), ['status' => $status])->assertSessionHasNoErrors();
            $this->assertSame($status, $order->fresh()->status, "لم يُنقل إلى «{$status}» من {$route}");
            $this->assertSame($before, $this->snapshot($order), "«{$status}» من {$route} غيّر حالَ السداد أو المال");
        }

        // سُلّم واكتمل ولم يُسجَّل مالُه: «غير مدفوع» بباقيه كلِّه — على الشاشات كلِّها
        $pay = OrderPaymentState::of($order->fresh());
        $this->assertSame(OrderPaymentState::UNPAID, $pay['state']);
        $this->assertSame(OrderPaymentState::UNPAID, $pay['label']);
        // وما بقي عليه في الحقل كما كان: التسليمُ لا يقبض مالًا
        $this->assertSame(25.0, (float) $order->fresh()->total);
        $this->assertSame('غير مدفوع', $order->fresh()->payment_status);
        $page = $this->get(route('admin.orders.show', $order->number))->assertOk()->viewData('page')['props']['order']['pay_state'];
        $this->assertSame($pay, $page);
    }

    public function test_a_pickup_walk_through_the_board_changes_nothing_either(): void
    {
        $order = $this->order('cod-partial');
        $before = $this->snapshot($order);

        foreach ([OrderStatus::PREPARING, OrderStatus::READY, OrderStatus::PICKED_UP] as $status) {
            $this->post(route('admin.preparation.move', $order->number), ['status' => $status])->assertSessionHasNoErrors();
            $this->assertSame($status, $order->fresh()->status);
        }
        $this->post(route('admin.orders.status', $order->number), ['status' => OrderStatus::COMPLETED])->assertSessionHasNoErrors();

        $this->assertSame($before, $this->snapshot($order));
        $pay = OrderPaymentState::of($order->fresh());
        $this->assertSame(OrderPaymentState::PARTIAL, $pay['state']);
        // استُلم ولم يُقبض باقيه: يبقى «مدفوع جزئيًا» كما هو، والحقلُ كما كُتب
        $this->assertSame('غير مدفوع', $order->fresh()->payment_status);
    }

    public function test_only_a_collection_moves_it(): void
    {
        $order = $this->order('cod-unpaid');
        foreach ([OrderStatus::PREPARING, OrderStatus::READY, OrderStatus::PICKED_UP] as $status) {
            OrderTransition::apply($order->fresh(), $status);
        }
        $this->assertSame(OrderPaymentState::UNPAID, OrderPaymentState::of($order->fresh())['state']);

        // التحصيلُ وحده يحرّكه
        $invoice = CustomerInvoices::consolidate(Customer::findOrFail($order->fresh()->customer_id), [$order->id], [], $this->owner->id);
        $this->collect($invoice, 25);
        $this->assertSame(OrderPaymentState::PAID, OrderPaymentState::of($order->fresh())['state']);
    }
}
