<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\CrmLead;
use App\Models\CrmTask;
use App\Models\User;
use App\Support\CrmWebsiteInquiries;
use App\Support\Demo;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Route as RouteDef;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * موظّفُ مبيعات المنصّة (`platform_sales`) — CRM وحدَه، كاملًا، ولا شيءَ سواه.
 *
 * ═══ ما يفعله ═══
 *
 * يرى طلبَ الموقع في الشارة والجرس، ويفتح ملفَّه فيُقرأ له وحدَه، ويكتب
 * ملاحظةً ويغيّر المرحلةَ ويضع مهمّةً، ويُسنَد إليه العميلُ والمهمّة. ويدخل
 * فيصل إلى العملاء المحتملين لا إلى لوحةٍ تردّه بـ٤٠٣.
 *
 * ═══ وما لا يفعله ═══
 *
 * كلُّ مسارٍ تحت `super-admin` ليس من CRM يردّه — والقائمةُ من الموجّه نفسِه
 * لا مكتوبةٌ باليد، فمسارٌ يُضاف غدًا يُمشى عليه. وربطُ العميل بمتجرٍ
 * (`crm.leads.convert`) من تلك: يقرأ متاجرَ المنصّة ويكتب على ملفّ تاجر.
 * ومساراتُ لوحة التاجر ونقطة البيع كلُّها تردّه: لا متجرَ له.
 */
class PlatformSalesReachesOnlyTheCrmTest extends TestCase
{
    use RefreshDatabase;

    private User $boss;

    private User $seller;

    private User $shopOwner;

    private int $ip = 1;

    /** مساراتُ CRM التي يبلغها — وما سواها تحت `super-admin` ممنوع */
    private const CRM = 'super-admin.crm.';

    /**
     * ومن CRM ما هو لمدير المنصّة وحدَه: الربطُ بمتجر، والبدءُ برقمٍ جديد، وما
     * ينادي المساعد أو يحكم عليه. والقراءةُ والردُّ اليدويُّ لموظّف المبيعات —
     * الردُّ بقرار المالك، انظر `PlatformSalesRepliesFromTheSalesLineTest`.
     */
    private const BOSS_ONLY_CRM = [
        'super-admin.crm.leads.convert',
        'super-admin.crm.conversations.start',
        'super-admin.crm.conversations.suggest',
        'super-admin.crm.conversations.feedback',
    ];

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Http::preventStrayRequests();
        Mail::fake();
        Queue::fake();
        config(['mail.default' => 'log', 'contact.leads_whatsapp_to' => null]);

        $this->boss = User::create([
            'name' => 'سالم', 'email' => 'boss@abaadapp.om', 'password' => bcrypt('secret-pass'),
            'role' => 'super_admin', 'status' => 'نشط', 'business_id' => null,
        ]);

        $this->seller = User::create([
            'name' => 'مريم', 'email' => 'sales@abaadapp.om', 'password' => bcrypt('secret-pass'),
            'role' => 'platform_sales', 'status' => 'نشط', 'business_id' => null,
        ]);

        $shop = Business::create(['name' => 'محل ورد', 'type' => 'محل ورود', 'status' => 'active']);
        $this->shopOwner = User::create([
            'name' => 'تاجر', 'email' => 'owner@shop.om', 'password' => bcrypt('secret-pass'),
            'role' => 'admin', 'status' => 'نشط', 'business_id' => $shop->id,
        ]);
    }

    private function inquire(): CrmLead
    {
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.2.'.$this->ip++])->post(route('website.contact'), [
            'name' => 'محمد', 'business_name' => 'ورد الخوير', 'phone' => '9123 4567',
            'email' => 'm@example.com', 'activity_type' => 'retail',
            'message' => 'أريد نظام نقاط بيع لمحلّي.', 'locale' => 'ar',
        ], ['Origin' => 'https://abaadapp.om', 'Accept' => 'application/json'])->assertOk();

        return CrmLead::where('phone', '96891234567')->firstOrFail();
    }

    /** يطرق المسار بأرقامٍ مكان معاملاته — كما يطرقه من يكتب العنوان بيده */
    private function knock(User $user, RouteDef $route): TestResponse
    {
        // «1» لكلّ معامل — إلّا ما قيّده المسار بقائمة (`whereIn`) فأوّلُ ما فيها
        $uri = '/'.preg_replace_callback('/\{([^}?]+)\??\}/', function ($m) use ($route) {
            $where = $route->wheres[$m[1]] ?? null;
            if ($where === null || preg_match('#^(?:'.$where.')$#u', '1')) {
                return '1';
            }

            return explode('|', $where)[0];
        }, $route->uri());
        $method = collect($route->methods())->first(fn ($m) => $m !== 'HEAD');

        auth()->forgetGuards();
        // وعدّادُ `throttle` يُصفَّر: ٤٢٩ من طرقٍ سابق تُخفي جوابَ الحارس
        \Illuminate\Support\Facades\Cache::flush();

        return $this->actingAs($user)->call($method, $uri, [], [], [], ['HTTP_ACCEPT' => 'application/json']);
    }

    /** @return list<RouteDef> */
    private function routes(callable $keep): array
    {
        return collect(Route::getRoutes()->getRoutes())->filter($keep)->values()->all();
    }

    private function isOpenCrm(RouteDef $route): bool
    {
        $name = (string) $route->getName();

        return str_starts_with($name, self::CRM) && ! in_array($name, self::BOSS_ONLY_CRM, true);
    }

    /* ═══════════════════ ما لا يبلغه ═══════════════════ */

    public function test_every_super_admin_route_outside_the_crm_refuses_platform_sales(): void
    {
        $walked = $this->routes(fn (RouteDef $r) => Str::startsWith($r->uri(), 'super-admin') && ! $this->isOpenCrm($r));

        // القائمةُ من الموجّه: إن انكمشت إلى لا شيء فالاختبارُ لا يحرس شيئًا
        $this->assertGreaterThan(100, count($walked));
        $names = array_map(fn (RouteDef $r) => $r->getName(), $walked);
        foreach ([
            'super-admin.dashboard', 'super-admin.businesses.index', 'super-admin.businesses.store',
            'super-admin.users.update', 'super-admin.settings.update', 'super-admin.search',
            'super-admin.notifications.feed', 'super-admin.activity.index',
            ...self::BOSS_ONLY_CRM,
        ] as $must) {
            $this->assertContains($must, $names, "{$must} يُمشى عليه");
        }
        $this->assertNotEmpty(array_filter($names, fn ($n) => str_contains((string) $n, 'impersonate')), 'باب الانتحال يُمشى عليه');
        $this->assertNotEmpty(array_filter($names, fn ($n) => str_contains((string) $n, 'subscriptions')), 'الاشتراكات يُمشى عليها');

        foreach ($walked as $route) {
            $label = implode('|', $route->methods()).' '.$route->uri().' ('.$route->getName().')';
            $middleware = $route->gatherMiddleware();

            // البناء: حارسُ مدير المنصّة وحدَه — لا بابَ لموظّف المبيعات
            $this->assertContains('role:super_admin', $middleware, "{$label} بلا حارس مدير المنصّة");
            $this->assertEmpty(
                array_filter($middleware, fn ($m) => is_string($m) && str_contains($m, 'platform_sales')),
                "{$label} مفتوحٌ لموظّف مبيعات المنصّة",
            );

            /*
             * والسلوك: يُردّ — لا صفحةَ ولا تحويلةَ ولا خطأ.
             *
             * و٤٠٤ مقبولةٌ لمسارٍ يربط نموذجًا من عنوانه وحدَه: الربطُ يسبق حارسَ
             * الدور فلا يُوجد الرقمُ «1» — والحارسُ مثبَتٌ في البناء أعلاه.
             */
            $status = $this->knock($this->seller, $route)->getStatusCode();
            $binds = $route->signatureParameters(['subClass' => \Illuminate\Database\Eloquent\Model::class]) !== [];
            $this->assertContains($status, $binds ? [403, 404] : [403], "{$label} لم يردّ موظّفَ المبيعات ({$status})");
        }
    }

    public function test_no_merchant_panel_or_till_route_opens_for_platform_sales(): void
    {
        $walked = $this->routes(fn (RouteDef $r) => Str::startsWith((string) $r->getName(), ['admin.', 'pos.']));

        $this->assertGreaterThan(300, count($walked));

        foreach ($walked as $route) {
            $label = implode('|', $route->methods()).' '.$route->uri().' ('.$route->getName().')';
            $status = $this->knock($this->seller, $route)->getStatusCode();

            // و٤٠٩ ردُّ حارس التصدير (`export.tenant`) قبل حارس النشاط: لا نشاطَ يُصدَّر
            // و٤٠٤ لمسارٍ يربط نموذجًا من عنوانه — كما في مسارات المنصّة أعلاه
            $refusals = in_array('export.tenant', $route->gatherMiddleware(), true) ? [403, 409] : [403];
            if ($route->signatureParameters(['subClass' => \Illuminate\Database\Eloquent\Model::class]) !== []) {
                $refusals[] = 404;
            }
            $this->assertContains($status, $refusals, "{$label} فُتح لموظّف مبيعات المنصّة ({$status})");
        }
    }

    public function test_merchants_including_the_shop_sales_role_stay_out_of_the_crm(): void
    {
        $shopSales = User::create([
            'name' => 'بائع', 'email' => 'seller@shop.om', 'password' => bcrypt('x'),
            'role' => 'sales', 'status' => 'نشط', 'business_id' => $this->shopOwner->business_id,
        ]);

        $crm = $this->routes(fn (RouteDef $r) => str_starts_with((string) $r->getName(), self::CRM));
        $this->assertGreaterThan(25, count($crm));

        foreach ([$this->shopOwner, $shopSales] as $merchant) {
            foreach ($crm as $route) {
                $this->assertSame(
                    403,
                    $this->knock($merchant, $route)->getStatusCode(),
                    $route->getName().' فُتح لـ'.$merchant->role,
                );
            }
        }
    }

    public function test_every_open_crm_route_carries_the_crm_guard(): void
    {
        foreach ($this->routes(fn (RouteDef $r) => $this->isOpenCrm($r)) as $route) {
            $this->assertContains('role:platform_sales', $route->gatherMiddleware(), $route->getName());
            $this->assertNotContains('role:super_admin', $route->gatherMiddleware(), $route->getName());
        }

        foreach (self::BOSS_ONLY_CRM as $name) {
            $route = Route::getRoutes()->getByName($name);
            $this->assertNotNull($route, "{$name} موجود باسمه");
            $this->assertContains('role:super_admin', $route->gatherMiddleware(), $name);
            $this->assertNotContains('role:platform_sales', $route->gatherMiddleware(), $name);
        }

        // والقراءةُ والمرفقُ والردُّ لموظّف المبيعات
        foreach (['super-admin.crm.conversations', 'super-admin.crm.conversations.attachment', 'super-admin.crm.conversations.reply'] as $name) {
            $this->assertContains('role:platform_sales', Route::getRoutes()->getByName($name)->gatherMiddleware(), $name);
        }
        // والردُّ يمرّ بحارس الحال: الموقوفُ والمحذوفُ لا يُرسلان ولو بقيت جلستُهما
        $this->assertContains('tenant', Route::getRoutes()->getByName('super-admin.crm.conversations.reply')->gatherMiddleware());
    }

    /* ═══════════════════ ما يفعله — المسارُ كاملًا ═══════════════════ */

    public function test_a_website_inquiry_reaches_platform_sales_who_opens_and_follows_it_up(): void
    {
        $lead = $this->inquire();

        // الشارةُ والجرس — بأبوابٍ داخل CRM
        $this->actingAs($this->seller)->get(route('super-admin.crm.leads.index'))->assertOk()
            ->assertInertia(fn (Assert $p) => $p
                ->where('crmLeadsBadge', 1)
                ->where('supportBadge', 0)
                ->where('auth.user.crmOnly', true)
                ->where('notifications.at', '/super-admin/crm/notifications'));

        $feed = $this->actingAs($this->seller)->getJson(route('super-admin.crm.notifications.feed'))->assertOk()->json('items');
        $this->assertCount(1, $feed);
        $key = $feed[0]['key'];
        $this->assertStringStartsWith('crm-inquiry-'.$lead->id.'-', $key);
        $this->assertSame(route('super-admin.crm.leads.show', $lead->id), $feed[0]['url']);

        // ويفتح الملفّ — فيُقرأ له وحدَه
        $this->actingAs($this->seller)->get(route('super-admin.crm.leads.show', $lead->id))->assertOk()
            ->assertInertia(fn (Assert $p) => $p
                ->has('websiteInquiries', 1)
                ->where('canConvert', false)
                ->where('businesses', [])
                ->where('crmLeadsBadge', 0));

        $this->assertSame(0, CrmWebsiteInquiries::badge($this->seller));
        $this->assertSame(1, CrmWebsiteInquiries::badge($this->boss), 'القراءةُ لقارئها وحدَه');
        $this->assertSame([], $this->actingAs($this->seller)->getJson(route('super-admin.crm.notifications.feed'))->json('items'));

        // ويتابعه: ملاحظة، ومرحلة، وإسنادٌ لنفسه، ومهمّة
        $this->actingAs($this->seller)->post(route('super-admin.crm.leads.note', $lead->id), ['body' => 'اتّصلتُ به، يريد عرضًا.'])
            ->assertSessionHasNoErrors()->assertRedirect();
        $this->actingAs($this->seller)->post(route('super-admin.crm.leads.stage', $lead->id), ['stage' => 'contacted'])
            ->assertSessionHasNoErrors()->assertRedirect();
        $this->actingAs($this->seller)->post(route('super-admin.crm.leads.assign', $lead->id), ['assigned_to' => $this->seller->id])
            ->assertSessionHasNoErrors()->assertRedirect();
        $this->actingAs($this->seller)->post(route('super-admin.crm.leads.tasks.store', $lead->id), [
            'title' => 'إرسال عرض السعر', 'due_at' => now()->addDay()->format('Y-m-d H:i'),
            'assigned_to' => $this->seller->id, 'priority' => 'high',
        ])->assertSessionHasNoErrors()->assertRedirect();

        $lead->refresh();
        $this->assertSame($this->seller->id, $lead->assigned_to);
        $this->assertSame('contacted', $lead->stage);
        $this->assertTrue($lead->notes()->where('user_id', $this->seller->id)->exists());
        $task = CrmTask::where('lead_id', $lead->id)->firstOrFail();
        $this->assertSame($this->seller->id, $task->assigned_to);

        $this->actingAs($this->seller)->post(route('super-admin.crm.tasks.update', $task->id), ['status' => 'done'])
            ->assertSessionHasNoErrors()->assertRedirect();

        // وشاشاتُ CRM الأخرى تُفتح
        foreach (['dashboard', 'pipeline', 'tasks', 'reports', 'conversations'] as $page) {
            $this->actingAs($this->seller)->get(route("super-admin.crm.{$page}"))->assertOk();
        }

        // ولا يربطه بمتجر
        $this->actingAs($this->seller)->post(route('super-admin.crm.leads.convert', $lead->id), ['business_id' => $this->shopOwner->business_id])
            ->assertForbidden();
        $this->assertNull($lead->fresh()->converted_business_id);

        // ويقرأ المحادثات ويردّ منها يدويًّا — ولا يبدأ ولا ينادي المساعد
        $this->actingAs($this->seller)->get(route('super-admin.crm.conversations', ['lead' => $lead->id]))->assertOk();
        // والعميلُ لم يكتب على واتساب: الردُّ يُقيَّد ممنوعًا ولا يخرج شيء
        $this->actingAs($this->seller)->post(route('super-admin.crm.conversations.reply', $lead->id), ['body' => 'مرحبًا'])
            ->assertSessionHasNoErrors()->assertRedirect();
        $this->assertSame('blocked', $lead->messages()->latest('id')->value('delivery'));
        $this->actingAs($this->seller)->post(route('super-admin.crm.conversations.suggest', $lead->id))->assertForbidden();
        $this->actingAs($this->seller)->post(route('super-admin.crm.conversations.feedback', $lead->id), [])->assertForbidden();
        $this->actingAs($this->seller)->post(route('super-admin.crm.conversations.start'), ['phone' => '9123 4567'])->assertForbidden();
    }

    public function test_the_platform_manager_assigns_leads_and_tasks_to_platform_sales_and_never_to_a_merchant(): void
    {
        $lead = $this->inquire();

        $this->actingAs($this->boss)->get(route('super-admin.crm.leads.show', $lead->id))
            ->assertInertia(fn (Assert $p) => $p
                ->where('canConvert', true)
                ->where('staff', fn ($staff) => collect($staff)->pluck('value')->contains((string) $this->seller->id)
                    && ! collect($staff)->pluck('value')->contains((string) $this->shopOwner->id)));

        $this->actingAs($this->boss)->post(route('super-admin.crm.leads.assign', $lead->id), ['assigned_to' => $this->seller->id])
            ->assertSessionHasNoErrors();
        $this->assertSame($this->seller->id, $lead->fresh()->assigned_to);

        $this->actingAs($this->boss)->post(route('super-admin.crm.leads.tasks.store', $lead->id), [
            'title' => 'متابعة', 'due_at' => now()->addDay()->format('Y-m-d H:i'),
            'assigned_to' => $this->seller->id, 'priority' => 'normal',
        ])->assertSessionHasNoErrors();

        $this->actingAs($this->boss)->post(route('super-admin.crm.leads.assign', $lead->id), ['assigned_to' => $this->shopOwner->id])
            ->assertSessionHasErrors('assigned_to');
        $this->actingAs($this->seller)->post(route('super-admin.crm.leads.tasks.store', $lead->id), [
            'title' => 'متابعة', 'due_at' => now()->addDay()->format('Y-m-d H:i'),
            'assigned_to' => $this->shopOwner->id, 'priority' => 'normal',
        ])->assertSessionHasErrors('assigned_to');
    }

    public function test_the_bell_of_platform_sales_carries_only_website_inquiries(): void
    {
        $this->inquire();

        // صفٌّ للمنصّة لا يخصّه: تسجيلٌ ذاتيٌّ جديد من الموقع يصل مديرَ المنصّة وحدَه
        Business::create([
            'name' => 'متجر سجّل بنفسه', 'type' => 'محل ورود', 'status' => 'active',
            'registration_source' => Business::SOURCE_SELF_SIGNUP,
        ]);

        $this->actingAs($this->seller);
        $keys = array_column(Demo::notificationFeed()['items'], 'key');

        $this->assertNotEmpty($keys);
        foreach ($keys as $key) {
            $this->assertStringStartsWith('crm-inquiry-', $key);
        }
        $this->assertSame('/super-admin/crm/notifications', Demo::notificationFeed()['at']);

        $this->actingAs($this->boss);
        $this->assertSame('/super-admin/notifications', Demo::notificationFeed()['at']);
        // والصفُّ الذي لا يخصّه موجودٌ فعلًا — عند مدير المنصّة
        $this->assertNotEmpty(array_filter(
            array_column(Demo::notificationFeed()['items'], 'key'),
            fn ($k) => str_starts_with((string) $k, 'self-signup-business-'),
        ), 'صفُّ التسجيل الذاتيّ يُبنى لمدير المنصّة');
        $this->assertContains(
            array_values(array_filter($keys))[0],
            array_column(Demo::notificationFeed()['items'], 'key'),
            'والمفتاحُ نفسُه في جرس مدير المنصّة — لا صفّان لطلبٍ واحد',
        );
    }

    /* ═══════════════════ الدخول ═══════════════════ */

    public function test_platform_sales_lands_on_the_crm_after_login(): void
    {
        $this->assertSame(route('super-admin.crm.leads.index'), Permissions::homeFor($this->seller));

        $this->post(route('login.attempt'), ['email' => 'sales@abaadapp.om', 'password' => 'secret-pass'])
            ->assertRedirect(route('super-admin.crm.leads.index'));

        $this->get(route('super-admin.crm.leads.index'))->assertOk();
    }

    public function test_platform_sales_from_the_installed_app_lands_on_the_crm_too(): void
    {
        $this->post(route('login.attempt'), ['email' => 'sales@abaadapp.om', 'password' => 'secret-pass', 'installed' => 1])
            ->assertRedirect(route('super-admin.crm.leads.index'));
    }

    /* ═══════════════════ المنحُ والسحب ═══════════════════ */

    public function test_the_platform_manager_grants_and_revokes_platform_sales_from_the_users_screen(): void
    {
        $this->actingAs($this->boss)->post(route('super-admin.users.store'), [
            'name' => 'خالد', 'email' => 'khalid@abaadapp.om', 'role' => 'platform_sales', 'password' => 'long-enough-1',
        ])->assertSessionHasNoErrors();

        $khalid = User::where('email', 'khalid@abaadapp.om')->firstOrFail();
        $this->assertSame('platform_sales', $khalid->role);
        $this->assertNull($khalid->business_id);
        $this->assertTrue(ActivityLog::where('description', 'like', 'منح صلاحية مبيعات المنصة%خالد')->exists());

        // ولا يُعدّ «بلا نشاط» في القائمة — حسابُ منصّة
        $this->actingAs($this->boss)->get(route('super-admin.users.index'))
            ->assertInertia(fn (Assert $p) => $p->where('users', fn ($users) => collect($users)
                ->firstWhere('id', $khalid->id)['blocked'] === null));

        // ونطاقُ أبعاد لازمٌ لحساب المنصّة
        $this->actingAs($this->boss)->post(route('super-admin.users.store'), [
            'name' => 'غريب', 'email' => 'x@gmail.com', 'role' => 'platform_sales', 'password' => 'long-enough-1',
        ])->assertSessionHasErrors(['email' => 'بريد فريق المنصة يجب أن يكون على @abaadapp.om']);

        $this->actingAs($khalid)->get(route('super-admin.crm.leads.index'))->assertOk();

        // السحبُ بتغيير الدور — يسري من الطلب التالي ويُسجَّل
        $this->actingAs($this->boss)->put(route('super-admin.users.update', $khalid->id), [
            'name' => 'خالد', 'email' => 'khalid@abaadapp.om', 'role' => 'cashier', 'business_id' => $this->shopOwner->business_id,
        ])->assertSessionHasNoErrors();

        $this->assertTrue(ActivityLog::where('description', 'like', 'سحب صلاحية مبيعات المنصة%خالد')->exists());
        auth()->forgetGuards();
        $this->actingAs($khalid->fresh())->get(route('super-admin.crm.leads.index'))->assertForbidden();

        // والسحبُ بالإيقاف — يُخرَج من جلساته
        $this->actingAs($this->boss)->post(route('super-admin.users.toggle', $this->seller->id))->assertRedirect();
        $this->assertSame('موقوف', $this->seller->fresh()->status);
    }

    public function test_no_merchant_screen_can_hand_out_the_platform_sales_role(): void
    {
        // وظائفُ المتجر ومنها يُكتب دورُ الموظّف (`JobTitleController`، `EmployeeController`)
        $this->assertNotContains('platform_sales', \App\Support\Roles::STAFF);
        $this->assertArrayNotHasKey('platform_sales', \App\Models\JobTitle::roles());
        $this->assertContains('platform_sales', \App\Support\Roles::PLATFORM);
    }

    public function test_platform_sales_cannot_grant_itself_anything(): void
    {
        $this->actingAs($this->seller)->put(route('super-admin.users.update', $this->seller->id), [
            'name' => 'مريم', 'email' => 'sales@abaadapp.om', 'role' => 'super_admin',
        ])->assertForbidden();

        $this->assertSame('platform_sales', $this->seller->fresh()->role);
    }
}
