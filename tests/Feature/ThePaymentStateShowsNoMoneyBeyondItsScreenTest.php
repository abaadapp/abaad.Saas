<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueReturns;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\MarketingSettings;
use App\Support\OrderPaymentState;
use App\Support\Permissions;
use App\Support\Store\WebCheckout;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * حالُ السداد لا يكشف مالًا خارج شاشته — موظّفٌ بلا صلاحيّةٍ لا يرى رقمًا لم يكن يراه.
 *
 * يُفتح كلُّ بابٍ يعرض حالَ السداد (صفحة الطلب، تفاصيل الطلب في الصندوق، لوحة التجهيز، الإيصال،
 * سجلّ المبيعات وملفُّه، ولوحة التحكم) بيد موظّفين مختلفين:
 *
 *   - مندوبُ مبيعاتٍ لا يرى مالَ اللوحة (`dashboard_money = false`، `Permissions::seesDashboardMoney`)؛
 *   - كاشيرٌ (نقطة البيع وحدها)؛
 *   - مُجهِّزٌ (لوحة التجهيز ونقطة البيع، بلا «المبيعات»)؛
 *   - موظّفٌ للعملاء وحدهم؛
 *   - وصاحبُ متجرٍ آخر.
 *
 * ويُكتب لكلٍّ: أيُفتح البابُ، وأيُظهر مالَ الطلب (إجماليَّه) كما كان. والجدولُ نفسُه أُخذ من main
 * قبل هذا الطلب (`fixtures/payment-state-visibility.json`) — فلا بابَ فُتح ولا أُغلق، ولا مالَ
 * ظهر حيث لم يظهر. ثمّ: حيث تظهر مبالغُ حال السداد يظهر معها إجماليُّ الطلب في الاستجابة نفسِها،
 * أي إنّ الشاشة كانت تُري هذا الموظّفَ مالَ الطلب أصلًا. وما رُدّ لا يحمل حالَ سداد.
 */
class ThePaymentStateShowsNoMoneyBeyondItsScreenTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Order $order;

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
        $this->shop = Business::create(['name' => 'متجر الصلاحيات', 'type' => 'عام', 'status' => 'نشط', 'site_slug' => 'paysee', 'tier' => 'gold',
            'storefront_theme' => Business::THEME_RIBBON, 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        MarketingSettings::save($this->shop->id, 'website', ['store_on' => '1', 'store_pay_cod' => '1']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'paysee@abaad.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true, 'returns_terms' => BoutiqueReturns::TERMS_ALL, 'returns_terms_ref' => 'ع 1']);
        $vase = Product::create(['business_id' => $this->shop->id, 'name' => 'مزهرية', 'price' => 15, 'cost' => 5, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        $ring = Product::create(['business_id' => $this->shop->id, 'name' => 'خاتم', 'price' => 10, 'cost' => 0, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $lama->id]);
        $this->actingAs($this->owner);
        // طلبُ دفعٍ عند الاستلام بخمسةٍ وعشرين، فاتورتُه صدرت وقُبض منها عشرة
        $this->order = WebCheckout::place($this->shop->fresh(), [
            'items' => [['id' => $vase->id, 'variant_id' => null, 'qty' => 1], ['id' => $ring->id, 'variant_id' => null, 'qty' => 1]],
            'fulfil' => 'pickup', 'pay' => 'cod', 'name' => 'مريم', 'phone' => '96899180001', 'date' => '2027-02-11',
        ], 'ar');
        $invoice = CustomerInvoices::consolidate(Customer::findOrFail($this->order->fresh()->customer_id), [$this->order->id], [], $this->owner->id);
        CustomerPayments::record($this->shop->id, Customer::findOrFail($invoice->customer_id), 10, ['method' => 'نقدي'], [$invoice->id => 10], $this->owner->id);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function staff(): array
    {
        $mk = fn (string $mail, string $role, ?array $perms, array $extra = [], ?Business $shop = null) => User::create([
            'business_id' => ($shop ?? $this->shop)->id, 'name' => $mail, 'email' => $mail.'@paysee.test', 'password' => bcrypt('x'),
            'role' => $role, 'status' => 'نشط', 'permissions' => $perms,
        ] + $extra);
        $other = Business::create(['name' => 'متجر آخر', 'type' => 'عام', 'status' => 'نشط', 'site_slug' => 'paysee-other', 'tier' => 'gold']);
        Branch::create(['business_id' => $other->id, 'name' => 'فرعه']);

        return [
            'owner' => $this->owner,
            'sales_no_dashboard_money' => $mk('sales', 'sales', null, ['dashboard_money' => false]),
            'cashier' => $mk('cashier', 'cashier', null),
            'preparer' => $mk('preparer', 'inventory', null),
            'customers_only' => $mk('customers', 'custom', ['customers']),
            'other_shop_owner' => $mk('other', 'admin', null, [], $other),
        ];
    }

    /** ما يقوله البابُ لهذا الموظّف: أيُفتح، وأيُظهر مالَ الطلب، وما فيه من حال السداد */
    private function surfaces(User $user): array
    {
        $this->actingAs($user);
        $n = $this->order->number;
        $total = '25';
        $props = fn ($res) => $res->getStatusCode() === 200 && $res->viewData('page') ? $res->viewData('page')['props'] : null;
        $out = [];

        $res = $this->withSession(['current_branch' => null])->get(route('admin.orders.show', $n));
        $p = $props($res);
        $out['order_page'] = [$res->getStatusCode(), $p !== null && (float) ($p['order']['total'] ?? -1) === 25.0, $p['order']['pay_state'] ?? null];

        $res = $this->withSession(['current_branch' => $this->branch->id])->get(route('pos.order-details', $n));
        $p = $props($res);
        $out['pos_order'] = [$res->getStatusCode(), $p !== null && (float) ($p['order']['total'] ?? -1) === 25.0, $p['order']['pay_state'] ?? null];

        $res = $this->withSession(['current_branch' => null])->get(route('admin.preparation.index'));
        $p = $props($res);
        $card = $p ? collect($p['orders'] ?? [])->firstWhere('number', $n) : null;
        $out['board'] = [$res->getStatusCode(), $card !== null && (float) ($card['total'] ?? -1) === 25.0, $card['pay_state'] ?? null];

        $res = $this->get(route('admin.orders.receipt', $n));
        $out['receipt'] = [$res->getStatusCode(), $res->getStatusCode() === 200, null];

        $res = $this->get(route('admin.customerInvoices.sales'));
        $p = $props($res);
        $row = $p ? collect($p['rows'] ?? [])->firstWhere('number', $n) : null;
        $out['sales_register'] = [$res->getStatusCode(), $row !== null && (float) ($row['amount'] ?? -1) === 25.0, $row['pay'] ?? null];

        $res = $this->get(route('admin.customerInvoices.sales.csv', ['expected_business_id' => $this->shop->id]));
        $body = $res->getStatusCode() === 200 ? (string) $res->streamedContent() : '';
        $line = collect(explode("\n", $body))->first(fn ($l) => str_starts_with($l, $n.','));
        $out['sales_export'] = [$res->getStatusCode(), $line !== null && str_contains($line, ','.$total.','), $line];

        $res = $this->get(route('admin.dashboard'));
        $out['dashboard_money'] = [$res->getStatusCode(), Permissions::seesDashboardMoney($user), null];

        return $out;
    }

    public function test_no_screen_opens_or_shows_money_to_a_staff_member_it_did_not_before(): void
    {
        $matrix = [];
        $pays = [];
        $staff = $this->staff();
        foreach ($staff as $who => $user) {
            foreach ($this->surfaces($user) as $surface => [$status, $money, $pay]) {
                $matrix[$who][$surface] = ['status' => $status, 'shows_order_money' => $money];
                $pays[$who][$surface] = $pay;
            }
        }
        file_put_contents(storage_path('framework/testing/payment-state-visibility.json'), json_encode($matrix, JSON_PRETTY_PRINT));

        // الأبوابُ ومالُ الطلب فيها كما كانت في main — لكلّ موظّفٍ ولكلّ باب
        $main = json_decode((string) file_get_contents(__DIR__.'/fixtures/payment-state-visibility.json'), true);
        $this->assertSame($main, $matrix, 'تغيّر من يفتح بابًا أو من يرى مالَ الطلب فيه');

        if (! class_exists(OrderPaymentState::class)) {
            return; // على main: الجدولُ وحده
        }

        foreach ($pays as $who => $bySurface) {
            foreach ($bySurface as $surface => $pay) {
                $row = $matrix[$who][$surface];
                if ($pay === null || $surface === 'sales_export' || $surface === 'receipt' || $surface === 'dashboard_money') {
                    continue;
                }
                // حالُ السداد بمبالغه لا يصل إلّا من بابٍ مفتوحٍ يُظهر لهذا الموظّف مالَ الطلب أصلًا
                $this->assertSame(200, $row['status'], "{$who} · {$surface}: حالُ سدادٍ في بابٍ مردود");
                $this->assertTrue($row['shows_order_money'], "{$who} · {$surface}: مبالغُ السداد حيث لا يُرى مالُ الطلب");
            }
            // وما رُدّ لا يحمل حالَ سداد
            foreach ($bySurface as $surface => $pay) {
                if ($matrix[$who][$surface]['status'] !== 200 && $surface !== 'dashboard_money') {
                    $this->assertNull($pay, "{$who} · {$surface}: بابٌ مردودٌ يحمل حالَ السداد");
                }
            }
        }

        // ومتجرٌ آخر: لا يُقرأ حالُ طلبٍ ليس منه، ولا يصل سجلَّه
        $this->assertSame([], OrderPaymentState::forOrders((int) $staff['other_shop_owner']->business_id, [(int) $this->order->id]));
        $this->assertNull($pays['other_shop_owner']['sales_register']);
        $this->assertNull($pays['other_shop_owner']['board']);
    }
}
