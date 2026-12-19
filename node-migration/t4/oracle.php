<?php
// T4 — «الحَكَم»: ما يقرّره Laravel نفسه، يُكتب JSON ليُقارَن به ما يحسبه AdonisJS.
require __DIR__.'/boot.php';
use App\Models\User;
use App\Support\{Permissions, Roles, Tenancy, WhatsAppInbox, BoutiqueAccess, PlanFeatures};

$out = dirname(__DIR__).'/t4/data';
@mkdir($out, 0700, true);
$rc = new ReflectionClass(Permissions::class);
$consts = [];
foreach (['MAP', 'ACTIONS', 'ACTION_ROLES', 'INBOX_ACTIONS', 'INHERITED_FROM_SECTIONS', 'SECTIONS', 'PANEL_ROLES', 'OUTSIDE_PANEL', 'ALWAYS_OPEN', 'ACTION_ROUTES', 'ROUTES', 'SHELL', 'ALIASES', 'EXPORT_ALIASES', 'INBOX_VIEW', 'INBOX_REPLY'] as $c) { $consts[$c] = $rc->getConstant($c); }
$consts['ACTION_KEYS'] = Permissions::actions();
$consts['ROLE_LABELS'] = Roles::LABELS;
$consts['INBOX_LEVELS'] = WhatsAppInbox::LEVELS;
$consts['INBOX_REPLY_LEVEL'] = WhatsAppInbox::REPLY;
$consts['SESSION_COOKIE'] = config('session.cookie');
$consts['SESSION_LIFETIME_MIN'] = (int) config('session.lifetime');
$consts['LOGIN_KEY'] = 'login_web_'.sha1(Illuminate\Auth\SessionGuard::class);
$consts['REMEMBER_COOKIE'] = 'remember_web_'.sha1(Illuminate\Auth\SessionGuard::class);
$consts['GRACE_DAYS'] = Tenancy::graceDays();
$consts['ORDER_CANCELLED'] = App\Models\Order::CANCELLED;
$consts['APP_TZ'] = config('app.timezone');
$consts['ZIGGY_GROUPS'] = config('ziggy.groups');
$consts['ROUTE_GROUP_SIZES'] = array_map(fn ($g) => count(App\Support\RouteGroups::routes($g)), ['guest' => 'guest', 'pos' => 'pos', 'merchant' => 'merchant', 'all' => 'all']);
$biz = [];
foreach (App\Models\Business::orderBy('id')->get() as $b) { $biz[$b->id] = ['inboxAvailable' => WhatsAppInbox::available($b), 'boutiquesHold' => App\Support\Boutiques::holds($b)]; }
$consts['UNPORTED_BUSINESS_FLAGS'] = $biz;

// T4B — خصائص كعكة الجلسة ورسائل التحقّق لتعديل الفرع (كما يولّدها Laravel نفسه، باللغة الافتراضيّة)
$consts['SESSION_ATTRS'] = ['path' => config('session.path'), 'domain' => config('session.domain'), 'secure' => config('session.secure'), 'http_only' => config('session.http_only'), 'same_site' => config('session.same_site'), 'expire_on_close' => config('session.expire_on_close')];
$msg = function (array $data, array $rules) { $e = Illuminate\Support\Facades\Validator::make($data, $rules)->errors()->toArray(); return array_values($e)[0][0] ?? null; };
$consts['BRANCH_VALIDATION'] = [];
foreach (['ar', 'en'] as $loc) {
    app()->setLocale($loc);
    $consts['BRANCH_VALIDATION'][$loc] = [
        'name_required' => $msg(['name' => null], ['name' => ['required', 'string', 'max:255']]),
        'name_max' => $msg(['name' => str_repeat('x', 256)], ['name' => ['required', 'string', 'max:255']]),
        'name_unique' => __('لديك فرعٌ بهذا الاسم — الفرع يُعرَف باسمه في كل شاشة.'),
        'phone_max' => $msg(['phone' => str_repeat('1', 51)], ['phone' => ['nullable', 'string', 'max:50']]),
        'address_max' => $msg(['address' => str_repeat('x', 256)], ['address' => ['nullable', 'string', 'max:255']]),
        'saved' => __('تم حفظ الفرع'),
        'saved_moved' => __('تم حفظ الفرع · حُدِّث :n موظفًا يعمل فيه'),
    ];
}
app()->setLocale(config('app.locale'));
file_put_contents("$out/constants.json", json_encode($consts, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
file_put_contents("$out/ziggy.json", json_encode((new Tighten\Ziggy\Ziggy)->toArray(), JSON_UNESCAPED_SLASHES));

$users = [];
foreach (User::withTrashed()->orderBy('id')->get() as $u) {
    auth()->setUser($u);
    $sections = [];
    foreach (Permissions::sections() as $s) { $sections[$s] = $u->allows($s); }
    $actions = [];
    foreach ([...Permissions::actions(), ...Permissions::INBOX_ACTIONS] as $a) { $actions[$a] = $u->may($a); }
    $users[$u->email] = [
        'id' => $u->id, 'role' => $u->role, 'business_id' => $u->business_id,
        'blockReason' => Tenancy::blockReason($u),
        'entersPanel' => Permissions::entersPanel($u),
        'entersBySections' => Permissions::entersBySections($u),
        'inboxCanView' => WhatsAppInbox::canView($u),
        'isEmployee' => $u->isEmployee(),
        'hidesSales' => BoutiqueAccess::hidesSales($u, $u->business),
        'panelEntry' => (function () use ($u) { try { return Permissions::panelEntry($u); } catch (Throwable $e) { return 'ERR '.$e->getMessage(); } })(),
        'sections' => $sections, 'actions' => $actions,
        'planFeatures' => PlanFeatures::map($u->business),
    ];
}
file_put_contents("$out/oracle-users.json", json_encode($users, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
echo 'users='.count($users).' sections='.count(Permissions::sections()).' actions='.count(Permissions::actions()).' ziggyRoutes='.count((new Tighten\Ziggy\Ziggy)->toArray()['routes'])."\n";
