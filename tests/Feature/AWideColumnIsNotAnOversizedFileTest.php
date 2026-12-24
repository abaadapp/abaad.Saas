<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use App\Support\Sheet;
use App\Support\SheetRefused;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use PhpOffice\PhpSpreadsheet\Reader\Xlsx as LibraryReader;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * ملفُّ إكسل صغير عُرّضت أعمدتُه بعد العمود 100 كان يُردّ «أكبر من الحدّ المسموح»:
 * سؤالُ المكتبة عن عرض العمود في كلّ صفٍّ كان يُعدّ خلايا. فالعرضُ لا يُعدّ، والخلايا
 * تُعدّ كما كانت.
 */
class AWideColumnIsNotAnOversizedFileTest extends TestCase
{
    use RefreshDatabase;

    /** @var list<string> */
    private array $tmp = [];

    protected function tearDown(): void
    {
        array_map(fn (string $f) => @unlink($f), $this->tmp);

        parent::tearDown();
    }

    /** ملفٌّ من صفوفٍ عاديّة، ووصفُ أعمدته ومحتواه الزائد يُكتبان كما هما */
    private function file(string $cols, int $rows = 21, string $extra = '', string $prefix = ''): string
    {
        $book = new Spreadsheet;
        $sheet = $book->getActiveSheet();
        $sheet->fromArray([['الاسم', 'الهاتف', 'السعر']]);
        for ($i = 2; $i <= $rows; $i++) {
            $sheet->fromArray([['اسم '.$i, '9100'.sprintf('%04d', $i), 1.5]], null, 'A'.$i);
        }
        $this->tmp[] = $path = sys_get_temp_dir().'/wide-'.bin2hex(random_bytes(6)).'.xlsx';
        (new Xlsx($book))->save($path);

        $zip = new \ZipArchive;
        $zip->open($path);
        $xml = (string) $zip->getFromName('xl/worksheets/sheet1.xml');
        $xml = (string) preg_replace('~<cols>.*?</cols>~s', '', $xml);
        $xml = str_replace(['<sheetData>', '</sheetData>'], [($cols === '' ? '' : "<cols>$cols</cols>").'<sheetData>', $extra.'</sheetData>'], $xml);
        if ($prefix !== '') {
            $xml = (string) preg_replace('~<(/?)(cols?)\b~', "<$1$prefix:$2", $xml);
            $xml = str_replace('<worksheet ', "<worksheet xmlns:$prefix=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" ", $xml);
        }
        $zip->addFromString('xl/worksheets/sheet1.xml', $xml);
        $zip->close();

        return $path;
    }

    /** @return array<string, array{0: string, 1?: string}> */
    public static function widths(): array
    {
        return [
            'أعمدةٌ حتّى 150' => ['<col min="1" max="150" width="12" customWidth="1"/>'],
            'عمودٌ وحده بعد السقف' => ['<col min="1" max="3" width="12"/><col min="101" max="101" width="30"/>'],
            'من بعد السقف إلى آخر إكسل' => ['<col min="101" max="16384" width="9"/>'],
            'إلى ما قبل الآخر بواحد' => ['<col min="4" max="16383" width="9"/>'],
            'مخفيّةٌ لا عرضَ لها' => ['<col min="90" max="400" hidden="1"/>'],
            'علامتا اقتباسٍ مفردتان' => ["<col min='1' max='150' width='12'></col>"],
            'ببادئة نطاق' => ['<col min="1" max="150" width="12"/>', 'x'],
        ];
    }

    #[DataProvider('widths')]
    public function test_a_small_file_with_wide_columns_is_read(string $cols, string $prefix = ''): void
    {
        $t = microtime(true);
        $rows = Sheet::rows($this->file($cols, 1200, '', $prefix));

        $this->assertLessThan(5.0, microtime(true) - $t);
        $this->assertCount(1200, $rows);
        $this->assertLessThanOrEqual(Sheet::MAX_COLS, count($rows[0]));
        $this->assertSame(['اسم 1200', 91001200, 1.5], array_slice($rows[1199], 0, 3));
    }

    /** وملفٌّ أعمدتُه داخل السقف يُقرأ حرفًا بحرف كما تقرؤه المكتبة */
    public function test_a_file_within_the_cap_is_read_exactly_as_before(): void
    {
        foreach (['', '<col min="1" max="100" width="12"/>', '<col min="3" max="16384" width="12"/>', '<col min="2" max="9" hidden="1"/>'] as $cols) {
            $path = $this->file($cols);
            $library = (new LibraryReader)->setReadDataOnly(true)->load($path)->getActiveSheet()->toArray(null, true, false, false);

            $this->assertSame($library, Sheet::rows($path), $cols);
        }
    }

    /** والحمايةُ كما كانت: خليّةٌ واحدة فيها قيمةٌ بعد السقف، أو أكثرُ من ألف خليّةٍ فارغة */
    public function test_cells_beyond_the_cap_are_still_refused_whatever_the_widths(): void
    {
        $far = fn (int $n): string => implode('', array_map(fn (int $i): string => '<row r="'.(100 + $i).'"><c r="CW'.(100 + $i).'"/></row>', range(1, $n)));
        $wide = '<col min="1" max="150" width="12"/>';

        $this->assertCount(100 + Sheet::OVERFLOW_PROBES, Sheet::rows($this->file($wide, 21, $far(Sheet::OVERFLOW_PROBES))));

        foreach ([
            'قيمةٌ في العمود 101' => '<row r="22"><c r="CW22"><v>5</v></c></row>',
            'قيمةٌ في الصفّ 50001' => '<row r="50001"><c r="A50001"><v>5</v></c></row>',
            'خلايا فارغة فوق الألف' => $far(Sheet::OVERFLOW_PROBES + 1),
        ] as $case => $extra) {
            foreach (['', $wide] as $cols) {
                try {
                    Sheet::rows($this->file($cols, 21, $extra));
                    $this->fail("قُبل: $case");
                } catch (SheetRefused $e) {
                    $this->assertStringContainsString('100', $e->getMessage());
                }
            }
        }
    }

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

    #[DataProvider('doors')]
    public function test_no_import_door_calls_it_oversized(string $route): void
    {
        $business = Business::create(['name' => 'متجري', 'status' => 'نشط']);
        $owner = User::create([
            'business_id' => $business->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $path = $this->file('<col min="1" max="150" width="12"/>');

        $this->actingAs($owner)->post(route($route), [
            $route === 'admin.bank.import' ? 'statement' : 'file' => new UploadedFile($path, 'wide.xlsx', null, null, true),
        ])->assertRedirect();

        $this->assertStringNotContainsString(number_format(Sheet::MAX_ROWS), (string) (session('toast')['msg'] ?? ''));
    }
}
