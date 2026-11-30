<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueSettlement;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Product;
use App\Models\Setting;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Tests\Support\InvoiceDuesOn;
use Tests\TestCase;

/**
 * هجرةُ مستحقّ فواتير العملاء إضافةٌ وحدها: ما كُتب قبلها يبقى حرفًا بحرف، ولا صفَّ يُكتب له —
 * ولا يُتراجع عنها وفيها مستحقّ.
 */
class TheInvoiceDuesMigrationTouchesNothingOldTest extends TestCase
{
    use RefreshDatabase, InvoiceDuesOn;

    private static ?Migration $migration = null;

    private static ?Migration $holds = null;
    private static ?Migration $guard = null;

    private Business $shop;

    private Boutique $lama;

    private Customer $company;

    private Product $silver;

    private function migration(): Migration
    {
        return self::$migration ??= require database_path('migrations/2026_12_21_090000_a_customer_invoice_line_owes_its_boutique.php');
    }

    /**
     * هجرةُ التعليق فوقها وتشير إلى جدولها: يُتراجع عنها أوّلًا وتُعاد بعدها — كما يفعل `migrate:rollback`.
     *
     * وكذلك ما بعدها من هجرات السلسلة في الشجرة التي يجري فيها (12_22 إلى 12_24): قادحٌ منها يقرأ
     * جداولَ هذه الهجرة، فيُتراجع عنه قبلها كما يفعل `migrate:rollback`. وعلى أساس main وحده لا شيءَ بعدها.
     */
    private function undo(): void
    {
        foreach (array_reverse($this->later()) as $later) {
            $later->down();
        }
        $this->guard()->down();
        $this->holds()->down();
        $this->migration()->down();
        foreach (['boutiques', 'boutique_settlements', 'boutique_component_dues', 'customer_invoices', 'customer_invoice_items', 'customer_payments', 'customer_payment_allocations', 'orders', 'order_items', 'expenses', 'journal_entries', 'journal_lines', 'products'] as $t) {
            $this->oldColumns[$t] = \Illuminate\Support\Facades\Schema::getColumnListing($t);
        }
    }

    private function redo(): void
    {
        $this->migration()->up();
        $this->holds()->up();
        $this->guard()->up();
        foreach ($this->later() as $later) {
            $later->up();
        }
    }

    /** @var list<Migration>|null */
    private static ?array $later = null;

    /** @return list<Migration> هجراتُ السلسلة بعد هذه، كما هي في الشجرة، بترتيب أسمائها */
    private function later(): array
    {
        if (self::$later === null) {
            $files = glob(database_path('migrations/2026_12_2[234]_*.php')) ?: [];
            sort($files);
            self::$later = array_map(fn (string $f) => require $f, $files);
        }

        return self::$later;
    }

    /** وفوقهما حمايةُ السداد: قادحُها يقرأ جدولَ هذه الهجرة */
    private function guard(): Migration
    {
        return self::$guard ??= require database_path('migrations/2026_12_21_110000_a_sheet_with_invoice_money_is_paid_only_by_code_that_read_its_holds.php');
    }

    private function holds(): Migration
    {
        return self::$holds ??= require database_path('migrations/2026_12_21_100000_a_sheet_is_paid_without_what_was_not_collected.php');
    }

    /** أفي الشجرة طلبُ التصحيح (#195)؟ — يُقرأ من القاعدة بعد الهجرات، قبل أيّ تراجع */
    private bool $corrections = false;

    protected function setUp(): void
    {
        parent::setUp();
        $this->corrections = Schema::hasColumn('customer_credit_notes', 'revision_id');
        $this->shop = Business::create(['name' => 'متجر الهجرة', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك', 'commission_rate' => 20, 'active' => true]);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'allow_credit_sales' => true]);
        $this->silver = Product::create(['business_id' => $this->shop->id, 'name' => 'قطعة', 'price' => 6, 'cost' => 1, 'quantity' => 9, 'alert_qty' => 0, 'active' => true, 'boutique_id' => $this->lama->id]);
    }

    private function invoice(): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->company, [], [['product_id' => $this->silver->id, 'description' => 'قطعة', 'quantity' => 2, 'unit_price' => 6]]));
    }

    private function standing(): array
    {
        return [
            Schema::hasTable('boutique_invoice_lines'), Schema::hasTable('boutique_invoice_returns'),
            Schema::hasColumn('customer_credit_notes', 'items'), Schema::hasColumn('customer_credit_notes', 'basis'),
            // ومرتجعاتُ ما بعد الورقة لا تمسّها هذه الهجرة: لا عمودَ يُضاف إليها ولا يتغيّر
            Schema::hasColumn('boutique_returns', 'boutique_invoice_line_id'), Schema::hasColumn('boutique_settlements', 'accrued_at_sale'),
        ];
    }

    /** بصمةُ كلّ جدولٍ له مالٌ قبل الهجرة — بأعمدته قبلها: ما أُضيف إليه يُسأل عنه وحده */
    private function money(): array
    {
        return collect(['boutiques', 'boutique_settlements', 'boutique_component_dues', 'customer_invoices', 'customer_invoice_items', 'customer_payments', 'customer_payment_allocations', 'orders', 'order_items', 'expenses', 'journal_entries', 'journal_lines', 'products'])
            ->mapWithKeys(fn ($t) => [$t => hash('sha256', json_encode(DB::table($t)->orderBy('id')->get()
                ->map(fn ($r) => array_diff_key($this->old($t, (array) $r), ['accrued_at_sale' => 1]))))])->all();
    }

    /** @var array<string, list<string>> أعمدةُ كلّ جدولٍ ساعةَ التراجع — ما كُتب قبل الهجرة */
    private array $oldColumns = [];

    /**
     * الصفُّ بأعمدته التي كانت قبل الهجرة وحدها.
     *
     * وما تُعيده هجراتُ السلسلة بعدها (12_22 إلى 12_24) من أعمدةٍ يعود بقيمته الأولى — وليس ممّا
     * كُتب قبلها. وعلى أساس main وحده لا هجرةَ بعدها: الأعمدةُ هي هي.
     */
    private function old(string $table, array $row): array
    {
        if (! isset($this->oldColumns[$table])) {
            return $row;
        }
        // وعمودٌ جديدٌ كُتب في صفٍّ قديمٍ بغير قيمته الأولى يبقى في البصمة — فيُسقطها
        $new = array_filter(array_diff_key($row, array_flip($this->oldColumns[$table])), fn ($v) => ! in_array($v, [null, false, 0, '0', '0.0', '0.00', '0.000', ''], true));

        return array_intersect_key($row, array_flip($this->oldColumns[$table])) + $new;
    }

    /** مرتجعٌ قديمٌ بكمّيّته الصحيحة وطلبه — يبقى بهما بعد الهجرة */
    private function oldReturn(): int
    {
        $sheet = BoutiqueSettlement::create([
            'business_id' => $this->shop->id, 'boutique_id' => $this->lama->id, 'number' => 'BQ-T-1', 'period' => '2027-02',
            'covered_from' => '2027-02-01 00:00:00', 'covered_to' => '2027-02-28 00:00:00', 'gross' => 100, 'commission' => 20,
            'net' => 80, 'lines_count' => 1, 'kind' => BoutiqueSettlement::SETTLEMENT, 'issued_at' => now(),
        ]);

        return DB::table('boutique_returns')->insertGetId([
            'business_id' => $this->shop->id, 'boutique_id' => $this->lama->id, 'boutique_settlement_id' => $sheet->id,
            'order_id' => 77, 'source' => 'cancel', 'name' => 'عطر', 'rate' => 20, 'unit_price' => 50, 'quantity' => 2, // رقمٌ مقصود: لا مفتاحَ أجنبيّ على الطلب
            'gross' => 100, 'amount' => 80, 'returned_at' => now(), 'condition' => 'sellable', 'status' => 'claim',
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    public function test_it_adds_and_changes_nothing_that_was_written_before_it(): void
    {
        $note = $this->oldReturn();
        $invoice = $this->invoice();
        CustomerPayments::record($this->shop->id, $this->company, 5, ['method' => 'نقدي'], [$invoice->id => 5]);
        DB::table('boutique_invoice_lines')->delete();

        $this->undo();
        // وسببُ الإشعار (`basis`) يبقى: هو لهجرة main (#202)، لا لهذه
        $this->assertSame([false, false, $this->corrections, true, false, false], $this->standing());
        $before = $this->money();
        $old = DB::table('boutique_returns')->find($note);
        $this->assertSame([77, 2], [(int) $old->order_id, (int) $old->quantity]);

        $this->redo();
        $this->assertSame([true, true, true, true, false, true], $this->standing());
        $this->assertSame($before, $this->money(), 'الهجرةُ غيّرت ما كُتب قبلها');
        $this->assertSame(0, DB::table('boutique_invoice_lines')->count(), 'كُتب مستحقٌّ لفاتورةٍ صدرت قبلها');
        // والمرتجعُ القديم كما كان حرفًا: طلبُه وكمّيّتُه الصحيحة وكلُّ عمود
        // (وما أعادته هجراتُ السلسلة بعدها من أعمدةٍ فارغٌ: بنيةٌ جديدةٌ لا قيمةَ قديمة)
        $now = (array) DB::table('boutique_returns')->find($note);
        $this->assertSame((array) $old, array_intersect_key($now, (array) $old), 'مرتجعٌ قديمٌ تغيّر');
        $this->assertSame([], array_filter(array_diff_key($now, (array) $old), fn ($v) => $v !== null), 'عمودٌ جديدٌ كُتب في مرتجعٍ قديم');

        // وما بقي من الفاتورة القديمة يُحصَّل ولا يُكتب لها شيء
        CustomerPayments::record($this->shop->id, $this->company, 7, ['method' => 'نقدي'], [$invoice->id => 7]);
        $this->assertSame(0, BoutiqueInvoiceLine::count());
        // والجديدةُ تحفظ
        $this->invoice();
        $this->assertSame(1, BoutiqueInvoiceLine::count());
    }

    public function test_it_is_not_undone_over_a_due(): void
    {
        $this->invoice();
        try {
            $this->migration()->down();
            $this->fail('تُراجع عن الهجرة وفيها مستحقٌّ لبوتيك');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('boutique_invoice_lines: 1', $e->getMessage());
            $this->assertStringContainsString('ALLOW_MIGRATIONS', $e->getMessage());
        }
        $this->assertSame([true, true, true, true, false, true], $this->standing(), 'حُذف شيءٌ قبل الرفض');
    }

    /** وطلبُ إشعارات الدائن (#195) يضيف `items` و`revision_id` قبلها: صعودُها يتخطّاهما، ونزولُها لا يُسقطهما */
    public function test_it_steps_over_the_note_items_when_the_corrections_branch_added_them_first(): void
    {
        DB::table('boutique_invoice_lines')->delete();
        $this->undo();
        // وفي شجرةٍ فيها طلبُ التصحيح (#195) أضافهما قبلها بالفعل — فلا يُضافان مرّتين
        if (! $this->corrections) {
            Schema::table('customer_credit_notes', function ($table) {
                $table->json('items')->nullable();
                $table->unsignedBigInteger('revision_id')->nullable();
            });
        }
        $this->assertTrue(Schema::hasColumn('customer_credit_notes', 'revision_id'));
        $this->redo();
        $this->assertSame([true, true, true, true, false, true], $this->standing());

        // ونزولُها بعد ذلك يُبقي ما ليس لها: بنودُ الإشعار لطلب التصحيح، وسببُه لهجرة main
        $this->undo();
        $this->assertTrue(Schema::hasColumn('customer_credit_notes', 'items'), 'حُذفت بنودُ الإشعار وطلبُ التصحيح يملكها');
        $this->assertTrue(Schema::hasColumn('customer_credit_notes', 'basis'), 'حُذف سببُ الإشعار وهجرةُ main تملكه');
        $this->redo();
        $this->assertSame([true, true, true, true, false, true], $this->standing());
    }

    /** ونزولُها وحدها يحذف بنودَ الإشعار وحدها — و`basis` لهجرة main (#202) يبقى بقيمه */
    public function test_going_down_drops_the_note_items_only_and_keeps_mains_basis(): void
    {
        $note = $this->oldReturn();
        $basis = DB::table('customer_credit_notes')->pluck('basis', 'id')->all();
        DB::table('boutique_invoice_lines')->delete();
        $this->undo();
        // وبنودُ الإشعار تنزل معها على أساس main، وتبقى حيث يملكها طلبُ التصحيح (#195)
        $this->assertSame($this->corrections, Schema::hasColumn('customer_credit_notes', 'items'));
        $this->assertTrue(Schema::hasColumn('customer_credit_notes', 'basis'));
        $this->assertSame($basis, DB::table('customer_credit_notes')->pluck('basis', 'id')->all(), 'تغيّر سببُ إشعارٍ قديم');
        $this->redo();
        $this->assertSame([true, true, true, true, false, true], $this->standing());
        $this->assertNotNull(DB::table('boutique_returns')->find($note));
    }

    /** وخدمةُ الإشعار تأخذ سببَه ثامنًا وبنودَه تاسعًا — ترتيبُ main (#202) و#195 و#285 */
    public function test_the_credit_note_service_takes_its_basis_eighth_and_its_items_ninth(): void
    {
        $names = array_map(fn ($p) => $p->getName(), (new \ReflectionMethod(CustomerInvoices::class, 'creditNote'))->getParameters());
        $this->assertSame(['invoice', 'amount', 'taxAmount', 'reason', 'userId', 'source', 'orderId', 'basis', 'items'], array_slice($names, 0, 9));

        // ونداءٌ بالمواضع وحدها يكتب السببَ سببًا والبنودَ بنودًا
        $invoice = $this->invoice();
        $item = (int) $invoice->items()->value('id');
        $items = \App\Support\BoutiqueInvoiceDues::noteItems($invoice->fresh(), [$item => ['quantity' => 1, 'sellable' => 1]]);
        $note = CustomerInvoices::creditNote($invoice->fresh(), 6.0, 0.0, 'أُعيدت قطعة', null, CustomerInvoices::NOTE_MANUAL, null, \App\Models\CustomerCreditNote::RETURN, $items);
        $this->assertSame(\App\Models\CustomerCreditNote::RETURN, DB::table('customer_credit_notes')->where('id', $note->id)->value('basis'));
        $this->assertNotNull(DB::table('customer_credit_notes')->where('id', $note->id)->value('items'));
    }
}
