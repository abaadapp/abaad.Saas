<?php

namespace Tests\Feature;

use App\Support\OrderLineRemovals;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * ‏كلُّ ما يشير إلى بند بيعةٍ أو إضافته مسجَّلٌ في `OrderLineRemovals::POINTERS` — من المخطّط نفسه.
 *
 * السجلُّ يحفظ ما يُمحى مع البند بالتتابع صفوفًا كاملة، ورقمَ كلِّ صفٍّ يُفرَّغ ربطُه
 * أو يبقى رقمًا معلَّقًا. فجدولٌ جديد يشير إلى `order_items` ولا يُسجَّل هنا يضيع
 * ما فيه عند الإزالة بصمت — كما كان يضيع كلُّه قبل السجلّ. فيسقط هذا الاختبار يومَ
 * يُضاف، ويُطلب تسجيلُه: `cascade` إن كان يُمحى معه، و`links` إن كان يبقى.
 */
class EveryPointerToARemovedSaleLineIsRecordedTest extends TestCase
{
    use RefreshDatabase;

    /** أعمدةٌ تُسمّي البندَ أو إضافتَه بلا قيدٍ معلَن */
    private const NAMED = [
        'order_item_id' => 'order_items',
        'order_item_addon_id' => 'order_item_addons',
    ];

    /** @return array<string, array<string, array{0: string, 1: string}>> [الهدف => [الجدول => [العمود, cascade|links]]] */
    private function fromSchema(): array
    {
        $found = [];

        foreach (Schema::getTables() as $t) {
            $table = $t['name'];

            foreach (Schema::getForeignKeys($table) as $fk) {
                $target = $fk['foreign_table'];
                if (! isset(OrderLineRemovals::POINTERS[$target]) || count($fk['columns']) !== 1) {
                    continue;
                }
                $mode = strtolower((string) $fk['on_delete']) === 'cascade' ? 'cascade' : 'links';
                $found[$target][$table] = [$fk['columns'][0], $mode];
            }

            foreach (Schema::getColumnListing($table) as $column) {
                $target = self::NAMED[$column] ?? null;
                if ($target === null || $table === $target || isset($found[$target][$table])) {
                    continue;
                }
                $found[$target][$table] = [$column, 'links'];
            }
        }

        return $found;
    }

    public function test_every_foreign_key_and_named_column_into_a_sale_line_is_recorded_the_way_it_is_deleted(): void
    {
        $missing = [];

        foreach ($this->fromSchema() as $target => $tables) {
            foreach ($tables as $table => [$column, $mode]) {
                $listed = OrderLineRemovals::POINTERS[$target][$mode][$table] ?? null;
                if ($listed !== $column) {
                    $missing[] = "{$table}.{$column} → {$target} ({$mode})";
                }
            }
        }

        $this->assertSame([], $missing, "يشير إلى بند بيعةٍ ولا يحفظه سجلُّ الإزالة — سجِّله في OrderLineRemovals::POINTERS:\n".implode("\n", $missing));
    }

    public function test_every_recorded_pointer_still_exists_in_the_schema(): void
    {
        $schema = $this->fromSchema();
        $stale = [];

        foreach (OrderLineRemovals::POINTERS as $target => $modes) {
            foreach ($modes as $mode => $tables) {
                foreach ($tables as $table => $column) {
                    if (($schema[$target][$table] ?? null) !== [$column, $mode]) {
                        $stale[] = "{$table}.{$column} → {$target} ({$mode})";
                    }
                }
            }
        }

        $this->assertSame([], $stale, "مسجَّلٌ في POINTERS على غير ما في المخطّط:\n".implode("\n", $stale));
    }
}
