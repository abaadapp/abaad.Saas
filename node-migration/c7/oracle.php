<?php
// C7 — أوراكلُ الدوالّ: سطرٌ {f, a} ⇒ سطرٌ {o} أو {t}. الدوالُّ الخاصّة تُنادى بالانعكاس كما هي.   php c7/oracle.php < in.jsonl > out.jsonl
require dirname(__DIR__).'/t4/boot.php';
use App\Http\Controllers\Admin\BankStatementController;
use App\Models\BankAccount;
use App\Models\FixedAsset;
use App\Models\PayrollLine;
use App\Support\EndOfService;
use App\Support\PayrollMoney;
use App\Support\PenaltyRules;
use App\Support\Receivables;
use App\Support\Sheet;
use App\Support\SocialProtection;
use Illuminate\Support\Carbon;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\IOFactory;

$private = fn ($name) => fn (...$a) => (new ReflectionMethod(BankStatementController::class, $name))->invoke(new BankStatementController, ...$a);
$file = function (string $bytes) { $p = tempnam(sys_get_temp_dir(), 'c7'); file_put_contents($p, $bytes); return $p; };
$sheet = function (string $path) { try { return Sheet::spreadsheet($path)->getActiveSheet()->toArray(null, true, true, false); } finally { unlink($path); } };
$fns = [
    'of' => fn ($v) => PayrollMoney::of($v),
    'dec' => fn ($v) => PayrollMoney::dec($v),
    'percent' => fn ($b, $r) => PayrollMoney::percent($b, $r),
    'divide' => fn ($b, $n) => PayrollMoney::divide($b, $n),
    'accrual' => fn ($b) => EndOfService::accrual($b),
    'penalty' => fn ($i, $b, $d) => PenaltyRules::problem($i, $b, $d),
    'social' => fn ($rows, $b, $al) => SocialProtection::compute(collect($rows)->map(fn ($r) => (object) $r), $b, $al),
    'net' => fn ($l) => (new PayrollLine($l))->computeNet(),
    'remaining' => fn ($l) => (new PayrollLine($l))->remaining(),
    'due' => fn ($a, $t) => (new FixedAsset($a))->dueThrough(Carbon::parse($t)->endOfMonth()),
    'monthly' => fn ($a) => (new FixedAsset($a))->monthlyDepreciation(),
    'bucket' => fn ($d) => Receivables::bucketOf($d),
    'overdue' => fn ($due, $now) => max(0, (int) Carbon::parse($due)->endOfDay()->diffInDays(Carbon::parse($now), absolute: false)),
    'name' => fn ($a) => (new BankAccount($a))->displayName(),
    'column' => fn ($v) => (new BankAccount(['opening_date' => $v]))->getAttributes()['opening_date'] === null ? null : substr((new BankAccount(['opening_date' => $v]))->getAttributes()['opening_date'], 0, 10),
    'detect' => $private('detectColumns'),
    'amount' => $private('rowAmount'),
    'date' => $private('parseDate'),
    'print' => $private('fingerprint'),
    'csv' => fn ($b64) => $sheet($file(base64_decode($b64))),
    // ملفٌّ يكتبه PhpSpreadsheet (XLSX وXLS وODS): يُعاد مع قراءة Laravel له
    'written' => function ($rows, $as) use ($file, $sheet) {
        $book = new Spreadsheet;
        foreach ($rows as $r => $row) foreach ($row as $c => $v) if ($v !== null) $book->getActiveSheet()->getCell([$c + 1, $r + 1])->setValue($v);
        $p = $file(''); IOFactory::createWriter($book, $as)->save($p); $bytes = file_get_contents($p);
        return ['file' => base64_encode($bytes), 'rows' => $sheet($p)];
    },
];
app()->setLocale('ar');
while (($line = fgets(STDIN)) !== false) {
    $v = json_decode($line, true);
    try { $o = ['o' => $fns[$v['f']](...$v['a'])]; } catch (Throwable $e) { $o = ['t' => get_class($e).': '.$e->getMessage()]; }
    echo json_encode($o, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_PARTIAL_OUTPUT_ON_ERROR), "\n";
}
