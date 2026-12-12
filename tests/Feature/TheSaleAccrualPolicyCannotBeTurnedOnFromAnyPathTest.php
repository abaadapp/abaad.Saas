<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\BoutiqueSaleAccrual;
use App\Support\BoutiqueSwitches;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Tests\Support\ApprovedPolicyAvailability;
use Tests\TestCase;

/**
 * `boutique_sale_accrual` غيرُ متاحةٍ إطلاقًا — لا مطفأةٌ فقط. لا تُشغَّل من الشاشة ولا من الخادم ولا بصفٍّ يُكتب في القاعدة
 * ولا من أمرٍ أو مسارٍ آخر. لا اعتمادَ محاسبيّ صدر ولا يُسجَّل هنا ولا في الكود: فلا ملفَّ اعتمادٍ لها في
 * `ApprovedPolicyAvailability`، والسجلُّ الحقيقيّ (لا المزيَّف) هو ما يُختبر هنا.
 */
class TheSaleAccrualPolicyCannotBeTurnedOnFromAnyPathTest extends TestCase
{
    use RefreshDatabase;

    private const KEY = BoutiqueSwitches::SALE_ACCRUAL;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        AccountingPolicies::fake(null);
        $this->shop = Business::create(['name' => 'متجر الباب', 'type' => 'عام', 'status' => 'نشط']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'door@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        AccountingPolicies::fake(null);
        parent::tearDown();
    }

    private function toggle(bool $on, bool $confirm = true)
    {
        return $this->from('/back')->post(route('admin.settings.accountingPolicies.update'), ['key' => self::KEY, 'enabled' => $on ? '1' : '0', 'confirm' => $confirm]);
    }

    private function policyRows(): array
    {
        return DB::table('settings')->where('key', 'like', 'accounting_policy%')->get()->all();
    }

    public function test_the_real_registry_ships_it_unavailable_and_no_approval_is_recorded(): void
    {
        $this->assertFalse(AccountingPolicies::REGISTRY[self::KEY]['available']);
        $this->assertFalse(AccountingPolicies::available(self::KEY));
        $this->assertNotContains(self::KEY, ApprovedPolicyAvailability::keys(), 'سُجّل اعتمادٌ لم يقع');
    }

    public function test_the_policies_screen_shows_it_unavailable_and_not_switchable(): void
    {
        $row = collect(AccountingPolicies::panel($this->shop->id, $this->owner))->firstWhere('key', self::KEY);
        $this->assertFalse($row['available']);
        $this->assertFalse($row['on']);
    }

    public function test_a_direct_post_to_the_route_is_refused_and_writes_nothing(): void
    {
        $this->toggle(true)->assertSessionHasErrors('enabled');

        $this->assertSame([], $this->policyRows());
        $this->assertFalse(AccountingPolicies::on($this->shop->id, self::KEY));
        $this->assertFalse(BoutiqueSaleAccrual::on($this->shop->id));
    }

    public function test_the_service_door_refuses_it_for_the_owner_even_confirmed(): void
    {
        try {
            AccountingPolicies::set($this->shop->id, self::KEY, true, $this->owner, true);
            $this->fail('شُغّلت سياسةٌ غيرُ متاحة');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('enabled', $e->errors());
        }

        $this->assertSame([], $this->policyRows());
    }

    public function test_a_settings_row_written_straight_into_the_database_is_read_as_off(): void
    {
        DB::table('settings')->insert(['business_id' => $this->shop->id, 'key' => AccountingPolicies::PREFIX.self::KEY, 'value' => now()->subDay()->format('Y-m-d\TH:i:sP'), 'created_at' => now(), 'updated_at' => now()]);

        $this->assertNull(AccountingPolicies::since($this->shop->id, self::KEY));
        $this->assertFalse(AccountingPolicies::on($this->shop->id, self::KEY));
        $this->assertSame([self::KEY => null], AccountingPolicies::snapshot($this->shop->id, [self::KEY]));
        $this->assertFalse(BoutiqueSwitches::on($this->shop->id, self::KEY));
        $this->assertFalse(BoutiqueSaleAccrual::on($this->shop->id));
    }

    public function test_no_other_path_in_the_code_can_switch_it_on(): void
    {
        $callers = [];
        $writers = [];
        $dirs = [app_path(), base_path('routes'), base_path('database'), base_path('bootstrap'), base_path('config')];
        foreach ($dirs as $dir) {
            foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS)) as $file) {
                if ($file->getExtension() !== 'php') {
                    continue;
                }
                $path = str_replace(base_path().'/', '', $file->getPathname());
                $code = (string) file_get_contents($file->getPathname());
                if (str_contains($code, 'AccountingPolicies::set(')) {
                    $callers[] = $path;
                }
                // وكلُّ كتابةٍ إلى صفوف السياسات تخرج من الصنف نفسِه وحدَه
                if ($path !== 'app/Support/AccountingPolicies.php' && preg_match('/accounting_policy|AccountingPolicies::(PREFIX|KILL_PREFIX)/', $code) && preg_match('/\b(insert|upsert|updateOrInsert|updateOrCreate|Setting::set)\b/', $code)) {
                    $writers[] = $path;
                }
            }
        }

        $this->assertSame(['app/Http/Controllers/Admin/AccountingPolicyController.php'], $callers, 'بابٌ جديد يستدعي set');
        $this->assertSame([], $writers, 'مسارٌ يكتب صفَّ سياسةٍ بلا المرور بالباب');
    }
}
