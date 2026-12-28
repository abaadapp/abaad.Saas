<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\User;
use App\Support\Cheques;
use App\Support\Receivables;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/**
 * شاشةُ الذمم تقرأ مرّةً واحدة — وما تقوله هو ما تقوله كلُّ فاتورةٍ لو سُئلت وحدها.
 *
 * كانت تسأل القاعدةَ أربعةً وعشرين ألف مرّةٍ لثلاثمئة وثمانين فاتورة: خمسُ قراءاتٍ للقائمة، وثلاثةُ
 * أسئلةٍ عن كلّ فاتورةٍ كلّما جُمعت (4.5 ثانية في متجرٍ حقيقيّ، 2026-12-27).
 */
class TheReceivablesScreenReadsItsInvoicesOnceTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->shop = $this->shop('متجر');
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
    }

    private function shop(string $name): Business
    {
        return Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
    }

    /** ‏‏عشرُ فواتيرَ بكلّ حالٍ تغيّر الباقي */
    private function invoices(Business $shop): void
    {
        $now = now();
        $customers = collect(range(1, 3))->map(fn ($i) => Customer::create(['business_id' => $shop->id, 'name' => 'عميل '.$i])->id);

        $states = [
            'لم يُدفع' => [],
            'مدفوعة' => ['pay' => [[100.105, null, null]]],
            'نصفها' => ['pay' => [[50.052, null, null]], 'due' => -40],
            'دفعتان' => ['pay' => [[33.333, null, null], [33.333, null, null]], 'due' => -100],
            'دفعة ملغاة' => ['pay' => [[100.105, $now, null]], 'due' => -10],
            'شيك مرتجع' => ['pay' => [[100.105, null, Cheques::BOUNCED]], 'due' => 0],
            'شيك تحت التحصيل' => ['pay' => [[60, null, 'تحت التحصيل']], 'due' => 3],
            'إشعار دائن بعد سداد' => ['pay' => [[100.105, null, null]], 'credit' => [10.5]],
            'إشعاران ومدين' => ['pay' => [[20, null, null]], 'credit' => [5.111, 4.222], 'debit' => [7.777], 'due' => -70],
            'مدين فوق المدفوعة' => ['pay' => [[100.105, null, null]], 'debit' => [0.005]],
            'بلا استحقاق' => ['due' => null],
            'مسودة' => ['status' => CustomerInvoice::DRAFT],
            'ملغاة' => ['status' => CustomerInvoice::CANCELLED],
        ];

        foreach ($states as $s) {
            $k = ++$this->n;
            $due = array_key_exists('due', $s) ? $s['due'] : 30;
            $invoice = CustomerInvoice::create([
                'business_id' => $shop->id, 'customer_id' => $customers[$k % 3], 'number' => 'R-'.$k,
                'status' => $s['status'] ?? CustomerInvoice::ISSUED, 'issued_at' => $now->copy()->subDays(120),
                'due_at' => $due === null ? null : $now->copy()->addDays($due), 'subtotal' => 100.105, 'total' => 100.105,
            ]);
            foreach ($s['pay'] ?? [] as $j => [$amount, $cancelled, $cheque]) {
                $payment = DB::table('customer_payments')->insertGetId([
                    'business_id' => $shop->id, 'customer_id' => $invoice->customer_id, 'number' => "P-$k-$j", 'amount' => $amount, 'method' => 'نقدي',
                    'occurred_at' => $now, 'cancelled_at' => $cancelled, 'cheque_status' => $cheque, 'created_at' => $now, 'updated_at' => $now,
                ]);
                DB::table('customer_payment_allocations')->insert(['customer_payment_id' => $payment, 'customer_invoice_id' => $invoice->id, 'amount' => $amount]);
            }
            foreach (['credit', 'debit'] as $kind) {
                foreach ($s[$kind] ?? [] as $j => $amount) {
                    DB::table("customer_{$kind}_notes")->insert([
                        'business_id' => $shop->id, 'customer_invoice_id' => $invoice->id, 'number' => "$kind-$k-$j", 'amount' => $amount, 'issued_at' => $now,
                    ]);
                }
            }
        }
    }

    /** @return array{0: array<string, mixed>, 1: int} */
    private function screen(): array
    {
        $props = [];
        $asked = 0;
        DB::listen(function ($q) use (&$asked) {
            $asked += preg_match('/customer_(payment_allocations|credit_notes|debit_notes|invoices)/', $q->sql);
        });
        $this->actingAs($this->owner)->get(route('admin.finance.receivables'))->assertOk()
            ->assertInertia(function (AssertableInertia $page) use (&$props) {
                $props = $page->toArray()['props'];
            });

        return [$props, $asked];
    }

    public function test_the_screen_says_what_every_invoice_says_when_asked_alone(): void
    {
        $this->invoices($this->shop);
        $this->invoices($this->shop('متجر آخر'));

        // ‏‏كلُّ فاتورةٍ من صفّها، والقاعدةُ تُسأل عنها وحدها
        $alone = CustomerInvoice::where('business_id', $this->shop->id)->orderBy('due_at')->orderBy('id')->get()
            ->filter(fn ($i) => $i->outstanding() > 0)
            ->map(fn ($i) => [$i->id, $i->outstanding(), $i->daysOverdue(), $i->paymentState()])->values()->all();
        [$props] = $this->screen();

        $this->assertCount(9, $alone);
        $this->assertEquals($alone, array_map(fn ($r) => [$r['id'], $r['outstanding'], $r['days_overdue'], $r['state']], $props['invoices']));

        $sum = round(array_sum(array_column($alone, 1)), 3);
        $overdue = round(array_sum(array_map(fn ($r) => $r[2] > 0 ? $r[1] : 0, $alone)), 3);
        $this->assertEquals($sum, $props['totals']['total']);
        $this->assertEquals($overdue, $props['totals']['overdue']);
        $this->assertEquals($sum, $props['aging']['total']);
        $this->assertEquals($sum, round(array_sum(array_column($props['aging']['buckets'], 'amount')), 3));
        $this->assertEquals($sum, round(array_sum(array_column($props['aging']['customers'], 'outstanding')), 3));
        // ‏‏والقاعدةُ بلغتها تقول الرقمَ نفسَه
        $this->assertEquals($sum, Receivables::outstanding($this->shop->id));
        $this->assertEquals(round($sum - $props['totals']['credit'], 3), $props['reconciliation']['operational']);
    }

    public function test_more_invoices_do_not_ask_the_database_more(): void
    {
        $this->invoices($this->shop);
        [, $few] = $this->screen();
        foreach (range(1, 4) as $_) {
            $this->invoices($this->shop);
        }
        [$props, $many] = $this->screen();

        $this->assertCount(45, $props['invoices']);
        // ‏‏المستمعُ الأوّل يبقى يعدّ معه: كلٌّ يعدّ طلبَه
        $this->assertSame($few, $many);
        $this->assertLessThan(15, $many);
    }

    public function test_an_invoice_read_for_the_screen_asks_again_once_refreshed(): void
    {
        $this->invoices($this->shop);
        $invoice = Receivables::openForReading($this->shop->id)->firstWhere('number', 'R-1');
        $this->assertSame(100.105, $invoice->outstanding());

        DB::table('customer_credit_notes')->insert([
            'business_id' => $this->shop->id, 'customer_invoice_id' => $invoice->id, 'number' => 'late', 'amount' => 40, 'issued_at' => now(),
        ]);

        // ‏‏ومن يذكّر أو يخصّص لا يقرأ جوابًا قديمًا: `openInvoices` كما كانت
        $this->assertSame(60.105, Receivables::openInvoices($this->shop->id)->firstWhere('number', 'R-1')->outstanding());
        $this->assertSame(60.105, $invoice->refresh()->outstanding());
    }
}
