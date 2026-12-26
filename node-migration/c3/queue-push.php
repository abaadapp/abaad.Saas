<?php
// C3 — يدفع مهمّةً كما يدفعها كودُ Laravel نفسه (dispatch / Mail) بساعةٍ مجمَّدة. المعامل: JSON {kind, …}
putenv('QUEUE_CONNECTION=database'); $_ENV['QUEUE_CONNECTION'] = $_SERVER['QUEUE_CONNECTION'] = 'database';
require dirname(__DIR__).'/t4/boot.php';
\Carbon\Carbon::setTestNow($t = \Carbon\Carbon::parse(getenv('C3_NOW'), config('app.timezone'))); \Carbon\CarbonImmutable::setTestNow($t);
use Illuminate\Support\Facades\Mail;
$push = function (array $s) {
    $o = $s['o'] ?? [];
    switch ($s['kind']) {
        case 'archive': case 'purge':
            $d = $s['kind'] === 'archive' ? App\Jobs\BuildBusinessArchive::dispatch($s['id']) : App\Jobs\PurgeBusiness::dispatch($s['id']);
            if (isset($o['queue'])) $d->onQueue($o['queue']); if (isset($o['delay'])) $d->delay($o['delay']); break;
        case 'order-mail':
            $order = App\Models\Order::with($o['relations'] ?? [])->findOrFail($s['id']); $m = Mail::to($s['to']); if (isset($o['locale'])) $m->locale($o['locale']); $m->send(new App\Mail\NewOrderMail($order)); break;
        case 'lead-mail': $m = Mail::to($s['to']); if (isset($o['locale'])) $m->locale($o['locale']); $m->queue(new App\Mail\WebsiteLeadMail($s['id'], $s['inquiry'])); break;
        // أيُّ مهمّةٍ بصنفها ووسائطها، وطابورُها حيث يسمّيه مَن يدرجها
        case 'job': $d = ('App\\Jobs\\'.$s['class'])::dispatch(...$s['args']); if (isset($s['queue'])) $d->onQueue($s['queue']); break;
        default: throw new Exception('kind');
    }
};
foreach (json_decode($argv[1], true, 512, JSON_THROW_ON_ERROR) as $s) $push($s);
$app->terminate();
