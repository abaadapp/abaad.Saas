<?php

namespace App\Jobs;

use App\Models\SignupRequestSend;
use App\Support\Signup\SignupQuoteWhatsApp;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

/**
 * يُرسل وثيقةَ طلب التسجيل من رقم مبيعات أبعاد — خارجَ معاملة الطلب.
 *
 * ═══ ولا رسالتان ═══
 *
 * المهمّةُ تحجز صفَّها قبل أن تكلّم Meta (`Cache::add`)، وتكتب المعرّفَ بعده. فإن ماتت بين الاثنين لم
 * تُعَد المحاولة: رسالةٌ قد خرجت لا تُرسَل ثانيةً، ويُكتب على الصفّ أنّ مصيرها غيرُ مؤكَّد ليتحقّق المدير
 * قبل إعادة الإرسال. وما فشل لعطبٍ عابرٍ في الشبكة قبل أن يصل Meta يُفكّ حجزُه ويُعاد.
 */
class SendSignupQuoteWhatsApp implements ShouldQueue
{
    use Queueable;

    public $tries = 3;

    public array $backoff = [30, 120];

    private const CLAIM_HOURS = 24;

    public function __construct(public int $sendId, public string $language = 'ar')
    {
        $this->afterCommit();
        $this->onQueue((string) config('whatsapp.queue', 'whatsapp'));
    }

    public static function claimKey(int $sendId): string
    {
        return 'signup-quote-send:'.$sendId;
    }

    public function handle(): void
    {
        $row = SignupRequestSend::find($this->sendId);

        if (! $row || $row->status !== 'queued' || $row->provider_message_id !== null) {
            return;
        }

        $key = self::claimKey($row->id);
        if (! Cache::add($key, 'sending', now()->addHours(self::CLAIM_HOURS))) {
            // حُجز من قبل ولم يُكتب معرّف: محاولةٌ سابقةٌ انقطعت بعد أن كلّمت Meta — لا تُكرَّر
            SignupQuoteWhatsApp::mark($row, 'failed', __('انقطع الإرسال قبل تأكيده — قد تكون الرسالةُ خرجت؛ تحقّق من المحادثة قبل إعادة الإرسال.'));

            return;
        }

        $result = SignupQuoteWhatsApp::deliver($row, $this->language);

        if ($result['ok']) {
            Cache::put($key, 'sent', now()->addHours(self::CLAIM_HOURS));

            return;
        }

        if ($result['retryable'] && $this->attempts() < $this->tries) {
            // لم يصل Meta شيء: يُفكّ الحجزُ وتُعاد المحاولة
            Cache::forget($key);
            $this->release($this->backoff[$this->attempts() - 1] ?? 120);

            return;
        }

        if ($result['retryable']) {
            SignupQuoteWhatsApp::mark($row->fresh(), 'failed', $row->fresh()->error ?: __('تعذّر الإرسال بعد عدّة محاولات.'));
        }

        Log::warning('signup quote whatsapp: not sent', ['send' => $row->id, 'status' => $row->fresh()->status]);
    }
}
