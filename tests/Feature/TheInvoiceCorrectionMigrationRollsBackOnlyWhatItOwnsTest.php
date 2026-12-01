<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Tests\TestCase;

/**
 * هجرةُ تصحيح الفواتير (#195) تتراجع محلّيًّا عمّا يخصّها وحده — والإنتاجُ إصلاحٌ إلى الأمام.
 *
 *   - فارغةً: تُسقط ما أضافت، و`up()` بعدها يعيد الشكلَ نفسَه.
 *   - و`customer_credit_notes.items` تُسقطه بالمرآة مع هجرة السلسلة: لا يُسقط إن كانت
 *     السلسلةُ قائمة (هو لها)، ولا إن حمل إشعارٌ بنودًا.
 *   - وفيها مستندٌ وُلد من تصحيح: تُردّ ولا يتغيّر شيء.
 *   - وفاتورةٌ حلّت محلَّ أخرى، أو عدّادُ تعديلٍ تحرّك — كلٌّ وحدَه بلا سجلّ تعديل: تُردّ
 *     ويُقرأ الشاهدُ بعدها كما كُتب.
 *   - و`up()` فوق فواتيرَ وبنودٍ وإشعاراتٍ وتوزيعاتِ تحصيلٍ قائمة لا يمسّ صفًّا ولا عمودًا
 *     قديمًا — على SQLite كان إضافةُ القيد الأجنبيّ يعيد بناءَ الجدول فيحذفها بالتتابع.
 */
class TheInvoiceCorrectionMigrationRollsBackOnlyWhatItOwnsTest extends TestCase
{
    use RefreshDatabase;

    private const SELF = '2026_12_13_090000_an_invoice_is_corrected_in_the_open_and_its_history_kept';

    private function migration(): object
    {
        return require database_path('migrations/'.self::SELF.'.php');
    }

    /**
     * كما يتراجع `migrate:rollback`: ما جاء بعدها يُرجع أوّلًا بترتيبٍ معكوس (جدولُ
     * الاعتماد الثنائيّ #196 يشير إلى سجلّ التعديلات)، ثمّ يُعاد بعد الفحص بترتيبه.
     */
    private function alone(callable $check): void
    {
        $later = collect(glob(database_path('migrations/*.php')))
            ->filter(fn (string $f) => strcmp(basename($f, '.php'), self::SELF) > 0)->sort()->values();

        $later->reverse()->each(fn (string $f) => (require $f)->down());
        try {
            $check();
        } finally {
            $later->each(fn (string $f) => (require $f)->up());
        }
    }

    /** @return array<string, list<string>> */
    private function shape(): array
    {
        $tables = ['customer_invoices', 'customer_credit_notes', 'customer_debit_notes', 'customer_invoice_revisions'];

        return collect($tables)->mapWithKeys(fn (string $t) => [$t => Schema::hasTable($t) ? collect(Schema::getColumnListing($t))->sort()->values()->all() : []])->all();
    }

    private function note(?array $items = null): int
    {
        $shop = Business::create(['name' => 'متجر الهجرة', 'type' => 'عام', 'status' => 'نشط']);
        $customer = Customer::create(['business_id' => $shop->id, 'name' => 'عميل', 'language' => 'ar']);
        $invoice = CustomerInvoice::create([
            'business_id' => $shop->id, 'customer_id' => $customer->id, 'number' => 'CINV-1', 'status' => CustomerInvoice::ISSUED,
            'issued_at' => now()->toDateString(), 'due_at' => now()->toDateString(), 'subtotal' => 10, 'tax_total' => 0, 'total' => 10,
        ]);

        return DB::table('customer_credit_notes')->insertGetId([
            'business_id' => $shop->id, 'customer_invoice_id' => $invoice->id, 'number' => 'CN-1', 'amount' => 1, 'tax_amount' => 0,
            'issued_at' => now()->toDateString(), 'reason' => 'x', 'items' => $items === null ? null : json_encode($items),
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    public function test_empty_it_drops_what_it_added_and_up_restores_the_same_shape(): void
    {
        $this->alone(function () {
            $after = $this->shape();

            $this->migration()->down();
            $this->assertFalse(Schema::hasColumn('customer_credit_notes', 'items'), 'بقي items وهو لهذه الهجرة وحدها');
            $this->assertFalse(Schema::hasColumn('customer_credit_notes', 'revision_id'));
            $this->assertFalse(Schema::hasTable('customer_debit_notes'));
            $this->assertTrue(Schema::hasColumn('customer_credit_notes', 'basis'), 'أُسقط عمودُ #202 المنشور');

            $this->migration()->up();
            $this->assertSame($after, $this->shape());
        });
    }

    public function test_items_stays_when_the_chain_owns_it_or_a_note_holds_lines(): void
    {
        $this->alone(function () {
            // والسلسلةُ قائمة — هو لها (بلا فواتير: يتراجع على المحرّكين)
            Schema::create('boutique_invoice_lines', fn (Blueprint $t) => $t->id());
            $this->migration()->down();
            $this->assertTrue(Schema::hasColumn('customer_credit_notes', 'items'), 'أُسقط عمودٌ تقرؤه السلسلة');
            Schema::drop('boutique_invoice_lines');
            $this->migration()->up();

            // وبنودٌ على إشعار — لا تُمحى
            $id = $this->note([['description' => 'باقة', 'quantity' => 1]]);
            $rows = DB::table('customer_credit_notes')->get()->map(fn ($r) => (array) $r)->all();
            // ولا إعادةَ بناءٍ على SQLite بعد `pointer`: يتراجع على المحرّكين ولا يُحذف صفّ
            $this->migration()->down();
            $this->assertTrue(Schema::hasColumn('customer_credit_notes', 'items'));
            $this->assertNotNull(DB::table('customer_credit_notes')->where('id', $id)->value('items'));
            $this->assertSame(1, DB::table('customer_credit_notes')->count(), 'حُذف إشعارٌ بالتراجع');
            $this->migration()->up();
        });
    }

    public function test_a_document_born_of_a_correction_refuses_and_nothing_changes(): void
    {
        $this->alone(function () {
            $this->note();
            $revision = DB::table('customer_invoice_revisions')->count();
            $shape = $this->shape();
            DB::table('customer_debit_notes')->insert([
                'business_id' => DB::table('businesses')->value('id'), 'customer_invoice_id' => DB::table('customer_invoices')->value('id'),
                'number' => 'DN-1', 'amount' => 1, 'tax_amount' => 0, 'issued_at' => now()->toDateString(), 'created_at' => now(), 'updated_at' => now(),
            ]);

            try {
                $this->migration()->down();
                $this->fail('تراجعت وفيها إشعارٌ مدين');
            } catch (RuntimeException $e) {
                $this->assertStringContainsString('بالكود وحده', $e->getMessage());
            }
            $this->assertSame($shape, $this->shape());
            $this->assertSame(1, DB::table('customer_debit_notes')->count());
            $this->assertSame($revision, DB::table('customer_invoice_revisions')->count());
        });
    }

    /** شاهدُ العدّاد: غيرُ الصفر الافتراضيّ — يُكتب صريحًا ويُقرأ بعد الردّ */
    private const REVISION_WITNESS = 7;

    /** فاتورتان في متجرٍ واحد — بلا سجلِّ تعديلٍ ولا إشعارٍ يردّ التراجعَ قبل العمود المفحوص */
    private function invoices(): array
    {
        $shop = Business::create(['name' => 'متجر الاستبدال', 'type' => 'عام', 'status' => 'نشط']);
        $customer = Customer::create(['business_id' => $shop->id, 'name' => 'عميل', 'language' => 'ar']);

        return collect(['CINV-1', 'CINV-2'])->map(fn (string $number) => CustomerInvoice::create([
            'business_id' => $shop->id, 'customer_id' => $customer->id, 'number' => $number, 'status' => CustomerInvoice::ISSUED,
            'issued_at' => now()->toDateString(), 'due_at' => now()->toDateString(), 'subtotal' => 10, 'tax_total' => 0, 'total' => 10,
        ])->id)->all();
    }

    /** ولا شيءَ غيرُ العمود المفحوص يردّ التراجع — فالردُّ له وحده */
    private function onlyTheColumnStandsInTheWay(): void
    {
        $this->assertSame(0, DB::table('customer_debit_notes')->count() + DB::table('customer_invoice_revisions')->count()
            + DB::table('customer_credit_notes')->whereNotNull('revision_id')->count());
    }

    private function refuses(string $because): void
    {
        $shape = $this->shape();
        try {
            $this->migration()->down();
            $this->fail('تراجعت فأسقطت عمودًا فيه قيمة');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString($because, $e->getMessage());
            $this->assertStringContainsString('بالكود وحده', $e->getMessage());
        }
        $this->assertSame($shape, $this->shape());
    }

    public function test_an_invoice_that_replaced_another_refuses_and_keeps_its_link(): void
    {
        $this->alone(function () {
            [$cancelled, $replacement] = $this->invoices();
            DB::table('customer_invoices')->where('id', $replacement)->update(['replaces_invoice_id' => $cancelled]);
            $this->assertSame($cancelled, (int) DB::table('customer_invoices')->where('id', $replacement)->value('replaces_invoice_id'), 'لم يُكتب الشاهد');
            $this->assertSame(0, DB::table('customer_invoices')->where('revision', '<>', 0)->count(), 'العدّادُ تحرّك — فلا يُعرف أيُّ الحارسين ردّ');
            $this->onlyTheColumnStandsInTheWay();

            $this->refuses('حلّت محلَّ');

            $this->assertSame($cancelled, (int) DB::table('customer_invoices')->where('id', $replacement)->value('replaces_invoice_id'), 'مُحيت صلةُ البديلة بأصلها');
        });
    }

    public function test_an_invoice_whose_revision_moved_refuses_and_keeps_its_counter(): void
    {
        $this->alone(function () {
            [$edited] = $this->invoices();
            DB::table('customer_invoices')->where('id', $edited)->update(['revision' => self::REVISION_WITNESS]);
            $this->assertSame(self::REVISION_WITNESS, (int) DB::table('customer_invoices')->where('id', $edited)->value('revision'), 'لم يُكتب الشاهد');
            $this->assertSame(0, DB::table('customer_invoices')->whereNotNull('replaces_invoice_id')->count(), 'فاتورةٌ بديلة — فلا يُعرف أيُّ الحارسين ردّ');
            $this->onlyTheColumnStandsInTheWay();

            $this->refuses('عدّادَ تعديلاتها');

            $this->assertSame(self::REVISION_WITNESS, (int) DB::table('customer_invoices')->where('id', $edited)->value('revision'), 'مُحي عدّادُ التعديل');
        });
    }

    /** متجرٌ بفواتيرَ وبنودٍ وإشعارٍ وتوزيعاتِ تحصيل — بأبواب التطبيق نفسها */
    private function books(): void
    {
        $shop = Business::create(['name' => 'زهور الهجرة', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => 'owner@migration.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $roses = Product::create(['business_id' => $shop->id, 'name' => 'باقة ورد', 'price' => 10, 'cost' => 4, 'quantity' => 500, 'active' => true]);
        $company = Customer::create(['language' => 'ar', 'business_id' => $shop->id, 'name' => 'شركة الهجرة', 'allow_credit_sales' => true, 'monthly_billing' => true, 'payment_terms_days' => 30]);
        $this->actingAs($owner);

        foreach ([[3, 2], [4, 1]] as $quantities) {
            $orders = [];
            foreach ($quantities as $qty) {
                $this->postJson('/pos/checkout', ['items' => [['id' => $roses->id, 'name' => 'باقة ورد', 'qty' => $qty, 'price' => 10]], 'payment_method' => 'نقدي', 'credit' => true, 'customer_id' => $company->id])->assertOk();
                $orders[] = Order::latest('id')->value('id');
            }
            $invoice = CustomerInvoices::consolidate($company, $orders, [], $owner->id);
            CustomerPayments::record($shop->id, $company, 12, ['method' => 'نقدي'], [$invoice->id => 12], $owner->id);
            // والإشعارُ صفٌّ كما كُتب قبل الهجرات اللاحقة — فلا يمنع تراجعَها ما تكتبه هي فيه
            DB::table('customer_credit_notes')->insert([
                'business_id' => $shop->id, 'customer_invoice_id' => $invoice->id, 'number' => 'CN-'.$invoice->id,
                'amount' => 5, 'tax_amount' => 0, 'issued_at' => now()->toDateString(), 'reason' => 'رُدّت باقة',
                'created_by' => $owner->id, 'created_at' => now(), 'updated_at' => now(),
            ]);
        }
    }

    /** كلُّ صفٍّ في كلّ جدول — بأعمدةٍ تُسمّى، مرتّبًا */
    private function rows(?array $columns = null): array
    {
        $out = [];
        // والجداولُ القديمة وحدها حين تُسمّى أعمدتُها — وما أنشأته الهجرةُ يُفحص بعدها فارغًا
        foreach ($columns !== null ? array_keys($columns) : Schema::getTableListing(schemaQualified: false) as $table) {
            if ($table === 'migrations') {
                continue;
            }
            $cols = $columns[$table] ?? Schema::getColumnListing($table);
            $out[$table] = DB::table($table)->select($cols)->get()->map(fn ($r) => json_encode((array) $r, JSON_UNESCAPED_UNICODE))->sort()->values()->all();
        }

        return $out;
    }

    public function test_up_over_existing_invoices_notes_items_and_allocations_changes_no_row(): void
    {
        $this->books();
        $this->alone(function () {
            $this->migration()->down();
            $columns = collect(Schema::getTableListing(schemaQualified: false))->reject(fn ($t) => $t === 'migrations')
                ->mapWithKeys(fn ($t) => [$t => Schema::getColumnListing($t)])->all();
            $before = $this->rows($columns);
            foreach (['customer_invoices' => 2, 'customer_invoice_items' => 2, 'customer_credit_notes' => 2, 'customer_payment_allocations' => 2] as $table => $atLeast) {
                $this->assertGreaterThanOrEqual($atLeast, count($before[$table]), $table.' بلا صفوفٍ تُفحص');
            }

            $this->migration()->up();

            // كلُّ صفٍّ قديمٍ بأعمدته القديمة كما كان — بايتًا بايتًا، ولا عمودَ مستثنى
            $this->assertSame($before, $this->rows($columns), 'غيّرت الهجرةُ صفًّا قديمًا أو حذفته');
            $this->assertSame(0, DB::table('customer_debit_notes')->count() + DB::table('customer_invoice_revisions')->count());
            // والجديدُ فارغ
            $this->assertSame(0, DB::table('customer_invoices')->whereNotNull('replaces_invoice_id')->count());
            $this->assertSame(0, DB::table('customer_credit_notes')->whereNotNull('revision_id')->count());
        });
    }
}
