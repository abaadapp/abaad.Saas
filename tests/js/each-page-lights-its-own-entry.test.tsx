import { describe, expect, it } from 'vitest';
import { litRoute, NAV, PLATFORM_NAV, type NavItem } from '@/lib/nav';
import manifest from '../../node-migration/manifest/routes.json';

/**
 * الصفحةُ تُضيء عنصرَها هو، لا أوّلَ عنصرٍ من عائلتها.
 *
 * وقع: مديرُ المنصّة يضغط «الفواتير والتحصيلات» فتُفتح، وتضيء «الاشتراكات والتجديدات» — فيظنّ أنّه رُدّ إليها.
 */
const names = [...new Set((manifest.routes as Array<{ name?: string | null; method: string }>).filter((r) => r.method === 'GET').map((r) => r.name).filter((n): n is string => !!n))];
const items = (nav: typeof NAV) => nav.flatMap((g) => g.items);

/** القاعدةُ التي قبلها: العائلةُ بترتيب القائمة */
const before = (list: NavItem[], current: string) => {
    const matches = (name: string) => current === name || current.startsWith(name.replace(/\.index$/, '.'));

    return list.flatMap((i) => i.children ?? [i]).find((i) => matches(i.route))?.route ?? list.find((i) => i.covers?.some(matches))?.route;
};

describe('العنصرُ المضيء', () => {
    it.each([['التاجر', NAV], ['المنصّة', PLATFORM_NAV]])('كلُّ عنصرٍ في قائمة %s يُضيء نفسَه', (_, nav) => {
        const leaves = items(nav).flatMap((i) => i.children ?? [i]);

        expect(leaves.filter((i) => litRoute(items(nav), i.route) !== i.route).map((i) => i.route)).toEqual([]);
    });

    it('الفواتيرُ لنفسها، والباقاتُ لقطاعاتها', () => {
        expect(litRoute(items(PLATFORM_NAV), 'super-admin.subscriptions.invoices')).toBe('super-admin.subscriptions.invoices');
        expect(litRoute(items(PLATFORM_NAV), 'super-admin.subscriptions.plans')).toBe('super-admin.sectors.index');
        expect(litRoute(items(PLATFORM_NAV), 'super-admin.subscriptions.index')).toBe('super-admin.subscriptions.index');
    });

    it('ولا يتبدّل سواها في القائمتين', () => {
        expect(names.length).toBeGreaterThan(350);

        const moved = (nav: typeof NAV) => names.filter((n) => before(items(nav), n) !== litRoute(items(nav), n));

        expect(moved(PLATFORM_NAV)).toEqual(['super-admin.subscriptions.invoices', 'super-admin.subscriptions.plans']);
        // العطبُ نفسُه عند التاجر: سجلُّ الرسائل كان يُضيء «إشعارات واتساب»
        expect(moved(NAV)).toEqual(['admin.marketing.whatsapp.log']);
    });
});
