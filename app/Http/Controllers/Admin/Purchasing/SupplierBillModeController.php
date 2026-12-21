<?php

namespace App\Http\Controllers\Admin\Purchasing;

use App\Http\Controllers\Controller;
use App\Support\Demo;
use App\Support\SupplierBillMode;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * «إعدادات المشتريات» — طريقةُ سندات الموردين لهذا المتجر (`SupplierBillMode`).
 *
 * يسأل الخادمُ الفعلَ (`accountingPolicy.toggle`) والتأكيدَ الصريح، والمتجرُ متجرُ الداخل لا رقمٌ في الطلب.
 */
class SupplierBillModeController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'mode' => ['nullable', Rule::in([SupplierBillMode::MONTHLY, SupplierBillMode::DIRECT])],
            'confirm' => ['accepted'],
        ], [
            'confirm.accepted' => __('اقرأ التحذير وأكّده قبل أن تغيّر طريقة سندات الموردين.'),
        ]);

        try {
            $mode = SupplierBillMode::set((int) Demo::bid(), $data['mode'] ?? null, $request->user(), true);
        } catch (AuthorizationException $e) {
            abort(403, $e->getMessage());
        }

        return back()->with('toast', [
            'msg' => $mode ? __('اختيرت طريقة سندات الموردين — تسري على السندات الجديدة وحدها.') : __('أُلغي الاختيار — وما اعتُمد يبقى كما اعتُمد.'),
            'type' => 'success',
        ]);
    }
}
