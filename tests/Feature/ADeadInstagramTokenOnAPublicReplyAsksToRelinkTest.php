<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\InstagramConnection;
use App\Support\InstagramMessenger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * ‏‏رمزٌ رفضته Meta على الردّ العلنيّ يجعل الوصلة «أعد الربط» كما على الرسالة — وغيرُه من الأخطاء لا.
 */
class ADeadInstagramTokenOnAPublicReplyAsksToRelinkTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, array{int, string}> */
    public static function answers(): array
    {
        return [
            'dead token' => [190, InstagramConnection::NEEDS_RELINK],
            'hidden comment' => [100, InstagramConnection::ACTIVE],
        ];
    }

    #[DataProvider('answers')]
    public function test_the_public_reply_reads_the_token_error(int $code, string $status): void
    {
        config(['services.instagram.unified_graph_url' => 'https://graph.meta.test']);
        Http::fake(['*' => Http::response(['error' => ['message' => 'no', 'code' => $code]], 400)]);
        $shop = Business::create(['name' => 'محل', 'type' => 'محل ورود', 'status' => 'نشط']);
        $link = InstagramConnection::create([
            'business_id' => $shop->id, 'ig_user_id' => '17841400000000001', 'username' => 'rose.shop',
            'access_token' => 'T', 'status' => InstagramConnection::ACTIVE,
        ]);

        $r = InstagramMessenger::publicReply($link, 'C-1', 'أرسلنا لك');

        $this->assertSame(['ok' => false, 'code' => 'meta_'.$code], $r);
        $this->assertSame($status, $link->fresh()->status);
    }
}
