<?php

/** C15 — عمليّاتُ الأوراكل: اسمٌ ← رسمٌ بدوالّ Laravel نفسها. تقابلها c15/ops.mjs حرفًا */
use App\Http\Controllers\PdfController;
use App\Models\{Business, CustomerCreditNote, CustomerDebitNote, CustomerInvoice, CustomerPayment, DeliveryNote, GoodsReceiptNote, Order, PurchaseOrder, Quotation, SupplierInvoice};
use App\Support\{DocumentPaper, DocumentRenderer};
use Illuminate\Support\Facades\DB;

$doc = fn (string $type, string $model, string $for) => fn (array $v) => DocumentRenderer::generic($v['bid'], $type, DocumentPaper::$for($r = $model::findOrFail($v['id'])), $v['tpl'] ?? null, $r);

/** فعلُ متحكّمٍ كاملًا: الردُّ وما رُسم به (المحرّكُ مُسجِّل) وما كُتب في القاعدة */
$WATCH = ['activity_logs', 'document_links', 'platform_attachments', 'platform_documents', 'signup_request_documents', 'invoices'];
$snap = fn () => array_combine($WATCH, array_map(fn ($t) => collect(DB::select("select to_jsonb(t) as j from $t t".($t === 'activity_logs' ? ' order by id desc limit 3' : ' order by id')))->mapWithKeys(fn ($r) => [json_decode($r->j)->id => $r->j])->all(), $WATCH));
$rec = new class implements App\Support\Document\Pdf\Driver { public array $jobs = [];
    private function keep(array $j, string $name): Illuminate\Http\Response { $this->jobs[] = $j; $f = (new ReflectionMethod(App\Support\Document\Pdf\MpdfDriver::class, 'filename')); $o = (new ReflectionMethod(App\Support\Document\Pdf\MpdfDriver::class, 'original')); $file = $f->invoke(null, $name).'.pdf';
        return response('%PDF-', 200, ['Content-Type' => 'application/pdf', 'Content-Disposition' => 'inline; filename="'.$file.'"'."; filename*=UTF-8''".rawurlencode($o->invoke(null, $name).'.pdf')]); }
    public function sheet(string $html, string $name, array $preset, bool $landscape = false, ?string $runningHeader = null, ?string $context = null): Illuminate\Http\Response { return $this->keep(['kind' => 'sheet', 'html' => $html, 'w' => $preset['width'], 'h' => $preset['height'], 'top' => $preset['top'], 'side' => $preset['side'], 'landscape' => $landscape, 'header' => $runningHeader, 'context' => $context, 'locale' => app()->getLocale()], $name); }
    public function strip(string $html, string $name, int $widthMm): Illuminate\Http\Response { return $this->keep(['kind' => 'strip', 'html' => $html, 'widthMm' => $widthMm, 'locale' => app()->getLocale()], $name); }
    public function stripHeight(string $html, int $widthMm): float { return 100.0; } };
App\Support\Pdf::swap($rec);
$act = function (array $v) use ($rec, $snap) {
    $rec->jobs = []; $was = $snap(); $r = request();
    foreach ($v['cookies'] ?? [] as $k => $x) { $r->cookies->set($k, $x); }
    $args = array_map(fn ($a) => is_array($a) && isset($a['$req']) ? $r : (is_array($a) && isset($a['$model']) ? ('App\\Models\\'.$a['$model'])::findOrFail($a['id']) : $a), $v['args'] ?? []);
    if ($v['params'] ?? null) { $route = new Illuminate\Routing\Route('GET', '/', fn () => null); $route->bind($r); foreach ($v['params'] as $k => $x) { $route->setParameter($k, $x); } $r->setRouteResolver(fn () => $route); }
    $res = app('App\\Http\\Controllers\\'.$v['c'])->{$v['m']}(...$args);
    $body = $res instanceof Illuminate\View\View ? $res->render() : ($res instanceof Symfony\Component\HttpFoundation\Response ? (string) $res->getContent() : $res);
    // نوعُ صفحةِ HTML تكتبه Symfony عند الإرسال (Response::prepare)
    if ($res instanceof Illuminate\Http\Response && ! $res->headers->has('content-type') && $res->original instanceof Illuminate\Contracts\View\View) { $res->headers->set('Content-Type', 'text/html; charset=utf-8'); }
    $h = $res instanceof Symfony\Component\HttpFoundation\Response ? array_filter(array_map(fn ($k) => $res->headers->get($k), array_combine($hs = ['content-type', 'content-disposition', 'cache-control', 'x-robots-tag', 'location', 'content-security-policy', 'x-content-type-options'], $hs))) : [];
    $now = $snap(); $db = [];
    foreach ($now as $t => $rows) { foreach ($rows as $id => $j) { $old = $was[$t][$id] ?? null; if ($old === $j) { continue; } $a = json_decode($j, true); if ($old === null) { if ($t === 'activity_logs' && $was[$t] && $id < max(array_keys($was[$t]))) { continue; } unset($a['id']); ksort($a); $db[] = [$t, 'new', $a]; } else { $b = json_decode($old, true); $db[] = [$t, $id, array_filter($a, fn ($x, $k) => $x !== $b[$k], ARRAY_FILTER_USE_BOTH)]; } } }
    return ['status' => $res instanceof Symfony\Component\HttpFoundation\Response ? $res->getStatusCode() : 200, 'headers' => $h, 'body' => str_starts_with((string) $body, "PK\x03\x04") ? unzipped($body) : (mb_check_encoding((string) $body, 'UTF-8') ? $body : 'bin:'.strlen($body)), 'jobs' => $rec->jobs, 'db' => $db];
};

return [
    'act' => $act,
    'portal' => fn ($v) => App\Support\RibbonPortal\Paper::html(('App\\Models\\'.$v['model'])::with('items')->findOrFail($v['id'])),
    'sale' => fn ($v) => PdfController::saleHtml($v['bid'], Order::with('items')->findOrFail($v['id'])),
    'thermal' => fn ($v) => PdfController::saleHtml($v['bid'], Order::with('items.addons')->findOrFail($v['id']), true),
    'invoice' => fn ($v) => PdfController::customerInvoiceHtml($v['bid'], CustomerInvoice::with('items')->findOrFail($v['id'])),
    'preview' => fn ($v) => DocumentRenderer::preview($v['bid'], $v['type'], $v['tpl'] ?? null, $v['thermal'] ?? false),
    'delivery' => $doc('delivery', Order::class, 'forDelivery'),
    'purchase' => $doc('purchase', PurchaseOrder::class, 'forPurchase'),
    'grn' => $doc('grn', GoodsReceiptNote::class, 'forGrn'),
    'supplier_invoice' => $doc('supplier_invoice', SupplierInvoice::class, 'forSupplierInvoice'),
    'credit_note' => $doc('credit_note', CustomerCreditNote::class, 'forCreditNote'),
    // نداءُ دوالِّ البُناة مباشرةً بدفعةِ مُدخلات: [صنف، دالّة، وسائط، مُنشئ؟] — والخاصُّ منها بالانعكاس
    'fn' => function (array $v) {
        $fill = fn ($c, $x) => tap(new ('App\\Models\\'.$c), fn ($m) => $m->forceFill($x));
        $arg = fn ($a) => match (true) { ! is_array($a) => $a, isset($a['$req']) => request(), isset($a['$new']) => $fill($a['$new'], $a['attrs'] ?? []), isset($a['$news']) => new Illuminate\Database\Eloquent\Collection(array_map(fn ($x) => $fill($a['$news'], $x), $a['rows'])), isset($a['$scope']) => App\Support\PreparationScope::of(App\Models\User::find($a['$scope'][0]), $a['$scope'][1]), isset($a['$table']) => DB::table($a['$table']),
            isset($a['$model']) => tap(('App\\Models\\'.$a['$model'])::withoutGlobalScopes()->findOrFail($a['id']), fn ($m) => ($a['with'] ?? []) ? $m->load($a['with']) : null), isset($a['$big']) => Brick\Math\BigInteger::of($a['$big']), isset($a['$date']) => Illuminate\Support\Carbon::parse($a['$date']), isset($a['$obj']) => (object) $a['$obj'], isset($a['$rows']) => collect($a['$rows'])->map(fn ($r) => (object) $r), isset($a['$query']) => ('App\\Models\\'.$a['$query'])::query(), isset($a['$period']) => App\Support\ReportingPeriod::{$a['$period'][0]}(...array_slice($a['$period'], 1)), isset($a['$items']) => ('App\\Models\\'.$a['$items'])::whereIn('id', $a['ids'])->orderBy('id')->get(), default => $a };
        $out = [];
        foreach ($v['calls'] as [$c, $m, $args, $on]) {
            if ($c === '$sql') { $out[] = array_map(fn ($r) => $r->x, DB::select($m)); continue; } // ما كتبته النداءاتُ قبله في القاعدة
            $class = array_values(array_filter(["App\\Support\\$c", "App\\Models\\$c", "App\\$c"], 'class_exists'))[0]; $r = new ReflectionMethod($class, $m);
            try { $out[] = flat($r->invoke($r->isStatic() ? null : (str_starts_with($m, 'scope') || str_starts_with($c, 'Http') ? new $class : $arg($on)), ...array_map($arg, $args))); } catch (Throwable $e) { if ($e instanceof Illuminate\Database\QueryException) { throw $e; } $out[] = ['throws' => str_replace('NotFoundHttpException', 'HttpException', class_basename($e)), 'message' => $e->getMessage()]; }
        }

        return $out;
    },
    'debit_note' => $doc('credit_note', CustomerDebitNote::class, 'forDebitNote'),
    'customer_receipt' => $doc('customer_receipt', CustomerPayment::class, 'forCustomerReceipt'),
    'quotation' => $doc('quotation', Quotation::class, 'forQuotation'),
    'delivery_strip' => fn ($v) => DocumentRenderer::deliveryStrip($v['bid'], Order::findOrFail($v['id']), $v['width'] ?? 80),
];
/** ملفٌّ مضغوط: أجزاؤه بترتيبها ونصوصِها (الضغطُ نفسُه لا يُقارن) */
function unzipped(string $b): string
{
    $f = tempnam(sys_get_temp_dir(), 'c15'); file_put_contents($f, $b); $z = new ZipArchive; $z->open($f); $o = 'zip:';
    for ($i = 0; $i < $z->numFiles; $i++) { $o .= "\n== ".$z->getNameIndex($i)."\n".$z->getFromIndex($i); }
    $z->close(); unlink($f);

    return $o;
}
/** قيمةٌ تُقارَن: نموذجٌ باسمه ورقمه، وتاريخٌ نصًّا، وعددٌ كبيرٌ نصًّا */
function flat(mixed $x): mixed
{
    return match (true) { $x instanceof Illuminate\Database\Eloquent\Model => $x->exists ? class_basename($x).'#'.$x->getKey() : ['new' => class_basename((new ReflectionClass($x))->isAnonymous() ? get_parent_class($x) : $x), 'attributes' => flat($x->getAttributes()), 'relations' => flat($x->getRelations())], $x instanceof Illuminate\Database\Eloquent\Builder => $x->reorder()->orderBy('id')->pluck('id')->all(), $x instanceof App\Support\ReportingPeriod => ['period' => [$x->fromDate(), $x->toDate(), $x->label()]], $x instanceof App\Support\PreparationScope => ['scope' => flat($x->allowed)],
        $x instanceof Illuminate\Database\Grammar => class_basename($x), is_string($x) && str_starts_with($x, '%PDF') => 'pdf', $x instanceof Symfony\Component\HttpFoundation\Response => ['status' => $x->getStatusCode(), 'cd' => $x->headers->get('Content-Disposition'), 'body' => flat((string) $x->getContent())],
        $x instanceof DateTimeInterface => $x->format('Y-m-d H:i:s'), $x instanceof Brick\Math\BigNumber => 'big '.$x, $x instanceof Illuminate\Support\Collection => flat($x->all()), is_array($x) => array_map('flat', $x), $x instanceof BackedEnum => $x->value, is_object($x) => $x instanceof Stringable ? (string) $x : flat(get_object_vars($x)), default => $x };
}
