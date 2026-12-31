/**
 * إشعاراتُ المحادثات على هذا الجهاز.
 *
 * عاملُ الخدمة هنا للإشعار وحدَه: لا يخزّن صفحةً ولا يعترض طلبًا، ونطاقُه مجلّدُه ولا صفحةَ فيه.
 * ولذلك لا يُنتظر `serviceWorker.ready`: لا يَحلّ أبدًا لصفحةٍ خارج النطاق.
 */
import { csrfHeaders } from '@/lib/csrf';
import { isInstalledApp } from '@/lib/installed-app';

const WORKER = '/brand/abaad/push-sw.js';
const SCOPE = '/brand/abaad/';

export type PushState = 'hidden' | 'install' | 'denied' | 'off' | 'on';
interface Server {
    ready: boolean;
    key?: string;
    endpoint?: string | null;
}

export class PushError extends Error {}

async function ask<T>(method: string, url: string, body?: unknown): Promise<T> {
    const r = await fetch(url, {
        method,
        headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', ...(method === 'GET' ? {} : { 'Content-Type': 'application/json', ...csrfHeaders() }) },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await r.json().catch(() => ({}))) as T & { message?: string };
    if (!r.ok) throw new PushError(json.message ?? '');
    return json;
}

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
/** آيفون وآيباد: الإشعاراتُ في التطبيق المثبَّت وحدَه، وSafari نفسُه لا يعرفها. وiPadOS يقول إنّه Mac */
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1);

function bytes(key: string): Uint8Array<ArrayBuffer> {
    const plain = atob(key.replace(/-/g, '+').replace(/_/g, '/'));
    const out = new Uint8Array(new ArrayBuffer(plain.length));
    for (let i = 0; i < plain.length; i++) out[i] = plain.charCodeAt(i);
    return out;
}

async function active(): Promise<ServiceWorkerRegistration> {
    const reg = await navigator.serviceWorker.register(WORKER, { scope: SCOPE });
    const worker = reg.installing ?? reg.waiting;
    if (!reg.active && worker) {
        await new Promise<void>((done, fail) => {
            const look = () => (worker.state === 'activated' ? done() : worker.state === 'redundant' ? fail(new PushError('')) : undefined);
            worker.addEventListener('statechange', look);
            look();
        });
    }
    return reg;
}

async function store(sub: PushSubscription): Promise<void> {
    const { endpoint, keys } = sub.toJSON();
    await ask('POST', route('super-admin.push.store'), { endpoint, p256dh: keys?.p256dh, auth: keys?.auth });
}

export async function readPush(): Promise<{ state: PushState; key: string }> {
    const server = await ask<Server>('GET', route('super-admin.push.show'));
    const key = server.key ?? '';
    if (!server.ready) return { state: 'hidden', key };
    if (!supported()) return { state: isApple() && !isInstalledApp() ? 'install' : 'hidden', key };
    if (Notification.permission === 'denied') return { state: 'denied', key };
    const sub = await (await navigator.serviceWorker.getRegistration(SCOPE))?.pushManager.getSubscription();
    if (!sub || !server.endpoint || Notification.permission !== 'granted') return { state: 'off', key };
    // بدّل المتصفّحُ عنوانَه من نفسه: يُكتب الجديد، وإلّا سكت الجهازُ وهو يقول إنّه مفعّل
    if (sub.endpoint !== server.endpoint) await store(sub);
    return { state: 'on', key };
}

/** يُنادى من الضغطة نفسِها: iOS لا يعرض سؤالَ الإذن إلّا جوابًا عن لمسة */
export async function enablePush(key: string): Promise<PushState> {
    const answer = await Notification.requestPermission();
    if (answer !== 'granted') return answer === 'denied' ? 'denied' : 'off';
    const reg = await active();
    await (await reg.pushManager.getSubscription())?.unsubscribe(); // اشتراكٌ من مفتاحٍ سابق يُفشل الجديد
    await store(await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }));
    return 'on';
}

export async function disablePush(): Promise<void> {
    await ask('DELETE', route('super-admin.push.destroy'));
    await (await (await navigator.serviceWorker.getRegistration(SCOPE))?.pushManager.getSubscription())?.unsubscribe();
}

export const testPush = () => ask('POST', route('super-admin.push.test'), {});
