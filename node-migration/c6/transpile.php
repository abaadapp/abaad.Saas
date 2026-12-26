<?php

/**
 * C6 — يولّد server/app/invoices/generated بمولّد C15 نفسه (c15/gen) وبجذوره، ومعها أفعالُ القراءة والصفحاتُ العامّة لهذا القسم.
 * الشجرةُ أوسعُ من شجرة C15 لا بديلَ عنها: تُسجَّل نماذجُها بعدها فتقرأ الشجرتان النموذجَ نفسه (render/bridge.ts). تزول حين يضمّ C15 هذه الجذور (PROGRESS-C6 §7).
 *   php c6/transpile.php [--out DIR]     يفشل ويُسرد ما لا مقابل له
 */
require dirname(__DIR__).'/t4/boot.php';
ini_set('memory_limit', '2G');
error_reporting(E_ALL & ~E_DEPRECATED);
$gen = dirname(__DIR__).'/c15/gen';
// علاقةٌ على مقبضٍ لا يُعرف صنفُه (‎trashed()‎) تُسقط مولّدَ C15 بـTypeError: يُصلَح هنا حتّى يصل منه
eval('?>'.strtr(file_get_contents("$gen/Program.php"), ['private function looksRelation(string $o, string $n): bool' => 'private function looksRelation(?string $o, string $n): bool', "\$m = \$this->part(\$o, 'm', \$n); if (! \$m || \$m->params) { return false; }" => "if (\$o === null) { return false; } \$m = \$this->part(\$o, 'm', \$n); if (! \$m || \$m->params) { return false; }"]));
// ‎array &$effect‎ وحده يعود أثرُه إلى المنادي (‎F.refill‎ أدناه)؛ وما سواه يُسقطه المولّد
eval('?>'.strtr(file_get_contents("$gen/Emitter.php"), ['if ($p->byRef && ! $closure) {' => 'if ($p->byRef && ! $closure && $p->var->name !== "effect") {']));
$options = getopt('', ['out:', 'mutants']); $out = $options['out'] ?? dirname(__DIR__).'/server/app/invoices/generated';
$config = require "$gen/config.php";
// render/runtime.ts
$config['functions'] += array_fill_keys(['csrf_field', 'old', 'version_compare', 'back', 'redirect', 'cookie'], 'sync');
$config['externals'] += ['Inertia\Inertia' => 'Inertia', 'Illuminate\Validation\Rule' => 'Rule', 'Illuminate\Support\Facades\Validator' => 'Validator', 'Illuminate\Auth\Access\AuthorizationException' => 'AuthorizationException'];
$config['consts'] += ['FILTER_VALIDATE_BOOL' => '258'];
array_push($config['asyncRuntime'], 'validate', 'fails', 'block', 'release');
// ما يخرج من الأوراق إلى الصور والشبكة: صورةٌ تُقرأ بايتاتُها، ورابطُ Paymob من نقل هذا القسم (links.ts) بقفله وتجربته
$config['stubs'] += [
    'App\Support\PlatformDocuments::decodeSignature' => 'return F.signature_bytes($dataUrl)',
    'App\Support\Store\StoreImageUpload::storeShrunk' => 'return F.store_image($file, $folder, $side)',
    'App\Support\PaymentLinks::forInvoice' => 'return F.payment_link($invoice)',
    // خطأُ القاعدة يُقيَّد ولا يُعرض نصُّه (kit.ts)
    'App\Support\Refusal::message' => 'return F.refusal($e)',
    // جوابُ طلب واتساب الآليّ (C16): يبتلع خطأه في Laravel، فيُسأل قبله أثمّ طلبٌ
    'App\Support\WhatsAppOrders::prepared' => 'return F.whatsapp_order($invoiceId)',
    // تحصيلُ الصندوق منقولٌ بيد (payments.ts)، ولا يبلغه فعلٌ مولَّد
    'App\Exceptions\CollectionLooksRepeated::say' => 'void $earlier; throw new Error("payments.ts")',
];
array_push($config['asyncStatics'], 'App\Support\Store\StoreImageUpload::storeShrunk', 'App\Support\PaymentLinks::forInvoice', 'App\Support\WhatsAppOrders::prepared');
$config['natives']['App\Support\Contention'] = 'render/contention.js';
$config['natives']['App\Support\SafeAttachment'] = $config['natives']['App\Rules\RealAttachment'] = 'render/attachment.js';
$roots = require "$gen/roots.php";
$C = 'App\\Http\\Controllers\\';
$mine = array_map(fn ($m) => $C.'Admin\\CustomerInvoiceController::'.$m, ['show', 'create', 'creditNoteShow', 'debitNoteShow', 'paymentShow', 'store', 'preview', 'edit', 'update', 'editPreview', 'replace', 'branding', 'attach', 'detach', 'boutiquePieces', 'remind', 'sendWhatsApp', 'savePreparation', 'removePreparation', 'activatePreparation', 'issue', 'cancel', 'creditNote', 'creditNoteOrder']);
// علاقةٌ تُطلب بالنصّ (‎load('orderLink.order')‎) لا يراها المولّد
array_push($mine, ...array_map(fn ($m) => $C.'Admin\\FinancialCorrectionController::'.$m, ['approve', 'reject', 'withdraw']));
array_push($mine, 'App\\Support\\WhatsAppAutomation::handlePaidLink', 'App\\Support\\WhatsAppAutomation::handlePreparation', 'App\\Models\\CustomerCreditNote::orderLink', 'App\\Models\\CustomerCreditNoteOrder::order', $C.'PublicPlatformInvoiceController::show', $C.'PublicSignupQuoteController::show', $C.'PublicDocumentController::show', $C.'ContractSigningController::show', $C.'ReviewInviteController::show', $C.'ReviewInviteController::store', $C.'ContractSigningController::sign', $C.'Admin\\FinancialAttachmentController::customerInvoice');
$p = new Program($config); $p->mutate = isset($options['mutants']); // --mutants: كلُّ شرطٍ برقمه (c6/mutate_all.mjs)
$r = $p->run(array_merge($roots['methods'], $mine), array_merge($roots['views'], ['public.sign', 'public.sign-agreement', 'public.review', 'public.paper', 'public.verify']), $roots['classes']);
$name = fn (string $v) => str_replace(['.', '/'], '__', $v);
$local = (new ReflectionProperty($p, 'local'))->getValue($p);
// الشجرةُ أعمقُ بمجلّد، ومكتبتُها مكتبةُ C15 بإضافات render/runtime.ts
// ومعاملٌ مسمّى في نداءٍ لا يعرف المولّدُ صاحبَه يُمرَّر بلا اسمه فيُقرأ خطأً: ‎diffInDays(now(), absolute: false)‎ ثاني معاملاته؛ وما سواه يُسقط التوليد
$put = function (string $file, string $ts) use ($out, $p) {
    $ts = str_replace(['$effect = null;', '$effect = R.m(["changed"', 'R.named(["absolute", false])', 'await CollectionLooksRepeated.say(', 'SendWhatsAppMessage.dispatch(', "import { SendWhatsAppMessage } from './SendWhatsAppMessage.js'\n"], ['$effect = R.l();', '$effect = F.refill($effect)(["changed"', 'false', 'CollectionLooksRepeated.say(', 'F.whatsapp_dispatch(', ''], $ts);
    // المهمّةُ صفٌّ يُدرَج على اتّصال المعاملة: يُنتظر، ولا يراه عاملٌ قبل تثبيتها (render/runtime.ts)
    $ts = preg_replace('/R\.call\(F\.whatsapp_dispatch\((.+?)\), "onQueue", \[(.+?)\]\)(?=[;)\s]*$)/m', 'await F.whatsapp_dispatch($1, $2)', $ts, -1, $sent);
    if (str_contains($ts, 'F.whatsapp_dispatch(') && ! $sent) { $p->missing['whatsapp dispatch'][] = $file; }
    // ‎`$e = err`‎ بلا فاصلةٍ منقوطة يصير نداءً حين يبدأ ما بعده بقوس
    $ts = preg_replace('/^(\s*\$\w+ = err)$/m', '$1;', $ts);
    // معاملٌ لا تقرؤه الدالّةُ في PHP ولا يعفيه المولّد
    $ts = preg_replace('/(static async (?:remember\(\$invoiceId: any, (\$e): any|orderOf\((\$invoice): any, \$items: any)\): Promise<any> \{)/', '$1 void $2$3;', $ts);
    if (str_contains($ts, 'R.named([')) { $p->missing['named argument'][] = $file; }
    file_put_contents("$out/$file", strtr($ts, ["'../../runtime/index.js'" => "'../../render/runtime.js'", "'../../native/" => "'../../../pdf/native/", 'php c15/transpile.php' => 'php c6/transpile.php']));
};
foreach (['classes', 'views'] as $d) { @mkdir("$out/$d", 0777, true); array_map('unlink', glob("$out/$d/*.ts")); }
$app = array_filter(array_keys($r['classes']), fn ($c) => $p->isApp($c)); sort($app);
foreach ($app as $c) { $put("classes/{$local[$c]}.ts", $r['classes'][$c]); }
$head = "// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php\n";
$put('models.ts', $head.implode('', array_map(fn ($c) => "import { {$local[$c]} } from './classes/{$local[$c]}.js'\n", $app))."/** تُسجَّل صراحةً بعد نماذج C15: ترتيبُ الاستيراد لا يضمنه */\nexport const all: any[] = [".implode(', ', array_map(fn ($c) => $local[$c], $app))."]\n");
$index = $head; $map = '';
foreach ($r['views'] as $v => $ts) { $put("views/{$name($v)}.ts", $ts); $id = $name(strtr($v, '-', '_')); $index .= "import {$id} from './{$name($v)}.js'\n"; $map .= '  '.json_encode($v).": {$id},\n"; }
$put('views/index.ts', "$index\nexport const views: Record<string, (env: any, v: any) => Promise<void>> = {\n$map}\n");
// ما يزيد على إعداد C15 وحده
$theirs = json_decode(file_get_contents(dirname(__DIR__).'/server/app/pdf/generated/config.json'), true); $extra = [];
// قيمُ البيئة لا تُجمَّد في المولَّد: تُقرأ وقتَ الطلب (`live` في render/bridge.ts، وconf.ts لعنوان التطبيق)؛ وما لم يُذكر منها يُسقط التوليد
$live = ['app.url', 'filesystems.disks.public.url', 'whatsapp.api_version', 'whatsapp.messaging_account_param', 'whatsapp.invoice_send_enabled', 'whatsapp.queue', 'whatsapp.invoice_task_notices_businesses'];
foreach (array_keys($p->configKeys) as $k) {
    if (array_key_exists($k, $theirs) || in_array($k, $live, true) || preg_match('/key|secret|password|token/i', $k)) { continue; }
    $extra[$k] = config($k); $path = explode('.', $k); $source = file_get_contents(config_path($path[0].'.php'));
    if (preg_match('/^\s*[\'"]'.preg_quote(end($path), '/').'[\'"]\s*=>[^,]*\benv\(/m', $source)) { $p->missing["config $k"][] = 'قيمةُ بيئة'; }
}
// ومعاملٌ بالمرجع (‎array &$effect‎) لا يعود أثرُه إلى المنادي في JS: ما عولج أعلاه باسمه، وما سواه يُسقط التوليد
$byReference = ['App\\Support\\CustomerInvoicePreparations::save'];
foreach (array_keys($p->methods) as $m) {
    [$c, $n] = explode('::', $m);
    foreach (method_exists($c, $n) ? (new ReflectionMethod($c, $n))->getParameters() : [] as $x) { if ($x->isPassedByReference() && ! in_array($m, $byReference, true)) { $p->missing["by reference $m"][] = $x->getName(); } }
}
if ($p->mutate) { file_put_contents("$out/mutants.json", json_encode($p->mutantList, JSON_UNESCAPED_UNICODE)); }
ksort($extra); $put('config.json', json_encode((object) $extra, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)."\n");
echo count($app).' classes, '.count($p->methods).' methods, '.count($r['views'])." views\n";
foreach ($p->missing as $k => $w) { echo "MISSING $k  ← ".implode(' ', array_slice(array_unique($w), 0, 3))."\n"; }
exit($p->missing ? 1 : 0);
