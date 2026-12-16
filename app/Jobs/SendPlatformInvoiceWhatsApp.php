<?php

namespace App\Jobs;

use App\Models\PlatformInvoiceSend;
use App\Support\Platform\InvoiceSends;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Cache;

/**
 * يُخرج ما اختار المديرُ إرسالَه من فاتورةٍ — خارجَ أيّ معاملة، ومرّةً واحدة.
 *
 * كأختها (`SendSignupQuoteWhatsApp`): تحجز صفَّها قبل أن تكلّم Meta؛ فإن انقطعت بين الحجز وكتابة المعرّف لم تُعَد —
 * رسالةٌ قد خرجت لا تُرسَل ثانيةً، ويُكتب على الصفّ أنّ مصيرها غيرُ مؤكَّد.
 */
class SendPlatformInvoiceWhatsApp implements ShouldQueue
{
    use Queueable;

    public $tries = 3;

    public array $backoff = [30, 120];

    public function __construct(public int $sendId)
    {
        $this->afterCommit();
        $this->onQueue((string) config('whatsapp.queue', 'whatsapp'));
    }

    public function handle(): void
    {
        $row = PlatformInvoiceSend::find($this->sendId);
        if (! $row || $row->status !== 'queued' || $row->provider_message_id !== null) {
            return;
        }

        $key = 'platform-invoice-send:'.$row->id;
        if (! Cache::add($key, 'sending', now()->addHours(24))) {
            InvoiceSends::mark($row, 'failed', __('انقطع الإرسال قبل تأكيده — قد تكون الرسالةُ خرجت؛ تحقّق من المحادثة قبل إعادة الإرسال.'));

            return;
        }

        $result = InvoiceSends::deliver($row);
        if ($result['ok']) {
            return;
        }
        if ($result['retryable'] && $this->attempts() < $this->tries) {
            Cache::forget($key);
            $this->release($this->backoff[$this->attempts() - 1] ?? 120);

            return;
        }
        if ($result['retryable']) {
            InvoiceSends::mark($row->fresh(), 'failed', $row->fresh()->error ?: __('تعذّر الإرسال بعد عدّة محاولات.'));
        }
    }
}
