<?php

namespace Tests\Support;

use App\Models\PlatformDocument;
use App\Models\PlatformDocumentTemplate;
use App\Models\SignupRequest;
use App\Models\SignupRequestDocument;
use App\Support\Agreements\ServiceTermsDrafts;

/** أدواتُ اختبار الاتفاقية الموحّدة — بياناتٌ وهميّةٌ، ولا يُعتمد شيءٌ إلّا بما يكتبه الاختبارُ نفسُه */
trait SignsUnifiedAgreements
{
    /** يزرع المسوّدات (كما تفعل الهجرة) — ولا يعتمد شيئًا */
    protected function seedTerms(): void
    {
        ServiceTermsDrafts::run();
    }

    /**
     * يعتمد قانونيًّا شروطَ الرموز المذكورة (أو كلَّها) كما يفعل المراجع: يحذف وسمَ المسوّدة (إصدارٌ جديد) ثمّ يعتمد.
     *
     * @param  list<string>|null  $codes
     */
    protected function approveTerms(?array $codes = null): void
    {
        $query = PlatformDocumentTemplate::serviceTerms();
        if ($codes !== null) {
            $query->whereIn('service_code', $codes);
        }
        foreach ($query->get() as $t) {
            $strip = fn (array $rows) => array_values(array_filter($rows, fn ($i) => ! str_starts_with((string) ($i['h'] ?? ''), '[')));
            $t->forceFill(['terms' => $strip($t->terms ?? []), 'terms_en' => $strip($t->terms_en ?? []), 'version' => $t->version + 1])->save();
            $t->recordVersion($this->platform);
            $t->forceFill([
                'legal_status' => PlatformDocumentTemplate::LEGAL_APPROVED, 'legal_approved_by' => $this->platform->id,
                'legal_approved_by_name' => $this->platform->name, 'legal_approved_at' => now(),
                'legal_approved_version' => $t->version, 'legal_approved_hash' => $t->contentHash(),
            ])->save();
        }
    }

    protected function currentDoc(SignupRequest $r): SignupRequestDocument
    {
        return $r->fresh()->currentDocument();
    }

    /** صورةُ توقيعٍ صالحة (PNG) — تختلف بالمعامل لتتميّز توقيعاتُ مستنداتٍ مختلفة */
    protected function signaturePng(int $w = 600, int $h = 200, int $shift = 0): string
    {
        $img = imagecreatetruecolor($w, $h);
        imagefill($img, 0, 0, imagecolorallocate($img, 255, 255, 255));
        imagesetthickness($img, 3);
        imageline($img, 20 + $shift, 150, (int) ($w * 0.8), 40 + $shift, imagecolorallocate($img, 15, 15, 15));
        ob_start();
        imagepng($img);

        return 'data:image/png;base64,'.base64_encode((string) ob_get_clean());
    }

    /** العميلُ يوقّع من رابطه بلا حساب */
    protected function clientSigns(string $token, array $over = [], bool $json = true)
    {
        auth()->forgetGuards();
        $body = $over + ['client' => ['name' => 'سالم الهنائي'], 'signer_role' => 'المالك', 'agree' => '1', 'signature' => $this->signaturePng()];

        $response = $json ? $this->postJson(route('documents.sign.submit', $token), $body) : $this->post(route('documents.sign.submit', $token), $body);
        // يعود مديرُ المنصّة إلى جلسته بعد أن كان الطلبُ طلبَ العميل بلا حساب
        $this->actingAs($this->platform);

        return $response;
    }

    protected function agreementOf(SignupRequest $r): ?PlatformDocument
    {
        return PlatformDocument::where('signup_request_id', $r->id)->where('kind', 'agreement')->latest('id')->first();
    }
}
