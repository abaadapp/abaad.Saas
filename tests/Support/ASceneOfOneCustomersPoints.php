<?php

namespace Tests\Support;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\CustomerPaymentLink;
use App\Models\JobTitle;
use App\Models\Order;
use App\Models\PaymentGateway;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\Paymob\Amount;
use App\Support\Store\Paymob;

/**
 * متجرٌ وعميلٌ واحدٌ برصيد نقاطٍ وأبوابٌ تمسّ نقاطَه — تُشترك بين حارس ترتيب الأقفال واختبارات التزامن الحقيقيّ.
 *
 * يتطلّب الصنفُ المستعمل: `CarriesATillTicket` وخصائصَ `shop` و`owner` و`branch` و`customer` و`goods` و`service`.
 */
trait ASceneOfOneCustomersPoints
{
    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Customer $customer;

    private Product $goods;

    private Product $service;

    private int $paymobScenes = 0;

    private function makeShop(): void
    {
        $this->shop = Business::create(['name' => 'ورود التزامن', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        foreach (['loyalty_enabled' => '1', 'loyalty_earn_rate' => '0', 'vat_enabled' => '0'] as $key => $value) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $key, 'value' => $value]);
        }
        JobTitle::create(['business_id' => $this->shop->id, 'name' => 'مدير', 'role' => 'admin']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'order@loyalty.test',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->customer = Customer::create([
            'business_id' => $this->shop->id, 'name' => 'مريم', 'phone' => '91111111',
            'points' => 2000, 'language' => 'ar', 'allow_credit_sales' => true, 'monthly_billing' => true, 'payment_terms_days' => 30,
        ]);
        $this->goods = Product::create([
            'business_id' => $this->shop->id, 'name' => 'باقة', 'price' => 100, 'cost' => 40,
            'quantity' => 1000, 'alert_qty' => 1, 'active' => true,
        ]);
        $this->service = Product::create([
            'business_id' => $this->shop->id, 'name' => 'خدمة تغليف', 'price' => 50, 'cost' => 0,
            'quantity' => 0, 'alert_qty' => 0, 'active' => true, 'tracks_stock' => false,
        ]);
    }

    // ═══ مشاهدُ الأبواب ═══

    private function sell(int $redeem, ?Product $product = null, int $qty = 1, bool $credit = false)
    {
        $product ??= $this->goods;

        return $this->actingAs($this->owner)->withSession(['current_branch' => $this->branch->id])
            ->postJson(route('pos.checkout'), [
                'items' => [['id' => $product->id, 'name' => $product->name, 'qty' => $qty]],
                'payment_method' => 'نقدي',
                'customer_id' => $this->customer->id,
                'client_uuid' => uniqid('race', true),
                'redeem_points' => $redeem,
                'redeem_discount' => round($redeem / 100, 3),
            ] + ($credit ? ['credit' => true] : []));
    }

    private function draft(int $points = 500): CustomerInvoice
    {
        return CustomerInvoices::create($this->shop->id, $this->customer, [
            'issued_at' => now()->toDateString(), 'redeem_points' => $points,
        ], [['description' => 'باقة ورد', 'quantity' => 1, 'unit_price' => 100]], $this->owner->id);
    }

    private function issued(int $points = 500): CustomerInvoice
    {
        return CustomerInvoices::issue($this->draft($points), $this->owner->id)->fresh();
    }

    private function soldWithPoints(Product $product): Order
    {
        $this->sell(500, $product, 2)->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    /**
     * روابطُ دفعٍ على فاتورةٍ واحدة — بعشرةٍ لكلّ رابط — وإشعارُ نجاح كلٍّ منها موقَّعًا. اكتسابٌ بخمسةٍ لكلّ ريال.
     *
     * @return array{0: CustomerInvoice, 1: list<CustomerPaymentLink>, 2: list<array{0: array<string, mixed>, 1: string}>}
     */
    private function paymobScene(int $links = 1): array
    {
        Setting::where('business_id', $this->shop->id)->where('key', 'loyalty_earn_rate')->update(['value' => '5']);
        PaymentGateway::firstOrCreate(['business_id' => $this->shop->id, 'provider' => PaymentGateway::PAYMOB], [
            'active' => true, 'public_key' => 'pk', 'secret_key' => 'sk', 'hmac_secret' => 'hmac-race',
            'card_integration_id' => '111', 'api_key' => 'api', 'mode' => PaymentGateway::LIVE,
        ]);
        $scene = ++$this->paymobScenes;
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->customer, ['issued_at' => now()->toDateString()], [
            ['description' => 'باقة', 'quantity' => 1, 'unit_price' => 10 * $links, 'tax_rate' => 0],
        ]))->fresh();

        $rows = [];
        $notices = [];
        for ($i = 1; $i <= $links; $i++) {
            $rows[] = CustomerPaymentLink::create([
                'business_id' => $this->shop->id, 'customer_id' => $this->customer->id, 'customer_invoice_id' => $invoice->id,
                'reference' => 'pay-race-'.$scene.'-'.$i, 'amount' => 10, 'currency' => 'OMR', 'status' => CustomerPaymentLink::PENDING,
                'provider_order_id' => (string) (777000 + $scene * 10 + $i), 'is_live' => true, 'created_by' => $this->owner->id,
            ]);
            $obj = [
                'amount_cents' => Amount::toMinor(10, 'OMR'), 'created_at' => '2026-10-25T10:05:00.000000', 'currency' => 'OMR',
                'error_occured' => false, 'has_parent_transaction' => false, 'id' => 5550000 + $scene * 10 + $i, 'integration_id' => 111,
                'is_3d_secure' => true, 'is_auth' => false, 'is_capture' => false, 'is_refunded' => false,
                'is_standalone_payment' => true, 'is_voided' => false, 'order' => ['id' => 777000 + $scene * 10 + $i, 'merchant_order_id' => null],
                'owner' => 1, 'pending' => false, 'source_data' => ['pan' => '2346', 'sub_type' => 'Visa', 'type' => 'card'],
                'success' => true, 'is_live' => true,
            ];
            $notices[] = [$obj, Paymob::signature($obj, 'hmac-race')];
        }

        return [$invoice, $rows, $notices];
    }
}
