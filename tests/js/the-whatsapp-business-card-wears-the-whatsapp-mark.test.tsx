import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ToolMark } from '@/Components/BrandMarks';

/**
 * بطاقةُ «واتساب بزنس» في التطبيقات التكامليّة تحمل شعار واتساب للأعمال، لا الحرفَ «و» (قرارُ المالك 2026-12-12).
 */
describe('the WhatsApp Business card mark', () => {
    it('whatsapp_business draws the WhatsApp Business mark, not a letter', () => {
        const { container } = render(<ToolMark tool="whatsapp_business" name="واتساب بزنس" tint="#25d366" />);

        expect(container.querySelector('svg')?.getAttribute('aria-label')).toBe('WhatsApp Business');
        expect(container.querySelector('text')).toBeNull();
    });

    it('a tool with no mark of its own still gets its first letter', () => {
        const { container } = render(<ToolMark tool="paymob" name="Paymob" tint="#1d4ed8" />);

        expect(container.querySelector('text')?.textContent).toBe('P');
    });
});
