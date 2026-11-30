<?php

namespace Tests\Feature;

use App\Models\Business;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\TestCase;

/**
 * ‏هجرةُ سجلّ البند المُزال جدولان جديدان وحدهما — ولا يُرجَع عنها فوق شاهد.
 *
 * `up()` لا يمسّ جدولًا قائمًا: كلُّ صفٍّ في كلّ جدولٍ قائم وكلُّ عمودٍ ونوعِه كما كان.
 * و`down()` يرفض قبل أن يُمسّ شيء ما دام في أيٍّ من الجدولين صفّ — هو الشاهدُ الوحيد
 * على ما أُزيل — ويُسقطهما وحدهما حين يكونان فارغين.
 */
class TheRemovedLineMigrationOnlyAddsTest extends TestCase
{
    use RefreshDatabase;

    private const FILE = '2026_12_27_090000_a_removed_sale_line_keeps_its_record.php';

    private const NEW = ['order_line_removals', 'order_line_removal_links'];

    private function migration(): object
    {
        return require database_path('migrations/'.self::FILE);
    }

    /** ‏كلُّ جدولٍ قائم: شكلُه وكلُّ صفوفه كما خزّنتها القاعدة */
    private function everythingElse(): array
    {
        $out = [];
        foreach (Schema::getTables() as $t) {
            $table = $t['name'];
            if (in_array($table, self::NEW, true) || str_starts_with($table, 'sqlite_')) {
                continue;
            }
            $columns = array_map(fn ($c) => [$c['name'], $c['type'], $c['nullable'], $c['default']], Schema::getColumns($table));
            $rows = DB::table($table)->get()->map(fn ($r) => json_encode((array) $r))->sort()->values()->all();
            $out[$table] = [$columns, Schema::getIndexes($table), Schema::getForeignKeys($table), $rows];
        }
        ksort($out);

        return $out;
    }

    private function seedOldRows(): Business
    {
        $shop = Business::create(['name' => 'متجر قديم', 'type' => 'عام', 'status' => 'نشط']);
        $order = DB::table('orders')->insertGetId(['business_id' => $shop->id, 'number' => 'INV-OLD-1', 'customer_name' => 'عميل نقدي', 'total' => 12.345, 'created_at' => '2026-11-01 10:00:00', 'updated_at' => '2026-11-01 10:00:00']);
        $item = DB::table('order_items')->insertGetId(['order_id' => $order, 'name' => 'وردة', 'price' => 4.115, 'quantity' => 3, 'total' => 12.345, 'created_at' => '2026-11-01 10:00:00', 'updated_at' => '2026-11-01 10:00:00']);
        DB::table('order_item_addons')->insert(['order_item_id' => $item, 'name' => 'شريط', 'unit_price' => 0.5, 'quantity' => 1, 'total' => 0.5, 'created_at' => '2026-11-01 10:00:00', 'updated_at' => '2026-11-01 10:00:00']);
        DB::table('order_edits')->insert(['business_id' => $shop->id, 'order_id' => $order, 'order_item_id' => $item, 'subject' => 'وردة', 'qty_before' => 4, 'qty_after' => 3, 'order_total_before' => 16.46, 'order_total_after' => 12.345, 'reason' => 'قديم', 'created_at' => '2026-11-01 11:00:00', 'updated_at' => '2026-11-01 11:00:00']);

        return $shop;
    }

    public function test_up_adds_two_new_tables_and_changes_nothing_that_exists(): void
    {
        $this->migration()->down();
        foreach (self::NEW as $table) {
            $this->assertFalse(Schema::hasTable($table));
        }
        $this->seedOldRows();
        $before = $this->everythingElse();

        $this->migration()->up();

        foreach (self::NEW as $table) {
            $this->assertTrue(Schema::hasTable($table));
            $this->assertSame(0, DB::table($table)->count(), "{$table}: هجرةٌ تملأ ماضيًا");
        }
        $this->assertEquals($before, $this->everythingElse(), 'هجرةُ السجلّ غيّرت جدولًا قائمًا أو صفًّا قديمًا');
    }

    /** @return array<string, array{0: string}> */
    public static function evidence(): array
    {
        return ['سجلٌّ وحده' => ['removal'], 'رابطٌ وسجلُّه' => ['link']];
    }

    #[DataProvider('evidence')]
    public function test_down_is_refused_while_a_record_exists_and_changes_nothing(string $what): void
    {
        $shop = $this->seedOldRows();
        $order = (int) DB::table('orders')->where('business_id', $shop->id)->value('id');
        $removal = DB::table('order_line_removals')->insertGetId([
            'business_id' => $shop->id, 'order_id' => $order, 'kind' => 'line', 'removed_table' => 'order_items',
            'removed_id' => 424242, 'snapshot' => '{}', 'created_at' => now(), 'updated_at' => now(),
        ]);
        if ($what === 'link') {
            DB::table('order_line_removal_links')->insert(['order_line_removal_id' => $removal, 'table_name' => 'reviews', 'column_name' => 'order_item_id', 'row_id' => 7]);
        }
        $before = $this->everythingElse();
        $records = [DB::table('order_line_removals')->get()->all(), DB::table('order_line_removal_links')->get()->all()];

        try {
            $this->migration()->down();
            $this->fail('رُجع عن الهجرة فوق سجلّ');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('refusing to drop', $e->getMessage());
        }

        foreach (self::NEW as $table) {
            $this->assertTrue(Schema::hasTable($table));
        }
        $this->assertEquals($records, [DB::table('order_line_removals')->get()->all(), DB::table('order_line_removal_links')->get()->all()]);
        $this->assertEquals($before, $this->everythingElse());
    }

    public function test_down_with_no_record_drops_only_its_two_tables(): void
    {
        $this->seedOldRows();
        $before = $this->everythingElse();

        $this->migration()->down();

        foreach (self::NEW as $table) {
            $this->assertFalse(Schema::hasTable($table));
        }
        $this->assertEquals($before, $this->everythingElse());
        $this->migration()->up();
    }
}
