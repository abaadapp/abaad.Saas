<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Product;
use App\Models\User;
use App\Support\BoutiqueHistory;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ربطُ صنفٍ ببوتيكٍ حُذف (أو أُرشف) بين قراءة الشاشة له وكتابة الربط — يُرفض برسالة، لا بصفحة خطأ.
 *
 * يُحذف البوتيكُ هنا «من يدٍ أخرى» في اللحظة نفسها: بعد أن يقرأه البابُ وقبل أن يكتب.
 * وكان البابُ يكتب `products.boutique_id` إلى مفتاحٍ لم يبقَ فيسقط بخطأ المفتاح الأجنبيّ (500).
 * فصار يُمسك صفَّ البوتيك قبل الكتابة (`BoutiqueHistory::holdForLink`) فلا يجده فيردّ برسالته،
 * ولا يُكتب شيء، ويبقى الصنفُ بلا بوتيك.
 *
 * وعلى SQLite وPostgreSQL كلتيهما — والسباقُ الحقيقيّ بعمليّتين في `TwoHandsLinkAndDeleteOneBoutiqueTest`.
 */
class ALinkToABoutiqueDeletedAtThatMomentIsRefusedNotBrokenTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Boutique $boutique;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@link-race.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك فارغ', 'commission_rate' => 20, 'active' => true]);
        $this->actingAs($this->owner);
    }

    private function product(string $name): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => 9, 'cost' => 1, 'quantity' => 10, 'alert_qty' => 0, 'active' => true]);
    }

    /**
     * يدٌ أخرى تفعل `$then` بالبوتيك لحظةَ يقرؤه الباب أوّلَ مرّة — قبل أن يكتب.
     *
     * `$read` ما يقرأ به البابُ البوتيكَ أوّلًا: شاشتُه (`find`) أو قاعدةُ التحقّق (`exists`).
     */
    private function meanwhile(string $read, callable $then): void
    {
        $done = false;
        DB::listen(function (QueryExecuted $q) use (&$done, $read, $then) {
            $sql = strtolower($q->sql);
            if (! $done && str_contains($sql, 'from "boutiques"') && str_contains($sql, $read) && ! str_contains($sql, 'for share')) {
                $done = true;
                $then();
            }
        });
    }

    private function deleteMeanwhile(string $read): void
    {
        $this->meanwhile($read, fn () => DB::table('boutiques')->where('id', $this->boutique->id)->delete());
    }

    private const GONE = 'حُذف هذا البوتيك قبل أن يصل حفظك — لم يُربط به شيء. اختر بوتيكًا آخر.';

    /* ═══ شاشةُ البوتيك: «إسناد أصناف» ═══ */

    public function test_a_link_from_the_boutiques_screen_to_a_boutique_deleted_meanwhile_is_refused_with_a_message(): void
    {
        $p = $this->product('صنفٌ يُربط');
        $this->deleteMeanwhile('select *');

        $this->from(route('admin.boutiques.show', $this->boutique->id))
            ->post(route('admin.boutiques.attach', $this->boutique->id), ['product_ids' => [$p->id]])
            ->assertRedirect()
            ->assertSessionHasErrors(['product_ids' => self::GONE]);

        $this->assertNull(Boutique::find($this->boutique->id), 'الضابط: البوتيكُ لم يُحذف');
        $this->assertNull($p->fresh()->boutique_id, 'صنفٌ يشير إلى بوتيكٍ محذوف');
    }

    /** وبالإنجليزيّة — والطلبُ بـJSON يُردّ 422 لا 500 */
    public function test_the_refusal_reads_in_english_and_is_a_422_for_json(): void
    {
        $p = $this->product('صنفٌ يُربط');
        $this->deleteMeanwhile('select *');

        $this->withSession(['locale' => 'en'])->postJson(route('admin.boutiques.attach', $this->boutique->id), ['product_ids' => [$p->id]])
            ->assertStatus(422)
            ->assertJsonPath('errors.product_ids.0', 'This boutique was deleted before your save arrived — nothing was linked to it. Choose another boutique.');

        $this->assertNull($p->fresh()->boutique_id);
    }

    /** وبوتيكٌ أُرشف بين القراءة والكتابة — يُرفض الربطُ الجديد به كما يُرفض قبلها */
    public function test_a_link_to_a_boutique_archived_meanwhile_is_refused_like_any_new_link_to_it(): void
    {
        $p = $this->product('صنفٌ يُربط');
        $this->meanwhile('select *', fn () => DB::table('boutiques')->where('id', $this->boutique->id)->update(['active' => false]));

        $this->post(route('admin.boutiques.attach', $this->boutique->id), ['product_ids' => [$p->id]])
            ->assertSessionHasErrors(['product_ids' => BoutiqueHistory::newLinkRefusal((int) $this->shop->id, $this->boutique->id)]);

        $this->assertNull($p->fresh()->boutique_id);
        $this->assertNotNull(Boutique::find($this->boutique->id));
    }

    /** والفكُّ عن بوتيكٍ حُذف لحظتَها لا يُرفض — لا شيءَ مربوطٌ به يُفكّ */
    public function test_unlinking_from_a_boutique_deleted_meanwhile_is_not_refused(): void
    {
        $p = $this->product('صنفٌ حرّ');
        $this->deleteMeanwhile('select *');

        $this->post(route('admin.boutiques.attach', $this->boutique->id), ['product_ids' => [$p->id], 'detach' => 1])
            ->assertSessionHasNoErrors();

        $this->assertNull($p->fresh()->boutique_id);
    }

    /** وسبق الربطُ: الحذفُ بعده يرى الصنفَ المربوط فيُرفض برسالته — والربطُ باقٍ */
    public function test_after_a_link_the_delete_is_refused_and_the_link_stays(): void
    {
        $p = $this->product('صنفٌ يُربط');
        $this->post(route('admin.boutiques.attach', $this->boutique->id), ['product_ids' => [$p->id]])->assertSessionHasNoErrors();

        $this->delete(route('admin.boutiques.destroy', $this->boutique->id))
            ->assertSessionHasErrors(['boutique' => BoutiqueHistory::refusal($this->boutique->fresh())]);

        $this->assertSame((int) $this->boutique->id, (int) $p->fresh()->boutique_id);
        $this->assertNotNull(Boutique::find($this->boutique->id));
    }

    /* ═══ بطاقةُ الصنف: «صاحب الصنف» ═══ */

    public function test_a_new_product_under_a_boutique_deleted_meanwhile_is_refused_and_not_created(): void
    {
        $this->deleteMeanwhile('count(*)');

        $this->post(route('admin.products.store'), ['name' => 'صنفٌ جديد', 'price' => 40, 'boutique_id' => $this->boutique->id])
            ->assertSessionHasErrors(['boutique_id' => self::GONE]);

        $this->assertSame(0, Product::where('business_id', $this->shop->id)->where('name', 'صنفٌ جديد')->count(), 'حُفظ صنفٌ رُفض حفظُه');
    }

    public function test_an_edit_to_a_boutique_deleted_meanwhile_is_refused_and_changes_nothing(): void
    {
        $p = $this->product('صنفٌ يُعدَّل');
        $this->deleteMeanwhile('count(*)');

        $this->put(route('admin.products.update', $p->id), ['name' => 'اسمٌ جديد', 'price' => 12, 'cost' => 1, 'quantity' => 10, 'alert_qty' => 0, 'boutique_id' => $this->boutique->id])
            ->assertSessionHasErrors(['boutique_id' => self::GONE]);

        $fresh = $p->fresh();
        $this->assertSame(['صنفٌ يُعدَّل', 9.0, null], [$fresh->name, (float) $fresh->price, $fresh->boutique_id], 'تغيّر الصنفُ وقد رُفض حفظُه');
    }

    /** وحفظُ بطاقةٍ بوتيكُها كما هو — ولو أُرشف لحظتَها — ليس ربطًا جديدًا: يُحفظ */
    public function test_an_edit_that_keeps_its_boutique_archived_meanwhile_still_saves(): void
    {
        $p = $this->product('صنفٌ له بوتيك');
        $p->update(['boutique_id' => $this->boutique->id]);
        $this->meanwhile('count(*)', fn () => DB::table('boutiques')->where('id', $this->boutique->id)->update(['active' => false]));

        $this->put(route('admin.products.update', $p->id), ['name' => 'اسمٌ جديد', 'price' => 9, 'cost' => 1, 'quantity' => 10, 'alert_qty' => 0, 'boutique_id' => $this->boutique->id])
            ->assertSessionHasNoErrors();

        $this->assertSame(['اسمٌ جديد', (int) $this->boutique->id], [$p->fresh()->name, (int) $p->fresh()->boutique_id]);
    }

    /* ═══ العقد ═══ */

    /* وخارجَ معاملةٍ يُرفض: `ABoutiqueIsHeldForALinkOnlyInsideATransactionTest` (بلا `RefreshDatabase`) */

    public function test_holding_no_boutique_asks_nothing(): void
    {
        $asked = 0;
        DB::listen(function (QueryExecuted $q) use (&$asked) {
            $asked += str_contains($q->sql, '"boutiques"') ? 1 : 0;
        });

        DB::transaction(function () {
            BoutiqueHistory::holdForLink((int) $this->shop->id, null, 'boutique_id');
            BoutiqueHistory::holdForLink((int) $this->shop->id, '', 'boutique_id');
        });

        $this->assertSame(0, $asked);
    }

    /** وبوتيكُ متجرٍ آخر لا يُمسك ولا يُقبل — كأنّه لم يكن */
    public function test_a_boutique_of_another_shop_is_never_held(): void
    {
        $other = Business::create(['name' => 'متجر آخر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        $theirs = Boutique::create(['business_id' => $other->id, 'name' => 'بوتيكهم', 'commission_rate' => 20, 'active' => true]);

        try {
            DB::transaction(fn () => BoutiqueHistory::holdForLink((int) $this->shop->id, $theirs->id, 'boutique_id'));
            $this->fail('أُمسك بوتيكُ متجرٍ آخر');
        } catch (\Illuminate\Validation\ValidationException $e) {
            $this->assertSame([self::GONE], $e->errors()['boutique_id']);
        }
    }
}
