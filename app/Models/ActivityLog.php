<?php

namespace App\Models;

use App\Support\Permissions;
use App\Support\TillTicket;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ActivityLog extends Model
{
    protected $guarded = [];

    /**
     * ‏حالاتُ مراجعة طابور الصندوق يراها صاحبُ النشاط وحده (موجز المالك X).
     *
     * سطورُها (`TillTicket::REVIEW_SUBJECT`): بيعةٌ كُتبت بلا بائع، وبيعةٌ رُدّت قبل
     * أيّ كتابة، ومعالجتُهما اللاحقة. لم يكن لها وجودٌ قبل #311، فلا يكسب موظّفٌ قائمٌ
     * رؤيةً لم تكن له: مديرُ الفرع ومن مُنح «سجلّ النشاط» لا يرونها في أيّ قارئٍ
     * للسجلّ — الشاشة، والتقرير، وبطاقة اللوحة، وصفحة المستخدم — لأنّ القيد هنا
     * لا في كلّ قارئ. وصاحبُ النشاط (`Permissions::isOwner`) يراها، ومديرُ المنصّة
     * في سجلّها، وما لا مستخدمَ فيه (الجدولة والأوامر) لا يُقيَّد.
     */
    protected static function booted(): void
    {
        static::addGlobalScope('till_review_owner_only', function (Builder $query): void {
            $user = auth()->user();
            if ($user === null || $user->isSuperAdmin() || Permissions::isOwner($user)) {
                return;
            }

            $query->where(fn (Builder $q) => $q
                ->whereNull($q->qualifyColumn('subject_type'))
                ->orWhere($q->qualifyColumn('subject_type'), '!=', TillTicket::REVIEW_SUBJECT));
        });
    }

    public function business(): BelongsTo { return $this->belongsTo(Business::class); }
    public function user(): BelongsTo { return $this->belongsTo(User::class); }
}
