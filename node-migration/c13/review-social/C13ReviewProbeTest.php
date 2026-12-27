<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\ChannelAutomationRun;
use App\Models\InstagramConnection;
use App\Support\InstagramLink;
use App\Support\InstagramMessenger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** شبهات المراجعة: كلُّ اختبارٍ يقول ما ينبغي */
class C13ReviewProbeTest extends TestCase
{
    use RefreshDatabase;

    private function link(): InstagramConnection
    {
        config(['services.instagram.unified_graph_url' => 'https://graph.meta.test']);
        $shop = Business::create(['name' => 'محل', 'type' => 'محل ورود', 'status' => 'نشط']);

        return InstagramConnection::create(['business_id' => $shop->id, 'ig_user_id' => '178414000001', 'ig_scoped_id' => '178414000001', 'username' => 'old', 'access_token' => 'OLD', 'status' => InstagramConnection::ACTIVE]);
    }

    /** أعاد التاجرُ الربط برمزٍ جديد أثناء ردٍّ بالرمز القديم: رفضُ القديم لا يُعطّل الجديد */
    public function test_a_late_refusal_of_the_old_token_leaves_the_new_link_alone(): void
    {
        $old = $this->link();
        Http::fake(function () use ($old) {
            InstagramConnection::whereKey($old->id)->first()->forceFill(['access_token' => 'NEW', 'status' => InstagramConnection::ACTIVE])->save();

            return Http::response(['error' => ['message' => 'dead', 'code' => 190]], 400);
        });
        InstagramMessenger::publicReply($old, 'C-1', 'رد');
        $this->assertSame([InstagramConnection::ACTIVE, 'NEW'], [$old->fresh()->status, $old->fresh()->access_token]);
    }

    /** وحسابٌ آخر حلّ محلَّه على الصفّ نفسِه */
    public function test_a_late_refusal_leaves_the_account_that_replaced_it_alone(): void
    {
        $old = $this->link();
        Http::fake(function () use ($old) {
            InstagramConnection::whereKey($old->id)->first()->forceFill(['ig_user_id' => '178414000002', 'username' => 'second', 'access_token' => 'NEW'])->save();

            return Http::response(['error' => ['message' => 'dead', 'code' => 190]], 400);
        });
        InstagramMessenger::publicReply($old, 'C-1', 'رد');
        $this->assertSame(InstagramConnection::ACTIVE, $old->fresh()->status);
    }

    /** فُصل الحسابُ أثناء الإرسال: السطرُ المنسيّ لا يعود إليه معرّفُ الرسالة */
    public function test_a_run_forgotten_mid_send_stays_forgotten(): void
    {
        $c = $this->link();
        $a = DB::table('channel_automations')->insertGetId(['business_id' => $c->business_id, 'channel' => 'instagram', 'name' => 'x', 'status' => 'published', 'created_at' => now(), 'updated_at' => now()] + $this->fill());
        $run = ChannelAutomationRun::create(['business_id' => $c->business_id, 'automation_id' => $a, 'channel' => 'instagram', 'source_key' => 'ig:m:1', 'recipient' => '555', 'status' => 'sending', 'created_at' => now()]);
        InstagramLink::release($c, 'فُصل من أبعاد');
        $run->forceFill(['status' => 'sent', 'reason' => null, 'message_id' => 'MID-1'])->save();   // ما يفعله deliver بعد عودة Meta
        InstagramLink::forgetPeople(null);
        $this->assertSame(['forgotten', null], [$run->fresh()->recipient, $run->fresh()->message_id]);
    }

    private function fill(): array
    {
        $x = [];
        foreach (\Illuminate\Support\Facades\Schema::getColumns('channel_automations') as $c) {
            if (! $c['nullable'] && $c['default'] === null && ! $c['auto_increment'] && ! in_array($c['name'], ['id', 'business_id', 'channel', 'name', 'status'], true)) {
                $x[$c['name']] = str_contains($c['type'], 'int') ? 1 : (str_contains($c['type_name'], 'json') || $c['type_name'] === 'text' ? '[]' : 'x');
            }
        }

        return $x;
    }
}
