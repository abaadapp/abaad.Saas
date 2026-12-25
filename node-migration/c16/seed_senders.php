<?php
// C16 — ما يحتاجه إرسالا المنصّة (عرضُ التسجيل وفاتورةُ الاشتراك) فوق بذرة القسم: يُنادى من c16/senders.mjs والقاعدةُ ملتقطة. الصفوفُ الماليّة بخدمات Laravel نفسها. لا رقمَ حقيقيًّا.
if (! getenv('C16_WORLD')) { fwrite(STDERR, "يُنادى من c16/senders.mjs وحده\n"); exit(2); }
require dirname(__DIR__).'/t4/boot.php';
use App\Models\{Business, CrmLead, Invoice, PlatformDocument, Setting, SignupRequest, SignupRequestDocument, User};
use App\Support\{Billing, PlatformDocuments};
use App\Support\Agreements\UnifiedAgreement;
use App\Support\Platform\{PlatformPaper, SubscriptionFile};
use App\Support\Signup\{SignupDocuments, SignupRequests};
use Illuminate\Support\Facades\DB;
app()->setLocale('ar');
$super = User::where('email', 'super@poc.test')->firstOrFail(); auth()->setUser($super);
foreach (['legal_name' => 'شركة أبعاد الاصطناعيّة', 'legal_trade_name' => 'أبعاد', 'legal_cr' => '1234567', 'legal_address' => 'مسقط', 'official_email' => 'team@poc.test', 'app_name' => 'أبعاد'] as $k => $v) Setting::updateOrCreate(['business_id' => null, 'key' => $k], ['value' => $v]);
foreach (App\Models\PlatformDocumentTemplate::serviceTerms()->get() as $t) $t->forceFill(['legal_status' => 'approved', 'legal_approved_version' => $t->version, 'legal_approved_hash' => $t->contentHash(), 'legal_approved_at' => now(), 'legal_approved_by' => $super->id])->save();
$plan = App\Models\Plan::create(['name' => 'باقة C16', 'name_en' => 'C16 plan', 'code' => 'c16', 'monthly_price' => 25.555, 'yearly_price' => 255.5, 'max_branches' => 3, 'max_employees' => 10, 'max_products' => null, 'capabilities' => ['website'], 'features' => ['ميزة'], 'color' => 'info', 'is_popular' => false]);
$png = (function () { $im = imagecreatetruecolor(200, 80); imagefill($im, 0, 0, imagecolorallocate($im, 255, 255, 255)); imageline($im, 5, 5, 190, 70, 0); imageline($im, 5, 70, 190, 5, 0); ob_start(); imagepng($im); return 'data:image/png;base64,'.base64_encode(ob_get_clean()); })();
$id = [];
$lead = fn (string $k, string $phone) => tap(CrmLead::create(['name' => "عميل $k", 'phone' => $phone, 'stage' => 'new', 'source' => 'whatsapp']), fn ($l) => $l->forceFill(['whatsapp_window_at' => now()->subHour()])->save());
$make = function (string $k, string $phone, bool $done) use (&$id, $super, $plan, $lead, $png) {
    $r = SignupRequests::save(['business' => ['name' => "شركة $k", 'type' => 'كافيه', 'sector_id' => 1, 'city' => 'مسقط', 'address' => 'شارع'], 'owner' => ['name' => "صاحب $k", 'phone' => $phone, 'email' => "$k@example.com"], 'subscription' => ['mode' => 'paid', 'plan_id' => $plan->id, 'cycle' => 'yearly'], 'agreement' => ['custom' => false], 'pricing' => ['setup_fee' => 10.125], 'addons' => [], 'document' => ['valid_days' => 15]], $super);
    $l = $lead($k, '968'.$phone); $r->forceFill(['crm_lead_id' => $l->id])->save(); $id["lead_$k"] = $l->id; $id["sr_$k"] = $r->id;
    $d = SignupDocuments::issue($r, $super); $id["srd_$k"] = $d->id;
    if (! $done) return;
    $r = SignupRequests::approve($r->fresh(), $super); $r = SignupRequests::recordPayment($r, (float) $d->total, 'تحويل', 'REF-1', $super, true);
    UnifiedAgreement::issue($d->fresh(), $super); $doc = PlatformDocument::where('signup_document_id', $d->id)->firstOrFail();
    PlatformDocuments::sign($doc, ['name' => 'موقّع تجريبيّ'], $png, '10.0.0.9', 'agent/1.0', null, [], 'المالك');
    SignupRequests::create($r->fresh(), 'c16.'.$k, 'password-1', $super);
    $id["biz_$k"] = SignupRequest::find($r->id)->business_id; $inv = Invoice::where('business_id', $id["biz_$k"])->orderBy('id')->firstOrFail();
    // الأصولُ محفوظةٌ والرابطُ مُنشأ: ما يُقرأ في النظامين بايتاتٌ واحدة ورمزٌ واحد
    SubscriptionFile::invoicePdf($inv); SubscriptionFile::agreementPdf($doc->fresh()); SubscriptionFile::full(Business::find($id["biz_$k"]), true, $inv); PlatformPaper::shareUrl($inv->fresh());
    $id["inv_$k"] = $inv->id; $id["doc_$k"] = $doc->id;
};
$make('quote', '91230001', false); $make('done', '91230002', true);
$id['inv_unpaid'] = Invoice::create(['number' => Billing::nextNumber(), 'business_id' => $id['biz_done'], 'amount' => 7.5, 'issued_at' => now(), 'status' => Billing::UNPAID, 'kind' => Billing::KIND_ADDON])->id;
$id['inv_plain'] = Invoice::create(['number' => 'INV-C16-PLAIN', 'business_id' => $id['biz_done'], 'plan_id' => $plan->id, 'amount' => 12.345, 'issued_at' => now(), 'status' => Billing::PAID, 'kind' => Billing::KIND_SUBSCRIPTION])->id; // بلا اتفاقيةٍ ولا أصلٍ محفوظ
// ملحقٌ موقّعٌ للاتفاقية نفسِها وفاتورتُه المدفوعة: ملغًى في الأساس فلا يدخل ملفًّا، وتُحييه سيناريوهاتُه
$a = PlatformDocument::find($id['doc_done'])->replicate(); $a->forceFill(['number' => 'ADD-C16-1', 'kind' => PlatformDocument::KIND_ADDENDUM, 'parent_document_id' => $id['doc_done'], 'signup_document_id' => null, 'signup_request_id' => null, 'token' => str_repeat('c', 32), 'token_hash' => hash('sha256', 'c16-addendum'), 'status' => 'cancelled', 'invoice_id' => null])->save(); $id['addendum'] = $a->id;
$id['super'] = $super->id;
Illuminate\Support\Facades\Queue::setDefaultDriver('database');
foreach (['SendSignupQuoteWhatsApp' => ['ar'], 'SendPlatformInvoiceWhatsApp' => []] as $k => $more) { $n = "App\\Jobs\\$k"; app('queue')->connection('database')->pushOn('whatsapp', new $n(424242, ...$more)); $row = DB::table('jobs')->orderByDesc('id')->first(); $id['jobs'][$k] = $row->payload; DB::table('jobs')->where('id', $row->id)->delete(); }
$check = [SignupRequestDocument::find($id['srd_quote'])->pdf_status, SignupRequestDocument::find($id['srd_done'])->pdf_status];
if ($check !== ['archived', 'archived']) { fwrite(STDERR, 'الوثائقُ لم تُؤرشف: '.json_encode($check)); exit(1); }
echo "\n".json_encode($id, JSON_UNESCAPED_UNICODE)."\n";
