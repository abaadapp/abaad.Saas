{{--
    عرضُ سعر — ما يُعرض على الجهة قبل أن يصير فاتورة.

    ═══ ولا مال ═══

    ورقةٌ تقول «هذا ما نبيعكم به، إلى هذا التاريخ». لا رمزَ تحقّقٍ ضريبيًّا
    ولا حالةَ سداد: ذاك للفاتورة التي تُكتب منه حين يُقبل (`Quotations::convert`).

    وصلاحيتُه في سطور التعريف لا في الملاحظات: عرضٌ يُقرأ بعد شهرين يجب أن
    يقول بنفسه إنّه انتهى، لا أن يُفهم من سطرٍ في آخره.

    وشروطُه لوحةٌ مستقلّة عن ملاحظاته: الشروطُ ما يلتزم به الطرفان (مدّةُ
    التوريد، وطريقةُ الدفع)، والملاحظةُ ما يُقال للجهة.
--}}
@extends('documents.v1.layout')

@php
    $show = fn (string $k, bool $default = true) => (bool) ($tpl[$k] ?? $default);
    $headerNote = trim((string) ($tpl['header'] ?? ''));
    $vatNumber = $show('show_vat_no') ? ($vatNumber ?? '') : '';
    $issuerCap = 'المُصدِر';
@endphp

@section('type', 'عرض سعر')
@section('number', $doc['number'])

@section('parties')
    @include('documents.v1.partials.parties', ['parties' => $doc['parties']])
@endsection

@php
    $metaCells = array_merge([['label' => 'رقم العرض', 'value' => $doc['number']]], $doc['meta'] ?? []);
@endphp

@section('figure')
    @include('documents.v1.partials.figure', [
        'label' => 'إجمالي العرض',
        'value' => collect($doc['totals'])->firstWhere('grand', true)['value'] ?? '',
        'status' => $doc['status'] ?? '',
    ])
@endsection

@section('body')
    @include('documents.v1.partials.items', [
        'items' => $doc['items'],
        'showPrices' => true,
        'itemsLabel' => 'البيان',
    ])

    @include('documents.v1.partials.totals', ['totals' => $doc['totals']])

    @include('documents.v1.partials.close', [
        'panels' => [
            ['cap' => 'الشروط والأحكام', 'text' => $doc['terms'] ?? ''],
            $show('show_notes') ? ['cap' => 'ملاحظات', 'text' => $doc['notes']] : [],
        ],
    ])

    @if ($show('show_signature'))
        <table class="sign sm">
            <tr>
                <td class="space" colspan="3"></td>
            </tr>
            <tr>
                <td class="box">{{ __('عن المُصدِر') }}</td>
                <td class="gap"></td>
                <td class="box">{{ __('موافقة العميل — الاسم والتوقيع والتاريخ') }}</td>
            </tr>
        </table>
    @endif
@endsection

@if (trim((string) ($tpl['footer'] ?? '')) !== '')
    @section('foot')
        @foreach (preg_split('/\r\n|\r|\n/', $tpl['footer']) as $l)
            <div>{{ $l }}</div>
        @endforeach
    @endsection
@endif
