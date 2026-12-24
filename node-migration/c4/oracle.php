<?php
// C4 — الحَكَم: دوالّ Laravel نفسها على حالاتٍ من c4/services.mjs.  php c4/oracle.php <kind> <in.jsonl> <out.jsonl>
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{Branch, Business, Plan, User};
use App\Support\{BoutiqueAccess, InvoiceStock, Permissions, PlanFeatures, PlanLimits, Roles, WhatsAppInbox, MerchantAccount};
[, $kind, $in, $outFile] = $argv;
$P = Permissions::class;
$user = function (?array $a) {
    if ($a === null) { return null; }
    $b = new Business(['boutiques_enabled' => $a['flags']['boutiquesHold'], 'whatsapp_enabled' => $a['flags']['inboxAvailable']]);
    $b->setRelation('plan', null);
    unset($a['flags']);
    $u = (new User)->setRawAttributes(['permissions' => $a['permissions'] === null ? null : json_encode($a['permissions'])] + $a, true);
    $u->setRelation('business', $a['business_id'] === null ? null : $b);
    return $u;
};
$names = [...array_values(Permissions::ROUTES), 'super-admin.dashboard', 'admin.whatsappInbox.index', 'super-admin.crm.leads.index', 'login'];
$nameOf = []; foreach ($names as $n) { $nameOf[route($n)] ??= $n; }
$name = fn (?string $url) => $url === null ? null : ($nameOf[$url] ?? $url);
$try = function (callable $f) { try { return $f(); } catch (Illuminate\Validation\ValidationException $e) { return ['errors' => $e->errors()]; } catch (Throwable $e) { return ['throws' => true]; } };
$run = [
    'user' => function ($c) use ($user, $name) {
        app()->setLocale($c['locale']); $u = $user($c['u']);
        return [
            'allows' => array_values(array_filter([...Permissions::SECTIONS, 'nope'], fn ($s) => $u->allows($s))),
            'may' => array_values(array_filter([...Permissions::actions(), ...Permissions::INBOX_ACTIONS, 'x.y'], fn ($a) => $u->may($a))),
            'inherited' => Permissions::inheritedActions($u), 'shown' => Permissions::shownList($u), 'roleGrants' => Permissions::shownRoleGrants($u),
            'grantable' => Permissions::grantable($u), 'grantsInbox' => Permissions::grantsInbox($u), 'owner' => Permissions::isOwner($u), 'money' => Permissions::seesDashboardMoney($u),
            'bySections' => Permissions::entersBySections($u), 'canView' => WhatsAppInbox::canView($u), 'panel' => Permissions::entersPanel($u),
            'entry' => $name(Permissions::panelEntry($u)), 'home' => $name(Permissions::homeFor($u)), 'label' => $u->roleLabel(), 'admin' => $u->isAdmin(),
            'productsOnly' => BoutiqueAccess::productsOnly($u), 'dues' => BoutiqueAccess::read($u),
            'text' => BoutiqueAccess::activity($c['subject'], $c['text'], $u),
            'legacy' => Permissions::withLegacyActions(is_array($u->permissions) ? array_values($u->permissions) : []),
        ];
    },
    'pair' => function ($c) use ($user) {
        app()->setLocale($c['locale']); $a = $user($c['actor']); $e = $user($c['employee']);
        $plan = Permissions::permissionsPlan($e, $c['role'], $c['present'], $c['submitted']);
        return ['beyond' => Permissions::beyond($a, $e), 'touch' => Permissions::mayTouch($a, $e), 'assign' => Permissions::mayAssignRole($a, $c['role']),
            'plan' => $plan, 'change' => Permissions::permissionsChange($e, $c['submitted']), 'summary' => Permissions::permissionsChangeSummary($plan['before'], $plan['after'])];
    },
    'route' => fn ($c) => ['section' => Permissions::sectionFromRoute($c['r']), 'action' => Permissions::routeAction($c['r']), 'shell' => Permissions::isShell($c['r'])],
    'known' => fn ($c) => Permissions::savedBefore($c['known'], $c['since']),
    'labels' => function ($c) {
        app()->setLocale($c['locale']);
        $b = new Business(['boutiques_enabled' => $c['holds']]);
        if ($c['kill'] !== null) { App\Models\Setting::updateOrCreate(['business_id' => null, 'key' => 'accounting_policy_kill.'.InvoiceStock::KEY], ['value' => $c['kill']]); }
        $r = ['sections' => Permissions::sectionLabels(), 'actions' => Permissions::actionLabels(), 'for' => Permissions::actionLabelsFor($b), 'hints' => Permissions::actionHints(), 'open' => InvoiceStock::screenOpen()];
        DB::table('settings')->whereNull('business_id')->where('key', 'accounting_policy_kill.'.InvoiceStock::KEY)->delete();
        return $r;
    },
    'shop' => function ($c) use ($try) {
        app()->setLocale($c['locale']); $b = $c['id'] === null ? null : Business::find($c['id']);
        $keys = [...PlanFeatures::keys(), 'pos', 'gift_orders', 'whatsapp_own_number', 'instagram', 'nope'];
        $r = ['map' => PlanFeatures::map($b), 'allows' => array_values(array_filter($keys, fn ($k) => PlanFeatures::allows($b, $k))),
            'refusals' => array_map(fn ($k) => PlanFeatures::refusal($b, $k), $keys)];
        if ($b) { $r += ['service' => App\Support\WhatsAppFeature::servicePurchased($b), 'inbox' => WhatsAppInbox::available($b), 'holds' => App\Support\Boutiques::holds($b)]; }
        foreach (['branches', 'employees', 'products'] as $k) {
            $r['limits'][$k] = ['cap' => PlanLimits::cap($b, $k), 'used' => $b ? PlanLimits::used($b->id, $k) : null, 'reached' => PlanLimits::reached($b, $k), 'enforce' => $try(fn () => PlanLimits::enforce($b, $k, $c['field']))];
        }
        return $r;
    },
    'password' => fn ($c) => ['theirs' => Illuminate\Support\Facades\Hash::check($c['plain'], $c['hash']), 'wrong' => Illuminate\Support\Facades\Hash::check($c['plain'].'x', $c['short']), 'rehash' => Illuminate\Support\Facades\Hash::needsRehash($c['hash']), 'made' => Illuminate\Support\Facades\Hash::make($c['plain'])],
    'image' => function ($c) { // ملفٌّ يصنعه المختبِر ⇒ ما يكتبه storeShrunk على القرص
        $f = new Illuminate\Http\UploadedFile($c['file'], 'x', null, null, true);
        $stored = App\Support\Store\StoreImageUpload::storeShrunk($f, 'c4', $c['side']); $disk = Illuminate\Support\Facades\Storage::disk('public');
        $bytes = base64_encode($disk->get($stored)); $disk->delete($stored);
        return ['name' => preg_replace('/\w{40}/', '«40»', $stored), 'bytes' => $bytes];
    },
    'draw' => function ($c) { // صورُ الاختبار نفسها من GD
        $im = imagecreatetruecolor($c['w'], $c['h']); imagealphablending($im, false); imagesavealpha($im, true);
        for ($y = 0; $y < $c['h']; $y += 8) { for ($x = 0; $x < $c['w']; $x += 8) { imagefilledrectangle($im, $x, $y, $x + 7, $y + 7, imagecolorallocatealpha($im, (int) (255 * $x / $c['w']), (int) (255 * $y / $c['h']), 90, $c['alpha'] && $x > $c['w'] / 2 ? 64 : 0)); } }
        ob_start(); match ($c['type']) { 'jpeg' => imagejpeg($im, null, 95), 'png' => imagepng($im), 'webp' => imagewebp($im, null, 95), 'gif' => imagegif($im) };
        return base64_encode(ob_get_clean());
    },
    'ago' => function ($c) { app()->setLocale($c['locale']); Carbon\Carbon::setLocale($c['locale']); Carbon\Carbon::setTestNow($c['now']); return Carbon\Carbon::parse($c['at'])->diffForHumans(); },
    'till' => fn ($c) => ['receipt' => App\Models\PosPeripheral::receiptAmong(array_map(fn ($p) => (new App\Models\PosPeripheral)->setRawAttributes($p), $c['peripherals']))?->id, 'issues' => array_map(fn ($issues) => array_map(fn ($i) => array_diff_key($i, ['other' => 1]), $issues), App\Support\TillHealth::assess($c['devices'], $c['peripherals']))],
    'nobody' => fn () => ['owner' => Permissions::isOwner(null), 'money' => Permissions::seesDashboardMoney(null), 'bySections' => Permissions::entersBySections(null), 'canView' => WhatsAppInbox::canView(null), 'panel' => Permissions::entersPanel(null), 'entry' => Permissions::panelEntry(null), 'grantable' => Permissions::grantable(null), 'grantsInbox' => Permissions::grantsInbox(null), 'dues' => BoutiqueAccess::read(null), 'holds' => App\Support\Boutiques::holds(null), 'inbox' => WhatsAppInbox::available(null)],
    'query' => fn ($c) => ['url' => Illuminate\Http\Request::normalizeQueryString($c['raw'])],
    'account' => fn ($c) => ['email' => MerchantAccount::email($c['v']), 'username' => MerchantAccount::username($c['v']), 'on' => MerchantAccount::onDomain($c['v'])],
][$kind];
$out = fopen($outFile, 'w');
foreach (file($in, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) { fwrite($out, json_encode($run(json_decode($line, true, 512, JSON_THROW_ON_ERROR)), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n"); }
