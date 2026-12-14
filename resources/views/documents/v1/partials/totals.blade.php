{{--
    المجاميعُ — أسطرٌ تتبع الجدول بأعمدته، لا لوحةٌ بجانبه.

    ═══ ولمَ ذهبت اللوحة ═══

    كانت بطاقةً مؤطَّرةً ثمّ لوحةً بأرضيّةٍ فاتحة، والإجماليُّ فيها كتلةً
    داكنةً ثمّ سطرًا بخطّ. وفي المرجع المعتمد ليست شيئًا من ذلك: سطران
    يقعان تحت الجدول مباشرة، بأعمدةٍ تحاذي أعمدتَه — المبلغُ تحت
    «المجموع»، والتسميةُ تحت «السعر». فتُقرأ امتدادًا للجدول.

    ولا خطَّ فوق الإجمالي ولا أرضيّةَ تحته: الخطُّ الأخيرُ من الجدول يفصل
    المجاميعَ عمّا قبلها، ووزنُ الحبر يقول أيُّ السطور أهمّ. وهو ما تعنيه
    المواصفة: «Typography + spacing + alignment».

    ═══ والأعمدةُ مكتوبةٌ لتُحاذي جدولَ الأصناف ═══

    جدولان مستقلّان لا يتّفقان على عرضٍ إلّا إن صُرّح لهما به. و٢٤٪ للمبلغ
    و١٨٪ للسعر هي نفسُها المكتوبة في `partials/items` — فلو تغيّرت هناك
    تُغيَّر هنا، ولا ثالثَ يحملها.

    المتغيّر: `$totals` قائمةُ `['label' => مفتاحٌ عربيّ, 'value', 'grand'?, 'due'?, 'hint'?]`.
--}}
@php
    $rows = array_values(array_filter($totals ?? [], fn ($r) => filled($r['value'] ?? null)));
    /*
     * ووُسِّعت التسميةُ لسلّم تسويةِ فاتورةٍ تلاها مستند (`wide`): تسمياتُه أطول («رصيد العميل الدائن الكلّي — حتى تاريخ الطباعة»)،
     * فلا تلتفّ في عمودٍ ضيّق ولا تنقسم التواريخُ بين سطرين، ويبقى السلّم تحت الجدول في الصفحة الأولى. وتسميتاه (العربيّة والإنجليزيّة) في سطرٍ واحد
     * بدل سطرين — بالمقاس نفسِه — ليتّسع رمزُ التحقّق في الصفحة نفسِها للفاتورة القصيرة. وبغيره الأعمدةُ كما كانت حرفًا.
     */
    $w = ($wide ?? false) ? [6, 66, 28] : [58, 18, 24];
    $nowrap = ($wide ?? false) ? ' style="white-space:nowrap"' : '';
@endphp

@if (count($rows) > 0)
    <table class="totals">
        @foreach ($rows as $row)
            @php([$first, $second] = \App\Support\Paper::pair($row['label']))
            <tr class="{{ ($row['grand'] ?? false) ? 'grand' : '' }}">
                <td style="width:{{ $w[0] }}%"></td>
                <td style="width:{{ $w[1] }}%" class="lblcell">
                    <span class="lbl">{{ $first }}</span>{!! ($wide ?? false) && $second !== '' ? ' <span class="lbl2">'.e($second).'</span>' : '' !!}@if (filled($row['hint'] ?? null))&nbsp;<span class="lbl2 ltr"{!! $nowrap !!}>{{ ($wide ?? false) ? str_replace(' ', "\u{00A0}", (string) $row['hint']) : $row['hint'] }}</span>{!! filled($row['hint_date'] ?? null) ? ' <span class="lbl2" dir="ltr" style="white-space:nowrap">'.e($row['hint_date']).'</span>' : '' !!}@endif
                    @if ($second !== '' && ! ($wide ?? false))
                        <br><span class="lbl2">{{ $second }}</span>
                    @endif
                </td>
                {{-- والمبلغُ معزول: انظر `partials/items` --}}
                <td style="width:{{ $w[2] }}%" class="amt"><span dir="ltr">{{ $row['value'] }}</span></td>
            </tr>
        @endforeach
    </table>
@endif
