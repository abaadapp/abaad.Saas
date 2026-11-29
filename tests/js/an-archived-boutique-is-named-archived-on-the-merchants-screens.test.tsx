import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';

import ArchivedBoutiqueBadge from '@/Components/ArchivedBoutiqueBadge';
import { pageProps } from './setup';

/**
 * شارةُ «مؤرشف» تقرأ المؤرشَفة من سياق التاجر (`context.archivedBoutiques`، `BoutiqueHistory::archived`):
 * بالرقم إن عُرف، وإلّا بالاسم — وما لا سياقَ له (زائرُ الموقع، أو متجرٌ لا يؤوي بوتيكات) لا شارةَ له.
 */
const en = JSON.parse(readFileSync('lang/en.json', 'utf8')) as Record<string, string>;
const context = pageProps.context as Record<string, unknown>;

const archive = (value: { ids: number[]; names: string[] } | null | undefined, translations: Record<string, string> = {}) => {
    context.archivedBoutiques = value;
    (pageProps as Record<string, unknown>).translations = translations;
};

afterEach(() => archive(undefined));

describe('شارة «مؤرشف»', () => {
    it('تظهر لبوتيكٍ مؤرشفٍ برقمه، ولا تظهر لنشط', () => {
        archive({ ids: [7], names: ['بوتيك ب'] });

        const { rerender } = render(<ArchivedBoutiqueBadge id={7} />);
        expect(screen.getByTestId('archived-boutique')).toHaveTextContent('مؤرشف');

        rerender(<ArchivedBoutiqueBadge id={8} />);
        expect(screen.queryByTestId('archived-boutique')).toBeNull();
    });

    it('والرقمُ يغلب الاسم — فلا تقع على نشطٍ يشارك مؤرشفًا اسمَه', () => {
        archive({ ids: [7], names: ['بوتيك ب'] });

        render(<ArchivedBoutiqueBadge id={8} name="بوتيك ب" />);
        expect(screen.queryByTestId('archived-boutique')).toBeNull();
    });

    it('وبالاسم حين لا رقمَ في الشاشة', () => {
        archive({ ids: [7], names: ['بوتيك ب', 'Boutique B'] });

        const { rerender } = render(<ArchivedBoutiqueBadge name="بوتيك ب" />);
        expect(screen.getByTestId('archived-boutique')).toBeInTheDocument();

        rerender(<ArchivedBoutiqueBadge name="Boutique B" />);
        expect(screen.getByTestId('archived-boutique')).toBeInTheDocument();

        rerender(<ArchivedBoutiqueBadge name="بوتيك أ" />);
        expect(screen.queryByTestId('archived-boutique')).toBeNull();

        rerender(<ArchivedBoutiqueBadge name={null} />);
        expect(screen.queryByTestId('archived-boutique')).toBeNull();
    });

    it('ولا شارةَ بلا سياقٍ للتاجر', () => {
        for (const value of [null, undefined]) {
            archive(value);
            const { unmount } = render(<ArchivedBoutiqueBadge id={7} name="بوتيك ب" />);
            expect(screen.queryByTestId('archived-boutique')).toBeNull();
            unmount();
        }
    });

    it('وتُقرأ بالإنجليزيّة «Archived»', () => {
        expect(en['مؤرشف']).toBe('Archived');
        archive({ ids: [7], names: [] }, { مؤرشف: en['مؤرشف'] });

        render(<ArchivedBoutiqueBadge id={7} />);
        expect(screen.getByTestId('archived-boutique')).toHaveTextContent('Archived');
    });
});
