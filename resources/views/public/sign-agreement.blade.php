{{--
    اتفاقيةُ الاشتراك والخدمات الموحّدة (أو ملحقُها) — تُقرأ وتُوقَّع من الهاتف بلا حساب.

    صفحةُ المحرّك القائم نفسُه (`ContractSigningController`) لمستنداتٍ لها `kind`: أقسامُها مجمَّدةٌ في المستند بلغتها،
    وإقرارٌ واحدٌ وتوقيعٌ واحدٌ في آخرها. واللغةُ والاتّجاهُ من `language`. وصفحةٌ واحدةٌ بلا أصولٍ خارجيّةٍ ولا تحليل.
--}}
@use('App\Models\PlatformDocument')
@use('App\Support\PlatformDocuments')
@php
    $en = $doc->language === 'en';
    $state = $doc->state();
    $signed = $state === PlatformDocument::SIGNED;
    $open = $state === PlatformDocument::SENT;
    $client = $doc->client ?? [];
    $shown = PlatformDocuments::providerName($provider);
    $contact = $shown !== '' ? $shown : __('مُرسِل المستند');
    $heading = $en ? ($doc->title_en ?: $doc->title) : $doc->title;
@endphp
<!DOCTYPE html>
<html lang="{{ $en ? 'en' : 'ar' }}" dir="{{ $en ? 'ltr' : 'rtl' }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <meta name="referrer" content="no-referrer">
    <title>{{ $heading }}@if ($shown !== '') — {{ $shown }}@endif</title>
    <style>
        :root { --ink:#0f0f0f; --muted:#6b7280; --faint:#9ca3af; --rule:#e7e8ea; --card:#fff; --soft:#f6f6f5; --ok:#047857; --bad:#b91c1c; }
        * { box-sizing: border-box; }
        body { margin:0; padding:16px 12px 48px; background:#f2f2f1; color:var(--ink); font:15px/1.7 -apple-system,"Segoe UI",system-ui,"Helvetica Neue",Arial,sans-serif; }
        .sheet { max-width:760px; margin:0 auto; background:var(--card); border:1px solid var(--rule); border-radius:18px; overflow:hidden; }
        .pad { padding:22px 20px; } .rule { border-top:1px solid var(--rule); }
        .muted { color:var(--muted); } .faint { color:var(--faint); } .xs { font-size:12px; } .sm { font-size:13.5px; }
        .ltr { direction:ltr; unicode-bidi:isolate; }
        .top { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; }
        .logo { height:26px; width:auto; display:block; margin-bottom:6px; } .brand { font-size:15px; font-weight:700; }
        h1 { font-size:22px; margin:0; line-height:1.3; } h1 small { display:block; font-size:13px; font-weight:500; color:var(--muted); }
        .meta { text-align:end; font-size:13px; color:var(--muted); } .meta b { color:var(--ink); font-weight:600; }
        h2 { font-size:15px; margin:0 0 12px; display:flex; gap:8px; align-items:baseline; } h2 .n { color:var(--faint); font-variant-numeric:tabular-nums; }
        table.kv { width:100%; border-collapse:collapse; } table.kv td { padding:5px 0; vertical-align:top; } table.kv td:first-child { width:38%; padding-inline-end:10px; }
        .grid-wrap { overflow-x:auto; } table.grid { width:100%; border-collapse:collapse; font-size:13.5px; min-width:420px; }
        table.grid th, table.grid td { border:1px solid var(--rule); padding:6px 8px; text-align:start; } table.grid th { background:var(--soft); }
        ol.terms { margin:0; padding-inline-start:20px; } ol.terms li { margin-bottom:8px; }
        .para { margin:0 0 10px; }
        label.f { display:block; font-size:12.5px; color:var(--muted); margin-bottom:10px; } label.f .req { color:var(--bad); }
        input.t { width:100%; margin-top:4px; padding:10px 12px; font:inherit; font-size:15px; border:1px solid var(--rule); border-radius:10px; background:#fff; color:var(--ink); }
        .fields { display:grid; grid-template-columns:1fr 1fr; gap:10px 12px; }
        .agree { display:flex; gap:10px; align-items:flex-start; background:var(--soft); border-radius:12px; padding:12px 14px; cursor:pointer; }
        .agree input { width:20px; height:20px; margin-top:3px; accent-color:#0f0f0f; flex-shrink:0; }
        .pad-sig { position:relative; margin-top:12px; border:1.5px dashed #c9cbcf; border-radius:14px; background:#fff; touch-action:none; }
        canvas#sig { display:block; width:100%; height:190px; border-radius:14px; cursor:crosshair; }
        .sig-hint { position:absolute; inset-inline:0; top:50%; transform:translateY(-50%); text-align:center; color:var(--faint); pointer-events:none; font-size:14px; }
        .row { display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:8px; flex-wrap:wrap; }
        .btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:12px 18px; border-radius:12px; border:1px solid var(--ink); background:var(--ink); color:#fff; font:inherit; font-weight:700; font-size:15px; cursor:pointer; text-decoration:none; }
        .btn.ghost { background:#fff; color:var(--ink); border-color:var(--rule); font-weight:600; } .btn[disabled] { opacity:.4; cursor:not-allowed; } .wide { width:100%; }
        .alert { border-radius:12px; padding:12px 14px; font-size:14px; } .alert.bad { background:#fef2f2; color:#7f1d1d; } .alert.ok { background:#ecfdf5; color:#065f46; } .alert.info { background:var(--soft); }
        .stamp { display:flex; align-items:center; gap:10px; color:var(--ok); font-weight:700; }
        .stamp .tick { width:30px; height:30px; border-radius:50%; background:var(--ok); color:#fff; display:inline-flex; align-items:center; justify-content:center; }
        .sig-img { max-width:260px; max-height:110px; display:block; margin-top:8px; } .hash { word-break:break-all; }
        footer { max-width:760px; margin:14px auto 0; text-align:center; }
        @media (max-width:560px) { .fields { grid-template-columns:1fr; } .meta { text-align:start; } h1 { font-size:20px; } }
        @media print { body { background:#fff; padding:0; } .sheet { border:none; } .no-print { display:none !important; } }
    </style>
</head>
<body>
<div class="sheet">
    <div class="pad top">
        <div>
            <img class="logo" src="{{ asset('brand/abaad/logo.svg') }}" alt="{{ $shown }}">
            @if ($shown !== '')<div class="brand">{{ $shown }}</div>@endif
            <div class="xs muted">
                @if ($provider['website'])<span class="ltr">{{ $provider['website'] }}</span>@endif
                @if ($provider['phone']) · <span class="ltr">{{ $provider['phone'] }}</span>@endif
            </div>
        </div>
        <div class="meta">
            <h1>{{ $heading }}</h1>
            <div>{{ __('رقم المستند') }} · <b class="ltr" data-testid="document-number">{{ $doc->number }}</b></div>
            <div>{{ __('تاريخ الإصدار') }} · <b class="ltr">{{ PlatformDocuments::issuedOn($doc) }}</b></div>
            @if ($doc->parent_document_id && $doc->parent)
                <div class="xs muted">{{ __('رقم الاتفاقية الأصلية') }} · <span class="ltr">{{ $doc->parent->number }}</span></div>
            @endif
        </div>
    </div>

    {{-- الرابطُ المغلق يقول حالَه وحدها — لا بيانَ عميلٍ ولا أقسام --}}
    @if ($state === PlatformDocument::CANCELLED)
        <div class="pad rule"><div class="alert bad">{{ __('أُلغي هذا المستند ولم يعد يقبل التوقيع.') }} {{ __('تواصل مع :c للحصول على رابط جديد.', ['c' => $contact]) }}</div></div>
    @elseif ($state === 'expired')
        <div class="pad rule"><div class="alert bad">{{ __('انتهت صلاحية هذا الرابط.') }} {{ __('تواصل مع :c للحصول على رابط جديد.', ['c' => $contact]) }}</div></div>
    @elseif (! $readable)
        <div class="pad rule"><div class="alert info">{{ __('وُقِّع هذا المستند. ولحماية بيانات العميل وتوقيعه لا تُعرض نسخته الموقَّعة إلا على الجهاز والمتصفح الذي وُقِّع منه.') }} {{ __('تواصل مع :c للحصول على نسختك.', ['c' => $contact]) }}</div></div>
    @endif

    @if (session('done'))
        <div class="pad rule no-print" id="done"><div class="alert ok">{{ __('شكرًا لك — تم إرسال توقيعك وحفظ المستند موقّعًا. نزّل نسختك PDF من أسفل الصفحة.') }}</div></div>
    @endif

    @if ($readable)
    <form method="POST" action="{{ route('documents.sign.submit', $token) }}" id="sign-form">
        @csrf
        @include('agreements.sections', ['sections' => $doc->composed ?? [], 'hideAck' => true])

        <div class="pad rule">
            <h2><span class="n">{{ __('التوقيع') }}</span></h2>
            @if ($signed)
                <div class="stamp"><span class="tick">✓</span> {{ __('تم توقيع المستند') }}</div>
                <div class="sm" style="margin-top:6px" id="signer">{{ $client['name'] ?? '' }} — {{ $doc->signer_role }}</div>
                <div class="sm muted" style="margin-top:4px">{{ __('بتاريخ') }} <span class="ltr">{{ PlatformDocuments::date($doc->signed_at) }}</span></div>
                @if ($signature)<img class="sig-img" src="{{ $signature }}" alt="">@endif
                <div class="xs faint hash" style="margin-top:10px">{{ __('بصمة المستند (SHA-256)') }}: <span class="ltr">{{ $doc->content_hash }}</span></div>
                <div class="row no-print" style="margin-top:16px">
                    <a class="btn wide" href="{{ route('documents.sign.pdf', $token) }}" id="pdf">{{ __('تنزيل نسختك PDF') }}</a>
                </div>
            @elseif ($open)
                @if ($errors->any())<div class="alert bad" style="margin-bottom:12px">{{ $errors->first() }}</div>@endif
                <div class="fields">
                    <label class="f">{{ __('اسم الموقّع') }}<span class="req"> *</span>
                        <input class="t" name="client[name]" id="signer-name" value="{{ old('client.name', $client['name'] ?? '') }}" required maxlength="190" autocomplete="off">
                    </label>
                    <label class="f">{{ __('صفة الموقّع') }}<span class="req"> *</span>
                        <input class="t" name="signer_role" id="signer-role" value="{{ old('signer_role') }}" required maxlength="120" autocomplete="off" placeholder="{{ __('مثال: المالك، المدير العام') }}">
                    </label>
                </div>
                <label class="agree">
                    <input type="checkbox" name="agree" value="1" id="agree" @checked(old('agree'))>
                    <span>{{ $consent }}</span>
                </label>
                <div class="pad-sig">
                    <canvas id="sig" aria-label="{{ __('لوحة التوقيع') }}"></canvas>
                    <div class="sig-hint" id="sig-hint">{{ __('وقّع هنا بالإصبع أو الماوس') }}</div>
                </div>
                <input type="hidden" name="signature" id="signature">
                <div class="row">
                    <span class="xs muted" id="sig-state">{{ __('التوقيع مطلوب لإرسال المستند') }}</span>
                    <button type="button" class="btn ghost" id="clear">{{ __('مسح التوقيع') }}</button>
                </div>
                <noscript><div class="alert bad" style="margin-top:12px">{{ __('التوقيع يحتاج تفعيل JavaScript في المتصفح.') }}</div></noscript>
                <div class="alert bad" id="send-error" role="alert" style="margin-top:12px; display:none"></div>
                <div style="margin-top:16px">
                    <button type="submit" class="btn wide" id="submit" disabled>{{ __('إرسال التوقيع') }}</button>
                    <div class="xs muted" id="missing" style="margin-top:6px; text-align:center"></div>
                </div>
            @endif
            <p class="xs muted" style="margin:14px 0 0" id="esign-note">{{ __('توقيعٌ إلكترونيٌّ تلتقطه أبعاد، وليس شهادةً صادرةً عن مزوّد خدمات ثقةٍ مرخَّص.') }}</p>
        </div>
    </form>
    @endif
</div>
<footer class="xs faint">@if ($shown !== '')© {{ $shown }}@endif</footer>

@if ($open)
@php
    $msg = [
        'fill' => __('أكمل: :f', ['f' => ':f']), 'agree' => __('وافق على الشروط'), 'sign' => __('أضف توقيعك'),
        'added' => __('تم إضافة التوقيع'), 'need' => __('التوقيع مطلوب لإرسال المستند'),
        'send' => __('إرسال التوقيع'), 'sending' => __('جارٍ الإرسال…'), 'signed' => __('هذا المستند موقّع بالفعل.'),
        'expired' => __('انتهت جلسة الصفحة — حدّث الصفحة ثم وقّع مرة أخرى.'), 'many' => __('محاولات كثيرة — انتظر دقيقة ثم اضغط «إرسال التوقيع» مرة أخرى.'),
        'failed' => __('تعذّر حفظ التوقيع — اضغط «إرسال التوقيع» مرة أخرى.'),
        'net' => __('تعذّر الاتصال بالخادم — تحقّق من الإنترنت ثم اضغط «إرسال التوقيع» مرة أخرى. توقيعك ما زال في الصفحة ولم يُحفظ بعد.'),
        'name' => __('اسم الموقّع'), 'role' => __('صفة الموقّع'),
    ];
@endphp
<script>
(function () {
    var M = @json($msg);
    var form = document.getElementById('sign-form');
    var canvas = document.getElementById('sig');
    var hint = document.getElementById('sig-hint');
    var out = document.getElementById('signature');
    var agree = document.getElementById('agree');
    var nameIn = document.getElementById('signer-name');
    var roleIn = document.getElementById('signer-role');
    var submit = document.getElementById('submit');
    var missing = document.getElementById('missing');
    var state = document.getElementById('sig-state');
    var error = document.getElementById('send-error');
    var drawn = false, drawing = false, sending = false, ctx;

    function setup(keep) {
        var prev = keep && drawn ? canvas.toDataURL('image/png') : null;
        var r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
        ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr); ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0f0f0f';
        if (prev) { var im = new Image(); im.onload = function () { ctx.drawImage(im, 0, 0, r.width, r.height); }; im.src = prev; }
    }
    function pt(e) { var b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
    canvas.addEventListener('pointerdown', function (e) {
        drawing = true; canvas.setPointerCapture(e.pointerId);
        var p = pt(e); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + .1, p[1] + .1); ctx.stroke();
    });
    canvas.addEventListener('pointermove', function (e) {
        if (!drawing) return;
        var p = pt(e); ctx.lineTo(p[0], p[1]); ctx.stroke();
        if (!drawn) { drawn = true; hint.style.display = 'none'; check(); }
    });
    function end() { drawing = false; }
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    document.getElementById('clear').addEventListener('click', function () {
        ctx.clearRect(0, 0, canvas.width, canvas.height); drawn = false; hint.style.display = ''; check();
    });

    function check() {
        var empty = [];
        if (!nameIn.value.trim()) empty.push(M.name);
        if (!roleIn.value.trim()) empty.push(M.role);
        var msg = empty.length ? M.fill.replace(':f', empty.join(', ')) : !agree.checked ? M.agree : !drawn ? M.sign : '';
        missing.textContent = msg;
        state.textContent = drawn ? M.added : M.need;
        submit.disabled = sending || !!msg;
    }
    [nameIn, roleIn].forEach(function (i) { i.addEventListener('input', check); });
    agree.addEventListener('change', check);

    function fail(message) {
        sending = false; error.textContent = message; error.style.display = '';
        submit.textContent = M.send; check();
    }
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (sending || submit.disabled) return;
        sending = true; out.value = canvas.toDataURL('image/png');
        error.style.display = 'none'; submit.disabled = true; submit.textContent = M.sending;
        fetch(form.action, {
            method: 'POST', body: new FormData(form), credentials: 'same-origin',
            headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
        }).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (data) {
                if (res.ok && data.ok) { window.location.replace(data.redirect); return; }
                if (res.status === 409 && data.redirect) { fail(data.message || M.signed); setTimeout(function () { window.location.replace(data.redirect); }, 1500); return; }
                if (res.status === 419) { fail(M.expired); return; }
                if (res.status === 429) { fail(M.many); return; }
                fail(data.message || M.failed);
            });
        }).catch(function () { fail(M.net); });
    });
    setup(false);
    window.addEventListener('resize', function () { setup(true); });
    check();
})();
</script>
@endif
</body>
</html>
