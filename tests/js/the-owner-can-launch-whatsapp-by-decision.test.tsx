import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { router } from '@inertiajs/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WhatsAppBillingLock, { type BillingLockState } from '@/Pages/Platform/Settings/partials/WhatsAppBillingLock';

/** (WA-LAUNCH) مدير المنصّة يُطلق النقلَ بقرارٍ مكتوب بلا تجربة: سببٌ وإقرارٌ وتأكيد؛ ويُرجَع عنه بإعادة القفل. */

const BASE: BillingLockState = {
    launched: false, passed: null, trial: null, kinds: [{ key: 'billing_charge', label: 'رسم ظهر' }],
    defaults: { messages: 15, hours: 72, max_messages: 50, max_hours: 168, max_phones: 5 },
};

beforeEach(() => {
    vi.mocked(router.post).mockClear();
});

describe('الإطلاق بقرار', () => {
    it('لا يُفعَّل الزرّ إلا بسببٍ من عشرة أحرف وإقرار', async () => {
        const user = userEvent.setup();
        render(<WhatsAppBillingLock state={BASE} pilot={[]} />);

        expect(screen.getByTestId('wa-launch-button')).toBeDisabled();

        await user.type(screen.getByTestId('wa-launch-reason'), 'قصير');
        await user.click(screen.getByTestId('wa-launch-ack'));
        expect(screen.getByTestId('wa-launch-button')).toBeDisabled();

        await user.clear(screen.getByTestId('wa-launch-reason'));
        await user.type(screen.getByTestId('wa-launch-reason'), 'قررتُ الإطلاق بعد مراجعة رقم سعود');
        expect(screen.getByTestId('wa-launch-button')).toBeEnabled();
    });

    it('يُرسل السبب والإقرار بعد تأكيد', async () => {
        const user = userEvent.setup();
        render(<WhatsAppBillingLock state={BASE} pilot={[]} />);

        await user.type(screen.getByTestId('wa-launch-reason'), 'قررتُ الإطلاق بعد مراجعة رقم سعود');
        await user.click(screen.getByTestId('wa-launch-ack'));
        await user.click(screen.getByTestId('wa-launch-button'));
        await user.click(await screen.findByRole('button', { name: 'أطلق' }));

        expect(vi.mocked(router.post).mock.calls.at(-1)?.[0]).toBe('/super-admin.whatsapp.billing-lock.launch');
        expect(vi.mocked(router.post).mock.calls.at(-1)?.[1]).toEqual({ reason: 'قررتُ الإطلاق بعد مراجعة رقم سعود', acknowledge: true });
    });

    it('بعد الإطلاق بقرار: يُعرض القرار وتظهر إعادة القفل ولا يظهر نموذج الإطلاق', () => {
        render(<WhatsAppBillingLock state={{ ...BASE, launched: true, decision: { by: 'المدير', at: '2026-12-12 12:00', why: 'قررتُ الإطلاق بعد مراجعة رقم سعود' } }} pilot={[]} />);

        expect(screen.getByTestId('wa-lock-decision').textContent).toContain('بلا تجربة');
        expect(screen.getByTestId('wa-lock-relock')).toBeDisabled();
        expect(screen.queryByTestId('wa-launch-decision')).toBeNull();
        expect(screen.queryByTestId('wa-lock-passed')).toBeNull();
    });
});
