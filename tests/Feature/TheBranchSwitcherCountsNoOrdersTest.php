<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * مبدّلُ الفروع في الشريط العلويّ يُرسم في كلّ صفحة — ولا يعدّ طلبًا واحدًا.
 *
 * كان يأخذ قائمتَه من `Demo::branches()`، وهي تعدّ طلباتِ كلّ فرعٍ وأجهزتَه
 * لشاشة الفروع. فكلُّ صفحةٍ في اللوحة تعدّ طلباتِ المتجر كلَّها لترسم أسماء.
 * وشاشةُ الفروع نفسُها تبقى تعدّ: هناك يُقرأ العدّ.
 */
class TheBranchSwitcherCountsNoOrdersTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        $shop = Business::create(['name' => 'ورود الفرعين', 'type' => 'محل ورود', 'status' => 'نشط']);
        Branch::create(['business_id' => $shop->id, 'name' => 'الخوير', 'phone' => '24000001', 'address' => 'مسقط']);
        Branch::create(['business_id' => $shop->id, 'name' => 'صحار']);
        $this->owner = User::create([
            'business_id' => $shop->id, 'name' => 'المالك', 'email' => 'owner@branches.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
    }

    public function test_every_page_names_the_branches_for_the_switcher(): void
    {
        $this->actingAs($this->owner)->get('/admin/products')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('context.branches.0.name', 'الخوير')
                ->where('context.branches.0.phone', '24000001')
                ->where('context.branches.0.address', 'مسقط')
                ->where('context.branches.1.name', 'صحار')
                ->has('context.branches', 2));
    }

    public function test_a_page_that_is_not_about_branches_counts_no_branch_orders(): void
    {
        $counted = [];
        DB::listen(function ($q) use (&$counted) {
            if (str_contains($q->sql, 'from "branches"') && str_contains($q->sql, 'count(*)')) {
                $counted[] = $q->sql;
            }
        });

        $this->actingAs($this->owner)->get('/admin/products')->assertOk();

        $this->assertSame([], $counted);
    }

    public function test_the_branches_screen_still_counts_what_each_branch_holds(): void
    {
        $this->actingAs($this->owner)->get('/admin/branches')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('branches.0.orders', 0)
                ->where('branches.0.devices', 0));
    }
}
