<?php
/** C1 — أوراكل الأوّليّات: سطرٌ {f, a} ⇒ ناتج PHP. الوقت مجمَّد بـlibfaketime من c1/run.sh */
require __DIR__.'/lib/codec.php';
require dirname(__DIR__).'/t4/boot.php';
use C1\Codec;
use Illuminate\Support\Str;

error_reporting(E_ALL);
app()->setLocale('ar'); // __() تردّ المفتاح نفسه
$F = [
    'now' => fn () => time(),
    'strtotime' => fn ($s) => strtotime($s),
    'carbon' => function ($s) { try { $d = @Illuminate\Support\Facades\Date::parse($s) ?: null; } catch (Exception) { $d = null; } return $d ? $d->getTimestamp() : null; },
    'date' => fn ($s) => app('validator')->make([], [])->validateDate('x', $s),
    'cff' => function ($f, $s) { $d = DateTime::createFromFormat('!'.$f, $s, new DateTimeZone('UTC')); return $d ? [$d->getTimestamp(), $d->format($f)] : false; },
    'dates2' => function ($s) { global $F; $w = fn ($n) => abs((float) $n) > 2 ** 53 ? 'فوق 2^53' : $n; return [$w($F['strtotime']($s)), $w($F['carbon']($s)), $F['date']($s), (function () use ($s) { try { $d = @Illuminate\Support\Facades\Date::parse($s) ?: null; } catch (Exception) { $d = null; } return $d ? (int) $d->format('u') : null; })()]; }, 'cff2' => function ($f, $s) { global $F; return $F['cff']($f, $s); },
    'dfmt' => fn ($f, $t) => (new DateTime('@'.$t))->setTimezone(new DateTimeZone('Asia/Muscat'))->format($f),
    'cff3' => function ($f, $s) { $d = DateTime::createFromFormat($f, $s, new DateTimeZone('Asia/Muscat')); return $d ? [abs((float) $d->getTimestamp()) > 2 ** 53 ? 'فوق 2^53' : $d->getTimestamp(), (int) $d->format('u')] : false; },
    'csv' => fn ($s) => str_getcsv($s, escape: '\\'),
    'snake' => fn ($s) => Str::snake($s), 'studly' => fn ($s) => Str::studly($s), 'ucfirst' => fn ($s) => Str::ucfirst($s), 'upper' => fn ($s) => Str::upper($s), 'lower' => fn ($s) => Str::lower($s),
    'is' => fn ($p, $s) => Str::is($p, $s), 'strtrim' => fn ($s) => Str::trim($s), 'trim' => fn ($s) => trim($s),
    'mblen' => fn ($s) => mb_strlen($s), 'strlen' => fn ($s) => strlen($s),
    'fstr' => fn ($x) => (string) $x, 'is_numeric' => fn ($s) => is_numeric($s), 'int' => fn ($s) => filter_var($s, FILTER_VALIDATE_INT),
    'toint' => fn ($x) => (int) $x,
    'loose' => fn ($a, $b) => $a == $b, 'same' => fn ($a, $b) => $a === $b,
    'cmp' => fn ($a, $b) => (string) $a <=> (string) $b,
    'bignum' => function ($a, $b) { return Brick\Math\BigNumber::of($a)->compareTo($b); },
    'jsonv' => fn ($s) => json_validate($s), 'jsond' => fn ($s) => json_decode($s, true), 'jsone' => function ($v) { $s = json_encode($v); if ($s === false) { throw new InvalidArgumentException(json_last_error_msg()); } return $s; },
    'url' => fn ($s) => Str::isUrl($s), 'email' => fn ($s) => app('validator')->make([], [])->validateEmail('x', $s, []),
    'email_rfc' => fn ($s) => app('validator')->make([], [])->validateEmail('x', $s, ['rfc']),
    'preg' => fn ($p, $s) => preg_match($p, $s) > 0,
    'norm' => fn ($s) => App\Http\Middleware\NormalizeNumbers::normalize($s), 'ascii' => fn ($s) => App\Support\Numerals::toAscii($s),
    'parsestr' => function ($s) { @parse_str($s, $o); return $o; },
    'safelink' => fn ($s) => App\Rules\SafeLink::allows($s), 'printer' => fn ($s) => App\Rules\PrinterAddress::allows($s), 'platmail' => fn ($s) => App\Rules\PlatformEmailDomain::matches($s),
    'scheme' => function ($s) { $r = parse_url($s, PHP_URL_SCHEME); return $r === false ? null : $r; },
    'forget' => function ($a, $k) { Illuminate\Support\Arr::forget($a, $k); return $a; },
    'aget' => fn ($a, $k) => Illuminate\Support\Arr::get($a, $k, '-'),
    'dget' => fn ($a, $k) => data_get($a, explode('.', $k), '-'),
    'dset' => function ($a, $k, $v) { return data_set($a, explode('.', $k), $v); },
    'waphone' => fn ($s) => App\Support\WhatsAppPhone::normalize($s), 'custphone' => fn ($s) => App\Support\CustomerPhone::refusal($s),
];
set_error_handler(function ($no, $msg) { if (! (error_reporting() & $no)) { return false; } throw new ErrorException($msg); });
$in = fopen($argv[1], 'r');
$out = fopen($argv[2], 'w');
while (($line = fgets($in)) !== false) {
    $v = json_decode($line, true, 8192, JSON_THROW_ON_ERROR);
    try {
        $r = ['r' => Codec::enc($F[$v['f']](...array_map(fn ($a) => Codec::dec($a), $v['a'])))];
    } catch (Throwable $e) {
        $r = ['t' => class_basename($e)];
    }
    fwrite($out, json_encode($r, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR, 8192)."\n");
}
