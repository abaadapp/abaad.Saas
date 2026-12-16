{{--
    اتفاقيةُ الاشتراك والخدمات الموحّدة (أو ملحقُها) — ورقةُ المنصّة كما وُقِّعت.

    تُطبع من أقسام الاتفاقية المجمَّدة في المستند لا من القوالب ولا من الكتالوج: ما وقّع عليه العميلُ هو ما تطبعه.
    جداولُ وحدها: محرّكُ الورق لا يقرأ flex ولا grid. واللغةُ لغةُ الاتفاقية (`PlatformDocuments::pdf` يضبطها).
--}}
@extends('pdf.layout')

@php
    $signed = $doc->status === \App\Models\PlatformDocument::SIGNED;
    $client = $doc->client ?? [];
    $shown = \App\Support\PlatformDocuments::providerName($provider);
    $unnamed = '';
    $business = ['name' => $shown, 'phone' => $provider['phone'], 'email' => $provider['email'], 'address' => $provider['website']];
    $en = $doc->language === 'en';
    $n = 0;
@endphp

@section('title', $en ? ($doc->title_en ?: $doc->title) : $doc->title)

@section('meta')
    <div>{{ __('رقم المستند') }}: <strong dir="ltr">{{ $doc->number }}</strong></div>
    <div><span class="k">{{ __('تاريخ الإصدار') }}:</span> <span dir="ltr">{{ \App\Support\PlatformDocuments::issuedOn($doc) }}</span></div>
    @if ($doc->parent_document_id && $doc->parent)
        <div><span class="k">{{ __('رقم الاتفاقية الأصلية') }}:</span> <span dir="ltr">{{ $doc->parent->number }}</span></div>
    @endif
    <div style="margin-top:4pt">
        <span class="pill {{ $signed ? 'income' : 'expense' }} b">{{ __(\App\Models\PlatformDocument::LABELS[$doc->state()] ?? $doc->state()) }}</span>
    </div>
@endsection

@section('body')
    @foreach ($doc->composed ?? [] as $s)
        @continue (($s['key'] ?? '') === 'acknowledgement')
        <h2>{{ str_pad((string) ++$n, 2, '0', STR_PAD_LEFT) }} — {{ $s['title'] }}</h2>
        @if ($s['type'] === 'kv')
            <table class="grid">
                @foreach ($s['rows'] as [$k, $v])
                    <tr><td style="width:32%" class="muted small">{{ $k }}</td><td>{{ $v }}</td></tr>
                @endforeach
            </table>
        @elseif ($s['type'] === 'table')
            <table class="grid">
                <thead><tr>@foreach ($s['head'] as $i => $h)<th @if ($i > 0) class="amt" @endif>{{ $h }}</th>@endforeach</tr></thead>
                <tbody>
                    @foreach ($s['rows'] as $row)
                        <tr>@foreach ($row as $i => $cell)<td @if ($i > 0) class="amt" @endif>{{ $cell }}</td>@endforeach</tr>
                    @endforeach
                </tbody>
                @if (! empty($s['foot']))
                    <tfoot>
                        @foreach ($s['foot'] as [$k, $v])
                            <tr><td colspan="{{ max(1, count($s['head']) - 1) }}"><strong>{{ $k }}</strong></td><td class="amt"><strong>{{ $v }}</strong></td></tr>
                        @endforeach
                    </tfoot>
                @endif
            </table>
        @elseif ($s['type'] === 'terms')
            <table class="grid">
                @foreach ($s['items'] as $i => $item)
                    <tr>
                        <td style="width:6%; vertical-align:top" class="muted">{{ $i + 1 }}.</td>
                        <td>@if ($item['h'] !== '')<span class="b">{{ $item['h'] }}</span> @endif{{ $item['b'] }}</td>
                    </tr>
                @endforeach
            </table>
        @endif
    @endforeach

    <h2>{{ str_pad((string) ++$n, 2, '0', STR_PAD_LEFT) }} — {{ __('التوقيع') }}</h2>
    @if ($signed)
        <table class="grid">
            <tr>
                <td style="width:50%; vertical-align:top; border-bottom:none">
                    <div class="muted small">{{ $doc->consent_text }}</div>
                    @if ($signature)
                        <img src="{{ $signature }}" style="max-height:60pt; max-width:200pt; margin-top:6pt" alt="">
                    @endif
                    <div class="b" style="margin-top:4pt">{{ $client['name'] ?? '' }}</div>
                    <div class="small muted">{{ __('الصفة') }}: {{ $doc->signer_role }}</div>
                </td>
                <td style="vertical-align:top; border-bottom:none">
                    <div class="small"><span class="muted">{{ __('وقت التوقيع') }}:</span> <span dir="ltr">{{ \App\Support\PlatformDocuments::date($doc->signed_at) }}</span></div>
                    <div class="small"><span class="muted">{{ __('عنوان الجهاز') }}:</span> <span dir="ltr">{{ $doc->signer_ip ?: '—' }}</span></div>
                    <div class="small"><span class="muted">{{ __('المتصفح') }}:</span> <span dir="ltr">{{ \Illuminate\Support\Str::limit((string) $doc->signer_agent, 90) ?: '—' }}</span></div>
                    <div class="small"><span class="muted">{{ __('إصدار نص الإقرار') }}:</span> <span dir="ltr">{{ $doc->consent_version }}</span></div>
                </td>
            </tr>
        </table>
        @if ($doc->terms_versions)
            <div class="note tiny">
                {{ __('إصدارات الشروط') }}:
                @foreach ($doc->terms_versions as $code => $v)<span dir="ltr">{{ $code }} v{{ $v['version'] }} ({{ substr($v['hash'], 0, 10) }})</span>@if (! $loop->last)، @endif @endforeach
            </div>
        @endif
        <div class="note tiny">
            {{ __('بصمة المستند (SHA-256)') }}: <span dir="ltr">{{ $doc->content_hash }}</span>
        </div>
    @else
        <div class="note muted">{{ __('لم يُوقَّع هذا المستند بعد.') }}</div>
    @endif
@endsection

@section('foot')
    @if ($shown !== '')
        {{ __('صادر عن :name — يُوقَّع إلكترونيًا عبر رابطٍ خاصّ بالعميل.', ['name' => $shown]) }}
    @else
        {{ __('يُوقَّع إلكترونيًا عبر رابطٍ خاصّ بالعميل.') }}
    @endif
    {{ __('توقيعٌ إلكترونيٌّ تلتقطه أبعاد، وليس شهادةً صادرةً عن مزوّد خدمات ثقةٍ مرخَّص.') }}
@endsection
