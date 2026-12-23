<?php
/**
 * C1 — أوراكل المواضع: التحقّق الحقيقيّ في Laravel بالقواعد والرسائل وأسماء الحقول **الحيّة** لكلّ موضع (تُقيَّم من شيفرة المتحكّم نفسها، لا من الجرد)
 * على متّجهاتٍ ولّدها c1/parity.mjs.    php c1/oracle.php in.jsonl out.jsonl
 * السطر: {s: معرّف الموضع, c: السياق, l: اللغة, d: البيانات}  أو  {r: [[حقل، قواعد]…], m, a, l, d} لمجموعةٍ مكتوبة باليد.
 */
ini_set('memory_limit', '2G');
require __DIR__.'/lib/sites.php';
require __DIR__.'/lib/codec.php';
use C1\Codec;
use C1\Sites;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;

$dir = __DIR__.'/results/files/';
$file = fn ($f) => new UploadedFile(($f['error'] ?? 0) ? '' : $dir.$f['path'], $f['name'], $f['type'] ?? null, $f['error'] ?? 0, true);
$live = [];
$first = (string) fgets(fopen($argv[1], 'r'));
foreach (str_starts_with($first, '{"r"') ? [] : Sites::scan() as $site) {
    Sites::evaluate($site, $l);
    $live[$site['id']] = $l;
}
$user = App\Models\User::find(3);
$user->password = Illuminate\Support\Facades\Hash::driver('bcrypt')->make('c1-Current-9', ['rounds' => 4]);
auth()->setUser($user);

// أسطرُ لغةٍ لا يحملها ملفّ النظام كي تُختبر أسبقيّتها: validation.custom وvalidation.values (نظيرها في parity.mjs)
if (str_starts_with($first, '{"r"')) {
    foreach (['ar', 'en'] as $l) {
        app('translator')->get('validation.required', [], $l);
        app('translator')->addLines(['validation.custom' => ['cust' => ['required' => 'C req :attribute', 'max' => ['numeric' => 'C num :max', 'string' => 'C str']], 'cw.*.x' => ['required' => 'C wild :attribute']], 'validation.values' => ['st' => ['a' => 'قيمة أ']]], $l);
    }
}
/** قواعد كائنيّة في مجموعةٍ مكتوبة: ‎@closure:رسالة‎ و‎@safelink‎ و‎@password:n‎ */
$rule = fn ($r) => ! is_string($r) || ! str_starts_with($r, '@') ? $r : match (true) {
    str_starts_with($r, '@closure:') => function ($a, $v, $fail) use ($r) { foreach (explode('+', substr($r, 9)) as $m) { $fail($m); } },
    str_starts_with($r, '@boutique:') => App\Support\Boutiques::refuseNewLink(...array_map(fn ($x) => $x === '-' ? null : (int) $x, array_slice(explode(':', $r), 1))),
    str_starts_with($r, '@phone:') => App\Support\Customers::phoneRule(...array_map(fn ($x) => $x === '-' ? null : (int) $x, array_slice(explode(':', $r), 1)))[3],
    str_starts_with($r, '@archived:') => function ($a, $v, $fail) use ($r) {
        [$bid, $keep] = array_map(fn ($x) => $x === '-' ? null : (int) $x, array_slice(explode(':', $r), 1));
        if ($why = App\Support\BoutiqueHistory::newLinkRefusal($bid, $v, $keep)) {
            $fail($why);
        }
    },
    str_starts_with($r, '@pw:') => array_reduce(explode(',', substr($r, 4)), fn ($p, $m) => $m === '' ? $p : $p->$m(), Illuminate\Validation\Rules\Password::min(2)),
    str_starts_with($r, '@q:') => [
        fn () => Illuminate\Validation\Rule::exists('products', 'id')->where(fn ($q) => $q->whereIn('id', [990001, 990003])),
        fn () => Illuminate\Validation\Rule::exists('products', 'id')->whereIn('id', []),
        fn () => Illuminate\Validation\Rule::exists('products', 'id')->whereNotIn('id', []),
        fn () => Illuminate\Validation\Rule::exists('products', 'id')->whereNotIn('id', [990001]),
        fn () => Illuminate\Validation\Rule::exists('products', 'id')->where(fn ($q) => $q->where('sku', 'like', 'C1SKU%1')->orWhere(fn ($w) => $w->whereNotNull('deleted_at')->where('business_id', '<>', 2))),
        fn () => Illuminate\Validation\Rule::unique('products', 'sku')->where(fn ($q) => $q->whereNull('deleted_at')->where('tracks_stock', true))->ignore(990003),
        fn () => Illuminate\Validation\Rule::unique('products', 'sku')->where(fn ($q) => $q),
    ][(int) substr($r, 3)](),
    $r === '@safelink' => new App\Rules\SafeLink,
    default => Illuminate\Validation\Rules\Password::min((int) substr($r, 10))->letters()->numbers()->mixedCase()->symbols()->max(12),
};
$in = fopen($argv[1], 'r');
$out = fopen($argv[2], 'w');
while (($line = fgets($in)) !== false) {
    $v = json_decode($line, true, 512, JSON_THROW_ON_ERROR);
    app()->setLocale($v['l']);
    [$rules, $messages, $attributes] = isset($v['s']) ? $live[$v['s']][$v['c']][$v['l']] : [array_combine(array_map('strval', array_column($v['r'], 0)), array_map(fn ($x) => is_array($x) ? array_map($rule, $x) : $x, array_column($v['r'], 1))), Codec::dec($v['m']), Codec::dec($v['a'])];
    $data = Codec::dec($v['d'], $file);
    try {
        $x = validator($data, $rules, $messages, $attributes);
        try {
            $r = ['ok' => Codec::enc($x->validate())];
        } catch (ValidationException $e) {
            $r = ['e' => array_map(fn ($k, $m) => [Codec::enc((string) $k), array_map(Codec::enc(...), $m)], array_keys($e->errors()), $e->errors()), 'm' => Codec::enc($e->getMessage())];
        }
    } catch (Throwable $e) {
        $r = ['t' => class_basename($e), 'why' => mb_substr($e->getMessage(), 0, 160)];
    }
    fwrite($out, json_encode($r, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n");
}
