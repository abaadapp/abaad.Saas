<?php
// C5 — أوراكلُ الدوالّ: يقرأ JSONL ‏{f, a} ويكتب {out} أو {throws}. الدوالُّ كلُّها في عمليّةٍ واحدة. العائمُ موسومٌ {"$f"} كما في auto/fn-oracle.php
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{Coupon, Customer, OrderItemAddon, RecipeItem};
use App\Support\{Baisa, Books, CouponLimits, CustomArrangement, CustomerFlags, Customers, Loyalty, Recipe, Search, TillRedemption, TillStock, VatLines};
use App\Support\Pos\TillCustomers;
$dec = function ($v) use (&$dec) { if (! is_array($v)) { return $v; } if (count($v) === 1 && array_key_exists('$f', $v)) { return (float) $v['$f']; } return array_map($dec, $v); };
$enc = function ($v) use (&$enc) { return is_float($v) ? ['$f' => $v == 0 ? '0' : sprintf('%.17g', $v)] : (is_array($v) ? array_map($enc, $v) : $v); };
$customer = fn (array $a) => (new Customer)->forceFill($a);
$F = [
    'fold' => fn ($s) => Search::fold($s), 'words' => fn ($s) => Search::words($s),
    'phoneNeedle' => fn ($s) => Customers::phoneNeedle($s), 'phoneKeys' => fn (...$a) => Customers::phoneKeys(...$a),
    'cap' => fn (...$a) => Loyalty::cap(...$a), 'claimed' => fn ($r) => Loyalty::claimedRules($r), 'follows' => fn (...$a) => Loyalty::follows(...$a), 'sameRules' => fn (...$a) => Loyalty::sameRules(...$a), 'quote' => fn (...$a) => Loyalty::quote(...$a),
    'bucketsFor' => fn ($n) => TillStock::bucketsFor($n), 'index' => fn ($r) => array_intersect_key(TillStock::index($r), ['b' => 1, 'h' => 1, 'v' => 1]), 'answer' => fn (...$a) => TillStock::answer(...$a),
    'birthday' => fn ($c, $day) => CustomerFlags::daysToBirthday($customer($c), Carbon\Carbon::parse($day)), 'context' => fn ($c, $s, $day) => CustomerFlags::context($customer($c), $s, Carbon\Carbon::parse($day)),
    'customerHash' => fn ($rows) => TillCustomers::hash($rows),
    'discountFor' => fn ($k, $s) => (new Coupon)->forceFill($k)->discountFor($s), 'identity' => fn ($c, $p) => CouponLimits::identity($c === null ? null : $customer($c), $p),
    'kept' => fn (...$a) => TillRedemption::kept(...$a), 'document' => fn (...$a) => VatLines::document(...$a)['tax'], 'baisa' => fn ($x) => Baisa::of($x),
    'effective' => fn ($q, $w) => (new RecipeItem)->forceFill(['quantity' => $q, 'wastage_percent' => $w])->effectiveQuantity(), 'units' => fn ($q) => Recipe::units($q),
    'json' => fn ($v, $o) => json_encode($v, (empty($o['u']) ? 0 : JSON_UNESCAPED_UNICODE) | (empty($o['s']) ? 0 : JSON_UNESCAPED_SLASHES) | (empty($o['z']) ? 0 : JSON_PRESERVE_ZERO_FRACTION)),
    'view' => fn ($d) => CustomArrangement::view($d), 'resumeFields' => fn ($d) => CustomArrangement::resumeFields($d),
];
$in = fopen($argv[1], 'r'); $out = fopen($argv[2], 'w');
while (($line = fgets($in)) !== false) {
    $c = json_decode($line, true, 512, JSON_THROW_ON_ERROR); app()->setLocale($c['l'] ?? 'ar');
    try { $r = ['out' => $enc($F[$c['f']](...array_map($dec, $c['a'])))]; } catch (Throwable $e) { $r = ['throws' => get_class($e)]; }
    fwrite($out, json_encode($r, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n");
}
