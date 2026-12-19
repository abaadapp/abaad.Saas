<?php

// T3C — ثوابتُ التحصيل والإلغاء من شيفرة Laravel نفسها → t3c/data/constants.json
require dirname(__DIR__).'/t4/boot.php';

$messages = [];
foreach (['ar', 'en'] as $locale) {
    app()->setLocale($locale);
    $messages[$locale] = [];
}
@mkdir(__DIR__.'/data');
file_put_contents(__DIR__.'/data/constants.json', json_encode(['MESSAGES' => $messages], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
echo "t3c constants\n";
