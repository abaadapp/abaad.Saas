{{-- معاينةُ شروط خدمة — عربيّةٌ وإنجليزيّةٌ كما تدخلان الاتفاقية. ليست مستندًا ولا يُوقَّع منها. --}}
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
    <title>{{ $t->title }}</title>
    <style>
        body { font: 15px/1.7 system-ui, Arial, sans-serif; max-width: 760px; margin: 16px auto; padding: 0 12px; color: #0f0f0f; }
        .tag { display: inline-block; padding: 2px 10px; border-radius: 999px; background: #f6f6f5; font-size: 12px; }
        h1 { font-size: 20px; } h2 { font-size: 15px; margin-top: 24px; } ol { padding-inline-start: 20px; } li { margin-bottom: 8px; }
    </style>
</head>
<body>
    <span class="tag">{{ $t->legallyApproved() ? __('معتمد قانونيًّا') : __('مسوّدة — لم تُعتمد') }} · v{{ $t->version }} · {{ $t->service_code }}</span>
    <h1>{{ $t->title }}</h1>
    <ol>@foreach ($t->terms ?? [] as $i)<li>@if (($i['h'] ?? '') !== '')<b>{{ $i['h'] }}</b> @endif{{ $i['b'] ?? '' }}</li>@endforeach</ol>
    <div dir="ltr" lang="en">
        <h2>{{ $t->title_en }}</h2>
        <ol>@foreach ($t->terms_en ?? [] as $i)<li>@if (($i['h'] ?? '') !== '')<b>{{ $i['h'] }}</b> @endif{{ $i['b'] ?? '' }}</li>@endforeach</ol>
    </div>
</body>
</html>
