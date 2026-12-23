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
$files = DB::table('support_attachments')->orderBy('id')->pluck('id')->all();
echo json_encode(['conv' => $ids, 'foreign' => $foreign->id, 'files' => $files]), "\n";
