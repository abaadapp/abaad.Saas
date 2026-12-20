<?php
// T4 — يقلع نسخة Laravel المرجعيّة (خارج مستودع أبعاد) على القاعدة المعزولة.
// على app2: ABAAD_LARAVEL_DIR يشير إلى نسخة Laravel المعزولة هناك.
$ref = getenv('ABAAD_LARAVEL_DIR') ?: dirname(__DIR__).'/laravel-ref';
require $ref.'/vendor/autoload.php';
$app = require $ref.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
// لا يعمل إلّا على قاعدةٍ معزولة: العنقود المحلّيّ 54329، أو قاعدة app2 في بيئة staging. قاعدة الإنتاج مرفوضة دائمًا.
$isLocal = config('database.connections.pgsql.port') == 54329;
$isApp2 = app()->environment('staging') && config('database.connections.pgsql.database') === 'abaad_app2' && config('session.cookie') === 'abaad-app2-session';
if (config('database.default') !== 'pgsql' || config('database.connections.pgsql.database') === 'abaad' || ! ($isLocal || $isApp2)) { fwrite(STDERR, "refusing: not an isolated database\n"); exit(2); }
