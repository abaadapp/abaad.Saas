import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { router } from '@inertiajs/react';
import WhatsappNumbersCard, { showsNumbers, type NumberLine, type NumbersView } from '@/Pages/Admin/Integrations/partials/WhatsappNumbersCard';

/**
 * (WA-DUAL-C2) رقما المحلّ — تطبيقُ الأعمال وAPI — كلٌّ بحاله، فصلُ أحدهما لا يمسّ الآخر،
 * ومن أيّ رقمٍ تخرج الإشعاراتُ والحملات يختاره صاحبُ النشاط حين يكون الرقمان مربوطين.
 */

const line = (kind: NumberLine['kind'], over: Partial<NumberLine> = {}): NumberLine => ({
    kind, kind_label: kind, status: 'active', usable: true, sends: true, display_phone_number: kind === 'api' ? '+968 7000 0001' : '+968 7000 0002', ...over,
});

const view = (lines: NumberLine[], over: Partial<NumbersView> = {}): NumbersView => ({ lines, notifications: null, campaigns: null, ...over });

beforeEach(() => {
    vi.mocked(router.post).mockClear();
    vi.mocked(router.delete).mockClear();
});

// ‏‏قائمةُ النظام (Radix) تسأل المتصفّحَ عمّا ليس في jsdom
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.scrollIntoView ??= () => {};

describe('متى تُعرض البطاقة', () => {
    it('لا تُعرض لمحلٍّ برقم API واحد — شاشتُه كما كانت', () => {
        expect(showsNumbers(view([line('api')]))).toBe(false);
        expect(showsNumbers(undefined)).toBe(false);
    });

    it('تُعرض لمن له رقمُ تطبيق الأعمال أو رقمان', () => {
        expect(showsNumbers(view([line('business_app')]))).toBe(true);
        expect(showsNumbers(view([line('api'), line('business_app')]))).toBe(true);
    });
});

describe('البطاقتان', () => {
    it('تفرّقان بين الرقمين وتقولان حالَ كلٍّ', () => {
        render(<WhatsappNumbersCard numbers={view([line('api'), line('business_app', { sends: false })])} mayManage coexistenceOpen />);

        expect(within(screen.getByTestId('number-api')).getByText('رقم API')).toBeTruthy();
        expect(within(screen.getByTestId('number-business_app')).getByText('رقم تطبيق واتساب للأعمال')).toBeTruthy();
        expect(screen.getByTestId('number-api-state').textContent).toContain('يُرسل');
        expect(screen.getByTestId('number-business_app-state').textContent).toContain('لا يُرسل الآن');
    });

    it('رقمُ تطبيق الأعمال غيرُ المربوط يقول «غير متاح بعد» ما دام المسارُ مقفلًا — بلا زرّ ميّت', () => {
        render(<WhatsappNumbersCard numbers={view([line('api'), line('business_app', { status: 'inactive' })])} mayManage coexistenceOpen={false} />);

        expect(screen.getByTestId('number-business_app-state').textContent).toBe('غير متاح بعد لحسابك');
        expect(screen.queryByTestId('disconnect-business_app')).toBeNull();
    });

    it('وغيرُ المربوط والمسارُ مفتوح يقول «غير مربوط»', () => {
        render(<WhatsappNumbersCard numbers={view([line('api'), line('business_app', { status: 'inactive' })])} mayManage coexistenceOpen />);

        expect(screen.getByTestId('number-business_app-state').textContent).toBe('غير مربوط');
    });
});

describe('الفصل', () => {
    it('يفصل الرقمَ الذي ضُغط عليه بنوعه وحدَه', async () => {
        const user = userEvent.setup();
        render(<WhatsappNumbersCard numbers={view([line('api'), line('business_app')])} mayManage coexistenceOpen />);

        await user.click(screen.getByTestId('disconnect-business_app'));
        await user.click(await screen.findByRole('button', { name: 'فصل الرقم' }));

        expect(router.delete).toHaveBeenCalledTimes(1);
        expect(router.delete).toHaveBeenCalledWith('/admin.integrations.whatsapp.disconnect', expect.objectContaining({ data: { kind: 'business_app' } }));
    });

    it('بلا صلاحيةٍ لا زرَّ للفصل ولا للاختيار', () => {
        render(<WhatsappNumbersCard numbers={view([line('api'), line('business_app')])} mayManage={false} coexistenceOpen />);

        expect(screen.queryByTestId('disconnect-api')).toBeNull();
        expect(screen.queryByTestId('number-choice')).toBeNull();
    });
});

describe('اختيارُ رقم الإشعارات والحملات', () => {
    it('لا يظهر والمربوطُ رقمٌ واحد', () => {
        render(<WhatsappNumbersCard numbers={view([line('api'), line('business_app', { status: 'inactive' })])} mayManage coexistenceOpen />);

        expect(screen.queryByTestId('number-choice')).toBeNull();
    });

    it('يظهر للرقمين ويرسل ما اختاره لغرضه وحدَه', async () => {
        const user = userEvent.setup();
        render(<WhatsappNumbersCard numbers={view([line('api'), line('business_app')])} mayManage coexistenceOpen />);

        await user.click(within(screen.getByTestId('choose-campaigns')).getByRole('combobox'));
        await user.click(screen.getByRole('option', { name: 'رقم API' }));

        expect(router.post).toHaveBeenCalledWith('/admin.integrations.whatsapp.numbers', { campaigns: 'api' }, expect.anything());
    });

    it('«تلقائي» يمحو الاختيار', async () => {
        const user = userEvent.setup();
        render(<WhatsappNumbersCard numbers={view([line('api'), line('business_app')], { notifications: 'api' })} mayManage coexistenceOpen />);

        await user.click(within(screen.getByTestId('choose-notifications')).getByRole('combobox'));
        await user.click(screen.getByRole('option', { name: 'تلقائي' }));

        expect(router.post).toHaveBeenCalledWith('/admin.integrations.whatsapp.numbers', { notifications: null }, expect.anything());
    });
});
