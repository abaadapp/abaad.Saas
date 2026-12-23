<?php

namespace Tests\Feature;

use App\Http\Controllers\Admin\TrashController;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\CustomerPayment;
use App\Models\CustomerPaymentLink;
use App\Models\DismissedNotification;
use App\Models\Expense;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\User;
use App\Support\Books;
use App\Support\Demo;
use DomainException;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * الكنسُ الليليّ يُبقي ما لا يُمحى ويمضي — ولا يسقط عند صفٍّ واحد كلَّ ليلة.
 *
 * ═══ ما كان ═══
 *
 * عميلٌ في المحذوفات له فاتورةٌ أو تحصيلٌ أو رابطُ دفع، وصنفٌ هو مكوّنٌ في وصفة: مفتاحٌ أجنبيّ `RESTRICT`
 * يمنع حذفَهما. فكان `trash:purge` يسقط بخطأ قاعدةٍ عند أوّلهما ليلةَ يبلغ ٩٠ يومًا، ثمّ كلَّ ليلةٍ بعدها
 * عند الصفّ نفسه: لا يُكنس ما بعده لأيّ متجر، ولا التنبيهاتُ المُخفاة — والوعدُ المكتوب على الشاشة يتوقّف بصمت.
 * وزرُّ «محو نهائيّ» للصفّ نفسه يردّ ٥٠٠.
 *
 * وصنفٌ استُعيد بين قراءة القائمة ودوره كان يُمحى نهائيًّا وهو حيّ (القراءةُ تحت القفل `withTrashed`).
 *
 * ═══ ما صار ═══
 *
 * ما يُمنع حذفُه يبقى في المحذوفات بسجلّه (كمصروفٍ كُتب له قيد) وظاهرًا على الشاشة، ويمضي الأمرُ إلى ما بعده.
 * وخطأٌ لم يُحسب حسابُه لا يوقف البقيّة ولا يُخفى: يُبلَّغ ويُسمّى صفُّه، ويخرج الأمرُ بفشلٍ بعد أن أتمّ ليلتَه.
 */
class TheNightlyPurgeKeepsWhatItCannotEraseAndGoesOnTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        $this->shop = Business::create(['name' => 'متجري', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@abaadapp.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
    }

    /** محذوفٌ منذ أكثر من المهلة — بترتيبٍ معلوم: الأقدمُ معرّفًا يمرّ به الأمرُ أوّلًا */
    private function expired($row)
    {
        $row->delete();
        $row->forceFill(['deleted_at' => now()->subDays(TrashController::WINDOW_DAYS + 1)])->saveQuietly();

        return $row;
    }

    private function customer(string $name): Customer
    {
        return Customer::create(['business_id' => $this->shop->id, 'name' => $name]);
    }

    private function product(string $name, int $quantity = 0): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => 10, 'cost' => 4, 'quantity' => $quantity, 'active' => true]);
    }

    private function invoiceFor(Customer $customer): CustomerInvoice
    {
        return CustomerInvoice::create([
            'business_id' => $this->shop->id, 'customer_id' => $customer->id, 'customer_name' => $customer->name,
            'number' => 'INV-'.$customer->id, 'status' => CustomerInvoice::ISSUED,
            'issued_at' => now()->toDateString(), 'due_at' => now()->toDateString(),
            'currency' => 'OMR', 'subtotal' => 250, 'discount_total' => 0, 'tax_total' => 0, 'total' => 250,
        ]);
    }

    private function paymentFor(Customer $customer): CustomerPayment
    {
        return CustomerPayment::create([
            'business_id' => $this->shop->id, 'customer_id' => $customer->id, 'number' => 'RC-'.$customer->id,
            'amount' => 20, 'method' => 'نقدي', 'occurred_at' => now()->toDateString(),
        ]);
    }

    private function linkFor(Customer $customer): CustomerPaymentLink
    {
        return CustomerPaymentLink::create([
            'business_id' => $this->shop->id, 'customer_id' => $customer->id,
            // رابطٌ بلا فاتورة: هو وحده ما يحفظ صاحبَه هنا، لا فاتورةٌ تُنشأ معه
            'customer_invoice_id' => null, 'reference' => 'pay-'.$customer->id, 'amount' => 20, 'currency' => 'OMR', 'status' => CustomerPaymentLink::PENDING,
            'provider_order_id' => (string) (778000 + $customer->id), 'is_live' => false, 'created_by' => $this->owner->id,
        ]);
    }

    private function staleDismissal(): DismissedNotification
    {
        $row = DismissedNotification::create(['user_id' => $this->owner->id, 'notif_key' => 'daily-2026-01-01']);
        $row->forceFill(['created_at' => now()->subDays(Demo::DISMISSAL_DAYS + 1)])->saveQuietly();

        return $row;
    }

    // ————— العميلُ ذو المستند: يبقى، وما بعده يُكنس —————

    public static function papers(): array
    {
        return ['فاتورة' => ['invoiceFor'], 'تحصيل' => ['paymentFor'], 'رابط دفع' => ['linkFor']];
    }

    /** @dataProvider papers */
    #[DataProvider('papers')]
    public function test_a_customer_with_a_money_paper_is_kept_and_the_night_goes_on(string $paper): void
    {
        $kept = $this->expired($this->customer('له مستند'));
        $this->{$paper}($kept);
        $plain = $this->expired($this->customer('بلا مستند'));
        $dismissal = $this->staleDismissal();

        $this->artisan('trash:purge')
            ->expectsOutputToContain('أُبقي 1 عميلًا')
            ->assertSuccessful();

        $this->assertNotNull(Customer::onlyTrashed()->find($kept->id), 'مُحي عميلٌ له مستندٌ ماليّ');
        $this->assertNull(Customer::withTrashed()->find($plain->id), 'وقف الكنسُ عند العميل المحفوظ ولم يبلغ من بعده');
        $this->assertNull(DismissedNotification::find($dismissal->id), 'لم يبلغ الأمرُ كنسَ التنبيهات');
    }

    public function test_the_button_refuses_such_a_customer_with_a_reason_not_a_500(): void
    {
        $kept = $this->expired($this->customer('له فاتورة'));
        $this->invoiceFor($kept);

        $this->actingAs($this->owner)->from('/admin/trash')
            ->delete(route('admin.customers.purge', $kept->id))
            ->assertRedirect('/admin/trash')
            ->assertSessionHas('toast', fn ($t) => $t['type'] === 'danger' && str_contains($t['msg'], 'لا يُمحى نهائيًّا'));

        $this->assertNotNull(Customer::onlyTrashed()->find($kept->id));
    }

    public function test_a_customer_without_papers_is_still_erased_by_the_button(): void
    {
        $plain = $this->customer('بلا مستند');
        $plain->delete();

        $this->actingAs($this->owner)->delete(route('admin.customers.purge', $plain->id))->assertRedirect();

        $this->assertNull(Customer::withTrashed()->find($plain->id));
    }

    public function test_a_kept_customer_stays_on_the_screen_after_the_window_and_a_plain_one_leaves(): void
    {
        $kept = $this->expired($this->customer('له فاتورة'));
        $this->invoiceFor($kept);
        $plain = $this->expired($this->customer('بلا مستند'));

        $this->actingAs($this->owner);
        $ids = collect(TrashController::panelData()['customers'])->pluck('id');

        $this->assertTrue($ids->contains($kept->id), 'ما لا يُمحى خفي عن الشاشة: لا يُستعاد ولا يُرى');
        $this->assertFalse($ids->contains($plain->id));
    }

    public function test_a_customer_restored_before_his_turn_is_not_erased(): void
    {
        $customer = $this->expired($this->customer('عاد'));
        $stale = Customer::onlyTrashed()->find($customer->id);
        Customer::withTrashed()->find($customer->id)->restore();

        try {
            TrashController::purgeRow('customer', $stale);
            $this->fail('مُحي عميلٌ حيّ');
        } catch (DomainException) {
        }

        $this->assertNotNull(Customer::find($customer->id));
    }

    // ————— الصنفُ المكوّن في وصفة: يبقى، وما بعده يُكنس —————

    public function test_a_product_inside_a_recipe_is_kept_and_expenses_and_customers_after_it_are_swept(): void
    {
        $bouquet = $this->product('باقة');
        $flower = $this->expired($this->product('وردة'));
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bouquet->id, 'component_product_id' => $flower->id, 'quantity' => 2]);
        $otherProduct = $this->expired($this->product('شريط'));
        $expense = $this->expired(Expense::create(['business_id' => $this->shop->id, 'reference' => 'EXP-1', 'type' => 'إيجار', 'amount' => 5, 'spent_at' => now()->subDay()]));
        $customer = $this->expired($this->customer('بلا مستند'));

        $this->artisan('trash:purge')->expectsOutputToContain('أُبقي 1 صنفًا')->assertSuccessful();

        $this->assertNotNull(Product::onlyTrashed()->find($flower->id), 'مُحي مكوّنُ وصفةٍ قائمة');
        $this->assertSame(1, RecipeItem::where('component_product_id', $flower->id)->count());
        $this->assertNull(Product::withTrashed()->find($otherProduct->id), 'وقف الكنسُ عند مكوّن الوصفة');
        $this->assertNull(Customer::withTrashed()->find($customer->id), 'لم يبلغ الأمرُ العملاء');
        $this->assertSame(Expense::withTrashed()->find($expense->id) === null, ! Books::expenseHasHistory($expense), 'المصروفُ لم يُعامَل كما يُعامَل وحده');
    }

    public function test_the_button_refuses_a_recipe_component_with_a_reason(): void
    {
        $bouquet = $this->product('باقة');
        $flower = $this->product('وردة');
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bouquet->id, 'component_product_id' => $flower->id, 'quantity' => 2]);
        $flower->delete();

        $this->actingAs($this->owner)->from('/admin/trash')
            ->delete(route('admin.products.purge', $flower->id))
            ->assertSessionHas('toast', fn ($t) => $t['type'] === 'danger' && str_contains($t['msg'], 'وصفة'));

        $this->assertNotNull(Product::onlyTrashed()->find($flower->id));
    }

    public function test_a_kept_recipe_component_stays_on_the_screen_after_the_window(): void
    {
        $bouquet = $this->product('باقة');
        $flower = $this->expired($this->product('وردة'));
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bouquet->id, 'component_product_id' => $flower->id, 'quantity' => 2]);

        $this->actingAs($this->owner);

        $this->assertTrue(collect(TrashController::panelData()['products'])->pluck('id')->contains($flower->id));
    }

    // ————— الصنفُ المستعاد أثناء الكنس: هو وصورُه ورصيدُه —————

    public function test_a_product_restored_before_its_turn_keeps_its_row_its_photo_and_its_shelves(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('products/rose.jpg', 'x');

        $product = $this->product('عاد');
        $product->forceFill(['image' => 'products/rose.jpg'])->saveQuietly();
        $branch = Branch::where('business_id', $this->shop->id)->first();
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $branch->id, 'product_id' => $product->id, 'quantity' => 0]);
        $this->expired($product);

        // القائمةُ قُرئت والصنفُ محذوف… ثمّ استعاده التاجرُ قبل أن يبلغه الأمر
        $stale = Product::onlyTrashed()->find($product->id);
        Product::withTrashed()->find($product->id)->restore();

        try {
            TrashController::purgeRow('product', $stale);
            $this->fail('مُحي صنفٌ حيّ معروضٌ للبيع');
        } catch (DomainException) {
        }

        $this->assertNotNull(Product::find($product->id), 'ذهب الصنفُ المستعاد');
        Storage::disk('public')->assertExists('products/rose.jpg');
        $this->assertSame(1, BranchStock::where('product_id', $product->id)->count(), 'ذهبت رفوفُ صنفٍ حيّ');
    }

    // ————— خطأٌ لم يُحسب حسابُه: لا يوقف البقيّة، ولا يُخفى —————

    public function test_an_unexpected_error_on_one_row_is_reported_named_and_does_not_stop_the_rest(): void
    {
        // مفتاحٌ أجنبيّ لا يعرفه الكود — كما لو أُضيف جدولٌ غدًا يشير إلى العميل بـRESTRICT
        Schema::create('zz_future_papers', function (Blueprint $t) {
            $t->id();
            $t->foreignId('customer_id')->constrained('customers')->restrictOnDelete();
        });

        $stuck = $this->expired($this->customer('له ما لا يعرفه الكود'));
        DB::table('zz_future_papers')->insert(['customer_id' => $stuck->id]);
        $after = $this->expired($this->customer('بعده'));
        $dismissal = $this->staleDismissal();

        Log::spy();

        $this->artisan('trash:purge')
            ->expectsOutputToContain("customer#{$stuck->id}")
            ->assertFailed();

        $this->assertNotNull(Customer::onlyTrashed()->find($stuck->id));
        $this->assertNull(Customer::withTrashed()->find($after->id), 'خطأُ صفٍّ واحد أوقف مَن بعده');
        $this->assertNull(DismissedNotification::find($dismissal->id), 'خطأُ صفٍّ واحد حرم التنبيهاتِ ليلتَها');
        Log::shouldHaveReceived('error')->withArgs(fn ($m, $c) => ($c['id'] ?? null) === $stuck->id && ($c['type'] ?? null) === 'customer')->once();
    }

    public function test_a_refusal_met_at_the_rows_turn_is_logged_without_the_customers_name(): void
    {
        $customer = $this->expired($this->customer('اسمٌ لا يُكتب في السجلّ'));

        // رُفض عند دوره لا قبله: صار له مستندٌ بين السؤال الأوّل والمحو
        Customer::deleting(function (Customer $c) use ($customer) {
            if ($c->id === $customer->id && $c->isForceDeleting()) {
                throw new DomainException('رُفض عند دوره');
            }
        });
        Log::spy();

        $this->artisan('trash:purge')->expectsOutputToContain('تُخطّي 1 صفًّا')->assertSuccessful();

        $this->assertNotNull(Customer::onlyTrashed()->find($customer->id));
        Log::shouldHaveReceived('info')->withArgs(fn ($m, $c) => ($c['id'] ?? null) === $customer->id && ! str_contains(json_encode($c, JSON_UNESCAPED_UNICODE), 'اسمٌ'))->once();
    }

    public function test_a_clean_night_still_succeeds_and_dry_run_counts_the_kept(): void
    {
        $kept = $this->expired($this->customer('له فاتورة'));
        $this->invoiceFor($kept);
        $plain = $this->expired($this->customer('بلا مستند'));

        $this->artisan('trash:purge', ['--dry-run' => true])->expectsOutputToContain('أُبقي 1 عميلًا')->assertSuccessful();

        $this->assertNotNull(Customer::onlyTrashed()->find($plain->id), 'التجربةُ محت');
    }
}
