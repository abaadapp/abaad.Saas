<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * ‏سجلُّ البند المُزال لا يكتبه ولا يغيّره ولا يقرؤه إلّا بابُ الإزالة نفسُه (موجز المالك X §1).
 *
 * النموذجان يرفضان التعديلَ والحذف (`ARemovedSaleLineKeepsItsRecordTest`)، لكنّ
 * الكتابةَ الجماعيّة (`::where()->update()`، `DB::table()->delete()`) لا تمرّ
 * بأحداث النموذج. فهذا الحارسُ يقرأ الكودَ نفسَه:
 *
 *   ١) **من يذكر الجدولين:** ملفّاتٌ معدودة بأسمائها — بابُ الإزالة ونموذجاه
 *      وهجرتُهما، والنسخُ والاستعادة (`TenantTables` و`RestoreIsolation`).
 *      فلا مسارَ (`routes/`) ولا متحكّمَ (`app/Http`) ولا شاشةَ (`resources/js`)
 *      ولا تقريرَ ولا تصدير يقرؤهما أو يكتبهما.
 *   ٢) **وكيف يُكتبان:** في بابها `create` وحده — لا تعديلٌ ولا حذفٌ ولا
 *      `upsert` ولا `truncate`.
 *   ٣) **والهجرة:** لا تحذف ولا تُسقط إلّا في `down()` — ويرفض `down()` نفسُه
 *      ما دام في الجدولين صفّ (`TheRemovedLineMigrationOnlyAddsTest`).
 *
 * والاستثناءُ الوحيد المسمّى: استعادةُ صاحب المتجر نسخةَ متجره تمحو صفوفَه كلَّها
 * — والسجلُّ منها — ثمّ تكتب ما في النسخة (`BackupController::restore`)، كما
 * تفعل بكلّ جدولٍ للمتجر. وهي بابُ المالك وحده، وتحرسها `RestoreIsolation`.
 */
class NothingButTheRemovalWritesARemovedLineRecordTest extends TestCase
{
    private const MIGRATION = 'database/migrations/2026_12_27_090000_a_removed_sale_line_keeps_its_record.php';

    /** من يذكر الجدولين أو نموذجيهما — ولماذا */
    private const ALLOWED = [
        'app/Support/OrderLineRemovals.php' => 'بابُ الإزالة: يلتقط ويكتب مرّةً',
        'app/Models/OrderLineRemoval.php' => 'النموذج: يرفض التعديل والحذف',
        'app/Models/OrderLineRemovalLink.php' => 'النموذج: يرفض التعديل والحذف',
        'app/Support/OrderCorrection.php' => 'أبوابُ التصحيح الثلاثة تنادي الالتقاطَ والكتابة',
        'app/Support/TenantTables.php' => 'نسخةُ المتجر واستعادتُها',
        'app/Support/RestoreIsolation.php' => 'الاستعادةُ لا تعبر إلى متجرٍ آخر',
        self::MIGRATION => 'الهجرة',
    ];

    /** @return list<string> */
    private function files(string $dir, string $ext): array
    {
        $out = [];
        $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(base_path($dir), \FilesystemIterator::SKIP_DOTS));
        foreach ($it as $file) {
            if (str_ends_with($file->getFilename(), $ext)) {
                $out[] = ltrim(str_replace(base_path(), '', $file->getPathname()), '/');
            }
        }
        sort($out);

        return $out;
    }

    private function mentions(string $code): bool
    {
        return (bool) preg_match('/order_line_removal|OrderLineRemoval/', $code);
    }

    public function test_only_the_named_files_mention_the_removed_line_record(): void
    {
        $found = [];
        foreach (['app', 'routes', 'database', 'config'] as $dir) {
            foreach ($this->files($dir, '.php') as $path) {
                if ($this->mentions((string) file_get_contents(base_path($path))) && ! isset(self::ALLOWED[$path])) {
                    $found[] = $path;
                }
            }
        }
        foreach (['.tsx', '.ts', '.jsx', '.js', '.vue'] as $ext) {
            foreach ($this->files('resources', $ext) as $path) {
                if ($this->mentions((string) file_get_contents(base_path($path)))) {
                    $found[] = $path;
                }
            }
        }
        foreach ($this->files('resources/views', '.php') as $path) {
            if ($this->mentions((string) file_get_contents(base_path($path)))) {
                $found[] = $path;
            }
        }

        $this->assertSame([], $found, "ملفٌّ يذكر سجلَّ البند المُزال خارج بابه — مسارٌ أو شاشةٌ أو تقريرٌ أو تصدير:\n".implode("\n", $found));
    }

    public function test_the_correction_doors_only_capture_and_record(): void
    {
        $code = (string) file_get_contents(base_path('app/Support/OrderCorrection.php'));
        preg_match_all('/OrderLineRemovals?(?:Link)?::(\w+)/', $code, $m);
        $used = array_values(array_unique($m[1]));
        sort($used);

        $this->assertSame(['ADDON', 'LINE', 'REPLACE', 'capture', 'record'], $used, 'بابُ التصحيح يفعل بالسجلّ غيرَ الالتقاط والكتابة');
    }

    public function test_the_record_is_written_with_create_and_never_changed_in_bulk(): void
    {
        $offenders = [];
        foreach (array_keys(self::ALLOWED) as $path) {
            if ($path === self::MIGRATION) {
                continue;
            }
            $code = (string) file_get_contents(base_path($path));
            // ‏كتابةٌ جماعيّة لا تمرّ بأحداث النموذج — على النموذجين أو على الجدولين باسميهما
            $patterns = [
                '/OrderLineRemoval(?:Link)?::[^;]*->(update|delete|forceDelete|increment|decrement|upsert|truncate)\s*\(/s',
                '/OrderLineRemoval(?:Link)?::(update|destroy|upsert|truncate|query\(\)->(?:update|delete)|updateOrCreate|updateOrInsert|firstOrCreate)\s*\(/',
                "/DB::table\\(\\s*'order_line_removal(?:_links|s)'\\s*\\)[^;]*->(update|delete|insert|upsert|truncate|updateOrInsert)\\s*\\(/s",
                '/\$(removal|link)->(update|delete|save|forceDelete|increment|decrement|fill)\s*\(/',
            ];
            foreach ($patterns as $p) {
                if (preg_match($p, $code, $hit)) {
                    $offenders[] = "{$path}: {$hit[0]}";
                }
            }
        }

        $this->assertSame([], $offenders, "السجلُّ يُعدَّل أو يُحذف أو يُكتب جماعيًّا:\n".implode("\n", $offenders));

        $door = (string) file_get_contents(base_path('app/Support/OrderLineRemovals.php'));
        $this->assertSame(1, preg_match_all('/OrderLineRemoval::create\(/', $door), 'السجلُّ يُكتب بغير create واحد');
        $this->assertSame(1, preg_match_all('/OrderLineRemovalLink::create\(/', $door), 'روابطُه تُكتب بغير create واحد');
    }

    public function test_the_models_refuse_every_change_and_delete(): void
    {
        foreach (['app/Models/OrderLineRemoval.php', 'app/Models/OrderLineRemovalLink.php'] as $path) {
            $code = (string) file_get_contents(base_path($path));
            foreach (['updating', 'deleting'] as $event) {
                $this->assertMatchesRegularExpression('/static::'.$event.'\(function \(\) \{\s*throw new RuntimeException/', $code, "{$path}: لا يرفض {$event}");
            }
        }
    }

    public function test_the_migration_drops_only_in_its_refusing_down(): void
    {
        $code = (string) file_get_contents(base_path(self::MIGRATION));
        $up = substr($code, strpos($code, 'public function up()'), strpos($code, 'public function down()') - strpos($code, 'public function up()'));
        $down = substr($code, strpos($code, 'public function down()'));

        $this->assertDoesNotMatchRegularExpression('/->(drop\w*|delete|truncate|update|change|rename\w*)\(|Schema::(drop\w*|rename)\(|DB::(statement|delete|update|unprepared)\(/', $up, 'الهجرةُ تحذف أو تُعدّل في up()');
        $this->assertLessThan(strpos($down, 'dropIfExists'), strpos($down, 'throw new RuntimeException'), 'down() يُسقط قبل أن يرفض');
    }
}
