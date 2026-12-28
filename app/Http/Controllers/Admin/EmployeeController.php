<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Business;
use App\Models\JobTitle;
use App\Models\User;
use App\Support\Activity;
use App\Support\Demo;
use App\Support\IssuedPassword;
use App\Support\MerchantAccount;
use App\Support\PasswordPolicy;
use App\Support\Permissions;
use App\Support\PlanFeatures;
use App\Support\PlanLimits;
use App\Support\UserSessions;
use App\Support\WhatsAppInbox;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class EmployeeController extends Controller
{
    private function bid(): int
    {
        return auth()->user()->business_id ?? Demo::bid();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            /*
             * اسمُ الدخول وحده يُكتب، والنطاق يُلحق على الخادم.
             *
             * والبريد إلزاميّ: هو الباب الوحيد. كان اختياريًّا لأن الكاشير
             * يدخل بأربعة أرقام؛ ولمّا رُفع الدخول بالرمز صار الحسابُ بلا
             * بريدٍ حسابًا بلا باب — يُحفظ بنجاح ثمّ يقف صاحبه أمام الشاشة
             * ولا يجد ما يدخل به.
             *
             * وكان يُكتب كاملًا بيد المدير، فتخرج عناوين على أشكال: `.com`
             * مكان `.om`، ومسافةٌ في الآخر، وحرفٌ عربيّ سقط من لوحةٍ لم
             * تُبدَّل. ثمّ لا يدخل الموظف ولا يعرف أحدٌ لماذا.
             *
             * وتفرّده على مستوى المنصة يبقى: هو معرّف الدخول لا بيان اتصال.
             */
            'login_username' => array_merge(['required'], MerchantAccount::usernameRules()),
            'phone' => ['nullable', 'string', 'max:50'],
            'job_title' => ['required', 'string', 'max:100'],
            'branch' => ['nullable', 'string', 'max:100'],
            /*
             * فروع العمل: قائمة معرّفات، والفارغة تعني «كل فروع المتجر».
             *
             * كان `branch` نصًّا حرًّا لا يُقارن بشيء ولا يُفحص عند الدخول —
             * فكاشير الخوير يدخل على جهاز السيب ويبيع. وهذه القائمة هي مصدر
             * الإذن الآن (انظر User::worksAt).
             */
            'branches' => ['nullable', 'array'],
            'branches.*' => ['integer'],
            /*
             * ═══ وقفلُ الموظّف قفلُ صاحب المتجر نفسُه ═══
             *
             * كانت `min:4`: أربعةُ أحرفٍ بلا شرطٍ على حسابٍ يفتح نقطة البيع،
             * ويبيع باسم المتجر، ويقرأ أسماء الزبائن وأرقامهم — ويُصحّح
             * فاتورةً صدرت إن مُنح ذلك.
             *
             * وبابُ الدخول واحدٌ للجميع على الإنترنت العامّ: الموظّفُ يدخل من
             * صفحة الدخول نفسِها التي يدخل منها صاحبُ المتجر، لا من لوحة
             * أرقامٍ على الجهاز. وأربعةٌ بلا شرطٍ تعني `1234` و`0000` وسنةَ
             * ميلاد — وهي أوّلُ ما يُجرَّب.
             *
             * ولا تشتري راحةً تُذكر: كلمةُ المرور تُكتب **مرّةً في الوردية**
             * لا مرّةً في كلّ بيعة — ومبدّلُ الكاشير في نقطة البيع لا يسألها
             * أصلًا (`PosCashier`: لافتةٌ لا بوّابة).
             *
             * ومن لا يريد أن يخترعها يتركها فارغةً فتُولَّد عشرةَ أحرفٍ
             * وتُعرض مرّةً (`MerchantAccount::temporaryPassword`) — وهي أقوى
             * ممّا يكتبه أحدٌ بيده.
             *
             * وما كُتب من كلماتٍ قديمة لا يُمسّ: الشرطُ على ما يُكتب بعده.
             */
            'password' => ['nullable', 'string', 'min:8', 'max:72',
                'regex:/[A-Za-z]/', 'regex:/[0-9]/'],
            /*
             * الراتب وبدلاته — مصدرُ مسيرة الشهر.
             *
             * بلا حقلٍ يُدخلان منه كانت المسيرة تُفتح على أصفار: يفتحها
             * التاجر فيجد كلّ موظّفيه بلا راتب ولا يعرف من أين يُدخلها.
             */
            'basic_salary' => ['nullable', 'numeric', 'min:0'],
            'allowances' => ['nullable', 'numeric', 'min:0'],
            // تاريخا التعيين والمغادرة: منهما تُحسب حصّةُ الشهر الجزئيّ حين يُفعَّل `payroll_proration`
            'hired_on' => ['nullable', 'date'],
            'left_on' => array_filter(['nullable', 'date', $request->filled('hired_on') ? 'after_or_equal:hired_on' : null]),
            // مشمولٌ بمكافأة م61 (غير المنتفعين بالحماية الاجتماعية) ومشمولٌ بالحماية الاجتماعية — الافتراض: لا (ولا يُكتبان إلا لمن يقرأ الرواتب)
            'covered_by_art61' => ['sometimes', 'boolean'],
            'social_protection_covered' => ['sometimes', 'boolean'],
            /*
             * الصلاحيات إلزامية: قسمٌ واحد على الأقل. موظفٌ بلا صلاحية حسابٌ
             * يدخل ولا يجد شيئًا — يُحفظ بنجاح ثمّ يُكتشف عطله عند أوّل دخول.
             *
             * ═══ و«حين تُخصَّص» لا «حين يُرسل العلم» ═══
             *
             * كانت `required_with` — وهي تعمل على **حضور** الحقل لا على قيمته.
             * والنموذج يرسل `manual_permissions` في كلّ حفظة، فاختيارُ «اتبع
             * صلاحيات الوظيفة» (`0`) كان يُردّ بـ«حدّد صلاحيات الموظف» — وهو
             * لم يُطلَب منه أن يحدّد شيئًا.
             *
             * وثمنُه أنّ الرجوعَ عن التخصيص لم يكن يقع أصلًا: المتحكّم يعالج
             * `null` بعنايةٍ — «اتبع الدور»، تتغيّر صلاحياته مع وظيفته — وبابُه
             * مسدود. فمن خُصّصت صلاحياتُه مرّةً بقي عليها أبدًا.
             *
             * و`min:1` رُفعت لأنّها تكرارٌ: `required` تردّ المصفوفة الفارغة
             * أصلًا. وببقائها كانت تردّ `[]` حتى حين لا تخصيص — أي تردّ الحال
             * نفسَها من بابٍ ثانٍ.
             *
             * ═══ و«المقبولة» لا «تساوي ١»: العلمُ يصل منطقيًّا لا نصًّا ═══
             *
             * `required_if:…,1` تقارن قيمةَ العلم بالنصّ `'1'` — و`in_array`
             * تقارن المنطقيَّ مقارنةً صارمة. وInertia ترسل جسمًا JSON، فيصل
             * `true` منطقيًّا لا `'1'` — فالشرطُ لا يتحقّق أبدًا والقاعدةُ
             * **ميّتةٌ من الشاشة**: قائمةٌ فارغةٌ تمرّ فيُحفظ موظّفٌ لا يفتح
             * شيئًا. ولم يكشفها اختبارٌ لأنّ اختباراتنا تُرسل القائمةَ مملوءةً
             * دائمًا — ومن أرسل `true` منها سلك الطريقَ الميّتَ نفسَه.
             *
             * و`required_if_accepted` تقرأ `true` و`'1'` و`'on'` و`'yes'` —
             * وهي القراءةُ نفسُها التي يقرأ بها `$request->boolean()` أدناه،
             * فلا يفترق الشرطُ عمّا يُكتب في الصفّ.
             */
            'permissions' => ['required_if_accepted:manual_permissions', 'array'],
            // والأفعالُ تُمنح من القائمة نفسها — انظر Permissions::ACTIONS
            'permissions.*' => ['string', Rule::in([...Permissions::sections(), ...Permissions::actions()])],
        ], [
            'permissions.required_if_accepted' => __('حدّد صلاحيات الموظف — قسمٌ واحد على الأقل.'),
            'login_username.required' => __('اسم المستخدم مطلوب — وبه يدخل الموظف إلى النظام.'),
            'password.regex' => __('كلمة المرور تحتاج حرفًا ورقمًا على الأقل.'),
            'password.min' => __('كلمة المرور ثمانية أحرف على الأقل.'),
        ] + MerchantAccount::messages());

        // العنوان الكامل يُبنى هنا، والتفرّد يُفحص عليه لا على الاسم
        $email = MerchantAccount::email($data['login_username']);

        if (MerchantAccount::taken($data['login_username'])) {
            return back()->withInput()->withErrors([
                'login_username' => __('هذا الاسم مستخدَم — اختر غيره.'),
            ]);
        }

        // الوظيفة اسم ظاهر — الصلاحية تُشتق منها، فلا يُحفظ دور غير معروف يمنع الموظف من الدخول
        $title = $this->findJobTitle($data['job_title']);
        if (! $title) {
            return back()->withInput()->withErrors(['job_title' => __('الوظيفة المحددة غير موجودة.')]);
        }

        $manual = $request->boolean('manual_permissions')
            ? array_values(array_unique($data['permissions'] ?? []))
            : null;
        $this->refuseManualPermissionsBeyondPlan($title->role, $manual);
        $this->refuseGrantingMoreThanIHave($title->role, $manual);
        [, $inbox] = $this->inboxGrant($request, null);
        // والأرقامُ الماليّة في اللوحة لا تُرى افتراضًا — يمنحها صاحبُ النشاط وحده (`moneyGrant`)
        [, $dashboardMoney] = $this->moneyGrant($request, null);

        PlanLimits::enforce(auth()->user()->business, 'employees');

        // ولا يُكتب راتبٌ بيد من لا يقرؤه — يبقى صفرًا حتى يكتبه صاحبُه
        $data = $this->withoutPayrollFields($data);

        /*
         * ═══ والفراغُ في حقل كلمة المرور يعني «ولّدها» — لا «password» ═══
         *
         * كان يُملأ بـ`'password'` حرفيًّا. فتاجرٌ يترك الحقلَ — يظنّ أنّ
         * النظام يولّدها أو يرسلها — يُخرج حسابًا اسمُ دخوله ظاهرٌ في كلّ
         * شاشة وكلمتُه أشهرُ كلمةٍ في العالم، ومن جرّبها على أيّ اسمٍ دخل.
         *
         * فتُولَّد عشوائيّةً وتُعرض مرّةً واحدة في بطاقة الموظّف — البابُ
         * نفسُه الذي تسلكه «إعادة تعيين كلمة المرور» — ولا تُحفظ إلّا مُجزَّأة.
         */
        $mayIssue = PasswordPolicy::issuesFirst(auth()->user());
        if (! $mayIssue && filled($data['password'] ?? null)) {
            throw ValidationException::withMessages(['password' => PasswordPolicy::refusal()]);
        }
        $issued = filled($data['password'] ?? null) ? null : MerchantAccount::temporaryPassword();
        $password = $issued ?? $data['password'];

        $employee = User::create([
            'business_id' => $this->bid(),
            'name' => $data['name'],
            'email' => $email,
            'phone' => $data['phone'] ?? null,
            'role' => $title->role,
            'job_title' => $title->name,
            'branch' => $data['branch'] ?? 'الفرع الرئيسي',
            'status' => 'نشط',
            /*
             * ولا صورة: موظّفٌ لم تُرفع صورتُه لا صورة له.
             *
             * كان يُكتب هنا رابطُ `picsum.photos` — خدمةُ صورٍ عشوائيّة على
             * الإنترنت — فيُولد الموظّف بوجهِ إنسانٍ آخر في ملفّه وفي شارته
             * وفي شاشة اختيار الكاشير. ولا يفرّق أحدٌ بينه وبين صورةٍ رُفعت،
             * لأنّه يُخزَّن في العمود نفسه.
             *
             * والشاشاتُ كلُّها تكتب حالتَها الفارغة أصلًا — الحرفُ الأول في
             * دائرةٍ — ولا تقع أبدًا ما دام العمود يُملأ. فتُرك فارغًا، ووقعت.
             */
            'password' => Hash::make($password),
            // العمودان لا يقبلان NULL، والحقل الفارغ يعني صفرًا لا فراغًا
            'basic_salary' => $data['basic_salary'] ?? 0,
            'allowances' => $data['allowances'] ?? 0,
            'hired_on' => $data['hired_on'] ?? null,
            'left_on' => $data['left_on'] ?? null,
            'covered_by_art61' => (bool) ($data['covered_by_art61'] ?? false),
            'social_protection_covered' => (bool) ($data['social_protection_covered'] ?? false),
            /*
             * الوظيفة تُقترح ولا تُلزم: صاحب النشاط يحدّد ما يفتحه الموظف منذ
             * لحظة إضافته. NULL تعني «اتبع الوظيفة» فتتغيّر صلاحياته معها،
             * والقائمة اليدوية تعني ما اختير هنا لا غير.
             */
            'permissions' => $request->boolean('manual_permissions')
                ? array_values(array_unique($data['permissions'] ?? []))
                : null,
            /*
             * والموظّفُ الجديد يُحفظ بمفردات اليوم: قائمتُه تُقرأ حرفًا بحرف، ولا يرث
             * من قسمٍ عمليّةً ماليّةً لم تُؤشَّر له — ووظيفتُه لا تمنحه منها شيئًا إلّا
             * أن تكون «صاحب النشاط» (`Permissions::INHERITED_FROM_SECTIONS`).
             */
            'permissions_known' => Permissions::ACTIONS_VERSION,
            // ومحادثاتُ واتساب لا شيءَ افتراضًا — يمنحها صاحبُ النشاط وحده (`inboxGrant`)
            'whatsapp_inbox' => $inbox,
            'dashboard_money' => $dashboardMoney,
        ]);
        $this->syncBranches($employee, $data['branches'] ?? []);
        // راتبُه المسجَّل يظهر مستحقًّا في مصروفات الشهر من لحظة إضافته
        \App\Support\PayrollAccruals::syncEmployee($employee);
        Activity::log('created', 'أضاف موظفًا: '.$data['name']);
        $this->logInboxGrant($employee, null, $inbox);
        $this->logMoneyGrant($employee, null, $dashboardMoney);

        // ومن ليس صاحبَ النشاط لا تُعرض له ولا تُحفظ في جلسته: لا يعرفها أحد، فيُصدر صاحبُ النشاط غيرَها
        if (! $mayIssue) {
            return redirect()->route('admin.employees.show', $employee->id)
                ->with('toast', ['msg' => __('أُضيف الموظف — يدخل بعد أن يُصدر له صاحب النشاط كلمة مروره من هذه الصفحة'), 'type' => 'success']);
        }

        // والمولَّدةُ تُقرأ في بطاقته لا في القائمة: هناك وحدَه تُعرض — انظر `resetPassword`
        if ($issued !== null) {
            return IssuedPassword::flash(redirect()->route('admin.employees.show', $employee->id), $issued)
                ->with('toast', ['msg' => __('أُضيف الموظف — انسخ كلمة مروره قبل إغلاق النافذة'), 'type' => 'success']);
        }

        return redirect()->route('admin.employees.index')->with('toast', ['msg' => __('تم إضافة الموظف بنجاح'), 'type' => 'success']);
    }

    /**
     * لا يُعطي أحدٌ ما لا يملك.
     *
     * قسم «الموظفون» يُمنح للمحاسب — وهو بابُ رواتبَ وأرقام هواتف في الأصل.
     * وكان يفتح على أوسع من ذلك بكثير:
     *
     *   يُنشئ المحاسب موظّفًا بوظيفةٍ دورُها «مدير فرع» — ومدير الفرع يملك
     *   كلّ الأقسام — ويضع له كلمة مرورٍ يعرفها، ثمّ يدخل بها. أو يفتح صفّه
     *   هو ويبدّل وظيفته إلى تلك، فيصير عنده الإعدادات والمالية والنسخ
     *   الاحتياطية. ولا شيء في المسار يمنعه: الدور يُشتقّ من الوظيفة، وحارسُ
     *   الصلاحيات لا يعمل إلّا حين تُرسَل قائمةٌ يدوية.
     *
     * فالقاعدة: ما يُمنح لا يتجاوز ما يملكه المانح. وصاحب النشاط خارجها —
     * هو مالكُ كلّ شيء أصلًا، ومن يقيّده يقفل المحلّ على صاحبه.
     *
     * @param  array<int, string>|null  $manual  قائمةٌ يدوية إن أُرسلت
     */
    /**
     * الصلاحيات المخصّصة قدرةُ باقةٍ — والمقياس الانحرافُ عن الدور لا إرسالُ قائمة.
     *
     * النموذج يرسل `manual_permissions` دائمًا ومعه القائمة، حتّى حين يتركها
     * المدير كما جاءت من الدور. فقياسُ القدرة بمجرّد وصول القائمة كان يقفل
     * إضافةَ الموظّفين كلَّها على الباقة الأساسية — وهو ما لم يعده أحد.
     *
     * فالمقياس أن تختلف عمّا يمنحه الدور: من عيّن «كاشيرًا» فأخذ ما للكاشير
     * لم يخصّص شيئًا، ومن نزع عنه قسمًا أو زاده قسمًا فقد خصّص. وهو المعنى
     * المكتوب في صفحة التسعير حرفًا بحرف.
     *
     * و`null` — أي «اتبع الدور» — لا تُفحص أصلًا: الرجوع عن التخصيص يجب أن
     * يبقى مفتوحًا لمن نزلت باقتُه، وإلّا حُبس على ما خصّصه قبلها.
     */
    private function refuseManualPermissionsBeyondPlan(string $role, ?array $manual, ?User $employee = null): void
    {
        if ($manual === null) {
            return;
        }

        /*
         * وما يمنحه الدورُ يُقاس أقسامًا **وأفعالًا** — بما تقرؤه الشاشةُ نفسُها.
         *
         * كان يُقاس بالأقسام وحدها، والشاشةُ تُرسل ما تحمله الوظيفةُ كاملًا
         * (`titleGrants` → `roleGrants`). فمحاسبٌ — ووظيفتُه تحمل أفعالًا —
         * يُضاف بعينِ قائمتها على باقةٍ لا تبيع التخصيص كان يُردّ «مخصَّصًا».
         */
        $byRole = Permissions::roleGrants($role);

        $wanted = array_values(array_unique($manual));
        sort($byRole);
        sort($wanted);

        if ($byRole === $wanted) {
            return;
        }

        /*
         * وما هو قائمٌ يبقى — الحدُّ يمنع إحداث تخصيصٍ لا الإبقاء عليه.
         *
         * موظّفٌ مُنح صلاحياتٍ مخصّصة يوم كانت الباقة تسمح، أو قبل أن يوجد
         * هذا الحدّ أصلًا. والنموذج يرسل صلاحياته كما هي في كلّ حفظ، فكان
         * الانحرافُ يُقاس ويُردّ الطلب — **حتى لو لم يُغيَّر إلا رقم الهاتف**.
         * فلا يستطيع المالك تعديل موظّفه إطلاقًا: لا اسمَه ولا تعطيلَه.
         *
         * ولو أردنا نزعَها لكان النزعُ صريحًا في مكانه، لا أثرًا جانبيًّا
         * لتغيير حقلٍ آخر.
         */
        if ($employee !== null) {
            // وما يرثه من أفعالٍ تؤشّره الشاشةُ معها — فهو قائمٌ كذلك (`Permissions::shownList`)
            $current = array_values(array_unique(Permissions::shownList($employee) ?? []));
            sort($current);

            if ($current === $wanted) {
                return;
            }
        }

        if (PlanFeatures::allows(auth()->user()?->business, 'custom_permissions')) {
            return;
        }

        /*
         * والرفضُ يُقال في النموذج لا يُصفع به.
         *
         * `abort(403)` على حفظِ نموذجٍ يُخرج صفحة خطأٍ كاملة: يفقد المالك ما
         * كتبه، ولا يعرف أيُّ حقلٍ سبّبها ولا أنّ السبب باقتُه أصلًا.
         */
        throw ValidationException::withMessages([
            'permissions' => PlanFeatures::refusal(auth()->user()?->business, 'custom_permissions'),
        ]);
    }

    private function refuseGrantingMoreThanIHave(string $role, ?array $manual): void
    {
        $actor = auth()->user();

        /*
         * وصاحبُ النشاط وحدَه يُعفى — لا كلُّ صفٍّ دورُه `admin`. انظر `Permissions::isOwner`.
         *
         * وبلا فاعلٍ لا إعفاء: `grantable(null)` فارغةٌ فيُردّ كلُّ منح. وكان
         * الشرطُ `! $actor ||` فيمرّ بلا قياسٍ أصلًا — وهو أوسعُ إعفاءٍ كُتب.
         */
        if (Permissions::isOwner($actor)) {
            return;
        }

        /*
         * ═══ ودورُ الوظيفة يُقاس دائمًا — لا حين تغيب الصلاحياتُ المخصّصة ═══
         *
         * كان يُقاس **إمّا** القائمةَ المخصّصة **وإمّا** دورَ الوظيفة. والنموذج
         * يرسل `manual_permissions` دائمًا — فالطريقُ الذي يسلكه كلُّ حفظٍ من
         * الشاشة كان يقيس القائمةَ وحدها ولا ينظر إلى الدور إطلاقًا.
         *
         * وثمنُه أنّ الدور يبقى مكتوبًا في الصفّ سلطةً كامنة: `Permissions::beyond`
         * تقرؤه، و`PANEL_ROLES` تقرؤه، وتقرؤه `MAP` كاملةً يومَ تُنزع القائمةُ
         * المخصّصة. فكان المحاسبُ — وهو يملك «الموظفين» — ينشئ حسابًا بوظيفةٍ
         * دورُها `admin` ويؤشّر لها ما يملكه هو وحده، فيُقبل: صفٌّ دورُه «صاحب
         * النشاط» بكلمة مرورٍ يعرفها. يدخل به، فيمسّ **كلَّ** حسابٍ في المتجر —
         * لأنّ `beyond` تعفي `role === 'admin'` — ويعيد تعيين كلمة مرور المالك
         * ويقرؤها على الشاشة. ثلاثُ خطواتٍ بصلاحياتٍ يملكها كلَّها بحقّ.
         *
         * فيُجمع الاثنان: ما تحمله الوظيفةُ بدورها، وما أُشّر في القائمة. ومن
         * لا يملك ما يحمله الدورُ لا يُسنده إلى أحد.
         */
        $granted = array_unique([...Permissions::roleGrants($role), ...($manual ?? [])]);

        // والمقارنةُ بما تقرؤه الشاشةُ نفسُها — فلا يُعرض مربّعٌ يُردّ عند الحفظ
        $beyond = array_values(array_diff($granted, Permissions::grantable($actor)));

        if ($beyond) {
            abort(403, __('لا تملك صلاحية منح: :sections', [
                'sections' => implode('، ', array_map(
                    fn ($s) => Permissions::sectionLabels()[$s] ?? Permissions::actionLabels()[$s] ?? $s,
                    $beyond,
                )),
            ]));
        }
    }

    /**
     * ولا يرفع أحدٌ نفسه — لا رتبةً ولا راتبًا.
     *
     * تعديلُ صلاحيات النفس ممنوعٌ أصلًا، لكنّ الدور يأتي من الوظيفة لا من
     * حقل الصلاحيات: فبدَلُ الوظيفة وحده كان يرفع صاحبه. والراتب مثله —
     * مسيرةُ الشهر تقرأ العمود، فمن رفع راتبه رفع ما يُصرف له.
     */
    private function refuseRaisingMyself(User $employee, string $role, Request $request): ?string
    {
        // والإعفاءُ لصاحب النشاط لا لكلّ صفٍّ دورُه `admin` — انظر `Permissions::isOwner`
        if ($employee->id !== auth()->id() || Permissions::isOwner(auth()->user())) {
            return null;
        }

        if ($role !== $employee->role) {
            return __('لا يمكنك تغيير وظيفتك بنفسك.');
        }

        // ومن يضع على نفسه علمَ مكافأة م61 يرفع ما يُقيَّد له في الدفتر — مثلُ الراتب
        foreach (['covered_by_art61', 'social_protection_covered'] as $flag) {
            if ($this->readsPayroll() && $request->has($flag) && $request->boolean($flag) !== (bool) $employee->{$flag}) {
                return __('لا يمكنك تغيير علم المكافأة أو الحماية الاجتماعية لنفسك.');
            }
        }

        foreach (['basic_salary' => $employee->basic_salary,
            'allowances' => $employee->allowances] as $field => $current) {
            if ($request->has($field) && (float) $request->input($field) > (float) $current) {
                return __('لا يمكنك رفع راتبك أو بدلاتك بنفسك.');
            }
        }

        return null;
    }

    /**
     * ما تفتحه كلُّ وظيفة — ووظيفتُه هو بما يرثه إن كان يتبعها اليوم.
     *
     * فمن يتبع وظيفتَه ويرث يرى ما يملكه فعلًا مؤشَّرًا، ويبدأ التخصيصُ منه — فلا
     * ينزع «خصّص» منه شيئًا. والوظائفُ الأخرى كما تُمنح لمن يُحفظ اليوم: تبديلُها
     * قرارٌ جديد (`update`).
     *
     * @return array<string, list<string>>
     */
    private function titleGrantsFor(User $employee): array
    {
        $grants = Permissions::titleGrants(Demo::bid());

        /*
         * ووظيفةٌ أخرى بالدور نفسِه لا تبدّل دورَه — فلا يتغيّر ما يملكه، ويُعرض كذلك
         * (والمقارنةُ قبل الحفظ تقرأ هذا العرض — `Permissions::permissionsPlan`).
         */
        if (! is_array($employee->permissions)) {
            JobTitle::where('business_id', Demo::bid())->where('role', $employee->role)->pluck('name')
                ->each(function ($name) use (&$grants, $employee) {
                    $grants[$name] = Permissions::shownRoleGrants($employee);
                });
        }

        return $grants;
    }

    /** وظيفة تابعة للمستأجر الحالي (تحمل الصلاحية المكافئة) */
    private function findJobTitle(string $name): ?JobTitle
    {
        return JobTitle::where('business_id', $this->bid())->where('name', $name)->first();
    }

    /** موظف تابع للمستأجر الحالي (باستثناء مدير المنصة) */
    private function findEmployee($id): User
    {
        return User::where('business_id', $this->bid())->where('role', '!=', 'super_admin')->findOrFail($id);
    }

    /**
     * حساب صاحب النشاط لا يُمَسّ إلا بيد صاحب نشاطٍ مثله.
     *
     * قسم «الموظفون» يُمنح للمدير وللمحاسب — وهو في الأصل باب رواتبَ وأدوارٍ
     * وأرقام هواتف. لكن أبوابه الأربعة كانت تفتح على صفّ صاحب النشاط نفسه:
     * تُغيَّر كلمة مروره من شاشة التعديل، وتُعاد بزرّ «إعادة تعيين» الذي
     * يعرض الكلمة الجديدة على الشاشة، ويُوقَف حسابه من الشاشة أو من المفتاح.
     *
     * والنتيجة استيلاءٌ كامل على المحلّ: يُوقف المحاسبُ صاحبَه فتُنهى جلسته
     * ويُردّ إلى شاشة الدخول، أو يأخذ كلمة مروره فيدخل باسمه. ولا يستعيدها
     * صاحب المحل إلا بالبريد — وهو ما يُعطَّل عند أول مزوّدٍ لا يُضبط.
     *
     * فيُشترط أن يكون الماسّ صاحبَ نشاطٍ هو الآخر. والقراءة تبقى مفتوحة:
     * المحاسب يرى الصفّ في القائمة كما كان، ولا يكتب فيه.
     */
    /**
     * لا يُمسّ حسابُ من يملك أكثر ممّا أملك.
     *
     * ═══ العطب ═══
     *
     * كان الحارسُ يسأل سؤالًا واحدًا: «أهذا صاحبُ النشاط؟». وما دونه مباح.
     * فموظّفٌ مُنح قسم «الرواتب والموظفين» وحدَه — ليضيف موظّفًا أو يصحّح
     * مسمًّى — كان **يعيد تعيين كلمة مرور مدير الفرع**، وتُعرض له الكلمةُ
     * الجديدة في الشاشة لينسخها. ثمّ يدخل بها فيصير له ما للمدير: كلُّ قسم،
     * وكلُّ فعل، وكلُّ ريال في الدفتر.
     *
     * ويقدر كذلك أن يُعطّل حسابه فيقفله عن صاحبه، وأن يعدّل بياناته.
     *
     * ═══ والقاعدةُ هي قاعدةُ المنح نفسها ═══
     *
     * `refuseGrantingMoreThanIHave` تمنع أن يَمنح المرءُ ما لا يملك. وهذه
     * تمنع أن **يستولي** على ما لا يملك — وهما وجهان لباب واحد: من لا يملك
     * أن يكتب الصلاحية لا يملك أن يأخذها بكلمة مرور.
     *
     * فيُقارَن ما يفتحه المستهدَف بما يفتحه الفاعل، قسمًا قسمًا وفعلًا فعلًا.
     * ومن كان مثلَه أو دونه يُمسّ، ومن فوقه لا. وصاحبُ النشاط يملك كلَّ شيء
     * فلا يبلغه أحدٌ سواه — وهو ما كان الحارسُ القديم يقوله وحده.
     */
    /**
     * هل يقرأ هذا الفاعلُ الرواتب؟
     *
     * ═══ وبابٌ حُرس نصفَه ═══
     *
     * `PAYROLL_VIEW` فُصلت عن القسم لأنّ «من مُنح القسمَ ليضيف موظّفًا أو
     * يصحّح مسمّاه كان يقرأ راتبَ كلّ من في المتجر». وحُرست شاشةُ المسيرة
     * وحدَها — وبقي **الرقمُ نفسُه** في شاشة تعديل الموظّف: يُعرض لمن يفتح
     * القسم، ويُكتب كذلك.
     *
     * فالحارسُ كان يقف على باب، والدارُ لها بابان.
     */
    private function readsPayroll(): bool
    {
        return (bool) auth()->user()?->may(Permissions::PAYROLL_VIEW);
    }

    /**
     * ورقمُ الراتب لا يُكتب بيد من لا يقرؤه.
     *
     * والحقلُ يُرفع من الحمولة لا يُكتب صفرًا: الشاشةُ لا تعرضه لمن لا يملكه،
     * فما يصل من طلبٍ مصنوع لا يُطاع — ولا يُمحى راتبٌ قائمٌ بحفظةٍ عابرة.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function withoutPayrollFields(array $data): array
    {
        if ($this->readsPayroll()) {
            return $data;
        }

        unset($data['basic_salary'], $data['allowances'], $data['hired_on'], $data['left_on'], $data['covered_by_art61'], $data['social_protection_covered']);

        return $data;
    }

    private function refuseTouchingSomeoneAboveMe(User $employee): void
    {
        $actor = auth()->user();

        // والمقارنةُ في `Permissions::beyond` — تقرؤها الشاشةُ كما يقرؤها الحارس
        $beyond = Permissions::beyond($actor, $employee);

        if ($beyond) {
            abort(403, __('حساب :name يفتح ما لا تفتحه (:what) — لا يُمسّ إلا ممّن يملكه.', [
                'name' => $employee->name,
                'what' => implode('، ', array_map(
                    fn ($k) => Permissions::sectionLabels()[$k] ?? Permissions::actionLabels()[$k] ?? $k,
                    array_slice(array_values($beyond), 0, 4),
                )),
            ]));
        }
    }

    public function edit($id)
    {
        $employee = $this->findEmployee($id);

        /*
         * وشاشةُ التعديل بابُ كتابةٍ لا بابُ قراءة.
         *
         * كانت تُفتح لكلّ من يملك القسم، ويردّ `update` من لا يمسّه — فيملأ
         * الموظّفُ النموذج كلَّه ثمّ يُردّ عند الحفظ. وبطاقةُ الموظّف هي
         * شاشةُ القراءة، وهي تبقى مفتوحة.
         */
        $this->refuseTouchingSomeoneAboveMe($employee);

        return Inertia::render('Admin/Employees/Edit', [
            'employee' => [
                'id' => $employee->id,
                'name' => $employee->name,
                'job_title' => $employee->job_title,
                'branch' => $employee->branch,
                'phone' => $employee->phone,
                'email' => $employee->email,
                // الاسم وحده يُعرض في الحقل، والنطاق مُلحق ثابت في الشاشة
                'username' => MerchantAccount::username((string) $employee->email),
                // خارج النطاق: حسابٌ قديم، ولا يُنقل إلا بطلبٍ صريح
                'on_domain' => MerchantAccount::onDomain($employee->email),
                // الفارغة تعني «كل الفروع» — انظر User::worksAt
                'branches' => $employee->branches()->pluck('branches.id')->all(),
                'avatar' => $employee->avatar,
                'status' => $employee->status,
                // حقلُ كلمة المرور لا يُرسم لمن لا يغيّرها — انظر `PasswordPolicy`
                'may_set_password' => PasswordPolicy::setsInForm(auth()->user(), $employee),
                'monthly_target' => $employee->monthly_target,
                /*
                 * منهما تُملأ مسيرة الشهر — ولا يبلغان من لا يقرأ الرواتب.
                 *
                 * و`null` لا صفر: الشاشةُ تعرف الفرق بين «راتبُه صفر» و«ليس
                 * لك أن تراه»، فلا تعرض صفرًا كاذبًا. و`may_read_payroll`
                 * تقول لها أيَّهما.
                 */
                'basic_salary' => $this->readsPayroll() ? $employee->basic_salary : null,
                'allowances' => $this->readsPayroll() ? $employee->allowances : null,
                'hired_on' => $this->readsPayroll() ? $employee->hired_on?->format('Y-m-d') : null,
                'left_on' => $this->readsPayroll() ? $employee->left_on?->format('Y-m-d') : null,
                'covered_by_art61' => $this->readsPayroll() ? (bool) $employee->covered_by_art61 : null,
                'social_protection_covered' => $this->readsPayroll() ? (bool) $employee->social_protection_covered : null,
                /*
                 * null تعني «اتبع الدور»؛ مصفوفة تعني قائمة يدوية.
                 *
                 * وما يرثه من أفعالٍ يُعرض مؤشَّرًا معها (`Permissions::shownList`): هو
                 * يملكه فعلًا، فحفظٌ بلا تغييرٍ يُرسله كما هو ولا ينزع شيئًا.
                 */
                'permissions' => Permissions::shownList($employee),
                // ما يفتحه دورُه كاملًا — أفعالَه لا أقسامَه وحدها، وما يرثه هو — لمسمًّى لا صفَّ له في `titleGrants`
                'role_permissions' => Permissions::shownRoleGrants($employee),
            ],
            'sections' => Permissions::sectionLabels(),
            // وأفعالُ البوتيكات لمحلٍّ يُؤويها وحده — عرضٌ لا نزع (`Permissions::actionLabelsFor`)
            'actions' => Permissions::actionLabelsFor(auth()->user()?->business),
            'actionHints' => Permissions::actionHints(),
            // وما يملك الفاعلُ منحَه — سواه يُعطَّل بسببه مكتوبًا لا يُرفع
            'grantable' => Permissions::grantable(auth()->user()),
            'blockedTitles' => JobTitle::where('business_id', Demo::bid())->orderBy('name')->get()
                ->reject(fn ($t) => Permissions::mayAssignRole(auth()->user(), $t->role))
                ->pluck('name')->values()->all(),
            // ما تفتحه كلُّ وظيفة — تقرؤها الشاشةُ حين يُختار «اتبع صلاحيات الوظيفة»، ووظيفتُه بما يرثه
            'titleGrants' => $this->titleGrantsFor($employee),
            // ومن لا يقرأ الرواتب لا تُرسم له حقولُها — انظر `readsPayroll`
            'may_read_payroll' => $this->readsPayroll(),
            // ومحادثاتُ واتساب — لمتجرٍ فُتحت له، ويمنحها صاحبُ النشاط وحده
            'inbox' => self::inboxField($employee),
            'dashboardMoney' => self::moneyField($employee),
            'branches' => Demo::branches(),
            'branchOptions' => Branch::where('business_id', Demo::bid())
                ->orderBy('id')->get(['id', 'name'])
                ->map(fn ($b) => ['value' => $b->id, 'label' => $b->name])->values()->all(),
            'jobTitles' => JobTitle::where('business_id', Demo::bid())->orderBy('name')->pluck('name')->all(),
        ]);
    }

    public function update(Request $request, $id)
    {
        $employee = $this->findEmployee($id);
        $this->refuseTouchingSomeoneAboveMe($employee);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            /*
             * الاسم اختياريّ هنا وحده — والفارغ يعني «أبقِ عنوانه».
             *
             * حساباتٌ قديمة أُنشئت قبل توحيد النطاق تحمل عناوين خارجه. ولو
             * فُرض الاسم على كلّ حفظ لَنُقلت في صمت: يُصحَّح رقم هاتفٍ فيتبدّل
             * بريدُ الدخول، ويقف صاحبه غدًا أمام الشاشة بعنوانٍ لا يعرفه.
             * فالنقل يقع بطلبٍ صريح من الشاشة لا كأثرٍ جانبيّ لحفظ.
             */
            'login_username' => array_merge(['nullable'], MerchantAccount::usernameRules()),
            'phone' => ['nullable', 'string', 'max:50'],
            'job_title' => ['required', 'string', 'max:100'],
            'branch' => ['nullable', 'string', 'max:100'],
            /*
             * فروع العمل: قائمة معرّفات، والفارغة تعني «كل فروع المتجر».
             *
             * كان `branch` نصًّا حرًّا لا يُقارن بشيء ولا يُفحص عند الدخول —
             * فكاشير الخوير يدخل على جهاز السيب ويبيع. وهذه القائمة هي مصدر
             * الإذن الآن (انظر User::worksAt).
             */
            'branches' => ['nullable', 'array'],
            'branches.*' => ['integer'],
            // كان النموذج يعرض حقل كلمة مرور والتحقق لا يقبله: كل محاولة
            // تغيير كانت تُبتلع بصمت ويظنّ المدير أنه غيّرها.
            // والشرطُ شرطُ الإنشاء نفسُه — انظره هناك موضَّحًا
            'password' => ['nullable', 'string', 'min:8', 'max:72',
                'regex:/[A-Za-z]/', 'regex:/[0-9]/'],
            'status' => ['nullable', 'boolean'],
            /*
             * ولا `commission_rate` معه — رُفع الحقل.
             *
             * كان يُدخَل ويُحفظ ولا يُصرف منه شيء: لا مسيرةَ رواتبَ تقرؤه ولا
             * كشفَ عمولةٍ يُبنى عليه. مقبضٌ لا يُدير شيئًا، ولافتتُه («الهدف
             * والعمولة») تُوهم أنّه يُدير. والعمود يبقى بما فيه حتى تُحذفه
             * مهاجرةٌ صريحة — انظر `User`.
             */
            'monthly_target' => ['nullable', 'numeric', 'min:0'],
            /*
             * الراتب وبدلاته — مصدرُ مسيرة الشهر.
             *
             * بلا حقلٍ يُدخلان منه كانت المسيرة تُفتح على أصفار: يفتحها
             * التاجر فيجد كلّ موظّفيه بلا راتب ولا يعرف من أين يُدخلها.
             */
            'basic_salary' => ['nullable', 'numeric', 'min:0'],
            'allowances' => ['nullable', 'numeric', 'min:0'],
            // تاريخا التعيين والمغادرة: منهما تُحسب حصّةُ الشهر الجزئيّ حين يُفعَّل `payroll_proration`
            'hired_on' => ['nullable', 'date'],
            'left_on' => array_filter(['nullable', 'date', $request->filled('hired_on') ? 'after_or_equal:hired_on' : null]),
            // مشمولٌ بمكافأة م61 (غير المنتفعين بالحماية الاجتماعية) ومشمولٌ بالحماية الاجتماعية — الافتراض: لا (ولا يُكتبان إلا لمن يقرأ الرواتب)
            'covered_by_art61' => ['sometimes', 'boolean'],
            'social_protection_covered' => ['sometimes', 'boolean'],
            /*
             * الصلاحيات إلزامية: قسمٌ واحد على الأقل. موظفٌ بلا صلاحية حسابٌ
             * يدخل ولا يجد شيئًا — يُحفظ بنجاح ثمّ يُكتشف عطله عند أوّل دخول.
             *
             * ═══ و«حين تُخصَّص» لا «حين يُرسل العلم» ═══
             *
             * كانت `required_with` — وهي تعمل على **حضور** الحقل لا على قيمته.
             * والنموذج يرسل `manual_permissions` في كلّ حفظة، فاختيارُ «اتبع
             * صلاحيات الوظيفة» (`0`) كان يُردّ بـ«حدّد صلاحيات الموظف» — وهو
             * لم يُطلَب منه أن يحدّد شيئًا.
             *
             * وثمنُه أنّ الرجوعَ عن التخصيص لم يكن يقع أصلًا: المتحكّم يعالج
             * `null` بعنايةٍ — «اتبع الدور»، تتغيّر صلاحياته مع وظيفته — وبابُه
             * مسدود. فمن خُصّصت صلاحياتُه مرّةً بقي عليها أبدًا.
             *
             * و`min:1` رُفعت لأنّها تكرارٌ: `required` تردّ المصفوفة الفارغة
             * أصلًا. وببقائها كانت تردّ `[]` حتى حين لا تخصيص — أي تردّ الحال
             * نفسَها من بابٍ ثانٍ.
             *
             * ═══ و«المقبولة» لا «تساوي ١»: العلمُ يصل منطقيًّا لا نصًّا ═══
             *
             * `required_if:…,1` تقارن قيمةَ العلم بالنصّ `'1'` — و`in_array`
             * تقارن المنطقيَّ مقارنةً صارمة. وInertia ترسل جسمًا JSON، فيصل
             * `true` منطقيًّا لا `'1'` — فالشرطُ لا يتحقّق أبدًا والقاعدةُ
             * **ميّتةٌ من الشاشة**: قائمةٌ فارغةٌ تمرّ فيُحفظ موظّفٌ لا يفتح
             * شيئًا. ولم يكشفها اختبارٌ لأنّ اختباراتنا تُرسل القائمةَ مملوءةً
             * دائمًا — ومن أرسل `true` منها سلك الطريقَ الميّتَ نفسَه.
             *
             * و`required_if_accepted` تقرأ `true` و`'1'` و`'on'` و`'yes'` —
             * وهي القراءةُ نفسُها التي يقرأ بها `$request->boolean()` أدناه،
             * فلا يفترق الشرطُ عمّا يُكتب في الصفّ.
             */
            'permissions' => ['required_if_accepted:manual_permissions', 'array'],
            // والأفعالُ تُمنح من القائمة نفسها — انظر Permissions::ACTIONS
            'permissions.*' => ['string', Rule::in([...Permissions::sections(), ...Permissions::actions()])],
        ], [
            'permissions.required_if_accepted' => __('حدّد صلاحيات الموظف — قسمٌ واحد على الأقل.'),
            'password.regex' => __('كلمة المرور تحتاج حرفًا ورقمًا على الأقل.'),
            'password.min' => __('كلمة المرور ثمانية أحرف على الأقل.'),
        ] + MerchantAccount::messages());

        if (filled($data['login_username'] ?? null)) {
            if (MerchantAccount::taken($data['login_username'], $employee->id)) {
                return back()->withInput()->withErrors([
                    'login_username' => __('هذا الاسم مستخدَم — اختر غيره.'),
                ]);
            }

            $data['email'] = MerchantAccount::email($data['login_username']);
        }

        unset($data['login_username']);

        $title = $this->findJobTitle($data['job_title']);

        /*
         * ═══ ومسمًّى قديمٌ لا صفَّ له لا يحبس صاحبَه ═══
         *
         * الموظّف مربوطٌ بوظيفته **بالاسم لا بالمعرّف**، فصفٌّ قد يحمل اسمًا
         * لا وجود له: بذرةٌ كتبته بيدٍ غير التي كتبت الوظائف، أو متجرٌ نُقل،
         * أو وظيفةٌ حُذفت يوم لم يكن الحذفُ محروسًا.
         *
         * وكان الردُّ «الوظيفة المحددة غير موجودة» يقع على **كلّ** حفظة:
         * فلا يُصحَّح اسمُه، ولا رقمُ هاتفه، ولا يُعطَّل حسابُه، ولا تُعاد
         * كلمةُ مروره — حسابٌ يعمل ولا يُدار. وعلى الإنتاج واحدٌ كهذا:
         * «يوسف السيابي» على «أمين مخزن» — ووظائفُ متجره ستٌّ ليست فيها.
         *
         * ورسالةُ الخطأ تشير إلى حقلٍ لم يلمسه أحد، فيظنّ التاجرُ العطبَ في
         * اختياره ويعيد المحاولة.
         *
         * فإن كان المسمّى **هو هو** — أي لا أحدَ يبدّله — مضى الحفظُ ولم
         * يُمسّ دورٌ ولا مسمّى. وأيُّ **تبديلٍ** إلى اسمٍ لا صفَّ له يبقى
         * مردودًا كما كان: الاسمُ يُختار من قائمةٍ، وما خرج عنها مصنوع.
         */
        $keepsALegacyTitle = ! $title && $data['job_title'] === $employee->job_title;

        if (! $title && ! $keepsALegacyTitle) {
            return back()->withInput()->withErrors(['job_title' => __('الوظيفة المحددة غير موجودة.')]);
        }
        $manual = $request->has('manual_permissions') && $request->boolean('manual_permissions')
            ? array_values(array_unique($data['permissions'] ?? []))
            : null;
        /*
         * ودورُ المقياس: دورُ الوظيفة إن وُجدت، وإلا دورُ الموظّف كما هو.
         *
         * والحرّاسُ الثلاثةُ تجري في الحالين — لا يُعفى منها من يحمل مسمًّى
         * قديمًا. ولو أُعفي لَصار المسمّى المفقود **بابًا**: يُمنح صاحبُه ما
         * لا يملكه المانح، ولا يُقاس شيء.
         */
        $role = $title?->role ?? $employee->role;

        $this->refuseManualPermissionsBeyondPlan($role, $manual, $employee);
        $this->refuseGrantingMoreThanIHave($role, $manual);

        if ($refusal = $this->refuseRaisingMyself($employee, $role, $request)) {
            return back()->withInput()->withErrors(['job_title' => $refusal]);
        }

        if ($title) {
            $data['job_title'] = $title->name;
            $data['role'] = $title->role;
        } else {
            // مسمًّى قديمٌ يبقى كما هو — لا دورَ يُشتقّ منه ولا اسمَ يُنقل
            unset($data['job_title']);
        }

        /*
         * ═══ والوظيفةُ لا تصنع صاحبَ نشاطٍ ولا تنزعه ═══
         *
         * `Roles::STAFF` تُخرج `admin` من أدوار الوظائف عمدًا — «وظيفةٌ تمنحه
         * لأيّ موظّف تمنحه كلَّ شيء». والقاعدةُ كانت نصفَ قاعدة: لا تكتبه،
         * لكنّها **تمحوه**.
         *
         * وعلى الإنتاج يحمل صاحبا متجرين وظيفةَ «مدير» ودورُها `manager`،
         * وصفُّهما `admin`. فيفتح أحدُهما بطاقتَه ليصحّح رقمَ هاتفه، فيُكتب
         * دورُ الوظيفة في صفّه: يصير مديرَ فرع. قِسناه: ٣٠٢ ودورُه صار
         * `manager`.
         *
         * ولا شيء يبدو معطوبًا بعدها — `manager` تملك `'*'` كما يملك — لكنّه
         * يفقد ما لا يُستعاد: `Permissions::isOwner` تصير كاذبةً عليه فيُقاس
         * كما يُقاس موظّف، ويفقد `invoice.override`، **ولا يبقى في المتجر
         * صفٌّ دورُه `admin`**. ولا شاشةَ في لوحة التاجر تُعيده: كلُّ وظيفةٍ
         * تُقيَّد بـ`Roles::STAFF` وليس فيها `admin`. بابٌ يُغلق من داخله.
         *
         * فيُترك دورُه كما هو، ويمضي باقي الحفظ. والوظيفةُ اسمٌ يُعرض، وصفةُ
         * صاحب النشاط ليست اسمًا يُعرض.
         */
        if ($employee->role === 'admin') {
            unset($data['role']);
        }

        // كلمة المرور تُغيَّر فقط إن أُدخلت — والفراغ يعني «أبقِها»
        $password = $data['password'] ?? null;
        unset($data['password']);
        if (! empty($password)) {
            // وهي لصاحب النشاط وحده — انظر `PasswordPolicy`
            if (! PasswordPolicy::setsInForm(auth()->user(), $employee)) {
                throw ValidationException::withMessages(['password' => PasswordPolicy::refusal()]);
            }
            $data['password'] = $password; // يُجزَّأ تلقائيًا عبر cast
        }

        // الحالة: لا يُعطّل المستخدم حسابه بنفسه فيُقفل خارج النظام
        $wantsActive = $request->has('status') ? $request->boolean('status') : null;
        unset($data['status']);
        if ($wantsActive !== null) {
            if (! $wantsActive && $employee->id === auth()->id()) {
                return back()->withInput()->withErrors(['status' => __('لا يمكنك تعطيل حسابك الخاص')]);
            }
            $data['status'] = $wantsActive ? 'نشط' : 'معطل';
        }

        // ورقمُ الراتب لا يُكتب بيد من لا يقرؤه — انظر `withoutPayrollFields`
        $data = $this->withoutPayrollFields($data);

        // الأرقام الفارغة تعني «بلا هدف» لا صفرًا مفروضًا
        foreach (['hired_on', 'left_on'] as $date) {
            if (array_key_exists($date, $data) && $data[$date] === '') {
                $data[$date] = null;
            }
        }
        foreach (['monthly_target', 'basic_salary', 'allowances'] as $numeric) {
            if (array_key_exists($numeric, $data)) {
                $data[$numeric] = $data[$numeric] === null || $data[$numeric] === '' ? 0 : $data[$numeric];
            }
        }

        /*
         * الصلاحيات اليدوية.
         *
         * التمييز بين «لم يُرسَل» و«أُرسل فارغًا» جوهري هنا: النموذج يرسل
         * manual_permissions=0 حين يختار المدير «اتبع الدور»، فتعود القيمة
         * إلى null. ولو قرأناها بـ?? null لصار كل حفظٍ لموظفٍ من شاشة أخرى
         * يمحو صلاحياته المخصَّصة بلا أن يطلب أحدٌ ذلك.
         *
         * ولا يُخصّص أحدٌ صلاحيات نفسه: مديرٌ ينزع عن نفسه قسمًا بالخطأ يقفل
         * الباب على نفسه ولا يجد من يعيده.
         */
        if ($request->has('manual_permissions') && $employee->id === auth()->id()) {
            return back()->withInput()->withErrors([
                'permissions' => __('لا يمكنك تعديل صلاحيات حسابك الخاص.'),
            ]);
        }

        $submitted = $request->has('manual_permissions') && $request->boolean('manual_permissions')
            ? array_values(array_unique($data['permissions'] ?? []))
            : null;
        unset($data['permissions']);

        /*
         * ═══ ما يُكتب — وما لا يُكتب إلّا بتأكيد ═══
         *
         * `Permissions::permissionsPlan` يقرّر مرّةً واحدة ما يصير إليه الموظّف:
         *
         *   - النموذجُ يرسل القائمةَ في كلّ حفظة ومعها ما يرثه مؤشَّرًا. فإن جاءت كما
         *     هي لم يُكتب شيء — والاسمُ والهاتفُ لا يمسّان الصلاحيات. وإن غيّرها صاحبُ
         *     النشاط كُتبت كما أُرسلت ومعها نسخةُ المفردات: تُقرأ بعدها حرفًا بحرف.
         *   - وتبديلُ الوظيفة قرارٌ جديد: من يتبعها يأخذ ما تمنحه الجديدةُ لمن يُحفظ
         *     اليوم، ومن قائمتُه يدويّة تُكتب بما يرثه أوّلًا فلا ينقص منها شيء.
         *   - ⁠وتبديلُ الوظيفة أو النمط («اتبع» ← «خصّص» أو العكس) لا يمسّ صلاحيةً بلا
         *     تأكيدٍ صريح: تعرض الشاشةُ قبل الحفظ ما يُسحب وما يُمنح، ويُردّ الحفظُ هنا
         *     ما لم يحمل `permissions_change_confirmed` وبصمةَ المقارنة نفسِها — تأكيدٌ
         *     على حالٍ تغيّرت بعده لا يمرّ. ولا يُكتب قبل الردّ شيء. والمربّعاتُ في
         *     «خصّص» اختيارٌ صريحٌ بنفسه — لا تأكيدَ عليها.
         */
        $plan = Permissions::permissionsPlan($employee, (string) ($data['role'] ?? $employee->role), $request->has('manual_permissions'), $submitted);

        if ($plan['fingerprint'] !== null && (! $request->boolean('permissions_change_confirmed')
            || $request->input('permissions_change_fingerprint') !== $plan['fingerprint'])) {
            throw ValidationException::withMessages([
                'permissions_change' => Permissions::permissionsChangeSummary($plan['before'], $plan['after']),
                // والبصمةُ كما يحسبها الخادم — تُرسَل مع التأكيد إن أكّده صاحبُ النشاط
                'permissions_change_fingerprint' => $plan['fingerprint'],
            ]);
        }

        if ($plan['writes']) {
            $employee->permissions = $plan['permissions'];
            $employee->permissions_known = $plan['known'];
        }

        /*
         * الفروع: «لم تُرسل» ليست «أُرسلت فارغة».
         *
         * الفارغة تعني «كل الفروع» وهي اختيارٌ مشروع، فلا بدّ من التمييز —
         * وإلا صار كل حفظٍ من شاشةٍ لا تعرض الفروع يمحو تقييد الموظف بها
         * ويفتح له المتجر كلّه بلا أن يطلب أحدٌ ذلك.
         */
        if ($request->has('branches')) {
            /*
             * ولا يوسّع أحدٌ فروعَه بنفسه — إلّا صاحبُ النشاط.
             *
             * فروعُ الموظّف بابُ صناديقها: من يبيع على فرعٍ واحد ويضيف لنفسه
             * الآخرَ يفتح صندوقه. وحارسُ «من فوقي» (`Permissions::beyond`) لا
             * يسأل عن النفس، و`refuseRaisingMyself` يسأل عن الدور والصلاحيّات
             * والراتب والحال — فيُسأل هنا عن الفروع.
             */
            if ($employee->id === auth()->id() && ! Permissions::isOwner(auth()->user())) {
                $now = $employee->branches()->pluck('branches.id')->map(fn ($i) => (int) $i)->sort()->values()->all();
                $asked = Branch::where('business_id', $this->bid())->whereIn('id', $data['branches'] ?? [])
                    ->pluck('id')->map(fn ($i) => (int) $i)->sort()->values()->all();

                if ($now !== $asked) {
                    throw ValidationException::withMessages([
                        'branches' => __('لا تغيّر فروعك بنفسك — يغيّرها صاحب النشاط أو من يدير الموظفين.'),
                    ]);
                }
            }

            $this->syncBranches($employee, $data['branches'] ?? []);
        }
        unset($data['branches']);

        [$inboxSent, $inbox] = $this->inboxGrant($request, $employee);
        $inboxBefore = $employee->whatsapp_inbox;

        if ($inboxSent) {
            $employee->whatsapp_inbox = $inbox;
        }

        [$moneySent, $dashboardMoney] = $this->moneyGrant($request, $employee);
        $moneyBefore = $employee->dashboard_money;

        if ($moneySent) {
            $employee->dashboard_money = $dashboardMoney;
        }

        $statusBefore = $employee->status;
        if (! $this->saveKeepingAnOwner($employee->fill($data))) {
            return back()->withInput()->withErrors([
                ($data['status'] ?? null) === 'معطل' ? 'status' : 'permissions' => self::lastOwnerRefusal(),
            ]);
        }
        // تغيّر الراتب أو الحالة أو التاريخان: يتبعها المتوقَّعُ الجاري وحدَه — المعتمدُ والماضي لا يُمسّان
        \App\Support\PayrollAccruals::syncEmployee($employee->fresh());
        Activity::log('updated', 'عدّل بيانات الموظف: '.$employee->name, ['subject_id' => $employee->id]);
        $this->logInboxGrant($employee, $inboxBefore, $employee->whatsapp_inbox);
        $this->logMoneyGrant($employee, $moneyBefore, $employee->dashboard_money);

        // عُطّل الحسابُ أو غُيّرت كلمةُ مروره: يُخرَج من كلّ أجهزته (`UserSessions`) — لا حسابُ المحرِّر نفسِه
        if ($employee->id !== auth()->id()
            && (($statusBefore === 'نشط' && $employee->status !== 'نشط') || array_key_exists('password', $data))) {
            UserSessions::end($employee);
        } elseif ($employee->id === auth()->id() && array_key_exists('password', $data)) {
            UserSessions::endOthers($employee);
        }

        return redirect()->route('admin.employees.show', $employee->id)->with('toast', ['msg' => __('تم تحديث بيانات الموظف'), 'type' => 'success']);
    }

    /**
     * صلاحيةُ محادثات واتساب من طلب الحفظ — لصاحب النشاط ومديره المخوَّل.
     *
     * ═══ ولمَ لا تُقاس بـ«ما يملكه المانح» وحده ═══
     *
     * القاعدةُ العامّة أنّ من يملك قسمًا يمنحه (`refuseGrantingMoreThanIHave`).
     * ورسائلُ الزبائن أضيقُ منها بقرار المالك: يمنحها هو، أو مديرٌ خوّله هو
     * (`Permissions::grantsInbox`) — لا كلُّ من يملك قسمَ الموظّفين. ولا يرفع
     * أحدٌ نفسَه. وما لم يتبدّل يُحفظ كما هو بيد أيٍّ كان — النموذجُ يرسله في
     * كلّ حفظة، ومن عدّل رقمَ هاتف لا يُردّ.
     *
     * @return array{0: bool, 1: ?string} أُرسل الحقل؟ والقيمةُ المحفوظة
     */
    private function inboxGrant(Request $request, ?User $employee): array
    {
        if (! $request->has('whatsapp_inbox')) {
            return [false, $employee?->whatsapp_inbox];
        }

        $request->validate([
            'whatsapp_inbox' => ['nullable', 'string', Rule::in(['none', ...WhatsAppInbox::LEVELS])],
        ]);

        $wanted = in_array($request->input('whatsapp_inbox'), WhatsAppInbox::LEVELS, true)
            ? (string) $request->input('whatsapp_inbox')
            : null;

        if ($wanted === ($employee?->whatsapp_inbox ?: null)) {
            return [true, $wanted];
        }

        $refusal = match (true) {
            ! Permissions::grantsInbox(auth()->user()) => __('صلاحيات المحادثات يمنحها صاحب النشاط، أو مديرٌ منحه هو الردّ على المحادثات.'),
            // وصاحبُ النشاط يملكها بدوره — لا تُنزع عنه بعمود
            $employee !== null && Permissions::isOwner($employee) => __('صاحب النشاط يملك المحادثات بدوره — لا تُعدَّل صلاحيته.'),
            $employee !== null && $employee->id === auth()->id() => __('لا يمكنك تعديل صلاحيات حسابك الخاص.'),
            $wanted !== null && ! WhatsAppInbox::available(auth()->user()->business) => __('صندوق محادثات واتساب غير متاحٍ لمتجرك — باقتك لا تشمل واتساب، أو واتساب مطفأ لحسابك.'),
            default => null,
        };

        if ($refusal !== null) {
            throw ValidationException::withMessages(['whatsapp_inbox' => $refusal]);
        }

        return [true, $wanted];
    }

    /**
     * «عرض الأرقام المالية في لوحة التحكم» من طلب الحفظ — لصاحب النشاط وحده.
     *
     * ═══ أضيقُ من «ما يملكه المانح» ═══
     *
     * القاعدةُ العامّة أنّ من يملك قسمًا يمنحه (`refuseGrantingMoreThanIHave`).
     * وأرقامُ المحلّ الماليّة أضيقُ منها بقرار المالك: يمنحها ويسحبها هو وحده،
     * لا مديرٌ يملك قسمَ الموظّفين، ولا أحدٌ لنفسه. وصاحبُ النشاط يراها بدوره
     * فلا يُكتب في صفّه شيء.
     *
     * ═══ والجديدُ لا يرى، والقديمُ كما كان ═══
     *
     * موظّفٌ يُضاف (`$employee = null`) يُكتب له `false` ما لم يمنحه صاحبُ
     * النشاط صراحة. والموجودُ يبقى على عموده — فارغًا كما كان قبل العمود —
     * حتى يُغيَّر. والنموذجُ يرسل القيمةَ كما وصلته، فما لم يتبدّل يُحفظ كما
     * هو بيد أيٍّ كان: من عدّل رقمَ هاتفٍ لا يُردّ.
     *
     * @return array{0: bool, 1: ?bool} أُرسل الحقلُ بتغيير؟ والقيمةُ المحفوظة
     */
    private function moneyGrant(Request $request, ?User $employee): array
    {
        $current = $employee === null ? false : $employee->dashboard_money;

        if (! $request->has('dashboard_money') || $request->input('dashboard_money') === null) {
            return [false, $current];
        }

        $request->validate(['dashboard_money' => ['boolean']]);
        $wanted = $request->boolean('dashboard_money');

        if ($wanted === $current) {
            return [false, $current];
        }

        $refusal = match (true) {
            ! Permissions::isOwner(auth()->user()) => __('صلاحية عرض الأرقام المالية في لوحة التحكم يمنحها صاحب النشاط وحده.'),
            $employee !== null && Permissions::isOwner($employee) => __('صاحب النشاط يرى الأرقام المالية دائمًا — لا تُعدَّل صلاحيته.'),
            $employee !== null && $employee->id === auth()->id() => __('لا يمكنك تعديل صلاحيات حسابك الخاص.'),
            default => null,
        };

        if ($refusal !== null) {
            throw ValidationException::withMessages(['dashboard_money' => $refusal]);
        }

        return [true, $wanted];
    }

    /** منحُ الأرقام الماليّة أو سحبُها يُكتب في سجلّ النشاط باسم من فعله */
    private function logMoneyGrant(User $employee, ?bool $before, ?bool $after): void
    {
        if ($before === $after) {
            return;
        }

        $label = fn (?bool $sees) => $sees === false ? 'لا يراها' : 'يراها';

        Activity::log('updated', 'عرض الأرقام المالية في لوحة التحكم لـ«'.$employee->name.'»: '.$label($before).' ← '.$label($after), [
            'subject_id' => $employee->id,
        ]);
    }

    /**
     * ما تعرضه شاشةُ الموظّف عن «عرض الأرقام المالية في لوحة التحكم».
     *
     * لكلّ الباقات — لا تحرسه «الصلاحيات المخصّصة». و`sees` ما يراه فعلًا
     * (`Permissions::seesDashboardMoney`)، و`can_grant` لصاحب النشاط وحده على
     * غيره، و`always` لصاحب النشاط نفسِه: يراها بدوره.
     *
     * @return array{value: ?bool, sees: bool, can_grant: bool, always: bool}
     */
    public static function moneyField(?User $employee): array
    {
        $always = $employee !== null && Permissions::isOwner($employee);

        return [
            'value' => $employee === null ? false : $employee->dashboard_money,
            'sees' => $employee === null ? false : Permissions::seesDashboardMoney($employee),
            'can_grant' => Permissions::isOwner(auth()->user()) && ! $always && $employee?->id !== auth()->id(),
            'always' => $always,
        ];
    }

    /** منحُ المحادثات أو سحبُها يُكتب في سجلّ النشاط باسم من فعله */
    private function logInboxGrant(User $employee, ?string $before, ?string $after): void
    {
        if (($before ?: null) === ($after ?: null)) {
            return;
        }

        $label = fn (?string $level) => match ($level) {
            WhatsAppInbox::REPLY => 'مشاهدة ورد',
            WhatsAppInbox::VIEW => 'مشاهدة فقط',
            default => 'بدون صلاحية',
        };

        Activity::log('updated', 'محادثات واتساب لـ«'.$employee->name.'»: '.$label($before).' ← '.$label($after), [
            'subject_id' => $employee->id,
        ]);
    }

    /**
     * ما تعرضه شاشةُ الموظّف عن محادثات واتساب — أو لا شيء لمتجرٍ لم تُفتح له.
     *
     * @return array{level: string, can_grant: bool}|null
     */
    public static function inboxField(?User $employee): ?array
    {
        if (! WhatsAppInbox::available(auth()->user()?->business)) {
            return null;
        }

        return [
            'level' => $employee?->whatsapp_inbox ?: 'none',
            // ولا يُعدِّل أحدٌ صلاحيته هو — ولا صاحبُ النشاط، فهو يملكها بدوره
            'can_grant' => Permissions::grantsInbox(auth()->user()) && $employee?->id !== auth()->id()
                && ! ($employee !== null && Permissions::isOwner($employee)),
        ];
    }

    /**
     * موظّفو المتجر ومستوى كلٍّ في محادثات واتساب — لشاشة المنح الجماعيّ.
     *
     * لمن يمنحها وحده (`Permissions::grantsInbox`) ولمتجرٍ فُتح له الصندوق،
     * وإلّا لا شيء. وصاحبُ النشاط ليس فيها — يملكها بدوره — ولا الفاعلُ
     * نفسُه: لا يُعدِّل أحدٌ صلاحيته. ولا من هو فوق الفاعل (`Permissions::beyond`):
     * مديرٌ مخوَّل لا يمسّ حسابَ من يفتح ما لا يفتحه — كما في ملفّ الموظّف.
     *
     * @return array{staff: list<array{id: int, name: string, job_title: ?string, active: bool, level: string}>}|null
     */
    public static function inboxRoster(): ?array
    {
        $actor = auth()->user();

        if (! Permissions::grantsInbox($actor) || ! WhatsAppInbox::available($actor?->business)) {
            return null;
        }

        return [
            'staff' => User::where('business_id', $actor->business_id)
                ->whereKeyNot($actor->id)
                ->orderBy('name')
                ->get()
                ->reject(fn (User $u) => Permissions::isOwner($u) || Permissions::beyond($actor, $u) !== [])
                ->map(fn (User $u) => [
                    'id' => (int) $u->id,
                    'name' => (string) $u->name,
                    'job_title' => $u->job_title,
                    'active' => $u->status === 'نشط',
                    'level' => $u->whatsapp_inbox ?: 'none',
                ])->values()->all(),
        ];
    }

    /**
     * محادثاتُ واتساب لعدّة موظّفين بحفظةٍ واحدة — منحًا أو سحبًا.
     *
     * الحارسُ حارسُ ملفّ الموظّف لكلّ صفّ (`inboxGrant` و`refuseTouchingSomeoneAboveMe`):
     * يمنحها صاحبُ النشاط أو مديرُه المخوَّل، ولا صاحبُ النشاط فيها ولا الفاعلُ
     * نفسُه، ولا موظّفٌ من متجرٍ آخر، ولا من يفتح ما لا يفتحه الفاعل — فالجماعيُّ
     * لا يكون بابًا خلفيًّا لما يردّه الملفّ. والصفوفُ كلُّها أو لا شيء، وكلُّ تبدّلٍ يُكتب
     * في سجلّ النشاط باسم فاعله. والسحبُ يسري في الطلب التالي للموظّف ولو
     * كانت المحادثاتُ مفتوحةً أمامه (`WhatsAppInboxController`).
     */
    public function inboxAccess(Request $request)
    {
        $actor = auth()->user();

        abort_unless(WhatsAppInbox::available($actor->business), 404);

        if (! Permissions::grantsInbox($actor)) {
            abort(403, __('صلاحيات المحادثات يمنحها صاحب النشاط، أو مديرٌ منحه هو الردّ على المحادثات.'));
        }

        $data = $request->validate([
            'levels' => ['required', 'array', 'max:500'],
            'levels.*' => ['required', 'string', Rule::in(['none', ...WhatsAppInbox::LEVELS])],
        ]);

        $wanted = collect($data['levels'])->mapWithKeys(fn ($level, $id) => [(int) $id => $level === 'none' ? null : (string) $level]);
        $staff = User::where('business_id', $this->bid())->whereIn('id', $wanted->keys())->get()->keyBy('id');

        $refusal = match (true) {
            $wanted->keys()->contains(fn (int $id) => ! $staff->has($id)) => __('موظفٌ ليس في متجرك.'),
            $wanted->has($actor->id) => __('لا يمكنك تعديل صلاحيات حسابك الخاص.'),
            $staff->contains(fn (User $u) => Permissions::isOwner($u)) => __('صاحب النشاط يملك المحادثات بدوره — لا تُعدَّل صلاحيته.'),
            ($above = $staff->first(fn (User $u) => Permissions::beyond($actor, $u) !== [])) !== null => __('حساب :name يفتح ما لا تفتحه — لا يُمسّ إلا ممّن يملكه.', ['name' => $above->name]),
            default => null,
        };

        if ($refusal !== null) {
            throw ValidationException::withMessages(['levels' => $refusal]);
        }

        $changed = DB::transaction(function () use ($staff, $wanted) {
            $changed = 0;

            foreach ($staff as $employee) {
                $before = $employee->whatsapp_inbox ?: null;
                $after = $wanted[$employee->id];

                if ($before === $after) {
                    continue;
                }

                $employee->forceFill(['whatsapp_inbox' => $after])->save();
                $this->logInboxGrant($employee, $before, $after);
                $changed++;
            }

            return $changed;
        });

        return back()->with('toast', $changed === 0
            ? ['msg' => __('لم يتغيّر شيء في صلاحيات المحادثات'), 'type' => 'info']
            : ['msg' => __('حُدّثت صلاحيات المحادثات لـ:n موظف', ['n' => $changed]), 'type' => 'success']);
    }

    /**
     * يضبط فروع الموظف.
     *
     * المعرّفات تُقيَّد بفروع متجره: قائمةٌ من الواجهة لا يُوثق بها، وفرعٌ من
     * متجر الجار كان سيُكتب في جدول الإذن ويصير للموظف حقٌّ خارج متجره.
     */
    private function syncBranches(User $employee, array $ids): void
    {
        $valid = Branch::where('business_id', $this->bid())
            ->whereIn('id', $ids)->pluck('id')->all();

        $employee->branches()->sync($valid);
    }

    /**
     * يحفظ صفَّ الموظّف — إلّا أن يبقى المتجرُ به بلا صاحب نشاطٍ يعمل: يردّ `false` ولا يُكتب شيء.
     *
     * لا أحدَ يعطّل نفسَه، فمن يدٍ واحدةٍ يبقى الفاعلُ دائمًا. لكنّ صاحبين يعطّل كلٌّ منهما الآخرَ في اللحظة
     * نفسها كانا يخرجان معًا: كلٌّ قرأ الآخرَ نشطًا قبل أن يُكتب عليه — ولا بابَ في لوحة التاجر يعيدهما. وكذلك من
     * يكتب لشريكه صلاحيّاتٍ يدويّة: `Permissions::isOwner` تصير كاذبةً عليه. فيُسأل تحت قفل المتجر: الثاني
     * ينتظر الأوّلَ ثمّ يرى ما كتبه.
     */
    private function saveKeepingAnOwner(User $employee): bool
    {
        $works = fn (?User $u) => $u !== null && $u->status === 'نشط' && Permissions::isOwner($u);

        if ($employee->getOriginal('role') !== 'admin' || $works($employee)) {
            return $employee->save();
        }

        return DB::transaction(function () use ($employee, $works) {
            Business::whereKey($employee->business_id)->lockForUpdate()->first();
            $working = User::where('business_id', $employee->business_id)->where('role', 'admin')->get()->filter($works);

            // من لم يكن منهم أصلًا لا ينقص بحفظه أحد
            if ($working->contains('id', $employee->id) && $working->count() === 1) {
                return false;
            }

            return $employee->save();
        });
    }

    private static function lastOwnerRefusal(): string
    {
        return __('لا يبقى المتجر بلا صاحب نشاطٍ يعمل — هذا آخرهم. فعّل صاحبًا آخر أوّلًا.');
    }

    public function toggleStatus($id)
    {
        $employee = $this->findEmployee($id);
        $this->refuseTouchingSomeoneAboveMe($employee);
        if ($employee->id === auth()->id()) {
            return back()->with('toast', ['msg' => __('لا يمكنك تعطيل حسابك الخاص'), 'type' => 'danger']);
        }
        /*
         * وإعادةُ التفعيل تُقاس بسقف الباقة.
         *
         * المعطَّلُ لا يشغل مقعدًا (انظر `PlanLimits::used`) — ولولا هذا
         * السطر لكان التعطيلُ بابًا يُلتفّ به على السقف: عطِّل واحدًا، وظِّف
         * بديلًا، ثمّ أعِد تفعيل الأوّل. فيصير في المتجر أربعةٌ يعملون
         * وباقتُه ثلاثة.
         *
         * والتعطيلُ نفسُه لا يُقاس: النزولُ عن السقف لا يُمنع أبدًا.
         */
        if ($employee->status !== 'نشط' && PlanLimits::reached(auth()->user()->business, 'employees')) {
            /*
             * والرفضُ يُقال على قناةٍ تُعرض.
             *
             * `PlanLimits::enforce` ترمي `ValidationException` — وهي صحيحةٌ
             * في نموذجٍ له حقلٌ يُعلَّق عليه الخطأ. وهذا زرٌّ في صفٍّ بلا
             * نموذج: الخطأ يُكتب في الجلسة ولا يقرؤه أحد، فيضغط التاجرُ
             * «تفعيل» ولا يقع شيء ولا يُقال شيء.
             */
            return back()->with('toast', [
                'msg' => __('بلغت حدّ باقة «:plan»: :cap من الموظفين النشطين. عطّل غيره أو رقِّ الباقة.', [
                    'plan' => auth()->user()->business?->plan?->name,
                    'cap' => PlanLimits::cap(auth()->user()->business, 'employees'),
                ]),
                'type' => 'danger',
            ]);
        }

        $employee->status = $employee->status === 'نشط' ? 'معطل' : 'نشط';
        if (! $this->saveKeepingAnOwner($employee)) {
            return back()->with('toast', ['msg' => self::lastOwnerRefusal(), 'type' => 'danger']);
        }
        \App\Support\PayrollAccruals::syncEmployee($employee);
        $on = $employee->status === 'نشط';
        if (! $on) {
            // المعطَّلُ يُخرَج من كلّ أجهزته، و«تذكّرني» القديمةُ لا تُعيده بعد التفعيل
            UserSessions::end($employee);
        }
        Activity::log('status', ($on ? 'فعّل' : 'عطّل').' حساب الموظف: '.$employee->name, ['subject_id' => $employee->id]);

        return back()->with('toast', ['msg' => $on ? __('تم تفعيل الحساب') : __('تم تعطيل الحساب'), 'type' => $on ? 'success' : 'warning']);
    }

    public function resetPassword($id)
    {
        $employee = $this->findEmployee($id);
        $this->refuseTouchingSomeoneAboveMe($employee);
        if ($employee->id === auth()->id()) {
            return back()->with('toast', ['msg' => PasswordPolicy::changesOwn($employee) ? __('استخدم صفحة «الملف الشخصي» لتغيير كلمة مرورك') : PasswordPolicy::refusal(), 'type' => 'warning']);
        }
        abort_unless(PasswordPolicy::resets(auth()->user(), $employee), 403, PasswordPolicy::refusal());
        $temp = MerchantAccount::temporaryPassword();
        $employee->password = Hash::make($temp);
        $employee->save();
        // كلمةٌ جديدة: من عرف القديمةَ لا يبقى داخلًا بجلسته ولا بـ«تذكّرني»
        UserSessions::end($employee);
        Activity::log('updated', 'أعاد تعيين كلمة مرور الموظف: '.$employee->name, ['subject_id' => $employee->id]);

        /*
         * تُعرض في الشاشة لتُنسخ، ولا تُكتب في سجلّ النشاط ولا في القاعدة:
         * المحفوظ تجزئتُها وحدها، وهذه آخر مرّة تُقرأ فيها.
         */
        return IssuedPassword::flash(back(), $temp)
            ->with('toast', ['msg' => __('وُلِّدت كلمة مرور جديدة — انسخها قبل إغلاق النافذة'), 'type' => 'info']);
    }
}
