<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\Permissions;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use LogicException;
use Tests\TestCase;

/**
 * السياساتُ المحاسبيّة الجديدة مطفأةٌ لكلّ متجرٍ حتى يشغّلها صاحبُه (`AccountingPolicies`) — الموجز T.
 *
 * ═══ ما يُحرس ═══
 *
 *   - كلُّ متجرٍ قائمٍ أو جديدٍ مطفأ، ولا يكتب صفَّها غيرُ بابها.
 *   - «مشغّلةٌ منذ» لحظةٌ كاملةٌ وحدها — وما سواها مطفأ.
 *   - التشغيلُ والإطفاءُ لصاحب النشاط أو لمن مُنح الفعلَ باسمه، بتأكيدٍ يسأله الخادم،
 *     ويُقيَّد بمن ومتى وكان ماذا وصار ماذا. والفعلُ لا يُورَث ولا يُغيَّر به دور.
 *   - متجرٌ لا يبلغ متجرًا، ومفتاحٌ لا يشغّل مفتاحًا، والمنصّةُ تُطفئ ولا تشغّل.
 */
class AnAccountingPolicyIsOffUntilTheOwnerTurnsItOnTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();

        // سجلٌّ بديلٌ تُتاح فيه ثلاثٌ — والرابعةُ كما تُشحن كلُّ سياسة: غيرُ متاحة
        AccountingPolicies::fake([
            'alpha' => ['label' => 'سياسة ألف', 'warning' => 'تحذير ألف', 'available' => true],
            'beta' => ['label' => 'سياسة باء', 'warning' => 'تحذير باء', 'available' => true, 'depends_on' => ['alpha']],
            'gamma' => ['label' => 'سياسة جيم', 'warning' => 'تحذير جيم', 'available' => true, 'kill' => 'legacy_gamma_switch'],
            'delta' => ['label' => 'سياسة دال', 'warning' => 'تحذير دال', 'available' => false],
        ]);
        [$this->shop, $this->owner] = $this->shopWith('متجر السياسات');
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        AccountingPolicies::fake(null);
        parent::tearDown();
    }

    /** @return array{0: Business, 1: User} */
    private function shopWith(string $name): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);

        return [$shop, $this->staff($shop, 'admin')];
    }

    private function staff(Business $shop, string $role, ?array $permissions = null, ?string $known = null): User
    {
        $user = User::create([
            'business_id' => $shop->id, 'name' => 'موظّف '.(++$this->n), 'email' => 'policy-'.$this->n.'@abaadapp.om',
            'password' => bcrypt('x'), 'role' => $role, 'status' => 'نشط', 'permissions' => $permissions,
        ]);
        $user->forceFill(['permissions_known' => $known])->save();

        return $user->fresh();
    }

    private function toggle(string $key, bool $on, mixed $confirm = true)
    {
        return $this->post(route('admin.settings.accountingPolicies.update'), array_filter(
            ['key' => $key, 'enabled' => $on ? '1' : '0', 'confirm' => $confirm],
            fn ($v) => $v !== null,
        ));
    }

    /** صفوفُ السياسات في القاعدة — كما هي */
    private function rows(): array
    {
        return DB::table('settings')->where('key', 'like', 'accounting_policy%')->orderBy('id')->get(['business_id', 'key', 'value'])
            ->map(fn ($r) => (array) $r)->all();
    }

    /* ═══ ١ · مطفأةٌ ما لم تُشغَّل ═══ */

    public function test_every_shop_old_or_new_is_off_and_nothing_but_the_door_writes_a_policy_row(): void
    {
        [$fresh] = $this->shopWith('متجر جديد');

        foreach ([$this->shop, $fresh] as $shop) {
            foreach (['alpha', 'beta', 'gamma'] as $key) {
                $this->assertFalse(AccountingPolicies::on($shop->id, $key), $key);
                $this->assertNull(AccountingPolicies::since($shop->id, $key));
            }
            $this->assertSame(['alpha' => null, 'beta' => null, 'gamma' => null], AccountingPolicies::snapshot($shop->id, ['alpha', 'beta', 'gamma']));
        }
        $this->assertSame([], $this->rows(), 'كتب إنشاءُ المتجر صفَّ سياسة');

        // ولا يكتب صفَّها أو يقرؤه غيرُ بابها: لا هجرة ولا بذرة ولا إنشاءُ متجر ولا شاشة
        $offenders = [];
        foreach (['app', 'database', 'routes', 'config', 'resources/js'] as $dir) {
            foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(base_path($dir), \FilesystemIterator::SKIP_DOTS)) as $file) {
                $path = $file->getPathname();
                if ($path === app_path('Support/AccountingPolicies.php') || ! preg_match('/\.(php|tsx?)$/', $path)) {
                    continue;
                }
                if (preg_match('/accounting_policy(_kill)?\./', (string) file_get_contents($path))) {
                    $offenders[] = str_replace(base_path().'/', '', $path);
                }
            }
        }
        $this->assertSame([], $offenders, 'كودٌ يقرأ صفَّ سياسةٍ أو يكتبه من غير بابها');
    }

    public function test_only_a_whole_moment_reads_as_on_and_anything_else_is_off(): void
    {
        foreach ([null, '', '1', 'yes', 'true', 'on', '2026-13-40T10:00:00+04:00', '2026-11-29 10:00:00', '2026-11-29T10:00:00'] as $value) {
            DB::table('settings')->where('key', 'like', 'accounting_policy%')->delete();
            DB::table('settings')->insert(['business_id' => $this->shop->id, 'key' => AccountingPolicies::PREFIX.'alpha', 'value' => $value, 'created_at' => now(), 'updated_at' => now()]);
            $this->assertFalse(AccountingPolicies::on($this->shop->id, 'alpha'), 'قُرئ «'.var_export($value, true).'» مشغّلًا');
        }

        DB::table('settings')->where('key', 'like', 'accounting_policy%')->update(['value' => '2026-11-29T10:00:00+04:00']);
        $this->assertTrue(AccountingPolicies::on($this->shop->id, 'alpha'));
        $this->assertTrue(Carbon::parse('2026-11-29T10:00:00+04:00')->equalTo(AccountingPolicies::since($this->shop->id, 'alpha')));
    }

    /* ═══ ٢ · التبديلُ بالتأكيد، ويُقيَّد ═══ */

    public function test_the_owner_turns_a_policy_on_and_off_with_a_confirm_and_each_change_is_logged_once(): void
    {
        Carbon::setTestNow('2026-11-29 15:40:07');
        $this->toggle('alpha', true)->assertSessionHasNoErrors()->assertRedirect();
        $since = AccountingPolicies::since($this->shop->id, 'alpha');
        $this->assertTrue(now()->equalTo($since), 'اللحظةُ غيرُ لحظة التشغيل');

        $on = ActivityLog::where('business_id', $this->shop->id)->where('description', 'like', '%(alpha)%')->sole();
        $this->assertSame([(int) $this->owner->id, $this->owner->name, Setting::class], [(int) $on->user_id, $on->user_name, $on->subject_type]);
        $this->assertStringContainsString('كانت مطفأة', $on->description);
        $this->assertStringContainsString('مشغّلة منذ '.$since->format('Y-m-d\TH:i:sP'), $on->description);

        // ونفسُ الحال ثانيةً لا يُكتب ولا يُقيَّد
        $this->toggle('alpha', true)->assertSessionHasNoErrors();
        $this->assertSame(1, ActivityLog::where('description', 'like', '%(alpha)%')->count());
        $this->assertTrue($since->equalTo(AccountingPolicies::since($this->shop->id, 'alpha')), 'تحرّكت لحظةُ التشغيل');

        Carbon::setTestNow('2026-11-30 09:00:00');
        $this->toggle('alpha', false)->assertSessionHasNoErrors();
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'alpha'));
        $off = ActivityLog::where('description', 'like', '%(alpha)%')->orderByDesc('id')->first();
        $this->assertStringContainsString('كانت مشغّلة منذ '.$since->format('Y-m-d\TH:i:sP'), $off->description);
        $this->assertStringContainsString('وصارت مطفأة', $off->description);
        $this->assertSame(2, ActivityLog::where('description', 'like', '%(alpha)%')->count());
        $this->assertNull(DB::table('settings')->where('key', AccountingPolicies::PREFIX.'alpha')->value('value'));
        Carbon::setTestNow();
    }

    public function test_without_a_confirm_nothing_changes_even_from_a_hand_written_request(): void
    {
        foreach ([null, '0', 'no', ''] as $confirm) {
            $this->toggle('alpha', true, $confirm)->assertSessionHasErrors('confirm');
        }
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'alpha'));
        $this->assertSame([], $this->rows());
        $this->assertSame(0, ActivityLog::where('description', 'like', '%(alpha)%')->count());

        // والخدمةُ تسأله كذلك — لا البابُ وحده
        $this->expectException(ValidationException::class);
        AccountingPolicies::set($this->shop->id, 'alpha', true, $this->owner, false);
    }

    /* ═══ ٣ · لمن ═══ */

    public function test_staff_without_the_action_are_refused_even_by_a_forged_request_and_a_named_grant_opens_it(): void
    {
        $every = [...Permissions::SECTIONS];
        $refused = [
            $this->staff($this->shop, 'manager'),
            $this->staff($this->shop, 'accountant', $every),                                    // قائمةٌ قبل النسخة بكلّ الأقسام
            $this->staff($this->shop, 'accountant', $every, Permissions::ACTIONS_VERSION),      // وبعدها
            $this->staff($this->shop, 'sales', [...$every, Permissions::BOOKS_CLOSE, Permissions::BUSINESS_EXPORT]),
        ];
        foreach ($refused as $user) {
            $this->assertFalse($user->may(Permissions::ACCOUNTING_POLICY_TOGGLE), $user->role);
            $this->actingAs($user)->toggle('alpha', true)->assertForbidden();
        }
        $this->assertSame([], $this->rows());

        // ومحاسبٌ مُنحه باسمه يشغّل — ويُكتب اسمُه
        $named = $this->staff($this->shop, 'accountant', ['settings', Permissions::ACCOUNTING_POLICY_TOGGLE], Permissions::ACTIONS_VERSION);
        $this->actingAs($named)->toggle('alpha', true)->assertSessionHasNoErrors();
        $this->assertTrue(AccountingPolicies::on($this->shop->id, 'alpha'));
        $this->assertSame($named->name, ActivityLog::where('description', 'like', '%(alpha)%')->sole()->user_name);
    }

    public function test_the_action_belongs_to_the_owner_alone_is_never_inherited_and_changes_no_role(): void
    {
        $this->assertArrayNotHasKey(Permissions::ACCOUNTING_POLICY_TOGGLE, Permissions::INHERITED_FROM_SECTIONS);
        $this->assertNotContains(Permissions::ACCOUNTING_POLICY_TOGGLE, array_merge(...array_values(Permissions::LEGACY_SECTION_ACTIONS)));
        $this->assertSame(['admin'], Permissions::ACTION_ROLES[Permissions::ACCOUNTING_POLICY_TOGGLE]);

        foreach (array_keys(Permissions::MAP) as $role) {
            $this->assertSame($role === 'admin', $this->staff($this->shop, $role)->may(Permissions::ACCOUNTING_POLICY_TOGGLE), $role);
        }
    }

    public function test_the_owner_is_an_admin_without_a_hand_picked_list_and_a_list_holds_it_only_by_name(): void
    {
        // صاحبُ النشاط = دورُ «admin» بلا قائمةٍ يدويّة (`Permissions::isOwner`) — والتعريفُ نفسُه لتنزيل النسخة
        $this->assertTrue(Permissions::isOwner($this->owner));
        $this->assertTrue($this->owner->may(Permissions::ACCOUNTING_POLICY_TOGGLE));

        $listed = $this->staff($this->shop, 'admin', [...Permissions::SECTIONS], Permissions::ACTIONS_VERSION);
        $this->assertFalse(Permissions::isOwner($listed));
        $this->assertFalse($listed->may(Permissions::ACCOUNTING_POLICY_TOGGLE), 'مديرٌ بقائمةٍ يدويّة ملك الفعلَ بدوره');
        $this->actingAs($listed)->toggle('alpha', true)->assertForbidden();

        $named = $this->staff($this->shop, 'admin', [...Permissions::SECTIONS, Permissions::ACCOUNTING_POLICY_TOGGLE], Permissions::ACTIONS_VERSION);
        $this->assertTrue($named->may(Permissions::ACCOUNTING_POLICY_TOGGLE), 'سُمّي الفعلُ في قائمته فلم يُفتح');

        foreach ([null, [...Permissions::SECTIONS]] as $list) {
            $this->assertFalse($this->staff($this->shop, 'manager', $list)->may(Permissions::ACCOUNTING_POLICY_TOGGLE), 'مديرُ فرعٍ ملك الفعل');
        }
    }

    /* ═══ ٤ · عزلٌ واستقلال ═══ */

    public function test_one_shop_never_reaches_another(): void
    {
        [$other, $otherOwner] = $this->shopWith('متجر الجيران');

        $this->toggle('alpha', true)->assertSessionHasNoErrors();
        $this->assertTrue(AccountingPolicies::on($this->shop->id, 'alpha'));
        $this->assertFalse(AccountingPolicies::on($other->id, 'alpha'), 'سرى تشغيلُ متجرٍ على جاره');

        try {
            AccountingPolicies::set($other->id, 'alpha', true, $this->owner, true);
            $this->fail('شغّل مالكٌ سياسةَ متجرٍ آخر');
        } catch (AuthorizationException) {
        }
        $this->assertFalse(AccountingPolicies::on($other->id, 'alpha'));
        $this->assertSame([], AccountingPolicies::panel($other->id, $this->owner), 'رأى مالكٌ سياساتِ متجرٍ آخر');
        $this->assertCount(4, AccountingPolicies::panel($other->id, $otherOwner));
    }

    /*
     * ═══ والتبعيّة (قرارُ المالك 2026-12-01، الموجز الثالث «ثالثًا») ═══
     *
     * كانت «تعتمد على» تُعرض ولا تُسأل. وقرّر المالكُ أن يُسأل الشرطُ في الخادم ويُقال سببُه
     * بالعربيّة والإنجليزيّة، ولا يُشغَّل شيءٌ تلقائيًّا: فسياسةٌ لا تُشغَّل قبل أساسها، والأساسُ
     * لا يُطفأ وهي مشغّلة — ويُردّ الطلبُ ولا يُكتب حرف.
     */

    public function test_a_policy_waits_for_what_it_depends_on_and_nothing_is_turned_on_for_it(): void
    {
        app()->setLocale('ar');
        $reason = 'لا تُشغَّل «سياسة باء» قبل «سياسة ألف»، فهي تعتمد عليها. شغّل «سياسة ألف» أوّلًا — ولا يُشغَّل شيءٌ تلقائيًّا.';

        // الشاشةُ تقول السببَ قبل الضغط
        $beta = collect(AccountingPolicies::panel($this->shop->id, $this->owner))->firstWhere('key', 'beta');
        $this->assertSame([['key' => 'alpha', 'label' => 'سياسة ألف', 'on' => false]], $beta['depends_on']);
        $this->assertSame($reason, $beta['blocked']);
        $this->assertNull(collect(AccountingPolicies::panel($this->shop->id, $this->owner))->firstWhere('key', 'alpha')['blocked']);

        // والخادمُ يردّ الطلبَ المكتوبَ بيدٍ بالسبب نفسِه — ولا يشغّل الأساسَ ولا يكتب حرفًا
        $this->toggle('beta', true)->assertSessionHasErrors(['enabled' => $reason]);
        $this->assertSame([], $this->rows(), 'كُتب صفٌّ لطلبٍ رُدّ');
        $this->assertSame(0, ActivityLog::where('description', 'like', '%السياسة المحاسبية%')->count(), 'قُيّد تبديلٌ رُدّ');
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'alpha'), 'شُغّل الأساسُ تلقائيًّا');
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'beta'));

        // وبالإنجليزيّة
        app()->setLocale('en');
        try {
            AccountingPolicies::set($this->shop->id, 'beta', true, $this->owner, true);
            $this->fail('شُغّلت سياسةٌ قبل أساسها');
        } catch (ValidationException $e) {
            $this->assertSame('"سياسة باء" can\'t be turned on before "سياسة ألف", because it depends on it. Turn on "سياسة ألف" first — nothing is turned on automatically.', $e->errors()['enabled'][0]);
        }
        app()->setLocale('ar');

        // وأساسُ متجرٍ لا يفتحها لمتجرٍ آخر
        [$other, $otherOwner] = $this->shopWith('متجر الجيران');
        $this->toggle('alpha', true)->assertSessionHasNoErrors();
        $this->actingAs($otherOwner)->toggle('beta', true)->assertSessionHasErrors('enabled');
        $this->assertFalse(AccountingPolicies::on($other->id, 'beta'), 'فتح أساسُ متجرٍ سياسةَ جاره');
        $this->actingAs($this->owner);

        // وبعد أساسها تُشغَّل — ولا تمسّه
        $alpha = DB::table('settings')->where('business_id', $this->shop->id)->where('key', AccountingPolicies::PREFIX.'alpha')->value('value');
        $this->toggle('beta', true)->assertSessionHasNoErrors();
        $this->assertTrue(AccountingPolicies::on($this->shop->id, 'beta'));
        $this->assertSame($alpha, DB::table('settings')->where('business_id', $this->shop->id)->where('key', AccountingPolicies::PREFIX.'alpha')->value('value'));
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'gamma'), 'شغّل مفتاحٌ مفتاحًا آخر');
        $this->assertNull(collect(AccountingPolicies::panel($this->shop->id, $this->owner))->firstWhere('key', 'beta')['blocked']);
    }

    public function test_a_base_is_not_turned_off_under_what_depends_on_it_and_nothing_is_turned_off_for_it(): void
    {
        app()->setLocale('ar');
        $this->toggle('alpha', true)->assertSessionHasNoErrors();
        $this->toggle('beta', true)->assertSessionHasNoErrors();
        $before = $this->rows();
        $reason = 'لا تُطفأ «سياسة ألف» و«سياسة باء» مشغّلة، فهي تعتمد عليها. أطفئ «سياسة باء» أوّلًا — ولا يُطفأ شيءٌ تلقائيًّا.';

        $panel = collect(AccountingPolicies::panel($this->shop->id, $this->owner))->keyBy('key');
        $this->assertSame($reason, $panel['alpha']['blocked']);
        $this->assertSame([['key' => 'alpha', 'label' => 'سياسة ألف', 'on' => true]], $panel['beta']['depends_on']);
        $this->assertNull($panel['beta']['blocked'], 'لا يُتاح إطفاءُ ما لا يعتمد عليه شيء');

        $this->toggle('alpha', false)->assertSessionHasErrors(['enabled' => $reason]);
        $this->assertSame($before, $this->rows(), 'تغيّر صفٌّ بطلبٍ رُدّ');
        $this->assertSame(2, ActivityLog::where('description', 'like', '%السياسة المحاسبية%')->count(), 'قُيّد تبديلٌ رُدّ');

        app()->setLocale('en');
        try {
            AccountingPolicies::set($this->shop->id, 'alpha', false, $this->owner, true);
            $this->fail('أُطفئ أساسٌ وما يعتمد عليه مشغّل');
        } catch (ValidationException $e) {
            $this->assertSame('"سياسة ألف" can\'t be turned off while "سياسة باء" is on, because it depends on it. Turn off "سياسة باء" first — nothing is turned off automatically.', $e->errors()['enabled'][0]);
        }
        app()->setLocale('ar');

        // وما يعتمد عليها مطفأٌ موقوفًا من المنصّة صفُّه مشغّل: تعود تعمل حين يُرفع — فلا يُطفأ أساسُها
        DB::table('settings')->insert(['business_id' => null, 'key' => AccountingPolicies::KILL_PREFIX.'beta', 'value' => '0', 'created_at' => now(), 'updated_at' => now()]);
        $this->toggle('alpha', false)->assertSessionHasErrors('enabled');
        DB::table('settings')->whereNull('business_id')->where('key', AccountingPolicies::KILL_PREFIX.'beta')->delete();

        // وبالترتيب يُطفأ كلٌّ منهما بطلبه — ويُقيَّد كلٌّ مرّة
        $this->toggle('beta', false)->assertSessionHasNoErrors();
        $this->toggle('alpha', false)->assertSessionHasNoErrors();
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'alpha'));
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'beta'));
        $this->assertSame(4, ActivityLog::where('description', 'like', '%السياسة المحاسبية%')->count());
    }

    public function test_a_paused_or_unavailable_base_counts_as_off(): void
    {
        $this->toggle('alpha', true)->assertSessionHasNoErrors();
        DB::table('settings')->insert(['business_id' => null, 'key' => AccountingPolicies::KILL_PREFIX.'alpha', 'value' => '0', 'created_at' => now(), 'updated_at' => now()]);
        $this->toggle('beta', true)->assertSessionHasErrors('enabled');
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'beta'));
        $this->assertSame([['key' => 'alpha', 'label' => 'سياسة ألف', 'on' => false]], collect(AccountingPolicies::panel($this->shop->id, $this->owner))->firstWhere('key', 'beta')['depends_on']);

        AccountingPolicies::fake([
            'base' => ['label' => 'سياسة أساس', 'warning' => 'تحذير', 'available' => false],
            'leaf' => ['label' => 'سياسة فرع', 'warning' => 'تحذير', 'available' => true, 'depends_on' => ['base']],
        ]);
        $this->toggle('leaf', true)->assertSessionHasErrors('enabled');
        $this->assertSame(0, DB::table('settings')->where('key', AccountingPolicies::PREFIX.'leaf')->count());
    }

    public function test_the_platform_only_turns_a_policy_off(): void
    {
        $this->toggle('alpha', true)->assertSessionHasNoErrors();
        $since = AccountingPolicies::since($this->shop->id, 'alpha');

        // إيقافُ المنصّة يُطفئ الفعّال ولا يمسّ اختيارَ المتجر
        DB::table('settings')->insert(['business_id' => null, 'key' => AccountingPolicies::KILL_PREFIX.'alpha', 'value' => '0', 'created_at' => now(), 'updated_at' => now()]);
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'alpha'));
        $this->assertNull(AccountingPolicies::snapshot($this->shop->id, ['alpha'])['alpha']);
        $this->assertTrue(AccountingPolicies::killed('alpha'));

        // ولا تُشغَّل وهي موقوفة — وتُطفأ
        $this->toggle('alpha', false)->assertSessionHasNoErrors();
        $this->toggle('alpha', true)->assertSessionHasErrors('enabled');
        $this->assertNull(DB::table('settings')->where('business_id', $this->shop->id)->where('key', AccountingPolicies::PREFIX.'alpha')->value('value'));

        // ومفتاحُ إيقافٍ قديمٌ يُسمّى في السجلّ
        DB::table('settings')->insert(['business_id' => null, 'key' => 'legacy_gamma_switch', 'value' => '0', 'created_at' => now(), 'updated_at' => now()]);
        $this->assertTrue(AccountingPolicies::killed('gamma'));
        $this->assertFalse(AccountingPolicies::killed('beta'), 'أوقف إيقافُ سياسةٍ أخرى');

        // ورفعُ الإيقاف لا يشغّل شيئًا من نفسه: المتجرُ أطفأها
        DB::table('settings')->whereNull('business_id')->where('key', AccountingPolicies::KILL_PREFIX.'alpha')->update(['value' => '1']);
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'alpha'));
        $this->assertNotNull($since);
    }

    /* ═══ ٥ · بوّابةُ الإنتاج: ما لم يُتَح في الكود لا يُشغَّل ═══ */

    public function test_a_policy_not_yet_available_is_refused_to_the_owner_even_by_a_forged_request(): void
    {
        $this->assertTrue($this->owner->may(Permissions::ACCOUNTING_POLICY_TOGGLE));

        $this->toggle('delta', true)->assertSessionHasErrors('enabled');
        $this->assertSame([], $this->rows());
        $this->assertSame(0, ActivityLog::where('description', 'like', '%(delta)%')->count());

        // ولو كُتب صفُّه بيدٍ في القاعدة: غيرُ المتاح مطفأٌ في القراءة
        DB::table('settings')->insert(['business_id' => $this->shop->id, 'key' => AccountingPolicies::PREFIX.'delta', 'value' => '2026-11-29T10:00:00+04:00', 'created_at' => now(), 'updated_at' => now()]);
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'delta'));
        $this->assertNull(AccountingPolicies::snapshot($this->shop->id, ['delta'])['delta']);

        $row = collect(AccountingPolicies::panel($this->shop->id, $this->owner))->firstWhere('key', 'delta');
        $this->assertSame([false, false], [$row['available'], $row['on']]);

        // وإطفاؤه يُقبل — المنصّةُ والمالكُ يُطفئان دائمًا
        $this->toggle('delta', false)->assertSessionHasNoErrors();
    }

    public function test_only_the_approved_policies_in_the_real_registry_are_available(): void
    {
        AccountingPolicies::fake(null);

        // إتاحةُ سياسةٍ طلبٌ يعدّل السجلَّ وهذا الحارسَ معًا — بعد اعتماد المحاسب وإذن المالك
        // والمعتمَدُ وحدَه: مستحقّ فواتير العملاء وتقريبُ البند وقيدُ الحصّة يومَ البيع. وغيرُها يبقى غيرَ متاحٍ (`=== false` صارمة: لا يُغني عنها «ليس صفرًا»)
        $approved = ['boutique_invoice_dues', 'boutique_line_rounding', 'boutique_sale_accrual'];
        $available = array_keys(array_filter(AccountingPolicies::REGISTRY, fn (array $p) => ($p['available'] ?? false) !== false));
        $this->assertSame($approved, $available, 'سياسةٌ أُتيحت في الكود قبل اعتمادها، أو اعتُمدت وأُغلقت');
        foreach (AccountingPolicies::REGISTRY as $key => $entry) {
            $this->assertSame(in_array($key, $approved, true), $entry['available'] === true, $key.': الإتاحةُ منطقيّةٌ صريحة');
        }
        foreach (['boutique_cash_rows', 'boutique_invoice_pieces', 'boutique_agreed_price', 'boutique_commission_before_vat'] as $key) {
            $this->assertFalse(AccountingPolicies::REGISTRY[$key]['available'], $key.' أُتيحت قبل اعتمادها');
            $this->assertFalse(AccountingPolicies::available($key), $key.' أُتيحت قبل اعتمادها');
        }
        // والمعتمَدةُ تُتاح للتشغيل في الباب، ولا تُشغَّل بنفسها لمتجر
        foreach ($approved as $key) {
            $this->assertTrue(AccountingPolicies::available($key));
            $this->assertFalse(AccountingPolicies::on($this->shop->id, $key), $key.' مشغّلةٌ لمتجرٍ لم يشغّلها');
        }

        // ولا يفتحها متغيّرُ بيئةٍ ولا إعداد: الصنفُ لا يقرأ `env` ولا `config`
        $source = (string) file_get_contents(app_path('Support/AccountingPolicies.php'));
        $this->assertDoesNotMatchRegularExpression('/\b(env|config)\s*\(/', $source);
    }

    /** السجلُّ الحقيقيّ عبر البابِ نفسه: الثلاثُ تُشغَّل بتأكيد وبترتيب تبعيّتها، وغيرُها يُرفض، ومقبضُ المنصّة يوقفها */
    public function test_the_three_approved_policies_work_through_the_real_door_in_dependency_order(): void
    {
        AccountingPolicies::fake(null);
        $this->assertSame([], $this->rows(), 'لا متجرَ يحمل صفَّ سياسةٍ قبل أن يشغّلها صاحبه');

        $panel = collect(AccountingPolicies::panel($this->shop->id, $this->owner))->keyBy('key');
        $this->assertSame(['boutique_invoice_dues', 'boutique_line_rounding', 'boutique_sale_accrual'], $panel->filter(fn ($r) => $r['available'])->keys()->all());
        // وقيدُ يوم البيع ينتظر مستحقَّ الفواتير ويقول ذلك
        $this->assertSame(['boutique_invoice_dues'], array_column($panel['boutique_sale_accrual']['depends_on'], 'key'));
        $this->assertNotNull($panel['boutique_sale_accrual']['blocked']);
        $this->assertNull($panel['boutique_invoice_dues']['blocked']);

        $this->toggle('boutique_sale_accrual', true)->assertSessionHasErrors('enabled');
        $this->assertSame([], $this->rows(), 'رُفض ولم يُكتب صفّ');

        $this->toggle('boutique_invoice_dues', true)->assertSessionHasNoErrors();
        $this->toggle('boutique_sale_accrual', true)->assertSessionHasNoErrors();
        $this->toggle('boutique_line_rounding', true)->assertSessionHasNoErrors();
        $this->assertTrue(AccountingPolicies::on($this->shop->id, 'boutique_sale_accrual'));

        // والأساسُ لا يُطفأ وتحته مشغَّل
        $this->toggle('boutique_invoice_dues', false)->assertSessionHasErrors('enabled');
        $this->toggle('boutique_sale_accrual', false)->assertSessionHasNoErrors();
        $this->toggle('boutique_invoice_dues', false)->assertSessionHasNoErrors();

        // غيرُ المعتمَدة تُرفض ولا يُكتب لها صفّ
        foreach (['boutique_cash_rows', 'boutique_invoice_pieces', 'boutique_agreed_price', 'boutique_commission_before_vat'] as $key) {
            $this->toggle($key, true)->assertSessionHasErrors();
        }
        $this->assertNotContains('accounting_policy.boutique_invoice_pieces', array_column($this->rows(), 'key'));

        // مقبضُ المنصّة: يوقفها فتقرأ مطفأةً ويُرفض تشغيلُها ويبقى الإطفاءُ مسموحًا
        DB::table('settings')->insert(['business_id' => null, 'key' => AccountingPolicies::KILL_PREFIX.'boutique_invoice_dues', 'value' => '0', 'created_at' => now(), 'updated_at' => now()]);
        $this->toggle('boutique_invoice_dues', true)->assertSessionHasErrors('enabled');
        $this->assertFalse(AccountingPolicies::on($this->shop->id, 'boutique_invoice_dues'));
    }

    public function test_the_test_registry_opens_nothing_outside_the_testing_environment(): void
    {
        $before = AccountingPolicies::registry();

        // على الإنتاج ومحلّيًّا وفي أيّ بيئةٍ غير الاختبار: لا يُفتح سجلٌّ بديل — من tinker ولا من كود
        try {
            foreach (['production', 'local', 'staging'] as $env) {
                $this->app['env'] = $env;
                foreach ([['delta' => ['label' => 'دال', 'warning' => 'دال', 'available' => true]], null] as $registry) {
                    try {
                        AccountingPolicies::fake($registry);
                        $this->fail('فُتح سجلٌّ بديلٌ في بيئة '.$env);
                    } catch (LogicException $e) {
                        $this->assertSame('AccountingPolicies::fake للاختبارات وحدها.', $e->getMessage());
                    }
                }
                $this->assertSame($before, AccountingPolicies::registry(), 'تغيّر السجلُّ في بيئة '.$env);
                $this->assertFalse(AccountingPolicies::available('delta'));
            }
        } finally {
            $this->app['env'] = 'testing';
        }

        // ولا يستعمله كودُ التطبيق: لا ذكرَ له خارج صنفه
        $callers = collect(\Illuminate\Support\Facades\File::allFiles(app_path()))
            ->filter(fn ($f) => str_contains((string) file_get_contents($f->getPathname()), 'AccountingPolicies::fake'))
            ->map(fn ($f) => $f->getRelativePathname())->values()->all();
        $this->assertSame(['Support/AccountingPolicies.php'], $callers);
    }

    public function test_an_unknown_key_is_a_programming_error_and_a_404_at_the_door(): void
    {
        $this->toggle('nope', true)->assertNotFound();
        $this->assertSame([], $this->rows());

        $this->expectException(LogicException::class);
        AccountingPolicies::on($this->shop->id, 'nope');
    }

    public function test_a_snapshot_reads_every_key_in_two_queries(): void
    {
        $this->toggle('gamma', true)->assertSessionHasNoErrors();
        DB::flushQueryLog();
        DB::enableQueryLog();
        $snap = AccountingPolicies::snapshot($this->shop->id, ['alpha', 'beta', 'gamma']);
        $queries = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertSame(2, $queries, 'قراءةٌ لكلّ مفتاح — قيمٌ من لحظاتٍ مختلفة');
        $this->assertSame([null, null], [$snap['alpha'], $snap['beta']]);
        $this->assertNotNull($snap['gamma']);
    }

    /* ═══ ٥ · الشاشة ═══ */

    public function test_the_screen_lists_the_policies_for_whoever_may_toggle_them_and_nothing_for_anyone_else(): void
    {
        $this->get(route('admin.settings.index', ['section' => 'policies']))->assertInertia(fn ($page) => $page
            ->has('accountingPolicies', 4)
            ->where('accountingPolicies.0.key', 'alpha')
            ->where('accountingPolicies.0.on', false)
            ->where('accountingPolicies.0.warning', 'تحذير ألف'));

        $manager = $this->staff($this->shop, 'manager');
        $this->actingAs($manager)->get(route('admin.settings.index', ['section' => 'policies']))
            ->assertInertia(fn ($page) => $page->where('accountingPolicies', []));
    }

    /** تحذيرُ «العمولة قبل الضريبة» يصف الاتجاه الصحيح — ينقص مستحقُّ البوتيك — بمثاله، فلا ينقلب بصمت */
    public function test_the_commission_before_vat_warning_states_the_real_direction_with_its_example(): void
    {
        $warning = AccountingPolicies::REGISTRY['boutique_commission_before_vat']['warning'];
        $this->assertStringContainsString('فينقص مستحقُّ البوتيك ولا يزيد', $warning);
        $this->assertStringNotContainsString('فيزيد', $warning);
        foreach (['10.500', '9.450', '9.000', '8.400', '8.000', 'ضريبتُه مفعّلة', 'موافقة المحاسب ونصّ العقد'] as $part) {
            $this->assertStringContainsString($part, $warning);
        }

        $en = json_decode((string) file_get_contents(lang_path('en.json')), true)[$warning];
        $this->assertStringContainsString('owed less, not more', $en);
        $this->assertStringNotContainsString('owed more', $en);
        foreach (['10.500', '9.450', '9.000', '8.400', '8.000'] as $part) {
            $this->assertStringContainsString($part, $en);
        }

        // والمثالُ نفسُه يطابق المحرّك: العمولةُ بعد إخراج ضريبة 5٪ المشمولة
        $this->assertSame(9450, \App\Support\BoutiqueMoney::split(10500, 1000)['net']);
        $this->assertSame(9000, \App\Support\BoutiqueMoney::split(10500, 1000, 500)['net']);
        $this->assertSame(8400, \App\Support\BoutiqueMoney::split(10500, 2000)['net']);
        $this->assertSame(8000, \App\Support\BoutiqueMoney::split(10500, 2000, 500)['net']);
    }

    /** وتحذيراتُ المفاتيح الأخرى تذكر ما يخفى: أثرُ الأوراق القديمة، وغيابُ شاشة الاتفاقات، والمكوّنات، وعدمُ التعبئة */
    public function test_the_other_boutique_warnings_state_their_hidden_conditions(): void
    {
        $w = fn (string $k) => AccountingPolicies::REGISTRY[$k]['warning'];
        $this->assertStringContainsString('أصدر الأوراق القديمة أوّلًا', $w('boutique_line_rounding'));
        $this->assertStringContainsString('لا شاشةَ بعدُ لإدخال الاتّفاقات', $w('boutique_agreed_price'));
        $this->assertStringContainsString('مكوّنات البوتيك في الباقات', $w('boutique_invoice_pieces'));
        $this->assertStringContainsString('لا يُعبَّأ به ما صدر قبل التشغيل', $w('boutique_invoice_dues'));

        // وقيدُ الحصّة يومَ البيع يقول ما يكتبه الكودُ حرفًا: حساباه، وطرفُه 2160، وأنّ 4100 و2300 لا يُمسّان، وطريقُه الواحد، وما قبل التشغيل
        $accrual = $w('boutique_sale_accrual');
        foreach (['4190', '5110', '2160', '4100', '2300', 'يومَ البيع', 'مرّةً واحدة', 'طريقٍ واحد', 'لا يُعاد قيدُ ما بيع قبل التشغيل', 'مستحق البوتيكات من فواتير العملاء', '5900'] as $needle) {
            $this->assertStringContainsString($needle, $accrual, $needle);
        }
        $this->assertSame(['boutique_invoice_dues'], AccountingPolicies::REGISTRY['boutique_sale_accrual']['depends_on']);
        $this->assertTrue(AccountingPolicies::REGISTRY['boutique_sale_accrual']['available']);
    }

    /** وكلُّ مفتاحٍ في السجلّ الحقيقيّ له اسمٌ وتحذيرٌ بالإنجليزية */
    public function test_every_registered_policy_speaks_both_languages(): void
    {
        $en = json_decode((string) file_get_contents(lang_path('en.json')), true);
        foreach (AccountingPolicies::REGISTRY as $key => $entry) {
            $this->assertArrayHasKey($entry['label'], $en, $key.' بلا اسمٍ إنجليزيّ');
            $this->assertArrayHasKey($entry['warning'], $en, $key.' بلا تحذيرٍ إنجليزيّ');
            foreach ($entry['depends_on'] ?? [] as $dependency) {
                $this->assertArrayHasKey($dependency, AccountingPolicies::REGISTRY, $key.' يعتمد على ما ليس في السجلّ');
            }
            // ولا تعتمد سياسةٌ على نفسها ولو بواسطة — وإلّا لم تُشغَّل أبدًا
            $seen = [];
            $walk = $entry['depends_on'] ?? [];
            while ($walk !== []) {
                $d = array_shift($walk);
                $this->assertNotSame($key, $d, $key.' تعتمد على نفسها');
                if (! isset($seen[$d])) {
                    $seen[$d] = true;
                    $walk = [...$walk, ...(AccountingPolicies::REGISTRY[$d]['depends_on'] ?? [])];
                }
            }
        }
        foreach ([
            'لا تُشغَّل «:policy» قبل «:required»، فهي تعتمد عليها. شغّل «:required» أوّلًا — ولا يُشغَّل شيءٌ تلقائيًّا.',
            'لا تُطفأ «:policy» و«:dependent» مشغّلة، فهي تعتمد عليها. أطفئ «:dependent» أوّلًا — ولا يُطفأ شيءٌ تلقائيًّا.',
        ] as $reason) {
            $this->assertArrayHasKey($reason, $en, 'سببٌ بلا إنجليزيّة');
        }
    }
}
