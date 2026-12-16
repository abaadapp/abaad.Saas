{{--
    ورقةُ أبعاد — الوثيقةُ المبدئيّةُ والفاتورةُ الرسميّةُ لاشتراك الشركة.

    ═══ ولمَ قالبٌ خاصٌّ ولا نسخةٌ من فاتورة العميل ═══

    تُرسَم بالهيكل نفسِه (`documents.v1.layout`) والجزئيّاتِ نفسِها، فتخرج بهيئة فاتورة التاجر حرفًا — لكنّ
    مدخلاتِها غيرُ مدخلات `customer-invoice`: لا صفَّ `CustomerInvoice` ولا لقطةَ متجرٍ ولا حقولَ جهة. أبعادُ
    بائعٌ لا متجرَ له، وما تعرضه من لقطة وثيقتها لا من الكتالوج اليوم. فكلُّ ما هنا يُقرأ من مصفوفاتٍ
    تبنيها `Support\Platform\PlatformPaper`، ولا يُحسب في القالب شيء.
--}}
@extends('documents.v1.layout')

@php
    $issuerCap = 'البائع';
    $cols = 3 + ($showDiscount ? 1 : 0) + ($showTax ? 1 : 0);
@endphp

{{-- العنوانُ قصيرٌ عمدًا: عمودُه في الهيكل المشترك بعرض «فاتورة ضريبية / Tax Invoice»، والأطولُ يركب ما بجانبه --}}
@section('type', $final ? 'فاتورة' : 'فاتورة مبدئية')
@section('number', $doc['number'])

@section('parties')
    @include('documents.v1.partials.parties', ['parties' => [['cap' => 'العميل', 'lines' => $partyLines]]])
@endsection

@section('figure')
    @include('documents.v1.partials.figure', ['label' => $figureLabel, 'value' => $figureValue, 'status' => $statusLabel])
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
                <th style="width:13%" class="num">{!! $h('الكمية') !!}</th>
                <th style="width:16%" class="amt">{!! $h('سعر الوحدة') !!}</th>
                @if ($showDiscount)<th style="width:13%" class="amt">{!! $h('الخصم') !!}</th>@endif
                @if ($showTax)<th style="width:13%" class="amt">{!! $h('الضريبة') !!}</th>@endif
                <th style="width:19%" class="amt">{!! $h('المبلغ') !!}</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($rows as $row)
                <tr>
                    <td class="bidi item"><div class="bidi" dir="{{ \App\Support\Paper::dirOf($row['name']) }}">{{ $row['name'] }}</div></td>
                    <td class="num">{{ $row['quantity'] }}</td>
                    <td class="amt"><span dir="ltr">{{ $amount($row['unit']) }}</span></td>
                    @if ($showDiscount)<td class="amt"><span dir="ltr">{{ $amount($row['discount']) }}</span></td>@endif
                    @if ($showTax)<td class="amt"><span dir="ltr">{{ $amount($row['tax']) }}</span></td>@endif
                    <td class="amt"><span dir="ltr">{{ $amount($row['total']) }}</span></td>
                </tr>
            @empty
                <tr><td class="empty" colspan="{{ $cols }}">{{ __('لا بنود في هذا المستند') }}</td></tr>
            @endforelse
        </tbody>
    </table>

    @include('documents.v1.partials.totals', ['totals' => $totals])

    @include('documents.v1.partials.close', ['panels' => $panels, 'paperUrl' => $paperUrl ?? ''])

    {{--
        تذييلُ فاتورة المنصّة يجري مع المحتوى ولا يُثبَّت أسفلَ الصفحة (`@section('foot')`): المحرّكُ ينقل الخاتمةَ
        المثبَّتة إلى صفحةٍ جديدةٍ إن لم يتّسع لها ما بقي، ففاتورةٌ ببندٍ واحدٍ كانت تخرج صفحتين ثانيتُهما سطرُ
        التذييل وحدَه. وهوامشُه مضغوطةٌ هنا لأنّ المحرّكَ يحجز نحو 6.5mm لكتلة الاسم المخفيّة في الطباعة —
        فإن لم يبقَ ذلك القدرُ فتح صفحةً فارغة. والمحرّكُ المشتركُ وفواتيرُ التجّار لا تُمسّ.
    --}}
    @if (trim((string) ($footerNote ?? '')) !== '')
        <div class="foot" style="margin-top: 0; padding-top: 0.5mm; line-height: 1.1; font-size: 7.5pt">{{ $footerNote }}</div>
    @endif
@endsection
