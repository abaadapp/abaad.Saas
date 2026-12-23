<?php
// C7 — ثوابتُ القسم من شيفرة Laravel: server/app/finance/constants.ts.  php c7/gen-constants.php [--check]
$ref = __DIR__.'/../laravel-ref';
require $ref.'/vendor/autoload.php';
$app = require $ref.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Schema;

$models = [];
foreach (glob($ref.'/app/Models/*.php') as $f) {
    $class = 'App\\Models\\'.basename($f, '.php');
    if (! class_exists($class) || ! is_subclass_of($class, Model::class) || (new ReflectionClass($class))->isAbstract()) continue;
    $m = new $class; $t = $m->getTable();
    if (! Schema::hasTable($t)) continue;
    $models[$class] = ['table' => $t, 'soft' => in_array(SoftDeletes::class, class_uses_recursive($class), true), 'owned' => Schema::hasColumn($t, 'business_id')];
}
ksort($models);
$private = fn (string $c, string $k) => (new ReflectionClassConstant($c, $k))->getValue();
$out = [
    'ACCOUNT_TYPES' => App\Models\Account::TYPES,
    'ASSET_CATEGORIES' => App\Support\AssetCategories::SUGGESTED,
    'MOVEMENTS' => App\Support\Books::MOVEMENTS,
    'AUTOMATIC' => App\Support\Books::AUTOMATIC,
    'UNCOLLECTED' => [
        'STATUSES' => App\Support\UncollectedList::STATUSES, 'SOURCES' => App\Support\UncollectedList::SOURCES,
        'CREDIT_NOTE' => App\Support\Permissions::CUSTOMER_CREDIT_NOTE, 'INVOICE_CANCEL' => App\Support\Permissions::CUSTOMER_INVOICE_CANCEL,
        'PREPARATION_CANCEL' => App\Support\Permissions::PREPARATION_CANCEL,
    ],
    'PAYMENT_CREATE' => App\Support\Permissions::CUSTOMER_PAYMENT_CREATE,
    'PAYMOB_SETTLE' => App\Support\Permissions::PAYMOB_SETTLE,
    'LINK_CREATE' => App\Support\Permissions::PAYMENT_LINK_CREATE,
    'PAYMENT_CANCEL' => App\Support\Permissions::CUSTOMER_PAYMENT_CANCEL,
    'INVOICE_ISSUE' => App\Support\Permissions::CUSTOMER_INVOICE_ISSUE,
    'CREDIT_OVERRIDE' => App\Support\CreditSales::OVERRIDE,
    'PERIOD_EVERYTHING' => $private(App\Support\ReportingPeriod::class, 'EVERYTHING'),
    'BUCKETS' => App\Support\Receivables::BUCKETS,
];
$json = fn ($v) => json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
$ts = "/* مولَّد من c7/gen-constants.php — لا يُحرَّر باليد */\nexport const MODELS: Record<string, { table: string; soft: boolean; owned: boolean }> = ".$json($models)."\n";
foreach ($out as $k => $v) $ts .= "export const {$k} = ".$json($v)." as const\n";
$file = __DIR__.'/../server/app/finance/constants.ts';
if (in_array('--check', $argv, true)) {
    $same = is_file($file) && file_get_contents($file) === $ts;
    echo $same ? "ok constants\n" : "FAIL constants: شغّل php c7/gen-constants.php\n";
    exit($same ? 0 : 1);
}
file_put_contents($file, $ts);
echo count($models)." models\n";
