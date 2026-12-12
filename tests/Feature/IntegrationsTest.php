<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchGooglePlace;
use App\Models\Business;
use App\Models\JobTitle;
use App\Models\Plan;
use App\Models\User;
use App\Models\WhatsAppConnection;
use App\Support\GoogleReviews;
use App\Support\Integrations;
use App\Support\MarketingSettings;
use App\Support\Permissions;
use App\Support\WhatsAppMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * التطبيقات التكاملية — لوحةٌ تقول بمَ رُبط المتجر، وبمَ يستطيع أن يُربط.
 *
 * وأهمُّ ما فيها أنّها لا تكذب: بطاقةٌ تقول «مربوط» ومفتاحُها ناقص تجعل
 * التاجر ينتظر تقييماتٍ لا تأتي ولا يعرف لماذا. فالحالُ تُقاس ممّا يقرؤه
 * العاملُ نفسه لا ممّا يظنّه أحد.
 */
class IntegrationsTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');

        $this->business = Business::create(['name' => 'ورود مسقط', 'type' => 'محل ورود', 'status' => 'نشط']);
        JobTitle::create(['business_id' => $this->business->id, 'name' => 'مدير', 'role' => 'admin']);

        $this->owner = User::create([
            'business_id' => $this->business->id, 'name' => 'المالك', 'email' => 'o@abaadapp.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
    }

    /** بطاقاتُ اللوحة كما تصل الشاشة، مفهرسةً بمفتاح الأداة */
    private function cards(): array
    {
        $props = $this->actingAs($this->owner)->get(route('admin.integrations.index'))
            ->assertOk()->viewData('page')['props'];

        return collect($props['apps'])->keyBy('key')->all();
    }

    /* ------------------------------- اللوحة ------------------------------- */

    public function test_the_hub_lists_every_tool_in_the_catalogue(): void
    {
        $cards = $this->cards();

        $this->assertSame(
            [Integrations::GOOGLE, Integrations::PAYMOB],
            array_keys($cards),
            'الترتيب ترتيبُ الدليل — و«واتساب API» لا يُعرض لمن لا رقمَ API له (قرارُ المالك 2026-12-12)',
        );
    }

    /** رقمُ API خاصٌّ بالمتجر، مربوط */
    private function giveTheShopAnApiNumber(): WhatsAppConnection
    {
        return WhatsAppConnection::create([
            'owner_type' => WhatsAppMode::OWNER_BUSINESS, 'business_id' => $this->business->id, 'provider' => 'meta_cloud',
            'purpose' => WhatsAppMode::PURPOSE_NOTIFICATIONS, 'coexistence' => false,
            'waba_id' => 'W-API', 'phone_number_id' => 'PN-API', 'access_token' => 'shop-token-0123456789',
            'status' => WhatsAppConnection::ACTIVE,
        ]);
    }

    /** ومن له رقمُ API مربوطٌ فعلًا (كـRIBBON) تبقى بطاقتُه — ليدير ربطه أو يفصله — وفي مكانها من الدليل */
    public function test_a_shop_with_its_own_api_number_still_sees_the_api_card(): void
    {
        $line = $this->giveTheShopAnApiNumber();
        $this->assertSame([Integrations::GOOGLE, Integrations::WHATSAPP, Integrations::PAYMOB], array_keys($this->cards()));

        // ورقمٌ فُصل لا يُبقي البطاقة
        $line->update(['status' => WhatsAppConnection::INACTIVE]);
        $this->assertSame([Integrations::GOOGLE, Integrations::PAYMOB], array_keys($this->cards()));
    }

    /**
     * والأدواتُ تُعرض كلُّها لا المربوطةُ وحدها.
     *
     * لوحةٌ لا تعرض إلا ما رُبط تكون فارغةً عند كلّ متجرٍ جديد، فلا تقول
     * لصاحبها ما الذي يستطيع ربطه — وهو السؤال الذي فُتحت من أجله.
     */
    public function test_a_merchant_who_connected_nothing_still_sees_what_he_could_connect(): void
    {
        $cards = $this->cards();

        $this->assertCount(2, $cards);
        $this->assertSame('off', $cards[Integrations::GOOGLE]['status']['state']);
    }

    /* ------------------------------ حالُ الأداة ------------------------------ */

    /**
     * «مربوط» تعني أنّ الاثنين حاضران: المحلُّ والمفتاح.
     *
     * ومفتاحٌ بلا محلٍّ لا يقرأ شيئًا، ومحلٌّ بلا مفتاحٍ لا يُقرأ. فأيُّهما
     * وحده «لم يكتمل» — ولو قيلت «مربوط» لَانتظر التاجر تقييماتٍ لا تأتي.
     */
    /** ربطُ فرع المتجر بمكانه — والمعرّفُ يسكن الفرع لا الإعدادات */
    private function pinTheShop(string $placeId = 'ChIJN1t_tDeuEmsRUsoyG83frY4'): void
    {
        /* والمتجرُ في هذا الملفّ قد لا يكون له فرع — والربطُ ينتمي إلى فرع */
        $branchId = Branch::where('business_id', $this->business->id)->value('id')
            ?? Branch::create([
                'business_id' => $this->business->id, 'name' => 'الرئيسي',
            ])->id;

        BranchGooglePlace::updateOrCreate(
            ['branch_id' => $branchId],
            ['place_id' => $placeId, 'place_name' => 'محل الورد', 'linked_at' => now(), 'unlinked_at' => null],
        );
    }

    public function test_google_is_ready_only_when_both_the_place_and_the_key_are_there(): void
    {
        $this->assertSame('off', $this->cards()[Integrations::GOOGLE]['status']['state']);

        // محلٌّ بلا مفتاح — بدأ ولم يكتمل. والربطُ للفرع لا للمتجر
        $this->pinTheShop();
        $this->assertSame('partial', $this->cards()[Integrations::GOOGLE]['status']['state']);

        // ومع المفتاح يتمّ الشرطان
        GoogleReviews::storeKey($this->business->id, 'AIza-merchant-key');
        $this->assertSame('ready', $this->cards()[Integrations::GOOGLE]['status']['state']);
    }

    /** وضغطُ «ربط» وحده يُخرج الأداة من «غير مربوط» ولا يبلغ بها «مربوط» */
    public function test_pressing_connect_moves_google_out_of_off_but_not_into_ready(): void
    {
        MarketingSettings::save($this->business->id, 'connect', ['google_setup_started' => '1']);

        $this->assertSame('partial', $this->cards()[Integrations::GOOGLE]['status']['state']);
    }

    /**
     * واللوحةُ لا تسأل Google لترسم بطاقة.
     *
     * نداءٌ شبكيّ في كلّ فتحةٍ يجعل صفحةً تُفتح كلَّ يومٍ تنتظر خادمًا لا
     * نملكه — فإن تأخّر تأخّرت اللوحة كلُّها. والحالُ تُقرأ من القاعدة.
     */
    public function test_the_hub_never_calls_google_to_draw_a_card(): void
    {
        $this->pinTheShop();
        GoogleReviews::storeKey($this->business->id, 'AIza-merchant-key');

        Http::preventStrayRequests();

        $this->assertSame('ready', $this->cards()[Integrations::GOOGLE]['status']['state']);
    }

    /* ------------------------------ المدفوعات ------------------------------ */

    /**
     * بوّابةُ الدفع في الدليل هي Paymob — مبنيّةٌ ولها باب.
     *
     * كانت في موضعها AmwalPay: بطاقةٌ بلا بابٍ ولا حرفٍ واحدٍ في النظام. ولا
     * يُعرض في الدليل ما لم يُبنَ حين يكون المبنيُّ في مكانه.
     */
    public function test_paymob_is_the_built_payment_tool_with_its_own_door(): void
    {
        $card = $this->cards()[Integrations::PAYMOB];

        $this->assertTrue($card['built']);
        $this->assertSame('admin.integrations.paymob', $card['route']);
        $this->assertTrue(app('router')->has('admin.integrations.paymob'));
        $this->assertSame('off', $card['status']['state'], 'متجرٌ لم يربط شيئًا يُقرأ مربوطًا');
        $this->assertTrue($card['licensed'], 'لا باقةَ تحرس Paymob');
    }

    /** ولا أثرَ لـAmwalPay: لا ثابتٌ ولا بطاقةٌ ولا مسار */
    public function test_nothing_of_amwalpay_is_left(): void
    {
        $this->assertFalse(defined(Integrations::class.'::AMWALPAY'));
        $this->assertArrayNotHasKey('amwalpay', Integrations::CATALOG);
        $this->assertFalse(app('router')->has('admin.integrations.amwalpay'));
    }

    /* ------------------------------- الباقة ------------------------------- */

    /**
     * والباقةُ تسبق الحال.
     *
     * أداةٌ خارج الباقة لا يُقال عنها «غير مربوطة» — فيذهب صاحبها يربطها
     * ويُردّ. ولا تُخفى أيضًا: من لم يشترِها يفيده أن يعرف أنّها موجودة.
     */
    public function test_a_tool_outside_the_plan_is_shown_and_marked_so(): void
    {
        // باقةٌ تبيع التطبيقاتِ التكامليّة ولا تبيع واتساب — فتُفتح الصفحةُ وتُعلَّم بطاقتُه
        $plan = Plan::create(['name' => 'تكاملات بلا واتساب', 'monthly_price' => 10, 'yearly_price' => 100, 'capabilities' => ['integrations']]);
        $this->business->update(['plan_id' => $plan->id]);
        // وبطاقةُ «واتساب API» تُرسم لمن له رقمُ API — فهو المثالُ هنا
        $this->giveTheShopAnApiNumber();

        $card = $this->cards()[Integrations::WHATSAPP];

        $this->assertFalse($card['licensed']);
        $this->assertTrue($card['built'], 'خارج الباقة لا يعني غير مبنيّ');
    }

    /* ------------------------------ الصلاحية ------------------------------ */

    /**
     * ربطُ الأدوات قسمٌ مستقلّ — لا يُمنح مع «أدوات التسويق».
     *
     * وهذا هو الفرق كلُّه: من يكتب كوبونًا أو يردّ على تقييم كان يُمنح معه
     * مفتاحَ Places — وهو مفتاحٌ يُنفِق على حساب المتجر — ووصلةَ واتساب
     * التي تخاطب زبائنه باسمه.
     */
    public function test_marketing_alone_no_longer_opens_the_connection_screens(): void
    {
        $marketer = User::create([
            'business_id' => $this->business->id, 'name' => 'مسوّق', 'email' => 'm@abaadapp.om',
            'password' => bcrypt('password'), 'role' => 'sales', 'status' => 'نشط',
            'permissions' => ['dashboard', 'marketing'],
        ]);

        foreach (['admin.integrations.index', 'admin.integrations.google', 'admin.integrations.whatsapp'] as $screen) {
            $this->actingAs($marketer)->get(route($screen))->assertForbidden();
        }

        // وبابُه الذي مُنحه يبقى مفتوحًا: الكوبونات تسويقٌ لا ربط
        $this->actingAs($marketer)->get(route('admin.marketing.coupons'))->assertOk();
    }

    /** ومن مُنح التكاملات وحدها يفتحها ولا يفتح التسويق */
    public function test_the_section_opens_for_whoever_was_granted_it_alone(): void
    {
        $connector = User::create([
            'business_id' => $this->business->id, 'name' => 'مهيّئ', 'email' => 'i@abaadapp.om',
            'password' => bcrypt('password'), 'role' => 'sales', 'status' => 'نشط',
            'permissions' => ['dashboard', 'integrations'],
        ]);

        $this->actingAs($connector)->get(route('admin.integrations.index'))->assertOk();
        $this->actingAs($connector)->get(route('admin.marketing.coupons'))->assertForbidden();
    }

    /** والقسمُ في قائمة الأقسام ومعه بابُه واسمُه — وإلّا سقط في كلّ شاشة */
    public function test_the_section_is_declared_with_a_door_and_a_name(): void
    {
        $this->assertContains('integrations', Permissions::SECTIONS);
        $this->assertSame('admin.integrations.index', Permissions::ROUTES['integrations']);
        $this->assertSame('التطبيقات التكاملية', Permissions::sectionLabels()['integrations']);
    }

    /* --------------------- الربط هنا والاستعمال في قسمه --------------------- */

    /**
     * شاشةُ «إشعارات واتساب» لم يعد فيها رمزٌ ولا معرّفُ وصلة.
     *
     * ومن يريد إطفاء رسالةٍ واحدة كان يمرّ على رمز تفعيلٍ من ميتا لا شأن
     * له به. فبقي هناك ما يُفعَل بالأداة، وانتقل إلى هنا ما يصلها.
     */
    public function test_the_notifications_screen_keeps_the_switches_and_drops_the_wiring(): void
    {
        $props = $this->actingAs($this->owner)->get(route('admin.marketing.whatsapp'))
            ->assertOk()->viewData('page')['props'];

        $this->assertArrayHasKey('events', $props['automation']);
        $this->assertNotEmpty($props['settings'], 'مقابضُ الأحداث تبقى في شاشتها');
    }

    /** وشاشةُ الربط تحمل الوصلة ولا تحمل مقبضَ حدثٍ واحد */
    public function test_the_connection_screen_carries_the_wiring(): void
    {
        $props = $this->actingAs($this->owner)->get(route('admin.integrations.whatsapp'))
            ->assertOk()->viewData('page')['props'];

        $this->assertArrayHasKey('readiness', $props['automation']);
        $this->assertArrayNotHasKey('settings', $props, 'مقابضُ الأحداث ليست من الربط');
    }
}
