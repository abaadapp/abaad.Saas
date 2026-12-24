<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use App\Support\Sheet;
use App\Support\SheetRefused;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Reader\Html;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * خليّةٌ في ملفّ استيرادٍ مثل `=x!A:A` كانت تُدوّر محرّكَ الحساب حتى ينتهي وقتُ
 * PHP، و`=A2&A2` تستنزف الذاكرة — من أيّ مستخدمٍ يملك الاستيراد.
 *
 * فالاستيرادُ يقرأ بياناتٍ: لا صيغةَ تُحسب أبدًا، وللملفّ سقفٌ.
 */
class AnImportedFileIsReadAsDataNeverRunTest extends TestCase
{
    use RefreshDatabase;

    /** @var list<string> */
    private array $tmp = [];

    protected function tearDown(): void
    {
        foreach ($this->tmp as $f) {
            @unlink($f);
        }

        parent::tearDown();
    }

    private function path(string $ext): string
    {
        return $this->tmp[] = sys_get_temp_dir().'/imp-'.bin2hex(random_bytes(6)).'.'.$ext;
    }

    /** @param array<string, array{0: mixed, 1: string}> $cells */
    private function xlsx(array $cells, bool $precalc = false): string
    {
        $book = new Spreadsheet;
        $sheet = $book->getActiveSheet();
        foreach ($cells as $at => [$v, $t]) {
            $sheet->setCellValueExplicit($at, $v, $t);
        }
        $path = $this->path('xlsx');
        $w = new Xlsx($book);
        $w->setPreCalculateFormulas($precalc);
        $w->save($path);

        return $path;
    }

    private function hang(): string
    {
        return $this->xlsx([
            'A1' => ['الاسم', DataType::TYPE_STRING], 'B1' => ['الهاتف', DataType::TYPE_STRING],
            'A2' => ['=x!A:A', DataType::TYPE_FORMULA], 'B2' => ['91234567', DataType::TYPE_STRING],
        ]);
    }

    private function memory(): string
    {
        return $this->xlsx([
            'A1' => ['الاسم', DataType::TYPE_STRING], 'B1' => ['الهاتف', DataType::TYPE_STRING],
            'A2' => ['=A2&A2&A2', DataType::TYPE_FORMULA], 'B2' => ['91234567', DataType::TYPE_STRING],
        ]);
    }

    private function csv(): string
    {
        $path = $this->path('csv');
        file_put_contents($path, "الاسم,الهاتف\n=x!A:A,91234567\n=A2&A2&A2,91234568\n");

        return $path;
    }

    /** يقيس الزمنَ والذاكرةَ حول قراءةٍ — بسقفٍ كريم لا يتزعزع على جهازٍ بطيء */
    private function measured(callable $read): mixed
    {
        $limit = (int) ini_get('max_execution_time');
        set_time_limit(30);
        memory_reset_peak_usage();
        $before = memory_get_peak_usage();
        $t = microtime(true);

        try {
            $out = $read();
        } finally {
            // الحدُّ على العمليّة كلِّها لا على هذا الاختبار: لو بقي لقتل ما يأتي بعده من اختبارٍ طويل (طباعةُ PDF)
            set_time_limit($limit);
        }

        $this->assertLessThan(5.0, microtime(true) - $t, 'القراءةُ تأخّرت');
        $this->assertLessThan(64 * 1024 * 1024, memory_get_peak_usage() - $before, 'القراءةُ استهلكت ذاكرةً كثيرة');

        return $out;
    }

    /* ================== الصيغ لا تُحسب ================== */

    public function test_a_whole_column_of_a_missing_sheet_is_read_as_inert_text_at_once(): void
    {
        $rows = $this->measured(fn () => Sheet::rows($this->hang()));

        $this->assertSame('=x!A:A', $rows[1][0]);
        $this->assertSame('91234567', (string) $rows[1][1]);
    }

    public function test_a_formula_that_concatenates_itself_is_read_as_inert_text_without_exhausting_memory(): void
    {
        $rows = $this->measured(fn () => Sheet::rows($this->memory()));

        $this->assertSame('=A2&A2&A2', $rows[1][0]);
    }

    public function test_a_csv_cell_starting_with_equals_is_text_not_a_formula(): void
    {
        $rows = $this->measured(fn () => Sheet::rows($this->csv()));

        $this->assertSame('=x!A:A', $rows[1][0]);
        $this->assertSame('=A2&A2&A2', $rows[2][0]);
        $this->assertSame('91234567', (string) $rows[1][1]);
    }

    /** وملفُّ إكسل العاديّ بصيغِه يُقرأ بما حسبه إكسل عند الحفظ — كما كان */
    public function test_ordinary_excel_formulas_are_read_by_the_value_excel_stored(): void
    {
        $path = $this->xlsx([
            'A1' => [21, DataType::TYPE_NUMERIC],
            'A2' => ['=A1*2', DataType::TYPE_FORMULA],
            'A3' => ['="a"&"b"', DataType::TYPE_FORMULA],
            'A4' => ['=A1>5', DataType::TYPE_FORMULA],
        ], precalc: true);

        $rows = Sheet::rows($path);

        $this->assertSame([21, 42, 'ab', true], array_column($rows, 0));
    }

    /** والدليلُ أنّ شيئًا لم يُحسب: قيمةٌ مخزَّنةٌ مختلفةٌ عمّا يحسبه محرّكُ الحساب تُقرأ كما هي */
    public function test_the_stored_value_is_used_and_the_engine_is_never_asked(): void
    {
        $path = $this->xlsx(['A1' => [1, DataType::TYPE_NUMERIC], 'A2' => ['=A1+1', DataType::TYPE_FORMULA]], precalc: true);

        $zip = new \ZipArchive;
        $zip->open($path);
        $xml = $zip->getFromName('xl/worksheets/sheet1.xml');
        $this->assertStringContainsString('<v>2</v>', $xml);
        $zip->addFromString('xl/worksheets/sheet1.xml', str_replace('<f>A1+1</f><v>2</v>', '<f>A1+1</f><v>999</v>', $xml));
        $zip->close();

        $this->assertSame(999, Sheet::rows($path)[1][0]);
    }

    /** وصيغةٌ بلا قيمةٍ مخزَّنة تُقرأ نصَّها */
    public function test_a_formula_without_a_stored_value_is_read_as_its_text(): void
    {
        $path = $this->xlsx(['A1' => [1, DataType::TYPE_NUMERIC], 'A2' => ['=A1+1', DataType::TYPE_FORMULA]]);

        $this->assertSame('=A1+1', Sheet::rows($path)[1][0]);
    }

    /** ومن الأوراق كلُّها لا الأولى وحدَها */
    public function test_a_second_sheet_is_neutralised_too(): void
    {
        $book = new Spreadsheet;
        $book->getActiveSheet()->setCellValue('A1', 'x');
        $second = $book->createSheet();
        $second->setCellValueExplicit('A1', '=x!A:A', DataType::TYPE_FORMULA);
        $path = $this->path('xlsx');
        $w = new Xlsx($book);
        $w->setPreCalculateFormulas(false);
        $w->save($path);

        $book = $this->measured(fn () => Sheet::spreadsheet($path));
        $book->setActiveSheetIndex(1);

        $this->assertSame('=x!A:A', $book->getActiveSheet()->toArray(null, true, false, false)[0][0]);
    }

    /* ================== السقوف ================== */

    public function test_a_cell_beyond_the_row_cap_refuses_the_file(): void
    {
        $path = $this->xlsx([
            'A1' => ['x', DataType::TYPE_STRING],
            'A'.(Sheet::MAX_ROWS + 1) => ['y', DataType::TYPE_STRING],
        ]);

        $this->expectException(SheetRefused::class);
        Sheet::rows($path);
    }

    public function test_a_cell_beyond_the_column_cap_refuses_the_file(): void
    {
        $path = $this->xlsx([
            'A1' => ['x', DataType::TYPE_STRING],
            Coordinate::stringFromColumnIndex(Sheet::MAX_COLS + 1).'1' => ['y', DataType::TYPE_STRING],
        ]);

        $this->expectException(SheetRefused::class);
        Sheet::rows($path);
    }

    /** وما بلغ السقفَ ولم يتجاوزه يُقرأ */
    public function test_a_file_exactly_at_the_caps_is_read(): void
    {
        $path = $this->xlsx([
            'A1' => ['x', DataType::TYPE_STRING],
            'A'.Sheet::MAX_ROWS => ['last row', DataType::TYPE_STRING],
            Coordinate::stringFromColumnIndex(Sheet::MAX_COLS).'1' => ['last col', DataType::TYPE_STRING],
        ]);

        $rows = $this->measured(fn () => Sheet::rows($path));

        $this->assertCount(Sheet::MAX_ROWS, $rows);
        $this->assertSame('last row', $rows[Sheet::MAX_ROWS - 1][0]);
        $this->assertSame('last col', $rows[0][Sheet::MAX_COLS - 1]);
    }

    public function test_an_oversized_file_is_refused_before_it_is_opened(): void
    {
        $path = $this->path('csv');
        file_put_contents($path, str_repeat('a,b,c,d,e,f,g,h'."\n", (int) (Sheet::MAX_BYTES / 16) + 100));

        $this->expectException(SheetRefused::class);
        Sheet::rows($path);
    }

    /** وملفٌّ مضغوطٌ يتضخّم بعد فكّه يُردّ */
    public function test_a_zip_bomb_is_refused(): void
    {
        $path = $this->xlsx(['A1' => ['x', DataType::TYPE_STRING]]);
        $zip = new \ZipArchive;
        $zip->open($path);
        $zip->addFromString('xl/bomb.bin', str_repeat("\0", Sheet::MAX_UNZIPPED + 1024));
        $zip->close();
        $this->assertLessThan(Sheet::MAX_BYTES, filesize($path));

        $this->expectException(SheetRefused::class);
        Sheet::rows($path);
    }

    /** وصيغةٌ غير جدولٍ (HTML يجلب صورًا من عناوين) تُقرأ نصًّا لا HTML ولو سُمّيت xlsx */
    public function test_an_html_file_named_as_a_sheet_is_not_parsed_as_html(): void
    {
        $path = $this->path('xlsx');
        file_put_contents($path, '<html><body><table><tr><td>x</td></tr></table></body></html>');

        $this->assertNotInstanceOf(Html::class, Sheet::reader($path));
        $this->assertStringContainsString('<html>', (string) Sheet::rows($path)[0][0]);
    }

    /** ومئاتُ الخلايا المنسَّقة الفارغة خارج السقف لا تُردّ ملفًّا سليمًا */
    public function test_empty_cells_far_outside_the_caps_do_not_refuse_a_good_file(): void
    {
        $book = new Spreadsheet;
        $sheet = $book->getActiveSheet();
        $sheet->setCellValue('A1', 'x');
        for ($i = 0; $i < 50; $i++) {
            $sheet->setCellValueExplicit('A'.(Sheet::MAX_ROWS + 10 + $i), '', DataType::TYPE_STRING);
        }
        $path = $this->path('xlsx');
        (new Xlsx($book))->save($path);

        $this->assertSame('x', Sheet::rows($path)[0][0]);
    }

    /** وأكثرُ من ألف خليّةٍ خارج السقف ملفٌّ أكبرُ من الحدّ ولو كانت كلُّها فارغة */
    public function test_thousands_of_cells_outside_the_caps_refuse_the_file(): void
    {
        $book = new Spreadsheet;
        $sheet = $book->getActiveSheet();
        $sheet->setCellValue('A1', 'x');
        for ($i = 0; $i < Sheet::OVERFLOW_PROBES + 50; $i++) {
            $sheet->setCellValueExplicit('A'.(Sheet::MAX_ROWS + 10 + $i), 'y', DataType::TYPE_STRING);
        }
        $path = $this->path('xlsx');
        (new Xlsx($book))->save($path);

        $this->expectException(SheetRefused::class);
        Sheet::rows($path);
    }

    /* ================== كلُّ بابِ استيرادٍ ================== */

    /** @return array<string, array{0: string}> */
    public static function doors(): array
    {
        return [
            'suppliers' => ['admin.suppliers.import.upload'],
            'customers' => ['admin.customers.import.upload'],
            'products' => ['admin.products.import.upload'],
            'bank statement' => ['admin.bank.import'],
        ];
    }

    private function owner(): User
    {
        $business = Business::create(['name' => 'متجري', 'status' => 'نشط']);

        return User::create([
            'business_id' => $business->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
    }

    #[DataProvider('doors')]
    public function test_every_import_door_answers_a_hanging_file_at_once(string $route): void
    {
        $owner = $this->owner();

        foreach (['hang.xlsx' => $this->hang(), 'mem.xlsx' => $this->memory(), 'f.csv' => $this->csv()] as $name => $path) {
            $field = $route === 'admin.bank.import' ? 'statement' : 'file';
            $res = $this->measured(fn () => $this->actingAs($owner)->post(route($route), [
                $field => new UploadedFile($path, $name, null, null, true),
            ]));

            $this->assertLessThan(500, $res->getStatusCode(), $route.' '.$name);
        }
    }

    #[DataProvider('doors')]
    public function test_every_import_door_says_why_it_refused_an_oversized_sheet(string $route): void
    {
        $owner = $this->owner();
        $path = $this->xlsx([
            'A1' => ['الاسم', DataType::TYPE_STRING], 'B1' => ['الهاتف', DataType::TYPE_STRING],
            'A'.(Sheet::MAX_ROWS + 5) => ['y', DataType::TYPE_STRING],
        ]);
        $field = $route === 'admin.bank.import' ? 'statement' : 'file';

        $res = $this->actingAs($owner)->post(route($route), [$field => new UploadedFile($path, 'big.xlsx', null, null, true)]);

        $res->assertSessionHas('toast', fn ($t) => str_contains($t['msg'], number_format(Sheet::MAX_ROWS)));
    }

    public function test_the_suppliers_door_still_previews_a_normal_file_with_formulas(): void
    {
        $owner = $this->owner();
        $path = $this->xlsx([
            'A1' => ['الاسم', DataType::TYPE_STRING], 'B1' => ['الهاتف', DataType::TYPE_STRING],
            'A2' => ['="مؤسسة "&"النور"', DataType::TYPE_FORMULA], 'B2' => ['91234567', DataType::TYPE_STRING],
        ], precalc: true);

        $this->actingAs($owner)->post(route('admin.suppliers.import.upload'), [
            'file' => new UploadedFile($path, 'ok.xlsx', null, null, true),
        ])->assertRedirect(route('admin.suppliers.import.preview'));

        $this->actingAs($owner)->get(route('admin.suppliers.import.preview'))
            ->assertInertia(fn ($p) => $p->where('rows.0.name', 'مؤسسة النور'));
    }
}
