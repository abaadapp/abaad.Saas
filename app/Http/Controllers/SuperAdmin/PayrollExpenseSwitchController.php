<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Support\PayrollExpenseSwitch;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** مفتاحُ إيقاف «الرواتب في المصاريف الشهرية» — لمدير المنصّة وحده (مجموعةُ مسارات `super-admin`) */
class PayrollExpenseSwitchController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $data = $request->validate(['enabled' => ['required', 'boolean']]);
        $r = PayrollExpenseSwitch::set((bool) $data['enabled']);

        $msg = ! $r['changed']
            ? __('الرواتب في المصاريف الشهرية كما هي — لم يتغيّر شيء.')
            : ($r['now']
                ? __('شُغّلت الرواتب في المصاريف الشهرية. يوفّق الأمرُ المجدول ما فات في تشغيله التالي.')
                : __('أُوقفت الرواتب في المصاريف الشهرية. لا يُكتب صفُّ راتبٍ جديد، وما كُتب يبقى كما هو، والمسيراتُ لا تتأثّر.'));

        return back()->with('toast', ['msg' => $msg, 'type' => $r['changed'] ? 'success' : 'info']);
    }
}
