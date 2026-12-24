<?php

namespace App\Support\Exports;

use PhpOffice\PhpSpreadsheet\Cell\Cell;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Cell\DefaultValueBinder;
use PhpOffice\PhpSpreadsheet\Spreadsheet;

/**
 * رابطُ قيمٍ للتصدير: نصٌّ يبدأ بـ «=» يُكتب نصًّا كما أُدخل، لا صيغة.
 *
 * الرابطُ الافتراضيّ في PhpSpreadsheet يحوّل أيَّ نصٍّ يبدأ بـ «=» إلى صيغةٍ
 * تُنفَّذ حين يفتح المحاسبُ الملف (اسمُ مورّدٍ «=HYPERLINK(…)») — حقنُ صيغ.
 * وما سوى ذلك يبقى كما كان: الأرقام أرقامًا، والتواريخ والنصوص الأخرى.
 *
 * يُركَّب على المصنّف الذي نكتبه وحده (`Spreadsheet::setValueBinder`) لا
 * عامًّا للعملية، فلا تتأثّر قراءةُ الاستيراد (`Support\Sheet`).
 */
final class TextOnlyBinder extends DefaultValueBinder
{
    /** مصنّفٌ جديدٌ لا يُحوِّل نصَّ التاجر إلى صيغة */
    public static function spreadsheet(): Spreadsheet
    {
        $book = new Spreadsheet;
        $book->setValueBinder(new self);

        return $book;
    }

    public function bindValue(Cell $cell, mixed $value): bool
    {
        if (is_string($value) && strlen($value) > 1 && $value[0] === '=') {
            $cell->setValueExplicit($value, DataType::TYPE_STRING);

            return true;
        }

        return parent::bindValue($cell, $value);
    }
}
