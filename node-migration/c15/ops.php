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
