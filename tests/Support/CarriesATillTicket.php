<?php

namespace Tests\Support;

use App\Support\TillTicket;
use Illuminate\Support\Carbon;

/**
 * ‏بيعةُ الطابور تحمل تذكرةَ صندوقها منذ #311 (موجز المالك Y §1.5): ما يصل من الطابور بلا
 * تذكرةٍ يُردّ قبل أيّ كتابة ويبقى على الجهاز، حتى يُعتمد تصميمُ انتقالٍ للصناديق المفتوحة
 * يومَ النشر.
 *
 * فاختبارٌ يُرسل بيعةً من الطابور ليختبر شيئًا آخر (النقاط، التكرار، الفاتورة المختلطة)
 * يُرسلها كما تُرسلها الشاشةُ اليوم: بتذكرة من يقف على الصندوق، أُصدرت قبل وقت البيعة،
 * ومعها وقتُها. لا يمسّ هذا ما يختبره، ولا تأكيدًا فيه — يضيف ما صار شرطًا للكتابة فقط.
 */
trait CarriesATillTicket
{
    /** @param array<string, mixed> $payload */
    protected function withTillTicket(array $payload, ?int $branchId = null): array
    {
        if (empty($payload['replay']) || array_key_exists('till_ticket', $payload)) {
            return $payload;
        }

        $at = (int) ($payload['queued_at'] ?? now()->getTimestampMs());
        if ($branchId !== null) {
            session(['current_branch' => $branchId]);
        }

        // ‏أُصدرت قبل البيعة بلحظة — كما تحملها شاشةٌ فتحها صاحبُها ثمّ باع — ويُعاد الوقتُ كما كان
        $was = Carbon::getTestNow();
        Carbon::setTestNow(Carbon::createFromTimestampMs($at)->subSecond());
        try {
            $ticket = TillTicket::issue();
        } finally {
            Carbon::setTestNow($was);
        }

        return $payload + ['till_ticket' => $ticket, 'queued_at' => $at];
    }
}
