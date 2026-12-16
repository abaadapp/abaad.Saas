<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueInvoiceDues;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * `boutique_invoice_dues` بأرقام فعليّة: فاتورة 30.000 (3 × 10.000) لوكيل عمولته 20٪ — حصّة البوتيك 24.000.
 * قبل الورقة: مدين 4190 24.000 / دائن 2160 24.000 مرّةً واحدة؛ ثمّ الورقة تحمل ما قُيّد؛ ثمّ السداد يُطفئ 2160.
 * ومتجرٌ آخر بفاتورته لا يتأثّر بشيء.
 */
class TheInvoiceDuesNumbersBalanceAndStayWithTheirShopTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    /** @return array{0: Business, 1: User, 2: Branch, 3: Boutique, 4: Product, 5: Customer} */
    private function shop(string $n): array
    {
        $shop = Business::create(['name' => 'متجر '.$n, 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => $n.'@dues.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $boutique = Boutique::create(['business_id' => $shop->id, 'name' => 'لمى '.$n, 'commission_rate' => 20, 'active' => true]);
        $product = Product::create(['business_id' => $shop->id, 'name' => 'فضّة', 'price' => 10, 'cost' => 0, 'quantity' => 500, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique->id]);
        $customer = Customer::create(['language' => 'ar', 'business_id' => $shop->id, 'name' => 'شركة', 'phone' => '9222'.random_int(1000, 9999), 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->policyOn((int) $shop->id, BoutiqueSwitches::INVOICE_DUES);

        return [$shop, $owner, $branch, $boutique, $product, $customer];
    }

    private function net(int $businessId, string $code): float
    {
        foreach (Ledger::trialBalance($businessId)['accounts'] as $a) {
            if ($a['code'] === $code) {
                return round($a['debit'] - $a['credit'], 3) + 0.0;
            }
        }

        return 0.0;
    }

    private function balanced(int $businessId): void
    {
        $t = Ledger::trialBalance($businessId);
        $this->assertSame(number_format($t['total_debit'], 3), number_format($t['total_credit'], 3));
        foreach (JournalEntry::where('business_id', $businessId)->get() as $e) {
            $this->assertSame(round((float) $e->lines()->sum('debit'), 3), round((float) $e->lines()->sum('credit'), 3), 'قيدٌ غير متوازن '.$e->id);
        }
    }

    public function test_an_invoice_share_is_recognised_once_carried_by_the_sheet_and_cleared_by_payment_per_shop(): void
    {
        Carbon::setTestNow('2027-02-10 10:00:00');
        app()->setLocale('ar');
        [$shop, $owner, $branch, $boutique, $product, $customer] = $this->shop('a');
        [$other, $otherOwner, $otherBranch, $otherBoutique, $otherProduct, $otherCustomer] = $this->shop('b');

        $this->actingAs($otherOwner);
        CustomerInvoices::issue(CustomerInvoices::create($other->id, $otherCustomer, ['branch_id' => $otherBranch->id], [
            ['product_id' => $otherProduct->id, 'description' => 'فضّة', 'quantity' => 1, 'unit_price' => 10],
        ], $otherOwner->id), $otherOwner->id);
        $otherBefore = [$this->net($other->id, '4190'), $this->net($other->id, '2160'), JournalEntry::where('business_id', $other->id)->count()];
        $this->assertSame([8.0, -8.0], [$otherBefore[0], $otherBefore[1]]);

        $this->actingAs($owner);
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($shop->id, $customer, ['branch_id' => $branch->id], [
            ['product_id' => $product->id, 'description' => 'فضّة', 'quantity' => 3, 'unit_price' => 10],
        ], $owner->id), $owner->id);

        // قبل الورقة: 24.000 مرّةً واحدة، والإيراد 30.000 لم يُمسّ
        $this->assertSame([24.0, -24.0, 0.0], [$this->net($shop->id, '4190'), $this->net($shop->id, '2160'), $this->net($shop->id, '5900')]);
        $accrual = JournalEntry::where('business_id', $shop->id)->where('source', BoutiqueInvoiceDues::ACCRUAL)->get();
        $this->assertCount(1, $accrual);
        $this->assertSame([24.0, 24.0], [round((float) $accrual[0]->lines()->sum('debit'), 3), round((float) $accrual[0]->lines()->sum('credit'), 3)]);

        // ونداءٌ ثانٍ للإصدار نفسه لا يكرّر القيد
        try {
            CustomerInvoices::issue(CustomerInvoice::findOrFail($invoice->id), $owner->id);
        } catch (RuntimeException) {
        }
        $this->assertSame(1, JournalEntry::where('business_id', $shop->id)->where('source', BoutiqueInvoiceDues::ACCRUAL)->count());
        $this->assertSame(1, BoutiqueInvoiceLine::where('business_id', $shop->id)->whereNotNull('accrued_on')->count());
        $this->balanced((int) $shop->id);

        // الورقة (بعد تحصيل الفاتورة): تحمل 24.000 المقيَّدة ولا تقيّد ثانيةً
        CustomerPayments::record($shop->id, $customer, 30, ['method' => 'نقدي'], [$invoice->id => 30], $owner->id);
        $sheet = Boutiques::settle($shop->fresh(), $boutique, '2027-02');
        $this->assertSame([24.0, 24.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale]);
        $this->assertSame([24.0, -24.0], [$this->net($shop->id, '4190'), $this->net($shop->id, '2160')]);

        // بعد السداد: 2160 صفر والحصّة تبقى في 4190
        $this->post("/admin/expenses/{$sheet->expense_id}/paid", ['method' => 'نقدي'])->assertSessionHasNoErrors();
        $this->assertSame([0.0, 24.0], [$this->net($shop->id, '2160'), $this->net($shop->id, '4190')]);
        $this->balanced((int) $shop->id);

        // عزل المستأجر: المتجر الآخر كما كان، وفاتورته غير مسوّاة
        $this->assertSame($otherBefore, [$this->net($other->id, '4190'), $this->net($other->id, '2160'), JournalEntry::where('business_id', $other->id)->count()]);
        $this->assertNull(BoutiqueInvoiceLine::where('business_id', $other->id)->value('boutique_settlement_id'));
        $this->assertSame(0, DB::table('boutique_settlements')->where('business_id', $other->id)->count());
        $this->balanced((int) $other->id);
    }
}
