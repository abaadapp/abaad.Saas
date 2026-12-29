<?php

namespace Tests\Feature;

use App\Support\ChannelAutomationsSwitch;
use App\Support\InstagramPlatform;
use App\Support\RestoreCrossesTenant;
use App\Support\RestoreIsolation;
use App\Support\WhatsAppCampaignsSwitch;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Tests\Support\TwoFullShops;
use Tests\TestCase;

/**
 * كلُّ بابِ كتابةٍ يحمل معرّفًا يُردّ عن صفّ متجرٍ آخر — ولا يمسّه.
 *
 * ═══ كيف يُقاس ═══
 *
 * متجران ممتلئان (`TwoFullShops`). مالكُ A يطرق كلَّ باب بمعرّفِ صفٍّ من B
 * — الأبُ والابنُ من B، ثمّ الأبُ من A والابنُ من B في الأبواب المتداخلة.
 * وبعد كلّ طرقةٍ يُسأل سؤالان:
 *
 *   ١) هل تغيّر في B شيء؟ — بصمةُ كلّ جداوله وكلّ ملفٍّ على القرصين، لا
 *      عددُ صفوفه وحده: تعديلُ عمودٍ واحدٍ في صفٍّ واحدٍ يُغيّرها.
 *   ٢) هل صار في A صفٌّ يُشير إلى صفٍّ من B؟ — متغيّرٌ لمنتج B، أو عنوانٌ
 *      لزبونه (`RestoreIsolation::assertReferences`).
 *
 * وبابٌ جديدٌ يُضاف بسطرٍ في `doors()`: قسمُه وفعلُه ومسارُه ومعاملاتُه.
 * وبابٌ ذو معرّفٍ لم يُذكر هنا يُسقط `test_no_id_door_is_left_out`.
 */
class EveryMerchantWriteStaysInsideItsShopTest extends TestCase
{
    use RefreshDatabase;
    use TwoFullShops;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildTwoShops();
        // وبوابةُ عملاء RIBBON للمتجر A — معرّفُه ونطاقُه (`RibbonPortal\Portal`)
        config(['storefront.ribbon_customer_portal' => ['business' => (int) $this->a->id, 'enabled' => true], 'storefront.subdomain_businesses' => [(int) $this->a->id => 'ribbon']]);
        // ومستحقّاتُ مكوّنات البوتيك مفتوحةٌ للمتجرين: بلاها تُردّ أبوابُها بـ404 قبل أن يُسأل عن الملكيّة
        DB::table('businesses')->whereIn('id', [$this->a->id, $this->b->id])
            ->update(['boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        /*
         * ‏‏وأتمتةُ الردود بالكلمات مفتوحةٌ هنا (`ChannelAutomationsSwitch`): مقفلةً تردّ صفحتُها وأبوابُها ٤٠٤
         * قبل أن يُسأل سؤالُ هذا الاختبار — فتمرّ بلا حارس.
         */
        ChannelAutomationsSwitch::set(ChannelAutomationsSwitch::ALL);
        WhatsAppCampaignsSwitch::set(WhatsAppCampaignsSwitch::ALL);
        // ‏‏وإنستقرام مفتوحٌ هنا (`InstagramPlatform`) — أبوابُ أتمتته تردّ ٤٠٤ بلا مفتاحه
        config(['whatsapp.app_id' => '1234567890', 'whatsapp.app_secret' => 'test-instagram-secret']);
        InstagramPlatform::setConfigId('555000111');
        InstagramPlatform::setMode(InstagramPlatform::ALL);
    }

    /**
     * [القسم, الفعل, المسار, [المعامل => مفتاح الصفّ], معاملاتٌ أبُها من A, حمولةٌ خاصّة]
     *
     * والحمولةُ الخاصّة لبابٍ يتحقّق من مدخلاته قبل أن يقرأ الصفّ: بلاها
     * يُردّ عند التحقّق فيمرّ الاختبارُ ولم يُسأل سؤالُ الملكيّة قطّ.
     *
     * @return array<string, list<array{0:string,1:string,2:string,3:array<string,string>,4?:list<string>,5?:array<string,mixed>}>>
     */
    public static function doors(): array
    {
        return [
            'catalog' => [
                ['المنتجات', 'put', 'admin.products.update', ['id' => 'product']],
                ['المنتجات', 'patch', 'admin.products.quick', ['id' => 'product']],
                ['المنتجات', 'patch', 'admin.products.websiteStatus', ['id' => 'product']],
                ['المنتجات', 'post', 'admin.products.toggle', ['id' => 'product']],
                ['المنتجات', 'post', 'admin.products.duplicate', ['id' => 'product']],
                ['المنتجات', 'delete', 'admin.products.destroy', ['id' => 'product']],
                ['المنتجات', 'post', 'admin.products.restore', ['id' => 'product']],
                ['المنتجات', 'delete', 'admin.products.purge', ['id' => 'product']],
                ['صور المنتج', 'post', 'admin.products.images.store', ['id' => 'product']],
                ['صور المنتج', 'put', 'admin.products.images.order', ['id' => 'product']],
                ['صور المنتج', 'post', 'admin.products.images.promote', ['id' => 'product', 'imageId' => 'image'], ['id']],
                ['صور المنتج', 'delete', 'admin.products.images.destroy', ['id' => 'product', 'imageId' => 'image'], ['id']],
                ['صور المنتج', 'delete', 'admin.products.images.destroyMain', ['id' => 'product']],
                ['المتغيّرات', 'post', 'admin.products.variants.store', ['id' => 'product']],
                ['المتغيّرات', 'put', 'admin.products.variants.update', ['id' => 'product', 'variant' => 'variant'], ['id']],
                ['المتغيّرات', 'delete', 'admin.products.variants.destroy', ['id' => 'product', 'variant' => 'variant'], ['id']],
                ['التركيبة', 'post', 'admin.products.recipe.store', ['id' => 'product']],
                ['التركيبة', 'put', 'admin.products.recipe.update', ['id' => 'product', 'item' => 'recipe'], ['id']],
                ['التركيبة', 'delete', 'admin.products.recipe.destroy', ['id' => 'product', 'item' => 'recipe'], ['id']],
                ['الإضافات', 'put', 'admin.products.addons.sync', ['id' => 'product']],
                ['الإضافات', 'delete', 'admin.products.addons.destroy', ['id' => 'product', 'addon' => 'addon'], ['id']],
                ['الإضافات', 'put', 'admin.products.addons.update', ['addon' => 'addon']],
                // وصفحةُ الإضافات: الإيقافُ، ومنتجٌ يدخل مدى إضافةٍ مخصّصة أو يخرج منه — بالاتّجاهين
                ['الإضافات', 'put', 'admin.addons.active', ['addon' => 'addon'], [], ['active' => false]],
                ['الإضافات', 'put', 'admin.products.addons.link', ['id' => 'product', 'addon' => 'addon'], ['id']],
                ['الإضافات', 'put', 'admin.products.addons.link', ['id' => 'product', 'addon' => 'addon'], ['addon']],
                ['الإضافات', 'delete', 'admin.products.addons.unlink', ['id' => 'product', 'addon' => 'addon'], ['id']],
                ['الإضافات', 'delete', 'admin.products.addons.unlink', ['id' => 'product', 'addon' => 'addon'], ['addon']],
                ['الأقسام', 'patch', 'admin.products.categories.update', ['category' => 'category'], [], ['name' => 'مسروق', 'name_en' => 'Stolen']],
                ['الأقسام', 'delete', 'admin.products.categories.destroy', ['category' => 'category']],
                ['بطاقة القسم', 'patch', 'admin.products.categories.card', ['category' => 'category'], [], ['card_hidden' => true]],
                ['بطاقة القسم', 'post', 'admin.products.categories.cardImage', ['category' => 'category']],
                ['بطاقة القسم', 'delete', 'admin.products.categories.cardImage.clear', ['category' => 'category']],
                ['المواسم', 'put', 'admin.seasons.update', ['id' => 'season']],
                ['المواسم', 'put', 'admin.seasons.cycle', ['id' => 'season']],
                ['المواسم', 'delete', 'admin.seasons.destroy', ['id' => 'season']],
                ['المواسم', 'post', 'admin.seasons.attach', ['id' => 'season']],
                ['المواسم', 'delete', 'admin.seasons.detach', ['id' => 'season', 'productId' => 'product'], ['id']],
                ['تذكيرات الموسم', 'post', 'admin.seasons.reminders.store', ['id' => 'season']],
                ['تذكيرات الموسم', 'patch', 'admin.seasons.reminders.update', ['id' => 'season', 'reminderId' => 'reminder'], ['id']],
                ['تذكيرات الموسم', 'delete', 'admin.seasons.reminders.destroy', ['id' => 'season', 'reminderId' => 'reminder'], ['id']],
                ['تذكيرات الموسم', 'post', 'admin.seasons.reminders.read', ['id' => 'season', 'reminderId' => 'reminder'], ['id']],
                ['البوتيكات', 'put', 'admin.boutiques.update', ['id' => 'boutique']],
                ['البوتيكات', 'delete', 'admin.boutiques.destroy', ['id' => 'boutique']],
                ['البوتيكات', 'post', 'admin.boutiques.attach', ['id' => 'boutique']],
                ['البوتيكات', 'post', 'admin.boutiques.settle', ['id' => 'boutique']],
                ['البوتيكات', 'post', 'admin.boutiques.agreements.store', ['id' => 'boutique']],
                ['البوتيكات', 'post', 'admin.boutiques.agreements.end', ['id' => 'boutique', 'agreement' => 'boutique_price_agreement'], ['id'], ['effective_on' => '2099-01-01', 'reference' => 'HACKED']],
                ['البوتيكات', 'post', 'admin.boutiques.components.pay', ['id' => 'boutique', 'settlement' => 'boutique_settlement'], ['id'], ['method' => 'نقدي']],
                ['البوتيكات', 'post', 'admin.boutiques.refund', ['id' => 'boutique'], [], ['method' => 'نقدي']],
                ['البوتيكات', 'post', 'admin.boutiques.returns.review', ['id' => 'boutique'], [], ['note' => 1, 'bearer' => 'shop', 'why' => 'HACKED']],
                ['البوتيكات', 'post', 'admin.boutiques.returns.receipt', ['id' => 'boutique'], [], ['method' => 'نقدي', 'reference' => 'HACKED']],
                ['البوتيكات', 'post', 'admin.boutiques.returns.offset', ['id' => 'boutique'], [], ['settlement' => 1]],
                ['البوتيكات', 'post', 'admin.boutiques.holds.release', ['id' => 'boutique', 'hold' => 'boutique_hold'], ['id'], ['why' => 'HACKED']],
                ['البوتيكات', 'post', 'admin.boutiques.holds.review', ['id' => 'boutique', 'hold' => 'boutique_hold'], ['id'], ['why' => 'HACKED']],
                ['البوتيكات', 'post', 'admin.boutiques.holds.pay', ['id' => 'boutique', 'hold' => 'boutique_hold'], ['id'], ['method' => 'نقدي']],
                ['منتجات البوتيك', 'post', 'admin.products.boutique-parts.store', ['id' => 'product'], [], ['mode' => 'included', 'quantity' => 1]],
                ['منتجات البوتيك', 'delete', 'admin.products.boutique-parts.destroy', ['id' => 'product', 'kind' => 'part_kind', 'part' => 'recipe'], ['id']],
                ['الكوبونات', 'post', 'admin.coupons.toggle', ['id' => 'coupon']],
                ['الكوبونات', 'patch', 'admin.coupons.limits', ['id' => 'coupon']],
                ['الكوبونات', 'delete', 'admin.coupons.destroy', ['id' => 'coupon']],
                ['الطلب المخصّص', 'put', 'admin.customOrders.update', ['id' => 'template']],
                ['الطلب المخصّص', 'delete', 'admin.customOrders.destroy', ['id' => 'template']],
            ],
            'sales' => [
                ['العملاء', 'put', 'admin.customers.update', ['id' => 'customer']],
                ['العملاء', 'delete', 'admin.customers.destroy', ['id' => 'customer']],
                ['العملاء', 'post', 'admin.customers.restore', ['id' => 'customer']],
                ['العملاء', 'delete', 'admin.customers.purge', ['id' => 'customer']],
                ['العملاء', 'post', 'admin.customers.internal', ['id' => 'customer']],
                ['العملاء', 'post', 'admin.customers.language', ['id' => 'customer']],
                ['العملاء', 'post', 'admin.customers.note', ['id' => 'customer']],
                // وتصحيحُ رصيد النقاط — لعميلٍ من المتجر نفسِه وحده (`CustomerController::adjustPoints`)
                ['العملاء', 'post', 'admin.customers.points.adjust', ['id' => 'customer']],
                // وطلبُ دفعةٍ برابط — لعميلٍ من المتجر نفسِه وحده (`PaymentRequestController`)
                ['العملاء', 'post', 'admin.customers.paymentLink', ['id' => 'customer']],
                // وبوابةُ عملاء RIBBON — مفتوحةٌ هنا للمتجر A: مغلقةً تردّ أبوابُها ٤٠٤ قبل أن يُسأل لمن العميل
                ['بوابة العملاء', 'delete', 'admin.customers.portal.stop', ['id' => 'customer']],
                ['بوابة العملاء', 'post', 'admin.customers.portal.allow', ['id' => 'customer']],
                ['بوابة العملاء', 'delete', 'admin.settings.portal.link', ['link' => 'portal_link']],
                ['بوابة العملاء', 'post', 'admin.settings.portal.allow', ['link' => 'portal_link']],
                ['عناوين العميل', 'post', 'admin.customers.addresses.save', ['id' => 'customer']],
                ['عناوين العميل', 'post', 'admin.customers.addresses.default', ['id' => 'customer', 'addressId' => 'address'], ['id']],
                ['عناوين العميل', 'delete', 'admin.customers.addresses.delete', ['id' => 'customer', 'addressId' => 'address'], ['id']],
                ['الطلبات', 'put', 'admin.orders.details.update', ['number' => 'order_number']],
                ['الطلبات', 'post', 'admin.orders.status', ['number' => 'order_number']],
                ['الطلبات', 'post', 'admin.orders.boutique-pieces', ['number' => 'order_number'], [], ['action' => 'returned', 'pieces' => [1 => 1]]],
                ['الطلبات', 'post', 'admin.orders.boutique-returns', ['number' => 'order_number'], [], ['note' => 1, 'sellable' => 1, 'damaged' => 0]],
                ['الطلبات', 'post', 'admin.orders.boutique-checks', ['number' => 'order_number'], [], ['check' => 1, 'sellable' => 1, 'damaged' => 0, 'lost' => 0]],
                ['الطلبات', 'post', 'admin.orders.send', ['number' => 'order_number']],
                // رسالةٌ لمستلِم الهديّة ليُعرف موقعُه — لا تبلغ طلبَ متجرٍ آخر (GiftOrders)
                ['الطلبات', 'post', 'admin.orders.contactRecipient', ['number' => 'order_number']],
                ['الطلبات', 'post', 'admin.orders.reviewRequest', ['number' => 'order_number']],
                ['الطلبات', 'post', 'admin.orders.reviewInvite', ['number' => 'order_number']],
                ['الطلبات', 'post', 'admin.orders.statusNotice', ['number' => 'order_number']],
                // «حذف» البيعة لصاحب النشاط — إلغاءٌ ماليّ لا يبلغ طلبَ متجرٍ آخر
                ['الطلبات', 'delete', 'admin.orders.destroy', ['number' => 'order_number']],
                ['تصحيح الطلب', 'put', 'admin.orders.items.update', ['number' => 'order_number', 'item' => 'item'], ['number']],
                ['تصحيح الطلب', 'put', 'admin.orders.items.addons.update', ['number' => 'order_number', 'item' => 'item', 'addon' => 'item_addon'], ['number']],
                ['تصحيح الطلب', 'put', 'admin.orders.payment.update', ['number' => 'order_number']],
                // وإضافةُ صنفٍ واستبدالُه وملاحظتُه وتحصيلُ المتبقّي — `NotesAndEdits`
                ['تصحيح الطلب', 'post', 'admin.orders.items.store', ['number' => 'order_number'], ['number']],
                ['تصحيح الطلب', 'post', 'admin.orders.items.replace', ['number' => 'order_number', 'item' => 'item'], ['number']],
                ['تصحيح الطلب', 'put', 'admin.orders.items.note', ['number' => 'order_number', 'item' => 'item'], ['number']],
                ['تصحيح الطلب', 'post', 'admin.orders.balance.collect', ['number' => 'order_number']],
                // و«قبض عند التسليم» — طلبُ متجرٍ آخر لا يُقبض ولا تُصدر له فاتورة (`CollectOnDelivery`)
                ['قبض عند التسليم', 'post', 'admin.orders.collectOnDelivery', ['number' => 'order_number']],
                ['التجهيز', 'post', 'admin.preparation.check', ['number' => 'order_number']],
                ['التجهيز', 'post', 'admin.preparation.move', ['number' => 'order_number']],
                ['فواتير العملاء', 'post', 'admin.customerInvoices.issue', ['id' => 'invoice']],
                ['فواتير العملاء', 'post', 'admin.customerInvoices.cancel', ['id' => 'invoice']],
                ['فواتير العملاء', 'post', 'admin.customerInvoices.creditNote', ['id' => 'invoice']],
                ['فواتير العملاء', 'post', 'admin.customerInvoices.boutiquePieces', ['id' => 'invoice']],
                // وتعديلُ الورقة بعد كتابتها — المعاينةُ لا تكتب، والحفظُ يكتب: كلاهما من متجره وحده
                ['فواتير العملاء', 'post', 'admin.customerInvoices.editPreview', ['id' => 'invoice']],
                ['فواتير العملاء', 'put', 'admin.customerInvoices.update', ['id' => 'invoice']],
                // و«إلغاء وإصدار بديلة» — يُلغي فاتورةً ويكتب مسودّة: من متجره وحده
                ['فواتير العملاء', 'post', 'admin.customerInvoices.replace', ['id' => 'invoice']],
                // وتسميةُ طلبِ إشعارٍ دائن — الإشعارُ يُقرأ بمتجر الجلسة (`CreditNoteOrders`)
                ['فواتير العملاء', 'post', 'admin.customerInvoices.creditNotes.order', ['note' => 'credit_note']],
                ['فواتير العملاء', 'post', 'admin.customerInvoices.remind', ['id' => 'invoice']],
                ['فواتير العملاء', 'post', 'admin.customerInvoices.whatsappSend', ['id' => 'invoice']],
                // ورابطُ دفع الفاتورة — على فاتورةٍ من المتجر نفسِه وحده
                ['فواتير العملاء', 'post', 'admin.customerInvoices.paymentLink', ['id' => 'invoice']],
                // والتجهيزُ بعد السداد — على فاتورةٍ من المتجر نفسِه وحده
                ['فواتير العملاء', 'post', 'admin.customerInvoices.preparation.save', ['id' => 'invoice']],
                ['فواتير العملاء', 'delete', 'admin.customerInvoices.preparation.remove', ['id' => 'invoice']],
                ['فواتير العملاء', 'post', 'admin.customerInvoices.preparation.activate', ['id' => 'invoice']],
                ['فواتير العملاء', 'post', 'admin.customerInvoices.attach', ['id' => 'invoice']],
                ['فواتير العملاء', 'delete', 'admin.customerInvoices.detach', ['id' => 'invoice', 'attachment' => 'invoice_attachment'], ['id']],
                ['سندات القبض', 'post', 'admin.customerPayments.cancel', ['id' => 'payment']],
                ['الذمم', 'put', 'admin.finance.customerCredit', ['customer' => 'customer']],
                ['الذمم', 'post', 'admin.finance.customerBill', ['customer' => 'customer']],
                ['الشيكات', 'post', 'admin.finance.cheques.clear', ['id' => 'payment']],
                ['الشيكات', 'post', 'admin.finance.cheques.bounce', ['id' => 'payment']],
                ['الشيكات', 'post', 'admin.finance.cheques.unclear', ['id' => 'payment']],
                ['روابط الدفع', 'post', 'admin.finance.paymentLinks.cancel', ['id' => 'payment_link']],
                ['روابط الدفع', 'post', 'admin.finance.paymobSettlements.retry', ['id' => 'paymob_settlement']],
                ['روابط الدفع', 'post', 'admin.finance.paymobSettlements.cancel', ['id' => 'paymob_settlement']],
                ['روابط الدفع', 'post', 'admin.finance.paymobSettlements.attribute', ['id' => 'paymob_settlement'], [], ['items' => ['link:1'], 'note' => 'كشف Paymob']],
                ['روابط الدفع', 'post', 'admin.finance.paymobSettlements.items.store', ['id' => 'paymob_settlement'], [], ['items' => ['link:1']]],
                ['روابط الدفع', 'post', 'admin.finance.paymobSettlements.waiting', ['id' => 'paymob_settlement'], [], ['through' => '2027-01-01']],
                ['روابط الدفع', 'post', 'admin.finance.paymobSettlements.items.remove', ['id' => 'paymob_settlement'], [], ['items' => ['link:1']]],
                ['روابط الدفع', 'post', 'admin.finance.paymobSettlements.dropUnsure', ['id' => 'paymob_settlement']],
                ['روابط الدفع', 'post', 'admin.finance.paymobSettlements.post', ['id' => 'paymob_settlement']],
                ['روابط الدفع', 'post', 'admin.finance.paymobSettlementItems.remove', ['id' => 'paymob_settlement_item']],
                ['المراجعات', 'post', 'admin.marketing.reviews.status', ['id' => 'review']],
                ['المراجعات', 'post', 'admin.marketing.reviews.reply', ['id' => 'review']],
                ['المراجعات', 'delete', 'admin.marketing.reviews.destroy', ['id' => 'review']],
            ],
            'inventory' => [
                ['الموردون', 'put', 'admin.suppliers.update', ['id' => 'supplier']],
                ['الموردون', 'delete', 'admin.suppliers.destroy', ['id' => 'supplier']],
                ['المشتريات', 'post', 'admin.purchases.receive', ['id' => 'purchase']],
                ['المشتريات', 'post', 'admin.purchases.receipt', ['id' => 'purchase']],
                ['المشتريات', 'delete', 'admin.purchases.destroy', ['id' => 'purchase']],
                ['فواتير الموردين', 'post', 'admin.purchases.invoices.approve', ['id' => 'supplier_invoice']],
                ['فواتير الموردين', 'post', 'admin.purchases.invoices.reject', ['id' => 'supplier_invoice']],
                ['فواتير الموردين', 'post', 'admin.purchases.invoices.cancel', ['id' => 'supplier_invoice']],
                ['فواتير الموردين', 'post', 'admin.purchases.invoices.pay', ['id' => 'supplier_invoice']],
                // عكسُ سداد سند المورّد (متجر سعود): السندُ والقيدُ كلاهما من المتجر B، والسببُ حاضرٌ كي لا يُردّ عند التحقّق
                ['فواتير الموردين', 'post', 'admin.purchases.invoices.payments.reverse', ['id' => 'supplier_invoice', 'entry' => 'journal'], [], ['reason' => 'HACKED']],
                ['فواتير الموردين', 'delete', 'admin.purchases.invoices.destroy', ['id' => 'supplier_invoice']],
                // التسوية الشهريّة لسندات الموردين: التسويةُ وسدادُها من المتجر B، والمتجرُ A قد اختار طريقتَه (له تسويةٌ قائمة) فيبلغ الطلبُ سؤالَ الملكيّة لا بوّابةَ الطريقة
                ['تسوية سندات الموردين', 'post', 'admin.purchases.settlements.approve', ['id' => 'supplier_settlement']],
                ['تسوية سندات الموردين', 'post', 'admin.purchases.settlements.pay', ['id' => 'supplier_settlement'], [], ['from' => 'bank', 'request_key' => 'HACKED-KEY']],
                ['تسوية سندات الموردين', 'post', 'admin.purchases.settlements.payments.reverse', ['id' => 'supplier_settlement', 'payment' => 'supplier_settlement_payment'], ['id'], ['reason' => 'HACKED']],
                // الجردُ المعتمد (#392): العدّ لـstock.count، والاعتماد لـstock.countApprove — كلُّها بمعرّفٍ من متجرٍ آخر
                ['الجرد المعتمد', 'post', 'admin.inventory.stockCount.lines', ['id' => 'stock_count'], [], ['rows' => [1 => ['counted' => 1]]]],
                ['الجرد المعتمد', 'post', 'admin.inventory.stockCount.approve', ['id' => 'stock_count'], [], ['note' => 'محاولة من متجرٍ آخر']],
                ['الجرد المعتمد', 'post', 'admin.inventory.stockCount.void', ['id' => 'stock_count']],
                ['إذونات الاستلام', 'post', 'admin.inventory.receipts.approve', ['id' => 'grn']],
                ['إذونات الاستلام', 'post', 'admin.inventory.receipts.reject', ['id' => 'grn']],
                ['نقل المخزون', 'post', 'admin.inventory.transfers.approve', ['id' => 'transfer'], [], ['self_approve' => 1]],
                ['نقل المخزون', 'post', 'admin.inventory.transfers.reject', ['id' => 'transfer'], [], ['reason' => 'محاولة من متجرٍ آخر']],
                ['نقل المخزون', 'post', 'admin.inventory.transfers.prepare', ['id' => 'transfer']],
                ['نقل المخزون', 'post', 'admin.inventory.transfers.dispatch', ['id' => 'transfer']],
                ['نقل المخزون', 'post', 'admin.inventory.transfers.receive', ['id' => 'transfer'], [], ['quantities' => [1 => 1]]],
                ['نقل المخزون', 'post', 'admin.inventory.transfers.resolve', ['id' => 'transfer'], [], ['line_id' => 1, 'kind' => 'returned', 'quantity' => 1, 'reason' => 'محاولة من متجرٍ آخر']],
                ['نقل المخزون', 'post', 'admin.inventory.transfers.cancel', ['id' => 'transfer'], [], ['reason' => 'محاولة من متجرٍ آخر']],
                ['طلبات التزويد', 'post', 'admin.inventory.supply.approve', ['id' => 'supply'], [], ['supply' => [1 => ['source_branch_id' => 1, 'quantity' => 1]]]],
                ['طلبات التزويد', 'post', 'admin.inventory.supply.reject', ['id' => 'supply'], [], ['reason' => 'محاولة من متجرٍ آخر']],
                ['طلبات التزويد', 'post', 'admin.inventory.supply.cancel', ['id' => 'supply'], [], ['reason' => 'محاولة من متجرٍ آخر']],
                ['المصروفات', 'post', 'admin.expenses.paid', ['id' => 'expense']],
                ['المصروفات', 'put', 'admin.expenses.scope', ['id' => 'expense'], [], ['scope' => 'business']],
                ['المصروفات', 'delete', 'admin.expenses.destroy', ['id' => 'expense']],
                ['المصروفات', 'post', 'admin.expenses.restore', ['id' => 'expense']],
                ['المصروفات', 'delete', 'admin.expenses.purge', ['id' => 'expense']],
                ['أنواع المصروف', 'put', 'admin.expenseTypes.update', ['id' => 'expense_type']],
                ['أنواع المصروف', 'delete', 'admin.expenseTypes.destroy', ['id' => 'expense_type']],
            ],
            'finance' => [
                ['الحسابات البنكية', 'put', 'admin.finance.banks.update', ['id' => 'bank']],
                ['الحسابات البنكية', 'post', 'admin.finance.banks.primary', ['id' => 'bank']],
                ['الحسابات البنكية', 'delete', 'admin.finance.banks.destroy', ['id' => 'bank']],
                ['دليل الحسابات', 'put', 'admin.finance.chart.update', ['id' => 'account']],
                ['دليل الحسابات', 'post', 'admin.finance.chart.toggle', ['id' => 'account']],
                ['دليل الحسابات', 'delete', 'admin.finance.chart.destroy', ['id' => 'account']],
                ['الأصول', 'post', 'admin.finance.assets.dispose', ['id' => 'asset']],
                ['الأصول', 'delete', 'admin.finance.assets.destroy', ['id' => 'asset']],
                ['القيود', 'post', 'admin.finance.journal.reverse', ['id' => 'journal']],
                ['الرواتب', 'post', 'admin.payroll.approve', ['id' => 'payroll']],
                ['الرواتب', 'post', 'admin.payroll.pay', ['id' => 'payroll']],
                ['الرواتب', 'delete', 'admin.payroll.destroy', ['id' => 'payroll']],
                ['سطور الرواتب', 'post', 'admin.payroll.lines.add', ['id' => 'payroll']],
                ['سطور الرواتب', 'put', 'admin.payroll.lines.update', ['id' => 'payroll_line']],
                ['سطور الرواتب', 'delete', 'admin.payroll.lines.destroy', ['id' => 'payroll_line']],
                ['نسب الحماية الاجتماعية', 'put', 'admin.payroll.social.update', ['id' => 'social_rate'], [], ['branch_code' => 'HACKED', 'party' => 'employee', 'rate_percent' => 9, 'wage_basis' => 'gross', 'effective_from' => '2030-01-01']],
                ['نسب الحماية الاجتماعية', 'delete', 'admin.payroll.social.destroy', ['id' => 'social_rate']],
            ],
            'staff' => [
                ['الموظفون', 'put', 'admin.employees.update', ['id' => 'employee']],
                ['الموظفون', 'post', 'admin.employees.toggle', ['id' => 'employee']],
                ['الموظفون', 'post', 'admin.employees.resetPassword', ['id' => 'employee']],
                ['الوظائف', 'put', 'admin.jobTitles.update', ['id' => 'job_title']],
                ['الوظائف', 'delete', 'admin.jobTitles.destroy', ['id' => 'job_title']],
                ['الفروع', 'put', 'admin.branches.update', ['id' => 'branch']],
                ['الفروع', 'delete', 'admin.branches.destroy', ['id' => 'branch']],
                ['الفروع', 'post', 'admin.branches.restore', ['id' => 'branch']],
                ['التنبيهات', 'put', 'admin.alerts.update', ['id' => 'alert'], [], ['type' => 'reminder', 'section' => 'inventory', 'message' => 'HACKED', 'due_at' => '2030-01-01']],
                ['التنبيهات', 'delete', 'admin.alerts.destroy', ['id' => 'alert']],
                ['الأجهزة', 'put', 'admin.devices.update', ['id' => 'device']],
                ['الأجهزة', 'delete', 'admin.devices.revoke', ['id' => 'device']],
                ['الأجهزة', 'delete', 'admin.devices.destroy', ['id' => 'device']],
                ['الملحقات', 'post', 'admin.devices.peripherals.store', ['device' => 'device']],
                ['الملحقات', 'put', 'admin.devices.peripherals.update', ['device' => 'device', 'id' => 'peripheral'], ['device']],
                ['الملحقات', 'delete', 'admin.devices.peripherals.destroy', ['device' => 'device', 'id' => 'peripheral'], ['device']],
                ['Google', 'post', 'admin.integrations.google.branch.link', ['branch' => 'branch']],
                ['Google', 'post', 'admin.integrations.google.branch.refresh', ['branch' => 'branch']],
                ['Google', 'delete', 'admin.integrations.google.branch.unlink', ['branch' => 'branch']],
                ['Google Business', 'post', 'admin.integrations.googleBusiness.branch.link', ['branch' => 'branch']],
                ['Google Business', 'post', 'admin.integrations.googleBusiness.branch.sync', ['branch' => 'branch']],
                ['محادثات واتساب', 'post', 'admin.whatsappInbox.reply', ['chat' => 'whatsapp_chat']],
                ['محادثات واتساب', 'post', 'admin.whatsappInbox.followUp', ['chat' => 'whatsapp_chat']],
                ['محادثات واتساب', 'post', 'admin.whatsappInbox.order.takeOver', ['chat' => 'whatsapp_chat']],
                ['محادثات واتساب', 'post', 'admin.whatsappInbox.order.close', ['chat' => 'whatsapp_chat']],
                ['محادثات واتساب', 'post', 'admin.whatsappInbox.order.resendLink', ['chat' => 'whatsapp_chat']],
                ['محادثات واتساب', 'post', 'admin.whatsappInbox.order.resendPaid', ['chat' => 'whatsapp_chat']],
                ['أتمتة واتساب', 'put', 'admin.integrations.whatsapp.automations.update', ['automation' => 'channel_automation']],
                ['أتمتة واتساب', 'post', 'admin.integrations.whatsapp.automations.status', ['automation' => 'channel_automation'], [], ['status' => 'paused']],
                ['أتمتة واتساب', 'delete', 'admin.integrations.whatsapp.automations.destroy', ['automation' => 'channel_automation']],
                ['قوالب العروض', 'delete', 'admin.marketing.whatsapp.campaigns.templates.destroy', ['template' => 'campaign_template']],
                ['حملات واتساب', 'post', 'admin.marketing.whatsapp.campaigns.pause', ['campaign' => 'campaign']],
                ['حملات واتساب', 'post', 'admin.marketing.whatsapp.campaigns.resume', ['campaign' => 'campaign']],
                ['حملات واتساب', 'post', 'admin.marketing.whatsapp.campaigns.cancel', ['campaign' => 'campaign']],
                ['أتمتة إنستقرام', 'put', 'admin.integrations.instagram.automations.update', ['automation' => 'instagram_automation']],
                ['أتمتة إنستقرام', 'post', 'admin.integrations.instagram.automations.status', ['automation' => 'instagram_automation'], [], ['status' => 'paused']],
                ['أتمتة إنستقرام', 'delete', 'admin.integrations.instagram.automations.destroy', ['automation' => 'instagram_automation']],
            ],
            'website' => [
                ['صفحات الموقع', 'put', 'admin.website.pages.update', ['id' => 'page']],
                ['صفحات الموقع', 'delete', 'admin.website.pages.destroy', ['id' => 'page']],
                ['أقسام الموقع', 'put', 'admin.website.sections.update', ['id' => 'section']],
                ['أقسام الموقع', 'post', 'admin.website.sections.toggle', ['id' => 'section']],
                ['أقسام الموقع', 'post', 'admin.website.sections.duplicate', ['id' => 'section']],
                ['أقسام الموقع', 'delete', 'admin.website.sections.destroy', ['id' => 'section']],
                ['محرّر الموقع', 'post', 'admin.website.sections.add', ['id' => 'page']],
                ['محرّر الموقع', 'post', 'admin.website.sections.reorder', ['id' => 'page']],
                ['نسخ الموقع', 'post', 'admin.website.restore', ['id' => 'version']],
                ['نسخ المتجر', 'post', 'admin.website.store.restore', ['version' => 'version']],
            ],
            'pos' => [
                ['نقطة البيع', 'put', 'pos.orders.items.update', ['number' => 'order_number', 'item' => 'item'], ['number']],
                ['نقطة البيع', 'put', 'pos.orders.items.addons.update', ['number' => 'order_number', 'item' => 'item', 'addon' => 'item_addon'], ['number']],
                ['نقطة البيع', 'put', 'pos.orders.payment.update', ['number' => 'order_number']],
                ['نقطة البيع', 'post', 'pos.orders.items.store', ['number' => 'order_number'], ['number']],
                ['نقطة البيع', 'post', 'pos.orders.items.replace', ['number' => 'order_number', 'item' => 'item'], ['number']],
                ['نقطة البيع', 'put', 'pos.orders.items.note', ['number' => 'order_number', 'item' => 'item'], ['number']],
                ['نقطة البيع', 'post', 'pos.orders.balance.collect', ['number' => 'order_number']],
                ['نقطة البيع', 'delete', 'pos.orders.discard', ['id' => 'held']],
            ],
        ];
    }

    /**
     * ما يُرسل مع كلّ طرقة — بياناتٌ صالحةُ الشكل ما أمكن، ليبلغ الطلبُ
     * سؤالَ الملكيّة لا أن يُردّ عند التحقّق قبله.
     */
    private function payload(): array
    {
        $b = $this->ids['b'];

        return [
            'name' => 'HACKED', 'title' => 'HACKED', 'message' => 'HACKED', 'note' => 'HACKED', 'reply' => 'HACKED',
            'description' => 'HACKED', 'reason' => 'HACKED', 'label' => 'HACKED', 'body' => 'HACKED',
            'amount' => 1, 'quantity' => 1, 'qty' => 1, 'price' => 1, 'points' => 1, 'cost' => 1,
            'status' => 'مكتمل', 'active' => true, 'confirm' => true, 'is_default' => true,
            'phone' => '91234567', 'email' => 'hacked@evil.test', 'job_title' => 'كاشير',
            'starts_at' => now()->toDateString(), 'ends_at' => now()->addWeek()->toDateString(),
            'type' => 'custom', 'method' => 'cash', 'from' => 'cash', 'language' => 'en',
            'product_ids' => [$b['product']], 'addon_ids' => [$b['addon']], 'order_ids' => [$b['order']],
            'order' => [$b['section']], 'items' => [], 'lines' => [], 'data' => ['text' => 'HACKED'],
            'business_id' => $b['bid'],
        ];
    }

    /** يطرق الأبواب ويجمع ما مسّ متجرَ B أو ربط A بصفوفه */
    private function attack(string $group): void
    {
        $failures = [];
        $a = $this->ids['a'];
        $b = $this->ids['b'];

        foreach (self::doors()[$group] as $door) {
            [$section, $verb, $name, $params] = $door;
            $fromA = $door[4] ?? [];
            $body = ($door[5] ?? []) + $this->payload();

            if (! Route::has($name)) {
                $failures[] = "{$section} | {$name} — المسار غير موجود";

                continue;
            }

            foreach ($fromA === [] ? ['B'] : ['B', 'A+B'] as $shape) {
                $args = [];
                foreach ($params as $param => $key) {
                    $args[$param] = ($shape === 'A+B' && in_array($param, $fromA, true)) ? $a[$key] : $b[$key];
                }

                $uri = strtoupper($verb).' '.Route::getRoutes()->getByName($name)->uri();
                $what = "{$section} | {$uri} | ".json_encode($args, JSON_UNESCAPED_UNICODE)." | المالك المتوقَّع: متجر B | الشكل: {$shape}";

                $status = null;
                $changed = $this->changedTables($this->b->id, function () use ($verb, $name, $args, $body, &$status) {
                    $status = $this->actingAs($this->ownerA)->{$verb.'Json'}(route($name, $args), $body)->getStatusCode();
                });

                if ($changed !== []) {
                    $failures[] = "{$what} → HTTP {$status} · تغيّر في B: ".implode(', ', $changed);
                }

                if ($status >= 200 && $status < 300) {
                    $failures[] = "{$what} → HTTP {$status} (قُبل الطلب)";
                }

                try {
                    RestoreIsolation::assertReferences($this->a->id);
                } catch (RestoreCrossesTenant $e) {
                    $failures[] = "{$what} → صفٌّ في A يُشير إلى B: {$e->where}";
                }
            }
        }

        $this->assertSame([], $failures, "أبوابُ «{$group}» مسّت متجرًا آخر:\n".implode("\n", $failures));
    }

    public function test_catalog_doors_stay_inside_their_shop(): void
    {
        $this->attack('catalog');
    }

    public function test_sales_doors_stay_inside_their_shop(): void
    {
        $this->attack('sales');
    }

    public function test_inventory_and_purchasing_doors_stay_inside_their_shop(): void
    {
        $this->attack('inventory');
    }

    public function test_finance_doors_stay_inside_their_shop(): void
    {
        $this->attack('finance');
    }

    public function test_staff_branch_and_device_doors_stay_inside_their_shop(): void
    {
        $this->attack('staff');
    }

    public function test_website_doors_stay_inside_their_shop(): void
    {
        $this->attack('website');
    }

    public function test_pos_doors_stay_inside_their_shop(): void
    {
        $this->attack('pos');
    }

    /** والبصمةُ كلُّها في آخر المطاف — بعد كلّ الأبواب معًا */
    public function test_after_every_door_shop_b_is_byte_for_byte_the_same(): void
    {
        $before = $this->fingerprint($this->b->id);

        foreach (array_keys(self::doors()) as $group) {
            foreach (self::doors()[$group] as $door) {
                [, $verb, $name, $params] = $door;
                if (Route::has($name)) {
                    $args = array_map(fn ($key) => $this->ids['b'][$key], $params);
                    $this->actingAs($this->ownerA)->{$verb.'Json'}(route($name, $args), ($door[5] ?? []) + $this->payload());
                }
            }
        }

        $this->assertSame($before, $this->fingerprint($this->b->id), 'تغيّر في متجر B شيءٌ — صفٌّ أو ملفّ');
    }

    /**
     * ولا بابَ ذا معرّفٍ يُضاف ويُنسى هنا.
     *
     * كلُّ مسارِ كتابةٍ تحت `/admin` و`/pos` في عنوانه معرّفٌ إمّا في
     * `doors()` وإمّا في `NOT_A_ROW` بسببه.
     */
    private const NOT_A_ROW = [
        'admin.integrations.connect' => '{tool} اسمُ أداةٍ من قائمةٍ ثابتة لا صفّ',
        'admin.settings.templates.update' => '{type} نوعُ مستندٍ من قائمةٍ ثابتة — والإعدادُ بمتجر الجلسة',
        'admin.settings.templates.preview' => 'مثلُه',
        // والبيعُ للجهات: عرضُ السعر والمشروعُ ومذكّرةُ التسليم
        'admin.quotations.update' => '{id} مقيّدٌ بمتجر الجلسة (`find` في متحكّمه) — وحارسُه `AQuotationBecomesAnInvoiceInsideAProjectTest::test_a_neighbour_sees_none_of_it`',
        'admin.quotations.status' => 'مثلُه',
        'admin.quotations.convert' => 'مثلُه',
        'admin.quotations.destroy' => 'مثلُه',
        'admin.projects.update' => 'مثلُه',
        'admin.projects.destroy' => 'مثلُه',
        'admin.projects.invoices' => 'مثلُه — والفاتورةُ تُقرأ بمتجر الجلسة أيضًا',
        'admin.deliveryNotes.store' => '{invoice} فاتورةٌ تُقرأ بمتجر الجلسة — وحارسُه `AQuotationBecomesAnInvoiceInsideAProjectTest::test_a_neighbour_sees_none_of_it`',
        'admin.deliveryNotes.cancel' => 'مثلُه',
        'admin.help.reply' => 'محادثاتُ الدعم تُقرأ بـ`Support::visibleTo` — حارسُها في اختبارات الدعم',
        'admin.integrations.googleBusiness.reply' => '{review} مراجعةُ Google لا تُنشأ بلا حسابٍ مربوط — مقيّدةٌ بفروع المتجر (GoogleBusinessController:164)',
        'admin.preparation.invoiceMove' => '{id} مهمّةُ تجهيزِ فاتورةٍ تظهر بسدادٍ موثَّق — مقيّدةٌ بمتجر الجلسة وفرعه (CustomerInvoicePreparations::board)، وحارسُها `TheBoardPreparesAPaidCustomerInvoiceTest::test_another_shop_neither_sees_nor_touches_the_task`',
        'admin.preparation.invoiceRequeue' => 'مثلُه — والورقةُ من مهمّة المتجر نفسِه (`APaidCustomerInvoicePrintsOnceAtItsTillTest`)',
        'admin.preparation.invoicePrintConfirm' => 'مثلُه — وحارسُها `APaperNeverWaitsOnAGoneTillTest::test_a_neighbours_till_is_never_a_target_and_its_cookie_opens_nothing_here`',
        'admin.preparation.invoiceDetails' => 'مثلُه — مهمّةٌ ظهرت في لوحة متجر الجلسة وفرعه، وحارسُها `DeliveryDetailsAreCorrectedOnTheBoardTest::test_another_shops_task_is_not_found`',
        'admin.customerInvoices.corrections.approve' => '{correction} طلبُ تصحيحٍ يُقرأ بمتجر الجلسة (`FinancialCorrectionController::find`) ثمّ يُقفل بمتجره (`FinancialCorrections::lockPending`) — وحارسُها `AFinancialCorrectionWaitsForASecondPersonTest::test_another_shop_neither_sees_nor_decides_a_request`',
        'admin.customerInvoices.corrections.reject' => 'مثلُه',
        'admin.customerInvoices.corrections.withdraw' => 'مثلُه',
        'pos.printJobs.ack' => '{id} ورقةُ طابورٍ يحجزها صندوقٌ — لا يكتب عليها إلّا صندوقُها ومتجرُها (`PrintJobs::acknowledge`)، وحارسُها `APaidCustomerInvoicePrintsOnceAtItsTillTest::test_two_tills_never_share_one_paper`',
        'admin.subscription.addons.renews' => '{id} استحقاقُ إضافةٍ يُقرأ بمتجر الجلسة (`SubscriptionAddonController::renews`) — وحارسُها `TheOwnerAloneBuysAddonsForHisOwnShopTest::test_a_shop_never_reaches_another_shops_addons_requests_or_invoices`',
        'admin.website.legal.draft' => '{kind} نوعُ صفحةٍ قانونيّة من قائمةٍ ثابتة (`StoreLegal::KINDS`) لا صفّ — والكتابةُ بمتجر الجلسة، وحارسُها `EveryStoreGetsItsLegalPagesWithoutCodeTest::test_one_store_never_shows_another_stores_pages_or_data`',
        'admin.website.legal.publish' => 'مثلُه',
        'admin.website.legal.restore' => 'مثلُه',
        'admin.website.legal.preview' => 'مثلُه — ولا يكتب شيئًا',
        'pos.printJobs.confirm' => '{id} ورقةٌ فتح صندوقٌ حوارَها — لا يجيب عنها إلّا صندوقُها ومتجرُها (`PrintJobs::confirmPrinted`·`notPrinted`)، وحارسُها `AnOpenedPrintDialogIsNotAPrintedPaperTest::test_only_the_till_that_opened_the_dialog_answers_for_it`',
    ];

    public function test_no_id_door_is_left_out(): void
    {
        $covered = [];
        foreach (self::doors() as $group) {
            foreach ($group as $door) {
                $covered[$door[2]] = true;
            }
        }

        $missing = [];
        foreach (Route::getRoutes() as $route) {
            $uri = $route->uri();
            $methods = array_diff($route->methods(), ['GET', 'HEAD']);

            if ($methods === [] || ! str_contains($uri, '{') || ! str_starts_with($uri, 'admin') && ! str_starts_with($uri, 'pos')) {
                continue;
            }

            $name = (string) $route->getName();
            if (! isset($covered[$name]) && ! isset(self::NOT_A_ROW[$name])) {
                $missing[] = implode('|', $methods).' '.$uri.' ('.$name.')';
            }
        }

        $this->assertSame([], $missing, "أبوابُ كتابةٍ بمعرّفٍ لا يطرقها هذا الاختبار:\n".implode("\n", $missing));
    }
}
