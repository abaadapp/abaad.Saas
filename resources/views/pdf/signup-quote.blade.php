{{--
    عرضُ اشتراكٍ مبدئيّ — وثيقةٌ تصدر قبل أن توجد شركةُ العميل.

    تُرسم من لقطتها الثابتة (`$snap`) لا من الكتالوج اليوم: تغيّرُ اسم باقةٍ أو سعرِ إضافةٍ لا يمسّ ورقةً صدرت.
    وهي ليست فاتورةً ضريبيّة ولا فاتورةً أصلًا — لا تُسمّى بذلك ولا تُحسب فيها ضريبةٌ لم تُضبط نسبتُها.
    لا ملاحظاتٍ داخليّةً فيها ولا كلمةَ مرورٍ ولا رمزَ ربط: ما ليس في اللقطة لا يصل إلى الورقة.
--}}
@extends('pdf.layout')

@php
    $money = fn ($v) => number_format((float) $v, 3) . ' ' . __('ر.ع');
    $q = $snap['quote'];
    $c = $snap['customer'];
    $p = $snap['provider'];
    $paid = $doc->request?->payment_status === 'paid';

    $business = [
        'name' => $p['trade_name'] ?: ($p['legal_name'] ?: $snap['platform']['app_name']),
        'phone' => $p['phone'], 'email' => $p['email'], 'address' => $p['address'], 'logo' => $snap['platform']['logo'] ?? null,
    ];
@endphp

@section('title', __('عرض اشتراك مبدئي'))

@section('meta')
    <div>{{ __('رقم المستند') }}: <strong dir="ltr">{{ $doc->number }}</strong>@if ($snap['revision'] > 1) <span class="muted small">— {{ __('المراجعة') }} {{ $snap['revision'] }}</span>@endif</div>
    <div><span class="k">{{ __('تاريخ الإصدار') }}:</span> <span dir="ltr">{{ $snap['issued_at'] }}</span></div>
    <div><span class="k">{{ __('صالح حتى') }}:</span> <span dir="ltr">{{ $snap['valid_until'] }}</span></div>
    <div style="margin-top:4pt"><span class="pill {{ $paid ? 'income' : 'expense' }} b">{{ $paid ? __('مدفوع') : __('بانتظار السداد') }}</span></div>
@endsection

@section('body')
    <table class="grid" style="margin-bottom:12pt">
        <tr>
            <td style="width:50%; border-bottom:none; vertical-align:top">
                <div class="faint small">{{ __('المُصدِر') }}</div>
                <div class="b">{{ $p['legal_name'] ?: $snap['platform']['app_name'] }}</div>
                @if ($p['trade_name'])<div class="muted small">{{ __('الاسم التجاري') }}: {{ $p['trade_name'] }}</div>@endif
                @if ($p['cr'])<div class="muted small">{{ __('السجل التجاري') }}: <span dir="ltr">{{ $p['cr'] }}</span></div>@endif
                @if ($p['address'])<div class="muted small">{{ $p['address'] }}</div>@endif
            </td>
            <td style="border-bottom:none; vertical-align:top">
                <div class="faint small">{{ __('العميل') }}</div>
                <div class="b">{{ $c['company'] }}</div>
                @if ($c['owner'])<div class="muted small">{{ $c['owner'] }}</div>@endif
                @if ($c['phone'])<div class="muted small">{{ __('هاتف') }}: <span dir="ltr">{{ $c['phone'] }}</span></div>@endif
                @if ($c['email'])<div class="muted small" dir="ltr">{{ $c['email'] }}</div>@endif
            </td>
        </tr>
    </table>

    <table class="grid" style="margin-bottom:10pt">
        <tr>
            <td><span class="faint small">{{ __('الباقة') }}</span> <strong>{{ $q['plan']['name'] ?? '—' }}</strong>@if ($snap['custom']) <span class="muted small">({{ __('اشتراك مخصّص') }})</span>@endif</td>
            <td><span class="faint small">{{ __('دورة الاشتراك') }}</span> <strong>{{ \App\Support\Addons\Catalog::cycleLabel($q['cycle']) }}</strong></td>
        </tr>
    </table>

    <table class="grid">
        <thead>
            <tr>
                <th>{{ __('البند') }}</th>
                <th class="amt" style="width:10%">{{ __('الكمية') }}</th>
                <th class="amt" style="width:20%">{{ __('سعر الوحدة') }}</th>
                <th class="amt" style="width:22%">{{ __('الإجمالي') }}</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($q['lines'] as $line)
                <tr>
                    <td>{{ $line['name'] }}</td>
                    <td class="amt">{{ $line['quantity'] }}</td>
                    <td class="amt">{{ $money($line['unit']) }}</td>
                    <td class="amt">{{ $money($line['total']) }}</td>
                </tr>
            @endforeach
        </tbody>
        <tfoot>
            @if ($q['discount']['amount'] > 0 || $q['tax']['applicable'])
                <tr><td colspan="3">{{ __('المجموع') }}</td><td class="amt">{{ $money($q['subtotal']) }}</td></tr>
            @endif
            @if ($q['tax']['applicable'])
                <tr><td colspan="3">{{ __('الضريبة') }} ({{ $q['tax']['rate'] }}%)</td><td class="amt">{{ $money($q['tax']['amount']) }}</td></tr>
            @endif
            <tr><td colspan="3"><strong>{{ __('الإجمالي المستحق') }}</strong></td><td class="amt"><strong>{{ $money($q['total']) }}</strong></td></tr>
            <tr><td colspan="3">{{ __('سعر التجديد الدوري') }}</td><td class="amt">{{ $money($q['renewal']) }}</td></tr>
        </tfoot>
    </table>

    @if (count($q['limits']))
        <div class="faint small" style="margin-top:10pt">{{ __('الحدود') }}</div>
        <table class="grid">
            <tr>
                @foreach ($q['limits'] as $l)
                    <td>{{ $l['label'] }}: <strong>{{ $l['unlimited'] ? __('غير محدود') : $l['value'] }}</strong></td>
                @endforeach
            </tr>
        </table>
    @endif

    @if (count($q['features']))
        <div class="faint small" style="margin-top:10pt">{{ __('المزايا والخدمات المشمولة') }}</div>
        <div>
            @foreach ($q['features'] as $f)
                <span class="pill b" style="margin:1pt">{{ $f['label'] }}</span>
            @endforeach
        </div>
    @endif

    @if (! empty($snap['notes']))
        <div class="faint small" style="margin-top:10pt">{{ __('ملاحظات الاتفاق') }}</div>
        <div style="white-space:pre-line">{{ $snap['notes'] }}</div>
    @endif

    @if (! empty($snap['platform']['payment_methods']))
        <div class="faint small" style="margin-top:10pt">{{ __('طرق الدفع المعتمدة') }}</div>
        <div style="white-space:pre-line">{{ $snap['platform']['payment_methods'] }}</div>
    @endif
@endsection

@section('foot')
    {{ __('هذا عرض اشتراكٍ مبدئيّ صادرٌ عن أبعاد، وليس فاتورةً ضريبية. تصدر الفاتورة الرسمية عند اعتماد الاشتراك.') }}
@endsection
