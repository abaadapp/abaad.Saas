<?php

namespace App\Support\Session;

use Illuminate\Database\QueryException;
use Illuminate\Session\DatabaseSessionHandler;
use Illuminate\Support\Arr;

/**
 * T4C (تجربة Node — النسخة المعزولة فقط): حفظ الجلسة بالدمج تحت قفل الصفّ.
 *
 * المعالج الأصليّ يقرأ الحمولة أوّل الطلب ويكتبها كاملةً آخره، فيمحو ما كتبه
 * طلبٌ آخر بينهما — من Laravel نفسه أو من AdonisJS. هنا:
 *
 *   1. تُحفظ الحمولة كما قُرئت (الأساس).
 *   2. عند الكتابة يُقفل الصفّ (SELECT … FOR UPDATE) وتُقرأ حمولته الحاليّة.
 *   3. يُطبَّق على الحاليّة ما غيّره هذا الطلب وحده (دمج ثلاثيّ بالمفتاح).
 *
 * والقفل هو قفل الصفّ في PostgreSQL نفسه: AdonisJS يكتب بجملة UPDATE واحدة
 * على الصفّ ذاته، فيتسلسل الطرفان بلا جدول أقفال ولا خدمة إضافيّة.
 *
 * ولا إحياء: صفٌّ كان موجودًا عند القراءة ثم حُذف (خروج/إبطال) لا يُعاد إدراجه،
 * وجلسة منتهية تُكتب فوقها كاملةً ولا تُدمج (كي لا يعود مفتاح الدخول القديم).
 */
class MergingDatabaseSessionHandler extends DatabaseSessionHandler
{
    /** @var array<string, string|false> الحمولة كما قُرئت؛ false = منتهية (تُستبدل ولا تُدمج) */
    protected array $base = [];

    /** @var array<string, bool> هل وُجد الصفّ عند القراءة */
    protected array $found = [];

    public function read($sessionId): string|false
    {
        $session = (object) $this->getQuery()->find($sessionId);

        if ($this->expired($session)) {
            $this->exists = true;
            $this->found[$sessionId] = true;
            $this->base[$sessionId] = false;

            return '';
        }

        if (isset($session->payload)) {
            $this->exists = true;
            $this->found[$sessionId] = true;

            return $this->base[$sessionId] = base64_decode($session->payload);
        }

        $this->found[$sessionId] = false;
        unset($this->base[$sessionId]);

        return '';
    }

    /** هل وُجد صفّ هذا المعرّف حين قُرئ في هذا الطلب؟ (null = لم يُقرأ) */
    public function wasFound(string $sessionId): ?bool
    {
        return $this->found[$sessionId] ?? null;
    }

    public function write($sessionId, $data): bool
    {
        $payload = $this->getDefaultPayload($data);

        $this->connection->transaction(function () use ($sessionId, $data, $payload) {
            $row = $this->getQuery()->where('id', $sessionId)->lockForUpdate()->first();

            if ($row) {
                $base = $this->base[$sessionId] ?? false;
                if ($base !== false) {
                    $payload['payload'] = base64_encode($this->merge($base, $data, base64_decode($row->payload)));
                }
                $this->getQuery()->where('id', $sessionId)->update($payload);
                $this->base[$sessionId] = base64_decode($payload['payload']);

                return;
            }

            if (($this->found[$sessionId] ?? false) === true) {
                // كان موجودًا وحُذف أثناء الطلب: خروج أو إبطال — لا يُعاد
                return;
            }

            try {
                $this->getQuery()->insert(Arr::set($payload, 'id', $sessionId));
                $this->found[$sessionId] = true;
                $this->base[$sessionId] = $data;
            } catch (QueryException) {
                // سبقنا طلبٌ آخر إلى الإدراج بالمعرّف نفسه — يبقى ما أدرجه
            }
        });

        return $this->exists = true;
    }

    public function destroy($sessionId): bool
    {
        // بعد الهدم يبقى المعرّف «كان موجودًا»: أيّ كتابة لاحقة به في هذا الطلب تُهمَل
        $this->found[$sessionId] = true;
        unset($this->base[$sessionId]);

        return parent::destroy($sessionId);
    }

    /**
     * دمج ثلاثيّ بالمفتاح: الحاليّ في القاعدة + ما غيّره هذا الطلب.
     * ما أضفتُه أو غيّرتُه يغلب؛ ما حذفتُه يُحذف إن لم يغيّره غيري منذ قرأتُه.
     */
    protected function merge(string $baseJson, string $mineJson, string $theirsJson): string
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
            if ($key === '_flash') {
                continue;
            }
            if (! array_key_exists($key, $base) || ! $same($base[$key], $value)) {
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
                // وميضٌ جديد كُتب بالمفتاح نفسه بعد قراءتي: يبقى، ويبقى معلَّمًا ليُعرض مرّةً ثم يزول
                $kept[] = $key;
            }
        }

        $flash = [];
        foreach (['old', 'new'] as $list) {
            $b = (array) ($base['_flash'][$list] ?? []);
            $m = (array) ($mine['_flash'][$list] ?? []);
            $t = (array) ($theirs['_flash'][$list] ?? []);
            $flash[$list] = array_merge(array_diff($t, array_diff($b, $m)), array_diff($m, $b));
        }
        $flash['old'] = array_merge($flash['old'], $kept);
        $out['_flash'] = [
            'old' => array_values(array_unique($flash['old'])),
            'new' => array_values(array_unique($flash['new'])),
        ];

        return json_encode($out);
    }
}
