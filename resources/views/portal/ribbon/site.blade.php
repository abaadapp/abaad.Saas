{{--
    بوابةُ عملاء RIBBON داخل واجهة المتجر نفسِها.

    الترويسةُ والشعارُ والقائمةُ والسلّةُ والتذييلُ والخطوطُ والألوانُ قالبُ المتجر كما هو
    (`store.ribbon.layout` بإطاره من `RibbonController::portalChrome`) — والذي يتغيّر محتوى
    الصفحة وحده. وصفحاتُ البوابة كما هي: تكتب أقسامَها (`style` و`start` و`end` و`main`
    و`script`) فتقع هنا، أو في قالبها القائم بذاته (`portal.ribbon.layout`) إن لم يكن للمتجر
    واجهةُ RIBBON.

    وأنماطُ البوابة تحت `.rbp` وحدها: لا تمسّ ترويسةَ المتجر ولا تذييلَه. والنصوصُ كلُّها
    برمز الصفحة (`nonce`) — الترويسةُ الأمنيّةُ من `RibbonPortalGate` كما كانت.
--}}
@extends('store.ribbon.layout')

@section('title', $t('title').' — '.$shop)

@section('head')
    <meta name="referrer" content="no-referrer">
    <meta name="format-detection" content="telephone=no">
    <style>
        .rbp { --olive: #58563c; --olive-d: #474530; --cream: #f7f2ec; --soft: #efe8de; --line: #e4dcd1; --ink: #2b2a20; --muted: #7b776a; --wine: #5f2832; --card: #fffdfa; color: var(--ink); font-size: 15px; line-height: 1.65; padding: 22px 0 40px; }
        .rbp *, .rbp *::before, .rbp *::after { box-sizing: border-box; }
        .rbp a { color: inherit; } .rbp button, .rbp input { font: inherit; color: inherit; }
        .rbp .wrap { width: 100%; max-width: 980px; margin: 0 auto; padding: 0 18px; }
        .rbp .rbp-bar { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 44px; margin-bottom: 8px; }
        .rbp .rbp-bar:empty { display: none; } .rbp .rbp-bar > div { display: flex; gap: 8px; align-items: center; }
        .rbp .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 42px; padding: 0 16px; border-radius: 12px; border: 1px solid var(--line); background: var(--card); color: var(--olive); text-decoration: none; cursor: pointer; font-size: 14px; font-weight: 500; transition: background .15s, border-color .15s; white-space: nowrap; }
        .rbp .btn:hover { background: var(--soft); } .rbp .btn:disabled { opacity: .55; cursor: default; }
        .rbp .btn.main { background: var(--olive); border-color: var(--olive); color: var(--cream); } .rbp .btn.main:hover { background: var(--olive-d); }
        .rbp .btn.text { border-color: transparent; background: transparent; padding: 0 8px; }
        .rbp .btn.sm { min-height: 38px; padding: 0 12px; font-size: 13px; }
        @media (pointer: coarse) { .rbp .btn, .rbp .btn.sm { min-height: 44px; } }
        .rbp :focus-visible { outline: 2px solid var(--olive); outline-offset: 2px; }
        .rbp .card { background: var(--card); border: 1px solid var(--line); border-radius: 20px; padding: 20px; }
        .rbp .muted { color: var(--muted); } .rbp .sm { font-size: 13px; } .rbp .num { direction: ltr; unicode-bidi: isolate; display: inline-block; font-variant-numeric: tabular-nums; }
        .rbp h1 { font-size: 24px; line-height: 1.35; margin: 0 0 4px; font-weight: 600; color: var(--olive-d); } .rbp h2 { font-size: 17px; margin: 0; font-weight: 600; color: var(--olive-d); }
        .rbp input[type=text], .rbp input[type=tel], .rbp input[type=search], .rbp input[type=date] { width: 100%; min-height: 44px; padding: 0 14px; border: 1px solid var(--line); border-radius: 12px; background: #fff; font-size: 16px; }
        .rbp input:focus { outline: 2px solid var(--olive); outline-offset: 0; border-color: var(--olive); }
        .rbp .err { color: var(--wine); font-size: 14px; margin: 10px 0 0; }
        .rbp [hidden] { display: none !important; }
        .rbp .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
        @media (max-width: 560px) { .rbp h1 { font-size: 21px; } .rbp .card { padding: 16px; border-radius: 18px; } }
        @yield('style')
    </style>
@endsection

@section('content')
    <div class="rbp" data-testid="portal-in-site">
        <div class="wrap">
            <div class="rbp-bar">@hasSection('start')<div>@yield('start')</div>@endif @hasSection('end')<div>@yield('end')</div>@endif</div>
            @yield('main')
        </div>
    </div>
@endsection

@section('scripts')
    <script nonce="{{ $nonce }}">
        // خروجٌ من صفحةٍ بقيت مفتوحةً ساعات: رمزُها قدُم، فتُجدَّد ولا تُعرض صفحةُ خطأ
        document.querySelectorAll('form[data-leave]').forEach(function (form) {
            form.addEventListener('submit', function (e) {
                e.preventDefault();
                fetch(form.action, { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]').content } })
                    .then(function (r) { if (r.ok) location.replace(location.pathname); else location.reload(); })
                    .catch(function () { form.submit(); });
            });
        });
    </script>
    @yield('script')
@endsection
