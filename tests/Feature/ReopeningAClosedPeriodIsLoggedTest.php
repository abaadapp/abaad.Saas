<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\Business;
use App\Models\User;
use App\Support\BooksPeriod;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * فتحُ فترةٍ مقفلة يترك أثرًا: ما كان، وما صار، ومن فعل.
 *
 * كان السجلّ يقول «حدّث إعدادات النشاط» وحده، فلا يُعرف أنّ شهرًا مقفلًا
 * فُتح ثمّ أُقفل ثانيةً. الآن كلُّ تغييرٍ في تاريخ الإقفال أو تاريخ الإقرار
 * سطرٌ باسمه في السجلّ، والإرجاعُ والمسحُ يُسمّيان «فتح فترة مقفلة».
 */
class ReopeningAClosedPeriodIsLoggedTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-12-03 10:00:00');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'سارة', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function save(array $data): void
    {
        $this->actingAs($this->owner)->post(route('admin.settings.update'), $data)->assertSessionHasNoErrors();
    }

    /** @return list<string> */
    private function lines(): array
    {
        return ActivityLog::where('business_id', $this->shop->id)->orderBy('id')->pluck('description')->all();
    }

    public function test_closing_moving_back_and_clearing_each_leave_their_line(): void
    {
        $this->save(['books_closed_through' => '2026-10-31']);
        $this->save(['books_closed_through' => '2026-08-31']);
        $this->save(['books_closed_through' => '']);

        $this->assertNull(BooksPeriod::booksClosedThrough($this->shop->id));
        $lines = $this->lines();

        $this->assertContains('غيّر «الدفاتر مقفلة حتى» من بلا تاريخ إلى 2026-10-31', $lines);
        $this->assertContains('فتح فترة مقفلة — «الدفاتر مقفلة حتى» من 2026-10-31 إلى 2026-08-31', $lines);
        $this->assertContains('فتح فترة مقفلة — «الدفاتر مقفلة حتى» من 2026-08-31 إلى بلا تاريخ', $lines);

        // ومن فعل يُكتب باسمه
        $this->assertSame(['سارة'], ActivityLog::where('business_id', $this->shop->id)
            ->where('description', 'like', 'فتح فترة مقفلة%')->distinct()->pluck('user_name')->all());
    }

    public function test_the_filed_vat_date_is_logged_the_same_way(): void
    {
        $this->save(['vat_filed_through' => '2026-09-30']);
        $this->save(['vat_filed_through' => '2026-06-30']);

        $this->assertContains('فتح فترة مقفلة — «آخر إقرار قُدِّم» من 2026-09-30 إلى 2026-06-30', $this->lines());
    }

    public function test_saving_other_settings_with_the_same_dates_logs_no_date_line(): void
    {
        $this->save(['books_closed_through' => '2026-10-31']);
        $count = count($this->lines());

        // الشاشة ترسل التاريخ كما هو مع كلّ حفظة
        $this->save(['books_closed_through' => '2026-10-31']);

        $new = array_slice($this->lines(), $count);
        $this->assertSame(['حدّث إعدادات النشاط'], $new);
    }
}
