<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Support\Agreements\AgreementEditor;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * اتفاقُ الشركة من ملفّها — معاينةٌ ثمّ اعتمادٌ بسبب (`AgreementEditor`).
 */
class BusinessAgreementController extends Controller
{
    private function input(Request $request): array
    {
        $data = $request->validate([
            'features' => ['nullable', 'array'],
            'features.*' => ['in:on,off,plan'],
            'limits' => ['nullable', 'array'],
            'limits.*.mode' => ['required', 'in:plan,custom,unlimited'],
            'limits.*.value' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'renewal_price' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
        ]);
        $out = ['features' => $data['features'] ?? [], 'limits' => $data['limits'] ?? []];
        if ($request->has('renewal_price')) {
            $out['renewal_price'] = $request->input('renewal_price');
        }

        return $out;
    }

    private function guard(callable $do): JsonResponse
    {
        try {
            return response()->json($do());
        } catch (ValidationException $e) {
            return response()->json(['message' => $e->getMessage(), 'errors' => $e->errors()], 422);
        } catch (DomainException $e) {
            return response()->json(['message' => $e->getMessage(), 'errors' => ['_' => [$e->getMessage()]]], 422);
        }
    }

    public function preview(Request $request, int $id): JsonResponse
    {
        $business = Business::with('plan')->findOrFail($id);
        $input = $this->input($request);

        return $this->guard(fn () => AgreementEditor::preview($business, $input));
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $business = Business::with('plan')->findOrFail($id);
        $input = $this->input($request);
        $meta = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:255'], 'version' => ['required', 'integer', 'min:0']]);

        return $this->guard(function () use ($business, $input, $meta, $request) {
            AgreementEditor::apply($business, $input, $meta['reason'], $request->user(), (int) $meta['version']);

            return ['agreement' => AgreementEditor::state($business->fresh('plan'))];
        });
    }
}
