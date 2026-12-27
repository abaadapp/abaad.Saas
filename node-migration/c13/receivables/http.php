<?php // الشاشاتُ من بابها، بالوسائط والصلاحيّات، لكلّ دورٍ في كلّ متجر
[$_, $tree, $out] = $argv; chdir($tree); require 'vendor/autoload.php'; $app = require 'bootstrap/app.php';
$k = $app->make(Illuminate\Contracts\Http\Kernel::class); $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use Illuminate\Support\Facades\DB; Illuminate\Support\Carbon::setTestNow('2026-12-27 16:00:00');
$r = []; $n = 0; DB::listen(function () use (&$n) { $n++; });
$users = App\Models\User::whereNotNull('business_id')->orderBy('id')->get()->unique(fn ($u) => $u->business_id.$u->role.json_encode($u->permissions));
foreach ($users as $u) foreach (['/admin/finance/receivables', '/admin/finance'] as $p) {
  if ($p === '/admin/finance' && ($argv[3] ?? '') === 'one') continue;
  $app->make('auth')->forgetGuards(); $app->forgetInstance('session'); $app->forgetInstance('session.store');
  $q = Illuminate\Http\Request::create('https://app.abaadapp.om'.$p, 'GET', server: ['HTTP_HOST' => parse_url(config('app.url'), PHP_URL_HOST)]);
  $app->make('auth')->guard()->setUser($u); $n = 0; $s = $k->handle($q); $b = (string) $s->getContent();
  preg_match('/<script[^>]*data-page[^>]*>(.*?)<\/script>/s', $b, $m) || preg_match('/data-page="([^"]*)"/', $b, $m); $props = json_decode(html_entity_decode($m[1] ?? 'null'), true)['props'] ?? null;
  if ($props) foreach (['errors', 'flash', 'csrf_token', 'liveStamp', 'ziggy'] as $x) unset($props[$x]);
  $r["{$u->business_id} {$u->role} #{$u->id} $p"] = [$s->getStatusCode(), $props['totals'] ?? null, $props]; printf("%-55s %d  %5d queries\n", "{$u->business_id} {$u->role} $p", $s->getStatusCode(), $n);
}
file_put_contents($out, json_encode($r, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION));
