import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { BoutiquePiecesHint } from '@/Pages/Admin/CustomerInvoices/partials/BoutiqueLine';
import AccountingPoliciesPanel, { type AccountingPolicyRow } from '@/Pages/Admin/Settings/panels/AccountingPoliciesPanel';
import { pageProps } from './setup';

/**
 * ما يُقال لكاتب الفاتورة عن قطع البوتيك داخل باقاتها قبل الإصدار — من الخادم، بلا حسابٍ هنا.
 * وشرطُ مكوّنات البوتيك يُقال في بطاقة السياسة.
 */
beforeEach(() => {
    Object.assign(pageProps, { translations: {} });
});

afterEach(cleanup);

describe('قطعُ البوتيك داخل الباقات قبل الإصدار', () => {
    it('لا معاينةَ: لا شيء', () => {
        const { container } = render(<BoutiquePiecesHint preview={null} />);
        expect(container).toBeEmptyDOMElement();
        cleanup();
        expect(render(<BoutiquePiecesHint preview={{ bundles: [], refusal: null, inactive: false }} />).container).toBeEmptyDOMElement();
    });

    it('الباقةُ تُسمّى بقطعها وبوتيكاتها، ورفضُ الخصم يظهر قبل الضغط', () => {
        render(<BoutiquePiecesHint preview={{ bundles: [{ name: 'باقة فضّة', boutiques: ['لمى', 'ريم'], pieces: 2 }], refusal: '«باقة فضّة»: خفّف خصمها', inactive: false }} />);
        expect(screen.getByTestId('invoice-pieces-bundle')).toHaveTextContent('باقة «باقة فضّة» فيها 2 من قطع البوتيك (لمى، ريم)');
        expect(screen.getByTestId('invoice-pieces-refusal')).toHaveTextContent('لن تُصدَر هذه الفاتورة كما هي: «باقة فضّة»: خفّف خصمها');
    });

    it('مكوّناتُ البوتيك غيرُ مفعّلة: تُقال وحدها', () => {
        render(<BoutiquePiecesHint preview={{ bundles: [], refusal: null, inactive: true }} />);
        expect(screen.getByTestId('invoice-pieces-inactive')).toHaveTextContent('تفعيل مكوّنات البوتيك في هذا المتجر');
        expect(screen.queryByTestId('invoice-pieces-hint')).toBeNull();
    });
});

describe('بطاقة السياسة', () => {
    const row = (over: Partial<AccountingPolicyRow> = {}): AccountingPolicyRow => ({
        key: 'k', label: 'سياسة', warning: 'تحذير', depends_on: [], blocked: null, on: false, since: null, killed: false, available: false, ...over,
    });

    it('الشرطُ من الخادم يُعرض، وبدونه لا سطر', () => {
        render(<AccountingPoliciesPanel policies={[row({ note: 'تتطلب تفعيل مكوّنات البوتيك في هذا المتجر — وهي مفعّلة.' }), row({ key: 'j' })]} />);
        expect(screen.getByTestId('accounting-policy-k-note')).toHaveTextContent('تتطلب تفعيل مكوّنات البوتيك في هذا المتجر');
        expect(screen.queryByTestId('accounting-policy-j-note')).toBeNull();
    });
});
