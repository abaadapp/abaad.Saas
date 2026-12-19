<?php

namespace App\Support\Session;

use Illuminate\Session\DatabaseSessionHandler;

/**
 * مشغّلُ الجلسات `database` كما هو — إلّا أنّ طلبًا لا يكتب على صفٍّ تبدّل صاحبُه وهو يعمل.
 *
 * ═══ ما كان ═══
 *
 * إخراجُ الموظّف من أجهزته (`UserSessions::end`) يحذف صفوفَ جلساته. لكنّ طلبًا له كان جاريًا
 * لحظةَ الحذف يحمل الجلسةَ في ذاكرته، ويكتبها عند انتهائه بـ`UPDATE … WHERE id`. إن حُذف الصفُّ
 * ولم يعد، لم يكتب شيئًا. وإن وصل في الأثناء طلبٌ آخر بالكعكة القديمة، أنشأ له Laravel صفَّ
 * زائرٍ بالمعرّف نفسه — فيقع `UPDATE` الطلبِ الجاري عليه ويملؤه بالدخول القديم: عادت الجلسةُ
 * المُلغاة، والكعكةُ القديمة تدخل من جديد. وكذلك بعد الخروج وبعد التعطيل وتغيير كلمة المرور.
 *
 * ═══ ما صار ═══
 *
 * يحفظ الطلبُ عند القراءة صاحبَ الصفّ (`user_id`؛ و`null` لصفّ زائرٍ أو لصفٍّ غير موجود)، ولا
 * يحدّث عند الكتابة إلّا صفًّا ما زال لصاحبه ذاك — شرطٌ في جملة `UPDATE` نفسها، فلا سباقَ بين
 * الفحص والكتابة. الصفُّ الذي حُذف ثمّ عاد لزائرٍ ليس الصفَّ الذي قُرئ، فلا يُكتب عليه.
 *
 * ولا يتغيّر غيرُ ذلك: لا قفل، ولا استعلامَ زائد، ولا يُخرَج أحد — الكتابةُ المرفوضة تترك
 * الصفَّ كما هو. والدخولُ والخروجُ يبدّلان معرّف الجلسة فيُدرجان صفًّا جديدًا ولا يمرّان من هنا.
 */
class OwnerCheckedDatabaseSessionHandler extends DatabaseSessionHandler
{
    /** صاحبُ الصفّ كما قُرئ في هذا الطلب — `null`: زائر، أو لا صفّ */
    protected int|string|null $ownerAtRead = null;

    /**
     * كقراءة الأصل حرفًا (استعلامٌ واحد)، وتحفظ معها صاحبَ الصفّ.
     */
    public function read($sessionId): string|false
    {
        $session = (object) $this->getQuery()->find($sessionId);

        $this->ownerAtRead = $session->user_id ?? null;

        if ($this->expired($session)) {
            $this->exists = true;

            return '';
        }

        if (isset($session->payload)) {
            $this->exists = true;

            return base64_decode($session->payload);
        }

        return '';
    }

    /**
     * لا يُحدَّث إلّا صفٌّ ما زال لصاحبه عند القراءة.
     */
    protected function performUpdate($sessionId, $payload)
    {
        $query = $this->getQuery()->where('id', $sessionId);

        $this->ownerAtRead === null
            ? $query->whereNull('user_id')
            : $query->where('user_id', $this->ownerAtRead);

        return $query->update($payload);
    }
}
