{{--
    أقسامُ الاتفاقية الموحّدة كما رُكِّبت (`UnifiedAgreement::compose`) — نصٌّ مجمَّدٌ بلغتها، بلا حسابٍ هنا.

    تُعرض في صفحة التوقيع ومعاينةِ مدير المنصّة. ولا تخرج منها أرقامٌ غير ما في القسم: الملخّصُ الماليّ نسخةٌ من لقطة الوثيقة.
--}}
@php $n = 0; @endphp
@foreach ($sections as $s)
    @continue (($s['type'] ?? '') === 'text' && ($s['key'] ?? '') === 'acknowledgement' && ($hideAck ?? false))
    <div class="pad rule" data-section="{{ $s['key'] }}">
        <h2><span class="n">{{ str_pad((string) ++$n, 2, '0', STR_PAD_LEFT) }} —</span> {{ $s['title'] }}</h2>
        @if ($s['type'] === 'kv')
            <table class="kv">
                @foreach ($s['rows'] as [$k, $v])
                    {{-- القيمةُ تأخذ اتّجاهَها من نصّها: رقمُ هاتفٍ أو بريدٌ لا ينقلب داخل سطرٍ عربيّ --}}
                    <tr><td class="muted">{{ $k }}</td><td><bdi>{{ $v }}</bdi></td></tr>
                @endforeach
            </table>
        @elseif ($s['type'] === 'table')
            <div class="grid-wrap">
                <table class="grid">
                    <thead><tr>@foreach ($s['head'] as $h)<th>{{ $h }}</th>@endforeach</tr></thead>
                    <tbody>
                        @foreach ($s['rows'] as $row)
                            <tr>@foreach ($row as $cell)<td>{{ $cell }}</td>@endforeach</tr>
                        @endforeach
                    </tbody>
                    @if (! empty($s['foot']))
                        <tfoot>
                            @foreach ($s['foot'] as [$k, $v])
                                {{-- القيمةُ تلي عنوانَها مباشرةً: على الجوّال يُمرَّر الجدولُ أفقيًّا، والإجماليُّ لا يختبئ في آخر عمود --}}
                                <tr><td><b>{{ $k }}</b></td><td colspan="{{ max(1, count($s['head']) - 1) }}"><b>{{ $v }}</b></td></tr>
                            @endforeach
                        </tfoot>
                    @endif
                </table>
            </div>
        @elseif ($s['type'] === 'terms')
            <ol class="terms">
                @foreach ($s['items'] as $i)
                    <li>@if ($i['h'] !== '')<b>{{ $i['h'] }}</b> @endif{{ $i['b'] }}</li>
                @endforeach
            </ol>
        @elseif ($s['type'] === 'text')
            <p class="para">{{ $s['text'] }}</p>
        @endif
    </div>
@endforeach
