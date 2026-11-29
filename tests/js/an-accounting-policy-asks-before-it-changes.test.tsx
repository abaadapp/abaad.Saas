import { fireEvent, render, screen } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import AccountingPoliciesPanel, { type AccountingPolicyRow } from '@/Pages/Admin/Settings/panels/AccountingPoliciesPanel';
import { pageProps } from './setup';

/**
 * «السياسات المحاسبية» — لا تتبدّل سياسةٌ بضغطة (`AccountingPolicies`).
 *
 * ═══ ما يُحرَس ═══
 *
 * التحذيرُ يُعرض قبل التشغيل، والزرُّ لا يُرسل حتى يُؤشَّر «قرأت التحذير» — ويُرسَل
 * التأكيدُ نفسُه إلى الخادم الذي يسأله ثانيةً. وما لم يُتَح بعد اعتماد المحاسب يقول
 * «بانتظار اعتماد المحاسب» ولا يُشغَّل، والموقوفةُ من المنصّة كذلك. و«يحسن قبلها» يُعرض
 * ولا يشغّل شيئًا.
 */
const policy = (over: Partial<AccountingPolicyRow> = {}): AccountingPolicyRow => ({
    key: 'alpha',
    label: 'سياسة ألف',
    warning: 'تحذير ألف: يتغيّر كذا من لحظة التشغيل',
    depends_on: [],
    on: false,
    since: null,
    killed: false,
    available: true,
    ...over,
});

describe('السياسات المحاسبية', () => {
    beforeEach(() => {
        Object.assign(pageProps, { translations: {} });
        vi.mocked(router.post).mockClear();
    });

    it('لا سياسةَ في السجلّ: يقول إنّ كلّ شيءٍ بالسياسة الحالية', () => {
        render(<AccountingPoliciesPanel policies={[]} />);
        expect(screen.getByTestId('accounting-policies-empty')).toHaveTextContent('بالسياسة الحالية');
    });

    it('التحذيرُ قبل التشغيل، ولا إرسالَ بلا تأكيد — والتأكيدُ يُرسَل', () => {
        render(<AccountingPoliciesPanel policies={[policy()]} />);
        expect(screen.getByTestId('accounting-policy-alpha-state')).toHaveTextContent('مطفأة');
        expect(screen.queryByTestId('accounting-policy-alpha-warning')).toBeNull();

        fireEvent.click(screen.getByTestId('accounting-policy-alpha-toggle'));
        expect(screen.getByTestId('accounting-policy-alpha-warning')).toHaveTextContent('تحذير ألف');
        expect(screen.getByTestId('accounting-policy-alpha-apply')).toBeDisabled();
        fireEvent.click(screen.getByTestId('accounting-policy-alpha-apply'));
        expect(router.post).not.toHaveBeenCalled();

        fireEvent.click(screen.getByTestId('accounting-policy-alpha-confirm'));
        fireEvent.click(screen.getByTestId('accounting-policy-alpha-apply'));
        expect(router.post).toHaveBeenCalledTimes(1);
        expect(vi.mocked(router.post).mock.calls[0][1]).toEqual({ key: 'alpha', enabled: true, confirm: true });
    });

    it('والإطفاءُ يُؤكَّد كذلك، ويقول إنّ ما صدر يبقى كما صدر', () => {
        render(<AccountingPoliciesPanel policies={[policy({ on: true, since: '2026-11-29T15:40:07+04:00' })]} />);
        expect(screen.getByTestId('accounting-policy-alpha-state')).toHaveTextContent('2026-11-29T15:40:07+04:00');
        fireEvent.click(screen.getByTestId('accounting-policy-alpha-toggle'));
        expect(screen.getByTestId('accounting-policy-alpha-warning')).toHaveTextContent('يبقى كما صدر');
        fireEvent.click(screen.getByTestId('accounting-policy-alpha-confirm'));
        fireEvent.click(screen.getByTestId('accounting-policy-alpha-apply'));
        expect(vi.mocked(router.post).mock.calls[0][1]).toEqual({ key: 'alpha', enabled: false, confirm: true });
    });

    it('ما لم يُتَح بعد اعتماد المحاسب، والموقوفةُ من المنصّة، لا تُشغَّلان', () => {
        render(<AccountingPoliciesPanel policies={[policy({ key: 'delta', available: false }), policy({ key: 'gamma', killed: true })]} />);
        expect(screen.getByTestId('accounting-policy-delta-state')).toHaveTextContent('بانتظار اعتماد المحاسب');
        expect(screen.getByTestId('accounting-policy-delta-toggle')).toBeDisabled();
        expect(screen.getByTestId('accounting-policy-gamma-state')).toHaveTextContent('موقوفة من إدارة المنصّة');
        expect(screen.getByTestId('accounting-policy-gamma-toggle')).toBeDisabled();
    });

    it('«يحسن تشغيلها بعد» يُعرض ولا يقول إنّه يشغّل شيئًا', () => {
        render(<AccountingPoliciesPanel policies={[policy({ key: 'beta', depends_on: [{ key: 'alpha', label: 'سياسة ألف' }] })]} />);
        expect(screen.getByTestId('accounting-policy-beta')).toHaveTextContent('يحسن تشغيلها بعد: سياسة ألف');
        expect(screen.getByTestId('accounting-policy-beta')).toHaveTextContent('لا يُشغَّل شيءٌ منها تلقائيًا');
    });
});
