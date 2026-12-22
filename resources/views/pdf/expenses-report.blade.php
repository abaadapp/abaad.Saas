@extends('pdf.layout')

@section('title', __('تقرير المصروفات'))

@section('meta')
    <div>{{ $branch }}</div>
    <div>{{ __('تاريخ الإصدار') }}: {{ $generatedAt }}</div>
@endsection

@section('body')
    <table class="cards">
        <tr>
            <td>
                
                    <div class="lbl">{{ __('عدد المصروفات') }}</div>
                    <div class="val">{{ count($expenses) }}</div>
                </td>
            <td>
                
                    {{-- المدفوعُ وحده هو المصروف، والمستحقُّ بجواره — كما في الشاشة وملفّ Excel --}}
                    <div class="lbl">{{ __('إجمالي المصروفات المسجلة والمدفوعة') }}</div>
                    <div class="val">{{ \App\Support\Demo::moneyBase($total) }}</div>
                </td>
            @if (($unpaid ?? 0) > 0)
                <td>
                    <div class="lbl">{{ __('إجمالي غير المدفوع') }}</div>
                    <div class="val">{{ \App\Support\Demo::moneyBase($unpaid) }}</div>
                </td>
            @endif
        </tr>
    </table>

    @if (! empty($periodTotals))
        {{-- مجاميعُ الفترة كما في بطاقات الشاشة: المصروفاتُ والرواتبُ ومشترياتُ الموردين — `ExpenseTotals` --}}
        <h2>{{ __('مجاميع الفترة كما في الشاشة') }}</h2>
        <table class="grid">
            @foreach ($periodTotals as $line)
                <tr>
                    <td>{{ $line[0] }}</td>
                    <td>{{ ($line[2] ?? null) === \App\Support\Exports\Workbook::INT ? $line[1] : \App\Support\Demo::moneyBase($line[1]) }}</td>
                </tr>
            @endforeach
        </table>
    @endif

    <h2>{{ __('المصروفات') }} ({{ count($expenses) }})</h2>
    <table class="grid">
        <tr>
            <th>{{ __('التاريخ') }}</th>
            <th>{{ __('النوع') }}</th>
            <th>{{ __('الوصف') }}</th>
            <th>{{ __('المبلغ') }}</th>
            <th>{{ __('الحالة') }}</th>
            <th>{{ __('الطريقة') }}</th>
            <th>{{ __('الموظف') }}</th>
        </tr>
        @foreach ($expenses as $e)
            <tr>
                <td>{{ $e['date'] }}</td>
                <td>{{ __($e['type']) }}</td>
                <td>{{ $e['description'] }}</td>
                <td>{{ \App\Support\Demo::moneyBase($e['amount']) }}</td>
                <td>{{ __($e['status']) }}</td>
                <td>{{ __($e['method']) }}</td>
                <td>{{ $e['employee'] }}</td>
            </tr>
        @endforeach
    </table>

    @if (! empty($supplierRows))
        {{-- سنداتُ الموردين المعتمدة (مشتقّة — لا مصروفاتٌ مكتوبة): الطبيعةُ والحالةُ والمدفوعُ والمتبقّي — `SupplierBillRows` --}}
        <h2>{{ __('مشتريات الموردين') }} ({{ count($supplierRows) }})</h2>
        <table class="grid">
            <tr>
                <th>{{ __('التاريخ') }}</th>
                <th>{{ __('المورد') }}</th>
                <th>{{ __('المرجع') }}</th>
                <th>{{ __('طبيعة الشراء') }}</th>
                <th>{{ __('حالة السند') }}</th>
                <th>{{ __('الفرع') }}</th>
                <th>{{ __('الحساب المالي') }}</th>
                <th>{{ __('المبلغ') }}</th>
                <th>{{ __('المدفوع') }}</th>
                <th>{{ __('المتبقي') }}</th>
            </tr>
            @foreach ($supplierRows as $r)
                <tr>
                    <td>{{ $r['issued_at'] }}</td>
                    <td>{{ $r['supplier'] }}</td>
                    <td>{{ $r['reference'] }}</td>
                    <td>{{ $r['nature'] }}</td>
                    <td>{{ \App\Support\SupplierBillState::label((string) $r['state']) }}</td>
                    <td>{{ $r['branch'] }}</td>
                    <td>{{ $r['account'] }}</td>
                    <td>{{ \App\Support\Demo::moneyBase($r['total']) }}</td>
                    <td>{{ \App\Support\Demo::moneyBase($r['paid']) }}</td>
                    <td>{{ \App\Support\Demo::moneyBase($r['remaining']) }}</td>
                </tr>
            @endforeach
        </table>
    @endif
@endsection

@section('foot')
    <div class="c">{{ __('تم إنشاء هذا التقرير آليًا من نظام Abad POS') }} — {{ $generatedAt }}</div>
@endsection
