<?php

namespace Tests\Feature;

use App\Models\SupplierInvoice;
use App\Support\ListFilters;
use App\Support\SupplierBillMode;
use App\Support\SupplierBillRows;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\StockPurchaseScenario;
use Tests\TestCase;

/**
 * شاشةُ «سندات الموردين»:
 *  1) «المستحقّ» للمعتمَد وحده — الملغى والمرفوض والمنتظِر لا ذمّةَ عليه (القيمةُ من الخادم لا من حسابٍ في الشاشة)،
 *     وبطاقاتُ المجاميع وتصديرُ المصروفات وPDF تستثنيها كذلك.
 *  2) ملاحظاتُ المطابقة للمنتظِر تُقرأ من الحال الآن بلغة المستخدم، لا نصًّا خُزّن عند كتابته بلغةٍ أخرى وقد صار قديمًا.
 */
class TheSupplierInvoiceScreenShowsOnlyRealDebtAndTheUsersLanguageTest extends TestCase
{
    use RefreshDatabase, StockPurchaseScenario;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function bill(string $ref, float $amount = 100): SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => $ref, 'issued_at' => '2027-02-05',
            'subtotal' => $amount, 'tax' => 0, 'purchase_nature' => 'direct_nonstock',
        ])->assertSessionHasNoErrors();

        return SupplierInvoice::where('business_id', $this->shop->id)->where('supplier_ref', $ref)->firstOrFail();
    }

    /** @return array<string, mixed> */
    private function listProps(): array
    {
        $props = [];
        $this->get(route('admin.purchases.invoices'))->assertOk()->assertInertia(function (Assert $page) use (&$props) {
            $props = $page->toArray()['props'];
        });

        return $props;
    }

    public function test_only_an_approved_bill_shows_an_amount_due_on_the_list_the_page_and_the_cards(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $approved = $this->bill('A-1', 100);
        $this->post(route('admin.purchases.invoices.approve', $approved->id))->assertSessionHasNoErrors();
        $cancelled = $this->bill('C-1', 40);
        $this->post(route('admin.purchases.invoices.approve', $cancelled->id))->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.invoices.cancel', $cancelled->id), ['reason' => 'خطأ'])->assertSessionHasNoErrors();
        $rejected = $this->bill('R-1', 30);
        $this->post(route('admin.purchases.invoices.reject', $rejected->id), ['reason' => 'مكرّر'])->assertSessionHasNoErrors();
        $pending = $this->bill('P-1', 20);

        $props = $this->listProps();
        $due = collect($props['invoices'])->mapWithKeys(fn ($r) => [$r['reference'] => (float) $r['outstanding']]);

        $this->assertEquals(['A-1' => 100.0, 'C-1' => 0.0, 'R-1' => 0.0, 'P-1' => 0.0], $due->all());
        $this->assertEquals(100.0, $props['summary']['outstanding'], 'بطاقةُ «المستحقّ للموردين»');

        foreach ([$cancelled, $rejected, $pending] as $i) {
            $this->get(route('admin.purchases.invoices.show', $i->id))->assertOk()
                ->assertInertia(fn (Assert $p) => $p->where('invoice.outstanding', fn ($v) => (float) $v === 0.0));
        }

        // ومجاميعُ المصروفات والملفّ وPDF لا تعدّ إلا المعتمَد غيرَ الملغى
        $period = ListFilters::expensePeriod(Request::create('/', 'GET', ['month' => '2027-02']));
        $t = SupplierBillRows::totals($this->shop->id, $period);
        $this->assertSame(1, $t['count']);
        $this->assertEquals(100.0, $t['outstanding']);
        // وملفّ التصدير يعرض المعتمَدَ والملغى (مشطوبًا بمتبقٍّ صفر) ولا يعرض المرفوضَ ولا المنتظِر؛ والمتبقّي من الخادم
        $rows = SupplierBillRows::exportRows($this->shop->id, $period)->keyBy('reference');
        $this->assertEqualsCanonicalizing(['A-1', 'C-1'], $rows->keys()->all());
        $this->assertEquals(100.0, $rows['A-1']['remaining']);
        $this->assertEquals(0.0, $rows['C-1']['remaining']);
        app()->setLocale('en');
        $this->assertSame('Cancelled', \App\Support\SupplierBillState::label('ملغى'));
    }

    public function test_a_pending_stock_bills_matching_notes_follow_the_users_language_and_the_current_state(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $p = $this->makeProduct(true, name: 'س');
        $this->post(route('admin.purchases.invoices.stock.store'), [
            'supplier_id' => $this->supplier->id, 'branch_id' => $this->branch->id, 'supplier_ref' => 'ST-1', 'issued_at' => '2027-02-05', 'tax_rate' => 0,
            'items' => [['product_id' => $p->id, 'quantity' => 10, 'cost' => 2]],
        ])->assertSessionHasNoErrors();
        $inv = SupplierInvoice::where('business_id', $this->shop->id)->firstOrFail();

        // ما خُزّن عند الكتابة بالعربيّة يبقى كما هو في القاعدة…
        $inv->update(['match_notes' => "تم استلام 0 من 10 وحدة فقط\nلم يُعتمد أيُّ استلامٍ على هذا الأمر بعد"]);

        // …والشاشةُ الإنجليزيّةُ تعرض ما يقوله الحالُ الآن بالإنجليزيّة
        $this->withSession(['locale' => 'en']);
        app()->setLocale('en');
        $notes = collect($this->listProps()['invoices'])->firstWhere('reference', 'ST-1')['match_notes'];
        $this->assertNotEmpty($notes);
        foreach ($notes as $n) {
            $this->assertDoesNotMatchRegularExpression('/[\x{0600}-\x{06FF}]/u', $n, 'نصٌّ عربيٌّ في الواجهة الإنجليزيّة: '.$n);
        }

        // ووصولُ الاستلام يُحدّث الملاحظات: لا «0 من 10» بعد أن وصلت البضاعة
        $this->receiveOrder(\App\Models\PurchaseOrder::findOrFail($inv->purchase_order_id));
        $after = collect($this->listProps()['invoices'])->firstWhere('reference', 'ST-1');
        $this->assertSame([], $after['match_notes']);
    }
}
