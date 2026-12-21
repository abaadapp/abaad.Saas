<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\CustomerPaymentAllocation;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * رسالةُ التحصيل تذكر الفواتير بترتيب توزيع الدفعة — لا بترتيب خطّة القاعدة.
 *
 * العلاقةُ `allocations` تُقرأ بلا ORDER BY، والفهرسُ الفريد (الدفعة، الفاتورة)
 * يُرجع الصفوفَ بمعرّف الفاتورة حين تختاره الخطّة، بينما الدفعةُ تُوزَّع
 * بالأقدم استحقاقًا فالأقدم معرّفًا. فالرسالةُ كانت تتبدّل بين خطّتين
 * والمبالغُ والقيودُ واحدة.
 *
 * الترتيبُ النهائيّ: `customer_payment_allocations.id` تصاعديًّا (= ترتيب الإنشاء = ترتيب التوزيع).
 */
class TheCollectionToastListsInvoicesInAllocationOrderTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_toast_follows_allocation_order_whatever_the_plan(): void
    {
        app()->setLocale('ar');
        $b = Business::create(['name' => 'زهور مسقط', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $b->id, 'name' => 'الرئيسي']);
        Currency::create(['business_id' => $b->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($b->id);
        $owner = User::create(['business_id' => $b->id, 'name' => 'المالك', 'email' => 'o@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $c = Customer::create(['business_id' => $b->id, 'name' => 'شركة الخليج', 'phone' => '90000002']);

        // معرّفُ الفاتورة يزيد بينما استحقاقُها يتقدّم: ترتيبُ التوزيع عكسُ ترتيب المعرّف
        $numbers = [];
        foreach (['2026-12-30', '2026-12-20', '2026-12-10'] as $due) {
            $inv = CustomerInvoices::create($b->id, $c, ['due_at' => $due], [['description' => 'باقة', 'quantity' => 1, 'unit_price' => 10]], $owner->id);
            $numbers[] = CustomerInvoices::issue($inv, $owner->id)->number;
        }
        [$n1, $n2, $n3] = $numbers;

        if (DB::getDriverName() === 'pgsql') {
            // يُجبَر مسحُ الفهرس الفريد: المسحُ المتسلسلُ وخريطةُ البتات يُرجعان ترتيبَ الإدراج
            DB::statement('SET enable_seqscan = off');
            DB::statement('SET enable_bitmapscan = off');
        }

        $resp = $this->actingAs($owner)->post(route('admin.customerPayments.store'), [
            'request_key' => (string) Str::uuid(), 'customer_id' => $c->id, 'amount' => 30, 'method' => 'نقدي',
        ])->assertSessionHasNoErrors();

        $this->assertSame(3, CustomerPaymentAllocation::count());
        $this->assertSame(
            [$n3, $n2, $n1],
            CustomerPaymentAllocation::orderBy('id')->get()->map(fn ($a) => CustomerInvoice::find($a->customer_invoice_id)->number)->all(),
            'ترتيبُ التوزيع نفسُه: الأقدمُ استحقاقًا أوّلًا',
        );

        $msg = session('toast')['msg'];
        $this->assertSame(
            [$n3, $n2, $n1],
            array_map(fn ($p) => explode(':', trim($p))[0], explode('،', Str::after($msg, ' — '))),
            'الرسالةُ بترتيب التوزيع: '.$msg,
        );
    }
}
