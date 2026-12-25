<?php
// C16 — بياناتُ واتساب وإنستقرام الاصطناعيّة بنماذج Laravel (تُنادى من c16/world.mjs والقاعدةُ ملتقطة، ثمّ تعود كما كانت). يطبع المعرّفات JSON. لا رقمَ ولا رمزَ حقيقيًّا.
if (! getenv('C16_WORLD')) { fwrite(STDERR, "يُنادى من c16/world.mjs وحده\n"); exit(2); }
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{Branch, Business, Category, ChannelAutomation, ChannelAutomationRun, CrmLead, CrmMessage, Customer, CustomerInvoice, InstagramConnection, InstagramEvent, Order, PaymentGateway, PlatformInvoiceSend, Product, Setting, SignupRequestSend, SupportConversation, SupportMessage, User, WhatsAppBilling, WhatsAppBillingTrial, WhatsAppCampaign, WhatsAppCampaignRecipient, WhatsAppCampaignTemplate, WhatsAppChat, WhatsAppChatAttachment, WhatsAppChatMessage, WhatsAppClientLink, WhatsAppConnection, WhatsAppMessage, WhatsAppOptOut, WhatsAppSenderAdoption, WhatsAppTemplateMapping};
use Illuminate\Support\Facades\{DB, Storage};
DB::beginTransaction();
$id = [];
$user = fn (string $e) => User::where('email', "$e@poc.test")->first();
$pw = $user('admin_a')->password;
$set = fn ($b, $k, $v) => Setting::updateOrCreate(['business_id' => $b, 'key' => $k], ['value' => $v]);
foreach ([['c16_view', 1, 'cashier', ['permissions' => ['orders'], 'whatsapp_inbox' => 'view']], ['c16_reply', 1, 'cashier', ['permissions' => ['orders', 'customers', 'marketing'], 'whatsapp_inbox' => 'reply']], ['c16_integ', 1, 'cashier', ['permissions' => ['integrations', 'marketing']]], ['c16_none', 1, 'cashier', ['permissions' => ['orders']]]] as [$key, $biz, $role, $extra]) {
    $u = User::create(['business_id' => $biz, 'name' => "موظف $key", 'email' => "$key@poc.test", 'role' => $role, 'status' => 'نشط', 'password' => 'x', 'permissions_known' => '2027-01'] + $extra);
    DB::table('users')->where('id', $u->id)->update(['password' => $pw]); $id[$key] = $u->id;
}
// هواتفُ التجّار: الدعمُ يعرف التاجر برقمه إن كان وحدَه عليه
User::whereKey($user('admin_a')->id)->update(['phone' => '+968 9555 0001']); User::whereKey($user('admin_c')->id)->update(['phone' => '95550003']);
User::whereKey($user('manager_a')->id)->update(['phone' => '95550009']); User::whereKey($user('admin_d')->id)->update(['phone' => '95550009']); // رقمٌ على تاجرين
$id['admin_a'] = $user('admin_a')->id; $id['admin_b'] = $user('admin_b')->id;

foreach (['whatsapp_enabled' => '1', 'whatsapp_campaigns' => 'all', 'channel_automations' => 'all', 'instagram_link' => 'all', 'instagram_config_id' => '123456789'] as $k => $v) $set(null, $k, $v);
Business::whereIn('id', [1, 2, 3, 5])->update(['whatsapp_enabled' => true, 'whatsapp_mode' => 'business_own', 'whatsapp_own_allowed' => true]);
Business::whereKey(4)->update(['whatsapp_enabled' => true, 'whatsapp_mode' => 'abaad_shared', 'whatsapp_shared_allowed' => true, 'name_en' => 'Shop D']);
Business::whereIn('id', [3, 4, 5])->update(['status' => 'نشط', 'ends_at' => '2027-12-23']); // المحجوبُ منها في بذرة t4 لا يبلغ المتحكّم
Business::whereKey(1)->update(['name_en' => 'Shop A & Co']);

// ── الوصلات: رقمُ المنصّة، ورقمُ المبيعات، وAPI معفاة، ورقمُ تطبيق الأعمال، وتطبيقُ التاجر، ومقفلةُ الفوترة
$conn = fn (array $a) => WhatsAppConnection::create($a + ['owner_type' => 'business', 'provider' => 'meta_cloud', 'purpose' => 'notifications', 'status' => 'active', 'access_token' => 'synthetic-token-'.($a['phone_number_id'] ?? ''), 'connected_at' => now()->subDays(9)]);
$c = [];
$c['plat'] = $conn(['owner_type' => 'platform', 'waba_id' => '700000000000000', 'meta_business_id' => '555000111', 'phone_number_id' => '710000000000001', 'display_phone_number' => '+968 7000 0001', 'supports_inbox' => true]);
$c['sales'] = $conn(['owner_type' => 'platform', 'purpose' => 'crm_sales', 'status' => 'inactive', 'waba_id' => '700000000000000', 'phone_number_id' => '710000000000002', 'display_phone_number' => '+968 7000 0002']);
$c['api'] = $conn(['business_id' => 1, 'waba_id' => '600000000000001', 'phone_number_id' => '610000000000001', 'display_phone_number' => '+968 6000 0001', 'billing_exempt' => true, 'supports_inbox' => true]);
$c['coex'] = $conn(['business_id' => 1, 'waba_id' => '600000000000011', 'phone_number_id' => '610000000000011', 'display_phone_number' => '+968 6000 0011', 'coexistence' => true, 'billing_exempt' => true, 'metadata' => ['coexistence_sync' => ['started_at' => now()->subHour()->toIso8601String()]]]);
$c['own'] = $conn(['business_id' => 2, 'waba_id' => '600000000000002', 'phone_number_id' => '610000000000002', 'display_phone_number' => '+968 6000 0002', 'link_type' => 'own_app', 'webhook_key' => 'c16ownKey'.str_repeat('Ab3', 10), 'app_secret' => 'synthetic-b-app-secret', 'webhook_verify_token' => 'synthetic-b-verify-token', 'billing_state' => 'confirmed', 'billing_owner_name' => 'Owner B', 'billing_evidence' => ['waba_id' => '600000000000002', 'owner_id' => '42']]);
$c['locked'] = $conn(['business_id' => 3, 'waba_id' => '600000000000003', 'phone_number_id' => '610000000000003', 'display_phone_number' => '+968 6000 0003']);
$c['guided'] = $conn(['business_id' => 5, 'waba_id' => '600000000000005', 'phone_number_id' => '610000000000005', 'display_phone_number' => '+968 6000 0005', 'billing_exempt' => true]);
foreach ($c as $k => $x) $id['c_'.$k] = $x->id;
$id['bill3'] = WhatsAppBilling::create(['business_id' => 3, 'waba_id' => '600000000000003', 'state' => 'proven', 'proven_at' => now()->subDays(3), 'owner_id' => '900', 'owner_name' => 'Owner C', 'facts' => ['reach' => 1], 'evidence' => ['kind' => 'invoice', 'reference' => 'INV-1', 'owner_id' => '900', 'waba_id' => '600000000000003']])->id;
$id['adopt1'] = WhatsAppSenderAdoption::create(['business_id' => 1, 'whatsapp_connection_id' => $c['api']->id, 'phone_number_id' => $c['api']->phone_number_id, 'phone' => '+968 6000 0001', 'via' => 'embedded', 'state' => 'adopted', 'adopted_at' => now()->subDays(2), 'health_checked_at' => now()->subHours(1)])->id;
$id['adopt3'] = WhatsAppSenderAdoption::create(['business_id' => 3, 'whatsapp_connection_id' => $c['locked']->id, 'phone_number_id' => $c['locked']->phone_number_id, 'phone' => '+968 6000 0003', 'via' => 'embedded', 'state' => 'checking', 'next_check_at' => now()->addHours(3)])->id;
foreach ([[1, 'business', 'order_received', 'APPROVED'], [1, 'business', 'inbox_followup', 'APPROVED'], [2, 'business', 'order_received', 'PENDING'], [null, 'platform', 'order_received', 'APPROVED']] as [$b, $sc, $ev, $st]) WhatsAppTemplateMapping::create(['scope_type' => $sc, 'business_id' => $b, 'event_type' => $ev, 'template_name' => $ev === 'inbox_followup' ? 'abaad_inbox_followup' : 'tpl_'.$ev, 'language_code' => 'ar', 'enabled' => true, 'meta_status' => $st, 'approved_languages' => ['ar'], 'body_by_language' => ['ar' => 'مرحبًا من {{1}} — لدينا ردٌّ على رسالتك.']]);

// ── العملاء
$cust = fn ($b, $n, $p, $l = null) => Customer::create(['business_id' => $b, 'name' => $n, 'phone' => $p, 'language' => $l, 'points' => 0]);
$id['cu_ar'] = $cust(1, 'سالم صاحب الطلب', '9111 0001', 'ar')->id; $id['cu_en'] = $cust(1, 'Mary English', '+96891110002', 'en')->id;
$cust(1, 'مكرّر أوّل', '91110003'); $cust(1, 'مكرّر ثانٍ', '0096891110003'); $id['cu_b'] = $cust(2, 'زبون ب', '91110001')->id; $id['cu_e'] = $cust(5, 'زبون الطلب الآلي', '91110005', 'ar')->id;
// ── رسائلُ خرجت (للحالات، ولنسبة ردّ الزبون إلى متجره على رقم المنصّة)
$msg = fn (array $a) => WhatsAppMessage::create($a + ['direction' => 'outbound', 'source_mode' => 'business_own', 'event_type' => 'order_received', 'language_code' => 'ar', 'quota_consumed' => false, 'dedupe_key' => 'C16-'.bin2hex(random_bytes(6)), 'body_snapshot' => 'إشعار', 'recipient_phone' => '96891110001']);
// طلباتٌ وفواتيرُ: القاعدةُ بلا أيٍّ منها، وبدونها تقف كلُّ مهمّةِ إرسالٍ عند «بلا موضوع» فلا يخرج شيءٌ ليُقارَن
$id['cu_d'] = $cust(4, 'زبون المشترك', '92220001', 'ar')->id; $id['cu_nophone'] = Customer::create(['business_id' => 1, 'name' => 'بلا رقم', 'points' => 0])->id;
$ord = fn (int $b, ?int $cu, string $n, string $st) => Order::withoutEvents(fn () => Order::create(['business_id' => $b, 'branch_id' => Branch::where('business_id', $b)->orderBy('id')->value('id'), 'number' => $n, 'status' => $st, 'customer_id' => $cu, 'subtotal' => 5, 'total' => 5, 'ordered_at' => now()->subDay()]));
$id['ord_old'] = $ord(1, $id['cu_ar'], 'C16-0', 'مكتمل')->id; $order = $ord(1, $id['cu_ar'], 'C16-1', 'جاهز'); $id['ord1'] = $order->id; $id['ord_en'] = $ord(1, $id['cu_en'], 'C16-2', 'مؤكّد')->id; $id['ord_np'] = $ord(1, $id['cu_nophone'], 'C16-3', 'جاهز')->id; $id['ord_anon'] = $ord(1, null, 'C16-6', 'جاهز')->id;
$id['ord4'] = $ord(4, $id['cu_d'], 'C16-4', 'جاهز')->id; $id['ord5'] = $ord(5, $id['cu_e'], 'C16-5', 'جاهز')->id; $id['ord2'] = $ord(2, $id['cu_b'], 'C16-7', 'جاهز')->id;
$bill = fn (int $b, int $cu, ?string $n) => CustomerInvoice::withoutEvents(fn () => CustomerInvoice::create(['business_id' => $b, 'branch_id' => Branch::where('business_id', $b)->orderBy('id')->value('id'), 'customer_id' => $cu, 'number' => $n, 'status' => 'صادرة', 'issued_at' => now()->toDateString(), 'due_at' => now()->addDays(3)->toDateString(), 'subtotal' => 10, 'discount_total' => 0, 'tax_total' => 0, 'total' => 10]));
$inv = $bill(1, $id['cu_ar'], 'INV/C16 1'); $id['inv1'] = $inv->id; $id['inv_en'] = $bill(1, $id['cu_en'], 'C16-I2')->id; $id['inv_np'] = $bill(1, $id['cu_nophone'], 'C16-I3')->id; $id['inv5'] = $bill(5, $id['cu_e'], 'C16-I5')->id; $id['inv4'] = $bill(4, $id['cu_d'], 'C16-I4')->id;
$id['prep5'] = App\Models\CustomerInvoicePreparation::withoutEvents(fn () => App\Models\CustomerInvoicePreparation::create(['business_id' => 5, 'customer_invoice_id' => $id['inv5'], 'fulfillment_type' => 'pickup', 'scheduled_for' => now()->addDay(), 'is_gift' => false, 'hide_sender' => false]))->id;
$id['pay1'] = App\Models\CustomerPaymentLink::create(['business_id' => 1, 'customer_id' => $id['cu_ar'], 'customer_invoice_id' => $id['inv1'], 'reference' => 'pay-c16', 'amount' => 4.5, 'currency' => 'OMR', 'status' => 'paid', 'paid_at' => now()])->id; $id['pay0'] = App\Models\CustomerPaymentLink::create(['business_id' => 1, 'customer_id' => $id['cu_ar'], 'reference' => 'pay-c16-0', 'amount' => 2, 'currency' => 'OMR', 'status' => 'paid', 'paid_at' => now()])->id;
foreach (['queued' => [], 'sent' => ['sent_at' => now()->subMinutes(50)], 'delivered' => ['sent_at' => now()->subMinutes(40), 'delivered_at' => now()->subMinutes(39)], 'read' => ['sent_at' => now()->subMinutes(30), 'read_at' => now()->subMinutes(28)], 'failed' => ['failed_at' => now()->subMinutes(20), 'error_code' => '131026', 'error_message' => 'undeliverable']] as $st => $x)
    $id['m_'.$st] = $msg(['business_id' => 1, 'whatsapp_connection_id' => $c['api']->id, 'sender_phone_number_id' => $c['api']->phone_number_id, 'provider_message_id' => 'wamid.C16.'.$st, 'status' => $st, 'order_id' => $st === 'sent' ? $order?->id : null, 'customer_invoice_id' => $st === 'delivered' ? $inv?->id : null] + $x)->id;
$id['m_own'] = $msg(['business_id' => 2, 'whatsapp_connection_id' => $c['own']->id, 'sender_phone_number_id' => $c['own']->phone_number_id, 'provider_message_id' => 'wamid.C16.own', 'status' => 'sent', 'sent_at' => now()->subHour()])->id;
$id['m_lock'] = $msg(['business_id' => 3, 'whatsapp_connection_id' => $c['locked']->id, 'sender_phone_number_id' => $c['locked']->phone_number_id, 'provider_message_id' => 'wamid.C16.lock', 'status' => 'sent', 'sent_at' => now()->subHour()])->id;
foreach ([[4, '96892220001', 'one', 2], [4, '96892220002', 'two4', 2], [1, '96892220002', 'two1', 3], [4, '96892220003', 'old', 20], [4, '96892220004', 'ancient', 100]] as [$b, $p, $k, $days]) {
    $m = $msg(['business_id' => $b, 'whatsapp_connection_id' => $c['plat']->id, 'source_mode' => 'abaad_shared', 'sender_phone_number_id' => $c['plat']->phone_number_id, 'provider_message_id' => 'wamid.C16.p.'.$k, 'status' => 'delivered', 'recipient_phone' => $p, 'sent_at' => now()->subDays($days)]);
    DB::table('whatsapp_messages')->where('id', $m->id)->update(['created_at' => now()->subDays($days)]); $id['mp_'.$k] = $m->id;
}
// ── محادثاتُ الصندوق
$chat = fn (array $a) => WhatsAppChat::create($a + ['source_mode' => 'business_own']);
$cm = function (array $a, $at = null) { $m = WhatsAppChatMessage::create($a + ['status' => 'received']); if ($at) DB::table('whatsapp_chat_messages')->where('id', $m->id)->update(['created_at' => $at]); return $m; };
$mk = function ($key, $b, $con, $phone, $hours, $extra = []) use ($chat, $cm, &$id) {
    $at = now()->subHours($hours);
    $ch = $chat(['business_id' => $b, 'whatsapp_connection_id' => $con->id, 'phone_number_id' => $con->phone_number_id, 'customer_phone' => $phone, 'profile_name' => "زبون $key", 'last_inbound_at' => $at, 'last_message_at' => $at, 'last_preview' => 'أين طلبي؟', 'last_direction' => 'in'] + $extra);
    $id['ch_'.$key] = $ch->id;
    $id['cm_'.$key] = $cm(['business_id' => $b, 'chat_id' => $ch->id, 'direction' => 'in', 'body' => 'أين طلبي؟', 'wamid' => "wamid.C16.in.$key", 'whatsapp_connection_id' => $con->id, 'phone_number_id' => $con->phone_number_id, 'received_at' => $at], $at)->id;
    return $ch;
};
$open = $mk('open', 1, $c['api'], '96891110001', 2, ['customer_id' => $id['cu_ar']]); $mk('stale', 1, $c['api'], '96891110002', 60, ['customer_id' => $id['cu_en']]); $mk('coex', 1, $c['coex'], '96891110021', 3);
$mk('own', 2, $c['own'], '96891110001', 1); $mk('locked', 3, $c['locked'], '96891110031', 1); $mk('shared', 4, $c['plat'], '96892220001', 1, ['source_mode' => 'abaad_shared']); $mk('shstale', 4, $c['plat'], '96892220003', 50, ['source_mode' => 'abaad_shared']); $mk('guided', 5, $c['guided'], '96891110005', 1, ['customer_id' => $id['cu_e']]);
$id['cm_out'] = $cm(['business_id' => 1, 'chat_id' => $open->id, 'direction' => 'out', 'body' => 'أهلًا بك', 'wamid' => 'wamid.C16.out', 'whatsapp_connection_id' => $c['api']->id, 'phone_number_id' => $c['api']->phone_number_id, 'sender_user_id' => $id['admin_a'], 'sender_name' => 'مستخدم admin_a', 'status' => 'sent', 'sent_at' => now()->subHours(3)], now()->subHours(3))->id;
for ($i = 0; $i < 60; $i++) $cm(['business_id' => 1, 'chat_id' => $open->id, 'direction' => $i % 3 ? 'in' : 'out', 'body' => "رسالة $i", 'wamid' => "wamid.C16.h$i", 'whatsapp_connection_id' => $c['api']->id, 'phone_number_id' => $c['api']->phone_number_id, 'received_at' => now()->subDays(5)->addMinutes($i), 'status' => $i % 3 ? 'history' : 'read'], now()->subDays(5)->addMinutes($i));
$png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');
foreach ([['png', 'صورة "العيد".png', 'image/png', $png, 1, 'cm_open'], ['pdf', 'invoice 50%.pdf', 'application/pdf', '%PDF-1.4 x', 1, 'cm_open'], ['odd', 'سجل.bin', 'application/x-odd', 'abc', 1, 'cm_open'], ['gone', 'x.png', 'image/png', null, 1, 'cm_open'], ['b', 'b.png', 'image/png', $png, 2, 'cm_own']] as [$k, $n, $mi, $by, $b, $on]) {
    $p = "whatsapp-inbox/$b/c16-$k.fix"; if ($by !== null) Storage::disk('local')->put($p, $by);
    $id['at_'.$k] = WhatsAppChatAttachment::create(['business_id' => $b, 'message_id' => $id[$on], 'disk' => 'local', 'path' => $p, 'name' => $n, 'mime' => $mi, 'size' => strlen((string) $by)])->id;
}
// ── حملةٌ وقالبُها ومن أوقف
$id['tpl'] = WhatsAppCampaignTemplate::create(['business_id' => 1, 'waba_id' => '600000000000001', 'meta_name' => 'abaad_offer_1', 'meta_id' => '771', 'title' => 'عرض', 'language' => 'ar', 'body' => 'أهلًا', 'variables' => [], 'category' => 'MARKETING', 'status' => 'PENDING', 'checked_at' => now()->subDay()])->id;
WhatsAppCampaignTemplate::create(['business_id' => 1, 'waba_id' => '600000000000001', 'meta_name' => 'abaad_offer_1', 'meta_id' => '772', 'title' => 'Offer', 'language' => 'en', 'body' => 'Hi', 'variables' => [], 'category' => 'MARKETING', 'status' => 'REJECTED', 'rejected_reason' => 'INVALID_FORMAT', 'checked_at' => now()->subDay()]);
WhatsAppCampaignTemplate::create(['business_id' => 2, 'waba_id' => '600000000000002', 'meta_name' => 'abaad_offer_2', 'meta_id' => '773', 'title' => 'ب', 'language' => 'ar', 'body' => 'x', 'variables' => [], 'category' => 'MARKETING', 'status' => 'PENDING']);
$camp = WhatsAppCampaign::create(['business_id' => 1, 'template_id' => $id['tpl'], 'whatsapp_connection_id' => $c['api']->id, 'name' => 'حملة', 'message' => ['meta_name' => 'abaad_offer_1', 'language' => 'ar', 'body' => 'أهلًا', 'variables' => [], 'button' => null], 'audience' => ['segment' => 'all'], 'status' => 'done', 'total' => 3, 'created_by' => $id['admin_a']]);
foreach ([['96891110001', 'sent'], ['96891110002', 'delivered'], ['96891110031', 'sent']] as $i => [$p, $s]) $id["cr$i"] = WhatsAppCampaignRecipient::create(['business_id' => 1, 'campaign_id' => $camp->id, 'phone' => $p, 'name' => 'x', 'status' => $s, 'wamid' => "wamid.C16.camp$i", 'sent_at' => now()->subDays(8)])->id;
WhatsAppOptOut::create(['business_id' => 1, 'phone' => '96891110002', 'source' => 'customer']); WhatsAppOptOut::create(['business_id' => 1, 'phone' => '96891110031', 'source' => 'meta']);
// ── أتمتةُ القنوات
$auto = fn (array $a) => ChannelAutomation::create($a + ['business_id' => 1, 'channel' => 'whatsapp', 'trigger' => 'keyword', 'match' => 'contains', 'excluded' => [], 'reply_ar' => 'ردّ', 'reply_en' => null, 'buttons' => [], 'status' => 'published', 'cooldown_minutes' => 60, 'published_at' => now()->subDay()]);
$product = Product::where('business_id', 1)->where('active', true)->orderBy('id')->first();
$id['au_hours'] = $auto(['name' => 'ساعات العمل', 'keywords' => ['ساعات العمل', 'دوام'], 'reply_ar' => 'أهلًا {الاسم}، {المتجر} يفتح 9–10. آخر طلب: {آخر_طلب}', 'reply_en' => 'Hi {name}, {store} opens 9-10', 'buttons' => [['type' => 'reply', 'title' => 'الموقع'], ['type' => 'reply', 'title' => 'الأسعار']]])->id;
$id['au_price'] = $auto(['name' => 'سعر', 'keywords' => ['بكم', 'سعر'], 'match' => 'contains', 'reply_ar' => '{المنتج} بـ{السعر} — {رابط_المنتج}', 'product_id' => $product?->id, 'buttons' => [['type' => 'link', 'title' => 'المتجر', 'url' => 'https://shop.example.test/x']]])->id;
$id['au_exact'] = $auto(['name' => 'رمز', 'keywords' => ['WIFI'], 'match' => 'exact', 'excluded' => ['لا'], 'reply_ar' => 'pass: 1234', 'buttons' => array_map(fn ($i) => ['type' => 'reply', 'title' => "خيار $i"], range(1, 5))])->id;
$id['au_draft'] = $auto(['name' => 'مسودة', 'keywords' => ['مسودة'], 'status' => 'draft', 'published_at' => null])->id;
Storage::disk('local')->put('channel-automations/1/menu.png', $png);
$id['au_file'] = $auto(['name' => 'قائمة', 'keywords' => ['قائمة'], 'reply_ar' => 'القائمة', 'attachment_path' => 'channel-automations/1/menu.png', 'attachment_name' => 'menu.png', 'attachment_mime' => 'image/png'])->id;
$id['au_b'] = $auto(['business_id' => 2, 'name' => 'ب', 'keywords' => ['ساعات']])->id;
$id['au_ig'] = $auto(['channel' => 'instagram', 'trigger' => 'comment', 'match' => 'any', 'name' => 'تعليق', 'keywords' => [], 'posts' => [['id' => '17900000000000001', 'caption' => 'منشور']], 'public_replies' => ['راسلناك {name}', 'تمّ'], 'reply_ar' => 'أهلًا {الاسم}'])->id;
$id['au_igm'] = $auto(['channel' => 'instagram', 'trigger' => 'message', 'name' => 'رسالة', 'keywords' => ['سعر', 'price'], 'reply_ar' => 'السعر 5', 'reply_en' => 'Price 5'])->id;
ChannelAutomationRun::create(['business_id' => 1, 'automation_id' => $id['au_hours'], 'channel' => 'whatsapp', 'source_key' => 'wa:old', 'recipient' => '96891110088', 'status' => 'sent', 'created_at' => now()->subMinutes(5)]);
// ── إنستقرام
$ig = fn (array $a) => InstagramConnection::create($a + ['username' => 'shop_a', 'name' => 'Shop A', 'access_token' => 'synthetic-ig-token', 'permissions' => ['instagram_basic', 'instagram_manage_messages', 'instagram_manage_comments'], 'subscribed_fields' => ['comments', 'messages', 'messaging_postbacks'], 'status' => 'active', 'connected_at' => now()->subDays(4), 'token_expires_at' => now()->addDays(40)]);
$id['ig1'] = $ig(['business_id' => 1, 'ig_user_id' => '17841400000000001', 'ig_scoped_id' => '99000000000000001'])->id;
$id['ig2'] = $ig(['business_id' => 2, 'ig_user_id' => '17841400000000002', 'username' => 'shop_b', 'status' => 'needs_relink'])->id;
InstagramEvent::create(['business_id' => 1, 'instagram_connection_id' => $id['ig1'], 'event_key' => 'm:messages:mid.seed', 'field' => 'messages', 'payload' => ['x' => 1], 'counterpart' => '55', 'received_at' => now()->subHour(), 'processed_at' => now()->subHour()]);
$id['del'] = App\Models\InstagramDataDeletion::create(['confirmation_code' => 'ABCDEF123456', 'meta_user_id' => '1', 'business_id' => null, 'status' => 'completed', 'completed_at' => '2026-12-01 10:20:30'])->id;
// ── الدعم والمبيعات ووثائقُ المنصّة
$conv = SupportConversation::create(['reference' => 'SUP-'.now()->format('Y').'-000007', 'business_id' => 3, 'opened_by' => $user('admin_c')->id, 'subject' => 'قديمة', 'category' => 'أخرى', 'channel' => 'whatsapp', 'contact_phone' => '96895550003', 'status' => 'resolved', 'priority' => 'normal', 'last_message_at' => now()->subHours(3), 'resolved_at' => now()->subHours(2)]);
SupportMessage::create(['conversation_id' => $conv->id, 'sender_scope' => 'business', 'body' => 'x', 'external_message_id' => 'wamid.C16.sup', 'is_internal' => false]);
$lead = CrmLead::create(['phone' => '96893330001', 'phone_raw' => '93330001', 'name' => 'مهتمّ', 'source' => 'manual', 'status' => 'lost', 'stage' => 'lost', 'lost_reason' => 'price', 'lost_note' => 'غالٍ']); $id['lead'] = $lead->id;
CrmMessage::create(['lead_id' => $lead->id, 'direction' => 'out', 'body' => 'مرحبًا', 'external_message_id' => 'wamid.C16.crm', 'delivery' => 'sent']);
// وثيقتا المنصّة اللتان تصلهما حالاتُ رقم أبعاد: عرضُ طلب الاشتراك، وفاتورةُ المنصّة (كانتا بلا صفّ فلا تُبلَغان)
$sr = DB::table('signup_requests')->insertGetId(['ref' => 'C16-REQ', 'company_name' => 'شركة', 'phone' => '93330002', 'send_status' => 'sent', 'payload' => '{}', 'created_at' => now(), 'updated_at' => now()]);
$sd = DB::table('signup_request_documents')->insertGetId(['signup_request_id' => $sr, 'number' => 'C16-Q1', 'snapshot' => '{}', 'snapshot_hash' => 'x', 'total' => 10, 'token_hash' => 'c16', 'token_enc' => 'x', 'token_expires_at' => now()->addDay(), 'issued_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
$pi = DB::table('invoices')->insertGetId(['number' => 'C16-PI', 'business_id' => 1, 'amount' => 10, 'status' => 'مدفوعة', 'issued_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
foreach ([['old', 'read', 60], ['quote', 'sent', 5]] as [$k, $st, $ago]) $id['quote_'.$k] = SignupRequestSend::create(['signup_request_id' => $sr, 'document_id' => $sd, 'channel' => 'whatsapp', 'phone' => '96893330002', 'status' => $st, 'provider_message_id' => 'wamid.C16.'.$k, 'idempotency_key' => 'c16'.$k, 'sent_at' => now()->subMinutes($ago)])->id;
$id['has_signup'] = true;
PlatformInvoiceSend::create(['business_id' => 1, 'invoice_id' => $pi, 'kind' => 'invoice', 'phone' => '96893330003', 'status' => 'sent', 'provider_message_id' => 'wamid.C16.pinv', 'sent_at' => now()->subMinutes(5)]);
// ── الطلبُ الآليّ (متجر 5): كلُّ شروطه مستوفاة
Business::whereKey(5)->update(['customer_invoice_preparation_enabled' => true]); $set(5, 'whatsapp_orders_enabled', '1');
PaymentGateway::updateOrCreate(['business_id' => 5, 'provider' => 'paymob'], ['mode' => 'test', 'active' => true, 'public_key' => 'omn_pk_test_x', 'secret_key' => 'omn_sk_test_x', 'hmac_secret' => 'hmac', 'api_key' => 'apikey', 'card_integration_id' => '1234']);
App\Support\MarketingSettings::save(5, 'website', ['store_on' => '1', 'store_pay_cod' => '1', 'store_delivery_fee' => '2', 'store_free_delivery_over' => '100', 'store_delivery_areas' => "Qurum\nAl Khuwair", 'store_delivery_slots' => "9 ص – 12 م\n4 م – 8 م"]);
$cat = fn ($n, $e, $o) => Category::create(['business_id' => 5, 'name' => $n, 'name_en' => $e, 'sort_order' => $o]);
$fl = $cat('ورد C16', 'Flowers C16', 1); $gf = $cat('هدايا C16', 'Gifts C16', 2);
foreach ([['باقة ورد', 'Rose bouquet', $fl, 20, 50], ['باقة صغيرة', 'Small bouquet', $fl, 12.5, 4], ['كوب', 'Mug', $gf, 5, 10]] as $i => [$n, $e, $ca, $pr, $q]) $id["prod$i"] = Product::create(['business_id' => 5, 'category_id' => $ca->id, 'name' => $n, 'name_en' => $e, 'price' => $pr, 'cost' => 2, 'quantity' => $q, 'alert_qty' => 1, 'active' => true, 'published' => true])->id;
App\Models\Addon::create(['business_id' => 5, 'name' => 'شوكولاتة', 'name_en' => 'Chocolate', 'price' => 3, 'active' => true, 'pos_enabled' => true, 'web_enabled' => true, 'scope' => App\Models\Addon::SCOPE_ALL]);
// ── روابطُ ربط العميل
foreach ([['live', now()->addDays(2), []], ['dead', now()->subDay(), []], ['off', now()->addDays(2), ['revoked_at' => now()->subHour(), 'revoked_by_name' => 'x']]] as [$k, $e, $x]) $id['link_'.$k] = WhatsAppClientLink::create(['business_id' => 3, 'token_hash' => hash('sha256', substr($k.str_repeat('t', 40), 0, 40)), 'created_by' => 1, 'created_by_name' => 'مدير', 'expires_at' => $e] + $x)->id;
DB::commit();
$id['ig_verify'] = App\Support\InstagramPlatform::verifyToken();
// حمولةُ كلّ مهمّةٍ كما يكتبها Laravel، بمعرّفٍ يُبدَّل في السيناريو
Illuminate\Support\Facades\Queue::setDefaultDriver('database');
foreach (['SendWhatsAppMessage' => 'whatsapp', 'AnswerInstagramEvent' => 'default', 'RequestWhatsAppCoexistenceSync' => 'whatsapp', 'IssueWhatsAppOrderPayment' => 'whatsapp'] as $k => $q) { $n = "App\\Jobs\\$k"; app('queue')->connection('database')->pushOn($q, new $n(424242)); $id['jobs'][$k] = DB::table('jobs')->orderByDesc('id')->value('payload'); DB::table('jobs')->orderByDesc('id')->limit(1)->delete(); }
app('queue')->connection('database')->pushOn('whatsapp', new App\Jobs\SendWebsiteLeadWhatsAppAlert(424242, 434343)); $id['jobs']['SendWebsiteLeadWhatsAppAlert'] = DB::table('jobs')->orderByDesc('id')->value('payload'); DB::table('jobs')->orderByDesc('id')->limit(1)->delete();
$id['invoice_type'] = (new CustomerInvoice)->getMorphClass();
$id['app_url'] = rtrim((string) config('app.url'), '/');
$id['cache_prefix'] = config('cache.prefix');
echo json_encode($id, JSON_UNESCAPED_UNICODE)."\n";
