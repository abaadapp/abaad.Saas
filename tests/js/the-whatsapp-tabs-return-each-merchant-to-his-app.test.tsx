import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { openedFromApp, WhatsappTabs } from '@/Components/ChannelTabs';

/** (WA-LAUNCH) تبويباتُ واتساب مشتركةٌ بين التطبيقين: «الإعدادات» تعود إلى تطبيق التاجر — API أو بزنس. */

describe('تبويبُ «الإعدادات»', () => {
    it('بلا home: «واتساب API» كما كان', () => {
        render(<WhatsappTabs active="automations" campaigns automations />);

        expect(screen.getByText('الإعدادات').closest('a')?.getAttribute('href')).toBe('/admin.integrations.whatsapp');
    });

    it('home=business: يعود إلى «واتساب بزنس»', () => {
        render(<WhatsappTabs active="automations" campaigns automations home="business" />);

        expect(screen.getByText('الإعدادات').closest('a')?.getAttribute('href')).toBe('/admin.integrations.whatsapp.business');
    });

    it('التبويباتُ المشتركة (الحملات والقوالب والردود التلقائية) تظهر بمفتاحها', () => {
        render(<WhatsappTabs active="settings" campaigns automations home="business" />);

        expect(screen.getByText('الحملات')).toBeTruthy();
        expect(screen.getByText('القوالب')).toBeTruthy();
        expect(screen.getByText('الردود التلقائية')).toBeTruthy();
    });

    it('مغلقةً: لا حملاتَ ولا ردودَ ولا قوالب', () => {
        render(<WhatsappTabs active="settings" campaigns={false} automations={false} home="business" />);

        expect(screen.queryByText('الحملات')).toBeNull();
        expect(screen.queryByText('القوالب')).toBeNull();
        expect(screen.queryByText('الردود التلقائية')).toBeNull();
    });
});

/** قرارُ المالك 2026-12-29: من فتحها من بطاقة تطبيقه يبقى عندها — والعلامةُ في العنوان وحده. */
describe('من أين فُتحت الصفحةُ المشتركة', () => {
    it('من بطاقة API: الروابطُ تحمل علامتها، ومن التسويق لا تحملها', () => {
        const spy = vi.spyOn(globalThis as unknown as { route: (...a: unknown[]) => string }, 'route');

        render(<WhatsappTabs active="campaigns" campaigns automations home="api" from />);
        expect(spy).toHaveBeenCalledWith('admin.marketing.whatsapp.campaigns', { app: 'api' });
        expect(spy).toHaveBeenCalledWith('admin.marketing.whatsapp.campaigns', { tab: 'templates', app: 'api' });
        expect(spy).toHaveBeenCalledWith('admin.integrations.whatsapp.automations', { app: 'api' });

        spy.mockClear();
        render(<WhatsappTabs active="campaigns" campaigns automations home="api" from={false} />);
        expect(spy).toHaveBeenCalledWith('admin.marketing.whatsapp.campaigns');
        spy.mockRestore();
    });

    it('العلامةُ لا تُقرأ إلّا بقيمتيها', () => {
        expect(openedFromApp('/admin/marketing/whatsapp/campaigns?tab=templates&app=business')).toBe(true);
        expect(openedFromApp('/admin/marketing/whatsapp/campaigns?app=api')).toBe(true);
        for (const url of [undefined, '/admin/marketing/whatsapp/campaigns', '/x?app=apix', '/x?myapp=api', '/x?app=']) expect(openedFromApp(url)).toBe(false);
    });
});
