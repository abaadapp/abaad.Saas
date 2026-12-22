/**
 * T0 — بيانات اصطناعيّة بالكامل. لا متجر حقيقيّ ولا مفتاح حقيقيّ.
 * الشكل منقول من resources/js/types/index.d.ts (SharedProps) في أبعاد.
 */
export const branches = [
  { id: 1, name: 'الفرع الرئيسي (تجريبي)', phone: '90000001', address: 'مسقط — عنوان اصطناعي', is_main: true, active: true },
  { id: 2, name: 'فرع صلالة (تجريبي)', phone: '90000002', address: 'صلالة — عنوان اصطناعي', is_main: false, active: true },
]

const currency = { code: 'OMR', name: 'ريال عماني', symbol: 'ر.ع', rate: 1, is_base: true, active: true, decimals: 3 }

export function sharedProps(locale: 'ar' | 'en', csrf: string, guest = false) {
  return {
    auth: guest
      ? null
      : {
          user: { id: 1, name: 'مستخدم تجريبي', email: 'owner@example.test', role: 'admin', roleLabel: 'مالك', avatar: null, branch: null, businessId: 1 },
          abilities: ['*'],
          mayActions: [],
          planFeatures: {},
          panelUrl: '/admin',
          entersPanel: true,
          isEmployee: false,
          impersonating: false,
          impersonationLimit: null,
        },
    context: guest
      ? null
      : {
          businessName: 'متجر تجريبي',
          tier: null,
          storefrontTheme: null,
          hosted: [],
          archivedBoutiques: null,
          website: null,
          branchId: 1,
          branchName: branches[0].name,
          deviceName: null,
          peripherals: [],
          branches: branches.map(({ id, name, phone, address }) => ({ id, name, phone, address })),
          currency,
          currencies: [currency],
          subscription: null,
          setup: null,
        },
    posCashier: null,
    reportPages: null,
    notifications: null,
    supportBadge: 0,
    crmBadge: 0,
    whatsappInboxBadge: 0,
    crmLeadsBadge: 0,
    flash: { toast: null, status: null },
    csrf,
    locale,
    dir: locale === 'en' ? 'ltr' : 'rtl',
    translations: null,
    liveStamp: 't0',
  }
}

/** جدول Ziggy مصغّر حقيقيّ الشكل + بديل شامل لما لم يُعرَّف (T0 فقط؛ الجدول الكامل في T3) */
export const ziggyTable = {
  url: `http://localhost:${process.env.ABAAD_NODE_PORT ?? 3333}`,
  port: Number(process.env.ABAAD_NODE_PORT ?? 3333),
  defaults: {},
  routes: {
    'login': { uri: 'login', methods: ['GET', 'HEAD'] },
    'logout': { uri: 'logout', methods: ['POST'] },
    'admin.branches.index': { uri: 'admin/branches', methods: ['GET', 'HEAD'] },
    'admin.branches.store': { uri: 'admin/branches', methods: ['POST'] },
    'admin.branches.update': { uri: 'admin/branches/{id}', methods: ['PUT'], parameters: ['id'] },
    'admin.branches.destroy': { uri: 'admin/branches/{id}', methods: ['DELETE'], parameters: ['id'] },
  } as Record<string, unknown>,
}

export const ziggyStubTail =
  ";Ziggy.routes=new Proxy(Ziggy.routes,{get:(t,k)=>typeof k!=='string'||k in t?t[k]:(window.__t0MissingRoutes=(window.__t0MissingRoutes||new Set()).add(k),{uri:'__stub__/'+k.replace(/\\./g,'/'),methods:['GET','HEAD']}),has:()=>true});"
