import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import EmployeeForm, { type EmployeeFormValues } from '@/Pages/Admin/Employees/partials/EmployeeForm';
import type { Branch } from '@/types/models';

/**
 * تبديلُ الوظيفة أو النمط يُقرأ قبل أن يُحفظ (#294، موجز المالك الرابع).
 *
 * الشاشةُ تعرض ما يُسحب وما يُمنح، ولا يُحفظ التبديلُ حتى يُؤكَّد. والبصمةُ بصيغة
 * الخادم نفسِها (`Permissions::permissionsChangeFingerprint`) — والخادمُ يردّ ما سواها.
 */

const BRANCHES = [{ id: 1, name: 'الرئيسي' }] as unknown as Branch[];
const SECTIONS = { pos: 'نقطة البيع', finance: 'المالية', settings: 'الإعدادات' };
const ACTIONS = { 'journal.reverse': 'عكس قيد يدوي' };
const TITLE_GRANTS: Record<string, string[]> = {
    محاسب: ['pos', 'finance', 'journal.reverse'],
    مدير: ['pos', 'finance', 'settings'],
};

const ACCOUNTANT: EmployeeFormValues = {
    id: 5, name: 'سالم', job_title: 'محاسب', branch: 'الرئيسي', phone: null, email: 'a@abaadapp.om',
    username: 'a', on_domain: true, status: 'نشط',
    permissions: null, role_permissions: ['pos', 'finance', 'journal.reverse'],
};

const draw = (employee: EmployeeFormValues) =>
    render(
        <EmployeeForm
            branches={BRANCHES}
            branchOptions={[{ value: 1, label: 'الرئيسي' }]}
            jobTitles={Object.keys(TITLE_GRANTS)}
            employee={employee}
            sections={SECTIONS}
            actions={ACTIONS}
            titleGrants={TITLE_GRANTS}
        />,
    );

const save = () => screen.getByRole('button', { name: /حفظ التغييرات/ });

describe('تبديلُ الوظيفة يقول ما يُسحب وما يُمنح', () => {
    it('لا مقارنةَ قبل أن يُبدَّل شيء', () => {
        draw(ACCOUNTANT);
        expect(screen.queryByTestId('permissions-change')).toBeNull();
        expect(save()).toBeEnabled();
    });

    it('ترقيةُ المحاسب مديرًا: يُسحب «عكس قيد يدوي» ويُمنح «الإعدادات» — ولا حفظَ بلا تأكيد', async () => {
        draw(ACCOUNTANT);
        await userEvent.selectOptions(screen.getByDisplayValue('محاسب'), 'مدير');

        const box = screen.getByTestId('permissions-change');
        expect(screen.getByTestId('permissions-change-lost')).toHaveTextContent('عكس قيد يدوي');
        expect(screen.getByTestId('permissions-change-gained')).toHaveTextContent('الإعدادات');
        expect(box).toHaveAttribute('data-fingerprint', 'v1:finance,journal.reverse,pos>finance,pos,settings');
        expect(save()).toBeDisabled();

        await userEvent.click(screen.getByTestId('permissions-change-confirm'));
        expect(save()).toBeEnabled();
    });

    it('والانتقالُ إلى «خصّص» بالقائمة نفسِها لا يغيّر شيئًا فلا يُسأل عنه', async () => {
        draw(ACCOUNTANT);
        await userEvent.click(screen.getByText('خصّص لهذا الموظّف'));

        expect(screen.queryByTestId('permissions-change')).toBeNull();
        expect(save()).toBeEnabled();
    });

    it('وقائمةٌ يدويّةٌ لا تتبدّل بالوظيفة: لا مقارنة', async () => {
        draw({ ...ACCOUNTANT, permissions: ['pos', 'finance', 'journal.reverse'] });
        await userEvent.selectOptions(screen.getByDisplayValue('محاسب'), 'مدير');

        expect(screen.queryByTestId('permissions-change')).toBeNull();
    });
});
