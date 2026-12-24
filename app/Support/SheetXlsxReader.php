<?php

namespace App\Support;

use PhpOffice\PhpSpreadsheet\Reader\Xlsx;
use ZipArchive;

/**
 * قارئُ xlsx لا يصف عمودًا خارج سقف الأعمدة — انظر `Sheet`.
 *
 * المكتبةُ تسأل مرشّحَ القراءة عن كلّ عمودٍ له عرضٌ (`<col>`) في كلّ صفّ، بالسؤال
 * نفسه الذي تسأله عن خليّة. فكان عرضُ عمودٍ فارغ بعد العمود 100 يُعدّ خلايا زائدة،
 * ويُردّ ملفٌّ من واحدٍ وعشرين صفًّا بأنّه «أكبر من الحدّ المسموح».
 *
 * فيُقصّ الوصفُ وحده قبل أن يُقرأ؛ والخلايا لا تُمسّ: كلُّ خليّةٍ خارج السقف يُسأل
 * عنها المرشّحُ كما كان، وتُردّ كما كانت. وعرضُ العمود لا أثرَ له في بياناتٍ تُستورد.
 */
final class SheetXlsxReader extends Xlsx
{
    /** آخرُ عمودٍ في إكسل: مقطعٌ ينتهي عنده تقف المكتبةُ عند أوّله */
    private const LAST_COLUMN = 16384;

    protected function getFromZipArchive(ZipArchive $archive, string $fileName = ''): string
    {
        $xml = parent::getFromZipArchive($archive, $fileName);

        // ‏`<cols>` قبل `<sheetData>` دائمًا، فلا يُبحث في الخلايا نفسها
        $data = strpos($xml, 'sheetData');
        if ($data === false) {
            return $xml;
        }

        $before = substr($xml, 0, $data);
        $head = preg_replace_callback(
            '~<(?:[\w.-]+:)?col\s[^>]*>(?:\s*</(?:[\w.-]+:)?col\s*>)?~',
            fn (array $m): string => self::within($m[0]),
            $before,
        );

        return $head === null || $head === $before ? $xml : $head.substr($xml, $data);
    }

    /** المقطعُ كما هو، أو مقصوصًا عند السقف، أو لا شيءَ منه */
    private static function within(string $col): string
    {
        if (! preg_match('~\smin\s*=\s*["\'](\d+)["\']~', $col, $min) || ! preg_match('~\smax\s*=\s*["\'](\d+)["\']~', $col, $max)) {
            return $col;
        }

        if ((int) $min[1] > Sheet::MAX_COLS) {
            return '';
        }

        return (int) $max[1] <= Sheet::MAX_COLS || (int) $max[1] === self::LAST_COLUMN
            ? $col
            : str_replace($max[0], ' max="'.Sheet::MAX_COLS.'"', $col);
    }
}
