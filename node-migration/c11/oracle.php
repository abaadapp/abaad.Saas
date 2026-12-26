<?php
// C11 — أوراكلُ الدوالّ: سطرُ JSON لكلّ حالة ← سطرُ ناتج.   php c11/oracle.php <النوع> <in> <out>
// الخاصُّ من الدوالّ يُستدعى انعكاسًا، والنماذجُ تُبنى في الذاكرة بلا حفظ.
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{GoodsReceiptNote, GoodsReceiptNoteItem, PurchaseOrder, PurchaseOrderItem, SupplierInvoice, SupplierSettlement, BankAccount};
use App\Support\{GoodsReceipts, PurchaseOrderTotals, PurchaseUnits, SupplierBillMode, SupplierBillState, SupplierPayments, SupplierSettlements, LocalName, NameTransliterator, Sheet, Paper, Color, DocumentPaper};
use App\Support\Document\Theme;
use App\Http\Controllers\Admin\SupplierExportController;
[, $kind, $in, $out] = $argv;
$private = function (string $class, string $method) { $m = new ReflectionMethod($class, $method); return fn (...$a) => $m->invoke($m->isStatic() ? null : new $class, ...$a); };
$items = fn (array $rows) => collect($rows)->map(fn ($r) => (new PurchaseOrderItem)->forceFill($r))->keyBy('id');
$lines = fn (array $rows) => collect($rows)->map(fn ($r) => (new GoodsReceiptNoteItem)->forceFill($r));
$invoice = fn (array $r) => (new SupplierInvoice)->forceFill($r);
// «الآن» ظهرُ اليوم لئلّا يختلف الجانبان بثانية؛ ومع ساعةٍ مثبَّتة (clock.mjs) هي الساعةُ نفسُها
$noon = fn () => getenv('C11_CLOCK') ? null : Illuminate\Support\Carbon::setTestNow(Illuminate\Support\Carbon::now()->setTime(10, 11, 12));
$run = [
    'compute' => fn ($c) => PurchaseOrderTotals::compute($c[0], (float) $c[1], (float) $c[2], (float) $c[3]),
    'line' => fn ($c) => PurchaseOrderTotals::line($c),
    'netUnitCost' => fn ($c) => PurchaseOrderTotals::netUnitCost((float) $c[0], (float) $c[1], $c[2] === null ? null : (float) $c[2]),
    'baseQuantity' => fn ($c) => PurchaseOrderTotals::baseQuantity((float) $c[0], $c[1] === null ? null : (float) $c[1]),
    'itemValue' => fn ($c) => $private(GoodsReceipts::class, 'itemValue')((new PurchaseOrderItem)->forceFill($c[0]), (float) $c[1]),
    'lineValue' => fn ($c) => array_map(fn ($l) => $private(GoodsReceipts::class, 'lineValue')((new GoodsReceiptNoteItem)->forceFill($l), $items($c[0])), $c[1]),
    'received' => fn ($c) => $private(GoodsReceipts::class, 'receivedValueBefore')($items($c)),
    'taxShares' => function ($c) use ($private, $items, $lines) { config(['app.c11_vat' => $c[3]]); $po = (new PurchaseOrder)->forceFill(['tax' => $c[0]]); $note = (new GoodsReceiptNote)->forceFill(['business_id' => $c[3] ? 900001 : 900002]); return (object) $private(GoodsReceipts::class, 'taxShares')($note, $po, $items($c[1]), $lines($c[2])); },
    'allocate' => function ($c) use ($invoice) { try { return (object) SupplierSettlements::allocate(new Illuminate\Database\Eloquent\Collection(array_map($invoice, $c[0])), (float) $c[1]); } catch (RuntimeException $e) { return $e->getMessage(); } },
    'lineKey' => fn ($c) => SupplierSettlements::lineKey($c[0], $c[1]),
    'fingerprint' => fn ($c) => SupplierPayments::fingerprint($c[0], $c[1], (float) $c[2], Illuminate\Support\Carbon::parse($c[3]), $c[4], $c[5]),
    'mode' => fn ($c) => $private(SupplierBillMode::class, 'parse')($c),
    'state' => function ($c) use ($invoice) { Illuminate\Support\Carbon::setTestNow($c[2]); $i = $invoice($c[0]); $i->setRelation('settlement', (new SupplierSettlement)->forceFill(['month' => $c[1]])); return SupplierBillState::of($i); },
    'settlementState' => fn ($c) => SupplierSettlements::state((new SupplierSettlement)->forceFill(['status' => $c[0]]), $c[1]),
    'readyAt' => fn ($c) => SupplierSettlements::readyAt($c)->toIso8601String(),
    'localName' => fn ($c) => LocalName::apply($c),
    'toArabic' => fn ($c) => NameTransliterator::toArabic($c),
    'displayName' => fn ($c) => (new BankAccount)->forceFill($c)->displayName(),
    'blade' => function ($c) { [$op, $v] = $c; return match ($op) {
        'str' => (string) $v, 'bool' => (bool) $v, 'num' => (float) $v, 'int' => (int) $v, 'filled' => filled($v), 'or' => $v ?: 'بديل', 'e' => e($v),
        'count' => count($v), 'values' => array_values($v), 'entries' => array_map(null, array_keys($v), array_values($v)), 'filter' => array_values(array_filter($v)),
        'where' => collect($v)->firstWhere('due', true)['n'] ?? null, 'whereText' => collect($v)->firstWhere('n', 'x')['due'] ?? null, 'contains' => collect($v)->contains(fn ($r) => $r['due'] ?? null),
        'replace' => str_replace($v[0], $v[1], $v[2]), 'split' => preg_split($v[0], $v[1]), 'match' => (object) preg_match($v[0], $v[1], $m) ? ($m[0] ?? null) : null,
        'brand' => Paper::brand($v[0], $v[1]),
    }; },
    'pair' => fn ($c) => Paper::pair($c),
    'dirOf' => fn ($c) => Paper::dirOf($c[0], $c[1]),
    'tokens' => fn ($c) => Theme::tokens(['primary' => $c[0], 'accent' => $c[1]], (float) $c[2]),
    'fileKind' => fn ($c) => (new finfo(FILEINFO_MIME_TYPE))->buffer(base64_decode($c)),
    'float14' => fn ($c) => (string) (float) $c,
    'quantity' => fn ($c) => DocumentPaper::qty($c),
    'packing' => fn ($c) => $private(DocumentPaper::class, 'packing')($c[0], $c[1]),
    'detect' => fn ($c) => $private(SupplierExportController::class, 'detectColumns')($c),
    'sheet' => function ($c) { $f = tempnam(sys_get_temp_dir(), 'c11'); file_put_contents($f, base64_decode($c)); try { return Sheet::rows($f); } catch (App\Support\SheetRefused $e) { return 'refused: '.$e->getMessage(); } catch (Throwable) { return 'unreadable'; } finally { unlink($f); } },
    // قيمُ الجدول بنصّها كما يقرؤها الاستيراد
    'formats' => $text = function ($c) { $f = tempnam(sys_get_temp_dir(), 'c11'); file_put_contents($f, base64_decode($c)); try { return array_map(fn ($r) => array_map(fn ($v) => $v === null || is_bool($v) ? $v : (string) $v, $r), Sheet::rows($f)); } catch (App\Support\SheetRefused $e) { return 'refused: '.$e->getMessage(); } catch (Throwable $e) { return getenv('C11_WHY') ? 'unreadable: '.$e->getMessage() : 'unreadable'; } finally { unlink($f); } },
    'named' => $text,
    'limits' => fn ($c) => ($v = $text($c)) && is_array($v) && count($v) > 200 ? [count($v), count($v[0]), $v[0], array_slice($v, -3)] : $v,
    'xlsFormulas' => fn ($c) => $text($c), 'xlsxFormulas' => fn ($c) => $text($c),
    'detect8' => fn ($c) => App\Support\SafeAttachment::detect(substr(base64_decode($c), 0, 8192)),
    'disposition' => function ($c) { try { $r = new Symfony\Component\HttpFoundation\ResponseHeaderBag; return $r->makeDisposition($c[0], $c[1], str_replace('%', '', Illuminate\Support\Str::ascii($c[1]))); } catch (InvalidArgumentException) { return 'threw'; } },
    'trailing' => fn ($c) => $text(base64_encode($c)),
    'formulas' => fn ($c) => $text(base64_encode($c)),
    'columnDate' => function ($c) use ($noon) { $noon(); $m = (new PurchaseOrder)->forceFill([]); $m->ordered_at = $c; return $m->getAttributes()['ordered_at']; },
    'parseDate' => function ($c) use ($noon) { $noon(); $d = Illuminate\Support\Carbon::parse($c); return [$d->toDateString(), $d->format('H:i:s'), $d->getTimestamp()]; },
];
if ($kind === 'taxShares') { // متجران لا وجودَ لهما في القاعدة: أحدُهما مسجَّلٌ في الضريبة بإعداده — في معاملةٍ لا تُلتزم
    DB::beginTransaction(); DB::statement('set local session_replication_role = replica');
    foreach ([900001 => '1', 900002 => '0'] as $b => $v) { DB::table('settings')->insert(['business_id' => $b, 'key' => 'vat_enabled', 'value' => $v]); }
}
ini_set('memory_limit', '1G'); // آلافُ الملفّات في عمليّةٍ واحدة
$fn = $run[$kind]; $fh = fopen($out, 'w');
foreach (file($in, FILE_IGNORE_NEW_LINES) as $n => $l) {
    if ($n % 50 === 0) gc_collect_cycles();
    $c = json_decode($l, true);
    if (is_array($c) && array_key_exists('__en', $c)) { app()->setLocale('en'); $c = $c['__en']; } else { app()->setLocale('ar'); }
    fwrite($fh, json_encode($fn($c), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR)."\n");
}
