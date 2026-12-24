<?php
// ط0 — مولِّد مانيفست المسارات من Laravel المرجعيّ (نسخة laravel-ref المعزولة). قراءةٌ فقط: لا يكتب في القاعدة ولا يطلب شبكة.
//   php node-migration/manifest/generate.php  >  node-migration/manifest/routes.json   (يفعل ذلك generate.mjs)
// الناتج حتميّ: ترتيب ثابت (uri، ثمّ الطريقة، ثمّ الاسم)، بلا مسارات مطلقة ولا أوقات — فيصحّ تتبّع الفروق في git.
// ما يأتي من الانعكاس (reflection) حقيقيّ؛ أمّا الأعلام (writes_db…) فمسحٌ نصّيّ ثابت (heuristic) للمتحكّم ولما يستدعيه بمستوى واحد،
// وهي تحذير للمنسّق لا برهان: الاسم `flags_method` يوضّح ذلك في كلّ صفّ.
$poc = dirname(__DIR__);
$ref = getenv('ABAAD_LARAVEL_DIR') ?: $poc.'/laravel-ref';
require $ref.'/vendor/autoload.php';
$app = require $ref.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
if (config('database.connections.pgsql.port') != 54329 || config('database.connections.pgsql.database') === 'abaad') { fwrite(STDERR, "refusing: not an isolated database\n"); exit(2); }

use Illuminate\Routing\Route;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Database\Eloquent\Model;

const FLAG_PATTERNS = [
    'writes_db' => '/->(save|saveQuietly|create|createMany|update|updateQuietly|updateOrCreate|firstOrCreate|insert|insertGetId|upsert|delete|forceDelete|restore|increment|decrement|attach|detach|sync|syncWithoutDetaching|toggle|truncate|touch)\s*\(|::(create|insert|upsert|updateOrCreate|firstOrCreate|destroy|forceCreate)\s*\(|DB::(transaction|insert|update|delete|statement|unprepared)\b|->transaction\s*\(/',
    'dispatches_job' => '/\bdispatch(Sync|AfterResponse)?\s*\(|::dispatch(Sync|AfterResponse)?\s*\(|Bus::|Queue::push|Notification::(send|route)|->notify\s*\(|\bevent\s*\(|Event::dispatch/',
    'calls_http' => '/\bHttp::|GuzzleHttp|\bcurl_(init|exec)|file_get_contents\s*\(\s*[\'"]https?:|Meta(Graph|Client)|WhatsApp(Cloud|Client|Api)|Instagram(Client|Api)|Google(Client|Maps)|Stripe|Thawani|Twilio/',
    'touches_storage' => '/\bStorage::|->(store|storeAs|storePublicly|putFile|putFileAs)\s*\(|file_put_contents|\bunlink\s*\(|move_uploaded_file|->move\s*\(|response\(\)->(download|file)|->download\s*\(|->hasFile\s*\(|->file\s*\(|\bUploadedFile\b|Images?::|ImageService|Intervention/',
    'renders_pdf' => '/[Mm]pdf|Pdf::|PdfRenderer|Pdf[A-Z]\w*::|->pdf\s*\(|DomPDF|Snappy|->(output|stream)\s*\([^)]*\bpdf|application\/pdf/',
    'sends_mail' => '/\bMail::|Mailable|->(send|queue)\s*\(\s*new\s+\w*Mail|\bMail\\\\|Notification::send/',
];

$fileCache = [];
$lines = function (string $file) use (&$fileCache) { return $fileCache[$file] ??= file($file, FILE_IGNORE_NEW_LINES) ?: []; };
$body = function (ReflectionFunctionAbstract $m) use ($lines): string {
    $f = $m->getFileName(); if (! $f) return '';
    return implode("\n", array_slice($lines($f), $m->getStartLine() - 1, $m->getEndLine() - $m->getStartLine() + 1));
};
$useMap = function (string $file) use ($lines): array {
    $map = [];
    foreach ($lines($file) as $ln) { if (preg_match('/^use\s+([\w\\\\]+?)(?:\s+as\s+(\w+))?;/', $ln, $m)) { $map[$m[2] ?? substr(strrchr('\\'.$m[1], '\\'), 1)] = $m[1]; } }
    return $map;
};
$rel = function (?string $f) use ($ref): ?string { return $f ? ltrim(str_replace($ref, '', $f), '/') : null; };

// يجمع نصّ الإجراء + نصوص ما يستدعيه بمستوى واحد: $this->m() (الصنف نفسه وآباؤه)، Foo::m() و(new Foo)->m() لأصناف App\ من use
$expand = function (ReflectionMethod $rm) use ($body, $useMap): array {
    $text = $body($rm); $parts = [$text]; $seen = [];
    $cls = $rm->getDeclaringClass();
    if (preg_match_all('/\$this->(\w+)\s*\(/', $text, $mm)) {
        foreach (array_unique($mm[1]) as $name) {
            if ($cls->hasMethod($name) && ! isset($seen[$cls->name.'::'.$name])) { $seen[$cls->name.'::'.$name] = 1; $parts[] = $body($cls->getMethod($name)); }
        }
    }
    $uses = $useMap($rm->getFileName());
    if (preg_match_all('/\b([A-Z]\w+)::(\w+)\s*\(/', $text, $mm, PREG_SET_ORDER)) {
        foreach ($mm as $x) {
            $fq = $uses[$x[1]] ?? null;
            if ($fq && str_starts_with($fq, 'App\\') && class_exists($fq) && method_exists($fq, $x[2]) && ! isset($seen[$fq.'::'.$x[2]])) {
                $seen[$fq.'::'.$x[2]] = 1; $parts[] = $body(new ReflectionMethod($fq, $x[2]));
            }
        }
    }
    if (preg_match_all('/\bnew\s+([A-Z]\w+)\s*\(/', $text, $mm)) {
        foreach (array_unique($mm[1]) as $name) {
            $fq = $uses[$name] ?? null;
            if ($fq && str_starts_with($fq, 'App\\Support\\') && class_exists($fq)) { $seen[$fq] = 1; }
        }
    }
    return $parts;
};

$components = function (string $text): array {
    $out = [];
    if (preg_match_all('/(?:Inertia::render|inertia)\s*\(\s*[\'"]([^\'"]+)[\'"]/', $text, $m)) { $out = array_merge($out, $m[1]); }
    return array_values(array_unique($out));
};

$router = app('router');
$routes = [];
foreach ($router->getRoutes()->getRoutes() as $route) {
    /** @var Route $route */
    $action = $route->getAction();
    $uses = $action['uses'] ?? null;
    $isClosure = $uses instanceof Closure;
    $ctrl = null; $actionName = null; $file = null; $line = null; $rm = null;
    if ($isClosure) { $rf = new ReflectionFunction($uses); $file = $rf->getFileName(); $line = $rf->getStartLine(); $actionName = 'Closure'; $text = [$body($rf)]; }
    else {
        $ctrl = $action['controller'] ?? (is_string($uses) ? $uses : null);
        if (! $ctrl) { continue; }
        [$cls, $meth] = str_contains($ctrl, '@') ? explode('@', $ctrl, 2) : [$ctrl, '__invoke'];
        $actionName = $cls.'@'.$meth;
        if (str_contains($cls, 'Illuminate\\') || str_contains($cls, 'Laravel\\') || str_contains($cls, 'Inertia\\') || str_contains($cls, 'Livewire\\')) { continue; } // مسارات الحزم (--except-vendor)
        if (! class_exists($cls) || ! method_exists($cls, $meth)) { $routes[] = ['uri' => $route->uri(), 'broken_action' => $actionName]; continue; }
        $rm = new ReflectionMethod($cls, $meth); $file = $rm->getFileName(); $line = $rm->getStartLine(); $text = $expand($rm);
    }
    if ($file && str_contains($file, '/vendor/')) { continue; }
    $all = implode("\n", $text);

    // وسائط
    $mw = $route->gatherMiddleware(); $mwList = [];
    foreach ($mw as $m) { $mwList[] = is_string($m) ? $m : ($m instanceof Closure ? 'Closure' : get_debug_type($m)); }
    $resolved = [];
    foreach ($router->resolveMiddleware($mw, $route->excludedMiddleware()) as $m) { $resolved[] = is_string($m) ? $m : 'Closure'; }

    // معاملات المسار والربط الضمنيّ (نموذج) والتحقّق
    $bound = []; $formRequest = null;
    if ($rm) {
        foreach ($rm->getParameters() as $p) {
            $t = $p->getType();
            if ($t instanceof ReflectionNamedType && ! $t->isBuiltin()) {
                $tn = $t->getName();
                if (is_subclass_of($tn, FormRequest::class)) { $formRequest = $tn; }
                elseif (is_subclass_of($tn, Model::class)) { $bound[$p->getName()] = $tn; }
            }
        }
    }
    $params = [];
    foreach ($route->parameterNames() as $pn) {
        $camel = $pn; $model = $bound[$camel] ?? $bound[lcfirst(str_replace(' ', '', ucwords(str_replace(['_', '-'], ' ', $pn))))] ?? null;
        $table = null; $scoped = false; $softDeletes = false;
        if ($model && class_exists($model)) {
            try { $inst = new $model; $table = $inst->getTable(); $scoped = \Illuminate\Support\Facades\Schema::hasColumn($table, 'business_id'); $softDeletes = in_array(\Illuminate\Database\Eloquent\SoftDeletes::class, class_uses_recursive($model), true); } catch (Throwable $e) { }
        }
        $params[] = ['name' => $pn, 'optional' => (bool) preg_match('/\{'.preg_quote($pn, '/').'\?\}/', $route->uri()), 'model' => $model, 'table' => $table, 'tenant_scoped' => $scoped, 'soft_deletes' => $softDeletes, 'binding_field' => $route->bindingFieldFor($pn), 'where' => $route->wheres[$pn] ?? null];
    }
    $inlineValidation = (bool) preg_match('/->validate\s*\(|Validator::make|->validateWithBag|\$request->validated|Rule::/', $all);

    $flags = [];
    foreach (FLAG_PATTERNS as $k => $re) { $flags[$k] = (bool) preg_match($re, $all); }

    $methods = array_values(array_diff($route->methods(), ['HEAD']));
    foreach ($methods as $method) {
        $routes[] = [
            'key' => $method.' '.($route->getDomain() ? $route->getDomain() : '').'/'.ltrim($route->uri(), '/'),
            'method' => $method,
            'uri' => '/'.ltrim($route->uri(), '/'),
            'name' => $route->getName(),
            'domain' => $route->getDomain(),
            'middleware' => $mwList,
            'middleware_resolved' => $resolved,
            'action' => $actionName,
            'source' => $rel($file).':'.$line,
            'parameters' => $params,
            'inertia_components' => $components($all),
            'form_request' => $formRequest,
            'inline_validation' => $inlineValidation,
            'flags' => $flags,
            'flags_method' => 'static-scan: action body + one level ($this->m(), App\\Foo::m()); heuristic',
        ];
    }
}
usort($routes, fn ($a, $b) => [$a['uri'] ?? '', $a['method'] ?? '', $a['name'] ?? ''] <=> [$b['uri'] ?? '', $b['method'] ?? '', $b['name'] ?? '']);
// مسارات أضافتها رقع المرجع (laravel-patches/routes.append.php) لا توجد في main: تُوسَم كي لا تُحسب مسارات تطبيق
$patched = ['/session/resume', '/__t4c/slow'];
foreach ($routes as &$r) { $r['ref_patch'] = in_array($r['uri'] ?? '', $patched, true); }
unset($r);
echo json_encode(['generated_from' => 'laravel-ref (git archive HEAD + laravel-patches)', 'count' => count($routes), 'routes' => $routes], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT), "\n";
