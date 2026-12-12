{{--
    فاتورةُ العميل — الورقةُ التي تُرسَل إلى شركةٍ أو وزارة.

    ═══ وهي ليست فاتورةَ البيع بشكلٍ آخر ═══

    فاتورةُ البيع إيصالُ بيعةٍ تمّت عند الصندوق. وهذه **مطالبةٌ بمبلغ**:
    تُرسَل، ويُبنى عليها جدولُ صرفٍ في جهةٍ أخرى، وتُلاحَق حتى تُسدَّد.

    فما يميّزها ثلاثة، ولكلٍّ سببُه:

    • **الاستحقاقُ والشروط** — «صافي ٣٠» ليست زينة: هي ما يحتجّ به من
      يطالب، وما يبني عليه المحاسبُ في الجهة موعدَ الصرف. وورقةٌ تحمل
      تاريخَ استحقاقٍ بلا شرطٍ يفسّره تُقرأ تاريخًا اختاره كاتبُها.

    • **حقولُ الجهة** — رقمُ أمر الشراء ومركزُ التكلفة والقسم. بلا رقم أمر
      الشراء تُردّ الفاتورةُ من قسم الحسابات بلا أن تُقرأ أصلًا.

    • **تعليماتُ السداد** — من لا يعرف إلى أين يحوّل يؤجّل، وهذا وحده
      يؤخّر التحصيل أسابيع.

    ═══ ولا عنوانَ مبنًى فيها ═══

    شرطُ صاحب النظام. والعنوانُ يُمنع من مصدره لا بمقبضٍ هنا: هذه الورقةُ
    وحدها تُرسَم بـ`InvoiceBranding::paper` التي **لا مفتاحَ `address`
    فيها أصلًا**. ومقبضٌ يُخفي حقلًا موجودًا يُنسى فيُشعَل، وحقلٌ لا
    يُرسَل لا يُطبع أبدًا. ويحرسه `TheInvoiceCarriesTheShopsIdentityTest`.
--}}
@extends('documents.v1.layout')

@php
    /*
     * والصيغةُ من `Support\Money` لا من هنا.
     *
     * `$amount` رقمٌ بلا رمز — لخلايا الجدول، إذ يتكرّر الرمزُ فيها عشرين
     * مرّةً بلا فائدة. و`$money` رقمٌ برمزه — للإجمالي وللباقي وحدهما،
     * وهما ما تقع عليه العين.
     */
    $amount = fn ($v) => \App\Support\Money::amount((float) $v, $currency);
    $money = fn ($v) => \App\Support\Money::format((float) $v, $currency);
    $vat = trim((string) ($vatNumber ?? ''));
    /* والمتجرُ هو البائع على هذه الورقة — انظر §٨ في المواصفة */
    $issuerCap = 'البائع';

    /*
        وحقولُ الجهة تُرشَّح قبل أن تُرسم.

        صفٌّ يُكتب بحقلين يُخرج خانةً فارغةً حين يُملأ أحدُهما، وصفًّا خاويًا
        حين لا يُملأ أيٌّ منهما. وورقةٌ فيها خاناتٌ خاوية تُقرأ نموذجًا لم
        يُكمَل. والشُّرَطُ «—» مكان الفارغ أسوأ: تقول للجهة إنّ للورقة قسمًا
        لم يُذكر — ولا قسمَ لها أصلًا.
    */
    $orgFields = array_values(array_filter([
        ['label' => 'رقم أمر الشراء (PO)', 'value' => $invoice->po_number],
        ['label' => 'رقم العقد', 'value' => $invoice->contract_number],
        ['label' => 'رقم المرجع', 'value' => $invoice->external_reference],
        ['label' => 'القسم / الإدارة', 'value' => $invoice->department],
        ['label' => 'مركز التكلفة', 'value' => $invoice->cost_center],
        ['label' => 'موجه إلى / عناية', 'value' => $invoice->attention_to],
    ], fn ($f) => filled($f['value'])));

    $terms = $invoice->payment_terms_days === null ? null
        : ((int) $invoice->payment_terms_days === 0
            ? __('مستحق فورًا')
            : __('صافي :n يومًا', ['n' => (int) $invoice->payment_terms_days]));

    $totals = [['label' => 'المجموع الفرعي', 'value' => $amount($invoice->subtotal)]];

    /*
        وخصمُ النقاط سطرٌ مستقلّ بعددها وقيمتها، و«الخصم» فوقه ما سواه —
        فمجموعُ السطرين خصمُ الورقة كلُّه، ولا يُعدّ أحدُهما مرّتين.
    */
    $ownDiscount = round((float) $invoice->discount_total - (float) $invoice->loyalty_discount, 3);

    if ($ownDiscount > 0) {
        $totals[] = ['label' => 'الخصم', 'value' => '− '.$amount($ownDiscount)];
    }

    if ((float) $invoice->loyalty_discount > 0) {
        $totals[] = [
            'label' => 'خصم نقاط الولاء',
            'value' => '− '.$amount($invoice->loyalty_discount),
            'hint' => (int) $invoice->loyalty_points.' '.__('نقطة'),
        ];
    }

    if ((float) $invoice->tax_total > 0) {
        $totals[] = ['label' => 'ضريبة القيمة المضافة', 'value' => $amount($invoice->tax_total)];
    }

    $totals[] = ['label' => 'الإجمالي', 'value' => $money($invoice->total), 'grand' => true];
    /*
     * وفاتورةٌ أُلغي طلبُها أو سُمّي عن طلبها خصمٌ: ما تلاها يُعرض بأرقام مستنداته — الفاتورةُ نفسُها كما صدرت لا تُمسّ
     * (`InvoiceAfterDocuments`). وما سواها ورقةُ main حرفًا.
     */
    $after = $invoice->status === \App\Models\CustomerInvoice::DRAFT ? null : \App\Support\InvoiceAfterDocuments::for($invoice);
    if ($after !== null) {
        // «المجموع الفرعي» ثم «الإجمالي» بقيمةٍ واحدة (بلا خصمٍ ولا ضريبةٍ ولا رسوم): السطرُ الأوّل تكرارٌ يُسقَط ليبقى السلّمُ كلُّه في الصفحة الأولى
        if (count($totals) === 2 && ($totals[0]['label'] ?? '') === 'المجموع الفرعي') {
            array_shift($totals);
        }
        $totals[] = ['label' => 'إشعارات دائنة', 'hint' => collect($after['notes'])->pluck('number')->implode('، '), 'value' => '− '.$amount($after['credited'])];
        $totals[] = ['label' => 'صافي الفاتورة بعد الإشعارات', 'value' => $money($after['net']), 'grand' => true];
        $totals[] = ['label' => 'المسدَّد', 'value' => $amount($after['paid'])];
        $totals[] = ['label' => 'المردود نقدًا للعميل', 'value' => $amount($after['refunded'])];
        $totals[] = ['label' => 'الباقي على العميل', 'value' => $money($after['outstanding']), 'due' => $after['outstanding'] > 0];
        if ($after['customer_credit'] > 0) {
            $totals[] = ['label' => 'رصيد دائن نشأ عن هذه الفاتورة', 'value' => $money($after['customer_credit']), 'due' => true];
        }
        // وأرصدةُ العميل الكلّية تتغيّر مع الزمن — تُطبع «حتى تاريخ الطباعة» ولا تُقرأ حالَ يوم الفاتورة
        if ($after['customer_credit_total'] > 0) {
            $totals[] = ['label' => 'رصيد العميل الدائن الكلّي', 'hint' => __('حتى تاريخ الطباعة'), 'hint_date' => $after['as_of'], 'value' => $money($after['customer_credit_total'])];
        }
        if ($after['owed_elsewhere'] > 0) {
            $totals[] = ['label' => 'المستحق على العميل في غير هذه الفاتورة', 'hint' => __('حتى تاريخ الطباعة'), 'hint_date' => $after['as_of'], 'value' => $money($after['owed_elsewhere'])];
        }
    }
    /*
     * وما صُحّحت به بعد صدورها يُطبع بين إجماليّها وما سُدِّد، بأرقام مستنداته.
     * الفاتورةُ نفسُها كما صدرت، و«الباقي» يقرأ الإشعارات (`outstanding()`) —
     * فورقةٌ بلا هذين السطرين تقول «50 − 50 = 5».
     *
     * وحين تُعرض مستنداتُ التصحيح وحدها (`CustomerInvoiceEdits::correctionsShown`): والسياسةُ مطفأة
     * وليس على الفاتورة أثرُ تصحيح، الورقةُ ورقةُ main حرفًا — والإشعارُ اليدويُّ لا يُطبع هنا.
     */
    if ($after === null && $invoice->status !== \App\Models\CustomerInvoice::DRAFT && \App\Support\CustomerInvoiceEdits::correctionsShown($invoice)) {
        $debits = $invoice->debitNotes()->orderBy('id')->get(['number', 'amount']);
        $credits = $invoice->creditNotes()->orderBy('id')->get(['number', 'amount']);
        if ($debits->isNotEmpty()) {
            $totals[] = ['label' => 'إشعارات مدينة', 'hint' => $debits->pluck('number')->implode('، '), 'value' => '+ '.$amount($debits->sum('amount'))];
        }
        if ($credits->isNotEmpty()) {
            $totals[] = ['label' => 'إشعارات دائنة', 'hint' => $credits->pluck('number')->implode('، '), 'value' => '− '.$amount($credits->sum('amount'))];
        }
    }
    if ($after === null) {
        $totals[] = ['label' => 'المسدَّد', 'value' => $amount($paid)];
        $totals[] = ['label' => 'الباقي', 'value' => $money($outstanding), 'due' => true];
    }

    /*
        وهذه الورقةُ تُرسَم من الصفّ لا من `DocumentPaper` كأخواتها.

        فيُبنى لها `$doc` بما تقرؤه الجزئيّاتُ المشتركة: الخَتمُ يقرأ
        `status` والتذييلُ يقرأ `number`. وبدونه تخرج فاتورةٌ ملغاةٌ بلا
        شيءٍ عليها يقول ذلك — والإلغاءُ أهمُّ ما يُقرأ على مطالبةٍ بمبلغ.

        و«صادرة» لا تُختم: هي الحالُ الطبيعيّ لكلّ فاتورةٍ في يد جهةٍ
        تُطالَب، وختمُها على كلّ ورقةٍ ضجيجٌ لا خبر.
    */
    $doc = [
        'number' => $invoice->number ?: __('مسودة'),
        'status' => $invoice->status === \App\Models\CustomerInvoice::ISSUED ? '' : (string) $invoice->status,
    ];
    // وحالُها بعد ما تلاها (ملغاة / ملغاة جزئيًّا) تُختم؛ و«صادرة» لا تُختم كما كانت
    if (($afterState = \App\Support\InvoiceAfterDocuments::for($invoice)) !== null && $afterState['state'] !== \App\Support\InvoiceAfterDocuments::ISSUED) {
        $doc['status'] = __($afterState['state']);
    }
@endphp

@section('type', $invoice->tax_total > 0 && $vat !== '' ? 'فاتورة ضريبية' : 'فاتورة')
{{-- ورقمٌ لم يُقطع بعدُ يُقال «مسودّة» — لا سطرٌ ينتهي عند فراغ --}}
@section('number', $invoice->number ?: __('مسودة'))

@section('parties')
    @include('documents.v1.partials.parties', ['parties' => [[
        'cap' => 'العميل',
        'lines' => array_values(array_filter([
            $invoice->customer_name ?: null,
            filled($invoice->customer_tax_number) ? __('الرقم الضريبي').': '.$invoice->customer_tax_number : null,
            filled($invoice->customer_cr) ? __('السجل التجاري').': '.$invoice->customer_cr : null,
        ])),
    ]]])
@endsection

@php
    $metaCells = array_merge(
        [['label' => 'رقم الفاتورة', 'value' => $invoice->number ?: __('مسودة')]],
        [['label' => 'تاريخ الإصدار', 'value' => optional($invoice->issued_at)->format('Y-m-d')]],
        $invoice->due_at ? [['label' => 'تاريخ الاستحقاق', 'value' => $invoice->due_at->format('Y-m-d')]] : [],
        $terms !== null ? [['label' => 'شروط الدفع', 'value' => $terms]] : [],
        $orgFields,
    );
@endphp

@section('figure')
    {{-- وما يُبحث عنه في مطالبةٍ بمبلغ: كم بقي — انظر §٧ في المواصفة --}}
    @include('documents.v1.partials.figure', [
        // وفاتورةٌ تلاها إلغاءٌ أو خصمٌ: الرقمُ الكبير إجماليُّها كما صدرت (الورقة الأصل لا تُمسّ) وحالُها بجانبه؛ والصافي في سلّم التسوية
        'label' => $after !== null ? 'الإجمالي' : ((float) $outstanding > 0 ? 'الرصيد المستحق' : 'الإجمالي'),
        'value' => $after !== null ? $money($invoice->total) : ((float) $outstanding > 0 ? $money($outstanding) : $money($invoice->total)),
        'status' => $doc['status'],
    ])
@endsection

@section('body')
    @php($h = function (string $k) {
        [$a, $b] = \App\Support\Paper::pair($k);

        return '<span class="lbl">'.e($a).'</span>'.($b !== '' ? '<br><span class="lbl2">'.e($b).'</span>' : '');
    })
    <table class="items">
        <thead>
            <tr>
                <th>{!! $h('البيان') !!}</th>
                <th style="width:11%" class="num">{!! $h('الكمية') !!}</th>
                <th style="width:17%" class="amt">{!! $h('سعر الوحدة') !!}</th>
                <th style="width:15%" class="amt">{!! $h('الضريبة') !!}</th>
                <th style="width:21%" class="amt">{!! $h('المبلغ') !!}</th>
            </tr>
        </thead>
        <tbody>
            {{--
                والبنودُ مرتّبةً: الصنفُ، ثمّ ما يميّزه، ثمّ إضافاتُه المدفوعةُ تحته
                بمالها — والاسمُ بلغة الورقة من لقطته (`InvoiceLineDetails::rows`).
                والفاتورةُ القديمةُ بلا تفاصيل تُرسم كما كانت سطرًا سطرًا.
            --}}
            @forelse (\App\Support\InvoiceLineDetails::rows($invoice->items) as $row)
                @php($item = $row['item'])
                {{-- ولا زِبرةَ: شعرةٌ فاصلةٌ تكفي — انظر `partials/items` --}}
                <tr @if ($row['child']) class="sub" data-line="addon" @endif>
                    {{-- والبيانُ يحمل اتّجاهَه: بندٌ إنجليزيٌّ في فاتورةٍ عربيّة لا تنقلب نقطتُه --}}
                    {{-- والخليّةُ باتّجاه الورقة والبيانُ وحده باتّجاهه: mpdf يُلبس ما تحت الخليّة اتّجاهَها، فتنقلب تفاصيلُ البند --}}
                    <td class="bidi item"><div class="bidi" dir="{{ \App\Support\Paper::dirOf($row['label']) }}">@if ($row['child'])+ @endif{{ $row['label'] }}</div>
                        @foreach ($row['subs'] as $sub)
                            {{-- التسميةُ باتّجاه الورقة، والقيمةُ معزولةٌ باتّجاهها هي — فلا تنقلب «Product note: قبل العاشرة» --}}
                            <div class="detail" data-detail dir="{{ \App\Support\Paper::rtl() ? 'rtl' : 'ltr' }}">{{ $sub['label'] }}: <span dir="{{ \App\Support\Paper::dirOf($sub['text']) }}">{{ $sub['text'] }}</span></div>
                        @endforeach
                        @foreach ($row['included'] as $inc)
                            <div class="detail" data-detail="included">+ <span dir="{{ \App\Support\Paper::dirOf($inc['name']) }}">{{ $inc['name'] }}</span> × <span dir="ltr">{{ $inc['qty'] }}</span> — {{ __('ضمن السعر') }}</div>
                        @endforeach
                    </td>
                    <td class="num">{{ rtrim(rtrim(number_format((float) $item->quantity, 3, '.', ''), '0'), '.') }}</td>
                    {{-- والمبالغُ معزولةٌ عن اتّجاه السطر: انظر `partials/items` --}}
                    <td class="amt"><span dir="ltr">{{ $amount($item->unit_price) }}</span></td>
                    <td class="amt"><span dir="ltr">{{ $amount($item->tax_amount) }}</span></td>
                    <td class="amt"><span dir="ltr">{{ $amount($item->line_total) }}</span></td>
                </tr>
            @empty
                <tr><td class="empty" colspan="5">{{ __('لا بنود على هذه الفاتورة') }}</td></tr>
            @endforelse
        </tbody>
    </table>

    {{--
        وملاحظةُ العميل تُطبع إن أرادها صاحبُ المحلّ — من «قوالب الأوراق».
        ولا تُخلط بالملاحظات الداخليّة: تلك عمودٌ آخر لا يبلغ ورقةَ العميل
        بحال، ولا مفتاحَ يُظهرها.

        وتعليماتُ السداد كتلةٌ ثانيةٌ في العمود نفسِه: هي ما يُقرأ مقابل
        المبلغ المطلوب — «ادفع هذا، إلى هنا» — فمكانُها بإزائه لا أسفلَه.
    --}}
    @includeWhen($after !== null, 'documents.v1.partials.after-documents', ['after' => $after, 'amount' => $amount, 'h' => $h])@include('documents.v1.partials.totals', ['totals' => $totals, 'wide' => $after !== null])

    @include('documents.v1.partials.close', [
        'panels' => [
            ($invoice->notes && ($showNotes ?? true)) ? ['cap' => 'ملاحظات', 'text' => $invoice->notes] : [],
            $bank ? [
                'cap' => 'تعليمات السداد',
                'rows' => [
                    $bank->bank_name ? ['label' => __('البنك'), 'value' => $bank->bank_name] : [],
                    $bank->account_name ? ['label' => __('اسم الحساب'), 'value' => $bank->account_name] : [],
                    $bank->iban ? ['label' => __('الآيبان'), 'value' => $bank->iban, 'ltr' => true] : [],
                ],
            ] : [],
        ],
        'paperUrl' => $paperUrl ?? '',
        /* وهذه وحدها تفتح صفحةَ تحقّقٍ لا نسخةً كاملة — انظر `public/verify` */
        'verify' => true,
    ])
@endsection

@if (trim((string) ($footerNote ?? '')) !== '')
    @section('foot')
        {{ $footerNote }}
    @endsection
@endif
