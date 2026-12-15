import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import SectionTabs, { INVENTORY_TABS } from '@/Components/SectionTabs';
import { pageProps } from './setup';

/** تبويبُ «الجرد المعتمد» (#392): لا يراه تاجرٌ ما دامت السياسةُ غيرَ متاحة (الخادمُ لا يضعه في context.hosted) */
const draw = (hosted: string[]) => {
    Object.assign(pageProps, {
        translations: {},
        auth: { abilities: ['inventory'], mayActions: ['stock.count'], planFeatures: {} },
        context: { currency: { code: 'OMR', symbol: 'ر.ع', decimals: 3 }, hosted },
    });

    return render(<SectionTabs tabs={INVENTORY_TABS} current="admin.inventory.index" />);
};

describe('تبويب الجرد المعتمد', () => {
    beforeEach(() => {
        for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
    });

    it('لا يظهر ولو ملك الموظّفُ صلاحيةَ الجرد حين تكون السياسةُ غيرَ متاحة', () => {
        draw([]);
        expect(screen.queryByText('الجرد المعتمد')).toBeNull();
        expect(screen.getByText('المنتجات')).toBeInTheDocument();
    });

    it('ويظهر حين يفتحه الخادم', () => {
        draw(['stock_count']);
        expect(screen.getByText('الجرد المعتمد')).toBeInTheDocument();
    });
});
