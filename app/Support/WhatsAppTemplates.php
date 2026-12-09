<?php

namespace App\Support;

use App\Models\Business;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\WhatsAppConnection;
use App\Models\WhatsAppTemplateMapping;

/**
 * أيّ قالبٍ يُرسَل، وبأيّ متغيّرات.
 *
 * ميتا لا تقبل نصًّا حرًّا في رسالةٍ يبدؤها العمل: بل قالبًا معتمَدًا باسمه
 * ولغته ومتغيّراته المرقّمة. فقوالب `wa_template_*` القديمة في إعدادات
 * المتجر تبقى كما هي لشاشة «افتح محادثة» — وهي شيءٌ آخر، ولا تُحذف.
 *
 * ------------------------------------------------------------------
 *
 * واسم المحلّ متغيّرٌ في كلّ قالب، وهذا شرطٌ لا زينة: الرقم رقم أبعاد، فإن
 * لم تقل الرسالة «من محلّ الورد فلان» قرأها الزبون رسالةً من أبعاد عن طلبٍ
 * لا يعرفه — فلا يثق بها، أو يردّ على رقمٍ لا يقرأ ردَّه أحد.
 *
 * والترتيب الافتراضيّ: {{1}} اسم المحلّ، {{2}} رقم الطلب. أمّا RIBBON
 * فقوالبه الأربعة نصوصٌ ثابتة كما طلبها صاحبه، بلا متغيّرات أصلًا؛ وإرسال
 * متغيّراتٍ إليها يجعل ميتا ترفض القالب. لذلك يختلف المحتوى لا مسار الإرسال.
 */
class WhatsAppTemplates
{
    /** الحالُ الوحيدة التي تسمح بالنداء — بحروف ميتا */
    public const APPROVED = 'APPROVED';

    /** سألنا ميتا فلم تعرف هذا الاسم — غيرُ «لم نسأل» */
    public const MISSING = 'MISSING';

    /**
     * القالب المناسب لهذا المتجر وهذا الحدث.
     *
     * قالب المحلّ إن كان يُرسل من رقمه، وقالب أبعاد إن كان على المشترك.
     * ولا يُخلط بينهما: اسم القالب معتمَدٌ داخل حسابٍ بعينه، وقالب أبعاد لا
     * وجود له في حساب المحلّ فيُردّ النداء بخطأ.
     */
    public static function resolve(Business $business, string $event, string $mode, ?string $wantedLanguage = null): ?WhatsAppTemplateMapping
    {
        $mapping = $mode === WhatsAppMode::BUSINESS_OWN
            ? WhatsAppTemplateMapping::where('scope_type', WhatsAppMode::OWNER_BUSINESS)
                ->where('business_id', $business->id)
                ->where('event_type', $event)->where('enabled', true)->first()
            : WhatsAppTemplateMapping::query()->platform()
                ->where('event_type', $event)->where('enabled', true)->first();

        /*
         * وقالبٌ لم تعتمده ميتا لا يُنادى به.
         *
         * ═══ ولمَ يُمنع هنا لا يُترك لميتا تردّه ═══
         *
         * تركُه يعني: يُبنى الصفّ، وتُحجز الحصّة، ويُنادى ميتا، فتردُّ —
         * وتُقيَّد `failed` بنصٍّ إنجليزيّ عن قالبٍ لا يعرفه التاجر، ويحمرّ
         * جرسُ لوحته بعطبٍ لا يملك إصلاحه. والمنعُ هنا يكتب `skipped`
         * بسببٍ يُقرأ، ولا يُحاسَب أحدٌ على رسالةٍ لم تخرج.
         *
         * ═══ وفارغٌ ليس رفضًا ═══
         *
         * `meta_status` الفارغ يعني «لم نسأل ميتا بعد» لا «مرفوض». ولو
         * قُرئ رفضًا لَأطفأ إشعاراتِ كلّ متجرٍ لحظةَ الترحيل — قبل أن يجري
         * أوّلُ مزامنة. فالمنعُ على ما **عُلم** أنّه غير معتمَد وحدَه،
         * والمجهولُ يُقال في الشاشة ولا يُغلق به باب.
         */
        if ($mapping !== null && filled($mapping->meta_status)
            && $mapping->meta_status !== self::APPROVED) {
            return null;
        }

        /*
         * RIBBON جديد على هذه الأسماء: لا نغامر بحالٍ مجهولة.
         * بعد الترحيل تُصفَّر حالة Meta عمدًا، فلا يخرج شيء حتى تسجّل
         * المزامنة APPROVED للقالب نفسه داخل WABA سعود.
         */
        if ($mapping !== null
            && $mode === WhatsAppMode::BUSINESS_OWN
            && WhatsAppEvent::isRibbonBusiness((int) $business->id)
            && $mapping->meta_status !== self::APPROVED) {
            return null;
        }

        /*
         * نسخة «استلام الطلب» الإنجليزية في RIBBON لها اسم Meta مستقل.
         * نحتفظ بصفّ حدثٍ واحد في القاعدة، وننسخ الـmapping في الذاكرة فقط
         * عند عميلٍ إنجليزي وبعد أن تكون النسخة الإنجليزية معتمدة.
         */
        if ($mapping !== null
            && $mode === WhatsAppMode::BUSINESS_OWN
            && WhatsAppEvent::isRibbonBusiness((int) $business->id)
            && $event === WhatsAppEvent::ORDER_RECEIVED
            && str_starts_with(strtolower((string) $wantedLanguage), 'en')
            && in_array('en', (array) ($mapping->approved_languages ?? []), true)) {
            $english = clone $mapping;
            $english->template_name = WhatsAppEvent::templateNameForBusinessLanguage(
                (int) $business->id,
                $event,
                'en',
            );
            $english->language_code = 'en';
            $english->approved_languages = ['en'];

            return $english;
        }

        return $mapping;
    }

    /**
     * أسألُ ميتا عن قوالب هذا الحساب وأكتب ما قالته.
     *
     * والحالُ يُكتب بحروف ميتا نفسِها لا بترجمةٍ لها: `APPROVED`، `PENDING`،
     * `REJECTED`، `PAUSED`. وترجمتُه إلى قاموسٍ عندنا تعني أنّ حالًا جديدةً
     * تُصدرها ميتا غدًا تسقط في «غير معروف» فتُقرأ معتمَدةً أو مرفوضة بلا
     * أن يقول أحدٌ أيَّهما.
     *
     * ولا يُكتب شيءٌ إن تعذّر السؤال: انقطاعُ شبكةٍ لا يعني أنّ القوالب
     * صارت غيرَ معتمَدة — والحالُ القديم أصدقُ من حالٍ مخترَعٍ من فشلِ نداء.
     *
     * @return array{ok:bool, checked:int, approved:int, message:?string}
     */
    public static function sync(WhatsAppConnection $connection, string $scope, ?int $businessId = null): array
    {
        $result = MetaWhatsAppClient::templates($connection);

        if (! $result['ok']) {
            return ['ok' => false, 'checked' => 0, 'approved' => 0, 'message' => $result['message']];
        }

        self::adopt($result['templates'], $scope, $businessId);

        $rows = WhatsAppTemplateMapping::where('scope_type', $scope)
            ->when($businessId === null, fn ($q) => $q->whereNull('business_id'))
            ->when($businessId !== null, fn ($q) => $q->where('business_id', $businessId))
            ->get();

        $approved = 0;

        foreach ($rows as $row) {
            /*
             * وقالبٌ لا تعرفه ميتا يُكتب `MISSING` لا يُترك فارغًا.
             *
             * الفارغُ يعني «لم نسأل»، وهذا سُئل ولم يُوجد — وهما حالان:
             * الأوّل يُنتظر، والثاني يُنشأ عند ميتا أو يُصحَّح اسمُه.
             */
            $byLanguage = $result['templates'][$row->template_name] ?? [];
            $status = $byLanguage[$row->language_code] ?? $byLanguage['*'] ?? self::MISSING;

            /*
             * ولغاتُ الاسم المعتمَدةُ كلُّها تُكتب معه — منها يُختار للزبون.
             *
             * `*` (صفٌّ بلا لغة) يُنسب إلى لغة القالب نفسِه لا يُعدّ لغةً.
             */
            $approvedLanguages = collect($byLanguage)
                ->filter(fn ($s) => $s === self::APPROVED)
                ->keys()
                ->map(fn ($lang) => $lang === '*' ? (string) $row->language_code : (string) $lang)
                ->unique()->values()->all();

            /*
             * RIBBON/received: النسخة الإنجليزية باسم مستقل عند Meta.
             * ندمج اعتمادها في اللغات المعتمدة للحدث نفسه.
             */
            $alternateEnglishName = $businessId !== null
                && WhatsAppEvent::isRibbonBusiness((int) $businessId)
                && $row->event_type === WhatsAppEvent::ORDER_RECEIVED
                    ? WhatsAppEvent::templateNameForBusinessLanguage((int) $businessId, $row->event_type, 'en')
                    : null;

            if ($alternateEnglishName !== null && $alternateEnglishName !== $row->template_name) {
                $alternateStatuses = (array) ($result['templates'][$alternateEnglishName] ?? []);
                $englishApproved = collect($alternateStatuses)->contains(
                    fn ($s, $lang) => str_starts_with(strtolower((string) $lang), 'en')
                        && $s === self::APPROVED
                );

                if ($englishApproved && ! in_array('en', $approvedLanguages, true)) {
                    $approvedLanguages[] = 'en';
                }
            }

            /*
             * ونصُّ BODY لكلّ لغةٍ كما اعتمدته ميتا — لِيُكتب نصُّ الرسالة
             * وقتَ إرسالها (`snapshot`). و`*` يُنسب إلى لغة القالب كما فوقه.
             * ولا يمسّ الحالَ ولا اللغاتِ المعتمَدة: سطرٌ مستقلٌّ بجوارهما.
             */
            $bodies = [];
            foreach ((array) ($result['bodies'][$row->template_name] ?? []) as $lang => $text) {
                $bodies[$lang === '*' ? (string) $row->language_code : (string) $lang] = (string) $text;
            }

            if ($alternateEnglishName !== null && $alternateEnglishName !== $row->template_name) {
                foreach ((array) ($result['bodies'][$alternateEnglishName] ?? []) as $lang => $text) {
                    if (str_starts_with(strtolower((string) $lang), 'en')) {
                        $bodies['en'] = (string) $text;
                        break;
                    }
                }
            }

            $row->forceFill([
                'meta_status' => $status,
                'approved_languages' => $approvedLanguages,
                'body_by_language' => $bodies === [] ? null : $bodies,
                'meta_synced_at' => now(),
            ])->save();

            if ($status === self::APPROVED) {
                $approved++;
            }
        }

        return ['ok' => true, 'checked' => $rows->count(), 'approved' => $approved, 'message' => null];
    }

    /**
     * أكلُّ قوالب هذا النطاق معتمَدةٌ عند ميتا؟
     *
     * و`null` تعني «لم يُسأل بعد» — وهي غير `false`: تلك تقول «سألنا فلا»،
     * وهذه تقول «لا نعرف». وخلطُهما يجعل الشاشة تُنذر بما لم يُقَس.
     */
    public static function approvalState(string $scope, ?int $businessId = null): ?bool
    {
        $rows = WhatsAppTemplateMapping::where('scope_type', $scope)
            ->when($businessId === null, fn ($q) => $q->whereNull('business_id'))
            ->when($businessId !== null, fn ($q) => $q->where('business_id', $businessId))
            ->where('enabled', true)
            // وقالبُ متابعة الصندوق ليس من الإشعارات — حالُه لا تُحمِّر خطوةَ القوالب
            ->where('event_type', '!=', WhatsAppInbox::FOLLOW_UP_EVENT)
            ->get(['meta_status']);

        if ($rows->isEmpty() || $rows->every(fn ($r) => blank($r->meta_status))) {
            return null;
        }

        return $rows->every(fn ($r) => $r->meta_status === self::APPROVED);
    }

    /**
     * النصُّ الذي يقرؤه الزبون — صيغةُ BODY المعتمَدة بمتغيّرات هذه الرسالة.
     *
     * يُكتب في `whatsapp_messages.body_snapshot` وقتَ الإرسال ولا يُعاد بناؤه
     * بعدها: قالبٌ يُعدَّل غدًا لا يُغيّر ما قرأه زبونُ الأمس.
     *
     * ولا يُخترع نصّ. `null` حين:
     * - لا صيغةَ محفوظةً لهذا القالب بهذه اللغة (لم تُزامَن بعد، أو لا BODY نصّيّ)،
     * - أو في الصيغة مكانٌ ليس رقمًا (`{{name}}`) أو رقمٌ لا متغيّرَ له.
     *
     * ولا يمسّ ما يُرسَل إلى ميتا: يقرأ المتغيّراتِ نفسَها بترتيبها ولا يغيّرها.
     *
     * @param  array<int, string>  $variables  {{1}} أوّلُها
     */
    public static function snapshot(string $scope, ?int $businessId, ?string $template, ?string $language, array $variables): ?string
    {
        if (blank($template)) {
            return null;
        }

        $mappingQuery = WhatsAppTemplateMapping::where('scope_type', $scope)
            ->when($businessId === null, fn ($q) => $q->whereNull('business_id'))
            ->when($businessId !== null, fn ($q) => $q->where('business_id', $businessId));

        if ($businessId !== null
            && WhatsAppEvent::isRibbonBusiness((int) $businessId)
            && $template === WhatsAppEvent::templateNameForBusinessLanguage((int) $businessId, WhatsAppEvent::ORDER_RECEIVED, 'en')) {
            $mappingQuery->where('event_type', WhatsAppEvent::ORDER_RECEIVED);
        } else {
            $mappingQuery->where('template_name', $template);
        }

        $mapping = $mappingQuery
            ->orderBy('id')
            ->get(['body_by_language'])
            ->map(fn ($m) => (array) ($m->body_by_language ?? []))
            ->first(fn ($bodies) => isset($bodies[(string) $language]));

        $body = $mapping[(string) $language] ?? null;

        if (! is_string($body) || $body === '') {
            return null;
        }

        $values = array_values($variables);
        $known = true;

        $text = preg_replace_callback('/\{\{\s*([^}]*?)\s*\}\}/u', function ($m) use ($values, &$known) {
            $n = ctype_digit($m[1]) ? (int) $m[1] : 0;

            if ($n < 1 || ! array_key_exists($n - 1, $values)) {
                $known = false;

                return $m[0];
            }

            return (string) $values[$n - 1];
        }, $body);

        return $known && is_string($text) ? $text : null;
    }

    /**
     * قيم المتغيّرات بترتيبها — نصوصٌ لا أرقام، فميتا تقبل النصّ وحده.
     *
     * ولا سعرَ فيها ولا إجمالي: القالب معتمَدٌ مسبقًا بعدد متغيّراته، وزيادةُ
     * متغيّرٍ تعني إعادة اعتماد. والاسم والرقم يكفيان لأن يعرف الزبون طلبَه.
     *
     * @return array<int, string>
     */
    public static function variables(Business $business, Order $order, ?string $mode = null): array
    {
        // قوالب RIBBON الأربعة ثابتة بلا {{1}} ولا {{2}} حين يرسل من رقمه الخاص.
        // وإن استُخدم رقم أبعاد يومًا فالقالبُ الافتراضي يحتاج متغيّريه كالمعتاد.
        if (WhatsAppEvent::isRibbonBusiness((int) $business->id) && $mode === WhatsAppMode::BUSINESS_OWN) {
            return [];
        }

        return [
            (string) ($business->name ?: __('متجر')),
            (string) $order->number,
        ];
    }

    /**
     * متغيّراتُ رسالة حالٍ لمهمّة فاتورةٍ في لوحة التجهيز — كطلبٍ رقمُه رقمُ الفاتورة.
     *
     * قوالبُ الطلبات نفسُها (`variables`): قوالبُ RIBBON الأربعة بلا متغيّرات من
     * رقمه، وغيرُها اسمُ المتجر ورقمُ الورقة.
     *
     * @return list<string>
     */
    public static function taskVariables(Business $business, CustomerInvoice $invoice, ?string $mode = null): array
    {
        if (WhatsAppEvent::isRibbonBusiness((int) $business->id) && $mode === WhatsAppMode::BUSINESS_OWN) {
            return [];
        }

        return self::invoiceVariables($business, $invoice);
    }

    /**
     * قيمُ متغيّرات رسائل الفواتير — ولا فراغَ فيها.
     *
     * وميتا ترفض متغيّرًا بلا قيمة (`132000`)، فكان تذكيرُ السداد يُبنى
     * بـ`['اسم المحلّ', '']` ويُردّ قبل أن يصل أحدًا. والقالبُ يقول «رقم
     * الفاتورة: {{2}}» — فيُملأ برقمها.
     *
     * @return array<int, string>
     */
    public static function invoiceVariables(Business $business, CustomerInvoice $invoice): array
    {
        return [
            (string) ($business->name ?: __('متجر')),
            (string) $invoice->number,
        ];
    }

    /**
     * قيمُ إرسال الفاتورة بيد التاجر — المحلّ، ورقمُها، ورابطُها الآمن.
     *
     * الرابطُ من `PublicDocument::url` وحدَه: رمزٌ لا يُخمَّن، لا مسارُ PDF خلف جلسة.
     * ولا يُرسَل فراغ: بلا رابطٍ يُرجع `null` فيقف المُرسِل بسببه.
     *
     * @return array<int, string>|null
     */
    public static function invoiceSendVariables(Business $business, CustomerInvoice $invoice): ?array
    {
        $url = PublicDocument::url($invoice);

        return $url === null ? null : [...self::invoiceVariables($business, $invoice), $url];
    }

    /**
     * قيمُ «وصلت دفعتُك» — المحلّ، ورقمُ الفاتورة، وما دُفع بعملته.
     *
     * والمبلغُ ما دُفع بالرابط لا إجماليُّ الفاتورة: فاتورةٌ بمئةٍ دُفع منها
     * ثلاثون يُقال لصاحبها «استلمنا ٣٠» — والباقي على الفاتورة المرفقة.
     *
     * @return array<int, string>
     */
    public static function paidVariables(Business $business, CustomerInvoice $invoice, float $amount): array
    {
        return [
            ...self::invoiceVariables($business, $invoice),
            Money::format($amount, Money::of((int) $business->id)),
        ];
    }

    /**
     * حالُ قوالب أبعاد كما تُقرأ في لوحة المنصّة.
     *
     * والحدثُ يُسمّى بالعربية والقالبُ باسمه عند ميتا: مالكُ المنصّة يقارن
     * ما يراه هنا بما في لوحة ميتا، فالاسمُ الإنجليزيّ هو الجسر بينهما.
     *
     * و`synced_at` يُعرض: قائمةٌ بلا وقتٍ لا يُعرف أهي حالُ الساعة أم حالُ
     * الأسبوع الماضي — وقارئُها يبني عليها قرارًا.
     *
     * @return array{synced_at:?string, approved:int, total:int,
     *               rows:list<array{event:string, name:string, status:?string}>}
     */
    public static function platformStatus(): array
    {
        $rows = WhatsAppTemplateMapping::query()->platform()->orderBy('id')->get();

        return [
            'synced_at' => optional($rows->max('meta_synced_at'))->format('Y-m-d H:i'),
            'approved' => $rows->where('meta_status', self::APPROVED)->count(),
            'total' => $rows->count(),
            'rows' => $rows->map(fn (WhatsAppTemplateMapping $m) => [
                'event' => WhatsAppEvent::label($m->event_type),
                'name' => $m->template_name,
                'status' => $m->meta_status,
            ])->all(),
        ];
    }

    /** قوالب أبعاد الافتراضيّة — لا يدخل فيها حدث RIBBON الخاص «استلام الطلب». */
    public static function seedPlatformDefaults(?string $language = null): void
    {
        self::seed(WhatsAppMode::OWNER_PLATFORM, null, $language);
    }

    /**
     * قوالب رقم المتجر.
     *
     * RIBBON استثناءٌ مقصود: أربعة قوالب باسم ribbon_* فقط. وأي صفٍّ قديم
     * (تسليم أو فاتورة) يُزال من نطاقه حتى لا تحسبه الجاهزية ولا يرسله
     * مفتاحٌ قديم بقي مشعَلًا.
     */
    public static function seedBusinessDefaults(int $businessId, ?string $language = null): void
    {
        $language ??= (string) config('whatsapp.language', 'ar');

        if (! WhatsAppEvent::isRibbonBusiness($businessId)) {
            self::seed(WhatsAppMode::OWNER_BUSINESS, $businessId, $language);

            return;
        }

        // وقالبا الطلب الآليّ يبقيان: رُبطا يومَ اعتمدتهما ميتا ولا يُعاد ربطُهما إلّا بمزامنة (`adopt`)
        WhatsAppTemplateMapping::where('scope_type', WhatsAppMode::OWNER_BUSINESS)
            ->where('business_id', $businessId)
            ->whereNotIn('event_type', [...WhatsAppEvent::RIBBON_EVENTS, WhatsAppInbox::FOLLOW_UP_EVENT, ...WhatsAppEvent::GUIDED_ORDER, ...WhatsAppEvent::MANUAL])
            ->delete();

        foreach (WhatsAppEvent::RIBBON_EVENTS as $event) {
            $name = WhatsAppEvent::templateNameForBusiness($businessId, $event);
            $row = WhatsAppTemplateMapping::firstOrNew([
                'scope_type' => WhatsAppMode::OWNER_BUSINESS,
                'business_id' => $businessId,
                'event_type' => $event,
            ]);

            // اسمٌ جديد يعني أن حال ميتا القديمة تخص قالبًا آخر فلا تُورَّث له.
            if ($row->exists && $row->template_name !== $name) {
                $row->forceFill([
                    'meta_status' => null,
                    'meta_synced_at' => null,
                    'approved_languages' => null,
                    'body_by_language' => null,
                ]);
            }

            $row->forceFill([
                'template_name' => $name,
                'language_code' => $language,
                'enabled' => true,
                'variable_mapping' => [],
            ])->save();
        }
    }

    /** التهيئة الافتراضيّة لبقيّة المتاجر ولرقم أبعاد المشترك. */
    private static function seed(string $scope, ?int $businessId, ?string $language): void
    {
        $language ??= (string) config('whatsapp.language', 'ar');

        // RIBBON لا يمرّ من هنا؛ والدورة الافتراضيّة لا تتغيّر عليه ولا بسببه.
        foreach (array_diff(WhatsAppEvent::DEFAULT_EVENTS, WhatsAppEvent::ON_APPROVAL) as $event) {
            WhatsAppTemplateMapping::firstOrCreate(
                ['scope_type' => $scope, 'business_id' => $businessId, 'event_type' => $event],
                [
                    'template_name' => $businessId !== null
                        ? WhatsAppEvent::templateNameForBusiness($businessId, $event)
                        : WhatsAppEvent::DEFAULT_TEMPLATES[$event],
                    'language_code' => $language,
                    'enabled' => true,
                    'variable_mapping' => ['1' => 'business_name', '2' => 'order_number'],
                ],
            );
        }
    }

    /**
     * يربط قالبَ حدثٍ من `ON_APPROVAL` يومَ تعتمده ميتا — في المزامنة الساعيّة.
     *
     * بالاسم الافتراضيّ وحده (`DEFAULT_TEMPLATES`)، وفي الحساب الذي سُئل
     * وحده: قالبٌ أنشأه صاحبُ المنصّة في حساب أبعاد يُربط لرقم أبعاد، وقالبٌ
     * أنشأه تاجرٌ في حسابه يُربط لرقمه. ولا يُكتب صفٌّ لما لم يُعتمد بعد —
     * فلا يصير `MISSING` يُحمِّر خطوةَ القوالب عند أحد.
     *
     * واللغةُ لغةُ المنصّة إن اعتُمد بها، وإلّا أوّلُ لغةٍ اعتُمد بها. والصفُّ
     * القائم لا يُمسّ: اسمٌ صحّحه أحدٌ بيده يبقى كما كتبه.
     *
     * @param  array<string, array<string, string>>  $templates  ما قالته ميتا: الاسم ← اللغة ← الحال
     */
    private static function adopt(array $templates, string $scope, ?int $businessId): void
    {
        $preferred = (string) config('whatsapp.language', 'ar');

        /*
         * وقالبُ متابعة الصندوق — في حساب المتجر وحده، ويُربط مثلها يومَ يُعتمد.
         *
         * رقمُ أبعاد لا يبدأ محادثةً عن متجر، فلا يُربط له. ومتغيّرُه اسمُ
         * المتجر وحده — انظر `WhatsAppInbox::followUp`.
         */
        if ($scope === WhatsAppMode::OWNER_BUSINESS && $businessId !== null) {
            $approved = array_keys(array_filter((array) ($templates[WhatsAppInbox::FOLLOW_UP_TEMPLATE] ?? []), fn ($status) => $status === self::APPROVED));

            if ($approved !== []) {
                WhatsAppTemplateMapping::firstOrCreate(
                    ['scope_type' => $scope, 'business_id' => $businessId, 'event_type' => WhatsAppInbox::FOLLOW_UP_EVENT],
                    [
                        'template_name' => WhatsAppInbox::FOLLOW_UP_TEMPLATE,
                        'language_code' => in_array($preferred, $approved, true) || in_array('*', $approved, true) ? $preferred : (string) $approved[0],
                        'enabled' => true,
                        'variable_mapping' => ['1' => 'business_name'],
                    ],
                );
            }
        }

        /*
         * وقالبا الطلب الآليّ — في حساب متجرٍ فُتح له الطلب وحده، ويومَ يُعتمدان.
         *
         * ومتغيّراتُهما تُكتب مع الرسالة نفسِها (`WhatsAppOrders::template`)،
         * فالخريطةُ هنا وصفٌ يُقرأ لا مصدر.
         */
        if ($scope === WhatsAppMode::OWNER_BUSINESS && $businessId !== null && WhatsAppOrders::allowed($businessId)) {
            foreach (WhatsAppEvent::GUIDED_ORDER as $event) {
                $name = WhatsAppEvent::guidedTemplateName($businessId, $event);
                $approved = array_keys(array_filter((array) ($templates[$name] ?? []), fn ($status) => $status === self::APPROVED));

                if ($approved === []) {
                    continue;
                }

                WhatsAppTemplateMapping::firstOrCreate(
                    ['scope_type' => $scope, 'business_id' => $businessId, 'event_type' => $event],
                    [
                        'template_name' => $name,
                        'language_code' => in_array($preferred, $approved, true) || in_array('*', $approved, true) ? $preferred : (string) $approved[0],
                        'enabled' => true,
                        'variable_mapping' => $event === WhatsAppEvent::ORDER_PAYMENT_LINK
                            ? ['1' => 'customer_name', '2' => 'invoice_number', '3' => 'amount', '4' => 'payment_link']
                            : ['1' => 'customer_name', '2' => 'invoice_number', '3' => 'amount', '4' => 'schedule'],
                    ],
                );
            }
        }

        /*
         * وقالبُ الفاتورة اليدويّ — لكلّ متجرٍ ولرقم أبعاد، ويومَ يُعتمد وحدَه.
         *
         * باسمٍ واحد (`INVOICE_SEND_TEMPLATE`) لا يختلف بالمتجر، وبلا شرط RIBBON:
         * زرٌّ يضغطه التاجر لا دورةٌ تُطلق نفسَها. ومتغيّراتُه تُبنى وقتَ الإرسال
         * (`invoiceSendVariables`) — والخريطةُ وصفٌ يُقرأ لا مصدر.
         */
        foreach (WhatsAppEvent::MANUAL as $event) {
            $approved = array_keys(array_filter((array) ($templates[WhatsAppEvent::INVOICE_SEND_TEMPLATE] ?? []), fn ($status) => $status === self::APPROVED));

            if ($approved === []) {
                continue;
            }

            WhatsAppTemplateMapping::firstOrCreate(
                ['scope_type' => $scope, 'business_id' => $businessId, 'event_type' => $event],
                [
                    'template_name' => WhatsAppEvent::INVOICE_SEND_TEMPLATE,
                    'language_code' => in_array($preferred, $approved, true) || in_array('*', $approved, true) ? $preferred : (string) $approved[0],
                    'enabled' => true,
                    'variable_mapping' => ['1' => 'business_name', '2' => 'invoice_number', '3' => 'invoice_link'],
                ],
            );
        }

        foreach (WhatsAppEvent::ON_APPROVAL as $event) {
            if ($businessId !== null && ! WhatsAppEvent::allowedForBusiness($businessId, $event)) {
                continue;
            }

            $name = $businessId !== null
                ? WhatsAppEvent::templateNameForBusiness($businessId, $event)
                : WhatsAppEvent::DEFAULT_TEMPLATES[$event];
            $approved = array_keys(array_filter((array) ($templates[$name] ?? []), fn ($status) => $status === self::APPROVED));

            if ($approved === []) {
                continue;
            }

            $language = in_array($preferred, $approved, true) || in_array('*', $approved, true)
                ? $preferred
                : (string) $approved[0];

            WhatsAppTemplateMapping::firstOrCreate(
                ['scope_type' => $scope, 'business_id' => $businessId, 'event_type' => $event],
                [
                    'template_name' => $name,
                    'language_code' => $language,
                    'enabled' => true,
                    'variable_mapping' => ['1' => 'business_name', '2' => 'invoice_number', '3' => 'amount'],
                ],
            );
        }
    }
}
