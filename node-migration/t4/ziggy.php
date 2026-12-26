<?php
// خطوة بناء: خريطةُ مسارات Laravel (t4/data/ziggy.json) من الشيفرة وحدها — بلا قاعدة بيانات ولا بذر، فتوافق الالتزامَ الذي بُني منه.
//   php t4/ziggy.php <جذر Laravel وفيه vendor> <الملفّ الناتج>
// t4/oracle.php يكتب الملفَّ نفسه لكنّه يبذر ويرفض كلَّ قاعدةٍ غير معزولة، فلا يصلح لبناء الإنتاج.
// مسارُ demo.login وحده يتبع البيئة (app.demo_login)، فيغيب عن البناء بلا .env كما يغيب عن الإنتاج.
if ($argc !== 3 || ! is_file("$argv[1]/vendor/autoload.php")) {
    fwrite(STDERR, "FAIL ziggy: php ziggy.php <laravel root with vendor> <out.json>\n");
    exit(1);
}
[, $root, $out] = $argv;
require "$root/vendor/autoload.php";
$app = require "$root/bootstrap/app.php";
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$map = (new Tighten\Ziggy\Ziggy)->toArray();
$json = json_encode($map, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
if (! is_dir(dirname($out)) && ! mkdir(dirname($out), 0755, true) || file_put_contents($out, $json) !== strlen($json)) {
    fwrite(STDERR, "FAIL ziggy: cannot write $out\n");
    exit(1);
}
echo 'ok  ziggy '.count($map['routes'])." routes\n";
