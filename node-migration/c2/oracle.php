<?php

// C2 — أوراكل خدمات التقارير: متّجهات JSONL {op, …} ← ناتج Laravel نفسه JSONL. (fn-oracle العامّ لا يمرّر كائن الفترة ولا الزمن ولا السقف.)
//   php c2/oracle.php --in v.jsonl --out o.jsonl
//   {op:"report", key, bid, email?, locale, now?, query, uncapped?}   كما يبنيها ReportPageController (الفترة من Reports::period) ثمّ ReportData::$key
//   {op:"period", key, bid, locale, now, query}                        الفترة كاملةً: toArray وfileParts وprevious والسنوات
//   {op:"drill", …, account_id, page}  {op:"insights", …}  {op:"suspicious"}  {op:"cells", key, …} (أعمدة الملفّ وبطاقاته)
//   {op:"list", name, …, branch?}   ملفُّ قائمة (Exports\Dataset): نصُّ CSV وألوانُ الصفوف والمجاميعُ والمرشِّحات
//   {op:"dashboard", …, branch?, display?, money?}   DashboardMetrics::snapshot (money:false ← لا يرى مالَ اللوحة)
//   {op:"category"|"season"|"text", …}  دوالّ صغيرة
putenv('INERTIA_DEVTOOLS_ENABLED=false'); $_ENV['INERTIA_DEVTOOLS_ENABLED'] = $_SERVER['INERTIA_DEVTOOLS_ENABLED'] = 'false'; // كما في servers.sh: فهرسُ الأداة يكبر مع كلّ بذر حتّى تنفد الذاكرة
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{Season, User};
use App\Support\{CategoryName, CostsAndLosses, CustomerPhone, Demo, Profitability, ReportColumns, ReportData, ReportingPeriod, Reports, SeasonCycle, Seasons, Waste, WasteInsights};
use Illuminate\Support\Carbon;
use Symfony\Component\HttpKernel\Exception\HttpException;
$o = getopt('', ['in:', 'out:']);
config(['cache.default' => 'array', 'session.driver' => 'array']);
$in = fopen($o['in'], 'r'); $out = fopen($o['out'], 'w'); $users = [];
$FLAGS = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION;
$filters = function (string $key, array $query, ?ReportingPeriod $period): array {
    $f = $period?->params() ?? ['range' => Demo::range($query['range'] ?? null)];
    if (in_array($key, ['costs', 'waste'], true)) { $f = ['from' => $period->fromDate(), 'to' => $period->toDate()]; }
    foreach ($query as $k => $v) { if (! in_array($k, ReportingPeriod::KEYS, true)) { $f[$k] = is_string($v) && $v !== '' ? $v : null; } }
    return $f + ['_period' => $period];
};
$LISTS = ['inventory' => App\Support\Lists\InventoryList::class, 'suppliers' => App\Support\Lists\SuppliersList::class, 'transactions' => App\Support\Lists\TransactionsList::class, 'products' => App\Support\Lists\ProductsList::class, 'customers' => App\Support\Lists\CustomersList::class, 'orders' => App\Support\Lists\OrdersList::class, 'expenses' => App\Support\Lists\ExpensesList::class];
$list = function (array $v) use ($LISTS): array {
    $r = Illuminate\Http\Request::create('/x', 'GET', array_filter($v['query'], fn ($x) => $x !== '')); $r->setLaravelSession(app('session')->driver()); $r->setUserResolver(fn () => auth()->user()); app()->instance('request', $r);
    $L = 'App\\Support\\Lists\\'; $class = $v['name'] !== 'orders' ? $LISTS[$v['name']] : (($L.'PaidLinksList')::chosen($r) ? $L.'PaidLinksList' : (($L.'AllSalesList')::merges($r) ? $L.'AllSalesList' : $LISTS['orders'])); // كما يختار ExportController::orders
    $d = $class::export($r); $fills = []; foreach (($d->rows)() as $row) { $fills[] = isset($row['cells']) ? ($row['fill'] ?? null) : null; }
    ob_start(); App\Support\Exports\Exports::csv($d)->sendContent(); $csv = ob_get_clean();
    $filters = []; foreach ($d->filters as $k => $x) { if ($x !== null && trim((string) $x) !== '') { $filters[] = [$k, (string) $x]; } }
    return ['title' => $d->title, 'file' => $d->file, 'parts' => array_map('strval', array_values($d->fileParts)), 'filters' => $filters, 'branch' => $d->perBranch === null ? null : Demo::scopeName($d->perBranch), 'csv' => $csv, 'fills' => $fills, 'totals' => array_map(fn ($t) => [$t[0], $t[1]], $d->totals), 'totalsColumn' => $d->totals === [] ? null : $d->totalsColumn];
};
while (($line = fgets($in)) !== false) {
    $v = json_decode($line, true, 512, JSON_THROW_ON_ERROR);
    Carbon::setTestNow($v['now'] ?? null); app()->setLocale($v['locale'] ?? 'ar'); Demo::flushCurrency();
    $email = $v['email'] ?? null; $u = $email ? ($users[$email] ??= User::where('email', $email)->firstOrFail()) : null;
    if ($u && ($v['money'] ?? true) === false) { $u = clone $u; $u->dashboard_money = false; $u->role = 'manager'; }
    if ($u && ($v['money'] ?? true) === 'owner') { $u = clone $u; $u->dashboard_money = false; }
    $u ? auth()->setUser($u) : auth()->guard()->forgetUser();
    session()->forget(['current_branch', 'display_currency']); if (isset($v['branch'])) { session()->put('current_branch', $v['branch']); } if (isset($v['display'])) { session()->put('display_currency', $v['display']); }
    try {
        $q = $v['query'] ?? []; $bid = $v['bid'] ?? 0; $key = $v['key'] ?? '';
        $res = match ($v['op']) {
            'report' => (function () use ($v, $q, $bid, $key, $filters) { $f = $filters($key, $q, Reports::period($key, $q)); $read = fn () => ReportData::$key($bid, $f); if (isset($v['cap'])) { $cap = new ReflectionProperty(ReportData::class, 'cap'); $cap->setValue(null, $v['cap']); try { return $read(); } finally { $cap->setValue(null, ReportData::LIMIT); } } return ($v['uncapped'] ?? false) ? ReportData::uncapped($read) : $read(); })(),
            'period' => (function () use ($q, $bid, $key) { $p = Reports::period($key, $q); return ['prop' => Reports::periodProp($key, $p), 'parts' => $p->fileParts(), 'prev' => array_map(fn ($d) => $d->toDateTimeString(), $p->previous() ?? [])]; })(),
            'sales' => (function () use ($v, $q) { $p = Reports::period('sales', $q); $r = Reports::salesReport($p, $q['channel'] ?? null, $q['boutique'] ?? null); return ['report' => $r, 'rows' => Reports::rowsFor($r), 'breakdown' => Demo::paymentBreakdown($p, $r['channel'], $r['branchId'])]; })(),
            'drill' => CostsAndLosses::drill($bid, CostsAndLosses::scope($bid, $filters('costs', $q, Reports::period('costs', $q)), $u), $v['account_id'] ?? null, $v['page'] ?? 1),
            'insights' => WasteInsights::all($bid, $filters('waste', $q, Reports::period('waste', $q)) + ['branch_id' => null, 'category_id' => null, 'product_id' => null, 'reason' => null]),
            'suspicious' => Waste::suspiciousRows($bid),
            'list' => $list($v),
            'dashboard_page' => (function () use ($v, $u) { $r = Illuminate\Http\Request::create('/x', 'GET', $v['query']); $r->setLaravelSession(app('session')->driver()); app()->instance('request', $r); session()->forget('phone_review_dismissed'); if ($v['dismissed'] ?? false) { session()->put('phone_review_dismissed.'.Demo::bid().'.'.auth()->id(), true); }
                $page = app(App\Http\Controllers\DashboardController::class)->admin(); $props = (new ReflectionProperty($page, 'props'))->getValue($page); return json_decode(json_encode($props), true); })(),
            'phone' => CustomerPhone::problem($v['raw']),
            'dashboard' => (function () use ($v, $u) { $see = App\Support\Permissions::seesDashboardMoney($u); $r = Illuminate\Http\Request::create('/x', 'GET', $v['query']); $r->setLaravelSession(app('session')->driver()); app()->instance('request', $r); return App\Support\DashboardMetrics::snapshot($see); })(),
            'category' => CategoryName::display($v['name'], $v['name_en'] ?? null, $v['locale']),
            'season' => (function () use ($v) { $s = new Season($v['season']); $c = SeasonCycle::current($s, today()); return ['status' => Seasons::status($s, today()), 'from' => $c['starts_at']->toDateString(), 'to' => $c['ends_at']->toDateString()]; })(),
            'derive' => Profitability::derive(...array_map('floatval', $v['args'])),
            'number' => number_format($v['x'], $v['n']),
            'money' => Demo::money($v['x']),
        };
        fwrite($out, json_encode(['out' => $res], $FLAGS)."\n");
    } catch (HttpException $e) { fwrite($out, json_encode(['abort' => $e->getStatusCode(), 'message' => $e->getMessage()], $FLAGS)."\n"); }
    catch (Throwable $e) { fwrite($out, json_encode(['throws' => get_class($e), 'message' => mb_substr($e->getMessage(), 0, 200)], $FLAGS)."\n"); }
}
fclose($out);
