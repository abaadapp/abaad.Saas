<?php
// C3 — `php artisan <أمر>` من النسخة المرجعيّة بساعةٍ مجمَّدة (Carbon::setTestNow) وعلى القاعدة المعزولة وحدها (حارس t4/boot.php).
// متغيّرات: C3_NOW='2026-01-31 23:59:59' (بتوقيت التطبيق) · C3_POLICIES='a,b' سياساتٌ محاسبيّة تُعلَّم «متاحة» (كلّها false في الكود اليوم، فمسارُها لا يُبلَغ بلا هذا).
require dirname(__DIR__).'/t4/boot.php';
if ($now = getenv('C3_NOW')) { \Carbon\Carbon::setTestNow($t = \Carbon\Carbon::parse($now, config('app.timezone'))); \Carbon\CarbonImmutable::setTestNow($t); }
if ($p = getenv('C3_POLICIES')) {
    $reg = \App\Support\AccountingPolicies::REGISTRY; foreach (explode(',', $p) as $k) { if (! isset($reg[$k])) { fwrite(STDERR, "unknown policy $k\n"); exit(2); } $reg[$k]['available'] = true; }
    (new ReflectionProperty(\App\Support\AccountingPolicies::class, 'fake'))->setValue(null, $reg);
}
if (getenv('C3_DNS')) require __DIR__.'/dns-stub.php';
// البريدُ يُلتقط قبل أن يخرج (MessageSending يعيد false): سطرُ JSON لكلّ رسالة — لا يُرسل شيء
if ($cap = getenv('C3_MAIL')) Illuminate\Support\Facades\Event::listen(Illuminate\Mail\Events\MessageSending::class, function ($e) use ($cap) {
    $m = $e->message; $a = fn ($l) => array_map(fn ($x) => $x->getAddress(), $l);
    file_put_contents($cap, json_encode(['to' => implode(',', $a($m->getTo())), 'from' => ['address' => $m->getFrom()[0]->getAddress(), 'name' => $m->getFrom()[0]->getName()], 'subject' => $m->getSubject()] + ($m->getReplyTo() ? ['replyTo' => ['address' => $m->getReplyTo()[0]->getAddress(), 'name' => $m->getReplyTo()[0]->getName()]] : []) + ['html' => $m->getHtmlBody()], JSON_UNESCAPED_UNICODE)."\n", FILE_APPEND);
    if (getenv('C3_MAIL_FAIL') && str_contains($a($m->getTo())[0], getenv('C3_MAIL_FAIL'))) throw new RuntimeException('smtp down');
    return false;
});
// بديلُ HTTP: C3_HTTP = [{"url":"جزءٌ من العنوان","status":200,"json":{…}} | {"url":…,"down":true}, …] يُستهلك بالترتيب لكلّ جزء، وآخرُه يتكرّر؛ وكلُّ نداءٍ يُكتب في C3_HTTP_LOG. لا نداءَ يخرج: ما لا بديلَ له يرمي
if ($h = getenv('C3_HTTP')) {
    $stubs = json_decode($h, true); $log = getenv('C3_HTTP_LOG');
    Illuminate\Support\Facades\Http::fake(function ($r) use (&$stubs, $log) {
        file_put_contents($log, json_encode([$r->method(), $r->url(), $r->header('Authorization')[0] ?? '', $r->method() === 'POST' ? $r->body() : ''], JSON_UNESCAPED_SLASHES)."\n", FILE_APPEND);
        foreach ($stubs as $i => $s) if (str_contains($r->url(), $s['url'])) {
            foreach (array_slice($stubs, $i + 1) as $later) if ($later['url'] === $s['url']) { unset($stubs[$i]); $stubs = array_values($stubs); break; }
            if ($s['down'] ?? false) throw new Illuminate\Http\Client\ConnectionException('down');
            return Illuminate\Support\Facades\Http::response(is_string($s['json']) ? $s['json'] : json_encode($s['json']), $s['status'] ?? 200);
        }
        throw new RuntimeException('no stub for '.$r->url());
    });
}
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$status = $kernel->handle($input = new Symfony\Component\Console\Input\ArgvInput(), new Symfony\Component\Console\Output\ConsoleOutput());
$kernel->terminate($input, $status);
exit($status);
