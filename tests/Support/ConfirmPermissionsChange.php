<?php

namespace Tests\Support;

use App\Models\JobTitle;
use App\Models\User;
use App\Support\Permissions;

/**
 * تأكيدُ تبديلٍ يمسّ الصلاحيات — كما يرسله صاحبُ النشاط بعد أن يقرأ المقارنة (#294).
 *
 * تبديلُ الوظيفة أو النمط («اتبع» ← «خصّص» أو العكس) يُردّ ما لم يحمل
 * `permissions_change_confirmed` وبصمةَ المقارنة. والبصمةُ تُبنى هنا من الدالّة التي
 * يقرّر بها الحفظُ نفسُه (`Permissions::permissionsPlan`) — فلا تُحسب في موضعين.
 *
 * ومن يختبر الردَّ نفسَه لا يستعمل هذا: يرسل بلا تأكيد، أو ببصمةٍ قديمة.
 */
final class ConfirmPermissionsChange
{
    /**
     * @param  array<string, mixed>  $form
     * @return array<string, mixed>
     */
    public static function to(User $employee, array $form): array
    {
        $employee = $employee->fresh();
        $title = isset($form['job_title'])
            ? JobTitle::where('business_id', $employee->business_id)->where('name', $form['job_title'])->first()
            : null;
        // وصاحبُ النشاط لا تبدّل وظيفتُه دورَه (`EmployeeController::update`)
        $role = $employee->role === 'admin' ? 'admin' : ($title?->role ?? $employee->role);

        $present = array_key_exists('manual_permissions', $form);
        $submitted = $present && filter_var($form['manual_permissions'], FILTER_VALIDATE_BOOLEAN)
            ? array_values(array_unique($form['permissions'] ?? []))
            : null;

        $fingerprint = Permissions::permissionsPlan($employee, (string) $role, $present, $submitted)['fingerprint'];

        return $fingerprint === null ? $form : $form + [
            'permissions_change_confirmed' => true,
            'permissions_change_fingerprint' => $fingerprint,
        ];
    }
}
