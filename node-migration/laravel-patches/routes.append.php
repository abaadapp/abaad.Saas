
/*
 * T4C (تجربة Node): استئناف الجلسة عند Laravel.
 *
 * AdonisJS لا يُنشئ جلسةً ولا يهدمها. من وصله بكعكة «تذكّرني» وحدها، أو وصله
 * موقوفًا، يُحوَّل إلى هنا: auth يُدخله بالرمز (ويطلق حدث الدخول)، وtenant
 * يُخرج الموقوف برسالته. ثم يعود إلى مساره — مسارٌ داخليّ فقط.
 */
Route::middleware(['auth', 'tenant'])->get('/session/resume', function (\Illuminate\Http\Request $request) {
    $to = (string) $request->query('to', '/');
    if (! preg_match('#^/(?![/\\\\])[^\\\\\x00-\x1f]*$#', $to)) {
        $to = '/';
    }

    // العلامة تمنع الدوران إن اختلف حكم النظامين: AdonisJS لا يحوّل إلى هنا مرّتين متتاليتين
    return redirect($to)->with('_resumed', true);
});

// T4C — للاختبار فقط، في البيئة المحلّيّة وبمفتاح صريح: طلبٌ بطيء يكتب في الجلسة قبل النوم وبعده
if (app()->environment('local') && env('T4C_TEST_ROUTES')) {
    Route::middleware(['auth'])->get('/__t4c/slow', function (\Illuminate\Http\Request $request) {
        $seen = session('toast');
        $errors = session('errors')?->any() ?? false; // قُرئت الأخطاءُ قبل النوم؟ فهي معروضةٌ في هذا الطلب لا ضائعة
        if ($request->query('set')) {
            session([$request->query('set') => $request->query('value', '1')]);
        }
        if ($request->query('flash')) {
            session()->flash('toast', ['msg' => $request->query('flash'), 'type' => 'info']);
        }
        usleep(((int) $request->query('ms', 300)) * 1000);
        if ($request->query('set_after')) {
            session([$request->query('set_after') => $request->query('value', '1')]);
        }

        return response()->json(['ok' => true, 'sawToast' => $seen, 'sawErrors' => $errors, 'id' => session()->getId()]);
    });
}
