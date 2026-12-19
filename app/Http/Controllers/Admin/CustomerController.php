<?php

namespace App\Http\Controllers\Admin;

use App\Support\Lists\CustomersList;
use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\Customer;
use App\Models\PointTransaction;
use App\Support\Activity;
use App\Support\Permissions;
use App\Support\PlanFeatures;
use App\Support\Demo;
use App\Support\ReportingPeriod;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Illuminate\Validation\Rule;

class CustomerController extends Controller
{
    /**
     * ما يُرتَّب في قائمة العملاء.
     *
     * والمجاميع تُرتَّب بأسماء `withCount`/`withSum` نفسها: هي أعمدةٌ في
     * الاستعلام المُنتَج، فترتيبها لا يحتاج ضمًّا زائدًا.
     */
    private const SORTS = CustomersList::SORTS;

    private function bid(): int { return auth()->user()->business_id ?? Demo::bid(); }

    public function index(Request $request)
    {
        // الاستعلامُ نفسُه الذي يقرؤه الملفّ — الشاشةُ ترقّمه والتصديرُ يقرؤه كلَّه
        $customers = CustomersList::query($request)->paginate(10)->withQueryString()
            ->through(fn ($c) => CustomersList::row($c));

        $stats = Demo::customerStats();
        /*
         * «عملاء جدد» نشاطُ الفترة (قرار المالك 2026-12-09) — و«هذا الشهر» افتراضًا كما كانت.
         * والعددُ الكلّيُّ ومشترياتُ العملاء ومتوسّطُ إنفاقهم إجماليٌّ حاليٌّ لا يتبعها.
         */
        $period = ReportingPeriod::fromQuery($request->query(), 'month');
        $newInPeriod = $period->bound(Customer::where('business_id', $this->bid()), 'created_at')->count();

        /*
         * جولةُ اللغة على من سُجّل قبل أن يُسأل.
         *
         * العميلُ القديم لغتُه فارغة ويُراسَل بالعربيّة بلا أن يُسأل أحد.
         * فالشاشةُ تعدّهم وتعرض الزرّين في صفّ كلٍّ منهم، ومرشِّحُ
         * `missing=language` يجمعهم — حتى يصير العدد صفرًا ويختفي الشريط.
         */
        $unlanguaged = Customer::where('business_id', $this->bid())->whereNull('language')->count();

        return \Inertia\Inertia::render('Admin/Customers/Index', [
            'customers' => $customers->items(),
            'pagination' => \App\Support\Pagination::meta($customers),
            'filters' => $request->only('q', 'missing') + \App\Support\Sort::params($request, self::SORTS) + $period->params(),
            'period' => $period->screen($this->bid()),
            'unlanguaged' => $unlanguaged,
            // عملاءُ تحتاج أرقامُهم مراجعة — قراءةٌ فقط (`CustomerPhone`)
            'phoneReview' => \App\Support\CustomerPhone::reviewCount($this->bid()),
            'sorts' => \App\Support\Sort::keys(self::SORTS),
            'stats' => [
                ['label' => __('إجمالي العملاء'), 'value' => (string) $stats['total'], 'icon' => 'users', 'color' => 'primary', 'hint' => __('رصيد حالي')],
                [
                    'label' => $period->range() === 'month' ? __('عملاء جدد هذا الشهر') : __('عملاء جدد في الفترة'),
                    'value' => (string) $newInPeriod, 'icon' => 'user-plus', 'color' => 'success',
                    'hint' => $period->start === null && $period->end === null ? __('منذ البداية') : __('خلال الفترة'),
                ],
                ['label' => __('إجمالي المشتريات'), 'value' => Demo::money($stats['total_purchases']), 'icon' => 'wallet', 'color' => 'info', 'hint' => __('الإجمالي الحالي')],
                ['label' => __('متوسط الإنفاق'), 'value' => Demo::money($stats['avg_spend']), 'icon' => 'calculator', 'color' => 'primary', 'hint' => __('الإجمالي الحالي')],
            ],
            // الصفحةُ تقرأ اسمَ الفرع ورقمَه وحدهما — لا عدَّ طلباتٍ ولا أجهزة
            'branches' => Demo::branchChoices(),
            'currentBranchId' => Demo::currentBranchId(),
        ] + array_filter([
            // «بوابة عملاء RIBBON» — لمتجر سعود ومن يشارك فيه، وسواهم لا مفتاحَ في صفحتهم
            'portal' => \App\Support\RibbonPortal\Portal::panel(auth()->user()),
        ]));
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            // اسمٌ واحد كما كُتب، بأيّ لغة — انظر Customers::asEntered
            'name' => ['required', 'string', 'max:255'],
            'phone' => \App\Support\Customers::phoneRule($this->bid()),
            'email' => ['nullable', 'email', 'max:255'],
            // لغةُ رسائل واتساب: إجباريّةٌ — لا يُحفظ عميلٌ لا يُعرف بأيّ لغةٍ يُراسَل
            'language' => \App\Support\Customers::languageRule(),
            'tax_number' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string', 'max:255'],
            'branch_id' => ['nullable', 'integer'],
        ]);
        $data['business_id'] = $this->bid();

        // الفرع اختياري — ويجب أن يكون تابعًا لنفس النشاط
        $branchId = $data['branch_id'] ?? null;
        $data['branch_id'] = $branchId && \App\Models\Branch::where('business_id', $data['business_id'])->whereKey($branchId)->exists()
            ? $branchId
            : null;

        $data = \App\Support\Customers::asEntered($data);
        Customer::create($data);
        \App\Support\Activity::log('created', 'أضاف عميلًا: ' . $data['name']);

        return redirect()->route('admin.customers.index')->with('toast', ['msg' => __('تم إضافة العميل بنجاح'), 'type' => 'success']);
    }

    /**
     * تعديل بيانات العميل.
     *
     * كان يُضاف ولا يُعدَّل: رقمٌ فيه خطأٌ واحد يبقى خطأً أبدًا. وهو أشدّ
     * ممّا يبدو — نقاط الولاء تتبع الهاتف، فهاتفٌ خاطئ يعني عميلًا لا يجد
     * نقاطه، ولا سبيل إلى إصلاحه إلا بعميلٍ ثانٍ فيصير في القائمة اسمان
     * لشخصٍ واحد.
     */
    public function update(Request $request, $id)
    {
        $customer = Customer::where('business_id', $this->bid())->findOrFail($id);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            // يتجاوز نفسه: وإلّا لرفض حفظَ عميلٍ لم يُغيَّر رقمه
            'phone' => \App\Support\Customers::phoneRule($this->bid(), $customer->id),
            'email' => ['nullable', 'email', 'max:255'],
            'language' => \App\Support\Customers::languageRule(),
            'tax_number' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string', 'max:255'],
            'branch_id' => ['nullable', 'integer'],
        ]);

        $branchId = $data['branch_id'] ?? null;
        $data['branch_id'] = $branchId && \App\Models\Branch::where('business_id', $this->bid())->whereKey($branchId)->exists()
            ? $branchId
            : null;

        // الاسمُ كما كُتب — و`name_en` المحفوظُ قبلُ لا يُمسّ
        $data = \App\Support\Customers::asEntered($data);
        $customer->update($data);

        \App\Support\Activity::log('updated', 'عدّل بيانات العميل: '.$customer->name, ['subject_id' => $customer->id]);

        return back()->with('toast', ['msg' => __('تم حفظ بيانات العميل'), 'type' => 'success']);
    }

    /**
     * حذفٌ ناعم إلى «المحذوفات» — لا محوٌ.
     *
     * لصفّ العميل ذيلٌ طويل: فواتيره تشير إليه، ونقاطه، وعناوينه. ومحوُه
     * محوًا نهائيًّا يترك فواتير تشير إلى رقمٍ لا وجود له. فيُخفى ويبقى
     * قابلًا للاستعادة، وفواتيره تبقى كما هي في التقارير.
     */
    public function destroy($id)
    {
        $customer = Customer::where('business_id', $this->bid())->findOrFail($id);
        $name = $customer->name;

        $customer->delete();
        // subject_type لازم: شاشة المحذوفات تقرأ منه «من حذف»
        \App\Support\Activity::log('deleted', 'حذف العميل: '.$name, [
            'subject_id' => $customer->id, 'subject_type' => 'customer',
        ]);

        return redirect()->route('admin.customers.index')
            ->with('toast', ['msg' => __('حُذف العميل «:name» — يمكن استعادته من المحذوفات', ['name' => $name]), 'type' => 'success']);
    }

    /** لغةُ رسائل واتساب من صفّ القائمة — لمن سُجّل قبل أن تُسأل */
    public function language(Request $request, $id)
    {
        $customer = Customer::where('business_id', $this->bid())->findOrFail($id);
        $data = $request->validate(['language' => \App\Support\Customers::languageRule()]);
        $customer->update(['language' => $data['language']]);
        \App\Support\Activity::log('updated', 'حدّد لغة رسائل العميل: ' . $customer->name . ' — ' . $data['language'], ['subject_id' => $customer->id]);

        return back();
    }

    /**
     * الميلادُ والتنبيهُ من ملفّ العميل.
     *
     * اليومُ والشهرُ معًا أو لا شيء، والسنةُ اختياريّة — لا تُخترع. والتنبيهُ
     * نوعٌ وسبب، وإطفاؤه يُفرغ النوعَ ويُبقي السببَ مكتوبًا لمن يعيده.
     * ويُقيَّد في السجلّ ما يغيّر حالَ الزبون: حُظر، رُفع حظرُه، حُذّر منه.
     */
    public function internal(Request $request, $id)
    {
        $customer = Customer::where('business_id', $this->bid())->findOrFail($id);

        $data = $request->validate([
            'birth_day' => ['nullable', 'integer', 'min:1', 'max:31', 'required_with:birth_month'],
            'birth_month' => ['nullable', 'integer', 'min:1', 'max:12', 'required_with:birth_day'],
            'birth_year' => ['nullable', 'integer', 'min:1900', 'max:'.now()->year],
            'alert_enabled' => ['nullable', 'boolean'],
            'alert_type' => ['nullable', Rule::in(\App\Support\CustomerFlags::ALERT_TYPES), 'required_if:alert_enabled,1'],
            'alert_reason' => ['nullable', 'string', 'max:1000'],
        ], [
            'birth_day.required_with' => __('اكتب اليوم مع الشهر.'),
            'birth_month.required_with' => __('اكتب الشهر مع اليوم.'),
            'alert_type.required_if' => __('اختر نوع التنبيه: تحذير أو حظر البيع.'),
        ]);

        // يومٌ لا يقع في شهره (٣١ أبريل) يُردّ — و٢٩ فبراير يُقبل بلا سنة
        if (($data['birth_day'] ?? null) !== null && ($data['birth_month'] ?? null) !== null) {
            $max = \Carbon\Carbon::create(2000, (int) $data['birth_month'], 1)->daysInMonth;
            if ((int) $data['birth_day'] > $max) {
                throw \Illuminate\Validation\ValidationException::withMessages(['birth_day' => __('هذا اليوم لا يقع في هذا الشهر.')]);
            }
            if (($data['birth_year'] ?? null) !== null
                && ! checkdate((int) $data['birth_month'], (int) $data['birth_day'], (int) $data['birth_year'])) {
                throw \Illuminate\Validation\ValidationException::withMessages(['birth_day' => __('هذا التاريخ لا يقع في هذه السنة.')]);
            }
        }

        $before = $customer->alert_type;
        $type = ($data['alert_enabled'] ?? false) ? ($data['alert_type'] ?? null) : null;

        /*
         * ورفعُ حظر البيع تجاوزٌ دائمٌ له — فيُسأل عنه ما يُسأل عن تجاوزه مرّةً.
         *
         * التجاوزُ في البيع فعلٌ باسمه (`CustomerFlags::OVERRIDE`) لصاحب المتجر
         * افتراضًا. وكان هذا البابُ يرفع الحظرَ كلَّه بقسم «العملاء» وحده: من
         * رُدّ عن تجاوزه مرّةً عند الصندوق يمحوه من صفحة العميل ثمّ يبيع.
         * ووضعُ الحظر يبقى لمن يفتح القسم — تنبيهٌ لا مال.
         */
        abort_if(
            $before === \App\Support\CustomerFlags::BLOCK && $type !== \App\Support\CustomerFlags::BLOCK
                && ! auth()->user()?->may(\App\Support\CustomerFlags::OVERRIDE),
            403,
        );

        $customer->update([
            'birth_day' => $data['birth_day'] ?? null,
            'birth_month' => $data['birth_month'] ?? null,
            'birth_year' => ($data['birth_day'] ?? null) !== null ? ($data['birth_year'] ?? null) : null,
            'alert_type' => $type,
            'alert_reason' => filled($data['alert_reason'] ?? null) ? trim($data['alert_reason']) : null,
        ]);

        if ($before !== $type) {
            $what = match (true) {
                $type === \App\Support\CustomerFlags::BLOCK => 'حظر البيع على العميل',
                $type === \App\Support\CustomerFlags::WARNING => 'وضع تنبيه تحذيري على العميل',
                $before === \App\Support\CustomerFlags::BLOCK => 'رفع حظر البيع عن العميل',
                default => 'أزال التنبيه عن العميل',
            };
            \App\Support\Activity::log('updated', $what.': '.$customer->name, ['subject_id' => $customer->id, 'subject_type' => 'customer']);
        }

        return back()->with('toast', ['msg' => __('حُفظت المعلومات الداخلية'), 'type' => 'success']);
    }

    public function saveNote(Request $request, $id)
    {
        $customer = Customer::where('business_id', $this->bid())->findOrFail($id);
        $data = $request->validate(['notes' => ['nullable', 'string', 'max:2000']]);
        $customer->update(['notes' => $data['notes'] ?? null]);
        \App\Support\Activity::log('updated', 'حدّث ملاحظات العميل: ' . $customer->name, ['subject_id' => $customer->id]);

        return back()->with('toast', ['msg' => __('تم حفظ الملاحظة'), 'type' => 'success']);
    }

    /**
     * تصحيحُ رصيد نقاط العميل — عمليّةٌ إداريّةٌ مستقلّة، لا استبدال.
     *
     * ═══ وما كان ═══
     *
     * «صرف النقاط» من ملف العميل كان يُنقص الرصيدَ كلَّه بضغطةٍ ويقول «خصم
     * كذا» — ولا خصمَ يقع في أيّ ورقة، ولا سببَ يُكتب، ولا صلاحيّةَ غيرُ فتح
     * قسم العملاء، ولا يحترم إطفاءَ الاستبدال ولا حدودَه.
     *
     * ═══ وما صار ═══
     *
     * الاستبدالُ مقابل خصمٍ بابُه الصندوقُ وفاتورةُ العميل وحدهما، بقواعد
     * التاجر. وهذا البابُ يصحّح الرصيدَ فقط: زيادةً أو نقصًا، بفعلٍ مسمًّى
     * (`Permissions::CUSTOMER_POINTS_ADJUST`)، وبسببٍ إلزاميّ يُكتب في حركة
     * النقاط وفي سجلّ النشاط. ولا يُنتج مالًا ولا خصمًا، ولا ينزل بالرصيد
     * تحت الصفر.
     */
    public function adjustPoints(Request $request, $id)
    {
        abort_if(! auth()->user()?->may(Permissions::CUSTOMER_POINTS_ADJUST), 403);

        $customer = Customer::where('business_id', $this->bid())->findOrFail($id);

        // والتصحيحُ لمن تشمله باقتُه الولاء — كالاكتساب والاستبدال
        PlanFeatures::enforce(Business::find($this->bid()), 'loyalty');

        $data = $request->validate([
            'direction' => ['required', Rule::in(['add', 'deduct'])],
            'points' => ['required', 'integer', 'min:1', 'max:1000000'],
            'reason' => ['required', 'string', 'min:3', 'max:200'],
        ]);

        $points = (int) $data['points'];
        $reason = trim($data['reason']);

        DB::transaction(function () use ($customer, $data, $points, $reason) {
            if ($data['direction'] === 'deduct') {
                // بشرطٍ في جملة التحديث: لا ينزل الرصيدُ تحت الصفر ولو تزامن تصحيحان
                $done = Customer::whereKey($customer->id)->where('business_id', $customer->business_id)
                    ->where('points', '>=', $points)
                    ->update(['points' => DB::raw('points - '.$points), 'updated_at' => now()]);

                if (! $done) {
                    throw ValidationException::withMessages([
                        'points' => __('الرصيد لا يكفي لهذا النقص — رصيد العميل :n نقطة.', ['n' => (int) $customer->fresh()->points]),
                    ]);
                }
            } else {
                Customer::whereKey($customer->id)->where('business_id', $customer->business_id)
                    ->update(['points' => DB::raw('points + '.$points), 'updated_at' => now()]);
            }

            $customer->refresh();
            $signed = $data['direction'] === 'deduct' ? -$points : $points;
            $by = auth()->user()?->name ?? '—';

            PointTransaction::create([
                'business_id' => (int) $customer->business_id,
                'customer_id' => $customer->id,
                'type' => PointTransaction::ADJUST,
                'points' => $signed,
                'balance_after' => (int) $customer->points,
                'note' => mb_substr('تصحيح إداري بيد '.$by.' — '.$reason, 0, 250),
            ]);

            Activity::log('updated', 'صحّح رصيد نقاط العميل '.$customer->name.' ('.($signed > 0 ? '+' : '').$signed.') — '.$reason, [
                'subject_id' => $customer->id,
            ]);
        });

        return back()->with('toast', [
            'msg' => __('صُحّح رصيد النقاط — الرصيد الآن :n نقطة', ['n' => (int) $customer->points]),
            'type' => 'success',
        ]);
    }

    /* ------------------------- عناوين العميل ------------------------- */

    /**
     * العنوان يُنشأ ويُعدَّل بالمسار نفسه: id فارغ = إضافة، وإلا تعديل.
     * أول عنوان للعميل يصير الافتراضي تلقائيًا — فلا يبقى العميل بلا
     * عنوان افتراضي بعد أن أضاف واحدًا.
     */
    public function saveAddress(Request $request, $id)
    {
        $customer = Customer::where('business_id', $this->bid())->findOrFail($id);

        $data = $request->validate([
            'label' => ['required', 'string', 'max:60'],
            'city' => ['required', 'string', 'max:80'],
            'area' => ['nullable', 'string', 'max:80'],
            'street' => ['nullable', 'string', 'max:160'],
        ]);

        $addressId = $request->input('address_id');
        if ($addressId) {
            $address = $customer->addresses()->findOrFail($addressId);
            $address->update($data);
            $msg = 'عدّل عنوان العميل: ' . $customer->name;
        } else {
            $data['is_default'] = $customer->addresses()->count() === 0;
            $address = $customer->addresses()->create($data);
            $msg = 'أضاف عنوانًا للعميل: ' . $customer->name;
        }

        \App\Support\Activity::log('updated', $msg, ['subject_id' => $customer->id]);

        return back()->with('toast', ['msg' => __('تم حفظ العنوان'), 'type' => 'success']);
    }

    /**
     * الافتراضي واحد لا أكثر: نُنزل العَلَم عن الباقي في المعاملة نفسها،
     * وإلا ظهر عنوانان افتراضيان لو نُقر عليهما بسرعة.
     *
     * ورفعُه بالاستعلام لا بالكائن: الكائن قُرئ قبل التصفير فهو يحمل `true`
     * أصلًا، فلا يرى Eloquent تغييرًا ولا يُرسل استعلامًا. فمن ضغط الزرّ على
     * العنوان الافتراضي نفسه بقي عميلُه **بلا عنوانٍ افتراضي** — والشاشة
     * تقول «تم تعيين العنوان الافتراضي».
     */
    public function defaultAddress($id, $addressId)
    {
        $customer = Customer::where('business_id', $this->bid())->findOrFail($id);
        $address = $customer->addresses()->findOrFail($addressId);

        \DB::transaction(function () use ($customer, $address) {
            $customer->addresses()->update(['is_default' => false]);
            $customer->addresses()->whereKey($address->id)->update(['is_default' => true]);
        });

        return back()->with('toast', ['msg' => __('تم تعيين العنوان الافتراضي'), 'type' => 'success']);
    }

    public function deleteAddress($id, $addressId)
    {
        $customer = Customer::where('business_id', $this->bid())->findOrFail($id);
        $address = $customer->addresses()->findOrFail($addressId);
        $wasDefault = $address->is_default;
        $address->delete();

        // لا نترك العميل بعناوين بلا افتراضي — يرث الأقدم
        if ($wasDefault && ($next = $customer->addresses()->oldest('id')->first())) {
            $next->update(['is_default' => true]);
        }

        \App\Support\Activity::log('deleted', 'حذف عنوانًا للعميل: ' . $customer->name, ['subject_id' => $customer->id]);

        return back()->with('toast', ['msg' => __('تم حذف العنوان'), 'type' => 'success']);
    }
}
