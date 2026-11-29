<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerInvoice;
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
            if (DB::getDriverName() === 'sqlite') {
                // إعادةُ البناء كانت تحذف الإشعارَ نفسَه بالتتابع — فيُردّ ولا يُمسّ شيء
                try {
                    $this->migration()->down();
                    $this->fail('تراجعت على SQLite وفي القاعدة فواتير');
                } catch (RuntimeException $e) {
                    $this->assertStringContainsString('بالكود وحده', $e->getMessage());
                }
                $this->assertSame($rows, DB::table('customer_credit_notes')->get()->map(fn ($r) => (array) $r)->all());

                return;
            }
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
}
