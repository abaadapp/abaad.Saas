<?php

namespace App\Support\Session;

use Illuminate\Support\Arr;

/**
 * حفظُ الجلسة بالدمج لا بالاستبدال — مطفأٌ افتراضيًّا (`session.merge`، ‏`SESSION_MERGE`).
 *
 * ═══ ما يعالجه ═══
 *
 * المشغّلُ الأصليّ يقرأ الحِملَ أوّلَ الطلب ويكتبه كاملًا آخرَه. فطلبان معًا على جلسةٍ واحدة: يمحو آخرُهما
 * انتهاءً ما كتبه الآخر — رسالةٌ لا تظهر، أو فرعٌ اختير فعاد. وهو نادرٌ ما دام الخادمُ واحدًا، ويكثر حين
 * يكتب نظامان في الصفّ نفسه (نقلُ الواجهة الخلفيّة إلى Node على مراحل).
 *
 * ═══ كيف ═══
 *
 *   1. يُحفظ الحِملُ كما قُرئ (الأساس).
 *   2. عند الكتابة يُقفل الصفُّ ويُقرأ حِملُه الآن.
 *   3. يُطبَّق عليه ما غيّره هذا الطلبُ وحدَه، مفتاحًا مفتاحًا. والمفتاحُ الواحدُ يغيّره طلبان: يبقى آخرُهما.
 *
 * ═══ وما يبقى كما في `OwnerCheckedDatabaseSessionHandler` ═══
 *
 * القراءةُ حرفًا. وصفٌّ تبدّل صاحبُه لا يُكتب عليه، وصفٌّ حُذف (خروجٌ، تعطيل، كلمةٌ جديدة) لا يُنشأ من جديد.
 * والجلسةُ المنتهية تُستبدل ولا تُدمج، كي لا يعود منها الدخولُ القديم. وصيغةُ الصفّ هي هي، فالتشغيلُ
 * والإطفاءُ لا يُخرجان أحدًا.
 *
 * والدمجُ لحِملِ JSON غيرِ المشفَّر (إعدادُنا). مع `session.encrypt` أو صيغة `php` لا يُفهم الحِملُ فيُكتب كاملًا كاليوم.
 */
class MergingDatabaseSessionHandler extends OwnerCheckedDatabaseSessionHandler
{
    /** @var array<string, string|false> الحِملُ كما قُرئ — `false`: منتهية، تُستبدل */
    private array $base = [];

    /** @var array<string, bool> أوُجد الصفُّ عند القراءة */
    private array $found = [];

    /** @var array<string, int|string|null> صاحبُ الصفّ كما قُرئ */
    private array $owner = [];

    public function read($sessionId): string|false
    {
        $this->exists = false;
        $data = parent::read($sessionId);

        $this->found[$sessionId] = (bool) $this->exists;
        $this->owner[$sessionId] = $this->ownerAtRead;
        // والمنتهيةُ والمفقودةُ كلتاهما تُقرآن فارغتين، ولا تستويان: المفقودةُ أساسُها فارغ
        $this->base[$sessionId] = $this->exists && $data === '' ? false : ($data === '' ? '[]' : $data);

        return $data;
    }

    /** أوُجد صفُّ هذا المعرّف حين قُرئ في هذا الطلب؟ ‏`null`: لم يُقرأ */
    public function wasFound(string $sessionId): ?bool
    {
        return $this->found[$sessionId] ?? null;
    }

    public function write($sessionId, $data): bool
    {
        if (! array_key_exists($sessionId, $this->found)) {
            $this->read($sessionId);
        }

        // لا صفَّ بعد: يُدرَج، ومن سبقنا إلى الإدراج بالمعرّف نفسه يُدمج معه. وما حُذف أثناء الطلب لا يعود
        $payload = $this->getDefaultPayload($data);
        $written = ! $this->found[$sessionId]
            && $this->getQuery()->insertOrIgnore(Arr::set($payload, 'id', $sessionId)) === 1;

        if (! $written) {
            $data = $this->connection->transaction(function () use ($sessionId, $data, $payload) {
                $row = $this->getQuery()->where('id', $sessionId)->lockForUpdate()->first(['payload', 'user_id']);

                if ($row === null || (string) $row->user_id !== (string) $this->owner[$sessionId]) {
                    return null;
                }
                if ($this->base[$sessionId] !== false) {
                    $data = self::merge($this->base[$sessionId], $data, base64_decode($row->payload));
                }
                $this->getQuery()->where('id', $sessionId)->update(['payload' => base64_encode($data)] + $payload);

                return $data;
            });
        }

        // وكتابةٌ ثانيةٌ في الطلب نفسه أساسُها ما كُتب الآن
        if ($data !== null) {
            $this->found[$sessionId] = true;
            $this->base[$sessionId] = $data;
            $this->owner[$sessionId] = array_key_exists('user_id', $payload) ? $payload['user_id'] : $this->owner[$sessionId];
        }

        return $this->exists = true;
    }

    /**
     * دمجٌ ثلاثيٌّ بالمفتاح: ما في القاعدة الآن + ما غيّره هذا الطلب.
     *
     * ما أضفتُه أو غيّرتُه يغلب، وما حذفتُه يُحذف إن لم يغيّره غيري منذ قرأتُه. والوميضُ (`_flash`) قائمتا
     * أسماءٍ تُدمجان عنصرًا عنصرًا: رسالةٌ كتبها طلبٌ آخر بعد قراءتي تُعرض مرّةً ثمّ تزول، ولا يبتلعها تعميري.
     */
    public static function merge(string $baseJson, string $mineJson, string $theirsJson): string
    {
        $base = json_decode($baseJson, true);
        $mine = json_decode($mineJson, true);
        $theirs = json_decode($theirsJson, true);

        if (! is_array($base) || ! is_array($mine) || ! is_array($theirs)) {
            return $mineJson;
        }

        $same = fn ($a, $b) => json_encode($a) === json_encode($b);
        $out = $theirs;
        $kept = [];

        foreach ($mine as $key => $value) {
            if ($key !== '_flash' && (! array_key_exists($key, $base) || ! $same($base[$key], $value))) {
                $out[$key] = $value;
            }
        }

        foreach ($base as $key => $value) {
            if ($key === '_flash' || array_key_exists($key, $mine) || ! array_key_exists($key, $theirs)) {
                continue;
            }
            if ($same($theirs[$key], $value)) {
                unset($out[$key]);
            } else {
                $kept[] = $key; // وميضٌ جديدٌ بالمفتاح نفسه كُتب بعد قراءتي
            }
        }

        $flash = [];
        foreach (['old', 'new'] as $list) {
            $b = (array) ($base['_flash'][$list] ?? []);
            $m = (array) ($mine['_flash'][$list] ?? []);
            $t = (array) ($theirs['_flash'][$list] ?? []);
            $flash[$list] = array_merge(array_diff($t, array_diff($b, $m)), array_diff($m, $b));
        }
        $out['_flash'] = [
            'old' => array_values(array_unique(array_merge($flash['old'], $kept))),
            'new' => array_values(array_unique($flash['new'])),
        ];

        return json_encode($out);
    }
}
