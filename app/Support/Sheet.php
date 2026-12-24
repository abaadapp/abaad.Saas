<?php

namespace App\Support;

use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Reader\Csv;
use PhpOffice\PhpSpreadsheet\Reader\IReader;
use PhpOffice\PhpSpreadsheet\Spreadsheet;

/**
 * قراءةُ ملفٍّ يرفعه التاجر — من بابٍ واحد لكلّ الاستيرادات.
 *
 * وسببُ وجودها ترميزُ الملفّ لا شكلُه: «حفظ باسم ‹CSV›» في إكسل على ويندوز
 * عربيّ يكتب الملفّ بترميز **Windows-1256** لا UTF-8. فتصل الترويسة
 * «الاسم,السعر,الكمية» بايتاتٍ لا تُقرأ عربيّةً، فلا يتعرّف الكاشفُ على
 * عمودٍ واحد.
 *
 * وأثرُه أسوأ من رسالة خطأ: الاستيراد **ينجح** — يُسنَد «السعر» إلى «التصنيف»
 * و«الكمية» إلى رمز الصنف، ويصير صفُّ العناوين منتجًا. فيدخل المتجرَ صنفٌ
 * اسمه طلاسم بسعر صفر، وتضيع أسعارُ الملفّ كلِّه ولا يقول شيءٌ إنّ شيئًا وقع.
 *
 * وهي أكثرُ طريقةٍ يُصدَّر بها جردُ محلٍّ في عُمان: يفتح صاحبُه إكسل ويحفظ.
 *
 * ═══ ولا تُقيَّم صيغةٌ أبدًا ═══
 *
 * خليّةٌ مثل `=x!A:A` (عمودٌ كاملٌ من ورقةٍ لا وجود لها) تُدوّر في محرّك
 * الحساب حتى ينتهي وقتُ PHP، وصيغةٌ تضمّ نفسَها بـ`&` تستنزف الذاكرة — وكان
 * يكفي لذلك ملفُّ استيرادٍ من أيّ مستخدمٍ يملك الاستيراد. والاستيرادُ يقرأ
 * **بياناتٍ** لا برامج: فكلُّ خليّة صيغةٍ تُستبدل بقيمتها المخزَّنة في الملفّ
 * نفسِه (ما حسبه إكسل عند الحفظ — فملفّ إكسل العاديّ يُقرأ كما كان)، وإن لم
 * تحمل قيمةً مخزَّنة (CSV مثلًا) فنصُّها حرفيًّا. ولا يُستدعى محرّك الحساب.
 *
 * وللحجم سقفٌ: ملفٌّ، وصفوفٌ، وأعمدة — والخلايا خارجه لا تُحمَّل أصلًا.
 */
class Sheet
{
    /** بالبايت — أعلى سقوف الشاشات (كشف البنك 10 ميجابايت) */
    public const MAX_BYTES = 10 * 1024 * 1024;

    /** صفوفٌ تفوق ما يقدر عليه استيرادٌ يُحمَّل في الذاكرة أصلًا */
    public const MAX_ROWS = 50000;

    /** وأعمدةُ أوسع القوالب (منتجاتٌ بأعمدة فروعٍ) لا تقترب منها */
    public const MAX_COLS = 100;

    /** مجموعُ حجم مدخلات xlsx/ods بعد فكّ الضغط — يردّ قنابلَ الضغط */
    /** خلايا خارج السقف تُفحَص قيمتُها قبل أن يُحكم بتجاوزه */
    public const OVERFLOW_PROBES = 1000;

    public const MAX_UNZIPPED = 200 * 1024 * 1024;

    /** الصيغُ المقروءة — بلا HTML ولا SLK ولا Gnumeric (قارئُ HTML يجلب الصور من عناوين) */
    private const FORMATS = ['Xlsx', 'Xls', 'Ods', 'Csv', 'Xml'];

    /**
     * ترميزُ ملفّ CSV كما هو لا كما يُفترض.
     *
     * وUTF-8 هي الافتراض حين تصحّ: ملفٌّ لاتينيٌّ كلُّه صالحٌ فيها، وما لا
     * يصحّ فيها فهو من صفحة ويندوز العربية — وهي الوحيدة العمليّة هنا.
     * وتخمينٌ أوسع (ISO-8859-6 وغيرها) يُخطئ أكثر ممّا يُصيب على نصٍّ عربيّ.
     */
    public static function encoding(string $path): string
    {
        $bytes = @file_get_contents($path);

        if ($bytes === false || $bytes === '' || mb_check_encoding($bytes, 'UTF-8')) {
            return 'UTF-8';
        }

        return 'CP1256';
    }

    /** قارئٌ مضبوطُ الترميز — و`setInputEncoding` لا معنى لها إلّا في CSV */
    public static function reader(string $path, ?SheetFilter $filter = null): IReader
    {
        self::guard($path);

        $format = IOFactory::identify($path, self::FORMATS);
        // عرضُ عمودٍ بعد السقف ليس خليّةً — انظر `SheetXlsxReader`
        $reader = $format === 'Xlsx' ? new SheetXlsxReader : IOFactory::createReader($format);
        $reader->setReadDataOnly(true);
        $reader->setReadFilter($filter ?? self::filter());

        if ($reader instanceof Csv) {
            $reader->setInputEncoding(self::encoding($path));
        }

        return $reader;
    }

    /** @throws SheetRefused */
    public static function spreadsheet(string $path): Spreadsheet
    {
        $filter = self::filter();
        $spreadsheet = self::reader($path, $filter)->load($path);

        self::bound($spreadsheet, $filter);
        self::neutralise($spreadsheet);

        return $spreadsheet;
    }

    /** حجمُ الملفّ وما يُفكّ منه — قبل أن يُفتح */
    private static function guard(string $path): void
    {
        $size = @filesize($path);

        if ($size === false || $size > self::MAX_BYTES) {
            throw new SheetRefused(__('الملفّ أكبر من الحدّ المسموح للاستيراد.'));
        }

        if (str_starts_with((string) @file_get_contents($path, false, null, 0, 2), 'PK') && class_exists(\ZipArchive::class)) {
            $zip = new \ZipArchive;
            if ($zip->open($path) === true) {
                $total = 0;
                for ($i = 0; $i < $zip->numFiles; $i++) {
                    $total += (int) ($zip->statIndex($i)['size'] ?? 0);
                }
                $zip->close();

                if ($total > self::MAX_UNZIPPED) {
                    throw new SheetRefused(__('الملفّ أكبر من الحدّ المسموح للاستيراد.'));
                }
            }
        }
    }

    /**
     * ما خارج السقف لا يُحمَّل — إلّا قدرَ ما يكفي لنعرف أنّ فيه بياناتٍ.
     *
     * فخليّةٌ بعيدة تُسقَط بصمتٍ كانت ستقصّ الملفّ دون أن يدري صاحبُه؛ فتُقبل
     * منها حتى `OVERFLOW_PROBES` خليّةً تُفحص قيمتُها، وما زاد على ذلك ملفٌّ
     * أكبرُ من الحدّ فيُردّ.
     */
    private static function filter(): SheetFilter
    {
        return new SheetFilter(self::MAX_ROWS, self::MAX_COLS, self::OVERFLOW_PROBES);
    }

    /** @throws SheetRefused */
    private static function bound(Spreadsheet $spreadsheet, SheetFilter $filter): void
    {
        $refuse = fn () => throw new SheetRefused(__('الملفّ أكبر من الحدّ المسموح: :rows صفٍّ و:cols عمودًا.', [
            'rows' => number_format(self::MAX_ROWS), 'cols' => self::MAX_COLS,
        ]));

        if ($filter->overflowed()) {
            $refuse();
        }

        foreach ($spreadsheet->getWorksheetIterator() as $sheet) {
            foreach ($sheet->getCellCollection()->getCoordinates() as $coordinate) {
                [$col, $row] = Coordinate::coordinateFromString($coordinate);
                $beyond = $row > self::MAX_ROWS || Coordinate::columnIndexFromString($col) > self::MAX_COLS;

                if ($beyond && trim((string) $sheet->getCell($coordinate)->getValue()) !== '') {
                    $refuse();
                }
            }
        }
    }

    /**
     * كلُّ خليّةِ صيغةٍ تصير قيمتَها المخزَّنة في الملفّ — لا يُحسب شيء.
     *
     * فلا يبقى في المصنَّف خليّةُ صيغةٍ يُوقظها `toArray` أو `getCalculatedValue`.
     */
    private static function neutralise(Spreadsheet $spreadsheet): void
    {
        foreach ($spreadsheet->getWorksheetIterator() as $sheet) {
            foreach ($sheet->getCellCollection()->getCoordinates() as $coordinate) {
                $cell = $sheet->getCell($coordinate);

                if (! $cell->isFormula()) {
                    continue;
                }

                $stored = $cell->getOldCalculatedValue();
                $literal = (string) $cell->getValue();

                if (is_bool($stored)) {
                    $cell->setValueExplicit($stored, DataType::TYPE_BOOL);
                } elseif (is_int($stored) || is_float($stored)) {
                    $cell->setValueExplicit($stored, DataType::TYPE_NUMERIC);
                } elseif (is_string($stored) && $stored !== '') {
                    $cell->setValueExplicit($stored, DataType::TYPE_STRING);
                } else {
                    $cell->setValueExplicit($literal, DataType::TYPE_STRING);
                }
            }
        }
    }

    /**
     * صفوفُ الورقة الأولى — بالقيم كما كُتبت.
     *
     * والمعاملات كما كانت في المتحكّمات الأربعة: بلا تنسيقٍ ولا فهرسةٍ
     * بأسماء الأعمدة، فالرقمُ يصل رقمًا والفهرسُ من صفر.
     *
     * @return array<int, array<int, mixed>>
     *
     * @throws SheetRefused
     */
    public static function rows(string $path): array
    {
        return self::spreadsheet($path)->getActiveSheet()->toArray(null, true, false, false);
    }
}
