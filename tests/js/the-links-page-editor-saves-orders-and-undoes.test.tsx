import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BioEditor from '@/Pages/Admin/Bio/Editor';
import BioShortcut from '@/Pages/Admin/Bio/partials/BioShortcut';
import { type Doc, merge } from '@/Pages/Admin/Bio/partials/document';
import { NAV } from '@/lib/nav';
import { pageProps } from './setup';

/** محرّرُ صفحة الروابط: يرتَّب ويُضاف ويُحذف ويُتراجع عنه، ويُحفظ وحدَه، ولا يكتب فوق أحد */
const block = (id: string, type: string, data = {}) => ({ id, type, hidden: false, data });
const start = (): Doc => ({
    header: { name: 'سدرة', bio: '', place: '', shape: 'center', avatar: 'circle', instagram: true, map: true, call: true },
    look: { key: 'safi', background: null, accent: null, font_ar: 'plex', font_en: 'plex', corners: 'mid', button: 'fill' },
    page: { title: '', description: '', locale: 'ar', badge: true, prices: true },
    blocks: [block('wa', 'whatsapp', { text: 'اطلب', number: '96890000009', message: '' }), block('li', 'link', { text: 'القائمة', url: 'https://x.example' }), block('hr', 'divider', { shape: 'line' }), block('mp', 'map', { title: '', url: '' })],
});
const fonts = { ar: { plex: 'IBM Plex Sans Arabic', tajawal: 'Tajawal', almarai: 'Almarai', readex: 'Readex Pro', cairo: 'Cairo', alexandria: 'Alexandria' }, en: { plex: 'IBM Plex Sans', inter: 'Inter', poppins: 'Poppins', montserrat: 'Montserrat', dmsans: 'DM Sans', playfair: 'Playfair Display' }, at: '/fonts/bio' };
const choices = { defaults: { divider: { shape: 'line' }, link: { text: '', url: '' }, registration: { kind: 'cr', number: '' } }, looks: [{ key: 'safi', ground: '#f5f5f4', card: '#ffffff', accent: '#111111', ink: '#111111' }], designs: [], parts: ['logo'], icons: ['instagram', 'map', 'call'], states: ['', 'hours'], languages: ['ar', 'en'], storage: '/storage/', fonts, networks: ['instagram'], days: ['sat'], limits: { blocks: 40, products: 24, areas: 30, accounts: 8, images: 8, items: 12 }, today: '2026-12-30', address: 'app.example/l/' };

let server: { doc: Doc; revision: number; sent: Doc[]; answer: null | (() => Response); out: Doc | null; paused: boolean; did: string[] };
let clock = 0;
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
let shop = 0;
const page = () => ({ id: shop, handle: 'sidra', url: 'https://app.example/l/sidra', draft: server.doc, revision: server.revision, published_at: server.out ? '2026-12-30T10:00:00+04:00' : null, paused: server.paused, changed: !!server.out && JSON.stringify(server.out) !== JSON.stringify(server.doc), stamp: ++clock });
const open = (more = {}) => render(<BioEditor page={page()} empty={['mp']} mayConfigure choices={choices as never} categories={[]} kinds={[]} suggested={null} {...more} />);
const rows = () => [...screen.getByRole('list', { name: 'عناصر الصفحة' }).children] as HTMLElement[];
const order = () => rows().map((r) => r.dataset.row!.replace(/^b[a-z0-9]{9}$/, 'new'));
const row = (id: string) => rows().find((r) => r.dataset.row === id)!;
const grip = (id: string) => row(id).querySelector<HTMLElement>('[data-grip]')!;
const choose = (id: string) => fireEvent.click(row(id).querySelectorAll('button')[1]);
const tool = (id: string, name: string) => { choose(id); fireEvent.click(within(within(row(id)).getByRole('group')).getByRole('button', { name })); };
const undo = () => fireEvent.click(screen.getAllByRole('button', { name: 'تراجع' })[0]);
const settle = async (ms = 1000) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: false });
    const base = globalThis.route as unknown as (...a: unknown[]) => string;
    vi.stubGlobal('route', ((...a: unknown[]) => (a.length ? base(...a) : { current: () => 'admin.bio.index' })) as never);
    Object.assign(pageProps, { auth: { abilities: ['bio', 'website'], mayActions: ['bio.configure'], planFeatures: { website: true }, isEmployee: false, user: { name: 'سالم', avatar: null, roleLabel: 'مدير', role: 'admin', businessId: 1 } }, context: null, notifications: null, reportPages: [], locale: 'ar', dir: 'rtl', csrf: 'x', flash: {} });
    shop++;
    server = { doc: start(), revision: 1, sent: [], answer: null, out: null, paused: false, did: [] };
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
        const sent = init?.body ? JSON.parse(String(init.body)) : {};
        if (String(url).includes('admin.bio.publish')) { server.did.push('publish'); if (sent.revision !== server.revision) return reply(409, { page: page() }); server.out = structuredClone(server.doc); return reply(200, { page: page() }); }
        if (String(url).includes('admin.bio.pause')) { server.did.push(sent.paused ? 'pause' : 'resume'); server.paused = sent.paused; return reply(200, { page: page() }); }
        if (/admin\.bio\.versions/.test(String(url))) return reply(200, { items: [{ id: 5, number: 2, published_at: '2026-12-30T10:00:00+04:00', by: 'سالم', live: true }, { id: 4, number: 1, published_at: '2026-12-29T09:30:00+04:00', by: null, live: false }] });
        if (/admin\.bio\.version\//.test(String(url))) return reply(200, { number: 1, draft: { ...start(), blocks: [block('old', 'link', { text: 'من النسخة الأولى', url: 'https://old.example' })] } });
        if (String(url).includes('admin.bio.available')) { const h = new URL(String(url), 'http://x').searchParams.get('handle'); return reply(200, { handle: h, free: h !== 'taken' }); }
        if (String(url).includes('admin.bio.template')) return reply(200, { html: '<p>معاينة</p>', empty: ['hours', 'map'] });
        if (!String(url).includes('admin.bio.draft')) return reply(200, { items: [], more: false });
        if (server.answer) return server.answer();
        const body = JSON.parse(String(init!.body));
        // كما في الخادم: الطلبُ نفسُه مرّتين حفظٌ واحد
        if (body.revision === server.revision - 1 && JSON.stringify(body.draft) === JSON.stringify(server.doc)) return reply(200, { page: page(), html: '<html><head><style></style></head><body></body></html>', empty: ['mp'] });
        if (body.revision !== server.revision) return reply(409, { page: page() });
        server = { ...server, doc: body.draft, revision: server.revision + 1, sent: [...server.sent, body.draft] };
        return reply(200, { page: page(), html: '<html><head><style></style></head><body></body></html>', empty: ['mp'] });
    }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('الترتيب', () => {
    /** ارتفاعُ كلّ صفّ 50: الأوّل 0–50، والثاني 50–100… */
    const measured = () => vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) { const i = this.dataset.row ? [...this.parentElement!.children].indexOf(this) : 0; return { top: i * 50, height: 50, bottom: i * 50 + 50, left: 0, right: 300, width: 300, x: 0, y: i * 50, toJSON: () => '' }; });
    it.each(['touch', 'mouse'])('سحبٌ بـ%s من المقبض، وخطوةُ تراجعٍ واحدة', async (pointerType) => {
        const spy = measured(); open();
        fireEvent.pointerDown(grip('wa'), { button: 0, pointerId: 1, pointerType, clientY: 20 });
        fireEvent.pointerMove(grip('wa'), { pointerId: 1, pointerType, clientY: 90 }); fireEvent.pointerMove(grip('wa'), { pointerId: 1, pointerType, clientY: 140 });
        // الصفُّ لا يُنقل في الصفحة ما دام ممسوكًا، وإلّا أفلت من الإصبع: موضعُه المرئيُّ وحدَه يتبدّل
        expect(order()).toEqual(['wa', 'li', 'hr', 'mp']); expect(rows().map((x) => x.style.order)).toEqual(['2', '0', '1', '3']);
        fireEvent.pointerUp(grip('wa'), { pointerId: 1, pointerType }); expect(order()).toEqual(['li', 'hr', 'wa', 'mp']);
        await settle(); expect(server.doc.blocks.map((b) => b.id)).toEqual(['li', 'hr', 'wa', 'mp']); expect(server.sent).toHaveLength(1);
        undo(); expect(order()).toEqual(['wa', 'li', 'hr', 'mp']); spy.mockRestore();
    });
    it('سحبٌ قُطع لا يبدّل شيئًا', () => {
        const spy = measured(); open(); fireEvent.pointerDown(grip('wa'), { button: 0, pointerId: 1, clientY: 20 }); fireEvent.pointerMove(grip('wa'), { pointerId: 1, clientY: 190 }); fireEvent.pointerCancel(grip('wa'), { pointerId: 1 });
        expect(order()).toEqual(['wa', 'li', 'hr', 'mp']); expect(screen.getAllByRole('button', { name: 'تراجع' })[0]).toBeDisabled(); spy.mockRestore();
    });
    it('بلوحة المفاتيح، والمقبضُ يبقى تحت اليد، والموضعُ يُقال', () => {
        open(); grip('wa').focus(); fireEvent.keyDown(grip('wa'), { key: 'ArrowDown' }); expect(order()).toEqual(['li', 'wa', 'hr', 'mp']); expect(document.activeElement).toBe(grip('wa')); expect(screen.getByText('زر واتساب في الموضع 2 من 4')).toBeInTheDocument();
        fireEvent.keyDown(grip('wa'), { key: 'ArrowUp' }); fireEvent.keyDown(grip('wa'), { key: 'ArrowUp' }); expect(order()).toEqual(['wa', 'li', 'hr', 'mp']);
    });
    it('بسهمي الأدوات', () => { open(); tool('li', 'ارفع للأعلى'); expect(order()).toEqual(['li', 'wa', 'hr', 'mp']); tool('li', 'أنزل للأسفل'); expect(order()).toEqual(['wa', 'li', 'hr', 'mp']); });
});

describe('أدواتُ العنصر والتراجع', () => {
    it('كلُّ فعلٍ يُتراجع عنه وحدَه، حتى الأوّل', async () => {
        open(); tool('wa', 'أضف فاصلًا بعده'); expect(order()).toEqual(['wa', 'new', 'li', 'hr', 'mp']);
        tool('li', 'كرّر'); expect(order()).toEqual(['wa', 'new', 'li', 'new', 'hr', 'mp']);
        tool('li', 'أخفِ'); expect(within(row('li')).getByText('مخفي')).toBeInTheDocument();
        tool('hr', 'احذف'); expect(order()).toEqual(['wa', 'new', 'li', 'new', 'mp']);
        undo(); expect(order()).toEqual(['wa', 'new', 'li', 'new', 'hr', 'mp']); undo(); expect(within(row('li')).queryByText('مخفي')).toBeNull(); undo(); undo(); expect(order()).toEqual(['wa', 'li', 'hr', 'mp']);
        await settle(); expect(server.doc).toEqual(start());
    });
    it('إضافةُ عنصرٍ بعد عنصرٍ بعينه، بالبحث', () => {
        open(); tool('wa', 'أضف عنصرًا بعده'); const box = screen.getByRole('dialog'); expect(within(box).getAllByRole('button').filter((b) => b.querySelector('b'))).toHaveLength(18);
        fireEvent.change(within(box).getByRole('searchbox'), { target: { value: 'السجل' } }); fireEvent.click(within(box).getByRole('button', { name: /السجل التجاري/ })); expect(order()).toEqual(['wa', 'new', 'li', 'hr', 'mp']);
    });
    it('الفارغُ يُنبَّه عليه، وتبويبُ «الأرقام» رابعًا', () => { open(); expect(within(row('mp')).getByText('فارغ، لا يظهر')).toBeInTheDocument(); expect(within(row('wa')).queryByText('فارغ، لا يظهر')).toBeNull(); expect(screen.getAllByRole('tab').map((x) => x.textContent)).toEqual(['العناصر', 'المظهر', 'الصفحة', 'الأرقام']); });
    it('حروفُ حقلٍ واحد خطوةٌ واحدة وحفظٌ واحد', async () => {
        open(); choose('li'); const field = () => screen.getByLabelText('نص الزر'); for (const v of ['ق', 'قا', 'قائمة']) { fireEvent.change(field(), { target: { value: v } }); await settle(100); }
        await settle(); expect(server.sent).toHaveLength(1); expect(server.doc.blocks[1].data.text).toBe('قائمة'); undo(); expect(field()).toHaveValue('القائمة');
    });
});

describe('الخطوط', () => {
    it('ستّةٌ وستّة، كلُّ اسمٍ بخطّه، والمعاينةُ بالخطّين', async () => {
        open(); fireEvent.click(screen.getByRole('tab', { name: 'المظهر' }));
        for (const [lang, label] of [['ar', 'الخط العربي'], ['en', 'الخط الإنجليزي']] as const) { const all = within(screen.getByRole('group', { name: label })).getAllByRole('button'); expect(all.map((b) => b.style.fontFamily.includes(`pick-${lang}-`))).toEqual(Array(6).fill(true)); }
        fireEvent.click(screen.getByRole('button', { name: 'Cairo' })); fireEvent.click(screen.getByRole('button', { name: 'Playfair Display' })); expect(screen.getByTestId('font-sample').style.fontFamily).toMatch(/pick-en-playfair.*pick-ar-cairo/);
        await settle(); expect(server.doc.look).toMatchObject({ font_ar: 'cairo', font_en: 'playfair' });
    });
});

describe('الحفظ', () => {
    it('طلبان لا يتزاحمان: ما كُتب أثناء الأوّل يُحفظ بعده برقمه الجديد', async () => {
        open(); let free = () => {}; const slow = globalThis.fetch; const gate = new Promise<void>((r) => { free = r; }); let n = 0;
        vi.stubGlobal('fetch', vi.fn(async (...a: Parameters<typeof fetch>) => { if (String(a[0]).includes('draft') && n++ === 0) await gate; return slow(...a); }));
        tool('li', 'ارفع للأعلى'); await settle(200); tool('hr', 'ارفع للأعلى'); await settle(200); tool('mp', 'ارفع للأعلى'); await settle(200); expect(n).toBe(1);
        free(); await settle(200); expect(n).toBe(2); expect(server.revision).toBe(3); expect(server.doc.blocks.map((b) => b.id)).toEqual(order()); expect(screen.getByRole('status')).toHaveTextContent('تم الحفظ');
    });
    it('عيبٌ في حقلٍ يُقال عنده وعلى عنصره، وما كُتب باقٍ', async () => {
        open(); choose('li'); server.answer = () => reply(422, { errors: { 'blocks.1.data.url': ['الرابط غير صالح.'] } }); fireEvent.change(screen.getByLabelText('الرابط'), { target: { value: 'javascript:x' } }); await settle();
        expect(screen.getByText('الرابط غير صالح.')).toBeInTheDocument(); expect(screen.getByLabelText('الرابط')).toHaveValue('javascript:x'); expect(within(row('li')).getByText('يحتاج تصحيحًا')).toBeInTheDocument();
        server.answer = null; fireEvent.change(screen.getByLabelText('الرابط'), { target: { value: 'https://ok.example' } }); await settle(); expect(screen.queryByText('الرابط غير صالح.')).toBeNull(); expect(server.doc.blocks[1].data.url).toBe('https://ok.example');
    });
    it('انقطع الاتصال ثمّ عاد: يُعاد الحفظ وحدَه', async () => { open(); server.answer = () => { throw new TypeError('offline'); }; tool('li', 'ارفع للأعلى'); await settle(); expect(screen.getByRole('status')).toHaveTextContent('لا اتصال'); server.answer = null; await settle(5100); expect(server.doc.blocks[0].id).toBe('li'); });
    it('حفظ غيرُه قبله: يقف ويُنبَّه، ولا يُكتب فوقه، ثمّ يجتمع العملان', async () => {
        open(); server.doc = { ...start(), header: { ...start().header, bio: 'كتبها غيري' } }; server.revision = 7; choose('li'); fireEvent.change(screen.getByLabelText('نص الزر'), { target: { value: 'كتبتها أنا' } }); await settle();
        expect(screen.getByRole('alert')).toHaveTextContent('لم يُمسح عمل أحد'); expect(server.sent).toHaveLength(0); expect(screen.getByLabelText('نص الزر')).toHaveValue('كتبتها أنا');
        fireEvent.change(screen.getByLabelText('نص الزر'), { target: { value: 'كتبتها أنا أيضًا' } }); await settle(); expect(server.sent).toHaveLength(0);
        fireEvent.click(screen.getByRole('button', { name: 'اجمع تعديلي مع تعديله' })); await settle(); expect(server.doc.header.bio).toBe('كتبها غيري'); expect(server.doc.blocks[1].data.text).toBe('كتبتها أنا أيضًا'); expect(screen.queryByRole('alert')).toBeNull();
        expect(screen.getAllByRole('button', { name: 'تراجع' })[0]).toBeDisabled();
    });
    it('من يغادر الشاشة قبل المهلة يُحفظ آخرُ ما كتب', async () => { const { unmount } = open(); choose('li'); fireEvent.change(screen.getByLabelText('نص الزر'), { target: { value: 'آخر كلمة' } }); unmount(); await settle(10); await vi.waitFor(() => expect(server.doc.blocks[1].data.text).toBe('آخر كلمة')); });
});

describe('ما يضيع لو لم يُحرس', () => {
    const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    it('حُفظ وضاع الجواب: يُعاد هو نفسُه، ولا يُقال «حفظ غيرك» ولا تضيع كتابتي', async () => {
        open(); choose('li'); const real = globalThis.fetch; let first = true;
        vi.stubGlobal('fetch', vi.fn(async (...a: Parameters<typeof fetch>) => { const x = await real(...a); if (String(a[0]).includes('draft') && first) { first = false; throw new TypeError('lost'); } return x; }));
        type('نص الزر', 'قهوة'); await settle(); type('نص الزر', 'قهوة عمانية'); await settle(6000); expect(screen.queryByRole('alert')).toBeNull(); expect(server.doc.blocks[1].data.text).toBe('قهوة عمانية'); expect(screen.getByLabelText('نص الزر')).toHaveValue('قهوة عمانية'); expect(screen.getByRole('status')).toHaveTextContent('تم الحفظ');
    });
    it('إغلاقُ اللسان وفيه ما لم يُحفظ يُسأل عنه، ولو وقف الحفظ', async () => {
        open(); server.revision = 9; choose('li'); type('نص الزر', 'أنا'); await settle(); expect(screen.getByRole('alert')).toBeInTheDocument();
        const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); expect(e.defaultPrevented).toBe(true);
    });
    it('كتب ثمّ محا، أو أخطأ ثمّ تراجع: لا انتظارَ يدور ولا خطأَ يبقى', async () => {
        open(); choose('li'); type('نص الزر', 'القائمةx'); type('نص الزر', 'القائمة'); await settle(); expect(screen.getByRole('status')).toHaveTextContent('تم الحفظ');
        server.answer = () => reply(422, { errors: { 'blocks.1.data.url': ['الرابط غير صالح.'] } }); type('الرابط', 'x:y'); await settle(); expect(screen.getByText('الرابط غير صالح.')).toBeInTheDocument(); undo(); await settle(); expect(screen.queryByText('الرابط غير صالح.')).toBeNull(); expect(screen.getByRole('status')).toHaveTextContent('تم الحفظ');
    });
    it('زرُّ الرجوع في المتصفّح يعيد ما حُفظ لا ما فُتح به', async () => { const first = page(); const { unmount } = open(); choose('li'); type('نص الزر', 'الجديد'); await settle(); unmount(); expect(first.stamp).toBeLessThan(clock); open({ page: first }); choose('li'); expect(screen.getByLabelText('نص الزر')).toHaveValue('الجديد'); });
    it('غادر قبل أن يُحفظ ثمّ رجع: يرى ما كتب، ولا يُقال «حفظ غيرك» عن حفظه هو', async () => {
        const first = page(); const { unmount } = open(); choose('li'); type('نص الزر', 'الجديد'); unmount(); open({ page: first }); await settle(10);
        choose('li'); expect(screen.getByLabelText('نص الزر')).toHaveValue('الجديد'); expect(server.revision).toBe(2);
        type('نص الزر', 'وبعده'); await settle(); expect(server.doc.blocks[1].data.text).toBe('وبعده'); expect(screen.queryByText(/حفظ شخص آخر/)).toBeNull();
    });
    it('رجع والحفظُ لم يصل بعد، فكتب في حقلٍ آخر: يجتمع الاثنان', async () => {
        const first = page(), real = globalThis.fetch; let go = () => {}; const gate = new Promise<void>((r) => { go = r; });
        vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => { if (String(url).includes('admin.bio.draft')) await gate; return real(url, init); }));
        const { unmount } = open(); choose('li'); type('نص الزر', 'الأول'); unmount(); open({ page: first }); choose('wa'); type('نص الزر', 'الثاني'); await settle(); expect(server.revision).toBe(1);
        go(); await settle(2000); expect(server.doc.blocks.slice(0, 2).map((b) => b.data.text)).toEqual(['الثاني', 'الأول']); expect(screen.queryByText(/حفظ شخص آخر/)).toBeNull();
    });
    it('«تراجع» في رسالة الحذف يعيد ذلك العنصرَ بعينه إلى موضعه', async () => { open(); tool('li', 'احذف'); tool('hr', 'احذف'); await settle(300); const say = [...document.querySelectorAll('[data-sonner-toast]')].find((x) => x.textContent?.includes('رابط'))!; fireEvent.click(say.querySelector('[data-button]')!); expect(order()).toEqual(['wa', 'li', 'mp']); });
});

describe('الجمع بين عملين', () => {
    const was = start(); const put = (d: Doc, make: (d: Doc) => void) => { const c = structuredClone(d); make(c); return c; };
    it('ما بدّلناه معًا يبقى فيه ما حفظه هو، ويُسمّى', () => { const { doc, kept } = merge(was, was, put(was, (d) => { d.blocks[1].data.text = 'أنا'; d.blocks[1].data.url = 'https://me.example'; }), put(was, (d) => { d.blocks[1].data.text = 'هو'; })); expect(doc.blocks[1].data).toEqual({ text: 'هو', url: 'https://me.example' }); expect(kept).toEqual(['li']); });
    it('أضفتُ وأضاف، وحذفتُ وحذف، ورتّبتُ', () => { const { doc, kept } = merge(was, was, put(was, (d) => { d.blocks = [d.blocks[1], d.blocks[0], block('mine', 'divider'), d.blocks[3]]; }), put(was, (d) => { d.blocks = [d.blocks[0], d.blocks[1], d.blocks[2], block('his', 'divider')]; })); expect(doc.blocks.map((b) => b.id)).toEqual(['li', 'wa', 'mine', 'his']); expect(kept).toEqual([]); });
    it('عنصرٌ حذفه أحدُنا وكتب فيه الآخر يبقى', () => { expect(merge(was, was, put(was, (d) => { d.blocks.splice(1, 1); }), put(was, (d) => { d.blocks[1].data.text = 'هو'; })).doc.blocks[1].data.text).toBe('هو'); expect(merge(was, was, put(was, (d) => { d.blocks[1].data.text = 'أنا'; }), put(was, (d) => { d.blocks.splice(1, 1); })).doc.blocks[1].data.text).toBe('أنا'); });
});

describe('الترتيبُ حين نرتّب معًا', () => {
    it('يبقى ترتيبُه ويُقال', () => { const was = start(); const turn = (ids: string[]) => ({ ...was, blocks: ids.map((id) => was.blocks.find((b) => b.id === id)!) }); const { doc, kept } = merge(was, was, turn(['li', 'wa', 'hr', 'mp']), turn(['wa', 'li', 'mp', 'hr'])); expect(doc.blocks.map((b) => b.id)).toEqual(['wa', 'li', 'mp', 'hr']); expect(kept).toEqual(['order']); });
});

describe('من يراها', () => {
    it('من له القسمُ بلا الفعل يقرأ ولا يبدّل', () => { open({ mayConfigure: false }); expect(grip('wa')).toBeDisabled(); expect(screen.getByRole('button', { name: 'إضافة عنصر' })).toBeDisabled(); expect(screen.getByText(/للاطلاع فقط/)).toBeInTheDocument(); choose('li'); expect(screen.getByLabelText('نص الزر')).toHaveValue('القائمة'); expect(screen.getByLabelText('نص الزر')).toBeDisabled(); choose('wa'); expect(row('wa').querySelectorAll('button')[1]).toHaveAttribute('aria-pressed', 'true'); });
    it('البندُ تحت «الموقع الإلكتروني» في مجموعته، بلا باقة، ويغيب حين لا يرسل الخادمُ القسم', () => {
        const group = NAV.find((g) => g.items.some((i) => i.route === 'admin.website.index'))!; expect(group.items.map((i) => [i.label, i.feature ?? null])).toEqual([['الموقع الإلكتروني', 'website'], ['صفحتي', null]]);
        const link = () => screen.queryAllByRole('link', { name: 'صفحتي' }); const { unmount } = open(); expect(link().length).toBeGreaterThan(0); unmount(); (pageProps.auth as unknown as { abilities: string[] }).abilities = ['website']; open(); expect(link()).toHaveLength(0);
    });
});


describe('البداية', () => {
    const begin = (more = {}) => render(<BioEditor page={null} empty={[]} mayConfigure choices={choices as never} categories={[]} kinds={['shop', 'food', 'salon', 'services']} suggested="" {...more} />);
    const name = (v: string) => fireEvent.change(screen.getByLabelText('رابط صفحتك'), { target: { value: v } });
    const make = () => screen.getByRole('button', { name: 'أنشئ الصفحة وابدأ التعديل' });
    it('أربعةُ أنواع، والرابطُ يُقال أمتاحٌ هو وأنت تكتب، ولا يُنشأ قبل ذلك', async () => {
        begin(); expect(screen.getByRole('group', { name: 'ما نوع نشاطك؟' }).querySelectorAll('button')).toHaveLength(4); expect(make()).toBeDisabled(); expect(screen.getByRole('status')).toHaveTextContent('3 أحرف');
        name('Taken'); expect(screen.getByLabelText('رابط صفحتك')).toHaveValue('taken'); await settle(400); expect(screen.getByRole('status')).toHaveTextContent('محجوز'); expect(make()).toBeDisabled();
        name('sidra'); expect(make()).toBeDisabled(); await settle(400); expect(screen.getByRole('status')).toHaveTextContent('الرابط متاح'); expect(make()).toBeEnabled();
    });
    it('المعاينةُ للنوع المختار، وما لم نجده يُسمّى', async () => { begin(); await settle(400); expect(screen.getByTitle('معاينة الصفحة')).toHaveAttribute('srcdoc', '<p>معاينة</p>'); expect(screen.getByTestId('missing')).toHaveTextContent('ساعات العمل، موقع المحل'); fireEvent.click(screen.getByRole('button', { name: /صالون أو عيادة/ })); await settle(400); expect((globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.some(([u]) => String(u).includes('kind=salon'))).toBe(true); });
    const many = { ...choices, designs: [{ key: 'classic', name: 'الأصيل', kinds: ['shop'] }, { key: 'oud', name: 'عود وعطور', kinds: ['shop'] }, { key: 'salon', name: 'الصالون', kinds: ['salon'] }] };
    const asked = () => (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls;
    it('كلُّ التصاميم أمامه من أوّل شاشة، والضغطُ يبدّل المعاينة، وتبديلُ النشاط لا يُضيع اختيارَه', async () => {
        begin({ choices: many, suggested: 'sidra' }); await settle(400);
        const strip = screen.getByRole('region', { name: 'التصاميم' }), card = (n: string) => within(strip).getByRole('button', { name: n });
        expect([...strip.querySelectorAll('[data-design]')].map((c) => (c as HTMLElement).dataset.design)).toEqual(['auto', 'classic', 'oud', 'salon']); expect(card('المقترح لنشاطك')).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(card('عود وعطور')); await settle(400); expect(card('عود وعطور')).toHaveAttribute('aria-pressed', 'true'); expect(asked().some(([u]) => String(u).includes('kind=shop&design=oud&handle=sidra'))).toBe(true);
        fireEvent.click(screen.getByRole('button', { name: /صالون أو عيادة/ })); await settle(400); expect(card('عود وعطور')).toHaveAttribute('aria-pressed', 'true'); expect(strip.querySelectorAll('[data-design]')[1]).toHaveAttribute('data-design', 'salon');
        fireEvent.click(make()); await settle(0); expect(JSON.parse(String(asked().find(([u]) => String(u).includes('admin.bio.start'))![1].body))).toEqual({ handle: 'sidra', kind: 'salon', design: 'oud' });
    });
    it('وبعد الإنشاء يُبدَّل التصميمُ من «المظهر» في أيّ وقت', () => {
        open({ choices: many, kinds: ['shop', 'salon'] }); fireEvent.click(screen.getByText('المظهر')); expect(screen.getByText('الأصيل')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'اختر تصميمًا آخر' })); expect(within(screen.getByRole('dialog')).getByText('تصميمك الآن')).toBeInTheDocument(); expect(within(screen.getByRole('dialog')).getByText('عود وعطور')).toBeInTheDocument();
    });
    it('ومن لا يضبطها لا يُنشئها', () => { begin({ mayConfigure: false }); expect(screen.queryByLabelText('رابط صفحتك')).toBeNull(); });
});

describe('النشر', () => {
    const press = async () => { fireEvent.click(screen.getByRole('button', { name: /^(نشر|انشر التعديلات)$/ })); await settle(200); };
    const standing = () => screen.getByTestId('standing').textContent;
    const write = (v: string) => fireEvent.change(screen.getByLabelText('نص الزر'), { target: { value: v } });
    it('يحفظ ما كُتب للتوّ ثمّ ينشره، وتُفتح نافذةُ الرابط ورمزِه', async () => {
        open(); expect(standing()).toBe('مسودة'); choose('li'); write('آخر كلمة'); await press(); expect(server.out!.blocks[1].data.text).toBe('آخر كلمة'); expect(server.did).toEqual(['publish']);
        const box = screen.getByRole('dialog'); expect(within(box).getByText('صفحتك منشورة')).toBeInTheDocument(); expect(within(box).getByRole('img', { name: 'رمز QR لرابط الصفحة' })).toHaveAttribute('src', expect.stringContaining('admin.bio.qr')); expect(within(box).getByRole('link', { name: 'تنزيل QR' })).toHaveAttribute('href', expect.stringContaining('download=1')); expect(within(box).getByText('app.example/l/sidra')).toBeInTheDocument();
        fireEvent.click(within(box).getByRole('button', { name: 'رجوع إلى المحرر' })); expect(standing()).toBe('منشورة');
    });
    it('عدّل بعد النشر: يُقال، وإن رجع عن تعديله سكت', async () => { server.out = start(); open(); expect(standing()).toBe('منشورة'); choose('li'); write('جديد'); await settle(); expect(standing()).toBe('تعديلات لم تُنشر'); expect(screen.getByRole('button', { name: 'انشر التعديلات' })).toBeInTheDocument(); undo(); await settle(); expect(standing()).toBe('منشورة'); });
    it('حقلٌ فيه عيب: لا يُنشر ويُقال لماذا، وزرٌّ يذهب إليه', async () => {
        open(); choose('li'); server.answer = () => reply(422, { errors: { 'blocks.1.data.url': ['الرابط غير صالح.'] } }); fireEvent.change(screen.getByLabelText('الرابط'), { target: { value: 'x:y' } }); await press(); expect(server.did).toEqual([]); expect(screen.getByRole('alert')).toHaveTextContent('حقل يحتاج تصحيحًا'); choose('wa'); fireEvent.click(screen.getByRole('button', { name: 'اذهب إلى الحقل' })); expect(screen.getByLabelText('الرابط')).toHaveValue('x:y');
    });
    it('انقطاعٌ أو تعارضٌ أو جلسةٌ انتهت: لا يُنشر', async () => {
        for (const [answer, says] of [[() => { throw new TypeError('offline'); }, 'لا اتصال'], [() => reply(409, { page: page() }), 'حفظ شخص آخر'], [() => reply(419, {}), 'سجّل الدخول']] as const) { shop++; server.answer = answer as () => Response; const { unmount } = open(); tool('li', 'ارفع للأعلى'); await press(); expect(server.did).toEqual([]); expect(screen.getAllByRole('alert').some((x) => x.textContent!.includes(says))).toBe(true); expect(screen.queryByRole('dialog')).toBeNull(); server.answer = null; unmount(); await settle(); server.doc = start(); server.revision = 1; }
    });
    it('حفظ غيرُه بين حفظي ونشري: لا يُنشر عملُه باسمي، ويُعرض الجمع', async () => { open(); server.doc = { ...start(), header: { ...start().header, bio: 'غيري' } }; server.revision = 4; await press(); expect(server.out).toBeNull(); expect(screen.getByRole('button', { name: 'اجمع تعديلي مع تعديله' })).toBeInTheDocument(); });
    it('الإيقافُ بعد سؤال، والتشغيلُ بلا سؤال', async () => {
        server.out = start(); open(); fireEvent.click(screen.getByRole('tab', { name: 'الصفحة' })); fireEvent.click(screen.getByRole('button', { name: 'أوقف الصفحة مؤقتًا' })); expect(server.did).toEqual([]); fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'أوقف الصفحة' })); await settle(100); expect(server.did).toEqual(['pause']); expect(standing()).toBe('موقوفة');
        fireEvent.click(screen.getByRole('button', { name: 'أعد تشغيل الصفحة' })); await settle(100); expect(server.did).toEqual(['pause', 'resume']); expect(standing()).toBe('منشورة');
    });
    it('ضاع جوابُ النشر أو الإيقاف: يُعاد مرّة، ولا يُقال «لم يحدث» وقد حدث', async () => {
        const real = globalThis.fetch; let lose = 1; const did = /admin\.bio\.(publish|pause)/;
        vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => { const r = await real(url, init); if (did.test(String(url)) && lose-- > 0) throw new TypeError('lost'); return r; }));
        open(); await press(); expect(standing()).toBe('منشورة'); expect(screen.queryByText('لم تُنشر.')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'رجوع إلى المحرر' })); lose = 9; choose('li'); write('ثانٍ'); await press(); expect(screen.getByRole('alert')).toHaveTextContent('لم يصل جواب الخادم.'); expect(screen.getByRole('alert')).not.toHaveTextContent('لم تُنشر');
    });
    it('رُفض الإيقاف: يُقال إنها لم تتوقف، لا إنها لم تُنشر', async () => {
        server.out = start(); server.paused = true; const real = globalThis.fetch; vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => (String(url).includes('admin.bio.pause') ? reply(403, {}) : real(url, init))));
        open(); fireEvent.click(screen.getByRole('tab', { name: 'الصفحة' })); fireEvent.click(screen.getByRole('button', { name: /أعد تشغيل/ })); await settle(); expect(screen.getByRole('alert')).toHaveTextContent('لم تعد الصفحة إلى العمل.'); expect(screen.getByRole('alert')).not.toHaveTextContent('تُنشر');
    });
    it('من يقرأ وحدَه لا ينشر ولا يوقف ولا يستعيد', async () => { server.out = start(); open({ mayConfigure: false }); expect(screen.queryByRole('button', { name: /^(نشر|انشر التعديلات)$/ })).toBeNull(); fireEvent.click(screen.getByRole('tab', { name: 'الصفحة' })); expect(screen.queryByRole('button', { name: 'أوقف الصفحة مؤقتًا' })).toBeNull(); fireEvent.click(screen.getByRole('button', { name: 'النسخ السابقة' })); await settle(100); expect(within(screen.getByRole('dialog')).getAllByRole('listitem')).toHaveLength(2); expect(within(screen.getByRole('dialog')).queryByRole('button', { name: /استعد/ })).toBeNull(); });
});

describe('النسخ السابقة', () => {
    it('الاستعادةُ إلى المسودة، ولا تُنشر، ويُتراجع عنها', async () => {
        server.out = start(); open(); fireEvent.click(screen.getByRole('tab', { name: 'الصفحة' })); fireEvent.click(screen.getByRole('button', { name: 'النسخ السابقة' })); await settle(100); const box = screen.getByRole('dialog'); expect(within(box).getByText('29 ديسمبر 2026 في 9:30 ص')).toBeInTheDocument();
        fireEvent.click(within(box).getByRole('button', { name: 'استعد النسخة 1 إلى المسودة' })); await settle(); expect(server.doc.blocks.map((b) => b.id)).toEqual(['old']); expect(server.did).toEqual([]); expect(server.out).toEqual(start()); expect(screen.getByTestId('standing').textContent).toBe('تعديلات لم تُنشر');
        undo(); await settle(); expect(server.doc).toEqual(start()); expect(screen.getByTestId('standing').textContent).toBe('منشورة');
    });
});

describe('اختصارُ إنستغرام', () => {
    it('لمن له القسم، ويغيب والمفتاحُ مغلق', () => { const { unmount } = render(<BioShortcut />); expect(screen.getByTestId('bio-shortcut')).toHaveAttribute('href', '/admin.bio.index'); unmount(); (pageProps.auth as unknown as { abilities: string[] }).abilities = ['integrations']; render(<BioShortcut />); expect(screen.queryByText('ضع رابط صفحتك في البايو')).toBeNull(); });
});
