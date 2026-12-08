<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchTransfer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\EnterpriseShop;
use Tests\TestCase;

/**
 * سطرُ النقل يقرأ رصيدَ الفرع الذي يخرج منه — على الشاشة وفي الخادم.
 *
 * كان منتقي الأصناف يلتقط رصيدَ الأسطر من نتائج البحث الظاهرة، وجوابٌ
 * متأخّرٌ للفرع السابق يكتب فوق الحاليّ. فبعد تبديل المصدر قد يرى من يكتب
 * الكميّةَ رصيدَ فرعٍ آخر.
 *
 * والشاشةُ تسأل الآن عن الأسطر بأرقامها للفرع المختار الآن. والخادمُ —
 * وهو الحارسُ لا الشاشة — يُرسل من مصدر السند المحفوظ وبرصيده تحت القفل،
 * أيًّا كان ما رآه الكاتب.
 */
class ATransferLineReadsTheBranchItLeavesFromTest extends TestCase
{
    use EnterpriseShop;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->makeEnterpriseShop();
    }

    /** @return array<int, int|null> [معرّف الصنف => المتاح] */
    private function linesAt(Branch $branch, array $ids): array
    {
        $rows = $this->actingAs($this->owner)
            ->getJson(route('admin.inventory.transfers.products', ['branch' => $branch->id, 'ids' => implode(',', $ids), 'q' => 'لا يطابق شيئًا']))
            ->assertOk()->json('products');

        return collect($rows)->mapWithKeys(fn ($r) => [$r['id'] => $r['available']])->all();
    }

    public function test_the_picked_lines_read_the_branch_chosen_now_and_only_this_shop(): void
    {
        $theirs = $this->stocked('ورد الجار', 1.0, [], $this->neighbour);
        // وصنفٌ من المتجر نفسه لم يُختر — لا يعود مع الأسطر
        $this->stocked('شريط ذهبي', 0.5, [$this->muscat->id => 7]);
        $ids = [$this->rose->id, $this->wrap->id, $theirs->id];

        // بأرقامها لا بالمكتوب — والمكتوبُ هنا لا يطابق صنفًا، والأسطرُ تعود مع ذلك
        $this->assertEquals([$this->rose->id => 50, $this->wrap->id => 20], $this->linesAt($this->muscat, $ids));
        $this->assertEquals([$this->rose->id => 4, $this->wrap->id => 0], $this->linesAt($this->salalah, $ids));
        $this->assertEquals([$this->rose->id => 0, $this->wrap->id => 0], $this->linesAt($this->sohar, $ids));

        $this->assertArrayNotHasKey($theirs->id, $this->linesAt($this->muscat, $ids), 'عاد صنفُ متجرٍ آخر برقمه');
    }

    public function test_the_search_still_answers_by_name_and_code_without_ids(): void
    {
        $rows = $this->actingAs($this->owner)
            ->getJson(route('admin.inventory.transfers.products', ['branch' => $this->salalah->id, 'q' => 'ورد']))
            ->assertOk()->json('products');

        $this->assertSame([[$this->rose->id, 4]], array_map(fn ($r) => [$r['id'], $r['available']], $rows));
    }

    public function test_the_server_sends_from_the_documents_source_not_what_a_screen_showed(): void
    {
        // الشاشةُ أرت رصيدَ مسقط (50)، والسندُ من صلالة (4)
        $this->assertSame(50, $this->linesAt($this->muscat, [$this->rose->id])[$this->rose->id]);

        $send = fn (int $qty) => $this->actingAs($this->owner)->post(route('admin.inventory.transfers.store'), [
            'from_branch_id' => $this->salalah->id,
            'to_branch_id' => $this->muscat->id,
            'items' => [['product_id' => $this->rose->id, 'quantity' => $qty]],
            'execute' => 1,
            'self_approve' => 1,
        ]);

        $send(10)->assertSessionHasErrors(['transfer' => 'رصيد صلالة من «ورد أحمر» 4 فقط — لا يُرسل أكثر منه.']);
        $this->assertSame(0, BranchTransfer::count(), 'بقي سندٌ من ضغطةٍ رُدّت');
        $this->assertSame([54, 50, 4, 0], $this->shelves($this->rose), 'تحرّك رفٌّ بسندٍ رُدّ');

        $send(4)->assertSessionHasNoErrors();
        $this->assertSame(BranchTransfer::IN_TRANSIT, BranchTransfer::sole()->status);
        $this->assertSame([50, 50, 0, 0], $this->shelves($this->rose), 'خرج من غير فرع السند');
    }

    public function test_a_branch_of_another_shop_is_never_a_source(): void
    {
        $theirs = Branch::create(['business_id' => $this->neighbour->id, 'name' => 'فرع الجار']);

        $this->actingAs($this->owner)->post(route('admin.inventory.transfers.store'), [
            'from_branch_id' => $theirs->id,
            'to_branch_id' => $this->muscat->id,
            'items' => [['product_id' => $this->rose->id, 'quantity' => 1]],
            'execute' => 1,
            'self_approve' => 1,
        ])->assertSessionHasErrors(['transfer' => 'أحد الفرعين ليس من نشاطك.']);

        $this->assertSame(0, BranchTransfer::count());
        $this->assertSame([54, 50, 4, 0], $this->shelves($this->rose));
    }
}
