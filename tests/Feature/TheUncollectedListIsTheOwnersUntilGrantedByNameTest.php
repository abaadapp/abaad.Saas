<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\JobTitle;
use App\Models\Order;
use App\Models\User;
use App\Support\Books;
use App\Support\Cheques;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * «غير المحصّل» لصاحب النشاط بدوره — ولغيره بالاسم وحده، والعرضُ لا يفتح غيرَه.
 *
 * ═══ ما يُثبَت ═══
 *
 *   ١ — فعلٌ واحدٌ جديد (`receivables.uncollected.view`) يُسجَّل كأفعال #294: اسمٌ عربيّ
 *       وسطرٌ يشرحه، وصاحبُ النشاط يملكه بدوره، ولا يُورَث بقسمٍ ولا بوظيفةٍ ولا بهجرة.
 *   ٢ — من لا يملكه يُردّ بـ403، ولا يصل اسمُه إلى الشاشة فلا يُرسم تبويبُه — ولو مَلَك
 *       «المالية» كلَّها أو كان مديرَ فرعٍ أو محاسبًا أو حُفظت قائمتُه قبل التسمية.
 *   ٣ — ومن مُنح العرضَ وحده يرى الصفوفَ بلا زرّ: التحصيلُ والتعديلُ والإلغاءُ أفعالُها
 *       كما كانت، وكلُّ زرٍّ يتبع فعلَه وحده — وفرعَ الفاتورة لمن قُيِّد بفروع.
 */
class TheUncollectedListIsTheOwnersUntilGrantedByNameTest extends TestCase
{
    use RefreshDatabase;

    private const VIEW = Permissions::RECEIVABLES_UNCOLLECTED_VIEW;

    private Business $shop;

    private User $owner;

    private Customer $customer;

    private Branch $muscat;

    private Branch $sohar;

    private int $n = 0;

    /** @var array<string, CustomerInvoice|Order> */
    private array $k = [];

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-11-20 10:00:00');
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'ورد الأذونات', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        foreach ([['صاحب النشاط', 'admin'], ['محاسب', 'accountant'], ['مدير', 'manager'], ['بائع', 'sales']] as [$name, $role]) {
            JobTitle::create(['business_id' => $this->shop->id, 'name' => $name, 'role' => $role]);
        }
        $this->muscat = Branch::create(['business_id' => $this->shop->id, 'name' => 'مسقط']);
        $this->sohar = Branch::create(['business_id' => $this->shop->id, 'name' => 'صحار']);
        $this->owner = $this->user('admin');
        $this->customer = Customer::create(['business_id' => $this->shop->id, 'name' => 'وزارة الثقافة', 'allow_credit_sales' => true]);

        // فاتورةٌ في كلّ فرع، وشيكٌ يسدّد إحداها كلَّها، وطلبٌ لم يُفوتَر، ومتبقٍّ على طلبٍ مدفوع
        $this->k['muscat'] = $this->invoice(100, $this->muscat);
        $this->k['sohar'] = $this->invoice(70, $this->sohar);
        $this->k['cheque'] = $this->invoice(40, $this->muscat);
        CustomerPayments::record($this->shop->id, $this->customer, 40,
            ['method' => Cheques::METHOD, 'occurred_at' => today()->toDateString(), 'auto_allocate' => false],
            [$this->k['cheque']->id => 40], $this->owner->id);
        $this->k['cod'] = $this->order(30, 'website', 'غير مدفوع', $this->muscat);
        $this->k['balance'] = $this->order(90, 'pos', 'مدفوع', $this->muscat, 15);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══════════ أدوات ═══════════ */

    private function user(string $role, ?array $permissions = null, ?string $known = Permissions::ACTIONS_VERSION): User
    {
        $this->n++;
        $user = User::create([
            'business_id' => $this->shop->id, 'name' => 'موظّف '.$this->n, 'email' => 'uc-staff-'.$this->n.'@abaadapp.om',
            'password' => bcrypt('password12345'), 'role' => $role, 'status' => 'نشط', 'permissions' => $permissions,
            'job_title' => ['admin' => 'صاحب النشاط', 'accountant' => 'محاسب', 'manager' => 'مدير', 'sales' => 'بائع'][$role],
        ]);
        if ($permissions !== null) {
            $user->forceFill(['permissions_known' => $known])->save();
        }

        return $user->fresh();
    }

    private function invoice(float $total, Branch $branch): CustomerInvoice
    {
        $draft = CustomerInvoices::create($this->shop->id, $this->customer, ['branch_id' => $branch->id], [
            ['description' => 'توريد زهور', 'quantity' => 1, 'unit_price' => $total, 'tax_rate' => 0],
        ], $this->owner->id);

        return CustomerInvoices::issue($draft, $this->owner->id)->fresh();
    }

    private function order(float $total, string $channel, string $payment, Branch $branch, float $due = 0.0): Order
    {
        $order = Order::create([
            'business_id' => $this->shop->id, 'branch_id' => $branch->id, 'channel' => $channel,
            'customer_id' => $this->customer->id, 'customer_name' => $this->customer->name,
            'number' => 'UCP-'.++$this->n, 'status' => 'مكتمل', 'payment_status' => $payment, 'is_held' => false,
            'payment_method' => 'نقدي', 'subtotal' => $total, 'discount' => 0, 'tax' => 0, 'total' => $total,
            'balance_due' => $due, 'ordered_at' => now(),
        ]);
        Books::recordSale($order);

        return $order->fresh();
    }

    /** @return array<string, array<string, ?string>> مفتاحُ الصفّ ← أزرارُه */
    private function buttons(User $as): array
    {
        $props = $this->actingAs($as)->get(route('admin.finance.uncollected'))->assertOk()->viewData('page')['props'];

        return collect($props['rows'])->mapWithKeys(fn ($r) => [$r['key'] => $r['actions']])->all();
    }

    private function key(string $name): string
    {
        return ($this->k[$name] instanceof CustomerInvoice ? 'invoice:' : 'order:').$this->k[$name]->id;
    }

    /** ما يُرسم من الأزرار الثلاثة في كلّ صفّ — والفتحُ وحده ليس فعلًا */
    private function drawn(array $buttons): array
    {
        return collect($buttons)->map(fn ($b) => array_keys(array_filter(
            ['collect' => $b['collect'], 'edit' => $b['edit'], 'cancel' => $b['cancel']],
        )))->all();
    }

    private function mayActions(User $as): array
    {
        return $this->actingAs($as)->get(route('admin.finance.receivables'))->assertOk()
            ->viewData('page')['props']['auth']['mayActions'];
    }

    /* ═══════════ ١ — فعلٌ مسجَّلٌ كأخواته، لا يُورَث ═══════════ */

    public function test_the_action_is_registered_like_294s_and_inherited_by_nothing(): void
    {
        $this->assertSame('عرض الطلبات والفواتير غير المحصّلة', Permissions::ACTIONS[self::VIEW]);
        $this->assertArrayHasKey(self::VIEW, Permissions::ACTION_HINTS);
        $this->assertTrue(Permissions::isAction(self::VIEW));
        $this->assertSame(['admin'], Permissions::ACTION_ROLES[self::VIEW]);

        // لا يرثه قسم، ولا تمنحه هجرة، ولا يأتي مع الأقسام كلِّها
        $this->assertArrayNotHasKey(self::VIEW, Permissions::INHERITED_FROM_SECTIONS);
        foreach (Permissions::LEGACY_SECTION_ACTIONS as $section => $actions) {
            $this->assertNotContains(self::VIEW, $actions, $section);
        }
        $this->assertNotContains(self::VIEW, Permissions::withLegacyActions(Permissions::sections()));

        // ولا دورٌ غير صاحب النشاط
        foreach (array_keys(Permissions::MAP) as $role) {
            $this->assertSame($role === 'admin', Permissions::allowsAction($role, self::VIEW), $role);
        }

        // ويُعرض في «صلاحيات الموظفين» باسمه وشرحه
        $staff = $this->user('sales', ['dashboard', 'orders']);
        $props = $this->actingAs($this->owner)->get(route('admin.employees.edit', $staff->id))->assertOk()->viewData('page')['props'];
        $this->assertSame('عرض الطلبات والفواتير غير المحصّلة', $props['actions'][self::VIEW] ?? null);
        $this->assertNotEmpty($props['actionHints'][self::VIEW] ?? null);
    }

    /* ═══════════ ٢ — من لا يملكه يُردّ ولا يرى تبويبه ═══════════ */

    public function test_the_owner_sees_it_and_the_tab_is_his(): void
    {
        $this->assertTrue($this->owner->may(self::VIEW));
        $this->assertContains(self::VIEW, $this->mayActions($this->owner));
        $this->actingAs($this->owner)->get(route('admin.finance.uncollected'))->assertOk()
            ->assertInertia(fn ($p) => $p->component('Admin/Finance/Uncollected'));
    }

    public function test_staff_without_the_action_are_refused_and_never_told_of_the_tab(): void
    {
        $refused = [
            'مدير فرع بوظيفته' => $this->user('manager'),
            'محاسب بوظيفته' => $this->user('accountant'),
            'قائمة فيها المالية والمبيعات' => $this->user('sales', ['dashboard', 'finance', 'orders', 'customers']),
            // حُفظت قبل تسمية أفعال #294 — ولا يُورَث بها هذا الفعل
            'قائمة قديمة لم تُحفظ بعد التسمية' => $this->user('sales', ['dashboard', 'finance', 'orders'], null),
            'شريك دوره admin وقائمته مخصّصة' => $this->user('admin', ['dashboard', 'finance', 'orders']),
            'كل أفعال التحصيل بلا العرض' => $this->user('sales', ['dashboard', 'finance', 'orders',
                Permissions::CUSTOMER_PAYMENT_CREATE, Permissions::CUSTOMER_INVOICE_CANCEL, Permissions::CUSTOMER_CREDIT_NOTE, 'order.edit']),
        ];

        foreach ($refused as $who => $user) {
            $this->assertFalse($user->may(self::VIEW), $who);
            $this->actingAs($user)->get(route('admin.finance.uncollected'))->assertForbidden();
            $this->assertNotContains(self::VIEW, $this->mayActions($user), $who.': اسمُ الفعل وصل الشاشة فيُرسم تبويبُه');
        }

        // والفعلُ وحده بلا «المالية» لا يفتح الباب: القسمُ أوّلًا كأخواته
        $noFinance = $this->user('sales', ['dashboard', 'orders', self::VIEW]);
        $this->assertTrue($noFinance->may(self::VIEW));
        $this->actingAs($noFinance)->get(route('admin.finance.uncollected'))->assertForbidden();
    }

    /* ═══════════ ٣ — العرضُ وحده بلا أزرار، وكلُّ زرٍّ بفعله ═══════════ */

    public function test_view_alone_shows_every_row_and_no_collect_edit_or_cancel(): void
    {
        $viewer = $this->user('sales', ['dashboard', 'finance', 'orders', self::VIEW]);
        $buttons = $this->buttons($viewer);

        $this->assertEqualsCanonicalizing(array_map(fn ($n) => $this->key($n), array_keys($this->k)), array_keys($buttons));
        $this->assertSame(array_fill_keys(array_keys($buttons), []), $this->drawn($buttons));
        // ويُفتح المستندُ لأنّه يملك «المبيعات» — والفتحُ قراءة
        $this->assertNotNull($buttons[$this->key('muscat')]['open']);
    }

    public function test_granting_collect_alone_draws_only_the_collect_button(): void
    {
        $collector = $this->user('sales', ['dashboard', 'finance', 'orders', self::VIEW, Permissions::CUSTOMER_PAYMENT_CREATE]);
        $buttons = $this->buttons($collector);

        $drawn = $this->drawn($buttons);
        $this->assertSame(['collect'], $drawn[$this->key('muscat')]);
        $this->assertSame(['collect'], $drawn[$this->key('sohar')]);
        $this->assertSame(['collect'], $drawn[$this->key('cheque')]);
        // الطلبُ الذي لم يُفوتَر يُفوتَر أوّلًا — والإصدارُ فعلٌ آخر لم يُمنحه
        $this->assertSame([], $drawn[$this->key('cod')]);
        // ومتبقّي الطلب المدفوع يُحصَّل بـ`order.edit` في صفحته (`OrderEditController::collect`)
        $this->assertSame([], $drawn[$this->key('balance')]);

        $this->assertSame(route('admin.customerInvoices.show', $this->k['muscat']->id), $buttons[$this->key('muscat')]['collect']);
        // والشيكُ المعلَّقُ الذي سدّد فاتورتَه كلَّها يُصرف من شاشة الشيكات
        $this->assertSame(route('admin.finance.cheques'), $buttons[$this->key('cheque')]['collect']);
    }

    public function test_each_button_follows_its_own_action_and_nothing_else(): void
    {
        $this->shop->forceFill(['order_notes_and_edits_enabled' => true])->save();
        $base = ['dashboard', 'finance', 'orders', self::VIEW];

        $cases = [
            Permissions::CUSTOMER_CREDIT_NOTE => ['muscat' => ['edit'], 'sohar' => ['edit'], 'cheque' => ['edit'], 'cod' => [], 'balance' => []],
            Permissions::CUSTOMER_INVOICE_CANCEL => ['muscat' => ['cancel'], 'sohar' => ['cancel'], 'cheque' => ['cancel'], 'cod' => [], 'balance' => []],
            'order.edit' => ['muscat' => [], 'sohar' => [], 'cheque' => [], 'cod' => ['edit'], 'balance' => ['collect', 'edit']],
            Permissions::PREPARATION_CANCEL => ['muscat' => [], 'sohar' => [], 'cheque' => [], 'cod' => ['cancel'], 'balance' => ['cancel']],
            // والطلبُ الذي لم يُفوتَر يُحصَّل بعد فوترته من كشف حساب عميله: الإصدارُ والتحصيلُ معًا
            Permissions::CUSTOMER_INVOICE_ISSUE.'+'.Permissions::CUSTOMER_PAYMENT_CREATE => ['muscat' => ['collect'], 'sohar' => ['collect'], 'cheque' => ['collect'], 'cod' => ['collect'], 'balance' => []],
            Permissions::CUSTOMER_INVOICE_ISSUE => ['muscat' => [], 'sohar' => [], 'cheque' => [], 'cod' => [], 'balance' => []],
        ];

        foreach ($cases as $grant => $expect) {
            $staff = $this->user('sales', [...$base, ...explode('+', $grant)]);
            $drawn = $this->drawn($this->buttons($staff));

            foreach ($expect as $name => $want) {
                $this->assertSame($want, $drawn[$this->key($name)], "{$grant} ← {$name}");
            }
        }

        $both = $this->user('sales', [...$base, Permissions::CUSTOMER_INVOICE_ISSUE, Permissions::CUSTOMER_PAYMENT_CREATE]);
        $this->assertSame(
            route('admin.finance.customerStatement', $this->customer->id),
            $this->buttons($both)[$this->key('cod')]['collect'],
        );
    }

    public function test_without_the_sales_section_no_document_opens_and_only_the_cheque_screen_is_offered(): void
    {
        $staff = $this->user('sales', ['dashboard', 'finance', self::VIEW, Permissions::CUSTOMER_PAYMENT_CREATE,
            Permissions::CUSTOMER_INVOICE_CANCEL, 'order.edit']);
        $buttons = $this->buttons($staff);

        $this->assertSame([null], collect($buttons)->pluck('open')->unique()->values()->all());
        $this->assertSame(['cheque' => ['collect']], array_filter([
            'muscat' => $this->drawn($buttons)[$this->key('muscat')],
            'cheque' => $this->drawn($buttons)[$this->key('cheque')],
            'cod' => $this->drawn($buttons)[$this->key('cod')],
        ]));
    }

    public function test_a_staff_member_tied_to_one_branch_is_offered_collection_only_there(): void
    {
        $staff = $this->user('sales', ['dashboard', 'finance', 'orders', self::VIEW, Permissions::CUSTOMER_PAYMENT_CREATE]);
        $staff->branches()->attach($this->sohar->id);
        $buttons = $this->buttons($staff->fresh());

        // كما يردّ `CustomerInvoiceController::pay`: فاتورةُ فرعٍ لست مُسنَدًا إليه لا تُحصَّل منك
        $this->assertNull($buttons[$this->key('muscat')]['collect']);
        $this->assertNotNull($buttons[$this->key('sohar')]['collect']);
    }

    public function test_the_owner_may_grant_it_by_name_and_it_is_written_as_sent(): void
    {
        $staff = $this->user('sales', ['dashboard', 'finance', 'orders']);
        $this->assertFalse($staff->may(self::VIEW));
        $this->assertContains(self::VIEW, Permissions::grantable($this->owner));

        // ومن لا يملكه لا يمنحه — مديرُ الفرع بوظيفته
        $this->assertNotContains(self::VIEW, Permissions::grantable($this->user('manager')));

        $staff->forceFill(['permissions' => [...$staff->permissions, self::VIEW]])->save();
        $this->assertTrue($staff->fresh()->may(self::VIEW));
        $this->actingAs($staff->fresh())->get(route('admin.finance.uncollected'))->assertOk();
        $this->assertContains(self::VIEW, $this->mayActions($staff->fresh()));
    }
}
