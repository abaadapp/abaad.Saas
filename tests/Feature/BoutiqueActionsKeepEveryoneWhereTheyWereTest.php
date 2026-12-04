<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\JobTitle;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueAccess;
use App\Support\Ledger;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * أفعالُ البوتيكات الثمانية (2027-01) — لا يتغيّر أحدٌ يومَ النشر، والجديدُ لا يرث.
 *
 * ═══ ما يُحرس ═══
 *
 *   - كلُّ موظّفٍ حُفظت صلاحياتُه قبلها — بوظيفته أو بقائمةٍ يدوية — يبلغ من كلّ
 *     بابٍ ما كان يبلغه على main بالضبط: لا عمليّةَ أكثر ولا أقلّ (`legacy`).
 *     والصيغُ القديمة منقولةٌ من main بحرفها: الشاشةُ بـ«المنتجات»، والمالُ
 *     بـ«المصروفات»، والإصدارُ والسدادُ بفعلَي السند.
 *   - ومن يُحفظ بعدها لا يمنحه «المصروفات» ولا «المنتجات» ولا القراءةُ عمليّةً
 *     حسّاسة: يمنحها صاحبُ النشاط بالاسم، والعرضُ وحده يبقى لوظائفه.
 *   - والبابُ على الخادم: الطلبُ المباشر يُردّ ولا يتغيّر صفّ.
 *   - وقاعدةُ الوراثة من فعلٍ لا تدور على نفسها، ولا تبلغ المحادثات.
 */
class BoutiqueActionsKeepEveryoneWhereTheyWereTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Boutique $lama;

    private Product $silver;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        $this->shop = $this->shop('متجر البوتيكات');
        $this->owner = $this->user('admin', null, null);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true, 'notes' => 'ملاحظة الاتفاقية']);
        $this->silver = Product::create(['business_id' => $this->shop->id, 'name' => 'قطعة فضّة', 'price' => 12, 'cost' => 1, 'quantity' => 5, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->lama->id]);
    }

    private function shop(string $name): Business
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);

        return $shop;
    }

    private function user(string $role, ?array $permissions, ?string $known, ?Business $shop = null): User
    {
        $user = User::create([
            'business_id' => ($shop ?? $this->shop)->id, 'name' => 'موظف '.(++$this->n), 'email' => 'staff-b'.$this->n.'@abaad.om',
            'password' => bcrypt('x'), 'role' => $role, 'status' => 'نشط', 'permissions' => $permissions,
        ]);
        $user->forceFill(['permissions_known' => $known])->save();

        return $user->fresh();
    }

    /* ═══════════ الصيغُ كما هي على main اليوم ═══════════ */

    /**
     * ما يبلغه الموظّفُ من كلّ عمليّةٍ على main — من باب المسار (`admin.boutiques.*` ← «المنتجات»)
     * ومن حارس المتحكّم، بحرفهما قبل هذا الطلب.
     *
     * @return array<string, bool>
     */
    private function before(User $u): array
    {
        $door = $u->allows('products');
        $read = $u->allows('expenses');

        return [
            'view' => $door,
            'create' => $door && $read,
            'edit' => $door && $read,
            'terms' => $door && $read,
            'delete' => $door && $read,
            'attach' => $door,
            'assign_from_product_form' => $door,
            'dues' => $read,
            'settle' => $door && $read && $u->may(Permissions::INVOICE_APPROVE),
            'pay' => $door && $read && $u->may(Permissions::INVOICE_PAY),
            'pay_sheet_from_expenses' => $u->allows('expenses') && $read && $u->may(Permissions::INVOICE_PAY),
            'decide' => $door && $read,
            'sales' => $door && $read,
        ];
    }

    /** @return array<string, bool> */
    private function after(User $u): array
    {
        $door = $u->allows('products');

        return [
            'view' => $door && BoutiqueAccess::view($u),
            'create' => $door && BoutiqueAccess::manage($u) && BoutiqueAccess::terms($u),
            'edit' => $door && BoutiqueAccess::manage($u),
            'terms' => $door && BoutiqueAccess::manage($u) && BoutiqueAccess::terms($u),
            'delete' => $door && BoutiqueAccess::manage($u),
            'attach' => $door && BoutiqueAccess::view($u) && BoutiqueAccess::products($u),
            'assign_from_product_form' => $door && BoutiqueAccess::products($u),
            'dues' => BoutiqueAccess::read($u),
            'settle' => $door && BoutiqueAccess::issue($u),
            'pay' => $door && BoutiqueAccess::pay($u),
            'pay_sheet_from_expenses' => $u->allows('expenses') && BoutiqueAccess::pay($u),
            'decide' => $door && BoutiqueAccess::decide($u),
            'sales' => $door && BoutiqueAccess::view($u) && BoutiqueAccess::read($u),
        ];
    }

    /**
     * كلُّ وظيفةٍ بلا قائمة، وكلُّ قائمةٍ يدويّةٍ من الأربعة التي تقرّر الجواب:
     * «المنتجات» و«المصروفات» وفعلا السند — ومعها قسمٌ لا شأن له للضجيج.
     *
     * @return list<array{0: string, 1: ?array<int, string>}>
     */
    private function everyone(): array
    {
        $people = array_map(fn ($role) => [$role, null], array_keys(Permissions::MAP));

        $sections = [[], ['products'], ['expenses'], ['products', 'expenses']];
        $actions = [[], [Permissions::INVOICE_APPROVE], [Permissions::INVOICE_PAY], [Permissions::INVOICE_APPROVE, Permissions::INVOICE_PAY]];
        foreach ($sections as $s) {
            foreach ($actions as $a) {
                $people[] = ['sales', ['dashboard', 'orders', ...$s, ...$a]];
            }
        }

        return $people;
    }

    public function test_every_legacy_role_and_list_reaches_exactly_what_it_reached_on_main(): void
    {
        foreach ([null, '', '2026-12'] as $known) {
            foreach ($this->everyone() as [$role, $list]) {
                $u = $this->user($role, $list, $known);
                $this->assertSame($this->before($u), $this->after($u),
                    'تغيّر وصولُ '.$role.' '.json_encode($list).' (حُفظ: '.var_export($known, true).')');
            }
        }
    }

    public function test_a_list_saved_after_gets_no_sensitive_boutique_operation_from_a_section(): void
    {
        $sensitive = ['create', 'edit', 'terms', 'delete', 'attach', 'assign_from_product_form', 'dues', 'settle', 'pay', 'pay_sheet_from_expenses', 'decide', 'sales'];

        foreach ($this->everyone() as [$role, $list]) {
            if ($role === 'admin' && $list === null) {
                continue;
            }
            $u = $this->user($role, $list, Permissions::ACTIONS_VERSION);
            $after = $this->after($u);

            foreach ($sensitive as $op) {
                $this->assertFalse($after[$op], $op.' بقسمٍ وحده لـ'.$role.' '.json_encode($list));
            }
            // والعرضُ وحده يبقى لوظائف «المنتجات» — بلا قائمة
            $this->assertSame($list === null && in_array($role, ['manager', 'inventory', 'sales'], true), $after['view'], 'العرض لـ'.$role.' '.json_encode($list));
        }
    }

    public function test_a_legacy_list_inherits_each_key_from_exactly_its_own_source(): void
    {
        foreach ([null, '', '2026-12'] as $known) {
            foreach ($this->everyone() as [$role, $list]) {
                $u = $this->user($role, $list, $known);
                $who = $role.' '.json_encode($list).' ('.var_export($known, true).')';

                $this->assertSame($u->allows('products'), $u->may(Permissions::BOUTIQUE_VIEW), 'العرض '.$who);
                $this->assertSame($u->allows('products'), $u->may(Permissions::BOUTIQUE_PRODUCTS), 'الربط '.$who);
                foreach ([Permissions::BOUTIQUE_MANAGE, Permissions::BOUTIQUE_TERMS, Permissions::BOUTIQUE_DUES, Permissions::BOUTIQUE_RETURNS] as $action) {
                    $this->assertSame($u->allows('expenses'), $u->may($action), $action.' '.$who);
                }
                $this->assertSame($u->may(Permissions::INVOICE_APPROVE), $u->may(Permissions::BOUTIQUE_SETTLE), 'الإصدار '.$who);
                $this->assertSame($u->may(Permissions::INVOICE_PAY), $u->may(Permissions::BOUTIQUE_PAY), 'السداد '.$who);
            }
        }
    }

    public function test_a_list_saved_after_does_not_inherit_settle_or_pay_from_the_voucher_actions(): void
    {
        $u = $this->user('sales', ['dashboard', 'products', 'expenses', Permissions::INVOICE_APPROVE, Permissions::INVOICE_PAY], Permissions::ACTIONS_VERSION);

        $this->assertTrue($u->may(Permissions::INVOICE_APPROVE));
        $this->assertFalse($u->may(Permissions::BOUTIQUE_SETTLE), 'ورث الإصدار بعد الحفظ');
        $this->assertFalse($u->may(Permissions::BOUTIQUE_PAY), 'ورث السداد بعد الحفظ');
        foreach (Permissions::BOUTIQUE_ACTIONS as $action) {
            $this->assertFalse($u->may($action), $action);
        }
    }

    public function test_the_sales_pages_need_the_view_action_besides_the_dues(): void
    {
        $u = $this->user('sales', ['dashboard', 'products', Permissions::BOUTIQUE_DUES], Permissions::ACTIONS_VERSION);

        $this->actingAs($this->fresh($u))->getJson(route('admin.boutiques.sales.summary'))->assertForbidden();
        $this->actingAs($this->fresh($u))->getJson(route('admin.boutiques.sales'))->assertForbidden();
    }

    public function test_the_owner_keeps_everything(): void
    {
        foreach ($this->after($this->owner) as $op => $allowed) {
            $this->assertTrue($allowed, 'صاحب النشاط فقد '.$op);
        }
    }

    public function test_each_action_is_granted_by_its_own_name_and_needs_the_reading_where_money_moves(): void
    {
        $base = ['dashboard', 'products'];
        $u = $this->user('sales', [...$base, Permissions::BOUTIQUE_VIEW, Permissions::BOUTIQUE_SETTLE, Permissions::BOUTIQUE_PAY, Permissions::BOUTIQUE_RETURNS], Permissions::ACTIONS_VERSION);
        $this->assertFalse(BoutiqueAccess::issue($u), 'إصدارٌ بلا قراءة الكشوف');
        $this->assertFalse(BoutiqueAccess::pay($u), 'سدادٌ بلا قراءة الكشوف');
        $this->assertFalse(BoutiqueAccess::decide($u), 'قرارُ مرتجعٍ بلا قراءة الكشوف');

        $u = $this->user('sales', [...$base, Permissions::BOUTIQUE_VIEW, Permissions::BOUTIQUE_DUES, Permissions::BOUTIQUE_SETTLE], Permissions::ACTIONS_VERSION);
        $this->assertTrue(BoutiqueAccess::issue($u));
        $this->assertFalse(BoutiqueAccess::pay($u), 'الإصدارُ ليس سدادًا');
        $this->assertFalse(BoutiqueAccess::decide($u), 'الإصدارُ ليس قرارَ مرتجع');
        $this->assertFalse(BoutiqueAccess::manage($u));
        $this->assertFalse(BoutiqueAccess::terms($u));
        $this->assertFalse(BoutiqueAccess::products($u));
    }

    /* ═══════════ قاعدةُ الوراثة نفسُها ═══════════ */

    public function test_an_inherited_action_never_names_an_action_that_is_itself_inherited_or_from_the_inbox(): void
    {
        foreach (Permissions::INHERITED_FROM_SECTIONS as $action => $rule) {
            foreach ($rule['actions'] ?? [] as $held) {
                $this->assertArrayNotHasKey($held, Permissions::INHERITED_FROM_SECTIONS, $action.' يرث من '.$held.' وله قاعدة — يدور السؤال');
                $this->assertNotContains($held, Permissions::INBOX_ACTIONS, $action.' يرث من فعل محادثات');
                $this->assertArrayHasKey($held, Permissions::ACTIONS, $action.' يرث من فعلٍ لا وجود له');
            }
            foreach ($rule['sections'] as $section) {
                $this->assertContains($section, Permissions::SECTIONS, $action.' يرث من قسمٍ لا وجود له');
            }
            $this->assertNotSame([], [...$rule['sections'], ...($rule['actions'] ?? [])], $action.' بلا مصدر');
        }
    }

    public function test_the_boutique_actions_carry_the_new_version_and_the_older_rules_keep_theirs(): void
    {
        $this->assertSame('2027-01', Permissions::ACTIONS_VERSION);
        foreach (Permissions::BOUTIQUE_ACTIONS as $action) {
            $this->assertSame('2027-01', Permissions::INHERITED_FROM_SECTIONS[$action]['since'] ?? null, $action);
            $this->assertArrayHasKey($action, Permissions::ACTIONS);
        }
        foreach ([Permissions::JOURNAL_REVERSE, Permissions::BOOKS_CLOSE, Permissions::BANK_RECONCILE, Permissions::PAYMOB_SETTLE,
            Permissions::EXPENSE_DELETE, Permissions::PURCHASE_DELETE, Permissions::STOCK_ADJUST, Permissions::STOCK_COUNT] as $action) {
            $this->assertSame('2026-12', Permissions::INHERITED_FROM_SECTIONS[$action]['since'], $action);
        }
        // وأفعالُ الفاتورة الجديدة لصاحب النشاط وحده — لا تُورَث أبدًا (#195 و#196 و#285)
        foreach (['customerInvoice.editDraft', 'customerInvoice.editIssued', 'customerInvoice.editPaid', 'customerInvoice.correctPeriod',
            'customerInvoice.history', 'financialCorrection.approve', 'customerCreditNote.link'] as $action) {
            $this->assertArrayNotHasKey($action, Permissions::INHERITED_FROM_SECTIONS, $action);
        }
    }

    public function test_a_list_saved_under_the_previous_version_still_inherits_the_boutique_actions(): void
    {
        $u = $this->user('sales', ['dashboard', 'products', 'expenses', Permissions::INVOICE_APPROVE], '2026-12');

        $this->assertTrue(BoutiqueAccess::manage($u));
        $this->assertTrue(BoutiqueAccess::issue($u));
        $this->assertFalse(BoutiqueAccess::pay($u), 'لم يكن يسدّد');
    }

    public function test_the_screen_shows_what_a_legacy_list_inherits_so_an_unchanged_save_takes_nothing_away(): void
    {
        $u = $this->user('sales', ['dashboard', 'products', 'expenses', Permissions::INVOICE_PAY], null);

        $shown = Permissions::shownList($u);
        foreach ([Permissions::BOUTIQUE_VIEW, Permissions::BOUTIQUE_MANAGE, Permissions::BOUTIQUE_TERMS, Permissions::BOUTIQUE_PRODUCTS,
            Permissions::BOUTIQUE_DUES, Permissions::BOUTIQUE_PAY, Permissions::BOUTIQUE_RETURNS] as $action) {
            $this->assertContains($action, $shown, $action);
        }
        $this->assertNotContains(Permissions::BOUTIQUE_SETTLE, $shown, 'لم يكن يُصدر');
    }

    /* ═══════════ الأبوابُ على الخادم ═══════════ */

    private function fresh(User $u): User
    {
        return $u->fresh();
    }

    public function test_a_new_products_and_expenses_list_is_refused_every_sensitive_door_and_nothing_changes(): void
    {
        $u = $this->user('sales', ['dashboard', 'products', 'expenses', Permissions::INVOICE_APPROVE, Permissions::INVOICE_PAY], Permissions::ACTIONS_VERSION);
        $before = [Boutique::where('business_id', $this->shop->id)->get(['name', 'commission_rate', 'notes'])->toArray(), $this->silver->fresh()->boutique_id];

        $this->actingAs($this->fresh($u))->get(route('admin.boutiques.index'))->assertForbidden();
        $this->actingAs($this->fresh($u))->get(route('admin.boutiques.show', $this->lama->id))->assertForbidden();
        $this->actingAs($this->fresh($u))->post(route('admin.boutiques.store'), ['name' => 'جديد', 'commission_rate' => 1])->assertForbidden();
        $this->actingAs($this->fresh($u))->put(route('admin.boutiques.update', $this->lama->id), ['name' => 'اختطاف', 'commission_rate' => 0])->assertForbidden();
        $this->actingAs($this->fresh($u))->delete(route('admin.boutiques.destroy', $this->lama->id))->assertForbidden();
        $this->actingAs($this->fresh($u))->post(route('admin.boutiques.attach', $this->lama->id), ['product_ids' => [$this->silver->id], 'detach' => true])->assertForbidden();
        $this->actingAs($this->fresh($u))->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02'])->assertForbidden();
        $this->actingAs($this->fresh($u))->post(route('admin.boutiques.refund', $this->lama->id), ['method' => 'نقدي'])->assertForbidden();
        $this->actingAs($this->fresh($u))->post(route('admin.boutiques.returns.review', $this->lama->id), ['note' => 1, 'bearer' => 'shop', 'why' => 'x'])->assertForbidden();
        $this->actingAs($this->fresh($u))->post(route('admin.boutiques.returns.receipt', $this->lama->id), ['amount' => 1, 'method' => 'نقدي', 'reference' => 'x'])->assertForbidden();
        $this->actingAs($this->fresh($u))->getJson(route('admin.boutiques.sales.summary'))->assertForbidden();

        $this->assertSame($before, [Boutique::where('business_id', $this->shop->id)->get(['name', 'commission_rate', 'notes'])->toArray(), $this->silver->fresh()->boutique_id]);
    }

    public function test_the_same_list_saved_before_reaches_the_same_doors_as_on_main(): void
    {
        $u = $this->user('sales', ['dashboard', 'products', 'expenses'], null);

        $this->actingAs($this->fresh($u))->get(route('admin.boutiques.index'))->assertOk();
        $this->actingAs($this->fresh($u))->get(route('admin.boutiques.show', $this->lama->id))->assertOk()
            ->assertInertia(fn ($p) => $p->where('canSeeMoney', true)->where('canIssue', false)->where('canPay', false)->where('canAttach', true));
        $this->actingAs($this->fresh($u))->put(route('admin.boutiques.update', $this->lama->id), ['name' => 'بوتيك لمى', 'commission_rate' => 25])->assertSessionHasNoErrors();
        $this->assertEquals(25, (float) $this->lama->fresh()->commission_rate);
        // والإصدارُ كان يحتاج «اعتماد سند المورّد» — ولا يملكه
        $this->actingAs($this->fresh($u))->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02'])->assertForbidden();
    }

    public function test_manage_without_terms_edits_the_name_but_not_the_rate_nor_the_notes_it_never_saw(): void
    {
        $u = $this->user('sales', ['dashboard', 'products', Permissions::BOUTIQUE_VIEW, Permissions::BOUTIQUE_MANAGE], Permissions::ACTIONS_VERSION);

        // النسبةُ كما هي، والملاحظاتُ لا تصله — فاسمٌ جديد يُحفظ ولا يُمحى ما لم يره
        $this->actingAs($this->fresh($u))->put(route('admin.boutiques.update', $this->lama->id), ['name' => 'لمى للفضّة', 'notes' => ''])->assertSessionHasNoErrors();
        $lama = $this->lama->fresh();
        $this->assertSame('لمى للفضّة', $lama->name);
        $this->assertEquals(20, (float) $lama->commission_rate);
        $this->assertSame('ملاحظة الاتفاقية', $lama->notes);

        // ونسبةٌ تختلف عمّا حُفظ تُردّ — ولا يتغيّر شيء
        $this->actingAs($this->fresh($u))->put(route('admin.boutiques.update', $this->lama->id), ['name' => 'لمى', 'commission_rate' => 5])->assertForbidden();
        $this->assertEquals(20, (float) $this->lama->fresh()->commission_rate);
        $this->assertSame('لمى للفضّة', $this->lama->fresh()->name);

        // ولا يُنشئ بوتيكًا: الإنشاءُ يكتب نسبة
        $this->actingAs($this->fresh($u))->post(route('admin.boutiques.store'), ['name' => 'جديد', 'commission_rate' => 1])->assertForbidden();
    }

    public function test_terms_change_the_rate_for_whoever_holds_them_by_name(): void
    {
        $u = $this->user('sales', ['dashboard', 'products', Permissions::BOUTIQUE_VIEW, Permissions::BOUTIQUE_MANAGE, Permissions::BOUTIQUE_TERMS], Permissions::ACTIONS_VERSION);

        $this->actingAs($this->fresh($u))->put(route('admin.boutiques.update', $this->lama->id), ['name' => 'بوتيك لمى', 'commission_rate' => 15])->assertSessionHasNoErrors();
        $this->assertEquals(15, (float) $this->lama->fresh()->commission_rate);
        $this->actingAs($this->fresh($u))->post(route('admin.boutiques.store'), ['name' => 'بوتيك ريم', 'commission_rate' => 10])->assertSessionHasNoErrors();
        $this->assertTrue(Boutique::where('business_id', $this->shop->id)->where('name', 'بوتيك ريم')->exists());
    }

    public function test_attach_and_the_product_form_ask_the_products_action(): void
    {
        $new = $this->user('sales', ['dashboard', 'products', Permissions::BOUTIQUE_VIEW], Permissions::ACTIONS_VERSION);

        $this->actingAs($this->fresh($new))->post(route('admin.boutiques.attach', $this->lama->id), ['product_ids' => [$this->silver->id], 'detach' => true])->assertForbidden();
        $this->assertSame($this->lama->id, (int) $this->silver->fresh()->boutique_id);

        // ومن نموذج المنتج: سعرٌ يتغيّر ويبقى الصنفُ على بوتيكه — ونقلُه يُردّ
        $this->actingAs($this->fresh($new))->post(route('admin.products.update', $this->silver->id), $this->productForm(['price' => 13, 'boutique_id' => $this->lama->id]))->assertSessionHasNoErrors();
        $this->assertEquals(13, (float) $this->silver->fresh()->price);
        $this->actingAs($this->fresh($new))->post(route('admin.products.update', $this->silver->id), $this->productForm(['price' => 14, 'boutique_id' => '']))->assertSessionHasErrors('boutique_id');
        $this->assertSame($this->lama->id, (int) $this->silver->fresh()->boutique_id);
        $this->assertEquals(13, (float) $this->silver->fresh()->price);

        $granted = $this->user('sales', ['dashboard', 'products', Permissions::BOUTIQUE_VIEW, Permissions::BOUTIQUE_PRODUCTS], Permissions::ACTIONS_VERSION);
        $this->actingAs($this->fresh($granted))->post(route('admin.boutiques.attach', $this->lama->id), ['product_ids' => [$this->silver->id], 'detach' => true])->assertSessionHasNoErrors();
        $this->assertNull($this->silver->fresh()->boutique_id);

        // والقديمُ بـ«المنتجات» وحدها يربط كما كان
        $legacy = $this->user('sales', ['dashboard', 'products'], null);
        $this->actingAs($this->fresh($legacy))->post(route('admin.boutiques.attach', $this->lama->id), ['product_ids' => [$this->silver->id]])->assertSessionHasNoErrors();
        $this->assertSame($this->lama->id, (int) $this->silver->fresh()->boutique_id);
    }

    /** @param  array<string, mixed>  $over */
    private function productForm(array $over): array
    {
        $p = $this->silver->fresh();

        return $over + [
            '_method' => 'PUT',
            'name' => $p->name, 'price' => (float) $p->price, 'cost' => (float) $p->cost,
            'quantity' => (int) $p->quantity, 'alert_qty' => (int) $p->alert_qty, 'active' => 1, 'published' => 1,
        ];
    }

    public function test_money_doors_open_for_their_own_names_and_not_for_reading(): void
    {
        $reader = $this->user('sales', ['dashboard', 'products', Permissions::BOUTIQUE_VIEW, Permissions::BOUTIQUE_DUES], Permissions::ACTIONS_VERSION);
        $this->actingAs($this->fresh($reader))->get(route('admin.boutiques.show', $this->lama->id))->assertOk()
            ->assertInertia(fn ($p) => $p->where('canSeeMoney', true)->where('canIssue', false)->where('canPay', false)->where('canAttach', false));
        $this->actingAs($this->fresh($reader))->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02'])->assertForbidden();
        $this->actingAs($this->fresh($reader))->post(route('admin.boutiques.refund', $this->lama->id), ['method' => 'نقدي'])->assertForbidden();
        $this->actingAs($this->fresh($reader))->post(route('admin.boutiques.returns.review', $this->lama->id), ['note' => 1, 'bearer' => 'shop', 'why' => 'x'])->assertForbidden();

        $all = $this->user('sales', ['dashboard', 'products', ...Permissions::BOUTIQUE_ACTIONS], Permissions::ACTIONS_VERSION);
        // البابُ يُفتح — وما بعده جوابُه: لا بيعَ يُسوّى، ولا مكوّناتٍ يُستردّ منها، ولا مرتجعَ بهذا الرقم
        $this->assertNotSame(403, $this->actingAs($this->fresh($all))->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02'])->status());
        $this->assertNotSame(403, $this->actingAs($this->fresh($all))->post(route('admin.boutiques.refund', $this->lama->id), ['method' => 'نقدي'])->status());
        $this->assertNotSame(403, $this->actingAs($this->fresh($all))->post(route('admin.boutiques.returns.review', $this->lama->id), ['note' => 999999, 'bearer' => 'shop', 'why' => 'x'])->status());
        $this->actingAs($this->fresh($all))->getJson(route('admin.boutiques.sales.summary'))->assertOk();
    }

    public function test_another_shops_boutique_stays_out_of_reach_whatever_is_granted(): void
    {
        $other = $this->shop('متجر آخر');
        $theirs = Boutique::create(['business_id' => $other->id, 'name' => 'بوتيك الجيران', 'commission_rate' => 30, 'active' => true]);
        $u = $this->user('sales', ['dashboard', 'products', 'expenses', ...Permissions::BOUTIQUE_ACTIONS], Permissions::ACTIONS_VERSION);

        $this->actingAs($this->fresh($u))->get(route('admin.boutiques.show', $theirs->id))->assertNotFound();
        $this->actingAs($this->fresh($u))->put(route('admin.boutiques.update', $theirs->id), ['name' => 'اختطاف', 'commission_rate' => 0])->assertNotFound();
        $this->actingAs($this->fresh($u))->delete(route('admin.boutiques.destroy', $theirs->id))->assertNotFound();
        $this->assertEquals(30, (float) $theirs->fresh()->commission_rate);
        $this->assertSame('بوتيك الجيران', $theirs->fresh()->name);
    }

    public function test_a_branch_scoped_legacy_list_keeps_its_boutique_doors(): void
    {
        $second = Branch::create(['business_id' => $this->shop->id, 'name' => 'بوشر']);
        $u = $this->user('sales', ['dashboard', 'products'], null);
        $u->branches()->sync([$second->id]);

        $this->actingAs($this->fresh($u))->get(route('admin.boutiques.show', $this->lama->id))->assertOk()
            ->assertInertia(fn ($p) => $p->where('canAttach', true)->where('canSeeMoney', false));
    }

    public function test_the_staff_board_draws_the_boutique_actions_only_where_the_shop_hosts_boutiques(): void
    {
        $clerk = $this->user('sales', ['dashboard', 'products'], null);
        $this->actingAs($this->owner->fresh())->get(route('admin.employees.edit', $clerk->id))->assertOk()
            ->assertInertia(fn ($p) => $p->where('actions', fn ($actions) => collect($actions)->has(Permissions::BOUTIQUE_PRODUCTS)));

        $plain = $this->shop('متجر بلا بوتيكات');
        $plain->update(['boutiques_enabled' => false]);
        $boss = $this->user('admin', null, null, $plain);
        $hand = $this->user('sales', ['dashboard', 'products'], null, $plain);
        $this->actingAs($boss->fresh())->get(route('admin.employees.edit', $hand->id))->assertOk()
            ->assertInertia(fn ($p) => $p->where('actions', fn ($actions) => ! collect($actions)->has(Permissions::BOUTIQUE_PRODUCTS))
                // والإخفاءُ عرضٌ: ما يرثه يبقى في قائمته فيُحفظ كما هو
                ->where('employee.permissions', fn ($list) => in_array(Permissions::BOUTIQUE_PRODUCTS, (array) collect($list)->all(), true)));
    }

    public function test_a_role_change_that_moves_a_boutique_action_waits_for_the_owners_confirmation(): void
    {
        foreach ([['بائع', 'sales'], ['كاشير', 'cashier']] as [$name, $role]) {
            JobTitle::create(['business_id' => $this->shop->id, 'name' => $name, 'role' => $role]);
        }
        $seller = $this->user('sales', null, null);
        $seller->forceFill(['job_title' => 'بائع'])->save();
        $seller = $seller->fresh();
        $this->assertTrue(BoutiqueAccess::products($seller), 'البائعُ القائم يربط بـ«المنتجات» في دوره');

        $form = [
            'name' => $seller->name, 'job_title' => 'كاشير', 'branch' => $seller->branch, 'phone' => $seller->phone,
            'login_username' => strstr($seller->email, '@', true), 'password' => '', 'status' => true,
            'monthly_target' => '', 'basic_salary' => '', 'allowances' => '', 'manual_permissions' => false,
            'permissions' => Permissions::shownRoleGrants($seller),
        ];

        // بلا تأكيدٍ يُردّ — ولا يتغيّر دورُه
        $this->actingAs($this->owner->fresh())->putJson(route('admin.employees.update', $seller->id), $form)
            ->assertStatus(422)->assertJsonValidationErrors(['permissions_change', 'permissions_change_fingerprint']);
        $this->assertSame('sales', $seller->fresh()->role);

        // والمقارنةُ تقول إنّ الشاشةَ والربطَ يُسحبان
        $plan = Permissions::permissionsPlan($seller->fresh(), 'cashier', true, null);
        $this->assertContains(Permissions::BOUTIQUE_VIEW, array_diff($plan['before'], $plan['after']));
        $this->assertContains(Permissions::BOUTIQUE_PRODUCTS, array_diff($plan['before'], $plan['after']));

        $this->actingAs($this->owner->fresh())->put(route('admin.employees.update', $seller->id), $form + [
            'permissions_change_confirmed' => true, 'permissions_change_fingerprint' => $plan['fingerprint'],
        ])->assertSessionHasNoErrors();
        $cashier = $seller->fresh();
        $this->assertSame('cashier', $cashier->role);
        $this->assertFalse(BoutiqueAccess::view($cashier));
        $this->assertFalse(BoutiqueAccess::products($cashier));
    }
}
