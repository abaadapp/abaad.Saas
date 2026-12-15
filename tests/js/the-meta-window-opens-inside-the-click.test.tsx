import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import EmbeddedSignup, {
    POPUP_CHECK_MS,
    resetSdkForTests,
    type EmbeddedConfig,
} from '@/Pages/Admin/Integrations/partials/EmbeddedSignup';

/**
 * Safari لا يفتح نافذةً إلّا داخل ضغطة المستخدم نفسها.
 *
 * كان زرُّ «ربط واتساب مع التطبيق» يحمّل عدّة ميتا بعد الضغط ثمّ يفتح النافذة — فيمنعها Safari بلا رسالة،
 * ويدور الزرُّ بلا نهاية. الآن: العدّةُ تُحمَّل مع الصفحة، والنافذةُ تُفتح داخل الضغطة. وإن منعها المتصفّحُ
 * رغم ذلك يتوقّف الدورانُ بعد ثوانٍ ويُقال للتاجر ما يفعل.
 */

const CONFIG: EmbeddedConfig = {
    configured: true,
    app_id: '1082481610822941',
    config_id: '2177821789438050',
    graph_version: 'v26.0',
    feature_type: 'whatsapp_business_app_onboarding',
    session_info_version: '3',
};

/** عدّةٌ لا تردّ أبدًا — كنافذةٍ لم تُفتح، أو فُتحت ولم تُغلق بعد */
function silentSdk() {
    const login = vi.fn();
    const init = vi.fn();

    (window as { FB?: unknown }).FB = { init, login };
    Object.defineProperty(window, 'fbAsyncInit', {
        configurable: true,
        set(fn: () => void) {
            fn();
        },
        get() {
            return undefined;
        },
    });

    return { login, init };
}

function mount(onError = vi.fn()) {
    render(
        <EmbeddedSignup config={CONFIG} kind="coexistence" onCode={vi.fn()} onError={onError} preload>
            {({ open, busy }) => (
                <button type="button" onClick={open} disabled={busy}>
                    {busy ? 'يدور' : 'اربط'}
                </button>
            )}
        </EmbeddedSignup>,
    );

    return onError;
}

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    resetSdkForTests();
    delete (window as { FB?: unknown }).FB;
});

describe('نافذةُ ميتا تُفتح داخل الضغطة', () => {
    it('العدّةُ تُحمَّل مع الصفحة، و`FB.login` يُنادى في الضغطة نفسها لا بعد انتظار', async () => {
        const { login, init } = silentSdk();
        mount();

        // تُحمَّل قبل أيّ ضغطة
        await waitFor(() => expect(init).toHaveBeenCalled());
        expect(login).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button'));

        // بلا await: في الضغطة نفسها — وإلّا منعها Safari
        expect(login).toHaveBeenCalledTimes(1);
    });

    it('نافذةٌ منعها المتصفّح: يتوقّف الدورانُ بعد ثوانٍ، ويُقال السبب', async () => {
        const { init } = silentSdk();
        const onError = mount();
        await waitFor(() => expect(init).toHaveBeenCalled());

        vi.useFakeTimers();
        vi.spyOn(document, 'hasFocus').mockReturnValue(true); // الصفحةُ ما زالت مركَّزة: لم تُفتح نافذة
        fireEvent.click(screen.getByRole('button'));
        expect(screen.getByRole('button').textContent).toBe('يدور');

        act(() => {
            vi.advanceTimersByTime(POPUP_CHECK_MS);
        });

        expect(onError).toHaveBeenCalledWith('popup_blocked');
        expect(screen.getByRole('button').textContent).toBe('اربط');
    });

    it('نافذةٌ فُتحت (أخذت التركيز): يبقى الانتظار، ولا خطأ يُقال', async () => {
        const { init } = silentSdk();
        const onError = mount();
        await waitFor(() => expect(init).toHaveBeenCalled());

        vi.useFakeTimers();
        vi.spyOn(document, 'hasFocus').mockReturnValue(false);
        fireEvent.click(screen.getByRole('button'));

        act(() => {
            vi.advanceTimersByTime(POPUP_CHECK_MS);
        });

        expect(onError).not.toHaveBeenCalled();
        expect(screen.getByRole('button').textContent).toBe('يدور');
    });

    it('رسالةٌ وصلت من ميتا: النافذةُ مفتوحة — لا خطأ ولو بقيت الصفحةُ مركَّزة', async () => {
        const { init } = silentSdk();
        const onError = mount();
        await waitFor(() => expect(init).toHaveBeenCalled());

        vi.useFakeTimers();
        vi.spyOn(document, 'hasFocus').mockReturnValue(true);
        fireEvent.click(screen.getByRole('button'));

        act(() => {
            window.dispatchEvent(new MessageEvent('message', {
                origin: 'https://www.facebook.com',
                data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event: 'STARTED' }),
            }));
            vi.advanceTimersByTime(POPUP_CHECK_MS);
        });

        expect(onError).not.toHaveBeenCalledWith('popup_blocked');
    });
});
