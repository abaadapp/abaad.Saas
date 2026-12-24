<?php

namespace App\Support;

use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Reader\IReadFilter;

/** مرشّحُ قراءةٍ يحدّ الصفوفَ والأعمدة — انظر `Sheet` */
final class SheetFilter implements IReadFilter
{
    private int $probes = 0;

    public function __construct(private int $maxRows, private int $maxCols, private int $maxProbes) {}

    public function readCell(string $columnAddress, int $row, string $worksheetName = ''): bool
    {
        if ($row <= $this->maxRows && Coordinate::columnIndexFromString($columnAddress) <= $this->maxCols) {
            return true;
        }

        // ‏خارج السقف: نقبل عددًا محدودًا لنفحص قيمتَه، وما بعده نعدّه تجاوزًا
        return ++$this->probes <= $this->maxProbes;
    }

    /** هل جاءت خلايا خارج السقف أكثرَ من أن تُفحص؟ */
    public function overflowed(): bool
    {
        return $this->probes > $this->maxProbes;
    }
}
