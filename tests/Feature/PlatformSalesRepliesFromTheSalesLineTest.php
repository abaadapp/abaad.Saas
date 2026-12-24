<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\CrmLead;
use App\Models\CrmMessage;
use App\Models\Setting;
use App\Models\SupportConversation;
use App\Models\User;
use App\Models\WhatsAppConnection;
use App\Models\WhatsAppMessage;
use App\Support\CrmLeads;
use App\Support\WhatsAppMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Routing\Route as RouteDef;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * موظّفُ مبيعات المنصّة يردّ يدويًّا — من رقم مبيعات أبعاد، وبحدوده كلِّها.
 *
 * ═══ قرارُ المالك وشروطُه ═══
 *
 * فُتح له `crm.conversations.reply` وحدَه: نصٌّ يكتبه، لمحادثةٍ واحدة، داخل
 * نافذة الأربع والعشرين ساعة، ومن رقم المبيعات لا رقم الإشعارات ولا رقم تاجر.
 * والبدءُ والمساعدُ وحكمُه وإعداداتُ واتساب تبقى لمدير المنصّة. وكلُّ ردٍّ
 * يُقيَّد باسم مُرسِله ومعرّف العميل، والسحبُ يسري من الطلب التالي.
 */
class PlatformSalesRepliesFromTheSalesLineTest extends TestCase
{
    use RefreshDatabase;

    private User $boss;

    private User $seller;

    private Business $shop;

    /** ما تردّ به ميتا — ٢٠٠ إلّا أن يقول الاختبارُ غيره */
    private int $metaStatus = 200;

    private WhatsAppConnection $notices;

    private WhatsAppConnection $sales;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Http::preventStrayRequests();
        // ومعرّفُ ميتا فريدٌ لكلّ نداء — كما تعيده ميتا، والعمودُ فريدٌ في القاعدة
        $n = 0;
        Http::fake(['*' => function () use (&$n) {
            if ($this->metaStatus !== 200) {
                return Http::response(['error' => ['message' => 'Meta refused', 'code' => 131000]], $this->metaStatus);
            }

            return Http::response(['messages' => [['id' => 'wamid.OUT-'.++$n]]], 200);
        }]);
        Queue::fake();

        $this->boss = User::create([
            'name' => 'سالم', 'email' => 'boss@abaadapp.om', 'password' => bcrypt('secret-pass'),
            'role' => 'super_admin', 'status' => 'نشط', 'business_id' => null,
        ]);

        $this->seller = User::create([
            'name' => 'مريم', 'email' => 'sales@abaadapp.om', 'password' => bcrypt('secret-pass'),
            'role' => 'platform_sales', 'status' => 'نشط', 'business_id' => null,
        ]);

        $this->shop = Business::create(['name' => 'محل ورد', 'type' => 'محل ورود', 'status' => 'active']);

        $this->notices = WhatsAppConnection::create([
            'owner_type' => WhatsAppMode::OWNER_PLATFORM,
            'purpose' => WhatsAppMode::PURPOSE_NOTIFICATIONS,
            'phone_number_id' => 'NOTICES-PN',
            'display_phone_number' => '+968 7114 1624',
            'access_token' => 'notices-token-0123456789',
            'status' => WhatsAppConnection::ACTIVE,
        ]);

        $this->sales = WhatsAppConnection::create([
            'owner_type' => WhatsAppMode::OWNER_PLATFORM,
            'purpose' => WhatsAppMode::PURPOSE_CRM_SALES,
            'phone_number_id' => 'SALES-PN',
            'display_phone_number' => '+968 9000 0000',
            'access_token' => 'sales-token-0123456789',
            'status' => WhatsAppConnection::ACTIVE,
        ]);

        /*
         * ووصلةُ تاجرٍ أحدثُ منهما، بالغرض نفسِه — فخٌّ مقصود.
         *
         * لو اختيرت الوصلةُ بالغرض وحدَه أو بالأحدث، لخرج ردُّ أبعاد من رقم محلّ.
         */
        WhatsAppConnection::create([
            'owner_type' => WhatsAppMode::OWNER_BUSINESS,
            'business_id' => $this->shop->id,
            'purpose' => WhatsAppMode::PURPOSE_CRM_SALES,
            'phone_number_id' => 'SHOP-PN',
            'display_phone_number' => '+968 9111 1111',
            'access_token' => 'shop-token-0123456789',
            'status' => WhatsAppConnection::ACTIVE,
        ]);
    }

    /** عميلٌ كتب إلينا قبل ساعة — فالنافذةُ مفتوحة */
    private function lead(string $phone = '96893334444', ?\DateTimeInterface $wrote = null): CrmLead
    {
        $lead = CrmLeads::findOrCreateByPhone($phone)['lead'];
        $lead->forceFill(['whatsapp_window_at' => $wrote ?? now()->subHour()])->save();

        return $lead->refresh();
    }

    private function reply(CrmLead $lead, array $data = ['body' => 'أهلًا، يسعدنا خدمتك'])
    {
        return $this->post(route('super-admin.crm.conversations.reply', $lead->id), $data);
    }

    /* ═══════════════════ ما يفعله ═══════════════════ */

    public function test_platform_sales_replies_from_the_sales_number_only(): void
    {
        $lead = $this->lead();

        $this->actingAs($this->seller);
        $this->reply($lead)->assertSessionHasNoErrors()->assertRedirect();

        $message = CrmMessage::where('lead_id', $lead->id)->sole();
        $this->assertSame('sent', $message->delivery);
        $this->assertSame($this->seller->id, $message->sender_id);
        $this->assertSame('مريم', $message->sender_name);
        $this->assertSame('wamid.OUT-1', $message->external_message_id);

        // نداءٌ واحد — إلى رقم المبيعات، لا إلى رقم الإشعارات ولا إلى رقم المحلّ
        Http::assertSentCount(1);
        Http::assertSent(fn ($r) => str_contains($r->url(), 'SALES-PN') && $r['to'] === '96893334444');
        Http::assertNotSent(fn ($r) => str_contains($r->url(), 'NOTICES-PN') || str_contains($r->url(), 'SHOP-PN'));

        // ولا إرسالَ آليًّا يُوقَظ: تنبيهُ الموقع وإرسالُ الفاتورة مطفآن ولا يُدفع شيءٌ إلى الطابور
        Queue::assertNothingPushed();
        $this->assertFalse((bool) config('contact.leads_whatsapp_enabled'));
        $this->assertFalse((bool) config('whatsapp.invoice_send_enabled'));
    }

    public function test_every_reply_is_logged_with_its_sender_and_lead_and_without_its_body(): void
    {
        $lead = $this->lead();

        foreach ([$this->seller, $this->boss] as $sender) {
            $this->actingAs($sender);
            $this->reply($lead, ['body' => 'نصٌّ سرّيٌّ للعميل '.$sender->id])->assertSessionHasNoErrors()->assertRedirect();

            $log = ActivityLog::where('user_id', $sender->id)->where('subject_type', 'crm_lead')->sole();
            $this->assertSame($sender->name, $log->user_name);
            $this->assertSame($lead->id, (int) $log->subject_id);
            $this->assertStringContainsString('ردّ على العميل المحتمل', $log->description);
            $this->assertStringNotContainsString('نصٌّ سرّيٌّ', $log->description, 'نصُّ الرسالة لا يُكتب في السجلّ');
            $this->assertNull($log->business_id, 'سطرُ منصّةٍ لا سطرُ متجر');
        }
    }

    public function test_a_closed_window_blocks_the_reply_before_any_call(): void
    {
        $this->actingAs($this->seller);

        foreach (['96893330001' => now()->subHours(25), '96893330002' => null] as $phone => $wrote) {
            $lead = CrmLeads::findOrCreateByPhone((string) $phone)['lead'];
            $lead->forceFill(['whatsapp_window_at' => $wrote])->save();

            $this->reply($lead->refresh())->assertSessionHasNoErrors()->assertRedirect();
            $this->assertSame('blocked', CrmMessage::where('lead_id', $lead->id)->sole()->delivery);
        }

        Http::assertNothingSent();
    }

    /**
     * ورقمُ الإشعارات المشترك لا يحمل ردَّ موظّف المبيعات.
     *
     * إذنُ المشاركة قرارُ مدير المنصّة لنفسه — ويبقى له كما كان.
     */
    public function test_the_shared_notice_line_never_carries_a_sales_staff_reply(): void
    {
        $this->sales->forceFill(['status' => 'disconnected'])->save();
        Setting::create(['business_id' => null, 'key' => 'crm_whatsapp_shared', 'value' => '1']);
        $lead = $this->lead();

        $this->actingAs($this->seller);
        $this->get(route('super-admin.crm.conversations', ['lead' => $lead->id]))->assertOk()
            ->assertInertia(fn (Assert $p) => $p->where('active.blockedReason', fn ($r) => str_contains((string) $r, 'رقم مبيعات أبعاد')));

        $this->reply($lead)->assertSessionHasNoErrors()->assertRedirect();
        $this->assertSame('blocked', CrmMessage::where('lead_id', $lead->id)->sole()->delivery);
        Http::assertNothingSent();

        // ومدير المنصّة على إذنه كما كان
        $this->actingAs($this->boss);
        $this->reply($lead)->assertSessionHasNoErrors();
        Http::assertSent(fn ($r) => str_contains($r->url(), 'NOTICES-PN'));
    }

    public function test_platform_sales_replies_with_text_only(): void
    {
        $lead = $this->lead();
        $this->actingAs($this->seller);

        $this->reply($lead, ['body' => 'مرفق', 'files' => [UploadedFile::fake()->create('offer.pdf', 10, 'application/pdf')]])
            ->assertSessionHasErrors('files');
        $this->reply($lead, ['body' => 'اقتراح', 'ai_model' => 'claude-x', 'ai_edited' => false])
            ->assertSessionHasErrors('body');

        $this->assertSame(0, CrmMessage::count());
        Http::assertNothingSent();
    }

    /* ═══════════════════ ما لا يفعله ═══════════════════ */

    public function test_start_suggest_feedback_and_every_whatsapp_setting_stay_closed(): void
    {
        $lead = $this->lead();
        $this->actingAs($this->seller);

        $this->post(route('super-admin.crm.conversations.start'), ['phone' => '9123 4567'])->assertForbidden();
        $this->post(route('super-admin.crm.conversations.suggest', $lead->id))->assertForbidden();
        $this->post(route('super-admin.crm.conversations.feedback', $lead->id), [
            'verdict' => 'up', 'suggestion' => 'x',
        ])->assertForbidden();

        // ولا إعدادَ لوصلةٍ أو قالبٍ أو إذن مشاركة
        foreach ([
            ['post', 'super-admin.whatsapp.shared.connect'], ['delete', 'super-admin.whatsapp.shared.disconnect'],
            ['post', 'super-admin.whatsapp.sales.connect'], ['delete', 'super-admin.whatsapp.sales.disconnect'],
            ['post', 'super-admin.whatsapp.support-inbox'], ['post', 'super-admin.whatsapp.merchant-link.mode'],
            ['post', 'super-admin.settings.update'],
        ] as [$method, $name]) {
            Cache::flush();
            $this->{$method}(route($name), [])->assertForbidden();
        }
        $this->put(route('super-admin.businesses.whatsapp.update', $this->shop->id), [])->assertForbidden();
        $this->post(route('admin.marketing.whatsapp.campaigns.templates.store'), [])->assertForbidden();
        $this->post(route('admin.marketing.whatsapp.campaigns.templates.sync'), [])->assertForbidden();

        Http::assertNothingSent();
        $this->assertSame(0, CrmMessage::count());
    }

    /**
     * ولا إرسالَ جماعيّ: بابُ الإرسال الوحيد المفتوح له يحمل محادثةً واحدةً في عنوانه.
     *
     * والقائمةُ من الموجّه: مسارٌ يُضاف غدًا تحت المحادثات ويُفتح له يسقط هنا.
     */
    public function test_the_only_sending_door_open_to_sales_is_one_conversation_per_request(): void
    {
        $open = collect(Route::getRoutes()->getRoutes())
            ->filter(fn (RouteDef $r) => str_starts_with((string) $r->getName(), 'super-admin.crm.conversations')
                && in_array('role:platform_sales', $r->gatherMiddleware(), true))
            ->map(fn (RouteDef $r) => $r->getName())->sort()->values()->all();

        $this->assertSame([
            'super-admin.crm.conversations',
            'super-admin.crm.conversations.attachment',
            'super-admin.crm.conversations.reply',
        ], $open);
        $this->assertSame('super-admin/crm/conversations/{id}/reply', Route::getRoutes()->getByName('super-admin.crm.conversations.reply')->uri());

        // وقائمةُ مستلمين في الطلب لا تُوسّع الردّ: يخرج إلى عميل العنوان وحدَه
        $lead = $this->lead();
        $other = $this->lead('96895556666');
        $this->actingAs($this->seller);
        $this->reply($lead, ['body' => 'مرحبًا', 'lead_ids' => [$lead->id, $other->id], 'to' => ['96895556666']])
            ->assertSessionHasNoErrors();

        Http::assertSentCount(1);
        Http::assertSent(fn ($r) => $r['to'] === '96893334444');
        $this->assertSame(0, CrmMessage::where('lead_id', $other->id)->count());
    }

    public function test_no_merchant_conversation_number_or_message_is_reached(): void
    {
        $lead = $this->lead();
        $this->actingAs($this->seller);

        // مركزُ محادثات المتاجر وبابُ ردّه لمدير المنصّة وحدَه
        $this->get(route('super-admin.conversations.index'))->assertForbidden();
        $this->post(route('super-admin.conversations.reply', 1), ['body' => 'x'])->assertForbidden();

        $support = SupportConversation::count();
        $merchantMessages = WhatsAppMessage::count();

        $this->reply($lead)->assertSessionHasNoErrors();

        $this->assertSame($support, SupportConversation::count());
        $this->assertSame($merchantMessages, WhatsAppMessage::count());
        Http::assertNotSent(fn ($r) => str_contains($r->url(), 'SHOP-PN'));
    }

    public function test_a_merchant_cannot_reply_on_the_sales_line(): void
    {
        $lead = $this->lead();
        $owner = User::create([
            'name' => 'تاجر', 'email' => 'owner@shop.om', 'password' => bcrypt('x'),
            'role' => 'admin', 'status' => 'نشط', 'business_id' => $this->shop->id,
        ]);

        $this->actingAs($owner);
        $this->reply($lead)->assertForbidden();

        $this->assertSame(0, CrmMessage::count());
        Http::assertNothingSent();
    }

    /* ═══════════════════ السحب ═══════════════════ */

    /**
     * والسحبُ يسري من الطلب التالي — والجلسةُ قائمة.
     *
     * يُكتب التغييرُ في القاعدة لا في النسخة التي بيد الاختبار، ثمّ يُنسى
     * الحارس فيقرأ صاحبَ الجلسة من جديد — كما يفعل الطلبُ التالي في الإنتاج.
     */
    public function test_a_role_change_stops_sending_on_the_next_request(): void
    {
        $lead = $this->lead();

        $this->post(route('login.attempt'), ['email' => 'sales@abaadapp.om', 'password' => 'secret-pass'])->assertRedirect();
        auth()->forgetGuards();
        $this->reply($lead)->assertSessionHasNoErrors()->assertRedirect();
        $this->assertSame(1, CrmMessage::count());

        User::whereKey($this->seller->id)->update(['role' => 'cashier', 'business_id' => $this->shop->id]);
        auth()->forgetGuards();

        $this->reply($lead)->assertForbidden();
        $this->assertSame(1, CrmMessage::count());
        Http::assertSentCount(1);
    }

    public function test_a_suspended_or_deleted_account_stops_sending_on_the_next_request(): void
    {
        $lead = $this->lead();

        foreach ([
            'suspended' => fn () => User::whereKey($this->seller->id)->update(['status' => 'موقوف']),
            'deleted' => fn () => User::whereKey($this->seller->id)->update(['deleted_at' => now()]),
        ] as $case => $revoke) {
            User::withTrashed()->whereKey($this->seller->id)->update(['status' => 'نشط', 'deleted_at' => null]);
            auth()->forgetGuards();
            Cache::flush();

            $this->post(route('login.attempt'), ['email' => 'sales@abaadapp.om', 'password' => 'secret-pass'])->assertRedirect();
            $this->assertAuthenticated();

            // والجلسةُ حيّةٌ فعلًا: طلبٌ جديدٌ يقرأ صاحبَها منها ويُرسل
            auth()->forgetGuards();
            $this->reply($lead)->assertSessionHasNoErrors()->assertRedirect();
            $before = CrmMessage::count();
            $this->assertSame('sent', CrmMessage::latest('id')->value('delivery'));

            $revoke();
            auth()->forgetGuards();

            $this->reply($lead)->assertRedirect(route('login'));
            $this->assertGuest();
            $this->assertSame($before, CrmMessage::count(), "{$case}: لا ردَّ يُكتب");
        }

        // نداءان فقط — واحدٌ قبل كلّ سحب، ولا شيءَ بعده
        Http::assertSentCount(2);
    }

    /* ═══════════════ السحب والجلسةُ مفتوحة: لا قراءةَ ولا جرسَ ولا مرفق ═══════════════ */

    /**
     * كلُّ باب CRM يقرأ — يُفتح أوّلًا بجلسةٍ حقيقيّة، ثمّ يُسحب الحقّ في القاعدة
     * والجلسةُ قائمة، فيُطلب البابُ نفسُه ثانية.
     *
     * القائمةُ من جدول المسارات لا مكتوبةً هنا: بابٌ يُضاف إلى المجموعة غدًا
     * يدخل الامتحانَ بلا تعديله.
     *
     * @return array<string, string> اسمُ المسار ← رابطُه
     */
    private function crmReadDoors(CrmLead $lead): array
    {
        $doors = [];
        foreach (Route::getRoutes()->getRoutes() as $route) {
            $name = (string) $route->getName();
            if (! str_starts_with($name, 'super-admin.crm.') || ! in_array('GET', $route->methods(), true)) {
                continue;
            }
            $doors[$name] = route($name, array_intersect_key(
                ['id' => $lead->id, 'attachment' => 999999, 'doc' => 999999],
                array_flip($route->parameterNames()),
            ));
        }

        return $doors;
    }

    /** ترويسةُ Inertia بنسخة الأصول الصحيحة — وإلّا ردّ الخادمُ ٤٠٩ لاختلاف النسخة لا للمنع */
    private function inertia(): array
    {
        return ['X-Inertia' => 'true', 'X-Inertia-Version' => (string) app(\App\Http\Middleware\HandleInertiaRequests::class)->version(request())];
    }

    private function openSession(): void
    {
        User::withTrashed()->whereKey($this->seller->id)->update([
            'status' => 'نشط', 'deleted_at' => null, 'role' => 'platform_sales', 'business_id' => null,
        ]);
        auth()->forgetGuards();
        Cache::flush();
        $this->post(route('login.attempt'), ['email' => 'sales@abaadapp.om', 'password' => 'secret-pass'])->assertRedirect();
        $this->assertAuthenticated();
        auth()->forgetGuards();
    }

    public function test_an_open_session_reads_every_crm_door_before_any_revocation(): void
    {
        $lead = $this->lead();
        $doors = $this->crmReadDoors($lead);
        $this->assertArrayHasKey('super-admin.crm.conversations', $doors);
        $this->assertArrayHasKey('super-admin.crm.conversations.attachment', $doors);
        $this->assertArrayHasKey('super-admin.crm.notifications.feed', $doors);
        $this->assertArrayHasKey('super-admin.crm.leads.show', $doors);

        $this->openSession();
        foreach ($doors as $name => $url) {
            auth()->forgetGuards();
            // المرفقُ برقمٍ لا يوجد: ٤٠٤ من المتحكّم — أي أنّ الحرسَ فتح له الباب
            // ووثيقةُ طلب التسجيل مثلُه: رقمٌ لا يوجد في ملفّ هذا العميل ٤٠٤ من المتحكّم لا من الحرس
            $expected = in_array($name, ['super-admin.crm.conversations.attachment', 'super-admin.crm.leads.signup-documents.pdf'], true) ? 404 : 200;
            $this->get($url, ['Accept' => 'application/json, text/html'])->assertStatus($expected);
        }
    }

    public function test_a_suspended_or_deleted_seller_with_an_open_session_reads_nothing_and_is_signed_out(): void
    {
        $lead = $this->lead();

        foreach ([
            'suspended' => fn () => User::whereKey($this->seller->id)->update(['status' => 'موقوف']),
            'deleted' => fn () => User::whereKey($this->seller->id)->update(['deleted_at' => now()]),
        ] as $case => $revoke) {
            foreach ($this->crmReadDoors($lead) as $name => $url) {
                $this->openSession();
                $revoke();
                auth()->forgetGuards();

                // صفحةٌ تُفتح (Inertia) — تُرَدّ إلى الدخول، لا تُعرض
                $page = $this->get($url, $this->inertia());
                $this->assertContains($page->status(), [302, 409], "{$case} {$name}");
                $this->assertStringNotContainsString($lead->phone ?? '96893334444', (string) $page->getContent(), "{$case} {$name}");
                $this->assertGuest();

                // والجرسُ والتحديثُ الحيّ (JSON) — منعٌ لا بيانات
                $this->openSession();
                $revoke();
                auth()->forgetGuards();
                $json = $this->getJson($url);
                $this->assertContains($json->status(), [401, 403], "{$case} {$name} json");
                $this->assertStringNotContainsString('96893334444', (string) $json->getContent(), "{$case} {$name} json");
            }
        }
    }

    public function test_a_revoked_role_with_an_open_session_reads_nothing_and_leaves_no_old_page_behind(): void
    {
        $lead = $this->lead();

        foreach ($this->crmReadDoors($lead) as $name => $url) {
            $this->openSession();
            User::whereKey($this->seller->id)->update(['role' => 'cashier', 'business_id' => $this->shop->id]);
            auth()->forgetGuards();

            // طلبُ Inertia: فتحٌ كاملٌ من الخادم (٤٠٩ بموضعه) — فلا تبقى الصفحةُ القديمة تحت نافذة المنع
            $page = $this->get($url, $this->inertia());
            $page->assertStatus(409);
            $this->assertSame($url, $page->headers->get('X-Inertia-Location'), $name);
            $this->assertSame('', (string) $page->getContent(), $name);

            // والفتحُ الكامل نفسُه: صفحةُ المنع وحدها
            auth()->forgetGuards();
            $full = $this->get($url);
            $full->assertForbidden();
            $this->assertStringNotContainsString('96893334444', (string) $full->getContent(), $name);

            // والجرسُ والتحديثُ الحيّ (JSON): ٤٠٣ لا بيانات
            auth()->forgetGuards();
            $this->getJson($url)->assertForbidden();
        }

        // والطلبُ الكاتب يُعاد فتحًا كاملًا إلى صفحته — ولا يُكتب شيء
        $this->openSession();
        User::whereKey($this->seller->id)->update(['role' => 'cashier', 'business_id' => $this->shop->id]);
        auth()->forgetGuards();
        $back = route('super-admin.crm.conversations');
        $this->from($back)->post(route('super-admin.crm.conversations.reply', $lead->id), ['body' => 'x'], $this->inertia())
            ->assertStatus(409)->assertHeader('X-Inertia-Location', $back);
        $this->assertSame(0, CrmMessage::count());
        Http::assertNothingSent();
    }

    public function test_the_full_reload_on_denial_is_confined_to_crm_doors(): void
    {
        // بابٌ لمدير المنصّة وحده: موظّفُ المبيعات يُردّ بـ٤٠٣ كما كان — لا فتحَ كاملًا
        $this->actingAs($this->seller);
        $this->get(route('super-admin.dashboard'), $this->inertia())->assertForbidden();
    }

    public function test_a_suspended_seller_carries_no_crm_data_on_pages_outside_the_crm(): void
    {
        $lead = $this->lead();
        $lead->forceFill(['name' => 'محل الياسمين'])->save();
        // صفحةٌ خلف `auth` وحدها: لم تبقَ في النظام واحدةٌ تُرسَم لموقوف، والقاعدةُ تحرس ما قد يُضاف
        Route::middleware(['web', 'auth'])->get('/_probe/unguarded', fn () => \Inertia\Inertia::render('Profile/Edit'));

        $this->openSession();
        $before = $this->get(route('profile.edit'), $this->inertia())->assertOk()->json('props');
        $this->assertNotNull($before['notifications'], 'قبل الإيقاف: الجرسُ يُحمَل');

        User::whereKey($this->seller->id)->update(['status' => 'موقوف']);
        auth()->forgetGuards();

        // بلا `tenant` تُفتح، لكن لا يُحمَل معها من CRM شيء
        $page = $this->get('/_probe/unguarded', $this->inertia())->assertOk();
        $props = $page->json('props');
        $this->assertNull($props['notifications']);
        $this->assertSame(0, $props['crmBadge']);
        $this->assertSame(0, $props['crmLeadsBadge']);
        $this->assertStringNotContainsString('محل الياسمين', (string) $page->getContent());
        $this->assertStringNotContainsString('96893334444', (string) $page->getContent());

        // والملفُّ الشخصيّ صار يُخرجه (`tenant:hard`)
        $this->get(route('profile.edit'))->assertRedirect(route('login'));
        $this->assertGuest();
    }

    public function test_a_reply_meta_refuses_is_never_shown_as_sent(): void
    {
        $lead = $this->lead();
        $this->metaStatus = 500;
        $this->actingAs($this->seller);

        $this->reply($lead)->assertRedirect()->assertSessionHas('toast', fn ($t) => $t['type'] !== 'success' && $t['msg'] !== '');

        $this->assertNotSame('sent', CrmMessage::latest('id')->value('delivery'));
    }
}
