<?php
// T4 — يقلع نسخة Laravel المرجعيّة (خارج مستودع أبعاد) على القاعدة المعزولة.
$ref = dirname(__DIR__).'/laravel-ref';
require $ref.'/vendor/autoload.php';
$app = require $ref.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
if (config('database.connections.pgsql.port') != 54329 || config('database.default') !== 'pgsql') { fwrite(STDERR, "refusing: not the isolated PoC database\n"); exit(2); }
