<?php

namespace Tests\Feature;

use App\Http\Controllers\Admin\PreparationController;
use App\Models\Addon;
use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Coupon;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoicePreparation;
use App\Models\Order;
use App\Models\PaymentGateway;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\StorePaymentIntent;
use App\Models\User;
use App\Support\CustomerInvoicePreparations;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\FlowerOrder;
use App\Support\Ledger;
use App\Support\MarketingSettings;
use App\Support\OrderStatus as Status;
use App\Support\PaymentLinks;
use App\Support\Paymob\Amount;
use App\Support\Store\Paymob;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * لوحةُ التجهيز تتابع العمل — ولا تحرّك مالًا ولا رفًّا.
 *
 * ═══ قاعدةُ المالك ═══
 *
 * العمليّةُ التجاريّة الأصليّة هي مصدرُ الحقيقة: بيعةُ الصندوق، وطلبُ الموقع،
 * وفاتورةُ العميل وسدادُها. واللوحةُ تتابع التنفيذ وحده. فنقلُ الطلب أو المهمّة
 * إلى «قيد التجهيز» أو «جاهز» أو «خرج للتوصيل» أو «تم التسليم» أو «تم
 * الاستلام» أو «مكتمل» لا يكتب وحدَه:
 *
 *   - بيعًا جديدًا، ولا تحصيلًا من الزبون؛
 *   - خصمًا من المخزون؛
 *   - مستحقًّا لبوتيك؛
 *   - فاتورةً ثانية؛
 *   - نقاطَ ولاءٍ مرّةً ثانية.
 *
 * ═══ ما يُحرس هنا ═══
 *
 * يُصنع كلُّ طلبٍ من بابه الحقيقيّ (الصندوق نقدًا وآجلًا وبعضَه، والموقع
 * بالدفع عند الاستلام وبالبطاقة عبر إشعار Paymob الموقَّع)، وفيه قطعةُ بوتيك
 * وباقةٌ فيها قطعةُ بوتيك (ومفتاحُ القطع مشغَّل) وإضافةٌ تأكل من الرفّ، والولاءُ
 * عاملٌ. ومهمّةُ فاتورةٍ سُدّدت فظهرت على اللوحة. ثمّ يُمشى كلٌّ منها في
 * اللوحة بطلب HTTP من صاحب المتجر خطوةً خطوة — إلى الأمام والخلف والجانب حيث
 * يجيز `OrderStatus` — حتى نهايته. وبعد كلّ خطوة:
 *
 *   1. لقطةُ المال والرفّ (`money`) هي لقطتُه بعد البيع حرفًا بحرف؛
 *   2. والقاعدةُ كلُّها (`everything`) لم يتغيّر فيها إلّا الحالُ ووقتُها في
 *      صفّ الطلب أو المهمّة، ومن قَبِل الطلبَ أوّلَ مرّة، وسطرُ السجلّ،
 *      ورسالةُ واتساب إن وُجدت؛
 *   3. والطلبُ نفسُه مكرَّرًا لا يكتب في الطلب ولا في المال شيئًا.
 *
 * ═══ وما ليس هنا ═══
 *
 * «ملغي» للطلب فعلٌ ماليٌّ مقصود (`OrderCorrection::cancel`: يردّ الرفَّ ويعكس
 * البيعَ والتكلفةَ و2160 والنقاطَ والكوبون) — فلا يُمشى إليه هنا كأنّه لا يحرّك
 * شيئًا. وللمهمّة لا يُبلغ أبدًا من اللوحة، ولا «مكتمل» (`NEVER`) — وذلك يُحرس.
 *
 * وأوراقُ الطباعة (`print_jobs`) ليست مالًا فلا تدخل لقطةَ المال، لكنّها تحت
 * الفحص الثاني: نقلٌ يكتب ورقةً يُسقط الحارسَ حتى يُقرَّر ذلك صراحةً.
 */
class TheBoardTracksWorkAndMovesNoMoneyTest extends TestCase
{
    use RefreshDatabase;

    /* ═══════════ الطرق — من «جديد» إلى «مكتمل»، كلُّ خطوةٍ تجيزها اللوحة ═══════════ */

    /** توصيلٌ من الصندوق نقدًا: إلى الأمام، ورجوعٌ إلى «مؤكّد» و«قيد التجهيز»، وتعذّرٌ مرّتين */
    private const TILL_DELIVERY_CASH = [
        Status::CONFIRMED, Status::PREPARING, Status::CONFIRMED, Status::READY, Status::PREPARING,
        Status::READY, Status::OUT_FOR_DELIVERY, Status::DELIVERY_FAILED, Status::READY,
        Status::OUT_FOR_DELIVERY, Status::DELIVERY_FAILED, Status::OUT_FOR_DELIVERY,
        Status::DELIVERED, Status::COMPLETED,
    ];

    /** توصيلٌ من الصندوق بالبطاقة: «جاهز ← مكتمل» مباشرةً */
    private const TILL_DELIVERY_CARD = [Status::CONFIRMED, Status::READY, Status::COMPLETED];

    /** استلامٌ آجل: تُسلَّم البضاعةُ والذمّةُ قائمة */
    private const TILL_PICKUP_CREDIT = [Status::PREPARING, Status::READY, Status::PICKED_UP, Status::COMPLETED];

    /** استلامٌ دُفع بعضُه: «جاهز ← مكتمل» والباقي ذمّة */
    private const TILL_PICKUP_PART_PAID = [Status::CONFIRMED, Status::READY, Status::COMPLETED];

    /** الموقع، الدفع عند الاستلام: يُسلَّم والمالُ لم يُقبض بعد */
    private const WEB_DELIVERY_COD = [
        Status::PREPARING, Status::READY, Status::OUT_FOR_DELIVERY, Status::DELIVERED, Status::COMPLETED,
    ];

    /** الموقع، بطاقة عبر Paymob: ذهابٌ وإيابٌ ثمّ استلام */
    private const WEB_PICKUP_CARD = [
        Status::CONFIRMED, Status::PREPARING, Status::CONFIRMED, Status::READY, Status::PREPARING,
        Status::READY, Status::PICKED_UP, Status::COMPLETED,
    ];

    /** كلُّ طرق الطلبات بنوع تسليمها — يقرؤها حارسُ التغطية */
    private const ORDER_WALKS = [
        ['delivery', self::TILL_DELIVERY_CASH],
        ['delivery', self::TILL_DELIVERY_CARD],
        ['pickup', self::TILL_PICKUP_CREDIT],
        ['pickup', self::TILL_PICKUP_PART_PAID],
        ['delivery', self::WEB_DELIVERY_COD],
        ['pickup', self::WEB_PICKUP_CARD],
    ];

    /** مهمّةُ فاتورةٍ للتوصيل — من «مؤكّد» إلى «تم التسليم» وهي نهايتُها على اللوحة */
    private const TASK_DELIVERY = [
        Status::PREPARING, Status::CONFIRMED, Status::READY, Status::PREPARING, Status::READY,
        Status::OUT_FOR_DELIVERY, Status::DELIVERY_FAILED, Status::READY, Status::OUT_FOR_DELIVERY,
        Status::DELIVERY_FAILED, Status::OUT_FOR_DELIVERY, Status::DELIVERED,
    ];

    private const TASK_PICKUP = [
        Status::READY, Status::PREPARING, Status::CONFIRMED, Status::PREPARING, Status::READY, Status::PICKED_UP,
    ];

    /**
     * ما يكتبه نقلُ الطلب في صفّه: الحالُ ووقتُها، ومن قَبِله أوّلَ مرّة (`OrderTransition::confirmation`)،
     * وأوّلُ خروجٍ لقطعه من المحلّ (`Order::hasLeftShop`، #386) — وقتٌ لا مال.
     */
    private const ORDER_MOVE_COLUMNS = ['status', 'updated_at', 'confirmed_at', 'confirmed_by', 'confirmed_by_name', 'left_shop_at'];

    /** وما يكتبه نقلُ المهمّة في صفّها (`CustomerInvoicePreparations::move`) */
    private const TASK_MOVE_COLUMNS = ['status', 'status_changed_at', 'updated_at'];

    /** ما يُضاف ولا يُمسّ القائمُ فيه: سطرُ السجلّ، ورسالةُ واتساب وطابورُها */
    private const APPEND_ONLY = ['activity_logs', 'jobs', 'whatsapp_messages'];

    /** ما لا يُقرأ: أدواتُ الإطار لا بياناتُ متجر */
    private const SKIP = ['sessions', 'cache', 'cache_locks', 'migrations', 'sqlite_sequence'];

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Customer $customer;

    private Product $piece;

    private Product $bundle;

    private Product $rose;

    private Product $vase;

    private Addon $vaseAddon;

    private Coupon $coupon;

    private int $links = 0;

    /** نداءٌ خرج إلى غير Paymob المحاكاة */
    private array $stray = [];

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 08:00:00');

        // ولا تلحق المتجرَ تخصيصاتُ متجرٍ بعينه إن صار معرّفُه منها على PostgreSQL
        foreach (['storefront', 'whatsapp'] as $file) {
            foreach ((array) config($file) as $key => $value) {
                if (str_ends_with((string) $key, '_businesses')) {
                    config([$file.'.'.$key => []]);
                }
            }
        }
        config(['storefront.ribbon_customer_portal.business' => 0]);

        // ولا نداءَ يخرج: Paymob وحدها محاكاة (صفحةُ بطاقة الموقع، ورابطُ الفاتورة)، وما سواها يُسقط الحارس
        Http::preventStrayRequests();
        Http::fake(function (HttpRequest $r) {
            $url = $r->url();

            if (str_contains($url, 'oman.paymob.com/v1/intention')) {
                return Http::response(['client_secret' => 'csk_board', 'intention_order_id' => '777'], 201);
            }
            if (str_contains($url, 'oman.paymob.com/api/auth/tokens')) {
                return Http::response(['token' => 'tok']);
            }
            if (str_contains($url, 'oman.paymob.com/api/ecommerce/payment-links')) {
                $n = ++$this->links;

                return Http::response([
                    'id' => 580000 + $n, 'shorten_url' => 'https://paymob.link/board'.$n, 'state' => 'created',
                    'expires_at' => now()->addDays(7)->format('Y-m-d\TH:i:s'), 'order' => 616000000 + $n,
                ]);
            }

            $this->stray[] = $url;

            return Http::response(['error' => 'unexpected '.$url], 404);
        });

        $this->shop = Business::create([
            'name' => 'متجر اللوحة', 'type' => 'محل ورد', 'status' => 'نشط', 'phone' => '24000000',
            'site_slug' => 'board-guard', 'tier' => 'gold', 'storefront_theme' => 'ribbon',
        ]);
        $this->shop->forceFill([
            'boutiques_enabled' => true,
            'boutique_components_enabled' => true,
            'customer_invoice_preparation_enabled' => true,
            'customer_invoice_preparation_enabled_at' => now()->subDay(),
        ])->save();

        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الخوير']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'pay_credit', 'value' => '1']);
        // والولاءُ عاملٌ بقواعده الافتراضيّة — البيعُ يكسب نقاطًا
        Setting::create(['business_id' => $this->shop->id, 'key' => 'loyalty_enabled', 'value' => '1']);

        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@board-guard.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->customer = Customer::create([
            'business_id' => $this->shop->id, 'name' => 'سالم', 'phone' => '92222222', 'language' => 'ar',
            'allow_credit_sales' => true, 'payment_terms_days' => 30,
        ]);

        $boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك القطع', 'commission_rate' => 10, 'active' => true]);
        $this->piece = $this->product('قطعة البوتيك', 10, $boutique);
        $this->bundle = $this->product('باقة فيها قطعة', 25);
        RecipeItem::create([
            'business_id' => $this->shop->id, 'product_id' => $this->bundle->id,
            'component_product_id' => $this->piece->id, 'quantity' => 1, 'wastage_percent' => 0,
        ]);
        $this->rose = $this->product('وردة', 4);
        $this->vase = $this->product('مزهرية', 3);
        $this->vaseAddon = Addon::create([
            'business_id' => $this->shop->id, 'name' => 'مزهرية', 'price' => 3, 'active' => true,
            'pos_enabled' => true, 'web_enabled' => true, 'scope' => Addon::SCOPE_ALL,
            'inventory_product_id' => $this->vase->id, 'inventory_quantity' => 1,
        ]);
        $this->coupon = Coupon::create([
            'business_id' => $this->shop->id, 'code' => 'BOARD10', 'type' => 'نسبة', 'value' => 10, 'active' => true,
        ]);

        MarketingSettings::save($this->shop->id, 'website', [
            'store_on' => '1', 'store_pay_cod' => '1', 'store_delivery_fee' => '0',
            'store_delivery_areas' => 'الخوير', 'store_delivery_slots' => '9 ص – 12 م',
        ]);
        PaymentGateway::create([
            'business_id' => $this->shop->id, 'provider' => PaymentGateway::PAYMOB, 'active' => true,
            'public_key' => 'pk_board', 'secret_key' => 'sk_board', 'hmac_secret' => 'hmac-board',
            'card_integration_id' => '4569876', 'api_key' => 'api', 'mode' => PaymentGateway::LIVE,
        ]);
    }

    protected function assertPostConditions(): void
    {
        $this->assertSame([], $this->stray, 'نداءٌ خرج إلى غير Paymob المحاكاة');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══════════════════════════ الطلبات ═══════════════════════════ */

    public function test_a_till_delivery_paid_in_cash_walks_every_step_and_moves_no_money(): void
    {
        $order = $this->tillSale([
            'coupon_code' => $this->coupon->code,
            'fulfillment_type' => 'delivery', 'scheduled_for' => '2027-02-11 10:00:00',
            'recipient_name' => 'مريم', 'recipient_phone' => '99887766', 'delivery_address' => 'الخوير، فيلا ١٢',
        ]);

        $this->assertSame('مدفوع', $order->payment_status);
        $this->assertTheSaleIsWhole($order, coupon: true);

        $this->walkOrder($order, self::TILL_DELIVERY_CASH);
    }

    public function test_a_till_delivery_paid_by_card_is_completed_from_ready_and_moves_no_money(): void
    {
        $order = $this->tillSale([
            'payment_method' => 'بطاقة',
            'fulfillment_type' => 'delivery', 'scheduled_for' => '2027-02-11 10:00:00',
            'recipient_name' => 'مريم', 'recipient_phone' => '99887766', 'delivery_address' => 'الخوير، فيلا ١٢',
        ]);

        $this->assertSame('مدفوع', $order->payment_status);
        $this->assertSame('بطاقة', $order->payment_method);
        $this->assertTheSaleIsWhole($order);

        $this->walkOrder($order, self::TILL_DELIVERY_CARD);
    }

    public function test_a_till_pickup_sold_on_credit_is_handed_over_without_collecting_the_debt(): void
    {
        $order = $this->tillSale([
            'credit' => true, 'paid_now' => 0,
            'fulfillment_type' => 'pickup', 'scheduled_for' => '2027-02-11 12:00:00',
        ]);

        $this->assertSame('غير مدفوع', $order->payment_status);
        $this->assertTheSaleIsWhole($order);
        $this->assertSame(0, DB::table('customer_payments')->count(), 'البيعُ الآجل بلا تحصيلٍ عند البيع');

        $this->walkOrder($order, self::TILL_PICKUP_CREDIT);
    }

    public function test_a_till_pickup_part_paid_is_completed_without_collecting_the_rest(): void
    {
        $order = $this->tillSale([
            'credit' => true, 'paid_now' => 5,
            'fulfillment_type' => 'pickup', 'scheduled_for' => '2027-02-11 16:00:00',
        ]);

        $this->assertSame('pickup', $order->fulfillment_type);
        $this->assertTheSaleIsWhole($order);
        $this->assertSame(1, DB::table('customer_payments')->count(), 'ما دُفع عند البيع تحصيلٌ واحد');

        $this->walkOrder($order, self::TILL_PICKUP_PART_PAID);
    }

    public function test_a_website_cash_on_delivery_order_is_delivered_without_recording_a_collection(): void
    {
        $this->postJson('/s/board-guard/checkout', $this->webCart([
            'fulfil' => 'delivery', 'pay' => 'cod', 'area' => 'الخوير', 'address' => 'شارع ٤٥، فيلا ١٢',
        ]))->assertOk();
        $order = Order::where('business_id', $this->shop->id)->sole();

        $this->assertSame('website', $order->channel);
        $this->assertSame('delivery', $order->fulfillment_type);
        $this->assertTheSaleIsWhole($order, loyalty: false);

        $this->walkOrder($order, self::WEB_DELIVERY_COD);
    }

    public function test_a_website_card_order_paid_through_paymob_is_completed_without_a_second_sale(): void
    {
        $this->postJson('/s/board-guard/checkout', $this->webCart(['fulfil' => 'pickup', 'pay' => 'card']))->assertOk();
        $intent = StorePaymentIntent::sole();
        $this->assertSame(0, Order::count(), 'لا طلبَ قبل أن يصل المال');

        $this->paymob($intent);
        $order = Order::where('business_id', $this->shop->id)->sole();

        $this->assertSame('مدفوع', $order->payment_status);
        $this->assertSame(StorePaymentIntent::PAID, $intent->fresh()->status);
        $this->assertTheSaleIsWhole($order, loyalty: false);

        $this->walkOrder($order, self::WEB_PICKUP_CARD);

        // وإشعارُ Paymob نفسُه بعد الإكمال لا يكتب بيعًا ثانيًا
        $base = $this->money();
        $this->paymob($intent->fresh());
        $this->assertNoMoneyMoved($base, 'إشعار Paymob المكرّر بعد «مكتمل»');
    }

    /* ═══════════════════════════ مهامُّ الفواتير ═══════════════════════════ */

    public function test_an_invoice_task_paid_by_link_is_delivered_without_touching_its_invoice_or_points(): void
    {
        $task = $this->paidTask([
            'fulfillment_type' => 'delivery', 'recipient_name' => 'مريم', 'recipient_phone' => '99887766',
            'delivery_address' => 'الخوير، فيلا ١٢',
        ], byLink: true);

        $this->assertSame(CustomerInvoicePreparations::FROM_PAYMOB, $task->activation_source);
        $this->assertGreaterThan(0, (int) $this->customer->fresh()->points, 'سدادُ الرابط كسب نقاطًا');

        $this->walkTask($task, self::TASK_DELIVERY);

        // وبعد التسليم خرجت من اللوحة: لا يُعاد بها إلى الطاولة
        $this->refusedTaskMove($task, Status::PREPARING, $this->everything());
    }

    public function test_an_invoice_task_paid_in_cash_is_picked_up_and_never_reaches_cancelled_or_completed(): void
    {
        $task = $this->paidTask(['fulfillment_type' => 'pickup'], byLink: false);

        $this->assertSame(CustomerInvoicePreparations::FROM_PAYMENT, $task->activation_source);

        $this->walkTask($task, self::TASK_PICKUP);

        $this->refusedTaskMove($task, Status::COMPLETED, $this->everything());
    }

    /* ═══════════════════════════ التغطية ═══════════════════════════ */

    /**
     * الطرقُ تمشي كلَّ انتقالٍ تجيزه اللوحة — ويسقط هذا يوم يُضاف انتقالٌ لا تمشيه.
     *
     * للطلبات: ما يُبلغ من «جديد» بـ`OrderStatus::nextFrom` بلا الإلغاء وبلا ما لا
     * يناسب نوعَ التسليم كما تقرؤه اللوحة (`PreparationController::NOT_FOR`) —
     * لكلّ نوعٍ وحده. وللمهامّ: ما يعرضه `CustomerInvoicePreparations::next` من
     * «مؤكّد» لكلّ نوع، وليس فيه «ملغي» ولا «مكتمل» من أيّ حال.
     */
    public function test_the_walks_cover_every_move_the_board_allows(): void
    {
        $unfit = (new \ReflectionClassConstant(PreparationController::class, 'NOT_FOR'))->getValue();
        $types = array_values(array_unique(array_column(self::ORDER_WALKS, 0)));
        sort($types);
        $kinds = FlowerOrder::FULFILLMENT;
        sort($kinds);
        $this->assertSame($kinds, $types, 'لكلّ نوع تسليمٍ طريقٌ على الأقلّ');

        foreach ($types as $type) {
            $edges = $this->reachable(Status::PENDING, fn (string $from) => array_diff(
                Status::nextFrom($from), [Status::CANCELLED], $unfit[$type] ?? [],
            ));

            $walked = [];
            foreach (self::ORDER_WALKS as [$of, $walk]) {
                if ($of === $type) {
                    $walked = array_merge($walked, $this->edgesOf(Status::PENDING, $walk));
                    $this->assertSame(Status::COMPLETED, end($walk), 'كلُّ طريقِ طلبٍ ينتهي «مكتمل»');
                }
            }

            $this->assertSame([], array_values(array_diff($walked, $edges)), "طريقُ {$type} يمشي ما لا تجيزه اللوحة");
            $this->assertSame([], array_values(array_diff($edges, $walked)), "انتقالٌ تجيزه اللوحةُ لطلب {$type} لا يمشيه هذا الحارس");
        }

        foreach (['delivery' => self::TASK_DELIVERY, 'pickup' => self::TASK_PICKUP] as $type => $walk) {
            $edges = $this->reachable(CustomerInvoicePreparations::FIRST, function (string $from) use ($type) {
                $next = CustomerInvoicePreparations::next($this->taskAt($from, $type));
                $this->assertNotContains(Status::CANCELLED, $next, "مهمّةُ الفاتورة في «{$from}» تُلغى من اللوحة");
                $this->assertNotContains(Status::COMPLETED, $next, "مهمّةُ الفاتورة في «{$from}» تُكمَل من اللوحة");

                return $next;
            });
            $walked = $this->edgesOf(CustomerInvoicePreparations::FIRST, $walk);

            $this->assertContains(end($walk), CustomerInvoicePreparations::CLOSED, 'طريقُ المهمّة ينتهي بتسليمها');
            $this->assertSame([], array_values(array_diff($walked, $edges)), "طريقُ مهمّة {$type} يمشي ما لا تجيزه اللوحة");
            $this->assertSame([], array_values(array_diff($edges, $walked)), "انتقالٌ تجيزه اللوحةُ لمهمّة {$type} لا يمشيه هذا الحارس");
        }
    }

    /** كلُّ انتقالٍ يُبلغ من حالٍ بدالّة «إلى أين» — «من → إلى» */
    private function reachable(string $start, \Closure $next): array
    {
        $edges = [];
        $seen = [];
        $queue = [$start];

        while ($queue) {
            $from = array_shift($queue);
            if (isset($seen[$from])) {
                continue;
            }
            $seen[$from] = true;

            foreach ($next($from) as $to) {
                $edges[] = $from.' → '.$to;
                $queue[] = $to;
            }
        }

        return array_values(array_unique($edges));
    }

    /** انتقالاتُ طريقٍ من حالِ بدايته */
    private function edgesOf(string $from, array $walk): array
    {
        $edges = [];
        foreach ($walk as $to) {
            $edges[] = $from.' → '.$to;
            $from = $to;
        }

        return $edges;
    }

    /* ═══════════════════════════ المشي ═══════════════════════════ */

    /** يمشي الطلبَ في اللوحة — وبعد كلّ خطوةٍ لا مالَ تحرّك، ولا شيءَ غيرُ الحال */
    private function walkOrder(Order $order, array $walk): void
    {
        $this->actingAs($this->owner);
        $money = $this->money();
        $all = $this->everything();
        $from = (string) $order->fresh()->status;

        foreach ($walk as $to) {
            $why = "الطلب {$order->number} ({$order->channel}، {$order->payment_status}): «{$from}» ← «{$to}»";

            // دقيقةٌ بين الخطوات: صفٌّ يُلمس بلا داعٍ يظهر بوقته الجديد
            $this->travel(1)->minutes();
            $response = $this->post(route('admin.preparation.move', $order->number), ['status' => $to]);
            $this->assertSame($to, $order->fresh()->status, $why.': لم ينتقل');
            $response->assertSessionHasNoErrors();

            $this->assertNoMoneyMoved($money, $why);
            $all = $this->assertOnlyTheStatusMoved($all, $why, ['orders', (int) $order->id, self::ORDER_MOVE_COLUMNS]);

            // والطلبُ نفسُه مكرَّرًا: لا يكتب في الطلب ولا في المال شيئًا
            $this->travel(1)->minutes();
            $this->post(route('admin.preparation.move', $order->number), ['status' => $to])->assertSessionHasNoErrors();
            $this->assertNoMoneyMoved($money, $why.' (مكرّر)');
            $all = $this->assertOnlyTheStatusMoved($all, $why.' (مكرّر)');

            $from = $to;
        }

        $this->assertSame(Status::COMPLETED, $order->fresh()->status);
    }

    /** يمشي المهمّةَ — ومعه في كلّ حالٍ محاولتا «مكتمل» و«ملغي» تُردّان بلا أثر */
    private function walkTask(CustomerInvoicePreparation $task, array $walk): void
    {
        $this->actingAs($this->owner);
        $money = $this->money();
        $all = $this->everything();
        $from = (string) $task->fresh()->status;
        $this->assertSame(CustomerInvoicePreparations::FIRST, $from);

        $this->neverFromTheBoard($task, $all);

        foreach ($walk as $to) {
            $why = "مهمّة الفاتورة {$task->id} ({$task->fulfillment_type}): «{$from}» ← «{$to}»";

            $this->travel(1)->minutes();
            $response = $this->post(route('admin.preparation.invoiceMove', $task->id), ['status' => $to]);
            $this->assertSame($to, $task->fresh()->status, $why.': لم تنتقل');
            $response->assertSessionHasNoErrors();

            $this->assertNoMoneyMoved($money, $why);
            $all = $this->assertOnlyTheStatusMoved($all, $why, ['customer_invoice_preparations', (int) $task->id, self::TASK_MOVE_COLUMNS]);

            // والطلبُ نفسُه مكرَّرًا يُردّ — ولا يكتب شيئًا ولا سطرًا
            $this->refusedTaskMove($task, $to, $all);

            if (! in_array($to, CustomerInvoicePreparations::CLOSED, true)) {
                $this->neverFromTheBoard($task, $all);
            }

            $from = $to;
        }
    }

    /** «مكتمل» و«ملغي» لا تُبلغان من اللوحة لمهمّة فاتورة — من أيّ حال */
    private function neverFromTheBoard(CustomerInvoicePreparation $task, array $all): void
    {
        foreach ([Status::COMPLETED, Status::CANCELLED] as $never) {
            $this->refusedTaskMove($task, $never, $all);
        }
    }

    /** نقلُ مهمّةٍ يُردّ — فلا يتغيّر صفٌّ واحد، ولا يُكتب سطرُ سجلّ */
    private function refusedTaskMove(CustomerInvoicePreparation $task, string $to, array $all): void
    {
        $at = (string) $task->fresh()->status;
        $money = $this->money();

        $this->travel(1)->minutes();
        $response = $this->post(route('admin.preparation.invoiceMove', $task->id), ['status' => $to]);

        $this->assertSame($at, $task->fresh()->status, "مهمّةٌ في «{$at}» بلغت «{$to}» من اللوحة");
        $response->assertSessionHasErrors('status');
        $this->assertNoMoneyMoved($money, "ردُّ «{$at}» ← «{$to}»");
        $this->assertSame($all, $this->everything(), "ردُّ «{$at}» ← «{$to}» كتب في القاعدة");
    }

    /* ═══════════════════════════ اللقطتان ═══════════════════════════ */

    /**
     * المالُ والرفّ — بأسماء ما عدّده المالك.
     *
     * الطلباتُ بكلّ أعمدتها إلّا الحالَ ووقتَها؛ والدفترُ بعدد قيوده وسطوره
     * ورصيدِ كلّ حساب؛ والرفُّ بكميّة كلّ صنفٍ وكلّ فرعٍ وحركاتِه.
     */
    private function money(): array
    {
        $orders = array_map(fn (array $o) => array_diff_key($o, array_flip(self::ORDER_MOVE_COLUMNS)), $this->rows('orders'));

        return [
            'sales' => [
                'orders' => $orders,
                'order_items' => $this->rows('order_items'),
                'order_item_addons' => $this->rows('order_item_addons'),
                'order_item_components' => $this->rows('order_item_components'),
                'transactions' => $this->rows('transactions'),
                'store_payment_intents' => $this->rows('store_payment_intents'),
            ],
            'invoices' => [
                'customer_invoices' => $this->rows('customer_invoices'),
                'customer_invoice_items' => $this->rows('customer_invoice_items'),
                'customer_invoice_orders' => $this->rows('customer_invoice_orders'),
                'customer_credit_notes' => $this->rows('customer_credit_notes'),
            ],
            'collections' => [
                'customer_payments' => $this->rows('customer_payments'),
                'customer_payment_allocations' => $this->rows('customer_payment_allocations'),
                'customer_payment_links' => $this->rows('customer_payment_links'),
            ],
            'ledger' => [
                'entries' => DB::table('journal_entries')->count(),
                'lines' => DB::table('journal_lines')->count(),
                'balances' => DB::table('journal_lines')
                    ->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
                    ->selectRaw('accounts.code as code, SUM(journal_lines.debit) as debit, SUM(journal_lines.credit) as credit')
                    ->groupBy('accounts.code')->orderBy('accounts.code')->get()
                    ->mapWithKeys(fn ($r) => [(string) $r->code => round((float) $r->debit - (float) $r->credit, 3)])->all(),
            ],
            'stock' => [
                'products' => DB::table('products')->orderBy('id')->pluck('quantity', 'id')->map(fn ($q) => (float) $q)->all(),
                'branch_stocks' => $this->rows('branch_stocks'),
                'inventory_movements' => $this->rows('inventory_movements'),
            ],
            'boutique' => [
                'boutique_component_dues' => $this->rows('boutique_component_dues'),
                'boutique_settlements' => $this->rows('boutique_settlements'),
                'boutique_returns' => $this->rows('boutique_returns'),
            ],
            'loyalty' => [
                'point_transactions' => $this->rows('point_transactions'),
                'balances' => DB::table('customers')->orderBy('id')->pluck('points', 'id')->map(fn ($p) => (int) $p)->all(),
            ],
            'coupons' => [
                'coupon_redemptions' => $this->rows('coupon_redemptions'),
                'used' => DB::table('coupons')->orderBy('id')->pluck('used_count', 'id')->map(fn ($n) => (int) $n)->all(),
            ],
        ];
    }

    /** القاعدةُ كلُّها: كلُّ جدولٍ بصفوفه، بمفتاح المعرّف حيث كان */
    private function everything(): array
    {
        static $tables = null;
        $tables ??= array_values(array_diff(array_column(Schema::getTables(), 'name'), self::SKIP));

        $out = [];
        foreach ($tables as $table) {
            $rows = [];
            foreach (DB::table($table)->get() as $row) {
                $row = (array) $row;
                $rows[array_key_exists('id', $row) ? 'id:'.$row['id'] : md5((string) json_encode($row))] = $row;
            }
            ksort($rows);
            $out[$table] = $rows;
        }
        ksort($out);

        return $out;
    }

    /** صفوفُ جدولٍ بترتيبٍ ثابت */
    private function rows(string $table): array
    {
        return DB::table($table)->get()->map(fn ($r) => (array) $r)
            ->sortBy(fn (array $r) => $r['id'] ?? json_encode($r))->values()->all();
    }

    private function assertNoMoneyMoved(array $base, string $why): void
    {
        $now = $this->money();

        foreach ($base as $section => $parts) {
            foreach ($parts as $part => $value) {
                $this->assertSame($value, $now[$section][$part], "{$why}: تحرّك «{$section} / {$part}»");
            }
        }
    }

    /**
     * لم يتغيّر في القاعدة إلّا ما يجوز: أعمدةُ الحال في الصفّ المنقول، وما يُضاف
     * إلى السجلّ وواتساب. و`$moved` = [الجدول، المعرّف، الأعمدة] أو لا شيء.
     */
    private function assertOnlyTheStatusMoved(array $before, string $why, ?array $moved = null): array
    {
        $after = $this->everything();

        foreach (array_keys($after + $before) as $table) {
            $was = $before[$table] ?? [];
            $now = $after[$table] ?? [];

            if (in_array($table, self::APPEND_ONLY, true)) {
                $this->assertSame($was, array_intersect_key($now, $was), "{$why}: غُيّر صفٌّ قائم في «{$table}»");

                continue;
            }

            if ($moved !== null && $table === $moved[0]) {
                $key = 'id:'.$moved[1];
                $this->assertArrayHasKey($key, $now);
                foreach ($moved[2] as $column) {
                    unset($was[$key][$column], $now[$key][$column]);
                }
            }

            $this->assertSame($was, $now, "{$why}: تغيّر «{$table}»");
        }

        return $after;
    }

    /* ═══════════════════════════ الأبواب ═══════════════════════════ */

    private function product(string $name, float $price, ?Boutique $of = null): Product
    {
        return Product::create([
            'business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1,
            'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $of?->id,
        ]);
    }

    /** بيعةُ الصندوق من بابها: قطعةُ بوتيك، وباقةٌ فيها قطعة، ووردٌ بإضافةٍ من الرفّ — لعميلٍ يكسب نقاطًا */
    private function tillSale(array $extra): Order
    {
        $this->actingAs($this->owner)->postJson('/pos/checkout', $extra + [
            'items' => [
                ['id' => $this->piece->id, 'name' => $this->piece->name, 'qty' => 1],
                ['id' => $this->bundle->id, 'name' => $this->bundle->name, 'qty' => 1],
                ['id' => $this->rose->id, 'name' => $this->rose->name, 'qty' => 2, 'addons' => [['addon_id' => $this->vaseAddon->id, 'qty' => 1]]],
            ],
            'payment_method' => 'نقدي',
            'customer_id' => $this->customer->id,
            'customer' => $this->customer->name,
            'client_uuid' => (string) Str::uuid(),
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->sole();
    }

    /** سلّةُ الموقع: قطعةُ البوتيك، والباقةُ بإضافة المزهريّة */
    private function webCart(array $over): array
    {
        return $over + [
            'items' => [
                ['id' => $this->piece->id, 'qty' => 1],
                ['id' => $this->bundle->id, 'qty' => 1, 'addons' => [['id' => $this->vaseAddon->id, 'qty' => 1]]],
            ],
            'name' => 'مريم', 'phone' => '96899110001', 'date' => '2027-02-12', 'slot' => '9 ص – 12 م',
        ];
    }

    /** إشعارُ Paymob الموقَّع بسرّ المتجر — بابُ طلب البطاقة الوحيد */
    private function paymob(StorePaymentIntent $intent): void
    {
        $obj = [
            'amount_cents' => (int) round((float) $intent->amount * 1000), 'created_at' => '2027-02-10T08:00:10.100000',
            'currency' => 'OMR', 'error_occured' => false, 'has_parent_transaction' => false, 'id' => 998877,
            'integration_id' => 4569876, 'is_3d_secure' => true, 'is_auth' => false, 'is_capture' => false,
            'is_refunded' => false, 'is_standalone_payment' => true, 'is_voided' => false,
            'order' => ['id' => 777, 'merchant_order_id' => $intent->reference], 'owner' => 4705, 'pending' => false,
            'source_data' => ['pan' => '2346', 'sub_type' => 'Visa', 'type' => 'card'], 'success' => true,
        ];

        $this->postJson('/webhooks/paymob?hmac='.Paymob::signature($obj, 'hmac-board'), ['obj' => $obj])->assertOk();
    }

    /**
     * فاتورةٌ صادرةٌ بقطعة بوتيك وباقة، سُدّدت فظهرت مهمّتُها على اللوحة.
     *
     * برابط Paymob (إشعارٌ موقَّع، ويكسب نقاطًا — `InvoiceLoyalty`) أو نقدًا
     * من صفحة الفاتورة (`CustomerPayments::record`).
     */
    private function paidTask(array $prep, bool $byLink): CustomerInvoicePreparation
    {
        $invoice = CustomerInvoices::issue(CustomerInvoices::create((int) $this->shop->id, $this->customer, ['branch_id' => $this->branch->id], [
            ['product_id' => $this->piece->id, 'description' => $this->piece->name, 'quantity' => 1, 'unit_price' => 10, 'discount' => 0],
            ['product_id' => $this->bundle->id, 'description' => $this->bundle->name, 'quantity' => 1, 'unit_price' => 25, 'discount' => 0],
        ], $this->owner->id), $this->owner->id);

        CustomerInvoicePreparations::save($invoice, $prep + [
            'branch_id' => $this->branch->id, 'scheduled_for' => '2027-02-11 16:00',
        ], $this->owner->id);

        if ($byLink) {
            $link = PaymentLinks::create((int) $this->shop->id, $this->customer, $invoice, null, null, $this->owner->id);
            $obj = [
                'amount_cents' => Amount::toMinor((float) $link->amount, (string) $link->currency),
                'created_at' => '2027-02-10T08:05:00.000000', 'currency' => $link->currency,
                'error_occured' => false, 'has_parent_transaction' => false, 'id' => 990001,
                'integration_id' => 4569876, 'is_3d_secure' => true, 'is_auth' => false, 'is_capture' => false,
                'is_refunded' => false, 'is_standalone_payment' => true, 'is_voided' => false,
                'order' => ['id' => (int) $link->provider_order_id, 'merchant_order_id' => null],
                'owner' => 1, 'pending' => false, 'source_data' => ['pan' => '2346', 'sub_type' => 'MasterCard', 'type' => 'card'],
                'success' => true, 'is_live' => true,
            ];
            $this->postJson('/webhooks/paymob?hmac='.Paymob::signature($obj, 'hmac-board'), ['type' => 'TRANSACTION', 'obj' => $obj])->assertOk();
        } else {
            CustomerPayments::record((int) $this->shop->id, $this->customer, (float) $invoice->total, ['method' => 'نقدي'], [$invoice->id => (float) $invoice->total], $this->owner->id);
        }

        $task = CustomerInvoicePreparation::where('customer_invoice_id', $invoice->id)->sole();
        $this->assertNotNull($task->activated_at, 'السدادُ أظهر المهمّة على اللوحة');
        $this->assertSame(0.0, round((float) $invoice->fresh()->outstanding(), 3), 'الفاتورةُ مسدَّدةٌ كلُّها');
        $this->assertSame(1, DB::table('customer_payments')->count());
        $this->assertGreaterThan(0, DB::table('journal_entries')->count());

        return $task;
    }

    /** المهمّةُ في حالٍ بعينها — لسؤال `next` وحده، لا تُحفظ */
    private function taskAt(string $status, string $type): CustomerInvoicePreparation
    {
        return (new CustomerInvoicePreparation)->forceFill([
            'status' => $status, 'fulfillment_type' => $type, 'activated_at' => now(),
        ]);
    }

    /** البيعةُ هي ما قيل: قطعةٌ ومستحقُّها، ورفٌّ نقص، وقيدٌ، ونقاط — فلا يمرّ الحارسُ على بيعةٍ فارغة */
    private function assertTheSaleIsWhole(Order $order, bool $loyalty = true, bool $coupon = false): void
    {
        $this->assertSame(Status::PENDING, $order->status, 'الطلبُ يبدأ «جديد» على اللوحة');
        $this->assertGreaterThan(0, DB::table('boutique_component_dues')->count(), 'قطعةُ البوتيك في الباقة لها مستحقّ');
        $this->assertLessThan(100.0, (float) $this->piece->fresh()->quantity, 'القطعةُ خرجت من الرفّ');
        $this->assertSame(99.0, (float) $this->vase->fresh()->quantity, 'المزهريّةُ خرجت من الرفّ مع إضافتها');
        $this->assertGreaterThan(0, DB::table('inventory_movements')->count());
        $this->assertGreaterThan(0, DB::table('journal_entries')->count(), 'للبيعة قيد');

        if ($loyalty) {
            $this->assertGreaterThan(0, (int) $this->customer->fresh()->points, 'البيعةُ كسبت نقاطًا');
        }
        if ($coupon) {
            $this->assertSame(1, DB::table('coupon_redemptions')->count(), 'الكوبونُ سُجّل');
        }
    }
}
