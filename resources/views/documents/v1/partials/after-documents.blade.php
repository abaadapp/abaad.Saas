{{-- ما تلا الفاتورةَ من مستنداتٍ — انظر `InvoiceAfterDocuments` --}}
    {{-- المستنداتُ التي تلت الفاتورةَ — بأرقامها وتواريخها وأسبابها؛ والفاتورةُ فوقها كما صدرت --}}
    <table class="items" data-after-documents>
        <thead>
            <tr>
                <th>{!! $h('المستند اللاحق') !!}</th>
                <th style="width:16%">{!! $h('التاريخ') !!}</th>
                <th>{!! $h('السبب') !!}</th>
                <th style="width:18%" class="amt">{!! $h('المبلغ') !!}</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($after['notes'] as $n)
                <tr>
                    <td class="bidi"><span dir="ltr">{{ $n['number'] }}</span> — {{ $n['kind'] }}</td>
                    <td>{{ $n['date'] }}</td>
                    <td class="bidi">{{ $n['reason'] }}</td>
                    <td class="amt"><span dir="ltr">− {{ $amount($n['amount']) }}</span></td>
                </tr>
            @endforeach
        </tbody>
    </table>
