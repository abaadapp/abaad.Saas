import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import WhatsappSender, { type SenderView } from '@/Components/WhatsappSender';

/** (WA-DUAL-E) حالُ الإرسال لمحلٍّ برقمين تُظهر كلَّ رقمٍ بنوعه وحاله؛ وبرقمٍ واحد كما كانت. */

const BASE: SenderView = {
    sends_from: 'own', phone: '+968 7000 0001', billing: null, own_app: false, state: 'adopted', steps: [], blocking: null,
    checked_at: null, adopted_at: null, problem: null, shared_possible: false, history: [],
};

describe('رقمُ الإرسال', () => {
    it('برقمٍ واحد لا قائمةَ أرقام', () => {
        render(<WhatsappSender sender={{ ...BASE, lines: [] }} audience="merchant" mayManage />);

        expect(screen.queryByTestId('wa-sender-lines')).toBeNull();
    });

    it('برقمين: سطرٌ لكلّ رقم بنوعه، وما لا يُرسل يقول سببَه', () => {
        const lines: NonNullable<SenderView['lines']> = [
            { kind: 'api', kind_label: 'رقم API', phone: '+968 7000 0001', sends: true, problem: null },
            { kind: 'business_app', kind_label: 'رقم تطبيق واتساب للأعمال', phone: '+968 7000 0002', sends: false, problem: 'انتهت صلاحية الربط' },
        ];
        render(<WhatsappSender sender={{ ...BASE, lines }} audience="merchant" mayManage />);

        expect(screen.getByTestId('wa-sender-line-api').textContent).toContain('يُرسل');
        expect(screen.getByTestId('wa-sender-line-business_app').textContent).toContain('انتهت صلاحية الربط');
        expect(screen.getByTestId('wa-sender-line-business_app').textContent).toContain('رقم تطبيق واتساب للأعمال');
    });
});
