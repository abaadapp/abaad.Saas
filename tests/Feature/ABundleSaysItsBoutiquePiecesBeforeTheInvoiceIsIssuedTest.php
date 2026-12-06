<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\BoutiqueInvoiceDues;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\ViewErrorBag;
use Tests\Support\InvoicePiecesOn;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * ما يُقال لكاتب فاتورة العميل عن قطع البوتيك داخل باقاتها — قبل أن يضغط «إصدار».
 *
 * معاينةٌ بالحاسبة التي يُصدر بها الخادم (`BoutiqueInvoicePieces::of` و`assertCovered`) لا بنسخةٍ منها،
 * ورفضُها هو رفضُ الإصدار بنصّه، ولا أرقامَ فيه لمن لا يقرأ مالَ البوتيكات. وتنقصُ الصلاحيتان
 * فتُسمّى الناقصة بلا مال. وشرطُ مكوّنات البوتيك يُقال. ولا شيءَ يتغيّر في مبلغٍ ولا قيدٍ ولا صلاحية.
 */
class ABundleSaysItsBoutiquePiecesBeforeTheInvoiceIsIssuedTest extends TestCase
{
    use InvoicePiecesOn, RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Customer $customer;

    private Product $bundle;

    private Product $plain;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'محل ورد', 'status' => 'نشط', 'phone' => '96895259066', 'city' => 'مسقط', 'site_slug' => 'hintshop', 'tier' => 'gold', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الخوير']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = $this->staff('admin', 'o@hints.om');
        $this->customer = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);

        $boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $piece = $this->product('قطعة', 7, $boutique);
        $this->bundle = $this->product('باقة فضّة', 17);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bundle->id, 'component_product_id' => $piece->id, 'quantity' => 1, 'wastage_percent' => 0]);
        $this->plain = $this->product('وردة', 5);
    }

    private function staff(string $role, string $email, ?array $permissions = null): User
    {
        return User::create(['business_id' => $this->shop->id, 'name' => $role, 'email' => $email, 'password' => bcrypt('x'), 'role' => $role, 'status' => 'نشط'] + ($permissions === null ? [] : ['permissions' => $permissions]));
    }

    private function product(string $name, float $price, ?Boutique $of = null): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 0.4, 'quantity' => 100000, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $of?->id]);
    }

    /** @return array<string, mixed> */
    private function payload(array $basket, array $extra = []): array
    {
        return $extra + ['customer_id' => $this->customer->id, 'payment_method' => 'آجل', 'form_token' => uniqid('f', true),
            'items' => array_map(fn ($l) => array_filter([
                'product_id' => $l[0]->id, 'description' => $l[0]->name, 'quantity' => $l[1], 'unit_price' => (float) $l[0]->price, 'discount' => $l[2] ?? null,
            ], fn ($v) => $v !== null), $basket)];
    }

    private function preview(array $basket, ?User $as = null): array
    {
        return $this->actingAs($as ?? $this->owner)->postJson(route('admin.customerInvoices.preview'), $this->payload($basket))->assertOk()->json();
    }

    private function issueRefusal(array $basket): ?string
    {
        $this->actingAs($this->owner)->post('/admin/customer-invoices', $this->payload($basket, ['issue' => true]));
        $errors = session('errors');

        if ($errors instanceof ViewErrorBag) {
            return $errors->first() ?: null;
        }

        return collect(data_get($errors, 'default.messages', []))->flatten()->first();
    }

    public function test_a_bundle_with_a_boutique_piece_is_named_while_the_invoice_is_written(): void
    {
        $hint = $this->preview([[$this->bundle, 2], [$this->plain, 1]])['boutique_pieces'];
        $this->assertSame([['name' => 'باقة فضّة', 'boutiques' => ['لمى'], 'pieces' => 2]], $hint['bundles']);
        $this->assertNull($hint['refusal']);
        $this->assertFalse($hint['inactive']);
        // وبندٌ لا قطعةَ فيه لا يُقال له شيء
        $this->assertArrayNotHasKey('boutique_pieces', $this->preview([[$this->plain, 1]]));
    }

    public function test_the_preview_refuses_before_issuing_with_the_words_issuing_uses(): void
    {
        $said = $this->preview([[$this->bundle, 1, 11]])['boutique_pieces']['refusal'];
        $this->assertNotNull($said);
        foreach (['باقة فضّة', '6.000', '7.000', '1.000'] as $part) {
            $this->assertStringContainsString($part, $said);
        }
        $this->assertSame($said, $this->issueRefusal([[$this->bundle, 1, 11]]), 'المعاينةُ والإصدارُ جملةٌ واحدة');
        $this->assertSame(0, CustomerInvoice::where('status', CustomerInvoice::ISSUED)->count());

        // وخصمٌ يسعه الثمنُ لا رفضَ له، فيُصدَر كما عاينته
        $this->assertNull($this->preview([[$this->bundle, 1, 10]])['boutique_pieces']['refusal']);
        $this->assertNull($this->issueRefusal([[$this->bundle, 1, 10]]));
        $this->assertSame(7.0, (float) BoutiqueInvoiceLine::sole()->net);
    }

    public function test_whoever_cannot_read_boutique_money_gets_the_refusal_without_a_figure(): void
    {
        $seller = $this->staff('sales', 's@hints.om');
        $said = $this->preview([[$this->bundle, 1, 11]], $seller)['boutique_pieces']['refusal'];
        $this->assertNotNull($said);
        $this->assertDoesNotMatchRegularExpression('/\d/', $said);
        $this->assertStringNotContainsString('باقة فضّة', $said);
    }

    public function test_a_saved_draft_shows_the_same_hint_on_its_page(): void
    {
        $this->post('/admin/customer-invoices', $this->payload([[$this->bundle, 1, 11]]))->assertSessionHasNoErrors();
        $draft = CustomerInvoice::sole();
        $props = $this->get(route('admin.customerInvoices.show', $draft->id))->assertOk()->viewData('page')['props'];
        $this->assertSame('باقة فضّة', $props['boutiquePiecesPreview']['bundles'][0]['name']);
        $this->assertSame($this->preview([[$this->bundle, 1, 11]])['boutique_pieces']['refusal'], $props['boutiquePiecesPreview']['refusal']);
        $this->assertNull(BoutiqueInvoiceLine::first());
    }

    public function test_with_the_policy_off_nothing_is_added_anywhere(): void
    {
        $this->policyOn($this->shop->id, BoutiqueSwitches::INVOICE_PIECES, false);
        $this->assertArrayNotHasKey('boutique_pieces', $this->preview([[$this->bundle, 1, 11]]));
        $this->post('/admin/customer-invoices', $this->payload([[$this->bundle, 1]]))->assertSessionHasNoErrors();
        $props = $this->get(route('admin.customerInvoices.show', CustomerInvoice::sole()->id))->assertOk()->viewData('page')['props'];
        foreach (['boutiquePiecesPreview', 'boutiqueWaitingNeeds', 'boutiqueWaiting'] as $key) {
            $this->assertArrayNotHasKey($key, $props);
        }
    }

    public function test_a_shop_without_boutique_components_is_told_so_and_nothing_is_written(): void
    {
        $this->shop->update(['boutique_components_enabled' => false]);
        $hint = $this->preview([[$this->bundle, 1]])['boutique_pieces'];
        $this->assertTrue($hint['inactive']);
        $this->assertSame([], $hint['bundles']);
        $this->assertNull($this->issueRefusal([[$this->bundle, 1]]));
        $this->assertSame(0, BoutiqueInvoiceLine::count());
    }

    public function test_the_policy_panel_names_the_components_condition_without_touching_availability(): void
    {
        $rows = collect(AccountingPolicies::panel($this->shop->id, $this->owner))->keyBy('key');
        $this->assertStringContainsString('تتطلب تفعيل مكوّنات البوتيك في هذا المتجر', $rows['boutique_invoice_pieces']['note']);
        $this->assertStringContainsString('وهي مفعّلة', $rows['boutique_invoice_pieces']['note']);
        $this->assertNull($rows['boutique_invoice_dues']['note']);
        $this->assertNull($rows['boutique_cash_rows']['note']);

        $this->shop->update(['boutique_components_enabled' => false]);
        $this->assertStringContainsString('غير مفعّلة الآن', collect(AccountingPolicies::panel($this->shop->id, $this->owner))->keyBy('key')['boutique_invoice_pieces']['note']);
        // وقطعُ الباقات لم تُتَح: المتاحُ غيرُها فقط (`AnAccountingPolicyIsOffUntilTheOwnerTurnsItOnTest`)
        $this->assertFalse(AccountingPolicies::REGISTRY['boutique_invoice_pieces']['available']);
    }

    public function test_the_waiting_pieces_door_says_which_permission_is_missing_and_shows_no_money(): void
    {
        $this->post('/admin/customer-invoices', $this->payload([[$this->bundle, 1]], ['issue' => true]))->assertSessionHasNoErrors();
        $invoice = CustomerInvoice::sole();
        $line = BoutiqueInvoiceLine::sole();
        CustomerInvoices::creditNote($invoice->fresh(), 17, 0.0, 'مرتجع', $this->owner->id,
            items: BoutiqueInvoiceDues::noteItems($invoice, ['p'.$line->id => ['quantity' => 1]]), basis: CustomerCreditNote::RETURN);

        // صاحبُ النشاط يملك الاثنتين: لا ملاحظةَ، وبطاقةُ الانتظار كما هي
        $own = $this->get(route('admin.customerInvoices.show', $invoice->id))->assertOk()->viewData('page')['props'];
        $this->assertArrayNotHasKey('boutiqueWaitingNeeds', $own);
        $this->assertCount(1, $own['boutiqueWaiting']);

        // المدير يكتب الإشعارَ وينقصه مالُ البوتيك — يُسمّى، بلا اسمٍ ولا مبلغ
        $manager = $this->staff('manager', 'm@hints.om');
        $props = $this->actingAs($manager)->get(route('admin.customerInvoices.show', $invoice->id))->assertOk()->viewData('page')['props'];
        $this->assertSame([], $props['boutiqueWaiting']);
        $this->assertSame(['count' => 1, 'missing' => [__('مال البوتيك من فواتير العملاء')]], $props['boutiqueWaitingNeeds']);
        $this->assertStringNotContainsString('لمى', json_encode($props['boutiqueWaitingNeeds'], JSON_UNESCAPED_UNICODE));

        // وبابُه يردّ بلا نصٍّ أطول من اللازم: لا قطعةَ تتغيّر
        $this->actingAs($manager)->post(route('admin.customerInvoices.boutiquePieces', $invoice->id), ['reason' => 'x', 'pieces' => [$line->id => ['returned' => 1]]])->assertForbidden();

        // ومن يملك مالَ البوتيك وينقصه الإشعارُ الدائن: ٤٠٣ بنصٍّ يسمّي الناقصة
        $money = $this->staff('sales', 'k@hints.om', ['orders', Permissions::BOUTIQUE_INVOICE_MONEY]);
        $res = $this->actingAs($money)->post(route('admin.customerInvoices.boutiquePieces', $invoice->id), ['reason' => 'x', 'pieces' => [$line->id => ['returned' => 1]]]);
        $res->assertForbidden();
        $this->assertStringContainsString(__('إصدار إشعار دائن'), $res->getContent());
        $this->assertSame(0.0, (float) $line->fresh()->returned_quantity);
    }
}
