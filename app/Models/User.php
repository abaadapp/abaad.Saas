<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

/**
 * ═══ أعمدةٌ حُذفت من هذا الجدول ═══
 *
 * ثلاثةٌ تقاعدت ثمّ حُذفت بمهاجرةٍ صريحة
 * (`a_column_nothing_writes_is_dropped`) — وذِكرُها هنا كي لا يُكتب لها
 * إسنادٌ جديد فيسقط الحفظُ على عمودٍ لا وجود له:
 *
 * - `sales_total` — لا بيعةٌ كانت تزيده ولا وردية. ومبيعاتُ الموظّف تُحسب
 *   من الطلبات (انظر `Demo::employees`).
 * - `commission_rate` — نسبةٌ كان التاجر يُدخلها ولا يُصرف منها شيء: لا
 *   مسيرةَ رواتبَ تقرؤها ولا كشفَ عمولةٍ في النظام.
 * - `pin` — رُفع الدخولُ بالرمز من النظام كلِّه.
 */
class User extends Authenticatable
{
    use HasFactory, Notifiable, SoftDeletes;

    protected $guarded = [];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'hired_on' => 'date',
            'left_on' => 'date',
            'covered_by_art61' => 'boolean',
            'social_protection_covered' => 'boolean',
            /*
             * ختم بريد الاستعادة.
             *
             * وجودُه هو الفرق بين عنوانٍ مكتوب وعنوانٍ يُرسَل إليه رمزُ
             * استعادة — انظر App\Support\RecoveryEmail::verifiedFor.
             */
            'recovery_email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            // لا `array`: انظر `PermissionList` — نصٌّ مرمَّزٌ مرّتين كان يفتح للمقيَّد صلاحياتِ دوره
            'permissions' => \App\Casts\PermissionList::class,
            // فارغٌ = كما قبل العمود، و`false` = لا يرى — انظر `Permissions::seesDashboardMoney`
            'dashboard_money' => 'boolean',
        ];
    }

    /**
     * هل لهذا الحساب بريد استعادةٍ مختوم؟
     *
     * تُقرأ في الشاشات لتُعرض الحال، وفي الاستعادة ليُقرَّر الطريق.
     */
    public function hasVerifiedRecoveryEmail(): bool
    {
        return \App\Support\RecoveryEmail::verifiedFor($this) !== null;
    }

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    /**
     * العنوان الذي يصل إليه بريدٌ فعلًا — لا الذي يُكتب في خانة الدخول.
     *
     * حسابات التجّار على نطاق داخلي (@abaadapp.om) لا صناديق بريدٍ خلفه:
     * اسم دخولٍ يُملى في الهاتف لا عنوانٌ يُراسَل. فلو أُرسل رابط استعادة
     * كلمة المرور إليه لسقط في العدم، وقال النظام «أرسلنا» ولم يصل شيء —
     * وهو أسوأ من ألّا يكون هناك استعادة أصلًا: انتظارٌ بلا نهاية.
     *
     * فيُرسَل إلى بريد التواصل المسجَّل للمتجر. ومن كان بريده حقيقيًّا
     * (الموظفون، مدير المنصة) يصله على بريده هو.
     */
    public function contactEmail(): ?string
    {
        if (! str_ends_with(mb_strtolower((string) $this->email), \App\Support\MerchantAccount::DOMAIN)) {
            return $this->email;
        }

        return $this->business?->email ?: null;
    }

    /** الفروع المسموح للموظف بالعمل فيها — انظر worksAt() */
    public function branches(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(Branch::class);
    }

    /**
     * هل يعمل هذا الموظف في هذا الفرع؟
     *
     * الفراغ يعني «كل فروع متجره»، لا «لا فرع». موظفوك الحاليون كلّهم بلا
     * صفوف في جدول الإذن، فلو كان الفارغ منعًا لأُقفل كل كاشير صباح النشر —
     * ترقيةٌ تُوقف المحلّ ليست ترقية. ومن يُحدَّد له فرعٌ واحد يُمنع مما عداه.
     *
     * والفحص مقيَّد بالمتجر أيضًا: فرعٌ من متجر الجار مرفوض ولو ورد في الصفوف
     * (وهو ما لا يقع إلا بعبثٍ مباشر في القاعدة — والفحص أرخص من الثقة).
     */
    public function worksAt(?int $branchId): bool
    {
        if (! $branchId) {
            return false;
        }

        if (! Branch::where('id', $branchId)->where('business_id', $this->business_id)->exists()) {
            return false;
        }

        $allowed = $this->branches()->pluck('branches.id');

        if ($allowed->contains($branchId)) {
            return true;
        }

        /*
         * ═══ والفراغُ الذي يعني «كلّ الفروع» فراغٌ واحد: ألّا يُقيَّد أصلًا ═══
         *
         * `branches()` تقرأ عبر النموذج، والنموذجُ يُخفي المحذوفَ ليّنًا. فصفٌّ
         * قيّده بـ«الخوير» وحدها يقرأ فارغًا يوم يُحذف الخوير — وحالتان
         * مختلفتان تمامًا تقعان على جوابٍ واحد:
         *
         *   «لم يُقيَّد» → يعمل في كلّ فرع (وهو الصواب، ونصُّ الفقرة أعلاه)
         *   «قُيِّد بفرعٍ زال» → **صار يعمل في كلّ فرع**
         *
         * قِسناه: كاشيرُ الخوير يُردّ عن صندوق السيب (٣٠٢)، فيُحذف الخوير،
         * فيفتح صندوق السيب (٢٠٠) **ويبيع عليه** — والفاتورة تُكتب على فرعٍ
         * لم يُسنَد إليه يومًا. ويشمل ذلك فرعًا يُفتح بعد الحذف بشهر.
         *
         * فالقيدُ يُقاس بصفوفه الخام — بالمحذوف فيها — ويُفشل مغلقًا: من
         * قُيِّد بفرعٍ زال لا يعمل حتى يُسنَد من جديد. ويُقال له ولمديره:
         * الكاشيرُ يقرأ «هذا الجهاز يعمل على فرعٍ لست مُسنَدًا إليه» عند
         * الباب، والمديرُ يُخبَر ساعةَ يحذف الفرع — انظر `BranchController::destroy`.
         *
         * والصفُّ يبقى ولا يُمحى: إن استُعيد الفرعُ من سلّة المحذوفات عاد
         * إسنادُه كما كان.
         */
        return $this->branches()->withTrashed()->count() === 0;
    }

    /**
     * رابط الصورة الرمزية: يدعم الروابط الخارجية والملفات المرفوعة.
     *
     * ═══ ولا يُخترع وجهٌ لإنسان ═══
     *
     * كان يردّ رابط `picsum.photos` — خدمةَ صورٍ عشوائيّة على الإنترنت —
     * لكلّ من لم يرفع صورته. وهذا أعمقُ موضعٍ للعطب لا أوسعَه فحسب: العمود
     * يُقرأ من هنا في كلّ شاشة، فيظهر الوجهُ المستعار في الشريط العلويّ،
     * وفي «من أنا» بنقطة البيع، وفي شاشة اختيار الكاشير، وفي ملفّ الموظّف —
     * ووجهُ إنسانٍ لا يعرفه أحد فوق اسم صاحب المحلّ.
     *
     * وكان يُبطل كلّ بديلٍ كُتب فوقه: `$u->avatar ?? …` لا تقع أبدًا، ولا
     * `{avatar ? … : …}` في الشاشات — لأنّ هذا السطر لا يُرجع فارغًا قطّ.
     *
     * ويُطلب من خادمٍ خارجيّ في كلّ فتحةِ شاشة: بطيءٌ، وينكسر إن حُجب، ويُخبر
     * طرفًا ثالثًا بمن يتصفّح. وهو العطبُ نفسه الذي رُفع من `Product::image`.
     *
     * فرُدّ الفراغُ فراغًا، ووقعت الحالاتُ المكتوبة: الحرفُ الأول من الاسم.
     */
    public function getAvatarAttribute($value): string
    {
        if (! $value) {
            return '';
        }
        if (str_starts_with($value, 'http')) {
            return $value;
        }
        return \Illuminate\Support\Facades\Storage::url($value);
    }

    public function isSuperAdmin(): bool
    {
        return $this->role === 'super_admin';
    }

    /**
     * موظّفُ مبيعات المنصّة — CRM وحدَه، لا شيءَ آخر من لوحة المنصّة.
     *
     * انظر `Roles::LABELS` و`routes/web.php`: مسارُه مجموعةُ CRM وحدها.
     */
    public function isPlatformSales(): bool
    {
        return $this->role === 'platform_sales';
    }

    /** من يعمل في دفتر مبيعات أبعاد (CRM): مديرُ المنصّة وموظّفُ مبيعاتها */
    public function usesCrm(): bool
    {
        return $this->isSuperAdmin() || $this->isPlatformSales();
    }

    public function isAdmin(): bool
    {
        return in_array($this->role, ['admin', 'manager']);
    }

    /**
     * هل هذا موظّفٌ في متجر؟ — لا صاحبُه ولا مديرُ المنصّة.
     *
     * ═══ ولمن يُعرض «حسابي وراتبي» ═══
     *
     * صفحةٌ فيها راتبُ صاحبها ومسيراتُه ومبيعاتُه. وشرطُ عرضها في الشريط
     * كان «دورُه ليس `admin`» — ومديرُ المنصّة ليس `admin`، فيُرسم له
     * البند. فإن ضغطه قذفه `RequiresBusiness` إلى لوحة المنصّة برسالةٍ عن
     * «لوحة النشاط تخصّ متجرًا بعينه» — لا عن راتب. بابٌ مرسومٌ لا يؤدّي
     * إلى شيء، وصاحبُه يظنّ العطبَ في النظام.
     *
     * ومديرُ الفرع (`manager`) موظّفٌ: له راتبٌ ومسيرة.
     *
     * ═══ ولماذا لا يُحرَس صاحبُ النشاط في الخادم ═══
     *
     * البندُ يُخفى عنه — ملفُّه في الغالب ليس ملفَّ موظّف — لكنّ المسار
     * يبقى مفتوحًا له عمدًا: `PayrollRunController::payableEmployees` لا
     * ترشّح بالدور، وشاشةُ الموظفين تستثني `super_admin` وحده. فصاحبُ نشاطٍ
     * سجّل لنفسه راتبًا **يدخل المسيرة فعلًا وله سطرٌ فيها** — وحجبُ
     * الصفحة عنه يُخفي عنه مسيرتَه هو.
     *
     * ومديرُ المنصّة لا يحتاج حارسًا هنا: لا `business_id` له،
     * فـ`RequiresBusiness` تردّه قبل أن يبلغ المتحكّم — قِسناه: ٣٠٢.
     * فالعطبُ كان في الشاشة وحدها، وهنا يُصلَح.
     */
    public function isEmployee(): bool
    {
        return $this->business_id !== null && $this->role !== 'admin';
    }

    /**
     * هل يملك المستخدم صلاحية القسم؟
     *
     * قائمةٌ يدوية على الموظف تسبق دوره. NULL تعني «اتبع الدور» — وهو
     * الافتراضي، فالموظفون الذين لم تُخصَّص لهم صلاحيات يبقون كما كانوا.
     *
     * ولا استثناء: القائمة اليدوية هي كل ما يملكه صاحبها. حتى لوحة التحكم
     * ونقطة البيع والفروع تُمنح صراحةً — ما لم يُعلَّم لا يُفتح.
     */
    public function allows(string $section): bool
    {
        if ($this->isSuperAdmin()) {
            return true;
        }

        $manual = $this->permissions;

        $allowed = is_array($manual)
            ? in_array($section, $manual, true)
            : \App\Support\Permissions::allows($this->role, $section);

        /*
         * ولوحةُ التحكم مالُ المتجر كلُّه — في متجرٍ يُؤوي بوتيكات.
         *
         * بطاقاتُها ورسماها وأحدثُ الطلبات وأفضلُ الأصناف بإيرادها، ونبضتُها،
         * والأهدافُ، و«ملخّص اليوم» في الجرس بصافي ربحه: كلّها تُفتح بهذا
         * المفتاح وحده. فحسابٌ أُعطي «المنتجات» ليُدخل قطعَ بوتيكه، ومعها
         * «لوحة التحكم» لأنّها أوّلُ القائمة، كان يقرأ مبيعاتِ المتجر كلَّه.
         *
         * فمن لا يقرأ المبيعات من بابٍ آخر (`BoutiqueAccess::productsOnly`)
         * لا تُفتح له اللوحةُ هناك. والسؤالُ هنا لا في اللوحة: الصفحةُ
         * ونبضتُها والأهدافُ والجرسُ ووجهةُ الدخول والقائمةُ كلُّها تسأل
         * هذا السؤال — فلا بابَ يبقى خارجه. والمحفوظُ في الحساب لا يُمسّ.
         *
         * ومتجرٌ لا يؤوي بوتيكًا لا يتغيّر عليه شيء، ولا المالكُ ولا من
         * يقرأ المبيعات — هم يقرؤونها من أبوابها أصلًا.
         */
        if ($allowed && $section === 'dashboard' && \App\Support\BoutiqueAccess::hidesSales($this, $this->business)) {
            return false;
        }

        // وقسمٌ أغلقه اتفاقُ الشركة مغلقٌ على كلّ من فيها — ولو مالكَها (`Addons\Modules`)
        if ($allowed && \App\Support\Addons\Modules::closes($this->business, $section)) {
            return false;
        }

        return $allowed;
    }

    /**
     * هل يفعل هذا الفعل؟ — سؤالٌ عن الضرر لا عن الشاشة.
     *
     * و`allows` لا تصلح له: من مُنح «نقطة البيع» ليبيع لم يُمنح بها أن يعيد
     * كتابة فاتورةٍ صدرت. والمفتاحان في العمود نفسه ولا يختلطان — انظر
     * `Permissions::isAction`.
     */
    public function may(string $action): bool
    {
        if ($this->isSuperAdmin()) {
            return true;
        }

        // ومحادثاتُ واتساب من عمودها لا من القائمة ولا من الدور — انظر `Permissions::INBOX_VIEW`
        if (in_array($action, \App\Support\Permissions::INBOX_ACTIONS, true)) {
            return \App\Support\Permissions::inboxMay($this, $action);
        }

        $manual = $this->permissions;

        $granted = is_array($manual)
            ? in_array($action, $manual, true)
            : \App\Support\Permissions::allowsAction($this->role, $action);

        /*
         * وعمليّةٌ كانت تُفتح بقسمها قبل أن تُسمّى فعلًا تبقى لمن كان يفعلها —
         * ما لم يحفظ صاحبُ النشاط صلاحياتِه بعد تسميتها (`Permissions::inheritsFromSections`).
         */
        return $granted || \App\Support\Permissions::inheritsFromSections($this, $action);
    }

    /** هل صلاحياته مخصَّصة يدويًّا أم موروثة من الدور؟ */
    public function hasManualPermissions(): bool
    {
        return is_array($this->permissions);
    }

    /** الاسم العربي للدور */
    public function roleLabel(): string
    {
        return \App\Support\Roles::label($this->role);
    }
}
