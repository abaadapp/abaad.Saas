<?php

namespace App\Console\Commands;

use App\Mail\SubscriptionNoticeMail;
use App\Models\Business;
use App\Models\Setting;
use App\Support\SubscriptionWhatsApp;
use App\Support\Tenancy;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

/**
 * ينذر التاجر قبل أن يقف صندوقه — لا بعده.
 *
 * كان الإقفال يقع بلا خبرٍ يصل: المهمّة اليومية تقلب الحالة وتقيّد في السجلّ
 * ولا ترسل شيئًا، والشريط في اللوحة يحذّر من يفتح اللوحة — ومن انشغل أسبوعًا
 * لا يفتحها. فيجد صباحًا بابًا مقفلًا ولا يعرف السبب.
 *
 * والمواعيد: قبل أسبوعين، وقبل أسبوع، وقبل يوم، ويومَ الانتهاء، ثم في
 * المهلة قبل الإقفال بأسبوعٍ وبيوم، ثم يوم الإقفال. لا يوميًّا: إنذارٌ يصل كل يومٍ يُقرأ زخرفةً في ثالثه، ثم
 * يُصنَّف مزعجًا فلا يُقرأ يوم يجب أن يُقرأ.
 *
 * والإنذارُ يخرج بالبريد وبواتساب من رقم أبعاد معًا (`SubscriptionWhatsApp`):
 * البريدُ على الإنتاج لا يخرج، فبلا واتساب لا يصل شيء. وواتساب لا يخرج قبل
 * أن تعتمد Meta قالبَ المرحلة.
 */
class SubscriptionNotices extends Command
{
    protected $signature = 'subscriptions:notify {--dry : يعرض ولا يرسل}';

    protected $description = 'إنذار أصحاب المتاجر قبل انتهاء الاشتراك وعنده وعند توقّف النظام';

    /**
     * أيّامٌ قبل الانتهاء يُرسَل فيها إنذار — وما عداها صمت.
     *
     * أسبوعان أوّلًا: وقتٌ يكفي لترتيب الدفع قبل أن يصير عجلة (قرار المالك
     * 2026-11-27). ولا يوميًّا: من جدّد توقّف ما بعده من تلقاء نفسه (يتقدّم
     * `ends_at`)، ومن لم يجدّد بعد ثلاثة إنذاراتٍ لا يُقنعه رابعٌ عشر — وإنذارٌ
     * كلَّ يوم يُحظر رقمُ أبعاد بسببه فتنخفض جودتُه عند Meta.
     */
    private const BEFORE = [14, 7, 1];

    /** أيّامٌ قبل الإقفال في المهلة — والأسبوعُ منها يُضبط على طول المهلة: `graceNotices` */
    private const GRACE = [7, 1];

    public function handle(): int
    {
        $dry = (bool) $this->option('dry');
        $contact = Setting::whereNull('business_id')
            ->whereIn('key', ['company', 'official_email', 'phone'])
            ->pluck('value', 'key');

        $sent = 0;
        $whatsapp = 0;

        // ‏‏حالُ القوالب تُقرأ مرّةً للتشغيل كلّه، وحين يُحتاج إليها فقط — لا نداءَ في يومٍ بلا إنذار
        $line = null;
        $statuses = null;
        $read = false;

        // ‏‏ومتجرٌ بلا بريدٍ له هاتفٌ يُنذَر بواتساب — كان يُترك بلا شيء
        Business::whereNotNull('ends_at')
            ->where(fn ($q) => $q->whereNotNull('email')->orWhereNotNull('phone'))
            ->each(function (Business $business) use ($dry, $contact, &$sent, &$whatsapp, &$line, &$statuses, &$read) {
                $stage = $this->stageFor($business);

                if ($stage === null) {
                    return;
                }

                [$name, $days] = $stage;

                $this->line("  {$business->name} — {$name} ({$days})");

                if ($dry) {
                    // ‏‏المعاينةُ لا تسأل Meta ولا تُرسل: تقول لمن سيخرج واتساب إن اعتُمد قالبُه
                    $this->line('    واتساب: '.($business->is_demo ? 'لا (متجر تجريبي)' : SubscriptionWhatsApp::tail(SubscriptionWhatsApp::phone($business))));
                    $sent += filled($business->email) ? 1 : 0;

                    return;
                }

                if (! $read) {
                    $read = true;
                    $line = SubscriptionWhatsApp::line();
                    $statuses = $line ? SubscriptionWhatsApp::statuses($line) : null;
                }

                /*
                 * ‏‏واتساب قبل البريد، وفشلُ أحدهما لا يمنع الآخر: بريدٌ يرمي استثناءً
                 * كان سيُسقط الإنذارَ الوحيد الذي يصل.
                 */
                try {
                    $outcome = SubscriptionWhatsApp::send($business, $name, $line, $statuses);
                    $whatsapp += $outcome === 'sent' ? 1 : 0;
                    $this->line('    واتساب '.SubscriptionWhatsApp::tail(SubscriptionWhatsApp::phone($business)).': '.$outcome);
                } catch (\Throwable $e) {
                    report($e);
                    $this->warn("  ✗ {$business->name} — تعذّر إرسال واتساب");
                }

                if (blank($business->email)) {
                    return;
                }

                /*
                 * فشل رسالةٍ لا يوقف البقيّة: عنوانٌ خاطئ في متجرٍ واحد كان
                 * سيمنع الإنذار عن كل من بعده في القائمة — وهم من يحتاجونه.
                 */
                try {
                    Mail::to($business->email)->send(new SubscriptionNoticeMail(
                        $name,
                        $business->name,
                        $business->ends_at->format('Y-m-d'),
                        $days,
                        [
                            'company' => $contact['company'] ?? null,
                            'email' => $contact['official_email'] ?? null,
                            'phone' => $contact['phone'] ?? null,
                        ],
                    ));
                    $sent++;
                } catch (\Throwable $e) {
                    report($e);
                    $this->warn("  ✗ {$business->name} — تعذّر الإرسال");
                }
            });

        $this->info($dry ? "{$sent} إنذارًا ستُرسَل." : "أُرسل {$sent} إنذارًا.");
        $this->info("واتساب: {$whatsapp}.");

        return self::SUCCESS;
    }

    /**
     * المرحلة التي يقف عندها هذا المتجر اليوم — أو null فلا يُرسل شيء.
     *
     * @return array{0: string, 1: int}|null
     */
    private function stageFor(Business $business): ?array
    {
        // المعطَّلة يدويًّا خارج هذا: أمرها قرارٌ لا موعد، وإنذارُ تجديدٍ فيها تضليل
        if (in_array((string) $business->status, ['معطل', 'معطّل'], true)) {
            return null;
        }

        $daysLeft = Tenancy::daysLeft($business);

        if ($daysLeft > 0) {
            return in_array($daysLeft, self::BEFORE, true) ? ['before', $daysLeft] : null;
        }

        if ($daysLeft === 0) {
            return ['today', 0];
        }

        $graceLeft = Tenancy::graceLeft($business);

        // يوم الإقفال نفسه وحده، لا كل يومٍ بعده إلى الأبد
        if (Tenancy::locked($business)) {
            return $this->lockedToday($business) ? ['locked', 0] : null;
        }

        return in_array($graceLeft, $this->graceNotices($business), true) ? ['grace', $graceLeft] : null;
    }

    /**
     * الأيّامُ الباقيةُ من المهلة التي يُنذَر فيها هذا المتجر.
     *
     * بمهلةِ أسبوعٍ — وهي الافتراض — يقع «قبل الإقفال بأسبوع» على يوم الانتهاء
     * نفسِه، وله رسالتُه (`today`)، وأوّلُ يومٍ بعده يبقى منه ستّة. فكان إنذارُ
     * الأسبوع لا يخرج أبدًا، ولا يصل التاجرَ شيءٌ حتى آخر يوم. فيُرسل في أوّل
     * أيّام المهلة. وما طال عن أسبوعٍ أو قصُر عنه فكما كان.
     *
     * @return list<int>
     */
    private function graceNotices(Business $business): array
    {
        return Tenancy::graceDaysFor($business) === 7 ? [6, 1] : self::GRACE;
    }

    /**
     * أُقفل اليوم؟ — لا «هل هو مقفل».
     *
     * `locksAt` آخرُ لحظةٍ يعمل فيها المتجر، فيوم الإقفال هو اليوم الذي
     * يليها. ومقارنتها باليوم مباشرةً تجعل الرسالة تُرسل في آخر يومٍ يعمل
     * فيه — أو لا تُرسل أبدًا.
     */
    private function lockedToday(Business $business): bool
    {
        return Tenancy::locksAt($business)?->copy()->addDay()->isSameDay(now()) ?? false;
    }
}
