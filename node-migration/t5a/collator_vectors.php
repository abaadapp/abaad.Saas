<?php
// يولِّد متّجهات Collator('ar') من PHP ذي intl (يُشغَّل مستقلًّا: لا Laravel ولا قاعدة). الاستعمال: /opt/homebrew/bin/php t5a/collator_vectors.php
$c = new Collator('ar');
$names = ['وردة عاديّة (T5)', 'ورد جوري أحمر', 'ورد', 'وَرد', 'أحمر', 'احمر', 'إحمر', 'آحمر', 'ابتسام', 'باقة', 'بوكيه', 'تاج', 'ثمرة', 'جوري', 'حلويات', 'خزامى', 'دالية', 'ذهب', 'ريحان', 'زهرة', 'سوسن', 'شمعة', 'صبار', 'ضوء', 'طاولة', 'ظرف', 'عطر', 'غصن', 'فل', 'قرنفل', 'كاميليا', 'ليلك', 'ميموزا', 'نرجس', 'هدية', 'ياسمين', 'ة', 'ه', 'ى', 'ي', 'ؤ', 'و', 'ئ', 'ء',
  'Plain rose (T5)', 'rose', 'Rose', 'ROSE', 'roses', 'Red Damask', 'apple', 'Apple', 'banana', 'Zebra', 'zebra', 'a b', 'ab', 'a-b', 'a_b', 'a.b',
  'صنف مجمّع 1 (T5)', 'صنف مجمّع 2 (T5)', 'صنف مجمّع 10 (T5)', 'صنف مجمّع 11 (T5)', 'صنف مجمّع 9 (T5)', 'Bulk item 3', 'Bulk item 12', 'item 2', 'item 10', 'item 1',
  '١٢', '12', '٢', '2', '10', '٣', 'T5-BULK-01', 'T5-BULK-10', 'T5-BULK-2', 'خدمة تغليف', 'خدمة', 'خدمه', 'قطعة 5', 'قطعة 05', 'Ωmega', 'école', 'ecole', 'Ecole', 'ñandu', 'nandu', '', ' ', 'ـ', 'كـتاب', 'كتاب', 'ﻷ', 'لا', 'لأ', 'ﷲ', 'الله'];
$pairs = [];
foreach ($names as $i => $a) foreach ($names as $j => $b) $pairs[] = [$i, $j, $c->compare($a, $b)];
$sorted = $names; usort($sorted, fn ($x, $y) => $c->compare($x, $y));
echo json_encode(['php' => PHP_VERSION, 'icu' => INTL_ICU_VERSION, 'names' => $names, 'pairs' => $pairs, 'sorted' => $sorted], JSON_UNESCAPED_UNICODE), "\n";
