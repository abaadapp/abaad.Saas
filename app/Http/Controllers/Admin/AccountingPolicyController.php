<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\AccountingPolicies;
use App\Support\Demo;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * ‏البابُ الواحد لتشغيل السياسات المحاسبية الجديدة وإطفائها — لكلّ متجرٍ وحده (`AccountingPolicies`).
 *
 * يسأل الخادمُ ما تسأله الشاشة: الفعلَ (`accountingPolicy.toggle`)، والتأكيدَ الصريح —
 * فطلبٌ يُكتب بيدٍ بلا تأكيدٍ يُردّ كما يُردّ من الشاشة. والمتجرُ متجرُ الداخل لا رقمٌ
 * في الطلب.
 */
class AccountingPolicyController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'key' => ['required', 'string', 'max:64'],
            'enabled' => ['required', 'boolean'],
            'confirm' => ['accepted'],
        ], [
            'confirm.accepted' => __('اقرأ التحذير وأكّده قبل أن تغيّر سياسةً محاسبية.'),
        ]);

        abort_unless(array_key_exists($data['key'], AccountingPolicies::registry()), 404);

        try {
            $since = AccountingPolicies::set((int) Demo::bid(), $data['key'], (bool) $data['enabled'], $request->user(), true);
        } catch (AuthorizationException $e) {
            abort(403, $e->getMessage());
        }

        return back()->with('toast', [
            'msg' => $since ? __('شُغّلت السياسة — تسري على ما يصدر من الآن.') : __('أُطفئت السياسة — وما صدر وهي مشغّلة يبقى كما صدر.'),
            'type' => 'success',
        ]);
    }
}
