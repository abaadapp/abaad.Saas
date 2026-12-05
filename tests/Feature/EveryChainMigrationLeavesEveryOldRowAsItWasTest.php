<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * كلُّ هجرةٍ من سلسلة البوتيكات تترك كلَّ صفٍّ قديمٍ كما كان — بايتًا ببايت، واحدةً بعد واحدة.
 *
 * ═══ لماذا ═══
 *
 * نسخةٌ سابقة من `2026_12_21_090000` وسّعت `boutique_returns.quantity` من صحيحٍ إلى عشريّ:
 * القيمةُ نفسُها، لكنّ PostgreSQL أعاد كتابة الجدول كلِّه وصارت 2 «2.000»، وأرخت `order_id`.
 * وشرطُ المالك: لا تُعدَّل بياناتٌ تاريخيّة، ولا يُسمح إلّا بإضافة بنيةٍ جديدة معتمدة.
 *
 * ═══ كيف ═══
 *
 * تُبنى قاعدةٌ جديدة بهجرات main وحدها (ما خلا نافذة السلسلة `WINDOW`)، وتُملأ كلُّ جداول البوتيكات وكلُّ جدولٍ تمسّه
 * السلسلةُ بصفوفٍ اصطناعيّة — صفٌّ ممتلئٌ في كلّ عمود، وصفٌّ فيه الإلزاميُّ وحده — ومعها ما
 * تشير إليه مفاتيحُها. ثمّ تُرفع الهجراتُ واحدةً واحدة بترتيب الدمج، وقبل كلٍّ وبعدها:
 *
 * - كلُّ عمودٍ قديم: نوعُه وقيدُه وقيمتُه الافتراضيّة كما كانت.
 * - كلُّ فهرسٍ قديم كما كان.
 * - كلُّ صفٍّ قديم: كلُّ عمودٍ قديمٍ فيه بنوعه وقيمته حرفًا (`typeof`+`quote` في SQLite،
 *   و`pg_typeof`+`%L` في PostgreSQL) — فـ2 و2.000 مختلفان.
 * - لا صفَّ جديدًا في جدولٍ قديم، ولا صفَّ في جدولٍ وُلد للتوّ.
 * - العمودُ الجديد على الصفّ القديم فارغٌ أو قيمتُه الافتراضيّة — لا غير.
 *
 * وما وُلد في خطوةٍ يُملأ قبل التي بعدها: في النشر التدريجيّ تكون في جداول #271 صفوفٌ يوم
 * تصل هجرةُ #278، فلا يُرخى قيدُ عمودٍ فيه صفوف.
 */
class EveryChainMigrationLeavesEveryOldRowAsItWasTest extends TestCase
{
    use RefreshDatabase;

    /** نافذةُ السلسلة: 12_20 إلى 12_24. و12_25 محجوزة، وما بعدها لطلبٍ آخر يحرس نفسَه */
    private const WINDOW = '2026_12_2[0-4]_*.php';

    private const PROBE = 'chain_probe';

    /** مفتاحُ الدوالّ والقوادح في البصمة — ليس جدولًا */
    private const ROUTINES = '~routines';

    /** @var array<string, list<array<string, mixed>>> أوّلُ صفّين في كلّ جدولٍ مُلئ */
    private array $rows = [];

    /** @var array<string, true> جداولُ مُلئت بصفّيها — لا بصفٍّ أمٍّ لجدولٍ آخر */
    private array $filled = [];

    private int $n = 0;

    public function test_each_chain_migration_in_merge_order_leaves_every_old_row_column_and_index_as_it_was(): void
    {
        $files = $this->chain();
        $this->assertNotEmpty($files, 'لا هجرةَ في نافذة السلسلة');

        // قاعدةٌ جديدة بشكل main من هجراته وحدها — لا تثق بـ`down()` هجرةٍ قد لا تُرجع ما غيّرته
        $this->onFreshDatabase(function () use ($files) {
            // وما بعد النافذة (12_25 فصاعدًا) لطلباتٍ أخرى تحرس نفسَها وقد تعتمد على جداول النافذة (كمرجع الاتفاق على بند الفاتورة):
            // لا تدخل القاعدةَ القبليّة، وإلّا عملت قبل جداولها
            $base = array_filter(
                array_diff(glob(database_path('migrations/*.php')) ?: [], $files),
                fn ($f) => strcmp(basename($f), '2026_12_25') < 0,
            );
            $this->migrate(array_values($base));

            $targets = $this->targets($files);
            foreach ($targets as $table) {
                $this->fill($table);
            }
            // ولا جدولَ مستهدفٌ بلا صفوف: مقارنةُ جدولٍ فارغٍ لا تثبت شيئًا
            $this->assertContains('boutique_returns', $targets);
            foreach ($targets as $table) {
                $this->assertGreaterThanOrEqual(2, DB::table($table)->count(), $table.' لم يُملأ');
            }

            foreach ($files as $file) {
                $name = basename($file, '.php');
                $before = $this->snapshot();

                $this->migrate([$file]);

                $after = $this->snapshot();
                $this->assertSame([], $this->differences($before, $after), $name.' غيّر ما كان قبلها');

                $born = array_values(array_diff(array_keys($after), array_keys($before), [self::ROUTINES]));
                foreach ($born as $table) {
                    $this->assertSame(0, DB::table($table)->count(), $name.' كتب صفوفًا في '.$table.' يوم وُلد');
                }

                // وما وُلد أو زاد عمودًا يُملأ الآن: هو «قديم» عند الهجرة التالية
                $grown = array_keys(array_filter($after, fn ($t, $k) => isset($before[$k]) && array_keys($t['columns']) !== array_keys($before[$k]['columns']), ARRAY_FILTER_USE_BOTH));
                foreach ([...$born, ...$grown] as $table) {
                    $this->fill($table, true);
                }
            }
        });
    }

    public function test_the_comparison_sees_a_widened_column_a_relaxed_constraint_and_a_rewritten_value(): void
    {
        $this->fill('boutique_returns');
        $before = $this->snapshot();

        DB::table('boutique_returns')->where('id', $this->rows['boutique_returns'][0]['id'])->update(['reason' => 'غُيّر']);
        $this->assertNotSame([], $this->differences($before, $this->snapshot()), 'تعديلُ قيمةٍ في صفٍّ قديم لا يمرّ');

        DB::table('boutique_returns')->where('id', $this->rows['boutique_returns'][0]['id'])->update(['reason' => $this->rows['boutique_returns'][0]['reason']]);
        $this->assertSame([], $this->differences($before, $this->snapshot()));

        Schema::table('boutique_returns', fn ($t) => $t->decimal('quantity', 12, 3)->change());
        $widened = $this->differences($before, $this->snapshot());
        $this->assertNotSame([], array_filter($widened, fn ($d) => str_contains($d, 'boutique_returns.quantity')), 'توسيعُ عمودٍ قديم لا يمرّ');

        Schema::table('boutique_returns', fn ($t) => $t->unsignedInteger('quantity')->change());
        Schema::table('boutique_returns', fn ($t) => $t->unsignedBigInteger('order_id')->nullable()->change());
        $relaxed = $this->differences($before, $this->snapshot());
        $this->assertNotSame([], array_filter($relaxed, fn ($d) => str_contains($d, 'boutique_returns.order_id')), 'إرخاءُ قيدِ عمودٍ قديم لا يمرّ');
    }

    /* ═══════════ السلسلة ═══════════ */

    /** @return list<string> */
    private function chain(): array
    {
        $files = glob(database_path('migrations/'.self::WINDOW)) ?: [];
        sort($files);

        return $files;
    }

    /**
     * جداولُ القاعدة الجديدة وحدها — وفي PostgreSQL يعدّ Laravel كلَّ المخطّطات إن لم يُسمَّ مخطّط.
     *
     * @return list<string>
     */
    private function tables(): array
    {
        return Schema::getTableListing(DB::getDriverName() === 'pgsql' ? (string) DB::scalar('select current_schema()') : null, schemaQualified: false);
    }

    /** @param  list<string>  $files */
    private function migrate(array $files): void
    {
        $this->assertSame(0, Artisan::call('migrate', ['--database' => self::PROBE, '--path' => $files, '--realpath' => true, '--force' => true]), Artisan::output());
    }

    /**
     * اتّصالٌ جديد بقاعدةٍ فارغة: ذاكرةٌ في SQLite، ومخطّطٌ مؤقّتٌ في PostgreSQL يُحذف بعدها.
     * ويصير الاتّصالَ الافتراضيّ ما دام الاختبار — فالهجراتُ وكلُّ ما هنا يقرآن منه.
     */
    private function onFreshDatabase(callable $run): void
    {
        $default = config('database.default');
        $base = config('database.connections.'.$default);
        $pg = ($base['driver'] ?? null) === 'pgsql';
        $schema = 'chain_probe_'.getmypid().'_'.random_int(1000, 9999);

        config(['database.connections.'.self::PROBE => $pg
            ? ['search_path' => $schema] + $base
            : ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '', 'foreign_key_constraints' => true]]);
        DB::purge(self::PROBE);

        if ($pg) {
            DB::connection(self::PROBE)->statement('create schema "'.$schema.'"');
        }

        try {
            DB::setDefaultConnection(self::PROBE);
            $run();
        } finally {
            DB::setDefaultConnection($default);
            if ($pg) {
                DB::connection(self::PROBE)->statement('drop schema "'.$schema.'" cascade');
            }
            DB::purge(self::PROBE);
        }
    }

    /**
     * جداولُ البوتيكات في main، وكلُّ جدولٍ قديمٍ تعدّله هجرةٌ من السلسلة أو تضع عليه قادحًا.
     *
     * @param  list<string>  $files
     * @return list<string>
     */
    private function targets(array $files): array
    {
        $tables = array_filter($this->tables(), fn ($t) => str_starts_with($t, 'boutique_'));

        foreach ($files as $file) {
            preg_match_all("/Schema::table\\('([a-z_]+)'|\\bON ([a-z_]+) FOR EACH ROW|\\bON \\{?\\\$?([a-z_]+)\\}? FOR EACH/", (string) file_get_contents($file), $m);
            foreach ([...$m[1], ...$m[2], ...$m[3]] as $t) {
                if ($t !== '' && $t !== 'table' && Schema::hasTable($t)) {
                    $tables[] = $t;
                }
            }
        }

        $tables = array_values(array_unique($tables));
        sort($tables);

        return $tables;
    }

    /* ═══════════ الصفوف الاصطناعيّة ═══════════ */

    /**
     * صفّان: كلُّ عمودٍ فيه قيمة، ثمّ الإلزاميُّ وحده (فالفارغُ والافتراضيُّ قديمان أيضًا).
     * ومع `$again` صفّان آخران بأعمدة الساعة — لجدولٍ زاد عمودًا.
     */
    private function fill(string $table, bool $again = false): void
    {
        if (isset($this->filled[$table]) && ! $again) {
            return;
        }
        $this->filled[$table] = true;

        foreach ([true, false] as $full) {
            $row = $this->row($table, $full);
            $id = DB::table($table)->insertGetId($row);
            $this->rows[$table][] = ['id' => $id] + $row;
        }
    }

    /** @return array<string, mixed> */
    private function row(string $table, bool $full): array
    {
        $fks = [];
        foreach (Schema::getForeignKeys($table) as $fk) {
            $fks[$fk['columns'][0]] = $fk;
        }
        $unique = collect(Schema::getIndexes($table))->where('unique', true)->pluck('columns')->flatten()->unique()->all();

        $row = [];
        foreach (Schema::getColumns($table) as $col) {
            if ($col['auto_increment'] || ($col['generation'] ?? null) !== null) {
                continue;
            }
            $required = ! $col['nullable'] && $col['default'] === null;
            if (! $full && ! $required) {
                continue;
            }

            $fk = $fks[$col['name']] ?? null;
            if ($fk !== null && $fk['foreign_table'] === $table) {
                // مرجعٌ إلى الجدول نفسِه: فارغٌ إن جاز، وإلّا أوّلُ صفّ
                $row[$col['name']] = $col['nullable'] ? null : ($this->rows[$table][0]['id'] ?? 1);

                continue;
            }

            $row[$col['name']] = $fk !== null
                ? $this->parent($fk['foreign_table'], $fk['foreign_columns'][0], in_array($col['name'], $unique, true))
                : $this->value($col, in_array($col['name'], $unique, true));
        }

        return $row;
    }

    /** قيمةُ عمودٍ في الجدول الأمّ — صفٌّ جديدٌ لكلّ ابنٍ إن كان المفتاحُ فريدًا */
    private function parent(string $table, string $column, bool $fresh): mixed
    {
        if ($fresh || ! isset($this->rows[$table])) {
            $row = $this->row($table, true);
            $id = DB::table($table)->insertGetId($row);
            $this->rows[$table][] = ['id' => $id] + $row;

            return $column === 'id' ? $id : $row[$column];
        }

        return $this->rows[$table][0][$column];
    }

    /** @param  array<string, mixed>  $col */
    private function value(array $col, bool $unique): mixed
    {
        $n = ++$this->n;
        $type = strtolower((string) $col['type']);
        $name = strtolower((string) $col['type_name']);

        return match (true) {
            in_array($name, ['bool', 'boolean'], true) || str_starts_with($type, 'tinyint(1)') => true,
            in_array($name, ['int2', 'smallint'], true) => 100 + $n % 20000,
            in_array($name, ['int', 'int4', 'int8', 'integer', 'bigint', 'tinyint', 'mediumint'], true) => 1000 + $n,
            in_array($name, ['numeric', 'decimal'], true) => $this->decimal($type),
            in_array($name, ['float4', 'float8', 'real', 'double', 'float'], true) => 1.25,
            $name === 'date' => '2027-01-'.sprintf('%02d', 1 + $n % 28),
            str_starts_with($name, 'timestamp') || $name === 'datetime' => '2027-01-10 10:'.sprintf('%02d:%02d', intdiv($n, 60) % 60, $n % 60),
            str_starts_with($name, 'time') => '10:00:00',
            in_array($name, ['json', 'jsonb'], true) => '{"k":'.$n.'}',
            $name === 'uuid' => (string) Str::uuid(),
            default => $this->text($type, $n, in_array($name, ['bpchar', 'char', 'character'], true)),
        };
    }

    private function decimal(string $type): string
    {
        $scale = preg_match('/\((\d+),\s*(\d+)\)/', $type, $m) ? (int) $m[2] : 2;

        return $scale > 0 ? '1.'.str_pad('5', $scale, '0') : '2';
    }

    private function text(string $type, int $n, bool $fixed): string
    {
        $length = preg_match('/\((\d+)\)/', $type, $m) ? (int) $m[1] : 64;

        // `char(n)` يُحشى — فالقيمةُ بطولها كي يبقى ما يُقرأ هو ما كُتب
        return $fixed
            ? str_pad(substr(base_convert((string) $n, 10, 36), 0, $length), $length, 'x')
            : mb_substr('ق'.base_convert((string) $n, 10, 36).'-قديم', 0, $length);
    }

    /* ═══════════ البصمة ═══════════ */

    /** @return array<string, array{columns: array<string, string>, indexes: list<string>, rows: array<string, string>}> */
    private function snapshot(): array
    {
        $pg = DB::getDriverName() === 'pgsql';
        $out = [];

        foreach ($this->tables() as $table) {
            if ($table === 'migrations') {
                continue;
            }

            $columns = [];
            foreach (Schema::getColumns($table) as $c) {
                $columns[$c['name']] = $c['type'].'|'.($c['nullable'] ? 'null' : 'not null').'|'.($c['default'] ?? '∅').'|'.($c['collation'] ?? '');
            }
            $indexes = collect(Schema::getIndexes($table))
                ->map(fn ($i) => $i['name'].'('.implode(',', $i['columns']).')'.($i['unique'] ? ' unique' : '').($i['primary'] ? ' primary' : ''))
                ->sort()->values()->all();

            $out[$table] = ['columns' => $columns, 'indexes' => $indexes, 'rows' => $this->rowsOf($table, array_keys($columns), $pg)];
        }

        // والدوالُّ والقوادحُ كذلك: ما أنشأته خطوةٌ لا تستبدله خطوةٌ بعدها — قائمٌ في الإنتاج يومَها
        $out[self::ROUTINES] = ['columns' => [], 'indexes' => [], 'rows' => $this->routines($pg)];

        return $out;
    }

    /** @return array<string, string> كلُّ دالّةٍ وقادحٍ بتعريفه نصًّا */
    private function routines(bool $pg): array
    {
        $out = [];
        if ($pg) {
            foreach (DB::select("select p.proname as name, pg_get_functiondef(p.oid) as def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = current_schema() and p.prokind = 'f'") as $r) {
                $out['function:'.$r->name] = (string) $r->def;
            }
            foreach (DB::select('select t.tgname as name, pg_get_triggerdef(t.oid) as def from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = current_schema() and not t.tgisinternal') as $r) {
                $out['trigger:'.$r->name] = (string) $r->def;
            }
        } else {
            foreach (DB::select("select name, sql from sqlite_master where type = 'trigger'") as $r) {
                $out['trigger:'.$r->name] = (string) $r->sql;
            }
        }
        ksort($out);

        return $out;
    }

    /**
     * كلُّ صفٍّ بأعمدته المعطاة، بنوعه وقيمته حرفًا — مفتاحُه رقمُه إن كان له رقم.
     *
     * @param  list<string>  $columns
     * @return array<string, string>
     */
    private function rowsOf(string $table, array $columns, bool $pg): array
    {
        $q = fn ($c) => '"'.str_replace('"', '""', $c).'"';
        $cell = $pg
            ? fn ($c) => "format('%s:%L', pg_typeof({$q($c)}), {$q($c)})"
            : fn ($c) => "typeof({$q($c)}) || ':' || quote({$q($c)})";
        $glue = $pg ? " || '¦' || " : " || '¦' || ";
        $hasId = in_array('id', $columns, true);

        $sql = 'select '.($hasId ? $q('id').' as k, ' : '').implode($glue, array_map($cell, $columns)).' as v from '.$q($table);
        $out = [];
        foreach (DB::select($sql) as $i => $r) {
            $out[$hasId ? 'id:'.$r->k : 'row:'.$r->v] = $r->v;
        }
        ksort($out);

        return $out;
    }

    /**
     * ما تغيّر في القديم — والمسموحُ وحده: جدولٌ جديد، وعمودٌ جديدٌ فارغٌ أو بقيمته الافتراضيّة،
     * وفهرسٌ جديد.
     *
     * @return list<string>
     */
    private function differences(array $before, array $after): array
    {
        $out = [];

        foreach ($before as $table => $was) {
            if (! isset($after[$table])) {
                $out[] = "{$table}: حُذف الجدول";

                continue;
            }
            $now = $after[$table];

            foreach ($was['columns'] as $column => $definition) {
                $is = $now['columns'][$column] ?? 'حُذف';
                if ($is !== $definition) {
                    $out[] = "{$table}.{$column}: {$definition} ← {$is}";
                }
            }
            foreach (array_diff($was['indexes'], $now['indexes']) as $index) {
                $out[] = "{$table}: الفهرس {$index} تغيّر أو حُذف";
            }

            if ($table === self::ROUTINES) {
                foreach ($was['rows'] as $k => $def) {
                    if (($now['rows'][$k] ?? null) !== $def) {
                        $out[] = "{$k}: ".(isset($now['rows'][$k]) ? 'استُبدل تعريفُه' : 'حُذف');
                    }
                }

                continue;
            }

            // الصفوفُ القديمة بأعمدتها القديمة وحدها — والجديدةُ تُسأل بعدها
            $old = array_keys($was['columns']);
            $rows = $old === array_keys($now['columns']) ? $now['rows'] : $this->rowsOf($table, $old, DB::getDriverName() === 'pgsql');
            if ($rows !== $was['rows']) {
                foreach (array_unique([...array_keys($was['rows']), ...array_keys($rows)]) as $k) {
                    if (($rows[$k] ?? null) !== ($was['rows'][$k] ?? null)) {
                        $out[] = "{$table} {$k}: ".($was['rows'][$k] ?? 'لم يكن').' ← '.($rows[$k] ?? 'حُذف');
                    }
                }
            }

            foreach (array_diff(array_keys($now['columns']), $old) as $column) {
                $out = [...$out, ...$this->newColumnOnOldRows($table, $column, count($was['rows']))];
            }
        }

        return $out;
    }

    /** @return list<string> */
    private function newColumnOnOldRows(string $table, string $column, int $oldRows): array
    {
        if ($oldRows === 0) {
            return [];
        }

        $col = collect(Schema::getColumns($table))->firstWhere('name', $column);
        $q = '"'.$column.'"';
        $where = $col['default'] === null ? "{$q} is not null" : "not ({$q} is null or {$q} = ({$col['default']}))";
        $bad = (int) DB::scalar("select count(*) from \"{$table}\" where {$where}");

        return $bad === 0 ? [] : ["{$table}.{$column}: عمودٌ جديد كُتب في {$bad} صفٍّ قديم"];
    }
}
