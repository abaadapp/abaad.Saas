<?php

namespace Tests\Feature;

use App\Http\Controllers\ActivityController;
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
use App\Support\Demo;
use App\Support\Ledger;
use App\Support\PosTerminal;
use App\Support\ReportData;
use App\Support\TillTicket;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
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

    /** ‏سطورُ مراجعة الطابور — من الجدول نفسِه، فلا يحجبها عن الاختبار من يقرأ (`ActivityLog::booted`) */
    private function reviewLines(): \Illuminate\Support\Collection
    {
        return DB::table('activity_logs')->where('subject_type', TillTicket::REVIEW_SUBJECT)->orderBy('id')->pluck('description');
    }

    /**
     * ‏رُدّت قبل أيّ كتابة (موجز المالك X): لا طلبَ ولا معاملةَ ولا قيدَ ولا مخزونَ ولا نقاط —
     * وسببُها ومفتاحُها في سجلّ المراجعة، والجهازُ يُبقيها (422: `outbox` — مردودةٌ للمراجعة).
     */
    private function assertRefusedBeforeAnyWrite($response, string $uuid, string $reason): void
    {
        $response->assertStatus(422)->assertJsonValidationErrors('till_ticket');
        $this->assertSame(0, Order::where('client_uuid', $uuid)->count(), $reason.': لا طلب');
        $this->assertSame(100, (int) $this->product->fresh()->quantity, $reason.': لا مخزون');
        $this->assertSame(0, Transaction::count(), $reason.': لا معاملة');
        $this->assertSame(0, DB::table('journal_entries')->count(), $reason.': لا قيد');
        $this->assertSame(0, PointTransaction::count(), $reason.': لا نقاط');
        $this->assertTrue($this->reviewLines()->contains(fn ($d) => str_contains($d, '('.$reason.')') && str_contains($d, $uuid)), $reason.': ويُقيَّد سببُه ومفتاحُها');
        $this->assertFalse($this->reviewLines()->contains(fn ($d) => str_contains($d, 'v1.')), 'ولا تذكرةَ في السجلّ');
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

    // ————— وما قرارُه لصاحب النشاط يُردّ قبل أيّ كتابة، ولا يضيع —————

    /**
     * ‏باعها أحمد قبل تعطيله، ثمّ عُطّل: أتُنسب إلى معطَّلٍ أم تنتظر؟ قرارٌ تجاريّ لم
     * يُتّخذ — فتُردّ افتراضًا وتبقى على الجهاز (موجز المالك X)، ولا يُكتب شيءٌ مشكوك.
     */
    public function test_a_sale_rung_before_its_cashier_was_disabled_waits_for_the_owner(): void
    {
        $ticket = $this->ticketFor($this->ahmed);
        $soldAt = now()->getTimestampMs();

        $this->travel(5)->minutes();
        $this->ahmed->update(['status' => 'معطل']);
        $this->assertNotNull(DB::table('pos_till_tickets')->where('cashier_id', $this->ahmed->id)->value('revoked_at'), 'التعطيلُ يُلغي تذكرته');

        $this->assertRefusedBeforeAnyWrite($this->replay($this->owner, 'q-before-disable', $ticket, $soldAt), 'q-before-disable', 'cashier_disabled');
    }

    /** ‏وبائعٌ نُقل إلى متجرٍ آخر بعد بيعته: لا يُسمّى هنا حسابٌ صار في غيره — تنتظر */
    public function test_a_sale_whose_cashier_left_the_shop_waits_for_the_owner(): void
    {
        $ticket = $this->ticketFor($this->ahmed);
        $soldAt = now()->getTimestampMs();
        $elsewhere = Business::create(['name' => 'متجرٌ آخر', 'type' => 'عام', 'status' => 'نشط']);

        $this->travel(5)->minutes();
        $this->ahmed->update(['business_id' => $elsewhere->id]);

        $this->assertRefusedBeforeAnyWrite($this->replay($this->owner, 'q-cashier-left', $ticket, $soldAt), 'q-cashier-left', 'cashier_gone');
    }

    /**
     * ‏وما يُتمّ بتذكرته بعد إلغائها — بأيّ سببٍ أُلغيت — لا يُشهد له، ولا يُكتب بلا
     * بائع: يُردّ ويبقى على الجهاز حتى يقرّر صاحبُ النشاط.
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
            'الخروج' => [fn (self $t) => $t->post(route('logout'))],
        ];
    }

    #[DataProvider('revocations')]
    public function test_a_sale_rung_after_the_ticket_was_revoked_waits_for_the_owner(callable $revoke): void
    {
        $ticket = $this->ticketFor($this->ahmed);
        $revoke($this);
        $this->travel(10)->minutes();

        $this->assertRefusedBeforeAnyWrite($this->replay($this->salim, 'q-after', $ticket, now()->getTimestampMs()), 'q-after', 'after_revoked');
    }

    public function test_switching_the_cashier_ends_the_previous_ticket(): void
    {
        $ticket = $this->ticketFor($this->owner);
        $this->post(route('pos.cashier.select'), ['employee_id' => $this->ahmed->id]);
        $this->assertSame('cashier_switch', DB::table('pos_till_tickets')->where('cashier_id', $this->owner->id)->value('revoked_reason'));
    }

    // ————— المشروعةُ التي تعذّر إثباتُ بائعها (الصنف أ): تُكتب مرّةً بلا بائع —————

    /** ‏كانت في طابور الجهاز قبل أن تبدأ التذاكرُ في المتجر: شاشتُها سبقتها */
    public function test_a_sale_queued_before_tickets_began_is_written_once_without_a_cashier_for_review(): void
    {
        $this->replay($this->salim, 'q-legacy', null)->assertOk();

        $order = $this->order('q-legacy');
        $this->assertNull($order->user_id, 'لا تُنسب إلى المرسل ولا تُخمَّن');
        $this->assertSame(TillTicket::UNVERIFIED, $order->attribution);
        $this->assertSame($this->salim->id, (int) $order->sent_by_user_id);
        $this->assertSame(98, (int) $this->product->fresh()->quantity, 'ولا يضيع مالُها ولا مخزونُها');
        $this->assertSame(1, Transaction::where('order_id', $order->id)->count());
        $this->assertTrue($this->reviewLines()->contains(fn ($d) => str_contains($d, '(no_ticket)') && str_contains($d, 'q-legacy')));
    }

    /** ‏وما بيع قبل أوّل تذكرةٍ بساعة الجهاز يبقى مشروعًا ولو وصل بعدها */
    public function test_a_sale_rung_before_the_first_ticket_and_sent_after_is_still_legacy(): void
    {
        $before = now()->getTimestampMs();
        $this->travel(10)->minutes();
        $this->ticketFor($this->ahmed);

        $this->replay($this->salim, 'q-old-device', null, $before)->assertOk();

        $this->assertSame(TillTicket::UNVERIFIED, $this->order('q-old-device')->attribution);
    }

    // ————— والمزوّرُ أو غيرُ المخوّل (الصنف ب): يُردّ قبل أيّ كتابة —————

    /** ‏بلا تذكرة بعد أن بدأت التذاكرُ في المتجر: نُزعت — ولا يُقبل مزوَّرٌ لأنّه بلا اسم */
    public function test_a_sale_without_a_ticket_after_tickets_began_is_refused(): void
    {
        $this->ticketFor($this->ahmed);
        $this->travel(10)->minutes();

        $this->assertRefusedBeforeAnyWrite($this->replay($this->salim, 'q-stripped', null), 'q-stripped', 'no_ticket');
    }

    public function test_a_forged_ticket_is_refused(): void
    {
        $ticket = $this->ticketFor($this->ahmed);
        [$v, $body, $sig] = explode('.', $ticket);
        $claims = json_decode(base64_decode(strtr($body, '-_', '+/')), true);
        $claims['c'] = $this->salim->id;
        $forged = $v.'.'.rtrim(strtr(base64_encode(json_encode($claims)), '+/', '-_'), '=').'.'.$sig;

        $this->assertRefusedBeforeAnyWrite($this->replay($this->salim, 'q-forged', $forged), 'q-forged', 'bad_signature');
    }

    /**
     * ‏وقتُ تسليم التذكرة (`srv`) لا يُحفظ في صفّها — منه يُصحَّح فرقُ الساعة.
     * فمن عدّله ليُقدّم بيعةً إلى ما قبل الإلغاء كسر التوقيع، فيُردّ.
     */
    public function test_a_ticket_whose_served_time_was_edited_is_refused(): void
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

        $this->assertRefusedBeforeAnyWrite(
            $this->replay($this->salim, 'q-edited-srv', $edited, $soldAfter, ['till_ticket_seen' => $soldAfter]),
            'q-edited-srv', 'bad_signature');
    }

    /** ‏قبل إصدار تذكرتها: إعادةُ تشغيلٍ خارج نافذتها (ب). وبعد عمرها: انقطاعٌ طويل — ينتظر صاحبَ النشاط */
    public function test_a_sale_dated_outside_its_ticket_is_refused(): void
    {
        $ticket = $this->ticketFor($this->ahmed);

        $this->assertRefusedBeforeAnyWrite($this->replay($this->salim, 'q-before', $ticket, now()->subHour()->getTimestampMs()), 'q-before', 'before_ticket');
        $this->assertRefusedBeforeAnyWrite(
            $this->replay($this->salim, 'q-late', $ticket, now()->addHours(TillTicket::LIFETIME_HOURS + 1)->getTimestampMs()),
            'q-late', 'expired');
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

    public function test_another_shops_ticket_is_refused_here(): void
    {
        $other = Business::create(['name' => 'متجر الجار', 'type' => 'عام', 'status' => 'نشط']);
        $otherBranch = Branch::create(['business_id' => $other->id, 'name' => 'الرئيسي']);
        $neighbour = $this->staff('الجار', 'admin', $other);
        $ticket = $this->ticketFor($neighbour, $otherBranch);

        $this->assertRefusedBeforeAnyWrite($this->replay($this->salim, 'q-neighbour', $ticket), 'q-neighbour', 'other_shop');
        $this->assertFalse($this->reviewLines()->contains(fn ($d) => str_contains($d, 'الجار')), 'ولا يُسمّى في سجلّ هذا المتجر حسابٌ من متجرٍ آخر');
    }

    public function test_a_sale_rung_on_another_branch_is_refused_here(): void
    {
        $second = Branch::create(['business_id' => $this->shop->id, 'name' => 'الثاني']);
        $ticket = $this->ticketFor($this->ahmed, $second);

        $this->assertRefusedBeforeAnyWrite($this->replay($this->salim, 'q-other-branch', $ticket), 'q-other-branch', 'other_branch');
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

    // ————— ما باعه قبل أن تنتهي تذكرتُه يبقى باسمه، وهو قائمٌ في المتجر —————

    /**
     * ‏ما يُلغي تذكرةَ أحمد وهو باقٍ موظّفًا نشطًا — وما باعه قبله يبقى باسمه ولو أُرسل بعده.
     * (والتعطيلُ والنقلُ قرارُهما لصاحب النشاط — أعلاه.)
     *
     * @return array<string, array{0: callable(self): void, 1: string}>
     */
    public static function endsAfterTheSale(): array
    {
        return [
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

    /** ‏تذكرةُ أحمد حُملت إلى جهازٍ آخر أو متصفّحٍ لم يُفعَّل: تُردّ قبل أيّ كتابة، وتبقى على الجهاز */
    public function test_a_ticket_carried_to_another_device_is_refused(): void
    {
        $this->onDevice($this->device('صندوق 1'));
        $ticket = $this->ticketFor($this->ahmed);
        $other = $this->device('صندوق 2');

        $this->onDevice($other);
        $this->assertRefusedBeforeAnyWrite($this->replay($this->salim, 'q-other-device', $ticket), 'q-other-device', 'other_device');
        $this->onDevice(null);
        $this->assertRefusedBeforeAnyWrite($this->replay($this->salim, 'q-no-device', $ticket), 'q-no-device', 'other_device');
    }

    // ————— والمرسلُ تحكمه صلاحيّاتُه هو —————

    /** ‏تذكرةُ أحمد الصحيحة لا تفتح الصندوقَ لمن لا يبيع: يُردّ (403) قبل أيّ كتابة، ويُقيَّد */
    public function test_a_sender_who_may_not_sell_cannot_send_with_a_cashiers_ticket(): void
    {
        $clerk = $this->staff('موظف الطلبات', 'staff');
        $clerk->update(['permissions' => ['orders']]);
        $ticket = $this->ticketFor($this->ahmed);

        $this->replay($clerk, 'q-no-pos', $ticket)->assertForbidden();

        $this->assertSame(0, Order::where('client_uuid', 'q-no-pos')->count());
        $this->assertSame(100, (int) $this->product->fresh()->quantity);
        $this->assertSame(0, Transaction::count());
        $this->assertTrue($this->reviewLines()->contains(fn ($d) => str_contains($d, '(sender_not_allowed)') && str_contains($d, 'q-no-pos')));
    }

    /** ‏وحسابُ متجرٍ آخر يُرسل بيعةَ هذا المتجر بتذكرته: يُردّ — لا يُكتب في أيٍّ منهما */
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
        $this->postJson(route('pos.checkout'), [
            'items' => [['id' => $this->product->id, 'name' => 'وردة', 'qty' => 2]],
            'payment_method' => 'نقدي',
            'client_uuid' => 'q-neighbour-sends',
            'replay' => true,
            'queued_at' => now()->getTimestampMs(),
            'till_ticket' => $ticket,
        ])->assertStatus(422)->assertJsonValidationErrors('till_ticket');

        $this->assertSame(0, Order::where('client_uuid', 'q-neighbour-sends')->count(), 'لا في متجره ولا في هذا');
        $this->assertSame(100, (int) $this->product->fresh()->quantity);
    }

    // ————— حالاتُ المراجعة يراها صاحبُ النشاط وحده —————

    /** ‏حالتان: بيعةٌ كُتبت بلا بائع أرسلها سالم، وأخرى رُدّت أرسلها صاحبُ النشاط نفسُه */
    private function twoReviewCases(): void
    {
        $this->replay($this->salim, 'q-seen-legacy', null)->assertOk();
        $this->ticketFor($this->ahmed);
        $this->travel(10)->minutes();
        $this->replay($this->owner, 'q-seen-refused', null)->assertStatus(422);
    }

    /** @return array{0: bool, 1: bool} أيرى الحالتين — في كلّ قارئٍ لسجلّ النشاط */
    private function seesReviewCases(User $viewer): array
    {
        $this->actingAs($viewer->fresh());
        session(['current_branch' => $this->branch->id]);
        $texts = collect(ActivityController::adminData(Request::create('/admin/activity'))['logs'])->pluck('description')
            ->merge(collect(ReportData::activity($this->shop->id, [])['rows'])->pluck('description'))
            ->merge(collect(Demo::activities(50))->pluck('text'))
            ->merge(collect(Demo::userActivities($this->salim->id, 50))->pluck('text'))
            ->merge(collect(Demo::userActivities($this->owner->id, 50))->pluck('text'));

        return [
            $texts->contains(fn ($t) => str_contains((string) $t, 'q-seen-legacy')),
            $texts->contains(fn ($t) => str_contains((string) $t, 'q-seen-refused')),
        ];
    }

    public function test_review_cases_are_seen_by_the_owner_alone_in_every_reader_of_the_log(): void
    {
        $this->twoReviewCases();
        $manager = $this->staff('المدير', 'manager');
        $keeper = $this->staff('أمين السجلّ', 'staff');
        $keeper->update(['permissions' => ['dashboard', 'settings', 'reports', 'employees', 'activity']]);

        $this->assertSame([true, true], $this->seesReviewCases($this->owner), 'صاحبُ النشاط يراهما — ولو كان هو مرسلَ إحداهما');
        // ‏وفي شاشة «سجلّ النشاط» نفسِها — وهي تُسقط أفعالَ صاحب النشاط عادةً، إلّا هذه
        $screen = collect(ActivityController::adminData(Request::create('/admin/activity'))['logs'])->pluck('description');
        $this->assertTrue($screen->contains(fn ($t) => str_contains((string) $t, 'q-seen-refused')), 'ما أرسله صاحبُ النشاط بنفسه يراه في الشاشة');
        $this->assertTrue($screen->contains(fn ($t) => str_contains((string) $t, 'q-seen-legacy')));
        $this->assertSame([false, false], $this->seesReviewCases($manager), 'مديرُ الفرع لا يكسب رؤيةً لم تكن له');
        $this->assertSame([false, false], $this->seesReviewCases($keeper), 'ولا من مُنح السجلَّ والتقارير');
        $this->assertSame([false, false], $this->seesReviewCases($this->salim), 'ولا مرسلُها');
    }

    // ————— ومعالجتُها اللاحقة أثرٌ في السجلّ لا قيدٌ ثانٍ —————

    public function test_handling_a_review_case_later_is_logged_and_writes_no_second_entry(): void
    {
        $this->replay($this->salim, 'q-handled', null)->assertOk();
        $written = [Order::count(), Transaction::count(), DB::table('journal_entries')->count(), PointTransaction::count(), (int) $this->product->fresh()->quantity];

        // ‏صاحبُ النشاط يعيد إرسالها من الجهاز: لا يُكتب شيء، ويُقيَّد
        $this->replay($this->owner, 'q-handled', null)->assertOk()->assertJson(['duplicate' => true]);
        $this->assertSame($written, [Order::count(), Transaction::count(), DB::table('journal_entries')->count(), PointTransaction::count(), (int) $this->product->fresh()->quantity]);
        $this->assertSame(1, $this->reviewLines()->filter(fn ($d) => str_contains($d, 'أُعيد إرسال') && str_contains($d, 'q-handled'))->count());

        // ‏ومردودةٌ تُعاد مرّتين: تُردّ مرّتين وتُقيَّد مرّتين، ولا تُكتب
        $this->ticketFor($this->ahmed);
        $this->travel(10)->minutes();
        $this->replay($this->salim, 'q-refused-twice', null)->assertStatus(422);
        $this->replay($this->owner, 'q-refused-twice', null)->assertStatus(422);
        $this->assertSame(0, Order::where('client_uuid', 'q-refused-twice')->count());
        $this->assertSame($written, [Order::count(), Transaction::count(), DB::table('journal_entries')->count(), PointTransaction::count(), (int) $this->product->fresh()->quantity]);
        $this->assertSame(2, $this->reviewLines()->filter(fn ($d) => str_contains($d, '(no_ticket)') && str_contains($d, 'q-refused-twice'))->count());
    }

    // ————— وأثرُ بيعةٍ بلا بائع: في المبيعات والصندوق، ولا لموظّف —————

    /**
     * ‏بيعتان بعشرين: واحدةٌ مُثبَتةٌ لأحمد، وأخرى كانت في الطابور قبل التذاكر فكُتبت بلا بائع.
     * وعلى main كانت الثانيةُ تُكتب باسم مرسلها (سالم) فتُحسب له.
     */
    public function test_an_unattributed_sale_counts_in_the_sales_and_the_till_but_for_no_employee(): void
    {
        $this->replay($this->salim, 'q-nobody', null)->assertOk();
        $ticket = $this->ticketFor($this->ahmed);
        $this->replay($this->salim, 'q-ahmeds', $ticket)->assertOk();

        $this->actingAs($this->owner->fresh());
        session(['current_branch' => $this->branch->id]);

        // ‏تقريرُ الموظّفين: لأحمد بيعتُه، ولسالم — مرسلِ الأخرى — لا شيء، ولا لأحد
        $staff = ReportData::staff($this->shop->id, []);
        $byName = collect($staff['rows'])->keyBy('name');
        $this->assertSame(20.0, (float) $byName['أحمد']['sales']);
        $this->assertSame(0.0, (float) $byName['سالم']['sales'], 'مرسلُها لا يُنسب إليه');
        $this->assertSame(20.0, (float) $staff['summary']['total'], 'مجموعُ الموظّفين بلا البيعة المجهولة');

        // ‏والمبيعاتُ بطرق الدفع: البيعتان
        $this->assertSame(40.0, (float) ReportData::payments($this->shop->id, [])['summary']['total']);

        // ‏والصندوقُ اليوم (مدفوعات الفرع): البيعتان، والمجهولةُ بلافتتها
        $till = collect(Demo::receipts(limit: 500, today: true));
        $this->assertSame(40.0, (float) $till->sum('total'));
        $this->assertStringContainsString('غير معروف', (string) $till->firstWhere('number', $this->order('q-nobody')->number)['employee']);

        // ‏والعمولات: لا عمولةَ موظّفٍ في النظام (رُفع `commission_rate` — `EmployeeController`)، فلا تُحسب لأحد
        $this->assertSame(['id', 'name', 'role', 'branch', 'status', 'sales', 'orders'], array_keys(Demo::staffPerformance('month', $this->shop->id)[0]));
    }
}
