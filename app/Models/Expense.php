<?php

namespace App\Models;

use DomainException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Expense extends Model
{
    // قيدٌ مالي لا يُمحى بضغطة — انظر الهجرة add_soft_deletes_to_products_and_expenses
    use SoftDeletes;

    /** الحالة التي تعني أن المال خرج فعلًا */
    public const PAID = 'مدفوع';

    /**
     * والتزامٌ لم يخرج بعد.
     *
     * كانت تُكتب نصًّا في الشاشة وفي المتحكّم — ومن كتبها في موضعٍ ثالث
     * بحرفٍ مختلف صنع حالةً لا يعرفها مُرشِّحٌ ولا مجموع. والثابتُ يمنع
     * الخطأ المطبعيّ لا يغيّر ما هو مكتوب في القاعدة.
     */
    public const UNPAID = 'غير مدفوع';

    protected $guarded = [];
    protected $casts = ['amount' => 'decimal:3', 'spent_at' => 'date', 'due_date' => 'date', 'payroll_period' => 'date', 'overlap_ack' => 'array'];

    /**
     * مصروفُ ورقة تسوية البوتيك لا يُحذف ولا يُمحى — من أيّ باب.
     *
     * حذفُه لا يُلغي الورقة: تبقى صادرةً وبنودُها محجوزةً لها، والمالُ إن كان
     * خرج فقد خرج. والحارسُ هنا على النموذج كي لا يفلت منه بابٌ يُفتح غدًا؛
     * والأبوابُ القائمة تسأل قبله (`sheetItSettles`) كي تردّ برسالةٍ قبل أن
     * تمسّ صندوقًا أو قيدًا. وإلغاءُ الورقة مستندٌ له قرارُه — لا حذفٌ عاديّ.
     */
    protected static function booted(): void
    {
        static::deleting(function (Expense $expense) {
            // ومصروفُ الراتب مرآةُ المسيرة: يُزال بمزامنتها وحدَها (`PayrollAccruals`) لا بحذفٍ من أيّ باب
            if ($expense->isPayroll()) {
                throw new DomainException(self::payrollRefusal());
            }
            if ($sheet = $expense->sheetItSettles()) {
                throw new DomainException(self::sheetRefusal($sheet));
            }
        });
    }

    /** مصروفُ راتبٍ — مرآةٌ لسطر مسيرة أو لراتبٍ متوقَّع، لا قيدَ له هنا */
    public function isPayroll(): bool
    {
        return $this->payroll_key !== null;
    }

    public static function payrollRefusal(): string
    {
        return __('هذا مصروف راتب موظّف: يُسدَّد من شاشة صرف الرواتب ولا يُحذف ولا يُعدَّل من المصروفات.');
    }

    /** بلا مصروفات الرواتب — لكلّ ما يقرأ الجدول للربح والمستحقّات والتنبيهات (الرواتبُ تُقرأ من المسيرة) */
    public function scopeNotPayroll($query)
    {
        return $query->whereNull($query->getModel()->getTable().'.payroll_key');
    }

    /** ومصروفاتُ الرواتب لمن يقرأ الرواتب وحده — مبلغُ كلّ موظّفٍ سرٌّ عن غيره */
    public function scopePayrollVisible($query)
    {
        return auth()->user()?->may(\App\Support\Permissions::PAYROLL_VIEW) ? $query : $query->notPayroll();
    }

    /** ورقةُ تسوية البوتيك التي يسدّدها هذا المصروف — من متجره هو */
    public function sheetItSettles(): ?BoutiqueSettlement
    {
        return BoutiqueSettlement::where('business_id', $this->business_id)->where('expense_id', $this->id)->first();
    }

    public static function sheetRefusal(BoutiqueSettlement $sheet): string
    {
        return __('هذا مصروف ورقة تسوية البوتيك :number، فلا يُحذف: حذفُه لا يُلغي الورقة، ويُظهر مستحقَّها كأنّه لم يُدفع.', ['number' => $sheet->number]);
    }

    public function business(): BelongsTo { return $this->belongsTo(Business::class); }

    /** قيد الدفتر المقابل — يُنشأ يوم السداد لا يوم التسجيل */
    public function transaction(): BelongsTo { return $this->belongsTo(Transaction::class); }

    /**
     * الفرعُ الذي يقع عليه المصروف كاملًا — أو `null`: للنشاط كلِّه، أو موزَّعٌ.
     *
     * والحالةُ تُقرأ من `ExpenseScope::of` لا من هذا العمود وحده: الفراغُ
     * يعني «النشاط كلُّه» حين لا توزيع، و«موزَّع» حين توجد صفوفُه.
     */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class)->withTrashed();
    }

    /** حصصُ الفروع من مصروفٍ موزَّع — ومجموعُها مبلغُه */
    public function allocations(): HasMany
    {
        return $this->hasMany(ExpenseBranchAllocation::class);
    }

    /**
     * المدفوع وحده مصروف.
     *
     * كانت فاتورةٌ بحالة «غير مدفوع» تُخصم من الربح وتُقيَّد في الدفتر كأنّ
     * المبلغ خرج: ربحٌ أقلّ ممّا هو، ونقدٌ أقلّ ممّا في الدرج. والحالة تُعرض
     * ولا تُغيّر شيئًا.
     *
     * والقديم بلا حالة يُعدّ مدفوعًا: هكذا كان يُحسب قبل هذا التمييز.
     */
    public function scopePaid($query)
    {
        return $query->where(fn ($w) => $w->whereNull('status')->orWhere('status', self::PAID));
    }

    public function scopeUnpaid($query)
    {
        return $query->whereNotNull('status')->where('status', '!=', self::PAID);
    }

    public function isPaid(): bool
    {
        return $this->status === null || $this->status === self::PAID;
    }
}
