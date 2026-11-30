<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\PointTransaction;
use App\Models\PosDevice;
use App\Models\Product;
use App\Models\Setting;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Ledger;
use App\Support\PosTerminal;
use App\Support\TillTicket;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * ‏بيعةُ الطابور تُكتب باسم من باعها — لا باسم من أرسلها بعد الانقطاع.
 *
 * ═══ العطب ═══
 *
 * الطابورُ على الجهاز يحمل متجرَ البيعة وحده. فإن باع «أحمد» بلا اتصال ثمّ
 * خرج ودخل «سالم» على الجهاز نفسِه، أرسل الطابورُ بيعاتِ أحمد بجلسة سالم
 * وكتبها الخادمُ باسم سالم (`PosCashier::id()`): نقديّةُ أحمد ومبيعاتُه في
 * درج سالم وتقريره. ولا شيءَ في الحمولة يقول غيرَ ذلك.
 *
 * ═══ ما صار ═══
 *
 * يُصدر الخادمُ لمن يقف على الصندوق تذكرةً موقَّعة (`TillTicket`) تحملها كلُّ
 * بيعةٍ يُتمّها. وحين تصل من الطابور يتحقّق منها: التوقيع، والمتجر، والفرع،
 * وأنّها أُتمّت في عمر التذكرة قبل إلغائها. فتُكتب باسم بائعها، ومرسلُها في
 * عمودٍ مستقلّ. وما لا يصحّ لا يُخمَّن: تُكتب بلا بائع وتُعرض للمراجعة.
 *
 * والشاشةُ (`usePosCart`) يقابلها `tests/js/a-queued-sale-keeps-its-real-cashier.test.tsx`.
 */
class AQueuedSaleIsWrittenInTheNameOfWhoRangItTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private User $ahmed;

    private User $salim;

    private Product $product;

    private Customer $customer;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'ورد الطابور', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create([
            'business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني',
            'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true,
        ]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = $this->staff('المالك', 'admin');
        $this->ahmed = $this->staff('أحمد', 'cashier');
        $this->salim = $this->staff('سالم', 'cashier');
        $this->product = Product::create([
            'business_id' => $this->shop->id, 'name' => 'وردة', 'price' => 10, 'cost' => 4,
            'quantity' => 100, 'alert_qty' => 5, 'active' => true,
        ]);
        foreach (['loyalty_enabled' => '1', 'loyalty_earn_rate' => '1', 'vat_enabled' => '0'] as $key => $value) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $key, 'value' => $value]);
        }
        $this->customer = Customer::create([
            'business_id' => $this->shop->id, 'name' => 'مريم', 'phone' => '91234567', 'points' => 0, 'language' => 'ar',
        ]);
    }

    private function staff(string $name, string $role, ?Business $shop = null): User
    {
        static $n = 0;
        $n++;

        return User::create([
            'business_id' => ($shop ?? $this->shop)->id, 'name' => $name, 'email' => "staff{$n}@queue.om",
            'password' => bcrypt('x'), 'role' => $role, 'status' => 'نشط',
        ]);
    }

    /** ‏تذكرةُ من يقف على الصندوق — كما تأتي مع صفحته */
    private function ticketFor(User $user, ?Branch $branch = null): string
    {
        $this->actingAs($user->fresh());
        session(['current_branch' => ($branch ?? $this->branch)->id]);
        $ticket = $this->postJson(route('pos.till-ticket'))->assertOk()->json('ticket');
        $this->assertIsString($ticket);
        $this->sameSession();

        return $ticket;
    }

    /** ‏الطلبُ التالي بالجلسة نفسِها — كما يحمل المتصفّحُ كعكتَها */
    private function sameSession(): void
    {
        // ‏وطلباتُ JSON لا تحمل الكعكة في الاختبار إلّا بـ`withCredentials` — والمتصفّحُ يحملها دائمًا
        $this->withCredentials()->withCookie(config('session.cookie'), session()->getId());
    }

    /** ‏بيعةٌ من الطابور: أُتمّت `at` بساعة الجهاز، وتُرسل الآن بجلسة `$sender` */
    private function replay(User $sender, string $uuid, ?string $ticket, ?int $atMs = null, array $extra = [])
    {
        // ‏المرسلُ بجلسته هو — لا بجلسة من أصدرت له التذكرة
        $this->defaultCookies = [];
        $this->withCredentials = false;
        // ‏ومن الجهاز الذي يُرسل منه (إن كان صندوقًا مفعَّلًا) — انظر `onDevice`
        if ($this->deviceCookie !== null) {
            // ‏وطلبُ JSON لا يحمل كعكةً في الاختبار إلّا بـ`withCredentials` — وليس معها هنا إلّا كعكةُ الجهاز
            $this->withCookie(PosTerminal::COOKIE, $this->deviceCookie)->withCredentials();
        }
        $this->actingAs($sender->fresh());
        session(['current_branch' => $this->branch->id]);

        return $this->postJson(route('pos.checkout'), [
            'items' => [['id' => $this->product->id, 'name' => 'وردة', 'qty' => 2]],
            'payment_method' => 'نقدي',
            'customer_id' => $this->customer->id,
            'client_uuid' => $uuid,
            'replay' => true,
            'queued_at' => $atMs ?? now()->getTimestampMs(),
        ] + ($ticket !== null ? ['till_ticket' => $ticket] : []) + $extra);
    }

    private function order(string $uuid): Order
    {
        return Order::where('business_id', $this->shop->id)->where('client_uuid', $uuid)->sole();
    }

    /** ‏كوكي الجهاز الذي تجري عليه الطلباتُ التالية — `null` متصفّحٌ لم يُفعَّل صندوقًا */
    private ?string $deviceCookie = null;

    /** ‏صندوقٌ مفعَّلٌ في فرع المتجر — يُرجع كوكيه كما يحمله متصفّحُه */
    private function device(string $name): string
    {
        $raw = Str::random(64);
        $device = PosDevice::create([
            'business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'name' => $name,
            'token_hash' => hash('sha256', $raw), 'status' => PosDevice::ACTIVE, 'activated_at' => now(),
        ]);

        return $device->id.'|'.$raw;
    }

    /** ‏الطلباتُ التالية من هذا الجهاز — إصدارُ التذكرة وإرسالُ البيعة */
    private function onDevice(?string $cookie): void
    {
        $this->deviceCookie = $cookie;
        $this->defaultCookies = [];
        $this->withCredentials = false;
        if ($cookie !== null) {
            $this->withCookie(PosTerminal::COOKIE, $cookie)->withCredentials();
        }
    }

    // ————— بائعُها هو بائعُها —————

    public function test_a_sale_ahmed_rang_offline_and_salim_sent_is_written_in_ahmeds_name(): void
    {
        $ticket = $this->ticketFor($this->ahmed);

        $this->replay($this->salim, 'q-ahmed', $ticket)->assertOk();

        $order = $this->order('q-ahmed');
        $this->assertSame($this->ahmed->id, (int) $order->user_id, 'البيعةُ لبائعها');
        $this->assertSame('أحمد', $order->employee_name);
        $this->assertSame($this->salim->id, (int) $order->sent_by_user_id, 'ومرسلُها مكتوبٌ وحده');
        $this->assertSame(TillTicket::VERIFIED, $order->attribution);
        $this->assertNotNull($order->till_ticket_id);

        // ‏وما يكتبه البيعُ من اسمٍ غيرِ الطلب: حركةُ المخزون والمعاملة
        $this->assertSame('أحمد', InventoryMovement::where('business_id', $this->shop->id)->where('type', 'بيع')->value('employee_name'));
        $this->assertSame(1, Transaction::where('order_id', $order->id)->count());
    }

    public function test_the_owner_sending_it_later_still_writes_ahmed(): void
    {
        $ticket = $this->ticketFor($this->ahmed);

        $this->replay($this->owner, 'q-owner-sends', $ticket)->assertOk();

        $order = $this->order('q-owner-sends');
        $this->assertSame($this->ahmed->id, (int) $order->user_id);
        $this->assertSame($this->owner->id, (int) $order->sent_by_user_id);
    }

    /** ‏وجهازٌ عليه بائعٌ واحد: يُرسل ما باعه بنفسه — فيُكتب كما كان يُكتب */
    public function test_a_single_cashier_device_writes_exactly_as_before(): void
    {
        $ticket = $this->ticketFor($this->ahmed);

        $this->replay($this->ahmed, 'q-same', $ticket)->assertOk();

        $order = $this->order('q-same');
        $this->assertSame($this->ahmed->id, (int) $order->user_id);
        $this->assertSame('أحمد', $order->employee_name);
        $this->assertSame($this->ahmed->id, (int) $order->sent_by_user_id);
        $this->assertSame(TillTicket::VERIFIED, $order->attribution);
    }

    public function test_a_live_sale_is_written_as_before_with_its_sender(): void
    {
        $this->actingAs($this->ahmed);
        session(['current_branch' => $this->branch->id]);
        $this->postJson(route('pos.checkout'), [
            'items' => [['id' => $this->product->id, 'name' => 'وردة', 'qty' => 1]],
            'payment_method' => 'نقدي',
            'client_uuid' => 'live-1',
        ])->assertOk();

        $order = $this->order('live-1');
        $this->assertSame($this->ahmed->id, (int) $order->user_id);
        $this->assertSame($this->ahmed->id, (int) $order->sent_by_user_id);
        $this->assertSame(TillTicket::LIVE, $order->attribution);
    }

    // ————— بائعُها باقٍ ولو عُطّل بعدها —————

    public function test_ahmed_disabled_after_the_sale_stays_its_cashier(): void
    {
        $ticket = $this->ticketFor($this->ahmed);
        $soldAt = now()->getTimestampMs();

        $this->travel(5)->minutes();
        $this->ahmed->update(['status' => 'معطل']);
        $this->assertNotNull(DB::table('pos_till_tickets')->where('cashier_id', $this->ahmed->id)->value('revoked_at'), 'التعطيلُ يُلغي تذكرته');

        $this->replay($this->owner, 'q-before-disable', $ticket, $soldAt)->assertOk();

        $order = $this->order('q-before-disable');
        $this->assertSame($this->ahmed->id, (int) $order->user_id, 'ما باعه قبل التعطيل باسمه');
        $this->assertSame(TillTicket::VERIFIED, $order->attribution);
    }

    /**
     * ‏وما يُتمّ بتذكرته بعد إلغائها لا يُشهد له — ولا يُنسب إلى المرسل.
     *
     * @return array<string, array{0: callable(self): void}>
     */
    public static function revocations(): array
    {
        return [
            'التعطيل' => [fn (self $t) => $t->ahmed->update(['status' => 'معطل'])],
            'كلمة مرور جديدة' => [fn (self $t) => $t->ahmed->update(['password' => bcrypt('new-one')])],
            'تغيّر الصلاحيّات' => [fn (self $t) => $t->ahmed->update(['permissions' => ['pos']])],
            'تغيّر الدور' => [fn (self $t) => $t->ahmed->update(['role' => 'staff'])],
        ];
    }

    #[DataProvider('revocations')]
    public function test_a_sale_rung_after_the_ticket_was_revoked_has_no_cashier(callable $revoke): void
    {
        $ticket = $this->ticketFor($this->ahmed);
        $revoke($this);
        $this->travel(10)->minutes();

        $this->replay($this->salim, 'q-after', $ticket, now()->getTimestampMs())->assertOk();

        $order = $this->order('q-after');
        $this->assertNull($order->user_id, 'لا يُنسب إلى المرسل ولا إلى غيره');
        $this->assertSame(TillTicket::UNVERIFIED, $order->attribution);
        $this->assertSame($this->salim->id, (int) $order->sent_by_user_id);
        $this->assertStringContainsString('غير معروف', (string) $order->employee_name);
        $this->assertTrue(ActivityLog::where('subject_id', $order->id)->where('description', 'like', '%after_revoked%')->exists(), 'وتُكتب للمراجعة بسببها');
    }

    public function test_switching_the_cashier_ends_the_previous_ticket(): void
    {
        $ticket = $this->ticketFor($this->owner);
        $this->post(route('pos.cashier.select'), ['employee_id' => $this->ahmed->id]);
        $this->assertSame('cashier_switch', DB::table('pos_till_tickets')->where('cashier_id', $this->owner->id)->value('revoked_reason'));
    }

    // ————— ما لا يُتحقّق منه لا يُخمَّن —————

    public function test_a_queued_sale_without_a_ticket_is_written_without_a_cashier_and_reviewed(): void
    {
        $this->replay($this->salim, 'q-legacy', null)->assertOk();

        $order = $this->order('q-legacy');
        $this->assertNull($order->user_id);
        $this->assertSame(TillTicket::UNVERIFIED, $order->attribution);
        $this->assertSame($this->salim->id, (int) $order->sent_by_user_id);
        $this->assertSame(98, (int) $this->product->fresh()->quantity, 'ولا يضيع مالُها ولا مخزونُها');
        $this->assertTrue(ActivityLog::where('subject_id', $order->id)->where('description', 'like', '%no_ticket%')->exists());
    }

    public function test_a_forged_ticket_is_not_believed(): void
    {
        $ticket = $this->ticketFor($this->ahmed);
        [$v, $body, $sig] = explode('.', $ticket);
        $claims = json_decode(base64_decode(strtr($body, '-_', '+/')), true);
        $claims['c'] = $this->salim->id;
        $forged = $v.'.'.rtrim(strtr(base64_encode(json_encode($claims)), '+/', '-_'), '=').'.'.$sig;

        $this->replay($this->salim, 'q-forged', $forged)->assertOk();

        $this->assertNull($this->order('q-forged')->user_id);
        $this->assertSame(TillTicket::UNVERIFIED, $this->order('q-forged')->attribution);
    }

    /**
     * ‏وقتُ تسليم التذكرة (`srv`) لا يُحفظ في صفّها — منه يُصحَّح فرقُ الساعة.
     * فمن عدّله ليُقدّم بيعةً إلى ما قبل الإلغاء كسر التوقيع، فلا يُصدَّق.
     */
    public function test_a_ticket_whose_served_time_was_edited_is_not_believed(): void
    {
        $ticket = $this->ticketFor($this->ahmed);
        $this->ahmed->update(['status' => 'معطل']);
        $this->travel(3)->hours();
        $soldAfter = now()->getTimestampMs();

        [$v, $body, $sig] = explode('.', $ticket);
        $claims = json_decode(base64_decode(strtr($body, '-_', '+/')), true);
        // ‏كأنّ الجهازَ استلمها الآن: فرقُ ثلاث ساعاتٍ يُطرح فتقع البيعةُ قبل التعطيل
        $claims['srv'] = (int) $claims['srv'] - 3 * 3600;
        $edited = $v.'.'.rtrim(strtr(base64_encode(json_encode($claims)), '+/', '-_'), '=').'.'.$sig;

        $this->replay($this->salim, 'q-edited-srv', $edited, $soldAfter, ['till_ticket_seen' => $soldAfter])->assertOk();

        $order = $this->order('q-edited-srv');
        $this->assertNull($order->user_id);
        $this->assertSame(TillTicket::UNVERIFIED, $order->attribution);
        $this->assertTrue(ActivityLog::where('subject_id', $order->id)->where('description', 'like', '%bad_signature%')->exists());
    }

    public function test_a_sale_dated_outside_its_ticket_is_not_believed(): void
    {
        $ticket = $this->ticketFor($this->ahmed);

        // ‏قبل أن تُصدر التذكرة بساعة، وبعد انتهائها بيوم
        $this->replay($this->salim, 'q-before', $ticket, now()->subHour()->getTimestampMs())->assertOk();
        $this->replay($this->salim, 'q-late', $ticket, now()->addHours(TillTicket::LIFETIME_HOURS + 1)->getTimestampMs())->assertOk();

        $this->assertNull($this->order('q-before')->user_id);
        $this->assertNull($this->order('q-late')->user_id);
    }

    /** ‏ساعةُ جهازٍ متأخّرة ساعتين: يُصحَّح فرقُها بما قاله يومَ استلم التذكرة */
    public function test_a_device_clock_two_hours_behind_is_corrected(): void
    {
        $ticket = $this->ticketFor($this->ahmed);
        $behind = 2 * 3600 * 1000;

        $this->replay($this->salim, 'q-skewed', $ticket, now()->getTimestampMs() - $behind, [
            'till_ticket_seen' => now()->getTimestampMs() - $behind,
        ])->assertOk();

        $this->assertSame($this->ahmed->id, (int) $this->order('q-skewed')->user_id);
        $this->assertSame(TillTicket::VERIFIED, $this->order('q-skewed')->attribution);
    }

    public function test_another_shops_ticket_testifies_to_nothing_here(): void
    {
        $other = Business::create(['name' => 'متجر الجار', 'type' => 'عام', 'status' => 'نشط']);
        $otherBranch = Branch::create(['business_id' => $other->id, 'name' => 'الرئيسي']);
        $neighbour = $this->staff('الجار', 'admin', $other);
        $ticket = $this->ticketFor($neighbour, $otherBranch);

        $this->replay($this->salim, 'q-neighbour', $ticket)->assertOk();

        $this->assertNull($this->order('q-neighbour')->user_id);
        $this->assertSame(TillTicket::UNVERIFIED, $this->order('q-neighbour')->attribution);
    }

    public function test_a_sale_rung_on_another_branch_is_not_written_here(): void
    {
        $second = Branch::create(['business_id' => $this->shop->id, 'name' => 'الثاني']);
        $ticket = $this->ticketFor($this->ahmed, $second);

        $this->replay($this->salim, 'q-other-branch', $ticket)->assertStatus(422)->assertJsonValidationErrors('till_ticket');

        $this->assertSame(0, Order::where('client_uuid', 'q-other-branch')->count(), 'لا تُكتب فيُخصم مخزونُها من غير رفّها');
        $this->assertSame(100, (int) $this->product->fresh()->quantity);
    }

    // ————— ولا تُكتب مرّتين —————

    public function test_the_same_sale_sent_by_two_people_is_written_once_in_its_cashiers_name(): void
    {
        $ticket = $this->ticketFor($this->ahmed);
        $at = now()->getTimestampMs();

        $first = $this->replay($this->owner, 'q-twice', $ticket, $at)->assertOk()->json('invoice');
        $second = $this->replay($this->ahmed, 'q-twice', $ticket, $at)->assertOk();

        $this->assertSame($first, $second->json('invoice'));
        $this->assertTrue((bool) $second->json('duplicate'));
        $this->assertSame(1, Order::where('client_uuid', 'q-twice')->count());
        $order = $this->order('q-twice');
        $this->assertSame($this->ahmed->id, (int) $order->user_id);
        $this->assertSame($this->owner->id, (int) $order->sent_by_user_id, 'الأوّلُ أرسلها، والثاني لا يغيّر شيئًا');
        $this->assertSame(98, (int) $this->product->fresh()->quantity);
        $this->assertSame(1, Transaction::where('order_id', $order->id)->count());
        $this->assertSame(1, PointTransaction::where('customer_id', $this->customer->id)->count());
    }

    // ————— التذكرةُ نفسُها —————

    public function test_a_ticket_is_reused_on_reload_and_none_is_issued_to_a_shop_outsider(): void
    {
        $first = $this->ticketFor($this->ahmed);
        $again = $this->postJson(route('pos.till-ticket'))->assertOk()->json('ticket');

        $this->assertSame(1, DB::table('pos_till_tickets')->count(), 'إعادةُ الفتح لا تُصدر صفًّا جديدًا');
        $this->assertSame(TillTicket::open($first)['t'], TillTicket::open($again)['t']);
        $this->assertSame([
            'user' => $this->ahmed->id, 'cashier' => $this->ahmed->id, 'seesOthers' => false,
        ], $this->postJson(route('pos.till-ticket'))->json('viewer'));

        $this->assertTrue($this->actingAs($this->owner)->postJson(route('pos.till-ticket'))->json('viewer.seesOthers'), 'صاحبُ النشاط يرى بيعاتِ غيره');
    }

    public function test_logging_out_ends_the_sessions_ticket(): void
    {
        $this->ticketFor($this->ahmed);
        $this->post(route('logout'));

        $this->assertSame('logout', DB::table('pos_till_tickets')->where('cashier_id', $this->ahmed->id)->value('revoked_reason'));
    }

    // ————— ما باعه قبل أن تنتهي تذكرتُه يبقى باسمه، أيًّا كان ما أنهاها —————

    /**
     * ‏كلُّ ما يُلغي تذكرةَ أحمد — وما باعه قبله يبقى باسمه ولو أُرسل بعده.
     *
     * @return array<string, array{0: callable(self): void, 1: string}>
     */
    public static function endsAfterTheSale(): array
    {
        return [
            'التعطيل' => [fn (self $t) => $t->ahmed->update(['status' => 'معطل']), 'disabled'],
            'كلمة مرور جديدة' => [fn (self $t) => $t->ahmed->update(['password' => bcrypt('new-one')]), 'password'],
            'تغيّر الصلاحيّات' => [fn (self $t) => $t->ahmed->update(['permissions' => ['pos']]), 'permissions'],
            'تغيّر الدور' => [fn (self $t) => $t->ahmed->update(['role' => 'staff']), 'permissions'],
            'الخروج' => [fn (self $t) => $t->post(route('logout')), 'logout'],
        ];
    }

    #[DataProvider('endsAfterTheSale')]
    public function test_a_sale_rung_before_its_ticket_ended_stays_its_cashiers(callable $end, string $reason): void
    {
        $ticket = $this->ticketFor($this->ahmed);
        $soldAt = now()->getTimestampMs();

        $this->travel(5)->minutes();
        $end($this);
        $this->assertSame($reason, DB::table('pos_till_tickets')->where('cashier_id', $this->ahmed->id)->value('revoked_reason'));

        $this->replay($this->owner, 'q-before-'.$reason, $ticket, $soldAt)->assertOk();

        $order = $this->order('q-before-'.$reason);
        $this->assertSame($this->ahmed->id, (int) $order->user_id, 'ما باعه قبل أن تنتهي تذكرتُه باسمه');
        $this->assertSame(TillTicket::VERIFIED, $order->attribution);
        $this->assertSame($this->owner->id, (int) $order->sent_by_user_id, 'ومرسلُها صاحبُ النشاط، مكتوبًا وحده');
    }

    /** ‏وتبديلُ الكاشير: ما باعه الأوّلُ قبل التبديل باسمه، لا باسم من بُدّل إليه */
    public function test_a_sale_rung_before_the_cashier_was_switched_stays_the_first_cashiers(): void
    {
        $ticket = $this->ticketFor($this->owner);
        $soldAt = now()->getTimestampMs();

        $this->travel(5)->minutes();
        $this->post(route('pos.cashier.select'), ['employee_id' => $this->ahmed->id]);
        $this->assertSame('cashier_switch', DB::table('pos_till_tickets')->where('cashier_id', $this->owner->id)->value('revoked_reason'));

        $this->replay($this->salim, 'q-before-switch', $ticket, $soldAt)->assertOk();

        $order = $this->order('q-before-switch');
        $this->assertSame($this->owner->id, (int) $order->user_id);
        $this->assertSame(TillTicket::VERIFIED, $order->attribution);
        $this->assertSame($this->salim->id, (int) $order->sent_by_user_id);
    }

    // ————— والتذكرةُ تشهد على جهازها وحده —————

    public function test_a_sale_sent_from_the_device_it_was_rung_on_is_believed(): void
    {
        $this->onDevice($this->device('صندوق 1'));
        $ticket = $this->ticketFor($this->ahmed);
        $this->assertNotNull(DB::table('pos_till_tickets')->where('cashier_id', $this->ahmed->id)->value('pos_device_id'), 'التذكرةُ تسمّي جهازها');

        $this->replay($this->salim, 'q-same-device', $ticket)->assertOk();

        $this->assertSame($this->ahmed->id, (int) $this->order('q-same-device')->user_id);
        $this->assertSame(TillTicket::VERIFIED, $this->order('q-same-device')->attribution);
    }

    /**
     * ‏تذكرةُ أحمد حُملت إلى جهازٍ آخر (أو متصفّحٍ لم يُفعَّل): لا تشهد له هناك.
     * فالبيعةُ تُكتب بلا بائعٍ للمراجعة — لا باسم أحمد ولا باسم من أرسلها — ولا تضيع.
     */
    public function test_a_ticket_carried_to_another_device_testifies_to_nothing(): void
    {
        $this->onDevice($this->device('صندوق 1'));
        $ticket = $this->ticketFor($this->ahmed);
        $other = $this->device('صندوق 2');

        $this->onDevice($other);
        $this->replay($this->salim, 'q-other-device', $ticket)->assertOk();
        $this->onDevice(null);
        $this->replay($this->salim, 'q-no-device', $ticket)->assertOk();

        foreach (['q-other-device', 'q-no-device'] as $uuid) {
            $order = $this->order($uuid);
            $this->assertNull($order->user_id, $uuid.': لا تُنسب إلى صاحب التذكرة ولا إلى المرسل');
            $this->assertSame(TillTicket::UNVERIFIED, $order->attribution);
            $this->assertSame($this->salim->id, (int) $order->sent_by_user_id);
            $this->assertTrue(ActivityLog::where('subject_id', $order->id)->where('description', 'like', '%other_device%')->exists(), $uuid.': وتُكتب للمراجعة بسببها');
        }
        $this->assertSame(96, (int) $this->product->fresh()->quantity, 'ولا يضيع مالُها ولا مخزونُها');
    }

    // ————— والمرسلُ تحكمه صلاحيّاتُه هو —————

    /** ‏تذكرةُ أحمد الصحيحة لا تفتح الصندوقَ لمن لا يبيع: موظّفُ الطلبات وحدها لا يُرسل بها شيئًا */
    public function test_a_sender_who_may_not_sell_cannot_send_with_a_cashiers_ticket(): void
    {
        $clerk = $this->staff('موظف الطلبات', 'staff');
        $clerk->update(['permissions' => ['orders']]);
        $ticket = $this->ticketFor($this->ahmed);

        $this->replay($clerk, 'q-no-pos', $ticket)->assertForbidden();

        $this->assertSame(0, Order::where('client_uuid', 'q-no-pos')->count());
        $this->assertSame(100, (int) $this->product->fresh()->quantity);
        $this->assertSame(0, Transaction::count());
    }

    /** ‏وحسابُ متجرٍ آخر يُرسل بيعةَ هذا المتجر بتذكرته: لا تُكتب في أيٍّ منهما */
    public function test_an_account_of_another_shop_cannot_write_this_shops_sale(): void
    {
        $other = Business::create(['name' => 'متجر الجار', 'type' => 'عام', 'status' => 'نشط']);
        $otherBranch = Branch::create(['business_id' => $other->id, 'name' => 'الرئيسي']);
        $neighbour = $this->staff('الجار', 'admin', $other);
        $ticket = $this->ticketFor($this->ahmed);

        $this->defaultCookies = [];
        $this->withCredentials = false;
        $this->actingAs($neighbour->fresh());
        session(['current_branch' => $otherBranch->id]);
        $response = $this->postJson(route('pos.checkout'), [
            'items' => [['id' => $this->product->id, 'name' => 'وردة', 'qty' => 2]],
            'payment_method' => 'نقدي',
            'client_uuid' => 'q-neighbour-sends',
            'replay' => true,
            'queued_at' => now()->getTimestampMs(),
            'till_ticket' => $ticket,
        ]);

        $this->assertContains($response->status(), [403, 404, 422], 'يُرفض — فيبقى على جهازه (`outbox`) ولا يُكتب');
        $this->assertSame(0, Order::where('client_uuid', 'q-neighbour-sends')->count(), 'لا في متجره ولا في هذا');
        $this->assertSame(100, (int) $this->product->fresh()->quantity);
    }
}
