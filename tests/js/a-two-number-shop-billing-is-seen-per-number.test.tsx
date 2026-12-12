import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { router } from '@inertiajs/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WhatsappBilling, { type MerchantBilling } from '@/Components/WhatsappBilling';
import WhatsAppBillingReview, { type PlatformBilling } from '@/Pages/Platform/Businesses/partials/WhatsAppBillingReview';

/**
 * (WA-DUAL-D2) فوترةُ محلٍّ برقمين تُرى وتُراجَع لكلّ رقمٍ على حدة: ما يراه التاجر، وما يضغطه فريقُ أبعاد
 * يحمل نوعَ الرقم. وبرقمٍ واحد الشاشتان كما كانتا.
 */

const LINE: Omit<MerchantBilling, 'lines'> = {
    state: 'unverified', label: 'لم يتم التحقق', account: '1001', owner: null, text: 'لم تثبت جهة رسوم واتساب بعد', who: 'merchant',
    trial: false, may_request: true, may_retry: false, requested_at: null, proven_at: null,
};

const REVIEW: PlatformBilling = {
    state: 'unverified', label: 'لم يتم التحقق', locked: true, stopped: null, account: '1001', owner: 'نشاط التاجر', owner_id: 'MB-SHOP',
    may_confirm: true, may_reopen: false, may_retry: false, requested_at: null, requested_by: null,
    facts: null, evidence: null, estimate: null, classified: { total: 0, charged: 0, free: 0, unknown: 0, days: 30 }, trial: false,
    kinds: [{ key: 'payment_settings', label: 'صفحة الفوترة' }], events: [],
};

const last = (fn: unknown) => vi.mocked(fn as typeof router.post).mock.calls.at(-1);

beforeEach(() => {
    vi.mocked(router.post).mockClear();
});

describe('التاجر', () => {
    it('برقمٍ واحد البطاقةُ كما كانت — بلا عنوان نوع', () => {
        render(<WhatsappBilling billing={{ ...LINE }} mayManage />);

        expect(screen.getAllByTestId('wa-billing')).toHaveLength(1);
        expect(screen.queryByTestId('wa-billing-lines')).toBeNull();
    });

    it('برقمين: بطاقةٌ لكلّ رقم بنوعه، وطلبُ التحقّق يحمل نوعَ الرقم الذي ضُغط عليه', async () => {
        const user = userEvent.setup();
        const lines = [
            { ...LINE, kind: 'api' as const, state: 'proven' as const, label: 'مثبتة', may_request: false },
            { ...LINE, kind: 'business_app' as const },
        ];
        render(<WhatsappBilling billing={{ ...LINE, lines }} mayManage />);

        const cards = screen.getAllByTestId('wa-billing');
        expect(cards).toHaveLength(2);
        expect(within(cards[0]).getByText(/رقم API/)).toBeTruthy();
        expect(within(cards[1]).getByText(/رقم تطبيق واتساب للأعمال/)).toBeTruthy();

        await user.click(within(cards[1]).getByRole('button', { name: /اطلب التحقق/ }));

        expect(last(router.post)?.[0]).toBe('/admin.integrations.whatsapp.billing.request');
        expect(last(router.post)?.[1]).toEqual({ kind: 'business_app' });
    });
});

describe('فريق أبعاد', () => {
    it('المراجعةُ بلا نوعٍ تُرسل كما كانت', async () => {
        const user = userEvent.setup();
        render(<WhatsAppBillingReview businessId={9} review={REVIEW} />);

        await user.click(screen.getByTestId('wa-billing-read'));

        expect(last(router.post)).toEqual(['/super-admin.businesses.whatsapp.billing.read/9', {}, expect.anything()]);
    });

    it('والمراجعةُ بنوعٍ تحمله في كلّ إجراء وتكتب عنوانه', async () => {
        const user = userEvent.setup();
        render(<WhatsAppBillingReview businessId={9} review={REVIEW} kind="business_app" />);

        expect(screen.getByTestId('wa-billing-review').getAttribute('data-kind')).toBe('business_app');
        expect(screen.getByTestId('wa-billing-review').textContent).toContain('رقم تطبيق واتساب للأعمال');

        await user.click(screen.getByTestId('wa-billing-read'));
        expect(last(router.post)).toEqual(['/super-admin.businesses.whatsapp.billing.read/9', { kind: 'business_app' }, expect.anything()]);

        await user.click(screen.getByTestId('wa-billing-estimate'));
        expect(last(router.post)).toEqual(['/super-admin.businesses.whatsapp.billing.estimate/9', { kind: 'business_app' }, expect.anything()]);
    });
});
