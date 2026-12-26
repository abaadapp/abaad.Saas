<?php
// T11 — بيانات واتساب اصطناعيّة في القاعدة المعزولة وحدها. لا رقم ولا رمز ولا زبون حقيقيّ: كلّ شيءٍ مولَّد هنا.
// يُعاد بناؤه في كلّ تشغيل (idempotent): يمسح ما كتبه ثمّ يكتبه. `--clean` يمسح فقط.
require dirname(__DIR__).'/t4/boot.php';

use App\Models\{Business, WhatsAppChat, WhatsAppChatAttachment, WhatsAppChatMessage, WhatsAppChatRead, WhatsAppConnection, WhatsAppMessage, User, Customer};
use Illuminate\Support\Facades\{DB, Schema, Storage};

$tables = ['whatsapp_chat_reads', 'whatsapp_chat_attachments', 'whatsapp_chat_messages', 'whatsapp_chats', 'whatsapp_messages', 'whatsapp_message_prices', 'whatsapp_connections'];
foreach ($tables as $t) { DB::table($t)->delete(); }
DB::table('cache')->where('key', 'like', '%whatsapp.webhook_unmatched.%')->delete();
DB::table('settings')->whereNull('business_id')->whereIn('key', ['whatsapp_enabled', 'whatsapp_shared_enabled'])->delete();
Storage::disk('local')->deleteDirectory('whatsapp-inbox');
if (in_array('--clean', $argv ?? [], true)) { echo json_encode(['cleaned' => true])."\n"; exit(0); }

// المنصّة تُفعَّل لواتساب (WhatsAppFeature::globallyEnabled) — لا رقم حقيقيّ
DB::table('settings')->insert(['business_id' => null, 'key' => 'whatsapp_enabled', 'value' => '1', 'created_at' => now(), 'updated_at' => now()]);
$A = 1; $B = 2;
$conn = fn (array $a) => WhatsAppConnection::create($a + ['provider' => 'meta_cloud', 'status' => 'active', 'access_token' => 'synthetic-token', 'connected_at' => now()->subDays(3)]);
$ids = [];
$ids['platform'] = $conn(['owner_type' => 'platform', 'purpose' => 'notifications', 'phone_number_id' => 'T11PLAT001', 'display_phone_number' => '+968 0000 0001', 'waba_id' => 'T11WABAP'])->id;
$ids['a_api'] = $conn(['owner_type' => 'business', 'business_id' => $A, 'purpose' => 'notifications', 'phone_number_id' => 'T11A0001', 'display_phone_number' => '+968 0000 1001', 'waba_id' => 'T11WABAA', 'supports_inbox' => true])->id;
$ids['b_own'] = $conn(['owner_type' => 'business', 'business_id' => $B, 'purpose' => 'notifications', 'link_type' => 'own_app', 'phone_number_id' => 'T11B0001', 'display_phone_number' => '+968 0000 2001', 'waba_id' => 'T11WABAB', 'webhook_key' => 'T11ownKey'.str_repeat('Ab3', 10), 'app_secret' => 'synthetic-b-app-secret', 'webhook_verify_token' => 'synthetic-b-verify-token', 'supports_inbox' => true])->id;
$ids['a_inactive'] = $conn(['owner_type' => 'business', 'business_id' => $A, 'purpose' => 'notifications', 'status' => 'inactive', 'coexistence' => true, 'phone_number_id' => 'T11A0002', 'display_phone_number' => '+968 0000 1002'])->id;

$msg = fn (array $a) => WhatsAppMessage::create($a + ['direction' => 'outbound', 'source_mode' => 'business_own', 'event_type' => 'order_created', 'language_code' => 'ar', 'quota_consumed' => false, 'dedupe_key' => 'T11-'.bin2hex(random_bytes(6))]);
// رسائل إشعارات (للحالات وللفتح من الصندوق)
$ids['m_queued'] = $msg(['business_id' => $A, 'whatsapp_connection_id' => $ids['a_api'], 'recipient_phone' => '96890000001', 'sender_phone_number_id' => 'T11A0001', 'provider_message_id' => 'wamid.T11.A.queued', 'status' => 'queued', 'body_snapshot' => 'مرحبًا — طلبك قيد التجهيز', 'queued_at' => now()->subHour()])->id;
$ids['m_sent'] = $msg(['business_id' => $A, 'whatsapp_connection_id' => $ids['a_api'], 'recipient_phone' => '96890000002', 'sender_phone_number_id' => 'T11A0001', 'provider_message_id' => 'wamid.T11.A.sent', 'status' => 'sent', 'body_snapshot' => 'إشعار مرسل', 'sent_at' => now()->subMinutes(50), 'queued_at' => now()->subHour()])->id;
$ids['m_delivered'] = $msg(['business_id' => $A, 'whatsapp_connection_id' => $ids['a_api'], 'recipient_phone' => '96890000003', 'sender_phone_number_id' => 'T11A0001', 'provider_message_id' => 'wamid.T11.A.delivered', 'status' => 'delivered', 'body_snapshot' => 'إشعار وصل', 'sent_at' => now()->subMinutes(40), 'delivered_at' => now()->subMinutes(39)])->id;
$ids['m_read'] = $msg(['business_id' => $A, 'whatsapp_connection_id' => $ids['a_api'], 'recipient_phone' => '96890000004', 'sender_phone_number_id' => 'T11A0001', 'provider_message_id' => 'wamid.T11.A.read', 'status' => 'read', 'body_snapshot' => 'إشعار قُرئ', 'sent_at' => now()->subMinutes(30), 'delivered_at' => now()->subMinutes(29), 'read_at' => now()->subMinutes(28)])->id;
$ids['m_failed'] = $msg(['business_id' => $A, 'whatsapp_connection_id' => $ids['a_api'], 'recipient_phone' => '96890000005', 'sender_phone_number_id' => 'T11A0001', 'provider_message_id' => 'wamid.T11.A.failed', 'status' => 'failed', 'error_code' => '131026', 'error_message' => 'undeliverable', 'failed_at' => now()->subMinutes(20)])->id;
$firstOrder = DB::table('orders')->where('business_id', $A)->orderBy('id')->value('id');
$firstInvoice = Schema::hasTable('customer_invoices') ? DB::table('customer_invoices')->where('business_id', $A)->orderBy('id')->value('id') : null;
WhatsAppMessage::whereKey($ids['m_sent'])->update(['order_id' => $firstOrder]);
if ($firstInvoice) { WhatsAppMessage::whereKey($ids['m_delivered'])->update(['customer_invoice_id' => $firstInvoice]); }
$ids['m_failed_ours'] = $msg(['business_id' => $A, 'whatsapp_connection_id' => $ids['a_api'], 'recipient_phone' => '96890000008', 'sender_phone_number_id' => 'T11A0001', 'provider_message_id' => 'wamid.T11.A.failed2', 'status' => 'failed', 'error_code' => '131031', 'error_message' => 'Account has been locked', 'failed_at' => now()->subMinutes(15)])->id;
$ids['m_b'] = $msg(['business_id' => $B, 'whatsapp_connection_id' => $ids['b_own'], 'recipient_phone' => '96890000006', 'sender_phone_number_id' => 'T11B0001', 'provider_message_id' => 'wamid.T11.B.sent', 'status' => 'sent', 'body_snapshot' => 'إشعار متجر ب', 'sent_at' => now()->subMinutes(10)])->id;
$ids['m_platform'] = $msg(['business_id' => $A, 'whatsapp_connection_id' => $ids['platform'], 'source_mode' => 'abaad_shared', 'recipient_phone' => '96890000007', 'sender_phone_number_id' => 'T11PLAT001', 'provider_message_id' => 'wamid.T11.P.sent', 'status' => 'sent', 'body_snapshot' => 'إشعار من رقم أبعاد', 'sent_at' => now()->subMinutes(5)])->id;

// محادثات الصندوق
$chat = fn (array $a) => WhatsAppChat::create($a + ['source_mode' => 'business_own']);
$cm = fn (array $a) => WhatsAppChatMessage::create($a + ['status' => 'received']);
$uA = User::where('email', 'admin_a@poc.test')->value('id');
$c1 = $chat(['business_id' => $A, 'whatsapp_connection_id' => $ids['a_api'], 'phone_number_id' => 'T11A0001', 'customer_phone' => '96891110001', 'profile_name' => 'زبون اصطناعي ١', 'last_inbound_at' => now()->subHours(2), 'last_message_at' => now()->subHours(2), 'last_preview' => 'أين طلبي؟', 'last_direction' => 'in']);
$m1 = $cm(['business_id' => $A, 'chat_id' => $c1->id, 'direction' => 'in', 'body' => 'مرحبًا', 'wamid' => 'wamid.T11.in.1', 'whatsapp_connection_id' => $ids['a_api'], 'phone_number_id' => 'T11A0001', 'received_at' => now()->subHours(3)]);
$m2 = $cm(['business_id' => $A, 'chat_id' => $c1->id, 'direction' => 'out', 'body' => 'أهلًا بك', 'wamid' => 'wamid.T11.out.1', 'whatsapp_connection_id' => $ids['a_api'], 'phone_number_id' => 'T11A0001', 'sender_user_id' => $uA, 'sender_name' => 'مستخدم admin_a', 'status' => 'delivered', 'sent_at' => now()->subHours(3)]);
$m3 = $cm(['business_id' => $A, 'chat_id' => $c1->id, 'direction' => 'in', 'body' => 'أين طلبي؟', 'wamid' => 'wamid.T11.in.2', 'whatsapp_connection_id' => $ids['a_api'], 'phone_number_id' => 'T11A0001', 'received_at' => now()->subHours(2), 'media_type' => 'image']);
// مرفق (ملف حقيقيّ اصطناعيّ على القرص المحلّيّ لـLaravel)
Storage::disk('local')->put("whatsapp-inbox/$A/t11-fixture.png", base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='));
$att = WhatsAppChatAttachment::create(['business_id' => $A, 'message_id' => $m3->id, 'disk' => 'local', 'path' => "whatsapp-inbox/$A/t11-fixture.png", 'name' => 'صورة.png', 'mime' => 'image/png', 'size' => 68]);
$c2 = $chat(['business_id' => $A, 'whatsapp_connection_id' => $ids['a_api'], 'phone_number_id' => 'T11A0001', 'customer_phone' => '96891110002', 'profile_name' => 'زبون بلا ردّ', 'last_inbound_at' => now()->subDays(3), 'last_message_at' => now()->subDays(3), 'last_preview' => 'خارج النافذة', 'last_direction' => 'in']);
$cm(['business_id' => $A, 'chat_id' => $c2->id, 'direction' => 'in', 'body' => 'خارج النافذة', 'wamid' => 'wamid.T11.in.3', 'whatsapp_connection_id' => $ids['a_api'], 'phone_number_id' => 'T11A0001', 'received_at' => now()->subDays(3)]);
$cB = $chat(['business_id' => $B, 'whatsapp_connection_id' => $ids['b_own'], 'phone_number_id' => 'T11B0001', 'customer_phone' => '96892220001', 'profile_name' => 'زبون متجر ب', 'last_inbound_at' => now()->subHour(), 'last_message_at' => now()->subHour(), 'last_preview' => 'سؤال', 'last_direction' => 'in']);
$mB = $cm(['business_id' => $B, 'chat_id' => $cB->id, 'direction' => 'in', 'body' => 'سؤال', 'wamid' => 'wamid.T11.in.B1', 'whatsapp_connection_id' => $ids['b_own'], 'phone_number_id' => 'T11B0001', 'received_at' => now()->subHour()]);
Storage::disk('local')->put("whatsapp-inbox/$B/t11-fixture.txt", "synthetic b file\n");
$attB = WhatsAppChatAttachment::create(['business_id' => $B, 'message_id' => $mB->id, 'disk' => 'local', 'path' => "whatsapp-inbox/$B/t11-fixture.txt", 'name' => 'ملف.txt', 'mime' => 'text/plain', 'size' => 17]);
WhatsAppChatRead::create(['business_id' => $A, 'chat_id' => $c2->id, 'user_id' => $uA, 'last_read_message_id' => 0]);

file_put_contents(__DIR__.'/data/ids.json', json_encode(['conn' => $ids, 'chat' => ['a1' => $c1->id, 'a2' => $c2->id, 'b1' => $cB->id], 'att' => ['a' => $att->id, 'b' => $attB->id], 'cm' => ['a_in1' => $m1->id, 'a_out' => $m2->id, 'a_in2' => $m3->id, 'b_in' => $mB->id], 'ownKey' => 'T11ownKey'.str_repeat('Ab3', 10), 'uA' => $uA]));
echo json_encode(['seeded' => true, 'connections' => count($ids), 'chats' => 3])."\n";
