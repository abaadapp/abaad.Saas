{{--
    فاتورة اشتراكٍ في أبعاد — ورقةُ المنصّة لا ورقةُ المحلّ.

    كانت تُطبع بقالب فاتورة المبيعات نفسه: قالبٌ يقرأ `$order` — أصنافًا
    وفرعًا وزبونًا وطريقة دفع — والمتحكّم يمرّر `$invoice`. فكلّ ضغطةٍ على
    «عرض» أو «تحميل» في شاشة الفواتير كانت ٥٠٠، لا رسالةَ تقول لماذا.

    وهي تقول ما تقوله هذه الورقة فعلًا: أبعاد بائعة، والمحلّ مشترٍ، وسطرٌ
    واحد هو الباقة — إلّا فاتورةَ طلب التسجيل: تُفصَّل ببنود وثيقتها المعتمدة. ولا تُسمّى «فاتورة ضريبية» ولا تُحسب فيها ضريبةٌ لم
    تُخزَّن: الرقم في العمود هو الرقم على الورقة.
--}}
@extends('pdf.layout')

@php
    // من طلب تسجيلٍ تأتي سطورُه ولقطتُه؛ ومن غيره سطرٌ واحد كما كان
    $lines = $lines ?? [];
    $quote = $quote ?? null;
    $documentNumber = $documentNumber ?? null;
    $money = fn ($v) => number_format((float) $v, 3) . ' ' . __('ر.ع');
    $paid = ($invoice->status ?? '') === 'مدفوعة';

    /* ترويسةُ المنصّة من إعداداتها — انظر PdfController::platformInvoice */
    $business = [
        'name' => $platform['company'] ?: $platform['app_name'],
        'phone' => $platform['phone'],
        'email' => $platform['email'],
        'address' => $platform['website'],
    ];
@endphp

@section('title', __('فاتورة اشتراك'))

@section('meta')
    <div>{{ __('رقم الفاتورة') }}: <strong dir="ltr">{{ $invoice->number }}</strong></div>
    <div><span class="k">{{ __('التاريخ') }}:</span> <span dir="ltr">{{ optional($invoice->issued_at)->format('Y-m-d') ?: '—' }}</span></div>
    {{-- حالة السداد تُقرأ من بعيد: ورقةٌ غير مدفوعة تُرسَل للمطالبة --}}
    <div style="margin-top:4pt">
        <span class="pill {{ $paid ? 'income' : 'expense' }} b">{{ __($invoice->status ?: 'غير مدفوعة') }}</span>
    </div>
@endsection

@section('body')
    <table class="grid" style="margin-bottom:12pt">
        <tr>
            <td style="width:50%; border-bottom:none; vertical-align:top">
                <div class="faint small">{{ __('المُصدِر') }}</div>
                <div class="b">{{ $platform['company'] ?: $platform['app_name'] }}</div>
                <div class="muted small">{{ __('منصة أبعاد لإدارة المحلات') }}</div>
            </td>
            <td style="border-bottom:none; vertical-align:top">
                <div class="faint small">{{ __('المشترك') }}</div>
                <div class="b">{{ $invoice->business->name ?? '—' }}</div>
                @if ($invoice->business?->type)
                    <div class="muted small">{{ __($invoice->business->type) }}</div>
                @endif
                @if ($invoice->business?->phone)
                    <div class="muted small">{{ __('هاتف') }}: <span dir="ltr">{{ $invoice->business->phone }}</span></div>
                @endif
            </td>
        </tr>
    </table>

    <table class="grid">
        <thead>
            <tr>
                <th>{{ __('البيان') }}</th>
                <th class="amt" style="width:28%">{{ __('المبلغ') }}</th>
            </tr>
        </thead>
        <tbody>
            @if ($lines)
                {{-- فاتورةٌ من طلب تسجيل: بنودُ الاتفاق كما اعتُمدت في وثيقته — لا سطرٌ واحدٌ يُخفيها --}}
                @foreach ($lines as $line)
                    <tr>
                        <td>
                            {{ $line['name'] }}
                            @if (($line['quantity'] ?? 1) > 1)
                                <span class="muted small" dir="ltr">× {{ $line['quantity'] }}</span>
                            @endif
                            @if (! empty($line['cycle']))
                                <span class="muted small">— {{ \App\Support\Addons\Catalog::cycleLabel($line['cycle']) }}</span>
                            @endif
                        </td>
                        <td class="amt">{{ $money($line['total']) }}</td>
                    </tr>
                @endforeach
            @else
                <tr>
                    <td>{{ __('اشتراك') }}@if ($invoice->plan?->name) — {{ __($invoice->plan->name) }}@endif</td>
                    <td class="amt">{{ $money($invoice->amount) }}</td>
                </tr>
            @endif
        </tbody>
        <tfoot>
            @if ($lines && $quote)
                <tr>
                    <td>{{ __('المجموع قبل الخصم') }}</td>
                    <td class="amt">{{ $money($quote['subtotal']) }}</td>
                </tr>
                @if (($quote['discount']['amount'] ?? 0) > 0)
                    <tr>
                        <td>{{ __('الخصم') }}</td>
                        <td class="amt">− {{ $money($quote['discount']['amount']) }}</td>
                    </tr>
                @endif
                @if ($quote['tax']['applicable'] ?? false)
                    <tr>
                        <td>{{ __('الضريبة') }} <span dir="ltr">{{ rtrim(rtrim(number_format((float) $quote['tax']['rate'], 2), '0'), '.') }}%</span></td>
                        <td class="amt">{{ $money($quote['tax']['amount']) }}</td>
                    </tr>
                @endif
            @endif
            <tr>
                <td>{{ __('الإجمالي') }}</td>
                <td class="amt">{{ $money($invoice->amount) }}</td>
            </tr>
        </tfoot>
    </table>

    @if ($lines && $quote)
        <div class="muted small" style="margin-top:8pt">
            {{ __('صادرةٌ عن الوثيقة المبدئيّة') }} <span dir="ltr">{{ $documentNumber }}</span>
            @if (! empty($quote['renewal']))
                — {{ __('مبلغ التجديد القادم') }}: {{ $money($quote['renewal']) }}
                ({{ \App\Support\Addons\Catalog::cycleLabel($quote['cycle'] ?? null) }})
            @endif
        </div>
        @foreach (($quote['usage'] ?? []) as $u)
            <div class="muted small">{{ __('رسوم استخدام') }} «{{ $u['name'] }}»: {{ $money($u['rate']) }}@if ($u['per']) / {{ $u['per'] }}@endif — {{ __('تُحتسب بما يُستعمل فعلًا وليست ضمن هذا الإجمالي') }}</div>
        @endforeach
    @endif
@endsection

@section('foot')
    {{ __('هذه الفاتورة صادرة عن منصة أبعاد مقابل اشتراك البرنامج.') }}
@endsection
