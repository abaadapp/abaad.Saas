<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\User;
use App\Support\BackupService;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * الاستعادةُ لا تفتح لموظّفٍ بابًا أُغلق عليه.
 *
 * قائمتُه في النسخة نصُّ JSON كما هو في العمود، والنموذجُ يرمّزه ثانيةً: فتعود القائمةُ نصًّا لا قائمة،
 * ومن لا قائمةَ له يأخذ صلاحياتِ دوره كاملةً. والنسخُ القديمة — وفيها ما أُخذ بعد استعادةٍ كهذه — تُقرأ كما هي.
 */
class ARestoreKeepsEachEmployeesPermissionsTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private User $clerk;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'محل ورود', 'status' => 'نشط', 'ends_at' => now()->addYear()]);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = $this->user('owner@example.test', 'admin');
        // مديرٌ بدوره واسع، وقائمتُه ضيّقة: «المنتجات» وحدها
        $this->clerk = $this->user('clerk@example.test', 'manager', ['products'], Permissions::ACTIONS_VERSION);
    }

    private function user(string $email, string $role, ?array $list = null, ?string $known = null): User
    {
        $user = User::create(['business_id' => $this->shop->id, 'name' => $email, 'email' => $email, 'password' => 'secret-pass', 'role' => $role, 'status' => 'نشط']);
        $user->forceFill(['permissions' => $list, 'permissions_known' => $known])->save();

        return $user;
    }

    private function backup(?\Closure $change = null): array
    {
        $data = BackupService::decode(BackupService::json($this->shop->id));
        if ($change) {
            foreach ($data['users'] as &$row) {
                if ($row['email'] === 'clerk@example.test') {
                    $row = $change($row);
                }
            }
        }

        return $data;
    }

    private function restore(array $data): void
    {
        $file = UploadedFile::fake()->createWithContent('backup.json', json_encode($data, JSON_UNESCAPED_UNICODE));
        $this->actingAs($this->owner)->post(route('admin.backup.restore'), ['backup' => $file, 'confirm' => '1'])->assertSessionHasNoErrors();
    }

    private function clerk(): User
    {
        return User::where('email', 'clerk@example.test')->firstOrFail();
    }

    private function assertNarrow(string $why = ''): void
    {
        $clerk = $this->clerk();
        $this->assertSame(['products'], $clerk->permissions, $why);
        $this->assertTrue($clerk->allows('products'), $why);
        foreach (['finance', 'settings', 'expenses', 'employees', 'orders'] as $section) {
            $this->assertFalse($clerk->allows($section), "فُتح له: {$section} {$why}");
        }
        $this->assertFalse($clerk->may(Permissions::STOCK_ADJUST), "ورث فعلًا حُجب عنه {$why}");
        $this->assertSame('["products"]', DB::table('users')->where('id', $clerk->id)->value('permissions'), 'العمودُ مرمَّزٌ مرّةً واحدة '.$why);
    }

    public function test_a_restricted_employee_stays_restricted(): void
    {
        $this->restore($this->backup());

        $this->assertNarrow();
    }

    /** والمحذوفُ الذي تُنشئه النسخةُ من جديد كذلك — بقائمته وبنسخة مفرداتها */
    public function test_an_employee_recreated_from_the_file_is_as_restricted(): void
    {
        $data = $this->backup();
        $this->clerk->forceDelete();
        $this->restore($data);

        $this->assertNarrow();
        $this->assertSame(Permissions::ACTIONS_VERSION, $this->clerk()->permissions_known);
    }

    /** نسخةٌ أُخذت بعد استعادةٍ قديمة: القائمةُ فيها مرمَّزةٌ مرّتين أو ثلاثًا، وتعود قائمةً */
    public function test_an_older_file_carrying_the_damage_is_healed(): void
    {
        foreach ([1, 2, 3] as $layers) {
            $data = $this->backup(function (array $row) use ($layers) {
                $value = ['products'];
                for ($i = 0; $i < $layers; $i++) {
                    $value = json_encode($value);
                }

                return ['permissions' => $value] + $row;
            });
            $this->restore($data);
            $this->assertNarrow("({$layers} طبقات)");
        }
    }

    /** وموظّفٌ أصابته استعادةٌ سابقة في القاعدة نفسها يُقرأ بقائمته، بلا ترحيلٍ ولا كتابة */
    public function test_an_employee_already_damaged_reads_as_he_was(): void
    {
        DB::table('users')->where('id', $this->clerk->id)->update(['permissions' => json_encode('["products"]')]);
        $clerk = $this->clerk();

        $this->assertSame(['products'], $clerk->permissions);
        $this->assertFalse($clerk->allows('finance'));
        // وحفظُ غيرها لا يمسّها
        $clerk->update(['phone' => '90000000']);
        $this->assertFalse($this->clerk()->allows('finance'));
    }

    /** من لا قائمةَ له يبقى بصلاحيات دوره، والقائمةُ الفارغة تبقى فارغةً لا «بلا قائمة» */
    public function test_no_list_and_an_empty_list_are_not_confused(): void
    {
        foreach ([null, []] as $list) {
            $this->clerk()->forceFill(['permissions' => $list])->save();
            $this->restore($this->backup());

            $this->assertSame($list, $this->clerk()->permissions);
            $this->assertSame($list === null, $this->clerk()->allows('products'));
        }
    }

    /** ونسخةٌ أقدم من العمودين لا تُغيّر ما عند الموظّف الآن */
    public function test_a_file_older_than_the_columns_changes_nothing(): void
    {
        $this->restore($this->backup(function (array $row) {
            unset($row['permissions'], $row['permissions_known']);

            return $row;
        }));

        $this->assertNarrow();
    }

    /** وما لا يُفهم يُغلق ولا يفتح الدورَ كلَّه */
    public function test_an_unreadable_list_opens_nothing(): void
    {
        foreach (['{broken', '"products"', '5', 7, true] as $junk) {
            $this->restore($this->backup(fn (array $row) => ['permissions' => $junk] + $row));

            $this->assertSame([], $this->clerk()->permissions, var_export($junk, true));
            $this->assertFalse($this->clerk()->allows('finance'));
        }
    }
}
