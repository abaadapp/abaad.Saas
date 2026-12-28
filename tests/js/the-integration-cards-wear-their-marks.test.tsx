import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ToolMark } from '@/Components/BrandMarks';

/** بطاقتا إنستقرام وPaymob في التطبيقات التكامليّة بشعاريهما، لا بحرفيهما (طلبُ المالك 2026-12-28). */
describe('the integration card marks', () => {
    it('draws the Instagram mark, not a letter', () => {
        const { container } = render(<ToolMark tool="instagram" name="إنستقرام" tint="#e1306c" />);

        expect(container.querySelector('svg')?.getAttribute('aria-label')).toBe('Instagram');
        expect(container.querySelector('text')).toBeNull();
    });

    it('and Paymob wears its own', () => {
        const { container } = render(<ToolMark tool="paymob" name="Paymob" tint="#1a3fbf" />);

        expect(container.querySelector('svg')?.getAttribute('aria-label')).toBe('Paymob');
        expect(container.querySelector('text')).toBeNull();
    });

    it('two copies on one screen keep their own gradients', () => {
        const { container } = render(<><ToolMark tool="instagram" /><ToolMark tool="instagram" size={24} /></>);
        const ids = [...container.querySelectorAll('radialGradient')].map((g) => g.id);

        expect(new Set(ids).size).toBe(4);
        for (const rect of container.querySelectorAll('rect')) {
            expect(ids.some((id) => rect.getAttribute('fill') === `url(#${id})`)).toBe(true);
        }
    });
});
