<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Support\MarketingSettings;
use App\Support\RibbonPortal\SiteTexts;
use App\Support\Store\RibbonTexts;
use App\Support\Storefront;

/**
 * بوابةُ RIBBON داخل موقع سعود نفسِه — ترويستُه وشعارُه وقائمتُه وسلّتُه وتذييلُه، ومحتوى الصفحة وحده يتغيّر.
 *
 * يرث اختباراتِ البوابة كلَّها (`TheRibbonPortalOpensToItsOwnerAloneTest`) ويعيدها والمتجرُ يلبس واجهةَ
 * RIBBON ومنشور — فالدخولُ والجلساتُ والخروجُ والمستنداتُ والنقاطُ وعزلُ العملاء والترويساتُ الأمنيّة
 * تُختبر في القالب الجديد كما اختُبرت في القديم. ثمّ ما يخصّ الدمج:
 *
 *   - زرُّ البوابة بجانب السلّة لمتجرها وحده، ولا يراه متجرٌ آخر يلبس RIBBON.
 *   - لا أداةَ قياسٍ ولا فهرسةَ ولا تخزينَ في صفحةٍ شخصيّة، وكلُّ نصٍّ برمز الصفحة.
 *   - والسلّةُ نفسُها (مفتاحُها في المتصفّح) تبقى في صفحات البوابة.
 *   - ومتجرٌ بلا واجهة RIBBON تبقى بوابتُه في قالبها القائم بذاته.
 */
class TheRibbonPortalWearsItsOwnSiteTest extends TheRibbonPortalOpensToItsOwnerAloneTest
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->wearRibbon($this->ribbon);
    }

    private function wearRibbon(Business $shop): void
    {
        $shop->forceFill(['storefront_theme' => 'ribbon', 'tier' => 'gold'])->save();
        MarketingSettings::save((int) $shop->id, 'website', ['store_on' => '1']);
        $this->assertSame(Storefront::SERVES_THEME, Storefront::serves($shop->fresh()), 'المتجرُ يُخدم بواجهة RIBBON');
    }

    /** يدخل مريمُ برقمها ويعود بكعكته */
    private function signedIn(): string
    {
        return $this->enter($this->maryam);
    }

    /** محتوى البوابة وحده — بلا ترويسة المتجر وتذييله ونصوصِه */
    private function portalPart(string $html): string
    {
        $from = strpos($html, 'data-testid="portal-in-site"');
        $this->assertNotFalse($from, 'البوابةُ داخل الموقع');

        return substr($html, $from, strpos($html, '</main>', $from) - $from);
    }

    public function test_the_door_is_inside_the_site_with_its_header_logo_menu_cart_and_footer(): void
    {
        $res = $this->my()->assertOk();
        $html = (string) $res->getContent();

        $this->assertStringContainsString('data-testid="portal-in-site"', $html);
        $this->assertStringContainsString('data-testid="portal-login"', $html, 'والبابُ كما كان');
        $this->assertStringContainsString('class="rb-head"', $html, 'ترويسةُ المتجر');
        $this->assertStringContainsString('/brand/ribbon/logo-cream.svg', $html, 'شعارُ المتجر نفسُه');
        $this->assertStringContainsString('data-testid="rb-cart-btn"', $html, 'والسلّةُ في مكانها');
        $this->assertStringContainsString('class="rb-foot"', $html, 'وتذييلُه');
        $this->assertStringNotContainsString('data-testid="portal-logo"', $html, 'لا شعارَ آخر');
        $this->assertStringContainsString("ribbon-cart:{$this->ribbon->id}", $html, 'والسلّةُ بمفتاحها نفسِه — لا تضيع');
        $this->assertStringContainsString('aria-current="page"', $html);
        $this->assertStringContainsString('data-testid="rb-portal-btn"', $html);
    }

    public function test_every_script_carries_the_pages_nonce_and_nothing_is_stored_tracked_or_indexed(): void
    {
        MarketingSettings::save((int) $this->ribbon->id, 'website', ['seo_ga4' => 'G-TESTPORTAL1', 'seo_meta_pixel' => '123456789012345']);

        foreach ([$this->my(), $this->my('', $this->signedIn())] as $res) {
            $res->assertOk();
            $html = (string) $res->getContent();
            $csp = (string) $res->headers->get('Content-Security-Policy');
            $this->assertMatchesRegularExpression("/script-src 'nonce-([A-Za-z0-9]+)'/", $csp);
            preg_match("/script-src 'nonce-([A-Za-z0-9]+)'/", $csp, $m);

            preg_match_all('/<script\b[^>]*>/i', $html, $tags);
            $this->assertNotEmpty($tags[0]);
            foreach ($tags[0] as $tag) {
                $this->assertStringContainsString('nonce="'.$m[1].'"', $tag, 'نصٌّ بلا رمز الصفحة لا يعمل ولا يُقبل');
            }

            $this->assertStringNotContainsString('G-TESTPORTAL1', $html, 'لا أداةَ قياسٍ في صفحةٍ شخصيّة');
            $this->assertStringNotContainsString('123456789012345', $html);
            $this->assertStringNotContainsString('googletagmanager', $html);
            $this->assertStringContainsString('noindex', $html);
            $this->assertStringNotContainsString('rel="canonical"', $html);
            $this->assertStringContainsString('no-store', (string) $res->headers->get('Cache-Control'));
            $this->assertStringContainsString('noindex', (string) $res->headers->get('X-Robots-Tag'));
            $this->assertStringNotContainsString('data-testid="rb-wa-float"', $html, 'ولا رابطَ يحمل عنوانَ الصفحة إلى خارجها');
        }
    }

    public function test_the_signed_in_page_is_the_same_account_inside_the_site(): void
    {
        $cookie = $this->signedIn();
        $html = (string) $this->my('', $cookie)->assertOk()->getContent();

        $this->assertStringContainsString('data-testid="portal-in-site"', $html);
        $this->assertStringContainsString('data-testid="portal-hello"', $html);
        $this->assertStringContainsString('data-testid="portal-logout"', $html);
        $this->assertStringContainsString('مريم البلوشي', $html);
        $this->assertStringContainsString('class="rb-head"', $html);

        // والمستندُ في الموقع نفسِه — ولغتُه من زرّ الترويسة تعود إلى الصفحة نفسِها
        $order = $this->order($this->maryam, 'R-77');
        $paper = $this->my('/paper/order/'.$order->id, $cookie)->assertOk();
        $this->assertStringContainsString('data-testid="portal-sheet"', (string) $paper->getContent());
        $this->assertStringContainsString('class="rb-head"', (string) $paper->getContent());
        $this->my('/paper/order/'.$order->id.'?lang=en', $cookie)->assertRedirect('http://ribbon.abaadapp.om/my/paper/order/'.$order->id);
    }

    public function test_the_store_shows_the_portal_button_beside_the_cart_for_its_shop_alone(): void
    {
        $home = (string) $this->visitor(null)->get('http://ribbon.abaadapp.om/')->assertOk()->getContent();
        $this->assertStringContainsString('data-testid="rb-portal-btn"', $home);
        $this->assertStringContainsString('class="rb-head-in rb-has-portal"', $home, 'وعلى الهاتف تحت السلّة في صفّ البحث');
        $this->assertMatchesRegularExpression('#data-testid="rb-cartgrp">\s*<a class="rb-hbtn rb-portalbtn" href="/my"#', $home, 'رابطٌ نسبيٌّ على نطاق البوابة');
        $this->assertStringContainsString(RibbonTexts::for('ar')['portal'], $home);
        $this->assertStringNotContainsString('nonce=', $home, 'صفحاتُ المتجر كما كانت');

        // متجرٌ آخر يلبس RIBBON لا يرى زرًّا — ولا يُكتب في صفحته عنوانُ البوابة
        $this->wearRibbon($this->neighbour);
        $theirs = (string) $this->visitor(null)->get('http://localhost/s/neighbour')->assertOk()->getContent();
        $this->assertStringContainsString('data-testid="rb-cart-btn"', $theirs);
        $this->assertStringNotContainsString('data-testid="rb-portal-btn"', $theirs);
        $this->assertStringNotContainsString('data-testid="rb-cartgrp"', $theirs);
        $this->assertStringNotContainsString('rb-head-in rb-has-portal', $theirs, 'ترويسةُ الهاتف كما كانت لمن سواه');
        $this->assertStringNotContainsString('href="/my"', $theirs);
        $this->assertStringNotContainsString('ribbon.abaadapp.om/my', $theirs);

        // وإن أُغلقت البوابةُ اختفى الزرّ من متجرها أيضًا
        config(['storefront.ribbon_customer_portal.enabled' => false]);
        $this->assertStringNotContainsString('data-testid="rb-portal-btn"', (string) $this->visitor(null)->get('http://ribbon.abaadapp.om/')->getContent());
    }

    public function test_a_shop_without_the_ribbon_site_keeps_the_standalone_portal(): void
    {
        $this->ribbon->forceFill(['storefront_theme' => null])->save();

        $html = (string) $this->my()->assertOk()->getContent();
        $this->assertStringContainsString('data-testid="portal-logo"', $html);
        $this->assertStringContainsString('data-testid="portal-login"', $html);
        $this->assertStringNotContainsString('rb-head', $html);
        $this->assertStringNotContainsString('portal-in-site', $html);
    }

    public function test_the_texts_answer_the_store_by_key_and_the_portal_by_call(): void
    {
        $t = new SiteTexts(RibbonTexts::for('en'), 'en');
        $this->assertSame('Cart', $t['cart']);
        $this->assertTrue(isset($t['portal']));
        $this->assertFalse(isset($t['nope']));
        $this->assertSame(\App\Support\RibbonPortal\Texts::say('en', 'title'), $t('title'));
        $this->expectException(\LogicException::class);
        $t['cart'] = 'x';
    }

    /* ─────────── ما كان «صفحةٌ بلا متجر» صار «المتجرُ حولها»: الشروطُ نفسُها على محتوى البوابة ─────────── */

    /**
     * القالبُ القائم بذاته يُختبر كما هو في الأصل. وهنا الترويسةُ فيها خانةُ بحث المتجر، فتُعدّ
     * خانةُ البوابة وحدها — وسائرُ الشروط كما هي على محتوى البوابة.
     */
    public function test_the_door_asks_for_the_phone_alone_and_shows_nothing_before_it(): void
    {
        $order = $this->order($this->maryam, 'INV-1');
        $page = (string) $this->my()->assertOk()->getContent();
        $part = $this->portalPart($page);

        $this->assertMatchesRegularExpression('/<form[^>]*data-testid="portal-login"(?![^>]*hidden)/', $part);
        $this->assertSame(1, preg_match_all('/<input\b/', $part), 'خانةٌ واحدة: رقمُ الهاتف');
        $this->assertStringContainsString('name="phone" type="tel"', $part);
        foreach (['يرجى طلب رابطك', 'رابطك الشخصي', 'رمز', 'رقم جهازك', 'اعتماد', 'فاتورتك من', 'personal link', 'code', 'مريم', 'INV-1', '91234567'] as $not) {
            $this->assertStringNotContainsString($not, (string) preg_replace('#<(style|script).*?</\1>#su', '', $part), $not);
        }
        // ولا شيءَ من العميل في الصفحة كلِّها قبل الرقم
        foreach (['مريم', 'INV-1', '91234567'] as $not) {
            $this->assertStringNotContainsString($not, $page, $not);
        }
        $en = (string) $this->visitor(null)->withCookie('rb_my_lang', 'en')->get('http://ribbon.abaadapp.om/my')->getContent();
        $this->assertStringContainsString('Your phone number registered with us', $en);
        $this->assertStringContainsString('<html lang="en" dir="ltr"', $en, 'والموقعُ كلُّه بلغة البوابة');
        $this->assertDoesNotMatchRegularExpression('/type="password"|register"|signup|sign up|إنشاء حساب|حساب جديد/iu', $page.$en);

        $this->myJson('/data')->assertStatus(401);
        $this->myJson('/points')->assertStatus(401);
        $this->my("/paper/order/{$order->id}")->assertRedirect();
        $this->my("/paper/order/{$order->id}/sheet")->assertForbidden();
        $this->my("/paper/order/{$order->id}/pdf")->assertForbidden();
    }

    /**
     * الجلسةُ والكعكةُ والترويساتُ كما في الأصل. والفرقُ المقصود (قرارُ المالك 2026-12-07):
     * الصفحةُ داخل الموقع، فيها ترويستُه وسلّتُه وقائمتُه وتذييلُه وروابطُ تواصله — ولا أداةَ
     * قياسٍ ولا نصَّ من خارج الصفحة، ولا يحمل رابطٌ عنوانَها (`no-referrer`).
     */
    public function test_the_session_is_its_own_and_nothing_is_stored_or_indexed(): void
    {
        $cookie = $this->ask('91234567')->getCookie(\App\Support\RibbonPortal\Access::COOKIE);
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertSame('/my', $cookie->getPath());
        $this->assertSame('lax', $cookie->getSameSite());
        $this->assertNull($cookie->getDomain());
        $raw = (string) $cookie->getValue();

        foreach (['', '/data', '/points'] as $path) {
            $r = $this->my($path, $raw);
            $this->assertStringContainsString('no-store', (string) $r->headers->get('Cache-Control'), $path);
            $this->assertStringContainsString('noindex', (string) $r->headers->get('X-Robots-Tag'), $path);
        }
        $page = $this->my('', $raw);
        $csp = (string) $page->headers->get('Content-Security-Policy');
        foreach (["default-src 'none'", "connect-src 'self'", "frame-ancestors 'self'"] as $rule) {
            $this->assertStringContainsString($rule, $csp);
        }
        $this->assertStringNotContainsString('unsafe-inline', explode('style-src', $csp)[0]);
        $html = (string) $page->getContent();
        $this->assertStringContainsString('<meta name="referrer" content="no-referrer">', $html);
        foreach (['googletagmanager', 'google-analytics', 'gtag(', 'fbq(', 'snap', '<script src='] as $foreign) {
            $this->assertStringNotContainsString($foreign, $html, 'لا أداةَ خارجيّة: '.$foreign);
        }
        $this->assertDoesNotMatchRegularExpression('#(src|action)="(https?:)?//#', $html, 'لا موردَ ولا نموذجَ إلى خارج الموقع');
        $this->assertDoesNotMatchRegularExpression('/https?:\/\//', $this->portalPart($html), 'ولا رابطَ خارجًا في محتوى البوابة');
        // والمتجرُ حولها: ترويستُه وسلّتُه
        foreach (['/cart', 'rb-head', 'rb-foot'] as $store) {
            $this->assertStringContainsString($store, $html);
        }

        $this->visitor($raw)->get(route('admin.dashboard'))->assertRedirect(route('login'));
        $this->visitor(null)->actingAs($this->owner)->getJson('http://ribbon.abaadapp.om/my/data')->assertStatus(401);
        $this->visitor($raw)->post('http://ribbon.abaadapp.om/my/logout')->assertRedirect()->assertCookieExpired(\App\Support\RibbonPortal\Access::COOKIE);
        $this->myJson('/data', $raw)->assertStatus(401);
    }

    /**
     * البوابةُ لا تُرسل شيئًا ولا تربط قناة — كما في الأصل. وتذييلُ المتجر يحمل روابطَ تواصله
     * (واتساب والهاتف) كما في كلّ صفحاته، فيُسأل محتوى البوابة وحده عن القنوات.
     */
    public function test_it_is_tied_to_no_message_channel(): void
    {
        MarketingSettings::save((int) $this->ribbon->id, 'website', ['store_whatsapp' => '90001122']);
        \Illuminate\Support\Facades\Queue::fake();
        \Illuminate\Support\Facades\Mail::fake();
        \Illuminate\Support\Facades\Notification::fake();
        $tables = array_values(array_filter(\Illuminate\Support\Facades\DB::connection()->getSchemaBuilder()->getTableListing(schemaQualified: false), fn ($t) => preg_match('/whatsapp|notification|message/', $t)));
        $count = fn () => collect($tables)->mapWithKeys(fn ($t) => [$t => \Illuminate\Support\Facades\DB::table($t)->count()])->all();
        $before = $count();

        $pages = [$this->my()->assertOk(), $this->my('', $this->enter($this->maryam))->assertOk()];
        foreach ($pages as $i => $page) {
            $this->assertDoesNotMatchRegularExpression('/whatsapp|wa\.me|واتساب|90001122|mailto:|sms:|tel:/iu', $this->portalPart((string) $page->getContent()), 'الصفحة '.$i);
            $this->assertStringNotContainsString('data-testid="rb-wa-float"', (string) $page->getContent(), 'ولا زرَّ واتساب عائمًا يحمل الصفحة');
        }
        $this->assertSame($before, $count(), 'لا صفَّ في جداول المراسلة');
        \Illuminate\Support\Facades\Queue::assertNothingPushed();
        \Illuminate\Support\Facades\Mail::assertNothingOutgoing();
        \Illuminate\Support\Facades\Notification::assertNothingSent();
        \Illuminate\Support\Facades\Http::assertNothingSent();
    }

    /**
     * هاتفُ المتجر وواتسابُه في تذييل البوابة هما هاتفُ متجرها وواتسابُه — من النطاق المثبَّت
     * (`RibbonPortalGate`) لا من الطلب. ورقمُ متجرٍ آخر لا يظهر ولو كان على RIBBON مثله.
     */
    public function test_the_footer_contacts_are_the_portals_own_shop_and_never_a_neighbours(): void
    {
        $this->ribbon->forceFill(['phone' => '24111111'])->save();
        MarketingSettings::save((int) $this->ribbon->id, 'website', ['store_on' => '1', 'store_whatsapp' => '96891111111']);
        $this->neighbour->forceFill(['phone' => '24999999'])->save();
        $this->wearRibbon($this->neighbour);
        MarketingSettings::save((int) $this->neighbour->id, 'website', ['store_on' => '1', 'store_whatsapp' => '96899999999']);

        foreach ([$this->my(), $this->my('', $this->signedIn())] as $res) {
            $html = (string) $res->assertOk()->getContent();
            $this->assertStringContainsString('wa.me/96891111111', $html, 'واتسابُ متجر البوابة');
            $this->assertStringNotContainsString('96899999999', $html, 'رقمُ متجرٍ آخر في بوابة سعود');
            $this->assertStringNotContainsString('24999999', $html);
        }
    }
}
