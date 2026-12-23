<?php
/**
 * C1 — جردٌ مولَّد لكلّ مواضع التحقّق من المدخلات في app/ وroutes/ (لا يُحرَّر ناتجه باليد).
 *
 *   php c1/inventory.php            يكتب c1/rules.json (المواضع ومجموعات قواعدها المقيَّمة فعلًا) ويطبع ملخّصًا
 *
 * لكلّ موضع: ملف:سطر، الصنف@الدالّة، نصّ القواعد كما كُتب، والقواعد **مقيَّمةً** (تنفيذ تعبير القواعد نفسه بشريحةٍ خلفيّة
 * للمتغيّرات التي يقرؤها) مع الرسائل وأسماء الحقول باللغتين. ما يعتمد على المدخل أو الحالة يُقيَّم بأكثر من سياق (c1/contexts.php).
 * القراءة من القاعدة المعزولة وحدها، داخل معاملةٍ تُلغى.
 */
ini_set('memory_limit', '2G'); // شجرات الصياغة لكلّ app/ معًا
require __DIR__.'/lib/sites.php';

C1\Sites::$env = (int) (getenv('C1_ENV') ?: 1);
$sites = C1\Sites::scan();
$out = ['generated_by' => 'c1/inventory.php', 'laravel_commit' => trim((string) @file_get_contents(base_path('.source-commit'))), 'sites' => []];
$fail = [];
$counts = [];
foreach ($sites as $site) {
    $sets = C1\Sites::evaluate($site);
    $row = ['id' => $site['id'], 'at' => $site['file'].':'.$site['line'], 'in' => $site['class'].'@'.$site['function'], 'kind' => $site['kind'], 'source' => $site['source'], 'sets' => []];
    foreach ($sets as $set) {
        if (isset($set['error'])) {
            $fail[] = $site['id'].'  ['.$set['context'].'] '.$set['error'];
            $row['sets'][] = $set;

            continue;
        }
        $row['sets'][] = $set;
    }
    if ($r = C1\Sites::reviewed($site['id'])) {
        $row['reviewed'] = $r;
    }
    // عدّ القواعد: مرّةً لكلّ (موضع، حقل، قاعدة)
    $seen = [];
    foreach ($row['sets'] as $set) {
        foreach ($set['rules'] ?? [] as [$attr, $node]) {
            foreach (C1\Sites::ruleNames($node) as $n) {
                if (! isset($seen["$attr|$n"])) {
                    $seen["$attr|$n"] = true;
                    $counts[$n] = ($counts[$n] ?? 0) + 1;
                }
            }
        }
    }
    $out['sites'][] = $row;
}
arsort($counts);
$out['rule_counts'] = $counts;
$out['custom_rule_classes'] = array_values(array_map(fn ($f) => 'App\\Rules\\'.basename($f, '.php'), glob(app_path('Rules/*.php'))));
$out['validator_extend_uses'] = C1\Sites::$extends;
file_put_contents(C1\Sites::$env === 1 ? __DIR__.'/rules.json' : __DIR__.'/results/rules-env2.json', json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_PRESERVE_ZERO_FRACTION | JSON_THROW_ON_ERROR)."\n");
$ok = count(array_filter($out['sites'], fn ($s) => array_filter($s['sets'], fn ($x) => ! isset($x['error']))));
printf("sites=%d evaluated=%d distinct_rules=%d\n", count($sites), $ok, count($counts));
foreach ($counts as $k => $v) {
    echo "  $k=$v";
}
echo "\n";
foreach ($fail as $f) {
    echo "UNEVALUATED $f\n";
}
exit($fail ? 1 : 0);
