<?php
// ما يلزم النماذجَ في النسخة المعزولة: ميزاتٌ مغلقةٌ بباقتها، وقنواتٌ برموزٍ اصطناعيّة لا تعمل عند أحد، ومحادثاتٌ يُردّ عليها.   ABAAD=<مجلّدُ Laravel المعزول> php browser_forms_seed.php on|off
$A = getenv('ABAAD'); require "$A/vendor/autoload.php"; $app = require "$A/bootstrap/app.php"; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
use App\Models\{Business, InstagramConnection, Setting, SubscriptionAgreement, User, WhatsAppChat, WhatsAppChatMessage, WhatsAppConnection}; use Illuminate\Support\Facades\DB;
if ((int) config('database.connections.pgsql.port') === 5432) { fwrite(STDERR, "not an isolated copy\n"); exit(1); }
$keys = ['whatsapp_enabled' => '1', 'whatsapp_campaigns' => 'all', 'channel_automations' => 'all', 'instagram_link' => 'all', 'instagram_config_id' => '123456789'];
WhatsAppChatMessage::whereIn('chat_id', WhatsAppChat::where('customer_phone', '96891119999')->pluck('id'))->delete(); WhatsAppChat::where('customer_phone', '96891119999')->delete(); WhatsAppConnection::where('waba_id', '600000000009999')->delete(); InstagramConnection::where('business_id', 1)->where('username', 'drill')->delete(); SubscriptionAgreement::where('business_id', 1)->where('cycle', 'drill')->delete(); DB::table('expense_types')->where('name', 'اختبار نوع')->delete(); DB::table('job_titles')->where('name', 'وظيفةُ تجربة')->delete();
if (($argv[1] ?? '') !== 'on') { DB::table('settings')->whereNull('business_id')->whereIn('key', array_keys($keys))->delete(); echo "off\n"; exit; }
foreach ($keys as $k => $v) Setting::updateOrCreate(['business_id' => null, 'key' => $k], ['value' => $v]);
DB::table('expense_types')->insert(['business_id' => 1, 'name' => 'اختبار نوع', 'created_at' => now(), 'updated_at' => now()]);
DB::table('job_titles')->insert(['business_id' => 1, 'name' => 'وظيفةُ تجربة', 'role' => 'cashier', 'created_at' => now(), 'updated_at' => now()]);
Business::whereKey(1)->update(['whatsapp_enabled' => true, 'whatsapp_mode' => 'business_own', 'whatsapp_own_allowed' => true]);
SubscriptionAgreement::create(['business_id' => 1, 'features' => ['enterprise_transfers' => true, 'enterprise_replenishment' => true], 'limits' => [], 'cycle' => 'drill', 'terms' => []]);
$c = WhatsAppConnection::create(['owner_type' => 'business', 'business_id' => 1, 'provider' => 'meta_cloud', 'purpose' => 'notifications', 'status' => 'active', 'access_token' => 'synthetic', 'connected_at' => now(), 'waba_id' => '600000000009999', 'phone_number_id' => '610000000009999', 'display_phone_number' => '+968 6000 9999', 'billing_exempt' => true, 'supports_inbox' => true]);
$h = WhatsAppChat::create(['business_id' => 1, 'source_mode' => 'business_own', 'whatsapp_connection_id' => $c->id, 'phone_number_id' => $c->phone_number_id, 'customer_phone' => '96891119999', 'profile_name' => 'زبون التجربة', 'last_inbound_at' => now(), 'last_message_at' => now(), 'last_preview' => 'سؤال', 'last_direction' => 'in']);
WhatsAppChatMessage::create(['business_id' => 1, 'chat_id' => $h->id, 'direction' => 'in', 'body' => 'سؤال', 'wamid' => 'wamid.DRILL.forms', 'status' => 'received', 'whatsapp_connection_id' => $c->id, 'phone_number_id' => $c->phone_number_id, 'received_at' => now()]);
echo json_encode(['chat' => $h->id]), "\n";
