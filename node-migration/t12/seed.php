<?php
// T12 — بيانات اصطناعيّة للمنصّة: موظّفو مبيعات إضافيّون (لتجارب الإيقاف أثناء الجلسة)، مدير منصّة ثانٍ، قطاعٌ إضافيّ (موقوف وأيقونته خارج القائمة)،
// متجر تجريبيّ (is_demo) لإثبات تصفية real()، وعملاء CRM بمراحل وحالات ومواعيد متابعة متنوّعة ومهامّ. كلّه اصطناعيّ.
//   php t12/seed.php          يُضيف (آمن لإعادة التشغيل: يُنظّف ما أضافه أوّلًا)
//   php t12/seed.php --clean  يزيل كلّ ما أضافه (لا يبقى أثرٌ لاختبارات T4 التالية)
if (getenv('ABAAD_POC_DB') !== 'abaad_t12') { fwrite(STDERR, "REFUSED: هذا السكربت يعمل على فتحة t12 فقط (ABAAD_POC_DB=abaad_t12)\n"); exit(2); }
require __DIR__.'/../t4/boot.php';
use App\Models\{Business, Plan, Sector, User};
use Illuminate\Support\Facades\{DB, Hash};

$emails = ['psales2@poc.test', 'psales_sus@poc.test', 'super2@poc.test'];
$clean = function () use ($emails) {
    DB::table('crm_tasks')->whereIn('lead_id', DB::table('crm_leads')->where('phone', 'like', '9689900%')->pluck('id'))->delete();
    DB::table('crm_leads')->where('phone', 'like', '9689900%')->delete(); // أحداث المراحل تُحذف بالتتالي
    $t12Convs = DB::table('support_conversations')->where('subject', 'like', 'T12 %')->pluck('id');
    DB::table('support_reads')->whereIn('conversation_id', $t12Convs)->delete();
    DB::table('support_messages')->whereIn('conversation_id', $t12Convs)->delete();
    DB::table('support_conversations')->whereIn('id', $t12Convs)->delete();
    DB::table('platform_documents')->where('number', 'like', 'T12-DOC-%')->delete();
    DB::table('dismissed_notifications')->where('notif_key', 'like', 'T12-%')->orWhere('notif_key', 'like', 'sub-%')->delete();
    $t12Leads = DB::table('crm_leads')->where('phone', 'like', '9689900%')->pluck('id');
    DB::table('crm_website_inquiry_reads')->whereIn('lead_id', $t12Leads)->delete();
    DB::table('crm_reads')->whereIn('lead_id', $t12Leads)->delete();
    DB::table('crm_messages')->whereIn('lead_id', $t12Leads)->delete();
    DB::table('crm_notes')->whereIn('lead_id', $t12Leads)->delete();
    DB::table('subscriptions')->whereIn('business_id', DB::table('businesses')->where('name', 'like', 'T12 %')->pluck('id'))->delete();
    DB::table('invoices')->whereIn('business_id', DB::table('businesses')->where('name', 'like', 'T12 %')->pluck('id'))->delete();
    DB::table('businesses')->where('name', 'like', 'T12 %')->delete();
    DB::table('plans')->where('code', 'like', 't12_plan%')->delete();
    DB::table('sectors')->where('code', 't12_extra')->delete();
    DB::table('sessions')->whereIn('user_id', DB::table('users')->whereIn('email', $emails)->pluck('id'))->delete();
    DB::table('users')->whereIn('email', $emails)->delete();
    // تُعاد المتواليات إلى آخر معرّف قائم: اختبارات أخرى (t5a) تفترض أنّ المتجر التالي يأخذ المعرّف 6 تحديدًا، والبذرة تستهلك معرّفات
    foreach (['users', 'businesses', 'plans', 'sectors', 'crm_leads', 'crm_tasks', 'crm_stage_events'] as $t) {
        DB::statement("select setval(pg_get_serial_sequence('{$t}', 'id'), coalesce((select max(id) from {$t}), 1), (select count(*) > 0 from {$t}))");
    }
};
$clean();
if (in_array('--clean', $argv, true)) { echo "t12 cleaned\n"; exit(0); }

$pw = Hash::make(trim(file_get_contents(dirname(__DIR__).'/secrets/test-user-password.txt')));
$mk = function (string $key, string $role, array $extra = []) use ($pw) {
    User::create(array_merge(['business_id' => null, 'name' => "مستخدم {$key}", 'email' => "{$key}@poc.test", 'role' => $role, 'status' => 'نشط', 'password' => 'x'], $extra))->forceFill(['password' => $pw])->saveQuietly();
    return User::where('email', "{$key}@poc.test")->value('id');
};
$ps = User::where('email', 'psales@poc.test')->value('id');
$ps2 = $mk('psales2', 'platform_sales');
$mk('psales_sus', 'platform_sales');
$mk('super2', 'super_admin');

$plan = Plan::first();
Sector::create(['code' => 't12_extra', 'name' => 'قطاع T12 الإضافيّ', 'name_en' => null, 'icon' => 'not-an-icon', 'sort' => 0, 'active' => false, 'system' => 'legacy']);
$extra = Sector::where('code', 't12_extra')->value('id');
$xplan = Plan::create(['name' => 'باقة T12', 'code' => 't12_plan', 'monthly_price' => 0, 'yearly_price' => 0, 'max_branches' => 1, 'max_employees' => 1, 'max_products' => 1, 'features' => [], 'capabilities' => null, 'color' => 'primary', 'is_popular' => false, 'sector_id' => $extra]);
$xplan2 = Plan::create(['name' => 'باقة T12 ب', 'name_en' => 'T12 B plan', 'code' => 't12_plan2', 'monthly_price' => 12.5, 'yearly_price' => 120, 'max_branches' => 3, 'max_employees' => null, 'max_products' => 50, 'features' => ['x', 'y'], 'capabilities' => ['pos', 'inventory'], 'color' => 'info', 'is_popular' => true, 'sector_id' => $extra]);
Plan::create(['name' => 'باقة T12 ج', 'code' => 't12_plan3', 'monthly_price' => 5, 'yearly_price' => 50, 'max_branches' => 2, 'max_employees' => 2, 'max_products' => 2, 'features' => [], 'capabilities' => [], 'color' => 'success', 'is_popular' => false, 'sector_id' => $extra]);
$mkb = fn (string $n, int $sid, bool $demo) => Business::create(['name' => $n, 'owner_name' => 'مالك T12', 'plan_id' => $sid === $extra ? $xplan->id : $plan->id, 'status' => 'نشط', 'starts_at' => now()->subMonth()->toDateString(), 'ends_at' => now()->addYear()->toDateString(), 'city' => 'مسقط', 'sector_id' => $sid, 'is_demo' => $demo]);
$mkb('T12 متجر تجريبيّ في القطاع 1', 1, true);
$mkb('T12 متجر حقيقيّ في القطاع الإضافيّ', $extra, false);
$mkb('T12 متجر تجريبيّ في القطاع الإضافيّ', $extra, true);
// شركات متنوّعة في القطاع الإضافيّ: كلّ حال اشتراك، أنواع وباقات ومالكون مختلفون (للفرز والبحث والترقيم)
$states = ['subscribed', 'trial', 'awaiting', 'expired', 'disabled'];
foreach (range(1, 18) as $i) {
    $st = $states[$i % 5];
    $b = Business::create([
        'name' => 'T12 شركة '.str_pad((string) (($i * 7) % 18), 2, '0', STR_PAD_LEFT), 'owner_name' => 'مالك '.chr(0x0627 + ($i * 3) % 10), 'email' => "t12-co{$i}@poc.test",
        'type' => $i === 9 ? '0' : ($i % 3 ? 'محل ورد' : 'مطعم'), 'plan_id' => $i % 4 ? $xplan->id : $xplan2->id, 'sector_id' => $extra, 'is_demo' => false, 'city' => 'مسقط', 'branches_count' => ($i % 4) + 1,
        'status' => $st === 'disabled' ? 'معطل' : ($st === 'awaiting' ? Business::AWAITING_PAYMENT : 'نشط'),
        'starts_at' => now()->subDays(40 - $i)->toDateString(), 'ends_at' => in_array($st, ['expired', 'disabled', 'awaiting'], true) ? now()->subDays($i)->toDateString() : ($i === 5 ? null : ($i === 6 ? now()->toDateString() : now()->addDays(10 + $i)->toDateString())),
    ]);
    if ($st === 'subscribed' || $i === 4) {
        DB::table('invoices')->insert(['number' => 'T12-INV-'.$i, 'business_id' => $b->id, 'amount' => 10, 'status' => 'مدفوعة', 'kind' => 'اشتراك', 'created_at' => now(), 'updated_at' => now()]);
    }
}


$now = now();
$leads = [
    // [phone, name, stage, status, assigned_to, next_follow_up, source]
    ['96899000001', 'عميل جديد', 'new', 'active', $ps, '2000-01-01 10:00:00', 'manual'],
    ['96899000002', 'عميل مهتمّ', 'interested', 'active', $ps2, '2099-01-01 10:00:00', 'website'],
    ['96899000003', 'عميل مؤهَّل', 'qualified', 'active', null, null, 'manual'],
    ['96899000004', 'عميل تجربة', 'trial', 'active', $ps, '2000-06-01 09:00:00', 'whatsapp'],
    ['96899000005', 'عرض سعر', 'quotation', 'active', $ps, null, 'manual'],
    ['96899000006', 'رابح', 'won', 'converted', $ps, null, 'manual'],
    ['96899000007', 'رابح ثانٍ', 'won', 'converted', $ps2, null, 'website'],
    ['96899000008', 'خاسر', 'lost', 'lost', $ps, null, 'manual'],
    ['96899000009', 'عميل جديد بلا مسؤول', 'new', 'active', null, '2000-03-03 08:00:00', 'phone'],
    ['96899000010', 'تواصل', 'contacted', 'active', $ps2, null, 'phone'],
    ['96899000011', 'متابعة قريبة', 'decision', 'active', $ps, $now->copy()->addDays(30)->format('Y-m-d H:i:s'), 'instagram'],
    ['96899000012', 'مغلق بلا مسؤول', 'decision', 'lost', null, null, 'phone'],
    ['96899000013', 'إنستغرام ١', 'new', 'active', $ps, null, 'instagram'],
    ['96899000014', 'إنستغرام ٢', 'contacted', 'active', $ps2, null, 'instagram'],
    ['96899000015', 'مغلق إنستغرام', 'decision', 'lost', null, null, 'instagram'],
    ['96899000016', 'مغلق منافس', 'decision', 'lost', null, null, 'phone'],
];
$reasons = ['96899000008' => 'price', '96899000012' => 'price', '96899000015' => 'other', '96899000016' => 'competitor'];
foreach ($leads as $i => [$phone, $name, $stage, $status, $to, $next, $src]) {
    DB::table('crm_leads')->insert(['phone' => $phone, 'name' => $name, 'stage' => $stage, 'status' => $status, 'assigned_to' => $to, 'next_follow_up_at' => $next, 'source' => $src, 'lost_reason' => $reasons[$phone] ?? null, 'created_at' => $now, 'updated_at' => $now]);
}
DB::table('crm_leads')->where('phone', '96899000011')->update(['expected_value' => 1500.5, 'interested_plan_id' => $plan->id]);
DB::table('crm_leads')->where('phone', '96899000002')->update(['expected_value' => 250, 'last_contact_at' => '2026-12-01 09:30:00']);
$ids = DB::table('crm_leads')->where('phone', 'like', '9689900%')->orderBy('id')->pluck('id')->all();
$tasks = [[$ids[0], $ps, '2000-01-02 10:00:00', 'open'], [$ids[0], $ps, '2099-01-02 10:00:00', 'open'], [$ids[1], $ps2, '2000-02-02 10:00:00', 'open'], [$ids[3], $ps, '2000-04-02 10:00:00', 'done'], [$ids[3], null, '2000-05-02 10:00:00', 'open'], [$ids[4], $ps, '2000-07-02 10:00:00', 'open'], [$ids[10], $ps, $now->copy()->addDays(30)->format('Y-m-d H:i:s'), 'open']];
foreach ($tasks as $k => [$lead, $to, $due, $st]) {
    DB::table('crm_tasks')->insert(['lead_id' => $lead, 'title' => "مهمّة T12 {$k}", 'assigned_to' => $to, 'due_at' => $due, 'status' => $st, 'created_at' => $now, 'updated_at' => $now]);
}
// مسار التحويل لتقرير المبيعات: أحداث مراحل (قمع + تجربة→اشتراك)
$ev = [[5, null, 'new'], [5, 'new', 'interested'], [5, 'interested', 'trial'], [5, 'trial', 'quotation'], [5, 'quotation', 'won'],
       [6, null, 'new'], [6, 'new', 'won'], [1, null, 'new'], [1, 'new', 'interested'], [3, null, 'new'], [3, 'new', 'trial'], [7, null, 'new'], [7, 'new', 'lost']];
foreach ($ev as [$k, $from, $to]) {
    DB::table('crm_stage_events')->insert(['lead_id' => $ids[$k], 'from_stage' => $from, 'to_stage' => $to, 'user_id' => $ps, 'user_name' => 'مستخدم psales', 'created_at' => $now]);
}
// مواعيد متطابقة (تعادل في ORDER BY due_at بلا كاسر) لإثبات تطابق الترتيب بين النظامين
foreach ([0, 1, 2] as $k) {
    DB::table('crm_tasks')->insert(['lead_id' => $ids[2], 'title' => "مهمّة T12 تعادل {$k}", 'assigned_to' => $ps, 'due_at' => '2002-02-02 10:00:00', 'status' => 'open', 'created_at' => $now, 'updated_at' => $now]);
}
// 25 مهمّة إضافيّة (تتجاوز حجم الصفحة 20 فتُختبر الصفحة الثانية)، بمواعيد متمايزة تُغني عن كاسر تعادل الترتيب
for ($i = 0; $i < 25; $i++) {
    DB::table('crm_tasks')->insert(['lead_id' => $ids[2], 'title' => "مهمّة T12 كثيرة {$i}", 'assigned_to' => $i % 2 ? $ps : $ps2, 'due_at' => date('Y-m-d H:i:s', strtotime('2001-01-01 08:00:00 +'.$i.' days')), 'status' => 'open', 'created_at' => $now, 'updated_at' => $now]);
}

// ───── بيانات الجرس والشارات (مدير المنصّة ومبيعاتها) ─────
$superId = (int) DB::table('users')->where('email', 'super@poc.test')->value('id');
$super2Id = (int) DB::table('users')->where('email', 'super2@poc.test')->value('id');
$psalesId = (int) DB::table('users')->where('email', 'psales@poc.test')->value('id');
$extraBiz = DB::table('businesses')->where('name', 'like', 'T12 %')->where('is_demo', false)->where('sector_id', $extra)->orderBy('id')->pluck('id')->all();
$ago = fn (string $iv) => DB::raw("(now() - interval '{$iv}')");
$mkConv = function (string $subject, int $biz, string $status, ?int $assigned, string $lastAgo, array $msgScopes) use ($ago) {
    $id = DB::table('support_conversations')->insertGetId(['business_id' => $biz, 'category' => 'general', 'reference' => 'T12-'.substr(md5($subject), 0, 8), 'subject' => $subject, 'status' => $status, 'assigned_to' => $assigned, 'last_message_at' => $ago($lastAgo), 'created_at' => now(), 'updated_at' => now()]);
    $mids = [];
    foreach ($msgScopes as $sc) { $mids[] = DB::table('support_messages')->insertGetId(['conversation_id' => $id, 'sender_scope' => $sc, 'body' => 'x', 'is_internal' => false, 'created_at' => now(), 'updated_at' => now()]); }
    return [$id, $mids];
};
[$c1] = $mkConv('T12 محادثة 1', $extraBiz[0], 'open', null, '2 hours 20 minutes', ['business']);
[$c2] = $mkConv('T12 محادثة 2', $extraBiz[1], 'new', $superId, '3 days 5 hours', ['business', 'platform', 'business']);
[$c3] = $mkConv('T12 محادثة 3', $extraBiz[2], 'open', $super2Id, '5 hours 30 minutes', ['business']);
[$c4, $m4] = $mkConv('T12 محادثة 4', $extraBiz[3], 'open', null, '1 hour 20 minutes', ['business']);
DB::table('support_reads')->insert(['conversation_id' => $c4, 'user_id' => $superId, 'last_read_message_id' => $m4[0], 'created_at' => now(), 'updated_at' => now()]);
$mkConv('T12 محادثة 5', $extraBiz[4], 'resolved', null, '1 hour', ['business']);
$mkConv('T12 محادثة 6', $extraBiz[5], 'waiting_abaad', null, '40 days 3 hours', ['business']);
[$c7, $m7] = $mkConv('T12 محادثة 7', $extraBiz[6], 'open', null, '9 months 3 days', ['business', 'business']);
DB::table('support_reads')->insert(['conversation_id' => $c7, 'user_id' => $superId, 'last_read_message_id' => $m7[0], 'created_at' => now(), 'updated_at' => now()]); // قرأ الأولى لا الثانية

DB::table('businesses')->where('id', $extraBiz[0])->update(['registration_source' => 'self_signup', 'created_at' => $ago('3 hours 20 minutes')]);
DB::table('businesses')->where('id', $extraBiz[1])->update(['registration_source' => 'self_signup', 'created_at' => $ago('2 days 3 hours'), 'owner_name' => null]);
DB::table('businesses')->where('id', $extraBiz[2])->update(['registration_source' => 'self_signup', 'created_at' => $ago('9 days 2 hours')]);
DB::table('businesses')->where('id', $extraBiz[3])->update(['registration_source' => 'self_signup', 'created_at' => $ago('6 days 22 hours'), 'plan_id' => $xplan2->id]);
DB::table('businesses')->where('id', $extraBiz[7])->update(['registration_source' => 'self_signup', 'created_at' => $ago('7 days 12 hours')]);

$mkDoc = fn (string $n, string $status, $signedAgo, array $client) => DB::table('platform_documents')->insert(['number' => $n, 'title' => 'مستند '.$n, 'token' => substr('t12'.md5($n), 0, 32), 'status' => $status, 'client' => json_encode($client, JSON_UNESCAPED_UNICODE), 'terms' => json_encode([]), 'signed_at' => $signedAgo ? $ago($signedAgo) : null, 'created_at' => now(), 'updated_at' => now()]);
$mkDoc('T12-DOC-1', 'signed', '5 hours 40 minutes', ['biz' => 'شركة الاختبار', 'name' => 'فلان']);
$mkDoc('T12-DOC-2', 'signed', '3 days 4 hours', ['name' => 'فلان بلا شركة']);
$mkDoc('T12-DOC-3', 'signed', '9 days', ['biz' => 'قديم']);
$mkDoc('T12-DOC-4', 'draft', null, ['biz' => 'مسودّة']);
$mkDoc('T12-DOC-6', 'signed', '7 days 12 hours', ['biz' => 'على حدّ النافذة']);
$mkDoc('T12-DOC-5', 'signed', '2 days 2 hours', []);

$shape = fn (string $name) => implode("\n", ['طلب تواصل من الموقع الإلكتروني', 'الاسم: '.$name, 'اسم النشاط: نشاط', 'الهاتف: 96890000000', 'البريد: a@b.c', 'نوع النشاط: التجزئة', 'لغة الصفحة: العربية', 'الرسالة:', 'مرحبا']);
$note = fn (int $lead, string $body, ?string $who = 'الموقع الإلكتروني') => DB::table('crm_notes')->insertGetId(['lead_id' => $lead, 'body' => $body, 'user_name' => $who, 'user_id' => null, 'created_at' => now(), 'updated_at' => now()]);
$n1 = $note($ids[0], $shape('أحمد'));
$n2 = $note($ids[1], $shape('سالم'));
$n2b = $note($ids[1], $shape('سالم ثانية'));
$n3 = $note($ids[2], $shape('خالد'));
$note($ids[3], 'ملاحظة موظّف عاديّة', 'موظّف');
$note($ids[4], "طلب تواصل من الموقع الإلكتروني\nناقص", 'الموقع الإلكتروني');
DB::table('crm_website_inquiry_reads')->insert(['lead_id' => $ids[2], 'user_id' => $psalesId, 'last_read_note_id' => $n3, 'created_at' => now(), 'updated_at' => now()]); // قرأه psales فلا يظهر له
DB::table('crm_website_inquiry_reads')->insert(['lead_id' => $ids[1], 'user_id' => $psalesId, 'last_read_note_id' => $n2, 'created_at' => now(), 'updated_at' => now()]); // قرأ الأولى لا الثانية

foreach ([$ids[0], $ids[1], $ids[2], $ids[3]] as $k => $l) { DB::table('crm_messages')->insert(['lead_id' => $l, 'direction' => 'in', 'body' => 'مرحبا', 'created_at' => now(), 'updated_at' => now()]); }
$lastIn = DB::table('crm_messages')->where('lead_id', $ids[0])->max('id');
DB::table('crm_reads')->insert(['lead_id' => $ids[0], 'user_id' => $psalesId, 'last_read_message_id' => $lastIn, 'created_at' => now(), 'updated_at' => now()]);

$sub = fn (int $biz, string $iv) => DB::table('subscriptions')->insertGetId(['business_id' => $biz, 'status' => 'نشط', 'ends_at' => DB::raw("(current_date + interval '{$iv}')::date"), 'starts_at' => now()->subMonth()->toDateString(), 'created_at' => now(), 'updated_at' => now()]);
$sA = $sub($extraBiz[0], '5 days'); $sub($extraBiz[1], '29 days'); $sub($extraBiz[2], '30 days'); $sub($extraBiz[3], '31 days'); $sub($extraBiz[4], '-1 day'); $sub($extraBiz[5], '0 days');
DB::table('dismissed_notifications')->insert(['user_id' => $superId, 'notif_key' => 'sub-'.$sA, 'created_at' => now(), 'updated_at' => now()]);
echo 'seeded t12: users+3 sector+1 businesses+3 leads='.count($ids).' tasks='.count($tasks)."\n";
