<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\WhatsAppConnection;
use App\Support\WhatsAppConnections;
use App\Support\WhatsAppInbox;
use App\Support\WhatsAppMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * ‏‏للمحلّ رقمان منفصلان: رقمٌ باقٍ على تطبيق واتساب للأعمال، ورقمُ API — ويعرف صاحبُ النشاط أيَّهما أيّ.
 *
 * دفعةُ النواة (WA-DUAL-A): المحلّلُ يرى الوصلتين، وربطُ نوعٍ لا يمسّ وصلة النوع الآخر، والواردُ على الرقم
 * الثاني يُقبل، والافتراضيُّ لا يقع على رقمٍ جديدٍ لم يُفعَّل وفي المحلّ رقمٌ يعمل. ولمحلٍّ بوصلةٍ واحدة (كلُّ المحلّات
 * اليوم) النتيجةُ هي هي في كلّ محلِّل.
 */
class AShopCanHoldTwoSeparateWhatsAppNumbersTest extends TestCase
{
    use RefreshDatabase;

    private Plan $plan;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        Setting::updateOrCreate(['business_id' => null, 'key' => 'whatsapp_enabled'], ['value' => '1']);
        $this->plan = Plan::create(['name' => 'الاحترافية', 'monthly_price' => 29.9, 'yearly_price' => 299, 'capabilities' => ['whatsapp']]);
    }

    private function shop(string $name): Business
    {
        $b = Business::create([
            'name' => $name, 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => $this->plan->id,
            'whatsapp_enabled' => true, 'whatsapp_own_allowed' => true, 'whatsapp_shared_allowed' => false,
            'whatsapp_mode' => WhatsAppMode::BUSINESS_OWN,
        ]);
        Branch::create(['business_id' => $b->id, 'name' => 'الرئيسي']);

        return $b->fresh();
    }

    private function number(Business $b, string $pn, bool $onApp, array $over = []): WhatsAppConnection
    {
        return WhatsAppConnection::create($over + [
            'owner_type' => WhatsAppMode::OWNER_BUSINESS, 'business_id' => $b->id,
            'phone_number_id' => $pn, 'display_phone_number' => '+968 7000 000'.substr($pn, -1),
            'waba_id' => 'WABA-'.$pn, 'access_token' => 'shop-token-value-'.$pn, 'coexistence' => $onApp,
            'status' => WhatsAppConnection::ACTIVE, 'connected_at' => now(),
        ]);
    }

    private function text(string $wamid): array
    {
        return ['id' => $wamid, 'from' => '96871234567', 'type' => 'text', 'text' => ['body' => 'مرحبا'], 'timestamp' => (string) now()->timestamp];
    }

    public function test_a_shop_with_one_connection_gets_the_same_answer_from_every_resolver(): void
    {
        $shop = $this->shop('محل واحد');
        $only = $this->number($shop, '111', false);

        $this->assertSame($only->id, WhatsAppConnections::forBusiness($shop->id)->id);
        $this->assertSame([$only->id], WhatsAppConnections::allForBusiness($shop->id)->pluck('id')->all());
        $this->assertSame($only->id, WhatsAppConnections::forBusinessKind($shop->id, WhatsAppConnection::KIND_API)->id);
        $this->assertNull(WhatsAppConnections::forBusinessKind($shop->id, WhatsAppConnection::KIND_BUSINESS_APP));
        $this->assertSame([$only->id], WhatsAppConnections::ownNumbers($shop->id)->pluck('id')->all());
        $this->assertSame('api', WhatsAppConnections::publicView($only)['kind']);
    }

    public function test_a_shop_with_two_numbers_sees_both_apart(): void
    {
        $shop = $this->shop('محل برقمين');
        $api = $this->number($shop, '111', false);
        $app = $this->number($shop, '222', true);

        $this->assertEqualsCanonicalizing([$api->id, $app->id], WhatsAppConnections::allForBusiness($shop->id)->pluck('id')->all());
        $this->assertEqualsCanonicalizing([$api->id, $app->id], WhatsAppConnections::ownNumbers($shop->id)->pluck('id')->all());
        $this->assertSame($api->id, WhatsAppConnections::forBusinessKind($shop->id, WhatsAppConnection::KIND_API)->id);
        $this->assertSame($app->id, WhatsAppConnections::forBusinessKind($shop->id, WhatsAppConnection::KIND_BUSINESS_APP)->id);

        $this->assertSame('business_app', WhatsAppConnections::publicView($app)['kind']);
        $this->assertNotSame(WhatsAppConnections::publicView($api)['kind_label'], WhatsAppConnections::publicView($app)['kind_label']);
    }

    public function test_the_default_does_not_fall_on_a_newer_number_that_is_not_connected(): void
    {
        $shop = $this->shop('محل برقمين');
        $working = $this->number($shop, '111', false);
        $this->number($shop, '222', true, ['status' => WhatsAppConnection::PENDING]);

        $this->assertSame($working->id, WhatsAppConnections::forBusiness($shop->id)->id);
    }

    public function test_linking_one_kind_writes_its_own_row_and_never_the_other(): void
    {
        $shop = $this->shop('محل برقمين');
        $api = $this->number($shop, '111', false);
        $app = $this->number($shop, '222', true);

        // رقمٌ جديدٌ لا صفَّ له: وصلةُ نوعه، لا وصلةُ النوع الآخر
        $this->assertSame($app->id, WhatsAppConnections::forLinking($shop->id, WhatsAppConnection::KIND_BUSINESS_APP, '999')->id);
        $this->assertSame($api->id, WhatsAppConnections::forLinking($shop->id, WhatsAppConnection::KIND_API, '999')->id);
        // ورقمٌ له صفٌّ عند المحلّ: صفُّه هو، أيًّا كان النوعُ المطلوب (فرقمُ الهاتف فريد)
        $this->assertSame($app->id, WhatsAppConnections::forLinking($shop->id, WhatsAppConnection::KIND_API, '222')->id);
        // ولمحلٍّ لا وصلةَ له من النوع: لا شيء، فيُنشأ صفٌّ ولا يُكتب فوق غيره
        $solo = $this->shop('محل بوصلة API');
        $this->number($solo, '333', false);
        $this->assertNull(WhatsAppConnections::forLinking($solo->id, WhatsAppConnection::KIND_BUSINESS_APP, '444'));
    }

    public function test_another_shop_sees_neither_number(): void
    {
        $shop = $this->shop('محل برقمين');
        $this->number($shop, '111', false);
        $this->number($shop, '222', true);
        $other = $this->shop('محل آخر');

        $this->assertCount(0, WhatsAppConnections::allForBusiness($other->id));
        $this->assertNull(WhatsAppConnections::forBusinessKind($other->id, WhatsAppConnection::KIND_API));
        $this->assertNull(WhatsAppConnections::forLinking($other->id, WhatsAppConnection::KIND_API, '111'));
        $this->assertCount(0, WhatsAppConnections::ownNumbers($other->id));
    }

    public function test_a_message_to_the_second_number_is_kept_in_the_inbox(): void
    {
        $shop = $this->shop('محل برقمين');
        $olderApp = $this->number($shop, '333', true);
        $api = $this->number($shop, '111', false);
        $app = $this->number($shop, '222', true);

        $this->assertNotSame(WhatsAppInbox::NOT_CURRENT, WhatsAppInbox::receiveOwn($app, $this->text('wamid.APP-1')));
        $this->assertNotSame(WhatsAppInbox::NOT_CURRENT, WhatsAppInbox::receiveOwn($api, $this->text('wamid.API-1')));

        // وصفٌّ أقدمُ من النوع نفسه يبقى «ليس الحاليّ» كما كان
        $this->assertSame(WhatsAppInbox::NOT_CURRENT, WhatsAppInbox::receiveOwn($olderApp, $this->text('wamid.OLD-1')));
    }
}
