<?php

// C2 بند ٥ — يلتقط ما يصل محرّك PDF من مسارات Laravel الحقيقيّة: HTML والمقاس والخيارات، وناتج mPDF وزمنه وذاكرته.
// كلُّ ما يُكتب (فاتورةٌ طويلة) داخل معاملةٍ تُلغى. لا شيء يُرسل.   php c2/pdf/capture.php <مجلّد الإخراج>
require dirname(__DIR__, 2).'/t4/boot.php';
use App\Models\{Branch, Business, Customer, CustomerInvoice, Order, Product, User};
use App\Support\{CustomerInvoices, Pdf};
use App\Support\Document\Pdf\{Driver, MpdfDriver};
use Illuminate\Http\{Request, Response};
use Illuminate\Support\Facades\{Auth, Cache, DB};
$dir = $argv[1] ?? dirname(__DIR__, 2).'/results/c2-pdf'; @mkdir($dir, 0777, true);
config(['session.driver' => 'array', 'cache.default' => 'array']);
Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::except(['*']);
$rec = new class($dir) implements Driver {
    public string $name = ''; public array $log = [];
    public function __construct(private string $dir) {}
    private function keep(string $kind, array $spec, string $html, callable $draw): Response {
        $draw(); // تسخين الخطوط والمخبأ
        gc_collect_cycles(); memory_reset_peak_usage(); $m0 = memory_get_usage(); $t = hrtime(true); $r = $draw(); $ms = (hrtime(true) - $t) / 1e6; $peak = memory_get_peak_usage() - $m0;
        file_put_contents("{$this->dir}/{$this->name}.html", $html); file_put_contents("{$this->dir}/{$this->name}.mpdf.pdf", $r->getContent());
        $this->log[$this->name] = $spec + ['kind' => $kind, 'locale' => app()->getLocale(), 'htmlBytes' => strlen($html), 'mpdf' => ['ms' => round($ms, 1), 'peakMB' => round($peak / 1048576, 1), 'bytes' => strlen($r->getContent())]];
        return $r;
    }
    public function sheet(string $html, string $name, array $preset, bool $landscape = false, ?string $runningHeader = null, ?string $context = null): Response { return $this->keep('sheet', compact('preset', 'landscape', 'runningHeader', 'context'), $html, fn () => (new MpdfDriver)->sheet($html, $name, $preset, $landscape, $runningHeader, $context)); }
    public function strip(string $html, string $name, int $widthMm): Response { return $this->keep('strip', compact('widthMm') + ['heightMm' => (new MpdfDriver)->stripHeight($html, $widthMm)], $html, fn () => (new MpdfDriver)->strip($html, $name, $widthMm)); }
    public function stripHeight(string $html, int $widthMm): float { return (new MpdfDriver)->stripHeight($html, $widthMm); }
};
Pdf::swap($rec);
$http = app(Illuminate\Contracts\Http\Kernel::class); $owner = User::where('email', 'admin_a@poc.test')->firstOrFail();
$get = function (string $name, string $uri, string $locale = 'ar') use ($http, $owner, $rec) {
    Cache::flush(); DB::table('users')->where('id', $owner->id)->update(['locale' => $locale]); Auth::guard('web')->setUser($owner->fresh()); $rec->name = $name;
    $r = Request::create($uri, 'GET', [], [], [], ['HTTP_ACCEPT' => 'text/html']); $s = app('session')->driver(); $s->flush(); $s->start();
    $res = $http->handle($r); echo str_pad($name, 22).$res->getStatusCode().' '.($res->headers->get('Content-Type')).' '.strlen((string) $res->getContent())."\n";
    if ($res->getStatusCode() !== 200) { echo mb_substr(strip_tags((string) $res->getContent()), 0, 400)."\n"; }
};
DB::beginTransaction();
try {
    Auth::setUser($owner); $b = Branch::where('business_id', 1)->orderBy('id')->first();
    $c = Customer::where('business_id', 1)->where('name', 'فندق الواحة')->first();
    $items = []; $names = ['باقة ورد أحمر "فاخرة" ٢٥ ساقًا', 'Red rose bouquet (25 stems)', 'صندوق هدايا — مقاس L', 'شريط ساتان ٣٫٥ سم × 10 م', 'توصيل ليوم 14/02 الساعة 6:30 م', 'Lama حقيبة رقم #A-102'];
    for ($i = 0; $i < 46; $i++) { $items[] = ['description' => $names[$i % 6].' '.($i + 1), 'quantity' => 1 + $i % 5, 'unit_price' => round(1.005 * ($i + 1), 3)]; }
    $inv = CustomerInvoices::issue(CustomerInvoices::create(1, $c, ['issued_at' => now()->toDateString(), 'branch_id' => $b->id, 'notes' => 'ملاحظةٌ طويلة فيها رقم +968 9211 0001 وبريد test@example.com ونسبة 5٪.'], $items, $owner->id), $owner->id);
    $short = CustomerInvoices::issue(CustomerInvoices::create(1, $c, ['issued_at' => now()->toDateString(), 'branch_id' => $b->id], array_slice($items, 0, 3), $owner->id), $owner->id);
    $o = Order::where('business_id', 1)->whereNotNull('customer_id')->where('discount', '>', 0)->withCount('items')->orderByDesc('items_count')->orderByDesc('id')->first();
    foreach (['ar', 'en'] as $l) {
        $get("invoice-long-{$l}", "/admin/customer-invoices/{$inv->id}/pdf?expected_business_id=1", $l);
        $get("receipt80-{$l}", "/pos/receipt/{$o->number}/pdf?expected_business_id=1", $l);
        $get("report-wide-{$l}", '/admin/reports/orders/export/pdf?expected_business_id=1&range=all', $l);
    }
    $get('invoice-short-ar', "/admin/customer-invoices/{$short->id}/pdf?expected_business_id=1");
    $get('tax-invoice-ar', "/admin/orders/{$o->number}/tax-invoice?expected_business_id=1");
    $get('weekly-ar', '/admin/reports/branchesWeekly/export/pdf?expected_business_id=1');
} finally { DB::rollBack(); }
file_put_contents("$dir/docs.json", json_encode($rec->log, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)); foreach ($rec->log as $k => $v) { echo $k.' '.json_encode($v['mpdf'])."\n"; }
