<?php

// C14 — ما ثبّته Node من إعداداتٍ وسياسات، كما هو في Laravel الآن (يسقط services.mjs يومَ يتغيّر أحدها)
require dirname(__DIR__).'/laravel-ref/vendor/autoload.php';
$app = require dirname(__DIR__).'/laravel-ref/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$policy = fn (string $key) => App\Support\AccountingPolicies::available($key);
echo json_encode([
    'SHOPS' => [
        'WEBSITE_SOLD_OUT' => array_values(array_map('intval', (array) config('storefront.website_sold_out_businesses'))),
        'GIFT_CARD' => array_values(array_map('intval', (array) config('storefront.ribbon_gift_card_product_businesses'))),
    ],
    'POLICIES' => array_reduce(array_slice($argv, 1), fn ($all, $k) => $all + [$k => $policy($k)], []),
]);
