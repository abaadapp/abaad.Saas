import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WhatsappTabs } from '@/Components/ChannelTabs';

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
