<?php // عمليّتان على PostgreSQL: إشعاراتٌ تصل والحسابُ يُفصل؛ ومتجران يربطان الحسابَ نفسَه؛ ورفضٌ قديمٌ مع ربطٍ جديد
chdir('/home/abaad/work/rev'); require 'vendor/autoload.php'; $app = require 'bootstrap/app.php'; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use App\Models\{Business, ChannelAutomationRun, InstagramConnection as C, InstagramEvent as E, User}; use App\Support\{InstagramLink as L, InstagramPlatform as P, InstagramWebhooks as W, InstagramMessenger as M}; use Illuminate\Support\Facades\{DB, Http, Artisan, Cache};
config(['database.default' => 'pgsql', 'database.connections.pgsql.database' => 'rev0', 'queue.default' => 'database', 'services.instagram.unified_graph_url' => 'https://graph.meta.test', 'whatsapp.app_id' => '123456', 'whatsapp.app_secret' => 's']); DB::purge();
Artisan::call('migrate:fresh', ['--force' => true]); P::setConfigId('555000111'); P::setMode('all');
$both = function (callable $a, callable $b) { DB::disconnect(); $t = microtime(true) + 0.05; $pid = pcntl_fork(); if ($pid === 0) { $code = 0; try { usleep((int) max(0, ($t - microtime(true)) * 1e6)); $a(); } catch (Throwable $e) { fwrite(STDERR, 'child: '.$e->getMessage()."\n"); $code = 1; } posix_kill(getmypid(), $code ? SIGTERM : SIGKILL); } usleep((int) max(0, ($t - microtime(true)) * 1e6)); $b(); pcntl_waitpid($pid, $s); DB::reconnect(); return pcntl_wtermsig($s) === SIGKILL; };
$bad = ['crash' => 0, 'left' => 0, 'two' => 0, 'none' => 0, 'stopped' => 0]; $won = ['a' => 0, 'b' => 0]; $saw = ['before' => 0, 'after' => 0];
for ($i = 1; $i <= 40; $i++) {
  $shop = Business::create(['name' => "s$i", 'type' => 'محل ورود', 'status' => 'نشط']); $id = (string) (17841400000 + $i);
  $c = C::create(['business_id' => $shop->id, 'ig_user_id' => $id, 'ig_scoped_id' => $id, 'username' => "u$i", 'access_token' => 'OLD', 'status' => 'active']);
  $msg = array_map(fn ($k) => ['field' => 'comments', 'value' => ['id' => "$i-$k", 'text' => 'x', 'from' => ['id' => '9', 'username' => 'z']]], range(1, 12));
  $ok = $both(fn () => W::store(['object' => 'instagram', 'entry' => [['id' => $id, 'time' => time(), 'changes' => $msg]]]), function () use ($c, $i) { usleep($i % 20 * 2000); L::release($c, 'فُصل'); });
  $ok || $bad['crash']++; if (E::where('business_id', $shop->id)->count() > 0) $bad['left']++; }
for ($i = 1; $i <= 25; $i++) { // ربطان لحسابٍ واحد
  $id = (string) (27841400000 + $i); $go = function (string $n) use ($id) { $b = Business::create(['name' => $n, 'type' => 'x', 'status' => 'نشط']); $u = User::create(['business_id' => $b->id, 'name' => $n, 'email' => $n.'@x.test', 'password' => 'x', 'role' => 'admin', 'status' => 'نشط']);
    $GLOBALS['N'] = $n; $GLOBALS['ID'] = $id; static $once = false; $once || Http::fake(fn ($r) => Http::response(match (true) { str_contains($r->url(), '/oauth/access_token') => ['access_token' => 'T-'.$GLOBALS['N']], str_contains($r->url(), '/debug_token') => ['data' => ['is_valid' => true, 'app_id' => '123456', 'scopes' => L::SCOPES]], str_contains($r->url(), 'assigned_instagram') => ['data' => [['id' => $GLOBALS['ID'], 'username' => 'one']]], str_contains($r->url(), 'subscribed_apps') => ['success' => true], default => ['username' => 'one'] })); $once = true;
    parse_str(parse_url(L::authorizeUrl($b, $u), PHP_URL_QUERY), $q); L::connect($b, $u, $q['state'], 'C'); };
  $both(fn () => $go("a$i"), fn () => $go("b$i")) || $bad['crash']++; $n = C::where('ig_user_id', $id)->count(); if ($n > 1) $bad['two']++; if ($n < 1) $bad['none']++; else { $won[substr(Business::find(C::where('ig_user_id', $id)->first()->business_id)->name, 0, 1)]++; } }
for ($i = 1; $i <= 40; $i++) { // رفضٌ قديم وربطٌ جديد في اللحظة نفسها
  $b = Business::create(['name' => "r$i", 'type' => 'x', 'status' => 'نشط']); $id = (string) (37841400000 + $i); $old = C::create(['business_id' => $b->id, 'ig_user_id' => $id, 'username' => 'r', 'access_token' => 'OLD', 'status' => 'active']);
  $both(fn () => L::needsRelink($old, '190'), fn () => DB::transaction(function () use ($old) { $r = C::whereKey($old->id)->lockForUpdate()->first(); $r->forceFill(['access_token' => 'NEW', 'status' => 'active'])->save(); })) || $bad['crash']++;
  if (C::find($old->id)->status !== 'active') $bad['stopped']++; }
echo json_encode($bad + ['won' => $won]), "\n";
