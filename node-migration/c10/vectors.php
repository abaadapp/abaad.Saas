<?php
// C10 — طرفُ PHP من المتّجهات: يقرأ سطور ‎{f, a}‎ ويردّ نتيجةَ دالّة Laravel نفسها
require dirname(__DIR__).'/t4/boot.php';
use App\Support\{RecoveryEmail, TillTicket};
use Illuminate\Support\Facades\{Crypt, Hash};
$merge = (new ReflectionClass(App\Support\Session\MergingDatabaseSessionHandler::class))->getMethod('merge');
$handler = (new ReflectionClass(App\Support\Session\MergingDatabaseSessionHandler::class))->newInstanceWithoutConstructor();
$window = function (int $page, int $last) {
    $p = new Illuminate\Pagination\LengthAwarePaginator([], $last, 1, $page);
    $w = Illuminate\Pagination\UrlWindow::make($p); $keys = fn ($x) => $x ? array_keys($x) : [];
    return [...$keys($w['first']), ...($w['slider'] ? [null] : []), ...$keys($w['slider']), ...($w['last'] ? [null] : []), ...$keys($w['last'])];
};
$disposition = fn (string $n) => Symfony\Component\HttpFoundation\HeaderUtils::makeDisposition('attachment', $n, str_replace('%', '', Illuminate\Support\Str::ascii($n)));
$fns = [
    'merge' => fn ($b, $m, $t) => $merge->invoke($handler, $b, $m, $t),
    'cleanKey' => fn ($k) => app(Illuminate\Cache\RateLimiter::class)->cleanRateLimiterKey($k),
    'mask' => fn ($e) => RecoveryEmail::mask($e),
    'normalize' => fn ($e) => RecoveryEmail::normalize($e),
    // العمودُ كما يُقرأ، وكما يُكتب بعد أن يُستعاد
    'permissions' => fn ($raw) => [(new App\Casts\PermissionList)->get(new App\Models\User, 'permissions', $raw, []), (new App\Casts\PermissionList)->set(new App\Models\User, 'permissions', $raw, [])],
    'ascii' => fn ($s) => Illuminate\Support\Str::ascii($s),
    'disposition' => $disposition,
    'window' => $window,
    'sessionHash' => fn ($id) => TillTicket::sessionHash($id),
    // عكسَ الاتّجاه: ما كتبه Node يقرؤه Laravel
    'decrypts' => fn ($name, $raw) => Illuminate\Cookie\CookieValuePrefix::validate($name, Crypt::decrypt(rawurldecode($raw), false), [Crypt::getKey()]),
    'checks' => fn ($plain, $hash) => Hash::check($plain, $hash) && ! Hash::needsRehash($hash),
    'encrypts' => fn ($name, $value) => rawurlencode(Crypt::encrypt(Illuminate\Cookie\CookieValuePrefix::create($name, Crypt::getKey()).$value, false)),
    'bkOpens' => fn ($b) => base64_encode(App\Support\BackupCipher::decrypt(base64_decode($b))),
    'bkSeals' => fn ($b) => base64_encode(App\Support\BackupCipher::encrypt(base64_decode($b))),
    'hashes' => fn ($plain) => Hash::make($plain),
];
while (($line = fgets(STDIN)) !== false) {
    $v = json_decode($line, true);
    try { $r = ['r' => $fns[$v['f']](...$v['a'])]; } catch (Throwable $e) { $r = ['e' => $e::class]; }
    echo json_encode($r, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE), "\n";
}
