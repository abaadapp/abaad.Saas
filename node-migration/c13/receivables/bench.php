<?php // php bench.php <tree> <out.json> : الشاشةُ كما يبنيها المتحكّم، لكلّ متجر، والزمنُ والاستعلامات
[$_, $tree, $out, $only, $times] = $argv + [3 => '', 4 => 1]; chdir($tree); require 'vendor/autoload.php';
$l = require 'vendor/autoload.php'; $l->setPsr4('App\\', [$tree.'/app']); $cm = []; foreach ($l->getClassMap() as $c => $f) if (str_starts_with($c, 'App\\')) $cm[$c] = $tree.'/app/'.str_replace('\\','/',substr($c,4)).'.php'; $l->addClassMap($cm);
$app = require $tree.'/bootstrap/app.php'; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use App\Support\{Receivables, UncollectedList}; use Illuminate\Support\Facades\{DB, Auth};
Illuminate\Support\Carbon::setTestNow('2026-12-27 16:00:00'); fwrite(STDERR, (new ReflectionClass(Receivables::class))->getFileName()."\n");
$r = []; $n = 0; DB::listen(function () use (&$n) { $n++; });
foreach (DB::table('businesses')->when($only !== '', fn ($q) => $q->whereIn('id', explode(',', $only)))->orderBy('id')->pluck('id') as $b) {
  $u = new App\Models\User; $u->forceFill(['id' => 0, 'business_id' => $b, 'role' => 'admin']); Auth::setUser($u);
  $c = app(App\Http\Controllers\Admin\ReceivablesController::class); $best = 1e9;
  for ($i = 0; $i < $times; $i++) { $n = 0; $t = microtime(true); $p = (fn () => $this->props)->call($c->index()); $ms = (microtime(true) - $t) * 1000; $best = min($best, $ms); $q = $n; }
  $cust = App\Models\Customer::where('business_id', $b)->orderBy('id')->get();
  $r[$b] = ['screen' => $p, 'open' => Receivables::openInvoices($b)->map(fn ($i) => [$i->id, $i->outstanding(), $i->paidTotal(), $i->effectiveTotal(), $i->amountLeft(), $i->paymentState(), $i->daysOverdue()])->all(),
    'totals' => Receivables::totals($b), 'sql' => Receivables::outstanding($b), 'customers' => $cust->map(fn ($x) => [$x->id, Receivables::customerOutstanding($b, $x->id), Receivables::customerCredit($b, $x->id), Receivables::creditHeadroom($x)])->all()];
  printf("shop %d  invoices %5d  open %4d  queries %6d  %8.1f ms\n", $b, DB::table('customer_invoices')->where('business_id', $b)->where('status', 'صادرة')->count(), count($p['invoices']), $q, $best);
}
file_put_contents($out, json_encode($r, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION | JSON_THROW_ON_ERROR)); echo 'peak MB ', round(memory_get_peak_usage() / 1048576), "\n";
