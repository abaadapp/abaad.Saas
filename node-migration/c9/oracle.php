<?php
// C9 — أوراكلُ الدوالّ: كلُّ سطرٍ {c: صنف، m: دالّة، a: معاملات، l: لغة، s?: {متجر: إعدادات}} ⇒ {r: القيمة} أو {invalid: أخطاء} أو {abort: حالة} أو {throws: صنف}. يقرأ القاعدةَ ولا يكتب.
//   php c9/oracle.php in.jsonl out.jsonl
require dirname(__DIR__).'/t4/boot.php';
use App\Support\MarketingSettings;
[$_, $in, $out] = $argv; $f = fopen($out, 'w');
$plain = function ($v) use (&$plain) {
    if ($v instanceof Carbon\CarbonInterface) return $v->format('Y-m-d H:i:s');
    if ($v instanceof Illuminate\Support\HtmlString) return (string) $v;
    if ($v instanceof Illuminate\Support\Collection) $v = $v->all();
    if ($v instanceof Illuminate\Database\Eloquent\Model) return ['id' => $v->getKey()];
    return is_array($v) ? array_map($plain, $v) : $v;
};
foreach (file($in, FILE_IGNORE_NEW_LINES) as $line) {
    $x = json_decode($line, true); app()->setLocale($x['l'] ?? 'ar'); MarketingSettings::forget();
    $class = (str_starts_with($x['c'], 'App') ? '' : 'App\\Support\\').$x['c'];
    try {
        // دالّةُ PHP نفسُها، وملفٌّ بمحتواه
        if ($x['c'] === 'fn') { fwrite($f, json_encode(['r' => $x['m'](...$x['a'])], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE)."\n"); continue; }
        $m = new ReflectionMethod($class, $x['m']); $args = $x['a'];
        foreach ($args as $i => $a) {
            if (is_array($a) && isset($a['@products'])) $args[$i] = App\Models\Product::whereIn('id', $a['@products'])->get()->sortBy(fn ($p) => array_search($p->id, $a['@products']))->values();
            if (is_array($a) && isset($a['@file'])) { $args[$i] = sys_get_temp_dir().'/c9-oracle-'.getmypid(); file_put_contents($args[$i], $a['@file']); }
            if (is_array($a) && isset($a['@collect'])) $args[$i] = collect($a['@collect']);
            if (is_array($a) && isset($a['@t'])) $args[$i] = Carbon\CarbonImmutable::parse($a['@t'], config('app.timezone'));
            if (is_array($a) && isset($a['@business'])) $args[$i] = App\Models\Business::find($a['@business']);
        }
        $run = fn () => $m->invoke(null, ...$args);
        // إعداداتُ المتجر طبقةٌ فوق المحفوظ كما في المعاينة
        foreach ($x['s'] ?? [] as $bid => $site) $run = fn () => MarketingSettings::withOverlay((int) $bid, 'website', $site, $run);
        $r = ['r' => $plain($run())];
    } catch (Illuminate\Validation\ValidationException $e) { $r = ['invalid' => $e->errors()];
    } catch (Symfony\Component\HttpKernel\Exception\HttpException $e) { $r = ['abort' => $e->getStatusCode()];
    } catch (Throwable $e) { $r = ['throws' => true]; }
    fwrite($f, json_encode($r, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION | JSON_INVALID_UTF8_SUBSTITUTE)."\n");
}
