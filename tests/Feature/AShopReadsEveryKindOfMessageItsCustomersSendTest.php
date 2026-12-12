<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\WhatsAppChat;
use App\Models\WhatsAppChatAttachment;
use App\Models\WhatsAppChatMessage;
use App\Models\WhatsAppConnection;
use App\Support\WhatsAppInbox;
use App\Support\WhatsAppMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * ‏‏الصندوق يعرض كلَّ ما يرسله العميلُ على واتساب — صوتًا وفيديو وملصقًا وموقعًا وجهةَ اتصال وإيموجي (WA-MEDIA).
 *
 * ما كان يُكتب «لا يُعرض هنا في هذه النسخة» صار يُحفظ ويُعرض. وميتا كلُّها مُحاكاة: لا نداءَ حقيقيّ.
 * ولا يُحفظ إلا ما في القائمة المغلقة (`WhatsAppMedia::INBOUND_KINDS`) وبسقف حجمه، وكلُّ ملفٍّ لمتجره وحده.
 */
class AShopReadsEveryKindOfMessageItsCustomersSendTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private WhatsAppConnection $api;

    private WhatsAppConnection $viaApp;

    /** @var array<string, array{mime: string, bytes: string}> */
    private array $media = [];

    private int $seq = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        Storage::fake('local');
        config(['whatsapp.graph_url' => 'https://graph.example.test', 'whatsapp.api_version' => 'v21.0']);
        Setting::updateOrCreate(['business_id' => null, 'key' => 'whatsapp_enabled'], ['value' => '1']);

        Http::fake(function (HttpRequest $r) {
            $url = $r->url();

            if (str_starts_with($url, 'https://cdn.example.test/')) {
                $id = basename($url);

                return isset($this->media[$id]) ? Http::response($this->media[$id]['bytes'], 200) : Http::response('', 404);
            }

            foreach ($this->media as $id => $m) {
                if (str_ends_with($url, '/'.$id)) {
                    return Http::response(['url' => 'https://cdn.example.test/'.$id, 'mime_type' => $m['mime']], 200);
                }
            }

            return Http::response(['error' => ['message' => 'unexpected '.$url]], 500);
        });

        $plan = Plan::create(['name' => 'الاحترافية', 'monthly_price' => 29.9, 'yearly_price' => 299, 'capabilities' => ['whatsapp']]);
        $this->shop = Business::create([
            'name' => 'محل الورد', 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => $plan->id,
            'whatsapp_enabled' => true, 'whatsapp_own_allowed' => true, 'whatsapp_shared_allowed' => false,
            'whatsapp_mode' => WhatsAppMode::BUSINESS_OWN, 'whatsapp_inbox_enabled' => true,
        ]);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->shop = $this->shop->fresh();
        $this->api = $this->number('111', false);
        $this->viaApp = $this->number('222', true);
    }

    private function number(string $pn, bool $onApp): WhatsAppConnection
    {
        return WhatsAppConnection::create([
            'owner_type' => WhatsAppMode::OWNER_BUSINESS, 'business_id' => $this->shop->id,
            'phone_number_id' => $pn, 'display_phone_number' => '+968 7000 000'.substr($pn, -1),
            'waba_id' => 'WABA-'.$pn, 'access_token' => 'shop-token-value-'.$pn, 'coexistence' => $onApp,
            'status' => WhatsAppConnection::ACTIVE, 'connected_at' => now(), 'billing_exempt' => true,
        ]);
    }

    /** @param array<string, mixed> $content */
    private function arrives(string $type, array $content, ?WhatsAppConnection $on = null, string $from = '96871234567'): WhatsAppChatMessage
    {
        $on ??= $this->api;
        $wamid = 'wamid.IN-'.(++$this->seq);
        $result = WhatsAppInbox::receiveOwn($on, ['id' => $wamid, 'from' => $from, 'type' => $type, 'timestamp' => (string) now()->timestamp, $type => $content]);

        $this->assertNotSame(WhatsAppInbox::NOT_CURRENT, $result);

        return WhatsAppChatMessage::where('wamid', $wamid)->firstOrFail();
    }

    private function kindOf(WhatsAppChatMessage $m): ?string
    {
        $chat = WhatsAppChat::findOrFail($m->chat_id);
        $row = collect(WhatsAppInbox::thread($chat)['messages'])->firstWhere('id', $m->id);

        return $row['attachments'][0]['kind'] ?? null;
    }

    public function test_a_voice_note_is_kept_and_shown_as_audio_even_with_the_codec_parameter(): void
    {
        $this->media['MA1'] = ['mime' => 'audio/ogg; codecs=opus', 'bytes' => 'OggS-voice-bytes'];

        $m = $this->arrives('audio', ['id' => 'MA1', 'mime_type' => 'audio/ogg; codecs=opus', 'voice' => true]);

        $this->assertSame('[رسالة صوتية]', $m->body);
        $this->assertSame('audio', $m->media_type);
        $a = WhatsAppChatAttachment::where('message_id', $m->id)->firstOrFail();
        $this->assertSame('audio/ogg', $a->mime);
        $this->assertStringEndsWith('.ogg', $a->path);
        $this->assertSame('OggS-voice-bytes', Storage::disk('local')->get($a->path));
        $this->assertSame('audio', $this->kindOf($m));
    }

    public function test_a_video_keeps_its_caption_and_shows_as_video(): void
    {
        $this->media['MV1'] = ['mime' => 'video/mp4', 'bytes' => 'mp4-bytes'];

        $m = $this->arrives('video', ['id' => 'MV1', 'mime_type' => 'video/mp4', 'caption' => 'هذا طلبي']);

        $this->assertSame('هذا طلبي', $m->body);
        $this->assertSame('video', $this->kindOf($m));
    }

    public function test_a_sticker_shows_as_a_sticker_not_a_file(): void
    {
        $this->media['MS1'] = ['mime' => 'image/webp', 'bytes' => 'webp-sticker'];

        $m = $this->arrives('sticker', ['id' => 'MS1', 'mime_type' => 'image/webp', 'animated' => false]);

        $this->assertSame('[ملصق]', $m->body);
        $this->assertSame('sticker', $m->media_type);
        $this->assertSame('sticker', $this->kindOf($m));
    }

    public function test_a_plain_image_and_a_pdf_still_show_as_before(): void
    {
        $this->media['MI1'] = ['mime' => 'image/jpeg', 'bytes' => 'jpg'];
        $this->media['MD1'] = ['mime' => 'application/pdf', 'bytes' => 'pdf'];

        $this->assertSame('image', $this->kindOf($this->arrives('image', ['id' => 'MI1', 'mime_type' => 'image/jpeg'])));
        $this->assertSame('document', $this->kindOf($this->arrives('document', ['id' => 'MD1', 'mime_type' => 'application/pdf', 'filename' => 'فاتورة.pdf'])));
    }

    public function test_a_file_over_its_cap_is_not_kept_and_the_staff_is_told(): void
    {
        $this->media['MS2'] = ['mime' => 'image/webp', 'bytes' => str_repeat('x', 512 * 1024 + 1)];

        $m = $this->arrives('sticker', ['id' => 'MS2', 'mime_type' => 'image/webp']);

        $this->assertStringContainsString('أكبر من', $m->body);
        $this->assertSame(0, WhatsAppChatAttachment::where('message_id', $m->id)->count());
    }

    public function test_a_failed_download_still_stores_the_message_with_a_clear_line(): void
    {
        // لا معرّفَ في المحاكاة: ميتا تردّ خطأً
        $m = $this->arrives('video', ['id' => 'GONE', 'mime_type' => 'video/mp4']);

        $this->assertStringContainsString('ولم يُنزَّل', $m->body);
        $this->assertSame(0, WhatsAppChatAttachment::where('message_id', $m->id)->count());
    }

    public function test_a_type_outside_the_closed_list_is_never_kept(): void
    {
        $this->media['MX1'] = ['mime' => 'text/html', 'bytes' => '<script>alert(1)</script>'];

        $m = $this->arrives('video', ['id' => 'MX1', 'mime_type' => 'text/html']);

        $this->assertSame(0, WhatsAppChatAttachment::where('message_id', $m->id)->count());
        $this->assertStringContainsString('لا يُعرض', $m->body);
    }

    public function test_a_location_becomes_a_readable_line_with_a_map_link(): void
    {
        $m = $this->arrives('location', ['latitude' => 23.5880, 'longitude' => 58.3829, 'name' => 'محل الورد', 'address' => 'مسقط']);

        $this->assertStringContainsString('📍 محل الورد — مسقط', $m->body);
        $this->assertStringContainsString('https://www.google.com/maps?q=23.588,58.3829', $m->body);
        $this->assertSame('location', $m->media_type);
        $this->assertSame(0, WhatsAppChatAttachment::where('message_id', $m->id)->count());
    }

    public function test_a_location_with_impossible_coordinates_is_not_turned_into_a_link(): void
    {
        $m = $this->arrives('location', ['latitude' => 999, 'longitude' => 0]);

        $this->assertStringNotContainsString('google.com', $m->body);
    }

    public function test_contacts_are_listed_with_name_and_number(): void
    {
        // ‏‏وفي حمولة ميتا: `messages[0].contacts` قائمةٌ مباشرة
        $m = $this->arrives('contacts', [
            ['name' => ['formatted_name' => 'سارة'], 'phones' => [['phone' => '+968 9123 4567']]],
            ['name' => ['formatted_name' => 'منى'], 'phones' => [['phone' => '+968 9000 0001']]],
        ]);

        $this->assertStringContainsString('👤 سارة — +968 9123 4567', $m->body);
        $this->assertStringContainsString('👤 منى — +968 9000 0001', $m->body);
    }

    public function test_emoji_text_arrives_whole(): void
    {
        $m = $this->arrives('text', ['body' => '😍👍❤️ شكرًا جزيلًا']);

        $this->assertSame('😍👍❤️ شكرًا جزيلًا', $m->body);
    }

    public function test_both_numbers_keep_their_own_chats_and_files_and_another_shop_cannot_open_them(): void
    {
        $this->media['MA2'] = ['mime' => 'audio/ogg', 'bytes' => 'ogg'];

        $onApi = $this->arrives('audio', ['id' => 'MA2', 'mime_type' => 'audio/ogg'], $this->api);
        $onApp = $this->arrives('audio', ['id' => 'MA2', 'mime_type' => 'audio/ogg'], $this->viaApp);

        $this->assertNotSame($onApi->chat_id, $onApp->chat_id, 'محادثتان لا واحدة');
        $this->assertSame('api', WhatsAppConnection::find(WhatsAppChat::find($onApi->chat_id)->whatsapp_connection_id)->kind());
        $this->assertSame('business_app', WhatsAppConnection::find(WhatsAppChat::find($onApp->chat_id)->whatsapp_connection_id)->kind());

        $file = WhatsAppChatAttachment::where('message_id', $onApi->id)->firstOrFail();
        $this->assertNotNull(WhatsAppInbox::attachment($this->shop, $file->id));

        $other = Business::create(['name' => 'محل آخر', 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => Plan::first()->id]);
        $this->assertNull(WhatsAppInbox::attachment($other, $file->id), 'مرفقُ متجرٍ لا يُفتح من غيره');
    }
}
