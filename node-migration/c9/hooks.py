#!/usr/bin/env python3
"""C9 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C9 §8 من الملفّات المشتركة، ويوجّه نداءات الطرفين الخارجيّة إلى بديلٍ محلّيّ. لا يُودَع ناتجُه. آمنُ الإعادة."""
import os, pathlib, re
poc = pathlib.Path(__file__).resolve().parent.parent
routes = poc / 'server/start/routes.ts'
s = routes.read_text()
# مسارا الفروع صارا في routes_c4؛ وسطرُ c4/hooks.py لا يطابق صيغة nodejs الأحدث (‎.where‎)
if 'routes_c4' in s:
    s = re.sub(r"^router\.(?:get|put)\('/admin/branches(?:/:id)?', \[T4Controller.*\n", '', s, flags=re.M)
    routes.write_text(s)
if 'routes_c9' not in s:
    routes.write_text(s + "\nimport './routes_c9.js'\n")
# Laravel المرجعيّ: كلُّ Http يمرّ إلى http://127.0.0.1:C9_STUB/المضيف/المسار
p = poc / 'laravel-ref/app/Providers/AppServiceProvider.php'
s = p.read_text()
if 'C9_HTTP_STUB' not in s:
    a = "    public function boot(): void\n    {\n"
    assert s.count(a) == 1
    p.write_text(s.replace(a, a + """        // C9 (اختبار): لا نداءَ يخرج من الجهاز
        if ($stub = env('C9_HTTP_STUB')) {
            \\Illuminate\\Support\\Facades\\Http::globalRequestMiddleware(function ($r) use ($stub) {
                $u = $r->getUri();
                if ($u->getHost() === '127.0.0.1') { return $r; }
                return $r->withUri(new \\GuzzleHttp\\Psr7\\Uri($stub.'/'.$u->getHost().$u->getPath().($u->getQuery() !== '' ? '?'.$u->getQuery() : '')));
            });
        }
"""))
# سؤالُ DNS: بديلٌ في فضاء الأسماء الذي يناديه ManualDnsProvider
d = poc / 'laravel-ref/app/Support/Website/Domain/ManualDnsProvider.php'
s = d.read_text()
if 'C9_DNS' not in s:
    d.write_text(s + """
// C9 (اختبار)
function dns_get_record(string $host, int $type) {
    $m = json_decode(env('C9_DNS') ?: '{}', true);
    if (array_key_exists($host, $m) && $m[$host] === null) return false;
    return array_map(fn ($t) => preg_match('/^[\\\\d.]+$/', $t) ? ['type' => 'A', 'ip' => $t] : ['type' => 'CNAME', 'target' => $t], $m[$host] ?? []);
}
""")
e = poc / 'laravel-ref/.env'
s = e.read_text()
if 'C9_HTTP_STUB' not in s:
    import re
    for k in ('GOOGLE_BUSINESS_CLIENT_ID', 'GOOGLE_BUSINESS_CLIENT_SECRET', 'GOOGLE_BUSINESS_REDIRECT'):
        s = re.sub(rf'^{k}=.*$\n?', '', s, flags=re.M)
    port = os.environ.get('C9_STUB_PORT', '8980')
    e.write_text(s.rstrip('\n') + f"""
C9_HTTP_STUB=http://127.0.0.1:{port}
C9_DNS='{{"shop.example.com":["connect.abaadapp.om"],"wrong.example.com":["other.example.net"],"down.example.com":null,"ip.example.com":["10.9.8.7"]}}'
GOOGLE_BUSINESS_CLIENT_ID=c9-client.apps.test
GOOGLE_BUSINESS_CLIENT_SECRET=c9-local-only
GOOGLE_BUSINESS_REDIRECT=http://127.0.0.1:8000/admin/integrations/google-business/callback
""")
# الطابورُ في القاعدة كما في الإنتاج: يُقارَن صفُّ jobs الذي يكتبه النظامان، ولا يُعالَج شيء
s = e.read_text()
if 'QUEUE_CONNECTION=database' not in s:
    import re
    e.write_text(re.sub(r'^QUEUE_CONNECTION=.*$', 'QUEUE_CONNECTION=database', s, flags=re.M))

# sharp (كما في c4/c12): رفعُ صور المتجر والموقع؛ بغيابها 501. لا يمسّ package.json
import subprocess
if not (poc / 'server/node_modules/sharp').is_dir():
    subprocess.run(['npm', 'install', '--no-save', '--no-audit', '--no-fund', '--silent', 'bcryptjs@3', 'sharp@0.34'], cwd=poc / 'server', check=True)

# حِملُ الخادم من ملفٍّ يضبطه c9/images.mjs: بوّابةُ الصور (ImageGate) في الحالين
s = e.read_text()
if 'IMAGES_LOADAVG' not in s:
    load = poc / 'c9/results/loadavg'; load.parent.mkdir(exist_ok=True); load.write_text('0.10 0.10 0.10 1/100 1\n')
    e.write_text(s.rstrip('\n') + f"\nIMAGES_LOADAVG={load}\n")
s = e.read_text()
if 'IMAGES_MEMINFO' not in s:
    mem = poc / 'c9/results/meminfo'; mem.write_text('MemAvailable:    8000000 kB\n')
    e.write_text(s.rstrip('\n') + f"\nIMAGES_MEMINFO={mem}\n")

# خادمُ Vite التطويريّ يردّ 403 على مضيفٍ لا يعرفه متى لم يلتقط بابُنا المسار؛ لا أثرَ له في النسخة المبنيّة (كما في c8/hooks.py)
vite = poc / 'server/vite.config.ts'
s = vite.read_text()
if 'c9-hosts' not in s:
    s = re.sub(r"^  server: \{ allowedHosts: .*\n", '', s, flags=re.M)
    assert '  resolve: {\n' in s
    vite.write_text(s.replace('  resolve: {\n', "  server: { allowedHosts: true }, // c9-hosts\n  resolve: {\n", 1))

# بناءُ الإنتاج ينسخ خطوطَ C15 وملفّات إعداده (PROGRESS-C15 §8): منها إيصالُ المتجر
a = poc / 'server/adonisrc.ts'
s = a.read_text()
if 'app/pdf/fonts' not in s:
    assert s.count('  metaFiles: [\n') == 1
    a.write_text(s.replace('  metaFiles: [\n', "  metaFiles: [\n    { pattern: 'app/pdf/fonts/*.ttf', reloadServer: false },\n    { pattern: 'app/pdf/generated/*.json', reloadServer: false },\n", 1))
