<?php

namespace Tests\Feature;

use App\Models\ActivityLog as ActivityRow;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\Ledger;
use App\Support\SupplierBillMode;
use App\Support\SupplierBillOverlap;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\StockPurchaseScenario;
use Tests\TestCase;

/**
 * تنبيهُ التكرار: مصروفٌ يدويٌّ قد يغطّي سندات مورّدين سُجّلت يُنبَّه صاحبُه — وهو ما جرى لسعود تاريخيًّا
 * (ثلاثةُ مصروفاتٍ شهريّةٍ مجموعةٌ مساويةٌ لسندات الشهر). يُحرَس: القاعدةُ بالبيسة (يُنبَّه وما لا يُنبَّه)، والإقرارُ
 * يُحفظ على المصروف وفي النشاط ولا يتكرّر، والعزلُ. ومن لم يختر طريقةً يُنبَّه ولا يُمنع (قرارُ المالك 2026-12-29) —
 * والمنعُ وبقيّةُ الأبواب في `ThePriceOfABillLeavesTheBankOnceFromEveryDoorTest`.
 */
class AManualExpenseThatCoversBillsIsWarnedNotBlockedTest extends TestCase
{
    use RefreshDatabase, StockPurchaseScenario;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function bill(float $amount, array $over = []): SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.store'), $over + [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'O-'.random_int(1000, 9999999),
            'issued_at' => '2027-02-05', 'subtotal' => $amount, 'tax' => 0, 'purchase_nature' => 'direct_nonstock',
        ])->assertSessionHasNoErrors();
        $i = SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $this->post(route('admin.purchases.invoices.approve', $i->id))->assertSessionHasNoErrors();

        return $i->fresh();
    }

    private function spend(string $type, float $amount, array $over = [], bool $json = true)
    {
        $body = $over + ['type' => $type, 'amount' => $amount, 'method' => 'نقدي', 'spent_at' => '2027-02-12'];

        return $json ? $this->postJson(route('admin.expenses.store'), $body) : $this->post(route('admin.expenses.store'), $body);
    }

    public function test_an_expense_equal_to_one_bill_of_a_purchases_type_is_warned_with_the_suspected_bill(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $a = $this->bill(120.5);
        $this->bill(40);

        $res = $this->spend('مواد خام', 120.5)->assertStatus(422)->assertJsonValidationErrors('overlap');
        $this->assertSame('single', $res->json('overlap.reason'));
        $this->assertSame([$a->id], array_column($res->json('overlap.invoices'), 'id'));
        $row = $res->json('overlap.invoices.0');
        $this->assertSame($a->supplier_ref, $row['reference']);
        $this->assertSame(120.5, (float) $row['total']);
        $this->assertSame(route('admin.purchases.invoices.show', $a->id), $row['url']);
        $this->assertSame('ورد', $row['supplier']);

        // لم يُكتب شيء
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());
    }

    public function test_an_expense_equal_to_the_months_total_or_a_suppliers_total_or_a_natures_total_is_warned(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $other = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ثانٍ']);
        $this->bill(100);
        $this->bill(50);
        $this->bill(30, ['supplier_id' => $other->id, 'purchase_nature' => 'operating', 'expense_type' => 'صيانة']);

        // مجموع الشهر 180، مجموع المورّد الأوّل 150، مجموع الطبيعة المباشرة 150 — والنوع «إيجار» ليس مشتريات
        foreach ([180, 150] as $amount) {
            $this->spend('إيجار', $amount)->assertStatus(422)->assertJsonPath('overlap.reason', 'sum');
        }
        // وسند مفردٌ لإيجارٍ لا يُنبَّه (٣٠ هو سندُ الصيانة الوحيد لمورّدٍ ثانٍ فلا مجموعَ ولا نوعَ مشتريات)
        $this->spend('إيجار', 30)->assertRedirect();
    }

    public function test_a_purchases_type_expense_not_above_the_months_bills_is_warned_but_a_larger_one_is_not(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $this->bill(100);

        $this->spend('مواد خام', 70)->assertStatus(422)->assertJsonPath('overlap.reason', 'purchases_type');
        $this->spend('مواد خام', 100.001)->assertRedirect();
    }

    public function test_an_operating_bill_is_matched_by_the_same_type_only(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $this->bill(77.25, ['purchase_nature' => 'operating', 'expense_type' => 'كهرباء وماء']);

        $this->spend('كهرباء وماء', 77.25)->assertStatus(422)->assertJsonPath('overlap.reason', 'single');
        // إيجارٌ بالمبلغ نفسه معاملةٌ مستقلّة — لا تنبيه
        $this->spend('إيجار', 77.25)->assertRedirect();
    }

    public function test_unrelated_amounts_other_months_cancelled_and_unapproved_bills_never_warn(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $this->bill(100);
        $this->bill(60, ['issued_at' => '2027-01-20']);
        $c = $this->bill(33);
        $this->post(route('admin.purchases.invoices.cancel', $c->id), ['reason' => 'خطأ'])->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'PEND', 'issued_at' => '2027-02-05', 'subtotal' => 55, 'tax' => 0, 'purchase_nature' => 'direct_nonstock',
        ])->assertSessionHasNoErrors();

        $this->spend('إيجار', 999.9)->assertRedirect();
        $this->spend('مواد خام', 33)->assertStatus(422); // ٣٣ ≤ ١٠٠ نوعُ مشتريات — لكنّ الملغى لا يُحسب مفردًا:
        $this->assertSame('purchases_type', $this->spend('مواد خام', 33)->json('overlap.reason'));
        $this->spend('إيجار', 33)->assertRedirect();   // الملغى لا يطابق
        $this->spend('إيجار', 55)->assertRedirect();   // والمعلّق لا يطابق
        $this->spend('إيجار', 60)->assertRedirect();   // وسند الشهر الماضي لا يطابق
    }

    public function test_proceeding_with_the_acknowledgement_stores_it_on_the_expense_and_the_log_and_never_warns_that_expense_again(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $this->supplier->update(['name' => 'شركة النور']);
        $a = $this->bill(120);
        $this->bill(80);

        $this->spend('مواد خام', 200)->assertStatus(422);
        $res = $this->spend('مواد خام', 200, ['acknowledge_overlap' => 1, 'overlap_reason' => 'دفعتُها نقدًا خارج النظام'])->assertRedirect();

        $e = Expense::where('business_id', $this->shop->id)->firstOrFail();
        $this->assertSame(200.0, (float) $e->amount);
        $this->assertSame([$a->id, $a->id + 1], $e->overlap_ack['invoices']);
        $this->assertSame($this->owner->id, $e->overlap_ack['by']);
        $this->assertSame('دفعتُها نقدًا خارج النظام', $e->overlap_ack['note']);
        $this->assertNotEmpty($e->overlap_ack['at']);

        $log = ActivityRow::where('business_id', $this->shop->id)->where('description', 'like', '%رغم تنبيه%')->first();
        $this->assertNotNull($log);
        $this->assertStringContainsString((string) $a->id, $log->description);
        $this->assertStringNotContainsString('النور', $log->description, 'السجلُّ بمعرّفات السندات لا بأسماء الموردين');

        // والمصروفُ المحفوظ لا يُنبَّه ثانيةً: لا بابَ يعدّل مبلغَه، وتغيير نطاقه لا يستدعي التنبيه
        $this->put(route('admin.expenses.scope', $e->id), ['scope' => 'business'])->assertSessionHasNoErrors();
        $this->assertSame($e->overlap_ack, $e->fresh()->overlap_ack);
        // وبلا اشتباهٍ لا يُكتب إقرار حتى لو أُرسل العلم
        $this->spend('إيجار', 12.5, ['acknowledge_overlap' => 1])->assertRedirect();
        $this->assertNull(Expense::where('amount', 12.5)->firstOrFail()->overlap_ack);
    }

    public function test_the_inertia_form_gets_a_validation_error_and_the_suspects_on_the_next_page(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $a = $this->bill(90);
        $this->from(route('admin.expenses.index'))->spend('مواد خام', 90, [], false)->assertRedirect(route('admin.expenses.index'))->assertSessionHasErrors('overlap');

        $this->get(route('admin.expenses.index', ['month' => '2027-02']))->assertInertia(fn (Assert $p) => $p
            ->where('overlapSuspects.invoices.0.id', $a->id)->where('overlapSuspects.reason', 'single'));
        // ومرّةً واحدة: الطلبُ التالي بلا تلك الخاصيّة
        $this->get(route('admin.expenses.index', ['month' => '2027-02']))->assertInertia(fn (Assert $p) => $p->missing('overlapSuspects'));
    }

    public function test_it_applies_to_a_chosen_shop_and_the_config_listed_shop_only_and_never_shows_another_shops_bills(): void
    {
        // متجرٌ لم يختر: يُنبَّه بلا منع، ويمضي بإقرارٍ بلا سبب
        $this->openShop(false);
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'U1', 'issued_at' => '2027-02-05', 'subtotal' => 100, 'tax' => 0,
        ])->assertSessionHasNoErrors();
        $u = SupplierInvoice::where('business_id', $this->shop->id)->firstOrFail();
        $this->post(route('admin.purchases.invoices.approve', $u->id))->assertSessionHasNoErrors();
        $this->spend('مواد خام', 100)->assertStatus(422)->assertJsonPath('overlap.strict', false);
        $this->spend('مواد خام', 100, ['acknowledge_overlap' => 1])->assertRedirect();
        $this->assertSame([$u->id], Expense::where('business_id', $this->shop->id)->firstOrFail()->overlap_ack['invoices']);
        $this->assertFalse(SupplierBillOverlap::blocks($this->shop->id));

        // وسعودُ القائمة (بلا اختيار) يُمنع بالمطابقة التامّة
        config(['storefront.saud_purchases_expense_link_businesses' => [$this->shop->id]]);
        $this->assertTrue(SupplierBillOverlap::blocks($this->shop->id));
        $this->spend('مواد خام', 100)->assertStatus(422)->assertJsonPath('overlap.invoices.0.id', $u->id)->assertJsonPath('overlap.strict', true);
        config(['storefront.saud_purchases_expense_link_businesses' => []]);

        // ومتجرٌ ثانٍ مختار: لا يرى سندات الأوّل ولا يُنبَّه بها
        $other = Business::create(['name' => 'آخر', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $other->id, 'name' => 'ر']);
        Ledger::seedChart($other->id);
        Setting::create(['business_id' => $other->id, 'key' => 'vat_enabled', 'value' => '0']);
        $o2 = User::create(['business_id' => $other->id, 'name' => 'م', 'email' => 'x'.random_int(1, 99999).'@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($o2);
        $this->post(route('admin.purchases.settings.billMode'), ['mode' => 'direct', 'confirm' => 1])->assertSessionHasNoErrors();
        $this->assertNull(SupplierBillOverlap::suspects($other->id, 'مواد خام', 100, Carbon::parse('2027-02-12')));
        $this->postJson(route('admin.expenses.store'), ['type' => 'مواد خام', 'amount' => 100, 'method' => 'نقدي', 'spent_at' => '2027-02-12'])->assertRedirect();
    }

    public function test_a_user_without_the_expense_permission_cannot_record_even_with_the_acknowledgement(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $this->bill(100);
        $staff = User::create(['business_id' => $this->shop->id, 'name' => 'ك', 'email' => 'k'.random_int(1, 99999).'@abaad.om', 'password' => bcrypt('x'), 'role' => 'cashier', 'status' => 'نشط']);
        $this->actingAs($staff);
        $this->postJson(route('admin.expenses.store'), ['type' => 'مواد خام', 'amount' => 100, 'method' => 'نقدي', 'acknowledge_overlap' => 1])->assertForbidden();
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());
    }
}
