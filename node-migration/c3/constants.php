<?php
// C3 — ثوابتُ Laravel التي كُتبت حرفيًّا في app/console: يقرؤها c3/constants-check.mjs ويطابقها بما في TypeScript (--write يولّد chart.ts)
require dirname(__DIR__).'/t4/boot.php';
use App\Support as S;
$act = new ReflectionClass(S\Activity::class);
echo json_encode([
    'chart' => S\Ledger::DEFAULT_CHART,
    'policies' => array_map(fn ($e) => array_filter(['available' => $e['available'] ?? false, 'kill' => $e['kill'] ?? null], fn ($v) => $v !== null), S\AccountingPolicies::REGISTRY),
    'icons' => $act->getConstant('ICONS'), 'colors' => $act->getConstant('COLORS'),
    'type_accounts' => S\Books::TYPE_ACCOUNTS, 'expense_accounts' => S\Books::EXPENSE_ACCOUNTS,
    'loud' => S\LiveStamp::GLOBAL_LOUD, 'symbols' => S\Demo::SYMBOLS, 'image_sides' => S\ImageVariants::SIDES, 'loyalty_defaults' => S\Loyalty::DEFAULTS,
], JSON_UNESCAPED_UNICODE);
