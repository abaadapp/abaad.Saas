<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * ═══ تذكرةُ الصندوق: من باع هذه البيعة — بشهادة الخادم لا بقول المتصفّح ═══
 *
 * البيعةُ تكتمل عند الصندوق وتُحفظ على الجهاز قبل أن تصل الخادم. فإن انقطعت
 * الشبكةُ ثمّ خرج البائعُ ودخل غيرُه، أرسلها الطابورُ بجلسة الثاني — وكان
 * الخادمُ يكتبها باسم من أرسل (`PosCashier::id()`). فتصير نقديّةُ الأوّل
 * ومبيعاتُه باسم الثاني، ولا أثرَ في الحمولة يقول غيرَ ذلك.
 *
 * ═══ ما تفعله التذكرة ═══
 *
 * يُصدرها الخادمُ مع صفحة الصندوق لمن يقف عليه الآن: الحسابُ الداخل،
 * والكاشيرُ المختار (`PosCashier`)، والمتجرُ، والفرعُ، والجهازُ، والجلسة.
 * وتُوقَّع بمفتاح التطبيق، وتُحفظ في `pos_till_tickets` لتُلغى:
 *   - حين يخرج صاحبُها أو يُقفل الشاشة (`Logout`)؛
 *   - حين يُبدَّل الكاشير على الجهاز (`PosCashier::set` و`forget`)؛
 *   - حين يُعطَّل صاحبُها، أو تتغيّر كلمةُ مروره أو دورُه أو صلاحيّاتُه
 *     (`onUserUpdated`، من أيّ بابٍ كُتب ذلك).
 *
 * كلُّ بيعةٍ تحمل تذكرةَ من كان واقفًا يومَ أتمّها. وحين تصل من الطابور يتحقّق
 * الخادمُ من التوقيع، والمتجر، والفرع، ومن أنّ البيعةَ أُتمّت في عمر التذكرة
 * قبل إلغائها — ثمّ يكتبها باسم بائعها، ويكتب مرسلَها في عمودٍ مستقلّ.
 *
 * ═══ وما لا يُتحقّق منه لا يُخمَّن — ولا يُقبل مزوَّرٌ لأنّه بلا اسم ═══
 *
 * ثلاثُ نتائج لا اثنتان (موجز المالك X):
 *
 *   - **مُثبَتة** (`verified`): تُكتب باسم بائعها، ومرسلُها وحده.
 *   - **مشروعةٌ تعذّر إثباتُ بائعها** (`unverified`، الصنف أ): بيعةٌ كانت في طابور
 *     الجهاز قبل أن تبدأ التذاكر في هذا المتجر (`legacy`) — لا تحمل تذكرةً لأنّ
 *     شاشتها سبقتها. تُكتب مرّةً كما قُبضت **بلا بائع**، وتُعرض للمراجعة. لا
 *     تُنسب إلى المرسل ولا إلى غيره، ولا يُعاد كتابةُ ماضٍ.
 *   - **مردودة** (`refused`): مزوّرةٌ أو غيرُ مخوّلة (الصنف ب — `FORGED`)، أو
 *     قرارُها تجاريٌّ لم يُتّخذ بعد (`AWAITING_OWNER`). تُردّ **قبل أيّ كتابة**:
 *     لا طلبَ ولا دفعةَ ولا قيدَ ولا مخزونَ ولا نقاط. ويُكتب الردُّ وسببُه في سجلّ
 *     النشاط بلا سرّ، وتبقى البيعةُ في قائمة مراجعة الجهاز (الطابورُ لا يحذف
 *     مردودًا — #243)، فلا تضيع بيعةٌ مشروعة.
 *
 * ═══ حدودُ الشهادة ═══
 *
 * وقتُ البيعة يقوله الجهاز (`queued_at`)، ولا شاهدَ عليه بلا اتصال. فيُصحَّح
 * بفرق ساعة الجهاز عن الخادم يومَ استلم التذكرة (`served`/`seen`)، ولا يُقبل
 * خارج عمر التذكرة. وموظّفٌ يعبث بشاشته عمدًا قد يُقدّم وقتَ بيعةٍ إلى ما قبل
 * إلغاء تذكرةٍ بقيت على الجهاز — وهذا ما لا يمنعه شيءٌ بلا اتصال، فيبقى
 * المرسلُ مكتوبًا بجانبها دائمًا.
 */
final class TillTicket
{
    /** عمرُ التذكرة: يومٌ يغطّي انقطاعًا طويلًا. وتُجدَّد مع كلّ فتحٍ وكلّ عشر دقائق */
    public const LIFETIME_HOURS = 24;

    /** ‏ما يُعاد بتذكرةٍ قائمة بدل إصدار صفٍّ جديد — ما بقي من عمرها أكثرُ من هذا */
    private const REUSE_HOURS = 12;

    /** ‏هامشُ ساعة الجهاز بعد تصحيح فرقها، بالثواني */
    public const SKEW_SECONDS = 120;

    /** ‏وبلا تصحيح (تذكرةٌ لا يُعرف متى وصلت الجهاز): هامشٌ أوسع */
    public const RAW_SKEW_SECONDS = 300;

    public const VERIFIED = 'verified';

    public const UNVERIFIED = 'unverified';

    public const LIVE = 'live';

    /** ‏ردٌّ قبل أيّ كتابة — انظر `FORGED` و`AWAITING_OWNER` */
    public const REFUSED = 'refused';

    /**
     * ‏الصنف ب: مزوّرٌ أو غيرُ مخوّل — لا يُقبل ولو بلا بائع.
     *
     *   - `bad_signature`/`unknown_ticket`: تذكرةٌ عُدّلت أو لا صفَّ لها؛
     *   - `other_shop`/`other_device`/`other_branch`: تذكرةُ متجرٍ أو جهازٍ أو فرعٍ آخر؛
     *   - `before_ticket`/`no_time`: وقتٌ قبل إصدار التذكرة أو بلا وقت — إعادةُ تشغيلٍ خارج نافذتها؛
     *   - `no_ticket`: بلا تذكرة بعد أن بدأت التذاكرُ في هذا المتجر — نُزعت.
     *   - `sender_not_allowed`: مرسلٌ لا يملك البيع (يُردّ بـ403 قبل المتحكّم — `CheckAbility`).
     */
    public const FORGED = ['bad_signature', 'unknown_ticket', 'other_shop', 'other_device', 'other_branch', 'before_ticket', 'no_time', 'no_ticket', 'sender_not_allowed'];

    /**
     * ‏قرارُها تجاريٌّ لصاحب النشاط ولم يُتّخذ — فتُردّ افتراضًا، ولا تُكتب ولا تضيع:
     *
     *   - `after_revoked`: أُتمّت بعد إلغاء التذكرة (خروج، تبديلُ كاشير، تعطيل، كلمةُ مرور، صلاحيّات)؛
     *   - `expired`: أُتمّت بعد عمر التذكرة (انقطاعٌ أطولُ من يوم)؛
     *   - `cashier_disabled`: أُتمّت قبل تعطيل بائعها، وهو اليوم معطَّل؛
     *   - `cashier_gone`: بائعُها لم يعد من موظّفي المتجر (نُقل أو حُذف).
     */
    public const AWAITING_OWNER = ['after_revoked', 'expired', 'cashier_disabled', 'cashier_gone'];

    /** ‏نوعُ موضوعها في سجلّ النشاط — يراه صاحبُ النشاط وحده (`ActivityLog::booted`) */
    public const REVIEW_SUBJECT = 'till_review';

    /** ‏رسالةُ الردّ للجهاز — تبقى البيعةُ عليه للمراجعة */
    public static function refusal(string $reason): string
    {
        return match (true) {
            $reason === 'other_branch' => __('هذه البيعة أُتمّت في فرعٍ آخر — تُرسل من صندوق فرعها، ولا تُكتب هنا فيُخصم مخزونها من غير رفّها.'),
            in_array($reason, self::AWAITING_OWNER, true) => __('أُتمّت هذه البيعة بتذكرةٍ انتهت أو أُلغيت، أو لبائعٍ عُطّل أو لم يعد في المتجر — لم تُسجَّل، وبقيت على الجهاز حتى يقرّر صاحب النشاط.'),
            default => __('لا تحمل هذه البيعة إثباتًا صالحًا لبائعها على هذا الجهاز وهذا المتجر — لم تُسجَّل، وبقيت على الجهاز للمراجعة.'),
        };
    }

    /**
     * ‏تذكرةُ من يقف على الصندوق الآن — أو `null` إن لم يكن من موظّفي المتجر
     * (مديرُ المنصّة المنتحل، أو جلسةٌ بلا كاشير): لا يُشهد لمن لا يُنسب إليه بيع.
     */
    public static function issue(): ?string
    {
        $user = auth()->user();
        $cashier = PosCashier::current();
        $bid = (int) Demo::bid();

        if (! $user || ! $cashier || (int) $user->business_id !== $bid) {
            return null;
        }

        $branchId = Demo::activeBranchId();
        $deviceId = PosTerminal::current()?->id;
        $session = self::sessionHash();
        $now = now();

        $row = DB::table('pos_till_tickets')
            ->where('business_id', $bid)
            ->where('user_id', $user->id)
            ->where('cashier_id', $cashier->id)
            ->where('session_hash', $session)
            ->whereNull('revoked_at')
            ->where('expires_at', '>', $now->copy()->addHours(self::REUSE_HOURS))
            ->when($branchId === null, fn ($q) => $q->whereNull('branch_id'), fn ($q) => $q->where('branch_id', $branchId))
            ->when($deviceId === null, fn ($q) => $q->whereNull('pos_device_id'), fn ($q) => $q->where('pos_device_id', $deviceId))
            ->orderByDesc('id')
            ->first();

        if (! $row) {
            $id = DB::table('pos_till_tickets')->insertGetId([
                'business_id' => $bid,
                'user_id' => $user->id,
                'cashier_id' => $cashier->id,
                'branch_id' => $branchId,
                'pos_device_id' => $deviceId,
                'session_hash' => $session,
                'nonce' => Str::random(40),
                'issued_at' => $now,
                'expires_at' => $now->copy()->addHours(self::LIFETIME_HOURS),
                'created_at' => $now,
                'updated_at' => $now,
            ]);
            $row = DB::table('pos_till_tickets')->find($id);
        }

        return self::sign([
            't' => (int) $row->id,
            'n' => (string) $row->nonce,
            'b' => (int) $row->business_id,
            'u' => (int) $row->user_id,
            'c' => (int) $row->cashier_id,
            'br' => $row->branch_id === null ? null : (int) $row->branch_id,
            'd' => $row->pos_device_id === null ? null : (int) $row->pos_device_id,
            'iat' => Carbon::parse($row->issued_at)->getTimestamp(),
            'exp' => Carbon::parse($row->expires_at)->getTimestamp(),
            // ‏متى سُلّمت للجهاز — منه يُعرف فرقُ ساعته عن الخادم (`seen`)
            'srv' => $now->getTimestamp(),
        ]);
    }

    /**
     * ‏من باع بيعةً وصلت من الطابور — بعد أن يُتحقَّق من تذكرتها.
     *
     * @return array{mode: string, cashier: ?User, ticket_id: ?int, reason: ?string, claimed: ?int}
     *                                                                                                - `verified`: صحّت، فـ`cashier` بائعُها؛
     *                                                                                                - `unverified`: مشروعةٌ تعذّر إثباتُ بائعها (الصنف أ) — تُكتب بلا بائع للمراجعة؛
     *                                                                                                - `refused`: مزوّرةٌ أو غيرُ مخوّلة (`FORGED`)، أو تنتظر قرار صاحب النشاط
     *                                                                                                  (`AWAITING_OWNER`) — لا تُكتب. و`claimed` من تسمّيه التذكرةُ إن صحّ صفُّها.
     */
    public static function attribute(?string $token, ?int $queuedAtMs, ?int $seenAtMs, int $bid, ?int $branchId, ?int $deviceId): array
    {
        $refused = fn (string $why, ?object $row = null) => [
            'mode' => self::REFUSED, 'cashier' => null, 'ticket_id' => $row ? (int) $row->id : null, 'reason' => $why,
            'claimed' => $row ? (int) $row->cashier_id : null,
        ];

        /*
         * ‏بلا تذكرة: مشروعةٌ إن كانت في طابور الجهاز قبل أن تبدأ التذاكرُ في هذا المتجر
         * (شاشتُها سبقتها) — تُكتب بلا بائع. وبعد ذلك لا تأتي بيعةٌ بلا تذكرة إلّا نُزعت منها.
         */
        if (! is_string($token) || $token === '') {
            return self::legacy($bid, $queuedAtMs)
                ? ['mode' => self::UNVERIFIED, 'cashier' => null, 'ticket_id' => null, 'reason' => 'no_ticket', 'claimed' => null]
                : $refused('no_ticket');
        }

        $claims = self::open($token);
        if ($claims === null) {
            return $refused('bad_signature');
        }

        $row = DB::table('pos_till_tickets')->where('id', $claims['t'])->first();
        if (! $row
            || ! hash_equals((string) $row->nonce, (string) $claims['n'])
            || (int) $row->business_id !== (int) $claims['b']
            || (int) $row->user_id !== (int) $claims['u']
            || (int) $row->cashier_id !== (int) $claims['c']) {
            return $refused('unknown_ticket');
        }

        // ‏تذكرةُ متجرٍ آخر في صندوق هذا المتجر لا تشهد لشيءٍ فيه
        if ((int) $row->business_id !== $bid) {
            return $refused('other_shop');
        }

        /*
         * ‏والتذكرةُ تشهد على جهازها وحده. طابورُ البيعات يعيش في متصفّح الجهاز
         * الذي أُتمّت عليه ولا ينتقل، فبيعةٌ تصل بتذكرةٍ من جهازٍ غيرِ هذا (أو
         * من متصفّحٍ لم يُفعَّل، أو من جهازٍ أُلغي بعدها) حملها أحدٌ إليه بيده.
         */
        $ticketDevice = $row->pos_device_id === null ? null : (int) $row->pos_device_id;
        if ($ticketDevice !== $deviceId) {
            return $refused('other_device', $row);
        }

        // ‏وبيعتْ في فرعٍ غيرِ فرع هذا الصندوق: لا تُكتب هنا فيُخصم مخزونُها من غير رفّها
        $ticketBranch = $row->branch_id === null ? null : (int) $row->branch_id;
        if ($ticketBranch !== $branchId) {
            return $refused('other_branch', $row);
        }

        if ($queuedAtMs === null || $queuedAtMs <= 0) {
            return $refused('no_time', $row);
        }

        /*
         * ‏وقتُ البيعة بساعة الخادم: ساعةُ الجهاز ناقصَ فرقِها يومَ استلم التذكرة.
         * وبلا ذلك الفرق يُقرأ كما هو بهامشٍ أوسع.
         */
        $skew = self::RAW_SKEW_SECONDS;
        $at = intdiv($queuedAtMs, 1000);
        if ($seenAtMs !== null && $seenAtMs > 0 && isset($claims['srv'])) {
            $offset = intdiv($seenAtMs, 1000) - (int) $claims['srv'];
            // ‏فرقٌ يتجاوز يومًا ليس ساعةً منحرفة بل وقتٌ لا يُصدَّق
            if (abs($offset) <= 86400) {
                $at -= $offset;
                $skew = self::SKEW_SECONDS;
            }
        }

        $issued = Carbon::parse($row->issued_at)->getTimestamp();
        $expires = Carbon::parse($row->expires_at)->getTimestamp();
        $until = $row->revoked_at ? min($expires, Carbon::parse($row->revoked_at)->getTimestamp()) : $expires;

        // ‏قبل أن تُصدر تذكرتُها: إعادةُ تشغيلٍ خارج نافذتها — لا تقع بلا عبث
        if ($at < $issued - $skew) {
            return $refused('before_ticket', $row);
        }

        // ‏وما بعد إلغائها أو انتهائها، وبائعٌ لم يعد قائمًا: قرارٌ لصاحب النشاط — تُردّ وتبقى على الجهاز
        if ($at > $until + $skew) {
            return $refused($row->revoked_at && Carbon::parse($row->revoked_at)->getTimestamp() < $expires ? 'after_revoked' : 'expired', $row);
        }

        $cashier = User::where('business_id', $bid)->find((int) $row->cashier_id);
        if (! $cashier) {
            return $refused('cashier_gone', $row);
        }
        if ($cashier->status !== 'نشط') {
            return $refused('cashier_disabled', $row);
        }

        return ['mode' => self::VERIFIED, 'cashier' => $cashier, 'ticket_id' => (int) $row->id, 'reason' => null, 'claimed' => (int) $row->cashier_id];
    }

    /**
     * ‏أكانت هذه البيعةُ بلا تذكرة في طابور الجهاز قبل أن تبدأ التذاكرُ في هذا المتجر؟
     *
     * أوّلُ تذكرةٍ أُصدرت للمتجر هي أوّلُ صفحة صندوقٍ تحمل التذاكر. فبيعةٌ أُتمّت قبلها
     * (بساعة الجهاز، بهامشٍ واسع) سبقتها شاشتُها — مشروعةٌ تعذّر إثباتُ بائعها. ومتجرٌ لم
     * تُصدر له تذكرةٌ بعد لم يبدأ فيه شيء.
     */
    private static function legacy(int $bid, ?int $queuedAtMs): bool
    {
        if (! self::ready()) {
            return true;
        }
        $first = DB::table('pos_till_tickets')->where('business_id', $bid)->min('issued_at');
        if ($first === null) {
            return true;
        }
        if ($queuedAtMs === null || $queuedAtMs <= 0) {
            return false;
        }

        return intdiv($queuedAtMs, 1000) <= Carbon::parse($first)->getTimestamp() + self::RAW_SKEW_SECONDS;
    }

    /** ‏التذكرةُ التي تشهد لبيعةٍ تُرسل الآن من جلستها — إن كانت لهذه الجلسة وكاشيرها */
    public static function forThisSession(?string $token): ?int
    {
        $claims = is_string($token) && $token !== '' ? self::open($token) : null;
        if ($claims === null) {
            return null;
        }

        $row = DB::table('pos_till_tickets')->where('id', $claims['t'])->first();
        $cashier = PosCashier::current();

        return $row
            && hash_equals((string) $row->nonce, (string) $claims['n'])
            && (int) $row->business_id === (int) Demo::bid()
            && $cashier && (int) $row->cashier_id === (int) $cashier->id
            && (string) $row->session_hash === self::sessionHash()
            && $row->revoked_at === null
            ? (int) $row->id : null;
    }

    /** ‏يُلغي كلَّ تذكرةٍ قائمة لهذا المستخدم — حسابًا كان فيها أو كاشيرًا */
    public static function revokeFor(int $userId, string $reason): int
    {
        if (! self::ready()) {
            return 0;
        }

        return DB::table('pos_till_tickets')
            ->whereNull('revoked_at')
            ->where(fn ($q) => $q->where('user_id', $userId)->orWhere('cashier_id', $userId))
            ->update(['revoked_at' => now(), 'revoked_reason' => $reason, 'updated_at' => now()]);
    }

    /** ‏يُلغي ما أُصدر لهذه الجلسة — خروجٌ، أو تبديلُ كاشير */
    public static function revokeSession(string $reason, ?string $sessionId = null): int
    {
        $hash = self::sessionHash($sessionId);
        if ($hash === null || ! self::ready()) {
            return 0;
        }

        return DB::table('pos_till_tickets')
            ->whereNull('revoked_at')
            ->where('session_hash', $hash)
            ->update(['revoked_at' => now(), 'revoked_reason' => $reason, 'updated_at' => now()]);
    }

    /**
     * ‏ما يُلغي تذكرةَ مستخدم حين يُكتب حسابُه — من أيّ بابٍ كُتب.
     *
     * التعطيلُ (حالةٌ خرجت من «نشط»)، وكلمةُ مرورٍ جديدة، ودورٌ أو صلاحيّاتٌ
     * تغيّرت: ما باعه قبلها يبقى باسمه، وما يُتمّ بعدها بتذكرته لا يُشهد له.
     */
    public static function onUserUpdated(User $user): void
    {
        $reason = match (true) {
            $user->wasChanged('status') && $user->getOriginal('status') === 'نشط' && $user->status !== 'نشط' => 'disabled',
            $user->wasChanged('password') => 'password',
            $user->wasChanged('role') || $user->wasChanged('permissions') => 'permissions',
            $user->wasChanged('business_id') => 'moved',
            default => null,
        };

        if ($reason !== null) {
            self::revokeFor((int) $user->id, $reason);
        }
    }

    /**
     * ‏الجدولُ موجود — كودٌ سبق هجرتَه بلحظةٍ (أو اختبارٌ بلا هجراته) لا يُسقط
     * خروجًا ولا تبديلَ كاشير لأجل تذكرةٍ لم تُصدر أصلًا.
     */
    private static ?bool $ready = null;

    private static function ready(): bool
    {
        return self::$ready ??= Schema::hasTable('pos_till_tickets');
    }

    public static function sessionHash(?string $sessionId = null): ?string
    {
        $id = $sessionId ?? (app()->bound('session') && session()->isStarted() ? session()->getId() : null);

        return $id ? hash_hmac('sha256', $id, self::key()) : null;
    }

    /** ‏ما تحمله التذكرة (للشاشة: من يملك هذه البيعة على الجهاز) — بعد أن يصحّ توقيعُها */
    public static function open(string $token): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3 || $parts[0] !== 'v1') {
            return null;
        }

        $expected = self::b64(hash_hmac('sha256', 'v1.'.$parts[1], self::key(), true));
        if (! hash_equals($expected, $parts[2])) {
            return null;
        }

        $claims = json_decode((string) base64_decode(strtr($parts[1], '-_', '+/')), true);

        return is_array($claims) && isset($claims['t'], $claims['n'], $claims['b'], $claims['u'], $claims['c']) ? $claims : null;
    }

    private static function sign(array $claims): string
    {
        $body = self::b64((string) json_encode($claims, JSON_UNESCAPED_SLASHES));

        return 'v1.'.$body.'.'.self::b64(hash_hmac('sha256', 'v1.'.$body, self::key(), true));
    }

    private static function key(): string
    {
        return hash_hmac('sha256', 'abaad-till-ticket', (string) config('app.key'), true);
    }

    private static function b64(string $raw): string
    {
        return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
    }
}
