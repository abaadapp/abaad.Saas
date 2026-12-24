<?php
// يرتّب أسماءً كما يفعل InMemory::sort (usort + Collator('ar') × الاتّجاه) — يُشغَّل بـ/opt/homebrew/bin/php (intl) مستقلًّا. stdin: {"names":[...],"dir":"asc|desc"}
$in = json_decode(stream_get_contents(STDIN), true);
$c = new Collator('ar'); $dir = $in['dir'] === 'asc' ? 1 : -1;
$rows = $in['names'];
usort($rows, fn ($a, $b) => (is_numeric($a) && is_numeric($b) ? $a <=> $b : $c->compare((string) $a, (string) $b)) * $dir);
echo json_encode($rows, JSON_UNESCAPED_UNICODE);
