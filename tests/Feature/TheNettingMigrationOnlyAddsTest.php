<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Tests\TestCase;

/**
 * هجرةُ الإرجاع بإشعار تُضيف ولا تُبدّل — قرارُ المالك: كلُّ جدولٍ وصفٍّ وعمودٍ قائمٍ يبقى كما هو.
 *
 * يُرجَع بها إلى ما قبلها، وتُزرع صفوفٌ في كلّ جدولٍ قائمٍ تمسّه (`boutique_returns`) وفي الجداول
 * التي يشير إليها، ويُلتقط كلُّ عمودٍ من كلّ صفّ (`SELECT *`) وتعريفُ كلّ عمودٍ في كلّ جدول. ثمّ
 * تُشغَّل: كلُّ قديمٍ حرفًا بحرف، والعمودُ الجديدُ فارغ، والجدولُ الجديدُ وحده جديد. ثمّ يُرجَع
 * عنها وجدولُها فارغ فيعود المخطّطُ كما كان — ولا يُرجَع عنها وفيه صفّ.
 */
class TheNettingMigrationOnlyAddsTest extends TestCase
{
    use RefreshDatabase;

    private const FILE = '2026_12_26_090000_a_boutique_return_names_its_credit_note.php';

    private function migration(): object
    {
        return require database_path('migrations/'.self::FILE);
    }

    /** تعريفُ كلّ عمودٍ في كلّ جدول — الاسمُ والنوعُ والفراغُ والأصلُ */
    private function schema(): array
    {
        $out = [];
        foreach (Schema::getTableListing(schemaQualified: false) as $table) {
            $out[$table] = collect(Schema::getColumns($table))
                ->map(fn ($c) => [$c['name'], $c['type'], $c['nullable'], $c['default']])->values()->all();
        }
        ksort($out);

        return $out;
    }

    private function rows(string $table): array
    {
        return DB::table($table)->orderBy('id')->get()->map(fn ($r) => (array) $r)->all();
    }

    /** صفٌّ بقيمةٍ في كلّ عمود — لا فراغَ يُخفي عمودًا تبدّل */
    private function fill(string $table, array $given): int
    {
        $values = $given;
        // ومفتاحٌ أجنبيٌّ لم يُعطَ فارغٌ — لا رقمَ يُخمَّن لصفٍّ لم يُزرع
        $foreign = collect(Schema::getForeignKeys($table))->pluck('columns')->flatten()->all();
        foreach (Schema::getColumns($table) as $c) {
            $name = $c['name'];
            if ($name === 'id' || array_key_exists($name, $values)) {
                continue;
            }
            if (in_array($name, $foreign, true)) {
                $values[$name] = null;

                continue;
            }
            $type = strtolower((string) $c['type_name']);
            $values[$name] = match (true) {
                in_array($type, ['bool', 'boolean'], true) => true,
                str_contains($type, 'int') => 7,
                in_array($type, ['numeric', 'decimal', 'float', 'double', 'real', 'float8', 'float4'], true) => 3.125,
                $type === 'date' => '2027-01-02',
                str_contains($type, 'date') || str_contains($type, 'time') => '2027-01-02 03:04:05',
                in_array($type, ['json', 'jsonb'], true) => '{"k":1}',
                default => mb_substr('ق-'.$name, 0, 8),
            };
        }

        return (int) DB::table($table)->insertGetId($values);
    }

    public function test_every_old_row_and_column_stays_byte_identical_and_only_the_new_things_are_new(): void
    {
        $migration = $this->migration();
        $migration->down();
        $this->assertFalse(Schema::hasTable('boutique_return_nettings'));
        $this->assertFalse(Schema::hasColumn('boutique_returns', 'customer_credit_note_id'));

        // صفوفٌ في الجدول الذي تمسّه وفيما يشير إليه
        $bid = (int) DB::table('businesses')->insertGetId(['name' => 'متجر الهجرة', 'type' => 'عام', 'status' => 'نشط', 'created_at' => now(), 'updated_at' => now()]);
        $boutique = $this->fill('boutiques', ['business_id' => $bid, 'name' => 'بوتيك الهجرة']);
        $sheet = $this->fill('boutique_settlements', ['business_id' => $bid, 'boutique_id' => $boutique, 'number' => 'BQ-M-1', 'period' => '2027-01', 'expense_id' => null, 'transaction_id' => null]);
        foreach (range(1, 3) as $i) {
            // ومفتاحُ الأصل (هجرةٌ لاحقة) فارغٌ في الصفّ القديم كما هو في كلّ صفٍّ قبلها — وفريدٌ فلا تُملأ الثلاثةُ بقيمةٍ واحدة
            $this->fill('boutique_returns', ['business_id' => $bid, 'boutique_settlement_id' => $sheet, 'name' => "مرتجع {$i}", 'quantity' => $i, 'gross' => 10.005 * $i, 'amount' => 8.004 * $i]
                + (Schema::hasColumn('boutique_returns', 'origin_key') ? ['origin_key' => null] : []));
        }
        $schema = $this->schema();
        $before = ['boutique_returns' => $this->rows('boutique_returns'), 'boutique_settlements' => $this->rows('boutique_settlements'), 'boutiques' => $this->rows('boutiques'), 'businesses' => $this->rows('businesses')];
        $this->assertCount(3, $before['boutique_returns']);

        $migration->up();

        // كلُّ عمودٍ قديم في كلّ صفٍّ قديم كما كان — والعمودُ الجديدُ فارغ
        $after = $this->rows('boutique_returns');
        $this->assertSame(array_fill(0, 3, null), array_column($after, 'customer_credit_note_id'));
        $this->assertSame($before['boutique_returns'], array_map(fn (array $r) => array_diff_key($r, ['customer_credit_note_id' => true]), $after));
        foreach (['boutique_settlements', 'boutiques', 'businesses'] as $table) {
            $this->assertSame($before[$table], $this->rows($table), "تبدّل صفٌّ قائمٌ في {$table}");
        }

        // وكلُّ جدولٍ قديمٍ بأعمدته كما كانت — وفي `boutique_returns` عمودٌ زائدٌ فارغٌ وحده
        $now = $this->schema();
        $added = array_diff_key($now, $schema);
        $this->assertSame(['boutique_return_nettings'], array_keys($added));
        foreach ($schema as $table => $columns) {
            $kept = $table === 'boutique_returns'
                ? array_values(array_filter($now[$table], fn ($c) => $c[0] !== 'customer_credit_note_id'))
                : $now[$table];
            $this->assertSame($columns, $kept, "تبدّل عمودٌ قائمٌ في {$table}");
        }
        $new = collect($now['boutique_returns'])->firstWhere(0, 'customer_credit_note_id');
        $this->assertTrue($new[2], 'العمودُ الجديد لا يقبل الفراغ');

        // والجدولُ الجديد بأعمدته ودقّتها — والحالُ نصٌّ عاديّ
        $this->assertSame([
            'id', 'business_id', 'boutique_id', 'order_id', 'order_item_id', 'customer_credit_note_id', 'quantity', 'gross',
            'name', 'rate', 'unit_price', 'condition', 'status', 'boutique_settlement_id', 'created_by', 'created_at', 'updated_at',
        ], Schema::getColumnListing('boutique_return_nettings'));
        $types = collect(Schema::getColumns('boutique_return_nettings'))->keyBy('name');
        $this->assertTrue($types['boutique_settlement_id']['nullable']);
        $this->assertFalse($types['customer_credit_note_id']['nullable']);
        $this->assertStringContainsString('int', strtolower((string) $types['quantity']['type_name']));
        // والدقّةُ تُقرأ في PostgreSQL — SQLite تكتب العشريَّ «numeric» بلا منازل
        foreach (['gross' => '12,3', 'rate' => '5,2', 'unit_price' => '12,3'] as $column => $precision) {
            DB::connection()->getDriverName() === 'pgsql'
                ? $this->assertStringContainsString($precision, str_replace(' ', '', (string) $types[$column]['type']), "دقّةُ {$column}")
                : $this->assertSame('numeric', strtolower((string) $types[$column]['type_name']), "نوعُ {$column}");
        }
        $this->assertDoesNotMatchRegularExpression('/enum|check/i', (string) $types['condition']['type']);
        $indexes = collect(Schema::getIndexes('boutique_return_nettings'))->map(fn ($i) => [$i['columns'], $i['unique']])->all();
        foreach ([[['business_id', 'boutique_id'], false], [['order_item_id'], false], [['customer_credit_note_id'], false], [['boutique_settlement_id'], false],
            [['customer_credit_note_id', 'order_item_id', 'condition'], true]] as $index) {
            $this->assertContains($index, $indexes);
        }

        // والرجوعُ وجدولُه فارغ يعيد المخطّطَ كما كان
        $migration->down();
        $this->assertSame($schema, $this->schema());
        $this->assertSame($before['boutique_returns'], $this->rows('boutique_returns'));
        $migration->up();
    }

    public function test_it_is_not_undone_while_a_netting_or_a_named_note_exists(): void
    {
        $migration = $this->migration();
        $bid = (int) DB::table('businesses')->insertGetId(['name' => 'متجر الحاجز', 'type' => 'عام', 'status' => 'نشط', 'created_at' => now(), 'updated_at' => now()]);
        $row = $this->fill('boutique_return_nettings', ['business_id' => $bid, 'boutique_settlement_id' => null, 'created_by' => null, 'condition' => 'sellable', 'status' => 'netting']);

        try {
            $migration->down();
            $this->fail('سقط جدولٌ فيه قطعٌ خُصمت');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('لا يُسقط الجدول', $e->getMessage());
        }
        $this->assertTrue(Schema::hasTable('boutique_return_nettings'));
        $this->assertSame(1, DB::table('boutique_return_nettings')->where('id', $row)->count());

        DB::table('boutique_return_nettings')->delete();
        $boutique = $this->fill('boutiques', ['business_id' => $bid, 'name' => 'بوتيك الحاجز']);
        $sheet = $this->fill('boutique_settlements', ['business_id' => $bid, 'boutique_id' => $boutique, 'number' => 'BQ-M-2', 'period' => '2027-01', 'expense_id' => null, 'transaction_id' => null]);
        $this->fill('boutique_returns', ['business_id' => $bid, 'boutique_settlement_id' => $sheet, 'customer_credit_note_id' => 5]); // رقمٌ مقصود: إشعارٌ لا يُقرأ هنا، يكفي أنّه سُمّي

        try {
            $migration->down();
            $this->fail('سقط عمودٌ سمّت به مرتجعاتٌ إشعارَها');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('لا يُسقط العمود', $e->getMessage());
        }
        $this->assertTrue(Schema::hasColumn('boutique_returns', 'customer_credit_note_id'));
        $this->assertTrue(Schema::hasTable('boutique_return_nettings'));
    }
}
