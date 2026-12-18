<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\CustomAlert;
use App\Models\DismissedNotification;
use App\Models\JobTitle;
use App\Models\Product;
use App\Models\User;
use App\Support\Demo;
use App\Support\LiveStamp;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * الجرسُ يُبنى مرّةً لصفحاتٍ كثيرة — ويُبنى من جديد حين يتبدّل شيء.
 *
 * تغذيتُه عشراتُ الاستعلامات، وكانت تُبنى مع كلّ صفحةٍ يفتحها كلُّ مستخدم.
 * فتُحفظ عشرين ثانية (`Demo::BELL_SECONDS`) بمفتاحٍ يحمل ما تتبدّل به. والحارسُ
 * على الجهتين: أنّ الصفحةَ التالية لا تعيد البناء، وأنّ كلَّ ما يغيّر الجرسَ
 * يُرى في الصفحة التالية لا بعد عشرين ثانية.
 */
class TheBellIsBuiltOnceForManyPagesAndAgainWhenSomethingChangesTest extends TestCase
{
    use RefreshDatabase;

    /** المحفوظُ يكلّف: الختمَ، وما أخفاه المستخدم، وحالاتِه، والمحفوظَ نفسَه — لا عشراتٍ */
    private const KEPT_AT_MOST = 6;

    private Business $shop;

    private User $owner;

    private Product $rare;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-01 10:00:00');
        config(['cache.default' => 'database']);

        $this->shop = Business::create(['name' => 'متجر الجرس', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        JobTitle::create(['business_id' => $this->shop->id, 'name' => 'كاشير', 'role' => 'cashier']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@bell.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->rare = Product::create([
            'business_id' => $this->shop->id, 'name' => 'صنف نادر', 'price' => 5, 'cost' => 2, 'quantity' => 1, 'alert_qty' => 10,
        ]);

        $this->actingAs($this->owner);
        $this->requestEnded();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_the_next_page_reads_the_bell_it_was_just_given(): void
    {
        $first = [];
        $built = $this->queries(function () use (&$first) {
            $first = Demo::notificationFeed();
        });

        $kept = $this->queries(fn () => Demo::notificationFeed());

        $this->assertContains($this->key(), array_column($first['items'], 'key'));
        $this->assertGreaterThan(self::KEPT_AT_MOST, $built, 'البناءُ نفسُه صار رخيصًا — الحارسُ لا يقيس شيئًا');
        $this->assertLessThanOrEqual(self::KEPT_AT_MOST, $kept);
        $this->assertSame($first, Demo::notificationFeed());
    }

    public function test_a_write_in_the_shop_is_in_the_bell_of_the_very_next_page(): void
    {
        Demo::notificationFeed();

        // طلبٌ آخر باع أو ورّد: كتب، وانتهى فحرّك ختمَ المتجر
        $this->rare->forceFill(['quantity' => 50])->save();
        $this->requestEnded();

        $this->assertNotContains($this->key(), $this->activeKeys());
    }

    public function test_a_request_that_wrote_never_reads_or_keeps_a_bell_from_before_its_write(): void
    {
        Demo::notificationFeed();

        $this->rare->forceFill(['quantity' => 50])->save();   // والختمُ لم يُكتب بعد: الطلبُ ما زال جاريًا

        $this->assertNotContains($this->key(), $this->activeKeys());

        // ولم يُحفظ ما بُني في أثنائه بالختم القديم: صنفٌ يعود ناقصًا في الطلب نفسه يُرى
        $this->rare->forceFill(['quantity' => 1])->save();
        $this->assertContains($this->key(), $this->activeKeys());
    }

    public function test_what_the_user_hides_is_gone_from_the_very_next_page(): void
    {
        $key = $this->reminder();
        $this->assertContains($key, $this->activeKeys());

        $this->postJson(route('admin.notifications.dismiss'), ['key' => $key])->assertOk();
        $this->requestEnded(false);

        $this->assertNotContains($key, $this->activeKeys());
    }

    public function test_a_hidden_key_alone_changes_the_bell_with_no_state_and_no_shop_write(): void
    {
        $this->assertContains($this->key(), $this->activeKeys());

        // صفُّ الإخفاء وحدَه — جدولٌ لا يحرّك ختمَ المتجر ولا يكتب حالة
        DismissedNotification::create(['user_id' => $this->owner->id, 'notif_key' => $this->key()]);
        $this->requestEnded(false);

        $this->assertNotContains($this->key(), $this->activeKeys());
    }

    public function test_what_the_user_marks_done_and_takes_back_shows_at_once_each_time(): void
    {
        $key = $this->reminder();
        $this->assertContains($key, $this->activeKeys());

        // «تم» ثمّ «تراجع» في الثانية نفسها: المفتاحُ يحمل الحالةَ بمحتواها لا بوقتها
        $this->postJson(route('admin.notifications.done'), ['key' => $key])->assertOk();
        $this->requestEnded(false);
        $this->assertNotContains($key, $this->activeKeys());

        $this->postJson(route('admin.notifications.reopen'), ['key' => $key])->assertOk();
        $this->requestEnded(false);
        $this->assertContains($key, $this->activeKeys());
    }

    public function test_one_users_bell_is_never_handed_to_another(): void
    {
        $cashier = User::create([
            'business_id' => $this->shop->id, 'name' => 'كاشير', 'email' => 'cashier@bell.om',
            'password' => bcrypt('x'), 'role' => 'cashier', 'status' => 'نشط', 'permissions' => ['pos'],
        ]);
        $this->requestEnded();

        $this->assertContains($this->key(), $this->activeKeys());

        $this->actingAs($cashier);
        $this->assertNotContains($this->key(), $this->activeKeys(), 'من لا يفتح المخزون قرأ جرسَ من يفتحه');
    }

    public function test_one_shops_bell_is_never_handed_to_another(): void
    {
        $other = Business::create(['name' => 'متجرٌ آخر', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $other->id, 'name' => 'الرئيسي']);
        $stranger = User::create([
            'business_id' => $other->id, 'name' => 'غريب', 'email' => 'owner@other.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->requestEnded();

        $this->assertContains($this->key(), $this->activeKeys());

        $this->actingAs($stranger);
        $this->assertNotContains($this->key(), $this->activeKeys());
    }

    public function test_the_bell_is_built_again_after_twenty_seconds_whatever_happened(): void
    {
        Demo::notificationFeed();

        // كتابةٌ لم تحرّك الختم (كما يكتب مصدرٌ من جدولٍ ساكت): تُرى بعد المهلة لا قبلها
        DB::table('products')->where('id', $this->rare->id)->update(['quantity' => 50]);
        $this->requestEnded(false);

        Carbon::setTestNow(now()->addSeconds(Demo::BELL_SECONDS - 1));
        $this->assertContains($this->key(), $this->activeKeys());

        Carbon::setTestNow(now()->addSeconds(2));
        $this->assertNotContains($this->key(), $this->activeKeys());
    }

    /* ============================== أدوات ============================== */

    private function key(): string
    {
        return 'low-'.$this->rare->id;
    }

    /** تذكيرٌ يدويّ حلّ موعدُه — يُخفى ويُنجَز بيد صاحبه، ويُحفظ الجرسُ بعد زرعه */
    private function reminder(): string
    {
        $alert = CustomAlert::create([
            'business_id' => $this->shop->id, 'created_by' => $this->owner->id, 'active' => true,
            'type' => 'reminder', 'message' => 'اتّصل بالمورّد', 'section' => 'inventory',
            'due_at' => now()->subDay(), 'color' => 'warning',
        ]);
        $this->requestEnded();

        return 'custom-'.$alert->id;
    }

    /** @return list<string> */
    private function activeKeys(): array
    {
        return array_column(Demo::notificationFeed()['items'], 'key');
    }

    /** نهايةُ طلب: يُكتب الختمُ إن كُتب شيء — أو يُنسى ما عُلِّم بلا كتابته */
    private function requestEnded(bool $stamp = true): void
    {
        $stamp ? LiveStamp::flush() : LiveStamp::reset();
    }

    private function queries(callable $work): int
    {
        DB::flushQueryLog();
        DB::enableQueryLog();

        try {
            $work();

            return count(DB::getQueryLog());
        } finally {
            DB::disableQueryLog();
        }
    }
}
