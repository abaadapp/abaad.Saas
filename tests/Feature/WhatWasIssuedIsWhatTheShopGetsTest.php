<?php

namespace Tests\Feature;

use App\Models\AddonOrder;
use App\Models\Business;
use App\Models\BusinessAddon;
use App\Models\CrmLead;
use App\Models\Invoice;
use App\Models\Plan;
use App\Models\Setting;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Models\Subscription;
use App\Models\SubscriptionAddon;
use App\Models\SubscriptionAgreement;
use App\Support\Addons\AddonOrders;
use App\Support\Addons\Catalog;
use App\Support\Addons\Entitlements;
use App\Support\Addons\IntegrationAddons;
use App\Support\Addons\PricingPolicy;
use App\Support\Agreements\Agreement;
use App\Support\Billing;
use App\Support\PlanFeatures;
use App\Support\PlanLimits;
use App\Support\Signup\SignupDocuments;
use App\Support\Signup\SignupFile;
use App\Support\Signup\SignupQuote;
use App\Support\Signup\SignupRequests;
use DomainException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Tests\Support\SignupRequestFixtures;
use Tests\TestCase;

/**
 * ملاحظاتُ المراجعة الثانية — كلُّ ملاحظةٍ باختبارها.
 *
 * ١ نقطةُ البيع · ٢ مطابقةُ الاتفاق والوثيقة · ٣ تثبيتُ الأسعار والاستحقاقات · ٥ الإجماليُّ صفر
 * ٦ الزائدُ والإلغاءُ بعد السداد · ٧ أرشفةُ PDF · ٨ المعروضُ هو المحكومُ به · ٩ التجديد.
 * (٤ التزامن على PostgreSQL بعمليّتين في `TwoHandsOnOneSignupRequestMakeOneOfEverythingTest`.)
 */
class WhatWasIssuedIsWhatTheShopGetsTest extends TestCase
{
    use RefreshDatabase;
    use SignupRequestFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Storage::fake('local');
        $this->seedPlans();
        // اختبارُ تفريغٍ سابقٌ في قسم PostgreSQL يمحو ما زرعته الهجرة — فتُزرع من جديد
        IntegrationAddons::seed();
        $this->launch();
    }

    private function create(SignupRequest $r, string $user = 'nada'): Business
    {
        return SignupRequests::create($r->fresh(), $user, 'Pa55word!x', $this->platform)['business'];
    }

    /* ═══════════════════ ١ — نقطةُ البيع ═══════════════════ */

    public function test_a_basic_shop_from_a_signup_request_has_no_till_with_the_launch_switch_on(): void
    {
        $b = $this->create($this->ready());

        $this->assertSame(PricingPolicy::ADDONS, $b->pricing_policy);
        $this->assertFalse(PlanFeatures::allows($b, Catalog::POS));
        $this->assertFalse(PlanFeatures::allowsPosRecords($b));
    }

    public function test_a_basic_shop_from_a_signup_request_has_no_till_with_the_launch_switch_off(): void
    {
        // المفتاحُ مطفأ: المتجرُ على السياسة السابقة — وكانت تفتح نقطةَ البيع لكلّ متجرٍ بلا اتفاقٍ صريح
        $this->shutLaunch();
        $b = $this->create($this->ready());

        $this->assertSame(PricingPolicy::LEGACY, $b->pricing_policy);
        $this->assertFalse(PlanFeatures::allows($b, Catalog::POS), 'legacy policy must not hand a new Basic shop the till');
        $this->assertFalse(SubscriptionAgreement::where('business_id', $b->id)->value('features')[Catalog::POS]);
    }

    public function test_the_till_opens_only_by_purchase_grant_or_an_explicit_custom_agreement(): void
    {
        $this->shutLaunch();

        // مكتوبةٌ في اتفاقٍ مخصّص
        $custom = $this->create($this->ready(['agreement' => ['custom' => true, 'features' => ['pos' => true], 'reason' => 'ضمن الاتفاق']]));
        $this->assertTrue(PlanFeatures::allows($custom, Catalog::POS));

        // مشتراةٌ إضافةً في العرض
        $bought = $this->create($this->ready([
            'business' => ['name' => 'ثانٍ'], 'owner' => ['phone' => '9555 2222'],
            'addons' => [['addon_id' => $this->addon('pos')->id, 'unit_price' => 2.5]],
        ]), 'bought');
        $this->assertTrue(PlanFeatures::allows($bought, Catalog::POS));

        // ممنوحةٌ بعد الإنشاء
        $plain = $this->create($this->ready(['business' => ['name' => 'ثالث'], 'owner' => ['phone' => '9555 3333']]), 'plain');
        $this->assertFalse(PlanFeatures::allows($plain, Catalog::POS));
        AddonOrders::grant($plain, $this->addon('pos'), 1, now()->addMonth()->toDateString(), 'منحةٌ من الإدارة للتجربة', $this->platform);
        $this->assertTrue(PlanFeatures::allows($plain->fresh(), Catalog::POS));
    }

    public function test_one_signup_invoice_carries_every_addon_of_the_agreement(): void
    {
        // كان فهرسُ `addon_orders.invoice_id` فريدًا: شركةٌ بإضافتين تسقط عند الإنشاء برسالة «أُضيفت للتوّ»
        $shop = $this->create($this->ready([
            'addons' => [
                ['addon_id' => $this->addon('pos')->id, 'unit_price' => 2.5],
                ['addon_id' => $this->addon('loyalty')->id, 'unit_price' => 1.5],
            ],
        ]), 'two');

        $invoice = Invoice::where('business_id', $shop->id)->sole();
        $this->assertSame(2, AddonOrder::where('invoice_id', $invoice->id)->count(), 'two add-ons, one invoice');
        $this->assertTrue(PlanFeatures::allows($shop, Catalog::POS));
        $this->assertTrue(PlanFeatures::allows($shop, 'loyalty'));
    }

    public function test_an_existing_shop_keeps_its_till_and_other_plans_keep_theirs(): void
    {
        $this->shutLaunch();
        [$old] = $this->shop('basic', 'old@shop.om');
        $this->assertTrue(PlanFeatures::allows($old, Catalog::POS), 'an existing customer loses nothing');

        // وغيرُ الأساسيّة من طلب تسجيل: نقطةُ البيع فيها كما كانت
        $pro = $this->create($this->ready(['subscription' => ['plan_id' => $this->plans['professional']->id], 'pricing' => ['plan_price' => 30]]));
        $this->assertTrue(PlanFeatures::allows($pro, Catalog::POS));
    }

    public function test_the_old_paths_follow_the_launch_switch_and_basic_has_no_till_once_it_is_on(): void
    {
        // التسجيلُ الذاتيّ ومسارُ الإنشاء القديم يكتبان الشركةَ مباشرةً: سياستُها من مفتاح الإطلاق
        $on = Business::create(['name' => 'ذاتيّ', 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => $this->plans['basic']->id]);
        $this->assertSame(PricingPolicy::ADDONS, $on->pricing_policy);
        $this->assertFalse(PlanFeatures::allows($on, Catalog::POS));
    }

    /* ═══════════════════ ٢ — مطابقةُ الاتفاق والوثيقة ═══════════════════ */

    public function test_swapping_one_feature_for_another_at_the_same_total_voids_the_document_and_the_approval(): void
    {
        $r = $this->approved(['agreement' => ['custom' => true, 'features' => ['loyalty' => true, 'website' => false]]]);
        $old = $r->currentDocument();
        $this->assertSame('approved', $r->approval_status);
        $total = (float) $r->total;

        $r = $this->edit($r, ['agreement' => ['features' => ['loyalty' => false, 'website' => true]]]);

        $this->assertEquals($total, (float) SignupQuote::build($r->payload)['total'], 'the total did not move');
        $this->assertSame('outdated', $r->document_status);
        $this->assertSame('pending', $r->approval_status);
        $this->assertNull($r->approved_document_id);
        $this->assertSame(SignupRequests::DRAFT, $r->status);
        $this->assertFalse(SignupRequests::documentMatches($r));

        // لا سدادَ ولا اعتمادَ ولا إنشاءَ على وثيقةٍ غير مطابقة
        foreach ([
            fn () => SignupRequests::recordPayment($r, $total, 'نقدًا', null, $this->platform),
            fn () => SignupRequests::approve($r, $this->platform),
            fn () => SignupRequests::create($r, 'nada', 'Pa55word!x', $this->platform),
        ] as $refused) {
            try {
                $refused();
                $this->fail('acted on a document that no longer matches');
            } catch (DomainException) {
                $this->addToAssertionCount(1);
            }
        }

        // مراجعةٌ جديدةٌ بسبب — والقديمةُ محفوظةٌ كما صدرت
        try {
            SignupDocuments::issue($r, $this->platform);
            $this->fail('a revision without a reason');
        } catch (ValidationException) {
            $this->addToAssertionCount(1);
        }
        $new = SignupDocuments::issue($r, $this->platform, 'بدّل العميلُ الولاءَ بالموقع');
        $this->assertSame(2, $new->revision);
        $this->assertSame('superseded', $old->fresh()->status);
        $this->assertSame($old->snapshot_hash, $old->fresh()->snapshot_hash);
        $this->assertSame('pending', $r->fresh()->approval_status, 'a new revision is never approved by an old approval');

        $r = SignupRequests::approve($r->fresh(), $this->platform);
        $this->assertSame($new->id, $r->approved_document_id);
    }

    public function test_every_commercial_element_counts_not_only_the_total(): void
    {
        $pos = $this->addon('pos');
        $own = $this->addon('whatsapp_own_number');
        $base = ['agreement' => ['custom' => true, 'limits' => ['branches' => ['mode' => 'custom', 'value' => 2]]],
            'addons' => [['addon_id' => $pos->id, 'unit_price' => 3]]];

        $changes = [
            'a limit' => ['agreement' => ['limits' => ['branches' => ['mode' => 'custom', 'value' => 5]]]],
            'the cycle' => ['subscription' => ['cycle' => 'yearly'], 'pricing' => ['plan_price' => 4.9]],
            'the customer name' => ['business' => ['name' => 'زهور الندى الجديدة']],
            'the owner phone' => ['owner' => ['phone' => '9777 0000']],
            'the renewal price' => ['pricing' => ['renewal_price' => 9]],
            'a per-addon setup fee' => ['addons' => [['addon_id' => $pos->id, 'unit_price' => 3, 'setup_fee' => 0.5]]],
            'the public notes' => ['document' => ['public_notes' => 'يُسلَّم خلال أسبوع']],
        ];
        foreach ($changes as $what => $over) {
            $r = $this->approved($base + ['owner' => ['phone' => '9'.random_int(1000000, 9999999)]]);
            $r = $this->edit($r, $over);
            $this->assertSame('outdated', $r->document_status, "changing $what must void the document");
            $this->assertSame('pending', $r->approval_status, "changing $what must void the approval");
        }

        // إضافةٌ بأخرى بالسعر نفسِه: الإجماليُّ ثابتٌ والاتفاقُ غيرُه
        $r = $this->approved(['subscription' => ['plan_id' => $this->plans['professional']->id], 'pricing' => ['plan_price' => 20],
            'agreement' => ['custom' => true], 'addons' => [['addon_id' => $own->id, 'unit_price' => 3]], 'owner' => ['phone' => '9444 1111']]);
        $branches = $this->addon('extra_branch');
        $r->update(['payload' => array_replace($r->payload, ['addons' => [['addon_id' => $branches->id, 'unit_price' => 3, 'quantity' => 1]]])]);
        $r = $this->edit($r, []);
        $this->assertSame('outdated', $r->document_status);

        // وما ليس من الاتفاق لا يُسقط شيئًا: ملاحظاتٌ داخليّةٌ واسمُ المستخدم
        $r = $this->approved(['owner' => ['phone' => '9444 2222']]);
        $r = $this->edit($r, ['agreement' => ['internal_notes' => 'اتّصل به الخميس'], 'owner' => ['login_username' => 'another']]);
        $this->assertSame('issued', $r->document_status);
        $this->assertSame('approved', $r->approval_status);
    }

    public function test_going_back_to_the_issued_terms_restores_the_document_but_not_the_approval(): void
    {
        $r = $this->approved();
        $r = $this->edit($r, ['pricing' => ['setup_fee' => 7]]);
        $this->assertSame('outdated', $r->document_status);

        $r = $this->edit($r, ['pricing' => ['setup_fee' => null]]);
        $this->assertSame('issued', $r->document_status);
        $this->assertSame('pending', $r->approval_status);
        $this->assertSame(SignupRequests::AWAITING_APPROVAL, $r->status);
        $this->assertSame(1, SignupRequestDocument::count());
    }

    public function test_a_paid_agreement_is_not_edited(): void
    {
        $r = $this->ready();

        try {
            $this->edit($r, ['pricing' => ['setup_fee' => 3]]);
            $this->fail('edited a paid agreement');
        } catch (DomainException $e) {
            $this->assertStringContainsString('سُجّل سدادُ', $e->getMessage());
        }
        $this->assertSame('paid', $r->fresh()->payment_status);
        $this->assertArrayNotHasKey('setup_fee', $r->fresh()->payload['pricing'] ?? []);

        // ولا وثيقةَ جديدةً فوق سدادٍ مسجَّل
        $this->expectException(DomainException::class);
        SignupDocuments::issue($r->fresh(), $this->platform, 'تعديلٌ بعد السداد');
    }

    /* ═══════════════════ ٣ — تثبيتُ الأسعار والاستحقاقات ═══════════════════ */

    public function test_a_plan_price_change_after_issue_changes_nothing_that_was_agreed(): void
    {
        $r = $this->issued();
        $this->assertEquals(4.9, (float) $r->total);

        PricingPolicy::setPlanPrice($this->plans['basic'], PricingPolicy::ADDONS, 9.000, 90.000);

        // الحفظُ بلا تعديلٍ لا يعيد تسعيرَ ما صدر، والوثيقةُ ما زالت مطابقة
        $r = $this->edit($r, []);
        $this->assertSame('issued', $r->document_status);
        $this->assertEquals(4.9, (float) $r->total);
        $this->assertSame($r->currentDocument()->id, SignupDocuments::issue($r, $this->platform)->id);

        $r = SignupRequests::approve($r, $this->platform);
        SignupRequests::recordPayment($r, 4.9, 'نقدًا', null, $this->platform);
        $b = $this->create($r);

        $this->assertEquals(4.9, (float) Invoice::where('business_id', $b->id)->value('amount'));
        $this->assertEquals(4.9, Billing::price($b, 'monthly'), 'renewal is the agreed one, not the new catalog price');
        $this->assertEquals(4.9, (float) SubscriptionAgreement::where('business_id', $b->id)->value('agreed_total'));
    }

    public function test_an_addon_repriced_renamed_and_retyped_after_payment_is_activated_as_agreed(): void
    {
        $pos = $this->addon('pos');
        $r = $this->ready(['addons' => [['addon_id' => $pos->id]]]);
        $agreed = (float) collect($r->currentDocument()->snapshot['quote']['lines'])->firstWhere('type', 'addon')['unit'];
        $name = $pos->name;
        $total = (float) $r->total;

        $pos->update(['monthly_price' => 99, 'yearly_price' => 990, 'name' => 'اسمٌ آخر', 'pricing' => Catalog::QUOTE]);

        $b = $this->create($r);

        $order = AddonOrder::where('business_id', $b->id)->firstOrFail();
        $this->assertEquals($agreed, (float) $order->unit_price);
        $this->assertSame(Catalog::PAID, $order->pricing, 'the pricing type of the day it was issued');
        $this->assertEquals($agreed, (float) BusinessAddon::where('business_id', $b->id)->value('unit_price'));
        $this->assertEquals($total, (float) Invoice::where('business_id', $b->id)->value('amount'));
        $this->assertSame($name, collect($r->currentDocument()->snapshot['quote']['lines'])->firstWhere('type', 'addon')['name'], 'the document keeps the name it was issued with');
        $this->assertTrue(PlanFeatures::allows($b, Catalog::POS));
    }

    public function test_an_addon_that_became_included_after_payment_does_not_block_the_shop(): void
    {
        $pos = $this->addon('pos');
        $r = $this->ready(['addons' => [['addon_id' => $pos->id]]]);
        $pos->plans()->syncWithoutDetaching([$this->plans['basic']->id => ['mode' => Catalog::INCLUDED]]);
        Entitlements::flush();

        $b = $this->create($r);
        $this->assertSame(1, AddonOrder::where('business_id', $b->id)->where('status', AddonOrders::PAID)->count());
    }

    public function test_public_plan_limits_and_capabilities_changed_after_issue_do_not_move_the_shop(): void
    {
        $plan = $this->plans['basic'];
        $r = $this->ready();
        $shown = $r->currentDocument()->snapshot['quote'];
        $caps = collect($shown['limits'])->pluck('value', 'key');
        $open = collect($shown['features'])->pluck('key')->all();

        $plan->update([
            'max_branches' => 99, 'max_employees' => 99, 'max_products' => null,
            'capabilities' => array_values(array_unique([...(array) $plan->capabilities, 'reports_advanced', 'custom_permissions', 'integrations'])),
        ]);

        $b = $this->create($r);

        foreach (['branches', 'employees', 'products'] as $key) {
            $this->assertSame($caps[$key], PlanLimits::cap($b, $key), "$key cap is the one on the document");
        }
        foreach (Agreement::customizable() as $key) {
            $this->assertSame(in_array($key, $open, true), PlanFeatures::allows($b, $key), "$key is as the document showed");
        }
    }

    public function test_the_pricing_policy_is_the_one_of_the_issue_day(): void
    {
        $r = $this->ready();
        $this->assertSame(PricingPolicy::ADDONS, $r->currentDocument()->snapshot['terms']['policy']);

        $this->shutLaunch();
        $b = $this->create($r);

        $this->assertSame(PricingPolicy::ADDONS, $b->pricing_policy);
        $this->assertSame(PricingPolicy::LEGACY, PricingPolicy::forNewMerchant());
    }

    public function test_after_an_upgrade_what_came_from_the_plan_follows_the_new_plan_and_what_was_custom_stays(): void
    {
        $b = $this->create($this->ready(['agreement' => ['custom' => true, 'features' => ['loyalty' => false],
            'limits' => ['employees' => ['mode' => 'custom', 'value' => 3]]]]));
        $this->assertFalse(PlanFeatures::allows($b, Catalog::POS));

        $b->update(['plan_id' => $this->plans['professional']->id]);
        Agreement::flush();
        $b = $b->fresh();

        $this->assertSame(Agreement::planGives($b->plan, Catalog::POS, PricingPolicy::of($b)), PlanFeatures::allows($b, Catalog::POS));
        $this->assertFalse(PlanFeatures::allows($b, 'loyalty'), 'closed by the custom agreement — stays closed');
        $this->assertSame(3, PlanLimits::cap($b, 'employees'));
        $this->assertSame($this->plans['professional']->max_branches ? (int) $this->plans['professional']->max_branches : null, PlanLimits::cap($b, 'branches'));
    }

    /* ═══════════════════ ٥ — الإجماليُّ صفر ═══════════════════ */

    public function test_a_fully_discounted_agreement_starts_the_subscription_without_claiming_a_payment(): void
    {
        $pos = $this->addon('pos');
        $r = $this->issued(['pricing' => ['discount' => ['type' => 'percent', 'value' => 100], 'renewal_price' => 6],
            'addons' => [['addon_id' => $pos->id, 'unit_price' => 2]]]);
        $this->assertEquals(0.0, (float) $r->total);

        $r = SignupRequests::approve($r, $this->platform);
        $this->assertSame(SignupRequests::READY, $r->status, 'nothing to wait for');
        $this->assertSame('waived', $r->payment_status);
        $this->assertNull($r->paid_at);

        $b = $this->create($r);

        $this->assertSame('نشط', $b->status);
        $this->assertTrue($b->ends_at->isFuture());
        $invoice = Invoice::where('business_id', $b->id)->firstOrFail();
        $this->assertEquals(0.0, (float) $invoice->amount);
        $this->assertStringContainsString('بلا مقابل', (string) $invoice->note);
        $sub = Subscription::where('business_id', $b->id)->firstOrFail();
        $this->assertSame(Billing::SUB_ACTIVE, $sub->status);
        $this->assertSame('بلا مقابل', $sub->payment_status);
        $this->assertNull($r->fresh()->paid_amount, 'no money was recorded as received');
        $this->assertSame('waived', $r->fresh()->payment_status);

        // والاستحقاقُ فُعِّل بسعره المتَّفق للتجديد — والتجديدُ بما اتُّفق عليه
        $this->assertTrue(PlanFeatures::allows($b, Catalog::POS));
        $this->assertEquals(2.0, (float) BusinessAddon::where('business_id', $b->id)->value('unit_price'));
        $this->assertEquals(6.0, Billing::price($b, 'monthly'));
        $this->assertSame(0, Invoice::where('business_id', $b->id)->where('status', Billing::UNPAID)->count());
    }

    public function test_a_custom_zero_price_and_free_addons_are_ready_without_payment(): void
    {
        $r = $this->approved(['pricing' => ['plan_price' => 0]]);
        $this->assertSame(SignupRequests::READY, $r->status);

        try {
            SignupRequests::recordPayment($r, 0, 'نقدًا', null, $this->platform);
            $this->fail('recorded a payment of nothing');
        } catch (DomainException) {
            $this->addToAssertionCount(1);
        }

        $b = $this->create($r);
        $this->assertSame('نشط', $b->status);
        $this->assertNotSame(Business::AWAITING_PAYMENT, $b->status);
    }

    /* ═══════════════════ ٦ — الزائدُ والإلغاءُ بعد السداد ═══════════════════ */

    public function test_an_overpayment_is_refused_until_acknowledged_then_kept_as_refund_due(): void
    {
        $r = $this->approved();

        try {
            SignupRequests::recordPayment($r, 10, 'تحويل بنكي', 'T1', $this->platform);
            $this->fail('swallowed an overpayment');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('amount', $e->errors());
        }
        $this->assertSame('unpaid', $r->fresh()->payment_status);

        $r = SignupRequests::recordPayment($r, 10, 'تحويل بنكي', 'T1', $this->platform, true);
        $this->assertEquals(10.0, (float) $r->paid_amount);
        $this->assertEquals(5.1, (float) $r->overpaid_amount);
        $this->assertSame('refund_due', $r->settlement_status);
        $this->assertEquals(5.1, (float) $r->settlement_amount);

        // والفاتورةُ الرسميّة بمبلغ الوثيقة وحدَه — الزائدُ ليس إيرادًا
        $b = $this->create($r);
        $this->assertEquals(4.9, (float) Invoice::where('business_id', $b->id)->sum('amount'));

        $r = SignupRequests::settle($r->fresh(), 'تحويل بنكي', 'RF-9', 'أُعيد الزائد', $this->platform);
        $this->assertSame('refunded', $r->settlement_status);
        $this->assertNotNull($r->settled_at);

        $this->expectException(DomainException::class);
        SignupRequests::settle($r, 'نقدًا', null, null, $this->platform);
    }

    public function test_cancelling_a_paid_request_keeps_the_money_visible_until_it_is_refunded(): void
    {
        $r = $this->ready();
        $r = SignupRequests::cancel($r, 'تراجع العميل بعد السداد', $this->platform);

        $this->assertSame(SignupRequests::CANCELLED, $r->status);
        $this->assertSame('paid', $r->payment_status, 'the payment is not erased');
        $this->assertEquals(4.9, (float) $r->paid_amount);
        $this->assertSame('refund_due', $r->settlement_status);
        $this->assertEquals(4.9, (float) $r->settlement_amount);
        $this->assertSame(0, Invoice::count(), 'no official invoice existed — no revenue to reverse');
        $this->assertSame(0, Business::count());

        $page = $this->actingAs($this->platform)->get(route('super-admin.signup-requests.index'))->assertOk()->viewData('page');
        $this->assertSame('refund_due', $page['props']['requests']['data'][0]['settlement_status']);
        $this->assertEquals(4.9, $page['props']['requests']['data'][0]['settlement_amount']);

        $this->actingAs($this->platform)->postJson(route('super-admin.signup-requests.settle', $r->id), ['method' => 'تحويل بنكي', 'reference' => 'RF-1'])
            ->assertOk()->assertJsonPath('settlement.status', 'refunded');

        // ولا شركةَ من طلبٍ ملغى
        $this->expectException(DomainException::class);
        SignupRequests::create($r->fresh(), 'nada', 'Pa55word!x', $this->platform);
    }

    /* ═══════════════════ ٧ — أرشفةُ PDF ═══════════════════ */

    public function test_an_archive_failure_is_said_not_swallowed_and_can_be_retried(): void
    {
        $r = $this->draft();
        // قرصٌ لا يُكتب عليه: الإصدارُ ينجح والأرشفةُ تفشل — ويُقال ذلك
        $disk = \Mockery::mock(Storage::disk('local'))->makePartial();
        $disk->shouldReceive('put')->andReturn(false);
        Storage::set('local', $disk);

        $doc = SignupDocuments::issue($r, $this->platform);

        $this->assertSame(SignupDocuments::PDF_FAILED, $doc->pdf_status);
        $this->assertNotNull($doc->pdf_error);
        $this->assertNull($doc->pdf_path);
        $this->assertNull(SignupDocuments::archived($doc));
        $this->assertSame('issued', $r->fresh()->document_status, 'the document itself was issued');

        $this->actingAs($this->platform)->postJson(route('super-admin.signup-requests.archive', [$r->id, $doc->id]))->assertStatus(422);

        // عاد القرص: تُعاد الأرشفة فتنجح
        Storage::fake('local');
        $this->actingAs($this->platform)->postJson(route('super-admin.signup-requests.archive', [$r->id, $doc->id]))
            ->assertOk()->assertJsonPath('document.pdf_status', 'archived');
        $doc = $doc->fresh();
        $this->assertNotNull(SignupDocuments::archived($doc));
        $this->assertSame(hash('sha256', Storage::disk('local')->get($doc->pdf_path)), $doc->pdf_sha256);
    }

    public function test_the_archived_file_is_served_as_the_original_and_a_tampered_one_is_not(): void
    {
        $r = $this->issued();
        $doc = $r->currentDocument();
        $this->assertSame(SignupDocuments::PDF_ARCHIVED, $doc->pdf_status);

        $this->actingAs($this->platform)->get(route('super-admin.signup-requests.pdf', [$r->id, $doc->id]))
            ->assertOk()->assertHeader('X-Document-Origin', 'archived');

        // ملفٌّ تغيّر على القرص: لا يُقدَّم على أنّه الأصل
        Storage::disk('local')->put($doc->pdf_path, '%PDF-tampered');
        $this->assertNull(SignupDocuments::archived($doc->fresh()));

        // ولا رابطَ عامًّا للملفّ ولا مسارَه في ما يصل الشاشة
        $detail = $this->actingAs($this->platform)->putJson(route('super-admin.signup-requests.update', $r->id), ['payload' => $r->payload])->assertOk();
        $this->assertStringNotContainsString('signup-requests/'.$r->ref, $detail->getContent());
    }

    /* ═══════════════════ ٨ — المعروضُ هو المحكومُ به ═══════════════════ */

    public function test_what_the_document_shows_is_exactly_what_the_guards_answer(): void
    {
        $cases = [
            'plain basic' => [],
            'custom opens and closes' => ['agreement' => ['custom' => true, 'features' => ['pos' => true, 'loyalty' => false, 'reports_advanced' => true],
                'limits' => ['branches' => ['mode' => 'custom', 'value' => 4], 'products' => ['mode' => 'unlimited']]]],
            'bought addons' => ['addons' => [['addon_id' => $this->addon('pos')->id, 'unit_price' => 2]]],
        ];
        $n = 0;
        foreach ($cases as $what => $over) {
            $n++;
            $r = $this->ready($over + ['owner' => ['phone' => '9300 000'.$n], 'business' => ['name' => 'متجر '.$n]]);
            $quote = $r->currentDocument()->snapshot['quote'];
            $open = collect($quote['features'])->pluck('key')->all();
            $caps = collect($quote['limits'])->keyBy('key');

            $b = $this->create($r, 'shop'.$n);

            foreach (Agreement::customizable() as $key) {
                $this->assertSame(in_array($key, $open, true), PlanFeatures::allows($b, $key), "$what: $key shown ≠ enforced");
            }
            foreach (Agreement::LIMIT_KEYS as $key) {
                $this->assertSame($caps[$key]['unlimited'] ? null : $caps[$key]['value'], PlanLimits::cap($b, $key), "$what: $key cap shown ≠ enforced");
            }
        }
    }

    public function test_extra_branches_bought_as_an_addon_raise_the_shown_cap_after_creation(): void
    {
        $extra = $this->addon('extra_branch');
        $r = $this->ready(['subscription' => ['plan_id' => $this->plans['professional']->id], 'pricing' => ['plan_price' => 20],
            'addons' => [['addon_id' => $extra->id, 'quantity' => 2, 'unit_price' => 1]]]);
        $base = collect($r->currentDocument()->snapshot['quote']['limits'])->firstWhere('key', 'branches')['value'];

        $b = $this->create($r);
        $this->assertSame($base + 2, PlanLimits::cap($b, 'branches'));
    }

    public function test_enterprise_features_without_more_than_one_branch_are_refused(): void
    {
        $this->expectException(ValidationException::class);
        $this->draft(['agreement' => ['custom' => true, 'features' => ['enterprise_transfers' => true],
            'limits' => ['branches' => ['mode' => 'custom', 'value' => 1]]]]);
    }

    /* ═══════════════════ ٩ — التجديد ═══════════════════ */

    public function test_the_renewal_shown_is_what_the_system_bills_and_nothing_is_counted_twice(): void
    {
        $pos = $this->addon('pos');
        $r = $this->ready([
            'pricing' => ['setup_fee' => 10, 'discount' => ['type' => 'fixed', 'value' => 2], 'renewal_price' => 6],
            'addons' => [['addon_id' => $pos->id, 'unit_price' => 2.5, 'setup_fee' => 1.5, 'usage_fee' => 0.01, 'usage_unit' => 'لكل عمليّة']],
        ]);
        $q = $r->currentDocument()->snapshot['quote'];
        $rb = $q['renewal_breakdown'];

        // الدورةُ الأولى: باقة ٤٫٩ + كاشير ٢٫٥ + تأسيسُه ١٫٥ + تأسيسٌ ١٠ − خصم ٢ = ١٦٫٩
        $this->assertEquals(18.9, $q['subtotal']);
        $this->assertEquals(16.9, $q['total']);
        // التجديد: باقةٌ بسعر تجديدها ٦ + كاشير ٢٫٥ — بلا تأسيسٍ ولا خصم الدورة الأولى ولا رسومِ استخدام
        $this->assertEquals(6.0, $rb['plan']);
        $this->assertEquals(2.5, $rb['addons_total']);
        $this->assertEquals(8.5, $rb['total']);
        $this->assertEquals(11.5, $rb['one_time']);
        $this->assertEquals(2.0, $rb['first_cycle_discount']);
        $this->assertEquals($q['renewal'], $rb['total']);
        $this->assertSame([['addon_id' => $pos->id, 'name' => $pos->name, 'rate' => 0.01, 'per' => 'لكل عمليّة']], $q['usage']);
        $this->assertEquals($rb['total'], (float) $r->renewal_amount);

        $b = $this->create($r);

        // ما يفوتره النظامُ فعلًا: تجديدُ الباقة + تجديدُ الإضافة = المعروض
        $planRenewal = Billing::renew($b->fresh(), 'monthly')['invoice'];
        $addonRenewal = AddonOrders::renew(BusinessAddon::where('business_id', $b->id)->firstOrFail());
        $this->assertEquals($rb['plan'], (float) $planRenewal->amount);
        $this->assertEquals($rb['addons_total'], (float) $addonRenewal->amount);
        $this->assertEquals($rb['total'], (float) $planRenewal->amount + (float) $addonRenewal->amount);

        // وفاتورةُ الإنشاء واحدةٌ بالإجمالي — لا فاتورةَ لكلّ إضافة
        $this->assertSame(1, Invoice::where('business_id', $b->id)->where('status', Billing::PAID)->count());
        $this->assertEquals(16.9, (float) Invoice::where('business_id', $b->id)->where('status', Billing::PAID)->value('amount'));
    }

    public function test_tax_is_off_until_set_and_is_not_claimed_on_renewal(): void
    {
        $this->assertFalse(SignupQuote::build($this->payload())['tax']['applicable']);

        Setting::updateOrCreate(['business_id' => null, 'key' => 'platform_vat_rate'], ['value' => '5']);
        $q = SignupQuote::build($this->payload());
        $this->assertEquals(0.245, $q['tax']['amount']);
        $this->assertEquals(5.145, $q['total']);
        $this->assertEquals(4.9, $q['renewal'], 'renewal invoices carry no tax today — so none is shown');
        $this->assertFalse($q['renewal_breakdown']['tax_on_renewal']);
    }

    /* ═══════════════════ التكاملاتُ المدفوعة والكتالوج ═══════════════════ */

    /**
     * كانت «غيرَ معروضةٍ للبيع» حتى قرّر المالك (2026-12-16) أن تُطلب «حسب الطلب» من الكتالوج في كلّ الباقات:
     * معروضةٌ للطلب، بلا سعرٍ يُعتمد — فلا تسري إلّا بعرضٍ يسعّره مديرُ المنصّة وفاتورةٍ تُسدَّد.
     */
    public function test_the_three_integrations_are_in_the_catalog_for_every_plan_on_request_and_unpriced(): void
    {
        foreach (['whatsapp_business_app', 'whatsapp_api', 'instagram'] as $code) {
            $addon = SubscriptionAddon::where('code', $code)->first();
            $this->assertNotNull($addon, "$code is seeded by the migration");
            $this->assertTrue((bool) $addon->for_sale);
            $this->assertTrue((bool) $addon->for_new_merchants);
            $this->assertSame(Catalog::QUOTE, $addon->pricing);
            $this->assertNull($addon->monthly_price);
            $this->assertNull($addon->yearly_price);
        }
        // والإطلاقُ لا ينكسر بها: شرطُه يفحص المعروضَ للبيع وحدَه
        $this->assertSame([], PricingPolicy::blockers());
    }

    public function test_an_integration_enters_a_quote_only_with_an_explicit_agreed_price(): void
    {
        $ig = SubscriptionAddon::where('code', 'instagram')->firstOrFail();
        $ig->plans()->syncWithoutDetaching(Plan::pluck('id')->mapWithKeys(fn ($id) => [$id => ['mode' => Catalog::ELIGIBLE]])->all());

        try {
            SignupQuote::build($this->payload(['addons' => [['addon_id' => $ig->id]]]));
            $this->fail('an unpriced integration entered a quote');
        } catch (DomainException $e) {
            // معروضةٌ للطلب الآن — والعرضُ ما زال يرفضها بلا سعرٍ صريح
            $this->assertStringContainsString('اكتب سعرَها المتَّفق عليه', $e->getMessage());
        }

        $q = SignupQuote::build($this->payload(['addons' => [['addon_id' => $ig->id, 'unit_price' => 7]]]));
        $this->assertEquals(11.9, $q['total']);

        // والشركةُ القائمة قبل الاتفاقات لا تشتريها من متجر إضافاتها: تملك ربطَها كما كان فلا تُعرض عليها
        [$shop, $owner] = $this->shop('basic', 'm@x.om');
        try {
            AddonOrders::request($shop, $ig, 'monthly', 1, $owner);
            $this->fail('a merchant bought an unpriced integration');
        } catch (DomainException) {
            $this->addToAssertionCount(1);
        }

        // وبعد الإنشاء: الاستحقاقُ يفتح إنستقرام لهذه الشركة وحدَها
        $b = $this->create($this->ready(['addons' => [['addon_id' => $ig->id, 'unit_price' => 7]]]));
        $this->assertTrue(Entitlements::active($b, Catalog::INSTAGRAM));
        $this->assertFalse(Entitlements::active($shop->fresh(), Catalog::INSTAGRAM));
    }

    /* ═══════════════════ المنحةُ ودورتُها المدفوعة · رقمُ المالك ═══════════════════ */

    public function test_a_grant_followed_by_a_paid_cycle_issues_the_pending_renewal_as_the_old_path_did(): void
    {
        $g = $this->draft(['subscription' => ['mode' => 'grant', 'cycle' => 'monthly', 'grant_paid_cycle' => true,
            'grant_until' => now()->addMonth()->toDateString(), 'grant_reason' => 'شريكٌ استراتيجيّ'], 'pricing' => ['renewal_price' => 3.5]]);
        $g = SignupRequests::approve($g, $this->platform);
        $b = $this->create($g);

        $this->assertSame('نشط', $b->status);
        $pending = Billing::pendingRenewal($b);
        $this->assertNotNull($pending, 'the paid cycle that follows the grant is invoiced, awaiting payment');
        $this->assertEquals(3.5, (float) $pending->amount);
        $this->assertSame(Billing::UNPAID, $pending->invoice->status);
        $this->assertEquals(3.5, (float) Invoice::where('business_id', $b->id)->where('status', Billing::UNPAID)->sum('amount'));

        // ومنحةٌ بلا دورةٍ مدفوعة: لا فاتورة
        $plain = $this->draft(['business' => ['name' => 'منحةٌ فقط'], 'owner' => ['phone' => '9666 1111'],
            'subscription' => ['mode' => 'grant', 'cycle' => null, 'grant_until' => now()->addMonth()->toDateString(), 'grant_reason' => 'تجربةٌ ممتدّة']]);
        $pb = $this->create(SignupRequests::approve($plain, $this->platform), 'plain');
        $this->assertSame(0, Invoice::where('business_id', $pb->id)->count());
        $this->assertFalse(PlanFeatures::allows($pb, Catalog::POS), 'a granted Basic shop gets no till either');
    }

    public function test_one_owner_phone_does_not_merge_two_companies(): void
    {
        $first = $this->ready();
        $a = $this->create($first);
        $lead = CrmLead::firstOrFail();
        $this->assertSame($a->id, $lead->fresh()->converted_business_id);

        // الرقمُ نفسُه لشركةٍ ثانية: الطلبُ في ملفّ الرقم، والتنبيهُ يقول لمن الرقم
        $second = $this->draft(['business' => ['name' => 'عطور الندى']]);
        $matches = SignupRequests::phoneMatches($second);
        $this->assertSame($a->id, $matches['lead_business']['id']);
        $this->assertSame($first->id, $matches['other_requests'][0]['id']);

        SignupDocuments::issue($second, $this->platform);
        $second = SignupRequests::approve($second->fresh(), $this->platform);
        SignupRequests::recordPayment($second, (float) $second->total, 'نقدًا', null, $this->platform);
        $b = $this->create($second, 'perfume');

        $this->assertSame(1, CrmLead::count());
        $this->assertSame($a->id, $lead->fresh()->converted_business_id, 'the lead stays on the first company');
        $this->assertSame(2, Business::count());

        // وملفُّ كلّ شركةٍ يقرأ وثائقَ طلبها هو — لا وثائقَ الرقم
        $fileA = SignupFile::forBusiness($a, fn () => []);
        $fileB = SignupFile::forBusiness($b, fn () => []);
        $this->assertSame($first->id, $fileA['request']['id']);
        $this->assertSame($second->id, $fileB['request']['id']);
        $this->assertNotSame($fileA['request']['documents'][0]['number'], $fileB['request']['documents'][0]['number']);
        $this->assertCount(1, $fileA['invoices']);
        $this->assertCount(1, $fileB['invoices']);

        // وتبديلُ الرقم بعد الربط ينقل الطلبَ إلى ملفّ الرقم الجديد
        $third = $this->issued(['business' => ['name' => 'ثالثة'], 'owner' => ['phone' => '9888 0000']]);
        $this->assertNotSame($lead->id, $third->crm_lead_id);
    }
}
