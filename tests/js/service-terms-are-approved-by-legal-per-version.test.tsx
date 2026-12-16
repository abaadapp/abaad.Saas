import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { router } from '@inertiajs/react';
import ServiceTerms, { type ServiceTerm } from '@/Pages/Platform/Documents/partials/ServiceTerms';
import { pageProps } from './setup';

/**
 * «شروط الخدمات» — لكلّ رمزٍ حقيقيٍّ حالتُه وإصدارُه، والاعتمادُ القانونيّ زرٌّ صريحٌ لإصدارٍ بعينه.
 *
 * ما يمنع الإصدار وما يُسقط الاعتماد يحرسه PHP (`ACustomerSignsOneUnifiedAgreementOnceTest`). وهنا الشاشة:
 *   - مسوّدةٌ تقول «لم تُعتمد» ولا يضغط اعتمادَها من ما زال نصُّها يحمل وسمَ المسوّدة.
 *   - والمعتمدةُ تذكر من اعتمدها ومتى وأيَّ إصدار، ولا يظهر لها زرُّ اعتماد.
 *   - والاعتمادُ يُرسل رقمَ الإصدار الذي عاينه المراجع.
 *   - ومن ليس مديرًا عامًّا لا يرى الزرّ.
 */
const base: ServiceTerm = {
    id: 1, code: 'website', title: 'شروط خدمة المتجر الإلكتروني', title_en: 'Online Store Service Terms', section_sort: 20, version: 2,
    terms: [{ h: 'الخدمة:', b: 'نص' }], terms_en: [{ h: 'The service:', b: 'text' }],
    status: 'draft', draft_marker: false, approved_by: null, approved_at: null, approved_version: null,
    preview_url: '/super-admin/service-terms/1/preview',
    versions: [{ version: 2, hash: 'abcdef123456', saved_at: '2027-01-08 10:00', saved_by: 'مدير' }],
};

describe('شروط الخدمات', () => {
    beforeEach(() => {
        vi.mocked(router.post).mockClear();
        Object.assign(pageProps, { locale: 'ar', csrf: 'x', flash: {} });
    });

    it('draft says it is not approved and approving sends the version the reviewer saw', async () => {
        render(<ServiceTerms rows={[base]} canApprove />);
        expect(screen.getByTestId('terms-status-website')).toHaveTextContent('مسوّدة — لم تُعتمد');
        await userEvent.click(screen.getByTestId('terms-approve-website'));
        const calls = vi.mocked(router.post).mock.calls;
        expect(calls).toHaveLength(1);
        expect(calls[0][1]).toEqual({ version: 2 });
        expect(String(calls[0][0])).toContain('service-terms');
    });

    it('a text still carrying the draft marker cannot be approved from the screen', () => {
        render(<ServiceTerms rows={[{ ...base, draft_marker: true }]} canApprove />);
        expect(screen.getByTestId('terms-approve-website')).toBeDisabled();
    });

    it('an approved text names who approved which version and has no approve button', () => {
        render(<ServiceTerms rows={[{ ...base, status: 'approved', approved_by: 'المراجع', approved_at: '2027-01-09T08:00:00+00:00', approved_version: 2 }]} canApprove />);
        expect(screen.getByTestId('terms-status-website')).toHaveTextContent('معتمد قانونيًّا');
        expect(screen.getByTestId('terms-website')).toHaveTextContent('المراجع');
        expect(screen.getByTestId('terms-website')).toHaveTextContent('2027-01-09');
        expect(screen.queryByTestId('terms-approve-website')).toBeNull();
    });

    it('without the right to approve there is no approve button', () => {
        render(<ServiceTerms rows={[base]} canApprove={false} />);
        expect(screen.queryByTestId('terms-approve-website')).toBeNull();
        expect(screen.getByTestId('terms-edit-website')).toBeInTheDocument();
    });

    it('lists the version history from the versions table', async () => {
        render(<ServiceTerms rows={[base]} canApprove />);
        await userEvent.click(screen.getByTestId('terms-history-website'));
        expect(screen.getByTestId('terms-versions')).toHaveTextContent('v2');
        expect(screen.getByTestId('terms-versions')).toHaveTextContent('abcdef123456');
    });
});
