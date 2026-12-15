<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\InventoryMovement;
use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\TestCase;

/**
 * هجرةُ مصدر الحركة تضيف ولا تعدّل — ورجوعُها يرفض ما دام صفٌّ يحمل ما تُردّ به بضاعة.
 *
 * شاهدٌ مسمًّى لكلّ عمودٍ جديد: صفٌّ قديمٌ يبقى فارغًا فيها كلّها، والرجوعُ يرفض إن حمل صفٌّ
 * قيمةً في أيٍّ منها، ويُسقطها ويُعيدها الصعودُ حين لا يحمل.
 */
class TheInvoiceStockMigrationOnlyAddsTest extends TestCase
{
    use RefreshDatabase;

    private const COLUMNS = ['source_type', 'source_id', 'source_event', 'unit_cost'];

    private function migration(): object
    {
        return require database_path('migrations/2027_01_04_090000_an_invoice_takes_its_goods_off_the_shelf_once.php');
    }

    private function movement(array $extra = []): InventoryMovement
    {
        $shop = Business::firstOrCreate(['name' => 'متجر الهجرة'], ['type' => 'عام', 'status' => 'نشط']);
        $p = Product::firstOrCreate(['business_id' => $shop->id, 'name' => 'صنف'], ['price' => 1, 'cost' => 1, 'quantity' => 5, 'alert_qty' => 0]);

        return InventoryMovement::create(['business_id' => $shop->id, 'product_id' => $p->id, 'product_name' => 'صنف', 'type' => 'بيع', 'quantity' => '-1'] + $extra);
    }

    public function test_an_old_movement_keeps_every_new_column_empty(): void
    {
        $old = $this->movement();

        foreach (self::COLUMNS as $column) {
            $this->assertTrue(Schema::hasColumn('inventory_movements', $column), $column);
            $this->assertNull(DB::table('inventory_movements')->where('id', $old->id)->value($column), $column.' كُتب في صفٍّ قديم');
        }
    }

    /** @return array<string, array{0: string, 1: mixed}> */
    public static function witnesses(): array
    {
        return [
            'source_type' => ['source_type', 'customer_invoice'],
            'source_id' => ['source_id', 7],
            'source_event' => ['source_event', 'issue'],
            'unit_cost' => ['unit_cost', 4.0],
        ];
    }

    #[DataProvider('witnesses')]
    public function test_going_back_is_refused_while_a_row_carries_the_column(string $column, mixed $value): void
    {
        $this->movement([$column => $value]);

        try {
            $this->migration()->down();
            $this->fail('الرجوعُ أسقط '.$column.' وفيه ما تُردّ به البضاعة');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString($column, $e->getMessage());
        }
        foreach (self::COLUMNS as $c) {
            $this->assertTrue(Schema::hasColumn('inventory_movements', $c), 'رُفض الرجوعُ وسقط '.$c);
        }
    }

    public function test_without_such_a_row_going_back_drops_them_and_going_up_brings_them_back(): void
    {
        $old = $this->movement();

        $this->migration()->down();
        foreach (self::COLUMNS as $c) {
            $this->assertFalse(Schema::hasColumn('inventory_movements', $c), $c);
        }

        $this->migration()->up();
        foreach (self::COLUMNS as $c) {
            $this->assertTrue(Schema::hasColumn('inventory_movements', $c), $c);
        }
        $this->assertSame('-1', (string) DB::table('inventory_movements')->where('id', $old->id)->value('quantity'), 'الصفُّ القديمُ كما هو');
    }

    /**
     * والفهرسُ الفريد جزئيٌّ على ما له مصدر: حركتان قديمتان متطابقتان (بيعان للصنف نفسِه بلا مصدر) تُكتبان معًا كما قبل الهجرة؛
     * وكلُّ صفٍّ قديمٍ يخرج من النزول والصعود بأعمدته القديمة كلّها كما هي.
     */
    public function test_movements_without_a_source_are_never_held_by_the_index_and_old_rows_come_back_byte_for_byte(): void
    {
        $a = $this->movement();
        $b = $this->movement();
        $this->assertNotSame($a->id, $b->id);
        $this->assertSame(2, DB::table('inventory_movements')->whereNull('source_type')->count(), 'ردّ الفهرسُ حركةً بلا مصدر');

        $old = array_values(array_diff(Schema::getColumnListing('inventory_movements'), self::COLUMNS));
        sort($old);
        $read = fn () => DB::table('inventory_movements')->orderBy('id')->get($old)->map(fn ($r) => (array) $r)->all();
        $before = $read();

        $this->migration()->down();
        $this->migration()->up();
        $this->assertSame($before, $read(), 'تغيّر صفٌّ قديم عبر النزول والصعود');

        // وبعد الصعود ثانيةً: حركةٌ ثالثةٌ بلا مصدر تُكتب أيضًا
        $this->movement();
        $this->assertSame(3, DB::table('inventory_movements')->whereNull('source_type')->count());
    }

    /**
     * ولا يُرجَع بالكود وحده عبر هذه الهجرة: متجرٌ شُغّلت له السياسة أخرجت فواتيرُه من الرفّ،
     * والكودُ القديم لا يقرأ حركاتها — يلغي الفاتورة ولا يردّ ما خرج، ويقرأ تقرير الربح بلا
     * تكلفتها (وجده تمرينُ الرجوع: الرفّ −١ بعد إلغاءٍ بالكود القديم، والتكلفة 56 ← 54).
     * فهي حمايةٌ في deploy/rollback-barriers.txt، و`rollback-code.sh` يردّ رجوعًا يعبرها ما لم
     * تُسمَّ بقرار المالك (`ARollbackReturnsTheCodeAndNeverTheDatabaseTest` يشغّل السكربت على كلّ سطر).
     */
    public function test_a_code_rollback_past_the_invoice_stock_migration_is_barred(): void
    {
        $migration = '2027_01_04_090000_an_invoice_takes_its_goods_off_the_shelf_once';
        $this->assertMatchesRegularExpression('/^'.$migration.' \S.*#323/m', (string) file_get_contents(base_path('deploy/rollback-barriers.txt')));
        $this->assertFileExists(base_path('database/migrations/'.$migration.'.php'));
        $this->assertTrue(Schema::hasColumn('inventory_movements', 'source_type'));
    }
}
