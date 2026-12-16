{{--
    كتابُ شروط الخدمات — كلُّ المجموعات بلغتيها في مستندٍ واحدٍ للمراجعة القانونية.

    يُرسَم PDF عبر `Pdf::a4` و«وورد» قابلًا للتعديل (HTML بامتداد doc). لا يكتب شيئًا ولا يعتمد شيئًا.
    جداولُ وكتلٌ بسيطة فقط: محرّكُ الورق لا يقرأ flex ولا grid.
--}}
@php
    $isDoc = ($format ?? 'pdf') === 'doc';
    $clauses = fn ($list) => collect($list ?? [])->filter(fn ($i) => is_array($i) && trim((string) ($i['h'] ?? '').(string) ($i['b'] ?? '')) !== '')->values();
@endphp
<!DOCTYPE html>
<html lang="ar" dir="rtl" @if ($isDoc) xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" @endif>
<head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
    <title>{{ __('شروط وأحكام منصّة أبعاد — نسخة للمراجعة القانونية') }}</title>
    <style>
        * { font-family: ibmplexsansarabic, 'Segoe UI', Arial, sans-serif; }
        body { direction: rtl; text-align: right; color: #111; font-size: 10.5pt; line-height: 1.55; }
        h1 { font-size: 22pt; margin: 0 0 6pt; }
        h2 { font-size: 15pt; margin: 0 0 4pt; }
        h3 { font-size: 11pt; margin: 12pt 0 4pt; }
        .muted { color: #555; }
        .notice { border: 1pt solid #b45309; background: #fffbeb; padding: 8pt 10pt; margin-top: 14pt; }
        .tag { font-size: 9pt; color: #333; }
        .clause { margin: 0 0 6pt; }
        .clause .n { font-weight: bold; }
        .en { direction: ltr; text-align: left; }
        .group { page-break-before: always; }
        table.toc { width: 100%; border-collapse: collapse; margin-top: 8pt; }
        table.toc td { border-bottom: 0.5pt solid #ccc; padding: 4pt 3pt; font-size: 10pt; }
    </style>
</head>
<body>
    <div class="cover">
        <h1>{{ __('شروط وأحكام منصّة أبعاد — نسخة للمراجعة القانونية') }}</h1>
        <h1 class="en" dir="ltr" lang="en" style="font-size:16pt">Abaad Platform Terms — legal review copy</h1>
        <p class="muted">{{ __('التاريخ') }} / Date: <span dir="ltr">{{ $date }}</span></p>
        <div class="notice">
            <div>{{ __('تنبيه: هذه النصوص مسوّداتٌ لم تُعتمد قانونيًّا بعد، إلّا المجموعة المعلَّمة «معتمدة» صراحةً. لا تُعدّ ملزمةً ولا نهائية.') }}</div>
            <div class="en" dir="ltr" lang="en">Notice: these texts are DRAFTS and have not yet been legally approved, except any group explicitly marked "Approved". They are neither binding nor final.</div>
        </div>
        <h3>{{ __('المحتويات') }} / Contents</h3>
        <table class="toc">
            @foreach ($rows as $i => $t)
                <tr>
                    <td style="width:8%">{{ $i + 1 }}</td>
                    <td>{{ $t->title }}</td>
                    <td dir="ltr" style="text-align:left">{{ $t->title_en ?: '—' }}</td>
                    <td dir="ltr" style="width:18%; text-align:left">{{ $t->service_code }}</td>
                </tr>
            @endforeach
        </table>
    </div>

    @foreach ($rows as $i => $t)
        @php($approved = $t->legallyApproved())
        <div class="group">
            <h2>{{ $i + 1 }}. {{ $t->title }}</h2>
            <div class="tag">
                {{ __('الرمز') }}: <span dir="ltr">{{ $t->service_code }}</span>
                · {{ __('الإصدار') }}: <span dir="ltr">v{{ $t->version }}</span>
                · {{ __('الحالة القانونية') }}: <b>{{ $approved ? __('معتمدة') : __('مسوّدة') }}</b>
                / <span dir="ltr">{{ $approved ? 'Approved' : 'Draft' }}</span>
            </div>
            @foreach ($clauses($t->terms) as $k => $c)
                <div class="clause"><span class="n">{{ $k + 1 }}.</span> @if (($c['h'] ?? '') !== '')<b>{{ $c['h'] }}</b> — @endif{{ $c['b'] ?? '' }}</div>
            @endforeach

            <div class="en" dir="ltr" lang="en">
                <h3>{{ $t->title_en ?: $t->title }} <span class="muted" style="font-weight:normal">(English · {{ $approved ? 'Approved' : 'Draft' }} · v{{ $t->version }})</span></h3>
                @forelse ($clauses($t->terms_en) as $k => $c)
                    <div class="clause"><span class="n">{{ $k + 1 }}.</span> @if (($c['h'] ?? '') !== '')<b>{{ $c['h'] }}</b> — @endif{{ $c['b'] ?? '' }}</div>
                @empty
                    <div class="clause muted">{{ __('لا نصّ إنجليزيًّا بعد') }} / No English text yet</div>
                @endforelse
            </div>
        </div>
    @endforeach
</body>
</html>
