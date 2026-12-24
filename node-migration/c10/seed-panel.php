<?php
// C10 — بيانات صفحات اللوحة بخدمات Laravel نفسها: محادثاتُ دعمٍ بأحوالها ومرفقاتها، وما يُبحث عنه.
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{Customer, SupportConversation, SupportMessage, User};
use App\Support\Support;
use Illuminate\Support\Facades\{DB, Storage};
$user = fn (string $k) => User::where('email', "$k@poc.test")->first();
$ids = [];
$admin = $user('admin_a'); $sales = $user('sales_a'); $super = $user('super'); $other = $user('admin_b');
for ($i = 1; $i <= 23; $i++) {
    $this_ = Support::open($i % 4 ? $admin : $sales, "موضوع رقم $i", Support::CATEGORIES[$i % count(Support::CATEGORIES)], "نصّ المحادثة $i\nوسطرٌ ثانٍ");
    DB::table('support_conversations')->where('id', $this_->id)->update(['last_message_at' => now()->subMinutes($i * 7), 'created_at' => now()->subDays($i)]);
    $ids[] = $this_->id;
}
[$a, $b, $c, $d] = array_slice($ids, 0, 4);
$conv = fn ($id) => SupportConversation::find($id);
Support::say($conv($a), $super, 'platform', 'أهلًا، كيف نساعدك؟');
Support::say($conv($a), $super, 'platform', 'ملاحظةٌ داخليّة', true);
$m = Support::say($conv($a), $super, 'platform', 'ومعه ملفّ');
Support::attachBytes($m, '%PDF-1.4 '.str_repeat('x', 900), 'application/pdf', 'فاتورة رقم «٥».pdf');
Support::attachBytes($m, base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), 'image/png', 'image one.png');
$inner = Support::say($conv($a), $super, 'platform', 'داخليّةٌ بملفّ', true); Support::attachBytes($inner, 'secret', 'text/plain', 'inner.txt');
$conv($b)->forceFill(['status' => 'resolved', 'resolved_at' => now()->subDay()])->save(); Support::say($conv($b), null, 'system', null, false, 'resolved', []);
$conv($c)->forceFill(['status' => 'closed', 'closed_at' => now()->subDay()])->save(); Support::say($conv($c), null, 'system', null, false, 'closed', []);
DB::table('support_attachments')->insert(['message_id' => $m->id, 'disk' => 'local', 'path' => 'support/none.pdf', 'name' => 'ضائع.pdf', 'mime' => 'application/pdf', 'size' => 10, 'created_at' => now(), 'updated_at' => now()]);
$foreign = Support::open($other, 'محادثة متجر آخر', Support::CATEGORIES[0], 'نصّ');
Customer::create(['business_id' => 1, 'name' => 'زبون البحث 100%', 'phone' => '91112223']);
Customer::create(['business_id' => 2, 'name' => 'زبون البحث الجار', 'phone' => '91112224']);
// أرشيفاتٌ بأحوالها، وملفّاتُها على القرص: بلا رواتب، وبرواتب، وتالف، وضائع
$zip = function (string $name, ?array $sections) { $path = "archives/1/$name"; Storage::disk('local')->makeDirectory('archives/1'); $z = new ZipArchive; $z->open(Storage::disk('local')->path($path), ZipArchive::CREATE | ZipArchive::OVERWRITE); $z->addFromString('Sales.xlsx', str_repeat('s', 3000)); if ($sections !== null) $z->addFromString('manifest.json', json_encode(['sections' => $sections])); $z->close(); return $path; };
Storage::disk('local')->put('archives/1/broken.zip', 'not a zip at all');
$arch = [];
foreach ([['monthly', '2026-10-01', '2026-10-31', 'READY', $zip('sales.zip', ['Sales' => 3]), null], ['monthly', '2026-09-01', '2026-09-30', 'READY', $zip('wages.zip', ['Sales' => 3, 'Payroll' => 2]), null], ['monthly', '2026-08-01', '2026-08-31', 'READY', 'archives/1/broken.zip', null],
    ['monthly', '2026-07-01', '2026-07-31', 'READY', 'archives/1/none.zip', null], ['monthly', '2026-06-01', '2026-06-30', 'READY', $zip('old.zip', null), now()->subMinute()], ['monthly', '2026-05-01', '2026-05-31', 'FAILED', null, null], ['monthly', '2026-04-01', '2026-04-30', 'PENDING', null, null], ['weekly', '2026-12-07', '2026-12-13', 'READY', $zip('week.zip', []), now()->addDay()]] as [$type, $from, $to, $st, $path, $exp])
    $arch[] = App\Models\BusinessArchive::create(['business_id' => 1, 'archive_type' => $type, 'period_start' => $from, 'period_end' => $to, 'status' => constant("App\\Models\\BusinessArchive::$st"), 'storage_disk' => 'local', 'storage_path' => $path, 'archive_version' => 1, 'completed_at' => now()->subDay(), 'expires_at' => $exp, 'failure_reason' => $st === 'FAILED' ? 'سبب' : null])->id;
$add = [];
foreach ([['بطاقة تهنئة', 1, true, null], ['تغليف', 1, false, 'selected'], ['إضافة الجار', 2, true, null]] as [$n, $b, $on, $sc]) $add[] = App\Models\Addon::create(['business_id' => $b, 'name' => $n, 'name_en' => null, 'price' => 1.25, 'active' => $on, 'scope' => $sc])->id;
$files = DB::table('support_attachments')->orderBy('id')->pluck('id')->all();
$said = new ReflectionMethod(App\Support\WhatsAppSender::class, 'say');
$text = implode('', array_slice(file($said->getFileName()), $said->getStartLine(), $said->getEndLine() - $said->getStartLine()));
preg_match_all("/=== '([a-z0-9_]+)'/", $text, $codes);
$line = new ReflectionClass(App\Models\WhatsAppConnection::class);
echo json_encode(['codes' => [...array_unique($codes[1]), 'link_connecting', 'send_999', 'unknown_thing'], 'sends' => (new ReflectionClassConstant(App\Support\WhatsAppSender::class, 'SEND_BROKEN'))->getValue(),
    'lines' => array_map(fn ($k) => $line->getConstant($k), ['ACTIVE', 'REAUTH', 'EXPIRED', 'REVOKED', 'PENDING', 'ERROR', 'INACTIVE']), 'secret' => Illuminate\Support\Facades\Crypt::encryptString('synthetic-token'), 'conv' => $ids, 'foreign' => $foreign->id, 'files' => $files, 'arch' => $arch, 'add' => $add]), "\n";
