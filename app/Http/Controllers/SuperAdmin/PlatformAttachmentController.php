<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\PlatformAttachment;
use App\Models\SignupRequest;
use App\Support\Activity;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * مرفقاتُ ملفّ الشركة عند المنصّة — عقدٌ موقَّع، إيصالُ تحويل، سجلٌّ تجاريّ.
 *
 * على القرص الخاصّ باسمٍ عشوائيّ، ولا رابطَ عامًّا: كلُّ قراءةٍ تمرّ من هنا بعد دور المنصّة. والأنواعُ
 * قائمةٌ مغلقة (مستنداتٌ وصور) بحدٍّ للحجم — لا ملفَّ تنفيذيًّا ولا HTML يُفتح في نطاق المنصّة.
 */
class PlatformAttachmentController extends Controller
{
    private const MIMES = 'pdf,jpg,jpeg,png,webp,doc,docx,xls,xlsx';

    private const MAX_KB = 10240;

    public static function store(Request $request, ?Business $business, ?SignupRequest $signup = null): PlatformAttachment
    {
        $data = $request->validate([
            'file' => ['required', 'file', 'mimes:'.self::MIMES, 'max:'.self::MAX_KB],
            'note' => ['nullable', 'string', 'max:255'],
        ]);
        $file = $data['file'];
        $path = $file->storeAs('platform-attachments/'.($business ? 'b'.$business->id : 'r'.$signup->id), Str::random(40).'.'.strtolower($file->getClientOriginalExtension()), 'local');

        $row = PlatformAttachment::create([
            'business_id' => $business?->id, 'signup_request_id' => $signup?->id,
            'name' => mb_substr($file->getClientOriginalName(), 0, 190), 'path' => $path,
            'mime' => $file->getMimeType(), 'size' => $file->getSize(), 'note' => $data['note'] ?? null,
            'uploaded_by' => $request->user()->id, 'uploaded_by_name' => $request->user()->name,
        ]);

        Activity::log('created', 'أرفق ملفًّا «'.$row->name.'» '.($business ? 'بملفّ الشركة '.$business->name : 'بطلب التسجيل '.$signup->company_name), [
            'business_id' => null, 'subject_id' => $business?->id ?? $signup->id, 'subject_type' => $business ? 'business' : 'signup_request',
        ]);

        return $row;
    }

    public function storeForBusiness(Request $request, int $id): RedirectResponse
    {
        self::store($request, Business::findOrFail($id));

        return back()->with('toast', ['msg' => __('أُرفق الملفّ.'), 'type' => 'success']);
    }

    public function show(int $attachment): StreamedResponse
    {
        $file = PlatformAttachment::findOrFail($attachment);
        abort_unless(Storage::disk('local')->exists($file->path), 404);

        return Storage::disk('local')->download($file->path, $file->name);
    }

    public function destroy(int $attachment): RedirectResponse
    {
        $file = PlatformAttachment::findOrFail($attachment);
        // أصلٌ حفظه النظامُ (فاتورةٌ نهائيّة، ملفُّ اشتراك) لا يُحذف باليد
        abort_if($file->kind !== null, 403);
        Storage::disk('local')->delete($file->path);
        $file->delete();

        Activity::log('deleted', 'حذف المرفق «'.$file->name.'»', [
            'business_id' => null, 'subject_id' => $file->business_id ?? $file->signup_request_id,
            'subject_type' => $file->business_id ? 'business' : 'signup_request',
        ]);

        return back()->with('toast', ['msg' => __('حُذف المرفق.'), 'type' => 'success']);
    }
}
