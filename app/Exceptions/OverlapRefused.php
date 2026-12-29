<?php

namespace App\Exceptions;

use RuntimeException;

/**
 * مصروفٌ يدويٌّ وسندُ مورّدٍ يبدوان الثمنَ نفسَه — رُدّ قبل أن يُكتب شيء، ويُعاد بإقرارٍ يُحفظ (`SupplierBillOverlap`).
 *
 * صنفٌ له وحده ليُعرض في حقله (`overlap`) ومعه بابُ الإقرار، لا في حقل المبلغ كرفضٍ لا مخرجَ منه.
 */
final class OverlapRefused extends RuntimeException {}
