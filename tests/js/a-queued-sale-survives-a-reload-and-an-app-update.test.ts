import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { OutboxEntry } from '@/lib/outbox';

/**
 * ‏بيعةٌ معلّقة تعبر إغلاقَ المتصفّح وإعادةَ تشغيل الجهاز وتحديثَ التطبيق (موجز المالك Y §2).
 *
 * الطابورُ في `localStorage` (`lib/outbox-store.ts`) لا في ذاكرة الصفحة، فإغلاقُ التبويب
 * وإعادةُ تشغيل الجهاز يُعيدان الصفحةَ من أوّلها والبيعاتُ في مكانها. وتحديثُ التطبيق
 * (المثبَّت أو في المتصفّح) نسخةُ شيفرةٍ جديدة تقرأ ما كتبته القديمة — ولا عاملَ خدمةٍ
 * (service worker) في أبعاد يمسح شيئًا. ويُحاكى الإغلاقُ هنا بإعادة تحميل الوحدات
 * (`vi.resetModules`): لا شيءَ في الذاكرة يبقى، وما على الجهاز وحده يُقرأ.
 */

const sale = (uuid: string, more: Partial<OutboxEntry> = {}): OutboxEntry => ({
    uuid,
    at: 1,
    by: { user: 7, cashier: 7 },
    payload: {
        client_uuid: uuid,
        items: [{ id: 1, name: 'باقة', qty: 2, price: 5 }],
        expected_total: 10,
        payment_method: 'نقدي',
        replay: true,
        queued_at: 1_700_000_000_000,
        till_ticket: 'v1.body.sig',
        till_ticket_seen: 1_700_000_000_000,
    },
    ...more,
});

/** ‏صفحةٌ جديدة: الوحداتُ تُحمَّل من أوّلها كما بعد إغلاق المتصفّح أو تحديث التطبيق */
async function freshPage() {
    vi.resetModules();

    return import('@/lib/outbox-store');
}

beforeEach(() => localStorage.clear());

describe('إغلاقُ المتصفّح وإعادةُ تشغيل الجهاز', () => {
    it('البيعةُ تبقى بحمولتها كما هي — تذكرتُها ووقتُها ومن باعها — فتُرسل كما حُفظت', async () => {
        const before = await freshPage();
        expect(before.add(sale('s-1'))).toBe(true);
        expect(before.add(sale('s-2', { at: 2 }))).toBe(true);

        const after = await freshPage();
        const kept = after.readAll();
        expect(kept.map((e) => e.uuid)).toEqual(['s-1', 's-2']);
        expect(kept[0].payload).toEqual(sale('s-1').payload);
        expect(kept[0].by).toEqual({ user: 7, cashier: 7 });
    });

    it('والمردودةُ للمراجعة تبقى بسببها — لا تُعاد وحدها ولا تُحذف', async () => {
        const before = await freshPage();
        before.add(sale('held', { held: { status: 422, error: 'till', at: 5, fields: ['till_ticket'] } }));

        const after = await freshPage();
        expect(after.get('held')?.held?.fields).toEqual(['till_ticket']);
    });
});

describe('تحديثُ التطبيق وعلى الجهاز بيعاتٌ معلّقة', () => {
    it('النسخةُ الجديدة تقرأ ما كتبته الأقدم — في مفتاحها، وفي القائمة القديمة بلا تذكرة', async () => {
        const old = await freshPage();
        old.add(sale('by-old-version'));
        // ‏نسخةٌ أقدم من التذاكر كتبت في القائمة وحدها، بلا `by` ولا `till_ticket`
        const { till_ticket: _t, till_ticket_seen: _s, ...bare } = sale('older').payload as Record<string, unknown>;
        localStorage.setItem(old.LEGACY_KEY, JSON.stringify([...JSON.parse(localStorage.getItem(old.LEGACY_KEY)!), { uuid: 'older', at: 0, payload: bare }]));

        const updated = await freshPage();
        const all = updated.readAll();
        expect(all.map((e) => e.uuid).sort()).toEqual(['by-old-version', 'older']);
        expect(all.find((e) => e.uuid === 'older')?.payload).toEqual(bare);
    });

    it('ولا شيءَ في الشيفرة يمسح التخزين كلَّه، ولا عاملَ خدمةٍ يمحو ما على الجهاز', () => {
        const files: string[] = [];
        const walk = (dir: string) => {
            for (const name of readdirSync(dir)) {
                const path = join(dir, name);
                if (statSync(path).isDirectory()) walk(path);
                else if (/\.(tsx?|jsx?)$/.test(name)) files.push(path);
            }
        };
        walk(join(process.cwd(), 'resources/js'));

        const offenders = files.filter((f) => /localStorage\.clear\(|sessionStorage\.clear\(|serviceWorker\.register|caches\.delete/.test(readFileSync(f, 'utf8')));
        expect(files.length).toBeGreaterThan(50);
        // عاملٌ واحد يُسمح به: إشعاراتُ المحادثات. لا يخزّن ولا يعترض ولا يمسح، ونطاقُه بلا صفحات (ميزةٌ وافق عليها المالك 2026-12-31)
        expect(offenders.map((f) => f.replace(process.cwd() + '/', ''))).toEqual(['resources/js/lib/push.ts']);
        expect(readFileSync(offenders[0], 'utf8')).not.toMatch(/localStorage|sessionStorage|indexedDB|caches/);
        const worker = readFileSync(join(process.cwd(), 'public/brand/abaad/push-sw.js'), 'utf8');
        expect(worker).not.toMatch(/caches|indexedDB|clients\.claim|addEventListener\(\s*'(fetch|message|sync)'/);

        // ‏والقاعدةُ الوحيدة التي تُمحى قاعدةُ الكتالوج — كتالوجٌ يُنزَّل ثانيةً، لا بيعات
        const wipes = files.filter((f) => /indexedDB\.deleteDatabase/.test(readFileSync(f, 'utf8')));
        expect(wipes.map((f) => f.replace(process.cwd() + '/', ''))).toEqual(['resources/js/lib/till-catalog-store.ts']);
        expect(readFileSync(wipes[0], 'utf8')).toMatch(/DB_NAME = 'abaad-pos-catalog'/);
        expect(readFileSync(join(process.cwd(), 'resources/js/lib/outbox-store.ts'), 'utf8')).not.toMatch(/indexedDB/);
    });
});
