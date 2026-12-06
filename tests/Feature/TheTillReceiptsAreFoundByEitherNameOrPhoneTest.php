<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Customer;
use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * فواتيرُ الصندوق تُوجَد برقمها واسم عميلها وهاتفه — بقاعدة البحث الواحدة.
 *
 * كان البحثُ يقارن النصَّ خامًا: «احمد» لا تجد «أحمد»، و«91234567» لا تجد
 * من حُفظ هاتفُه «+968 9123 4567». والآن: كلُّ كلمةٍ في الرقم أو الاسم بلا
 * همزةٍ ولا حالة أحرف (`Search::match`)، والهاتفُ بأرقامه
 * (`Customers::idsByPhone`) — ومن هذا المتجر وحده.
 */
class TheTillReceiptsAreFoundByEitherNameOrPhoneTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'متجر الإيصالات', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => uniqid('o', true).'@receipts.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);

        Customer::create(['business_id' => $this->shop->id, 'name' => 'أحمد البلوشي', 'phone' => '+968 9123 4567']);
        $this->sale($this->shop, 'INV-0001', 'أحمد البلوشي');
        $this->sale($this->shop, 'INV-0002', 'Flower Shop ورد');
        $this->sale($this->shop, 'INV-0003', 'سالمة');

        $neighbour = Business::create(['name' => 'المتجر الجار', 'status' => 'نشط']);
        Customer::create(['business_id' => $neighbour->id, 'name' => 'أحمد البلوشي', 'phone' => '+968 9123 4567']);
        $this->sale($neighbour, 'INV-9001', 'أحمد البلوشي');
    }

    private function sale(Business $shop, string $number, string $customer): void
    {
        Order::create([
            'business_id' => $shop->id, 'number' => $number, 'customer_name' => $customer,
            'status' => 'مكتمل', 'payment_method' => 'نقدي', 'payment_status' => 'مدفوع', 'is_held' => false,
            'subtotal' => 10, 'discount' => 0, 'tax' => 0, 'total' => 10, 'ordered_at' => now(),
        ]);
    }

    /** @return list<string> */
    private function found(string $q, string $locale = 'ar'): array
    {
        $numbers = collect($this->actingAs($this->owner)->withSession(['locale' => $locale])
            ->getJson(route('pos.receipts.search', ['q' => $q]))->assertOk()->json('receipts'))
            ->pluck('number')->all();
        sort($numbers);

        return $numbers;
    }

    public function test_by_number_either_name_any_word_order_and_the_phone_digits_in_this_shop_only(): void
    {
        foreach (['ar', 'en'] as $locale) {
            $this->assertSame(['INV-0001'], $this->found('احمد', $locale), "بلا همزة بواجهة {$locale}");
            $this->assertSame(['INV-0001'], $this->found('البلوشي احمد', $locale));
            $this->assertSame(['INV-0002'], $this->found('ورد flower', $locale));
            $this->assertSame(['INV-0003'], $this->found('سالمه', $locale));
            $this->assertSame(['INV-0002'], $this->found('inv-0002', $locale));
            $this->assertSame(['INV-0001'], $this->found('91234567', $locale), 'الهاتفُ بأرقامه لا كما خُزّن');
            $this->assertSame(['INV-0001'], $this->found('٩١٢٣٤٥٦٧', $locale));
            $this->assertSame([], $this->found('ورد تغليف', $locale));
        }
    }

    public function test_a_percent_sign_is_a_character_not_everything(): void
    {
        $this->assertSame([], $this->found('%%'));
    }
}
