<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\User;
use App\Support\Permissions;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * لا يبقى متجرٌ بلا صاحب نشاطٍ يعمل.
 *
 * صاحبان يعطّل كلٌّ منهما الآخرَ في اللحظة نفسها كانا يخرجان معًا، ولا بابَ في لوحة التاجر يعيدهما. والترتيبُ هنا
 * يُصنع في عمليّةٍ واحدة: يُعطَّل الفاعلُ بعد أن اجتاز طلبُه الحارسَ وقرأ هدفَه. وسباقُ العمليّتين الحقيقيّتين
 * على PostgreSQL في `TwoOwnersDisablingEachOtherAtOnceLeaveOneTest`.
 */
class TheShopKeepsAtLeastOneActiveOwnerTest extends TestCase
{
    use RefreshDatabase;

    private const REFUSAL = 'لا يبقى المتجر بلا صاحب نشاطٍ يعمل — هذا آخرهم. فعّل صاحبًا آخر أوّلًا.';

    private Business $shop;

    private int $seq = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        $this->withoutVite();
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
    }

    private function owner(array $more = []): User
    {
        $n = ++$this->seq;

        return User::create($more + ['business_id' => $this->shop->id, 'name' => "صاحب {$n}", 'email' => "o{$n}@abaadapp.om", 'password' => 'x', 'role' => 'admin', 'status' => 'نشط', 'job_title' => 'مدير نشاط']);
    }

    private function working(): int
    {
        return User::where('business_id', $this->shop->id)->where('status', 'نشط')->get()->filter(fn (User $u) => Permissions::isOwner($u))->count();
    }

    /** يُعطَّل الفاعلُ حين يقرأ طلبُه الهدفَ — أي بعد الحارس وقبل الكتابة */
    private function actorIsDisabledMidway(User $actor, User $target): void
    {
        $done = false;
        DB::listen(function (QueryExecuted $q) use (&$done, $actor, $target) {
            if ($done || ! str_starts_with($q->sql, 'select * from "users"') || ! in_array($target->id, array_map('intval', $q->bindings), true)) {
                return;
            }
            $done = true;
            DB::table('users')->where('id', $actor->id)->update(['status' => 'معطل']);
        });
    }

    /** @return array<string, array{0: string}> */
    public static function doors(): array
    {
        return ['زرّ التعطيل' => ['toggle'], 'الحال من البطاقة' => ['status'], 'صلاحيّاتٌ يدويّة لشريكه' => ['permissions']];
    }

    private function send(string $door, User $actor, User $target)
    {
        $this->actingAs($actor);
        if ($door === 'toggle') {
            return $this->post(route('admin.employees.toggle', $target->id));
        }

        return $this->from('/x')->put(route('admin.employees.update', $target->id), ['name' => $target->name, 'job_title' => $target->job_title]
            + ($door === 'status' ? ['status' => '0'] : $this->manual($target)));
    }

    /** والتبديلُ إلى «خصّص» لا يُحفظ إلّا بتأكيده — كما ترسله الشاشة */
    private function manual(User $target): array
    {
        $plan = Permissions::permissionsPlan($target, 'admin', true, ['dashboard']);

        return ['manual_permissions' => '1', 'permissions' => ['dashboard'], 'permissions_change_confirmed' => '1', 'permissions_change_fingerprint' => $plan['fingerprint']];
    }

    #[DataProvider('doors')]
    public function test_the_last_one_standing_is_not_taken_away(string $door): void
    {
        [$a, $b] = [$this->owner(), $this->owner()];
        $this->actorIsDisabledMidway($a, $b);

        $response = $this->send($door, $a, $b);

        $door === 'toggle'
            ? $response->assertSessionHas('toast', ['msg' => self::REFUSAL, 'type' => 'danger'])
            : $response->assertRedirect('/x')->assertSessionHasErrors([$door => self::REFUSAL]);
        $this->assertSame('معطل', $a->fresh()->status, 'لم يقع الترتيبُ المقصود');
        $this->assertSame(1, $this->working());
        $this->assertNull($b->fresh()->permissions);
        $this->assertSame(0, ActivityLog::where('subject_id', $b->id)->count());
    }

    #[DataProvider('doors')]
    public function test_with_another_owner_working_the_same_request_passes(string $door): void
    {
        [$a, $b] = [$this->owner(), $this->owner()];
        $this->owner();
        $this->actorIsDisabledMidway($a, $b);

        $this->send($door, $a, $b)->assertSessionHasNoErrors();

        $this->assertSame(1, $this->working());
        $this->assertFalse($b->fresh()->status === 'نشط' && Permissions::isOwner($b->fresh()));
    }

    /** ومن له دورُ `admin` بصلاحيّاتٍ يدويّة ليس صاحبًا: لا يُعدّ باقيًا، ولا يمنع تعطيلَه أحد */
    public function test_a_restricted_admin_is_not_counted_as_an_owner(): void
    {
        [$a, $b] = [$this->owner(), $this->owner()];
        $restricted = $this->owner(['permissions' => ['dashboard', 'employees']]);

        $this->actingAs($a)->post(route('admin.employees.toggle', $restricted->id))->assertSessionHas('toast', fn ($t) => $t['type'] === 'warning');
        $this->assertSame('معطل', $restricted->fresh()->status);
        $this->actingAs($a)->post(route('admin.employees.toggle', $restricted->id));
        $this->assertSame('نشط', $restricted->fresh()->status);

        $this->actorIsDisabledMidway($a, $b);
        $this->actingAs($a->fresh())->post(route('admin.employees.toggle', $b->id))->assertSessionHas('toast', ['msg' => self::REFUSAL, 'type' => 'danger']);
        $this->assertSame(1, $this->working());
    }

    /** متجرٌ آخرُ فيه صاحبٌ يعمل لا يُحسب لهذا */
    public function test_the_neighbours_owner_does_not_count(): void
    {
        [$a, $b] = [$this->owner(), $this->owner()];
        $this->owner(['business_id' => Business::create(['name' => 'الجار', 'type' => 'عام', 'status' => 'نشط'])->id]);
        $this->actorIsDisabledMidway($a, $b);

        $this->send('toggle', $a, $b)->assertSessionHas('toast', ['msg' => self::REFUSAL, 'type' => 'danger']);
        $this->assertSame(1, $this->working());
    }

    public function test_the_refusal_is_said_in_english_too(): void
    {
        [$a, $b] = [$this->owner(['locale' => 'en']), $this->owner()];
        $this->actorIsDisabledMidway($a, $b);

        $this->send('toggle', $a, $b)->assertSessionHas('toast', fn ($t) => str_starts_with($t['msg'], 'The shop must keep at least one active owner'));
    }
}
