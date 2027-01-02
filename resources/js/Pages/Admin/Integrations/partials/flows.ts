/** أتمتةُ أحداث واتساب — ما تعرضه الشاشةُ (node-migration/server/app/flows/flows.ts › view) وحسابُ معاينتها */
export type Lang = 'ar' | 'en';
export type Conditions = { statuses?: string[]; branches?: number[]; fulfillment?: string; payment?: string; language?: string; min_total?: string | number; max_total?: string | number; threshold?: string | number } & Partial<Custom>;
/** «اختر بنفسك»: القسم، وما يقع فيه، وشروطه، ومن تصله */
export interface Custom { source: string; trigger: 'created' | 'becomes' | 'changed' | 'date'; field: string; rules: Rule[]; to: 'person' | 'numbers'; numbers: string[] }
export interface Rule { field: string; op: string; value?: string | number | (string | number)[] }
export type FieldKind = 'text' | 'choice' | 'number' | 'money' | 'date' | 'datetime' | 'bool' | 'branch';
export interface SourceField { key: string; label: string; kind: FieldKind; choices: Record<string, string> | null }
export interface FlowSource { key: string; label: string; person: string | null; customer: boolean; marketing: boolean; comeback: boolean; variables: Variables; fields: SourceField[] }
export interface CustomView { triggers: Record<Custom['trigger'], string>; ops: Record<FieldKind, string[]>; limits: { rules: number; numbers: number; days: number }; sources: FlowSource[] }
export type Variables = Record<string, { tokens: [string, string]; label: string; sample: [string, string] }>;
export type Timing = { delay_minutes?: number; before_minutes?: number; hour?: number; days?: number };
export interface FlowDraft {
    name: string; event: string; purpose: 'service' | 'marketing'; line: '' | 'api' | 'business_app';
    conditions: Conditions; timing: Timing; body_ar: string; body_en: string; consent: boolean;
}
export interface FlowTemplate { status: string; category: string; reason: string | null; note?: string | null }
/** قالبُ إشعارٍ جاهز في النظام: لغاتُه وحالُ كلٍّ منها عند Meta */
export interface NoticeTemplate {
    key: string; label: string; kind: 'auto' | 'order' | 'manual'; on: boolean | null;
    languages: { lang: string; name: string; body: string | null; status: string | null; category: string | null; reason: string | null; note: string | null }[];
    variables: { n: number; label: string | null }[];
}
export interface TemplateSync { number: string | null; read_at: string | null; failed_at: string | null; heard_at: string | null }
export interface NoticesView { from: 'own' | 'shared' | 'none'; sends: boolean; events: NoticeTemplate[]; syncs: TemplateSync[] }
export interface FlowRow extends Omit<FlowDraft, 'line' | 'consent'> {
    id: number; line: 'api' | 'business_app' | null; status: 'draft' | 'published' | 'paused'; stopped: string | null;
    templates: Partial<Record<Lang, FlowTemplate | null>>;
    counts: { sent: number; delivered: number; failed: number; skipped: number; waiting: number };
}
export interface FlowEvent {
    key: string; group: string; label: string; hint: string; clock: 'after' | 'before' | 'daily'; variables: string[]; conditions: (keyof Conditions)[]; marketing: boolean;
    days?: { min: number; max: number; default: number; label: string };
}
export interface FlowRecipe { key: string; name: string; event: string; description: string; conditions?: Conditions; timing?: Timing; body_ar: string; body_en: string }
export interface FlowsView {
    may_manage: boolean; store: Record<Lang, string>; store_link: string | null;
    lines: { kind: 'api' | 'business_app'; number: string | null }[];
    sender: { kind: string | null; number: string | null; blocked: string | null };
    flows: FlowRow[]; events: FlowEvent[]; groups: Record<string, string>;
    variables: Variables; custom: CustomView;
    recipes: FlowRecipe[]; notices: NoticesView; limits: { flows: number; name: number; body: number; delay: number }; branches: { id: number; name: string }[];
}
export interface FlowRun {
    id: number; flow_name: string; event: string; label: string | null; customer: string | null; recipient_phone: string | null; status: string; why: string | null; via: string | null; body: string | null;
    due_at: string; sent_at: string | null; delivered_at: string | null; read_at: string | null; created_at: string;
}

/** «اختر بنفسك» حدثٌ كسائر الأحداث في الشاشة، ومتغيّراتُه حقولُ القسم المختار */
export const CUSTOM: FlowEvent = { key: 'custom', group: 'custom', label: 'اختر بنفسك — أي شيء في النظام', hint: 'اختر القسم وما الذي يحدث فيه، وضع شروطك على أي حقل.', clock: 'after', variables: [], conditions: [], marketing: false };
export const customStart = (view: FlowsView): Custom => ({ source: view.custom.sources[0].key, trigger: 'created', field: '', rules: [], to: view.custom.sources[0].person ? 'person' : 'numbers', numbers: [''] });
export const sourceOf = (view: FlowsView, c: Conditions): FlowSource => view.custom.sources.find((s) => s.key === c.source) ?? view.custom.sources[0];
export function wordsOf(view: FlowsView, d: Pick<FlowDraft, 'event' | 'conditions'>, event: FlowEvent): Variables {
    if (d.event !== 'custom') return Object.fromEntries(event.variables.map((k) => [k, view.variables[k]]));
    const s = sourceOf(view, d.conditions), { name, store, store_link } = view.variables;

    return { ...(d.conditions.to === 'person' && s.person ? { name } : {}), ...s.variables, store, store_link };
}

export const defaultTiming = (e: FlowEvent): Timing => (e.clock === 'after' ? { delay_minutes: 0 } : e.clock === 'before' ? { before_minutes: 120 } : { hour: 10, ...(e.days ? { days: e.days.default } : {}) });
export const blank = (e: FlowEvent): FlowDraft => ({ name: '', event: e.key, purpose: e.marketing ? 'marketing' : 'service', line: '', conditions: {}, timing: defaultTiming(e), body_ar: '', body_en: '', consent: false });
export const fromRecipe = (r: FlowRecipe, e: FlowEvent, t: (s: string) => string): FlowDraft => ({ ...blank(e), name: t(r.name), conditions: { ...r.conditions }, timing: { ...defaultTiming(e), ...r.timing }, body_ar: r.body_ar, body_en: r.body_en });
export const fromRow = (f: FlowRow): FlowDraft => ({ name: f.name, event: f.event, purpose: f.purpose, line: f.line ?? '', conditions: { ...f.conditions }, timing: { ...f.timing }, body_ar: f.body_ar, body_en: f.body_en, consent: false });

/** الرسالةُ كما تصل: المتغيّراتُ بأمثلتها، واسمُ المتجر ورابطُه كما هما */
export function render(body: string, lang: Lang, view: Pick<FlowsView, 'variables' | 'store' | 'store_link'>): string {
    const names = new Map(Object.entries(view.variables).flatMap(([key, v]) => v.tokens.map((token) => [token, key] as const)));

    return body.trim().replace(/\{[^{}\n]{1,40}\}/gu, (token) => {
        const key = names.get(token);
        if (! key) return token;
        if (key === 'store') return view.store[lang] || view.variables[key].sample[lang === 'en' ? 1 : 0];
        if (key === 'store_link' && view.store_link) return view.store_link;

        return view.variables[key].sample[lang === 'en' ? 1 : 0];
    });
}
/** ما يُرسل: الشروطُ التي مُلئت وحدها، والرقمُ الفارغُ رقمُ الإشعارات */
export const payload = (d: FlowDraft, publish: boolean) => ({
    ...d, publish, line: d.line || null,
    conditions: d.event === 'custom' ? customPayload(d.conditions) : Object.fromEntries(Object.entries(d.conditions).filter(([, v]) => v !== undefined && v !== '' && ! (Array.isArray(v) && v.length === 0))),
});
const customPayload = (c: Conditions) => ({
    source: c.source, trigger: c.trigger, to: c.to, rules: c.rules ?? [],
    ...(c.trigger === 'changed' || c.trigger === 'date' ? { field: c.field } : {}), ...(c.to === 'numbers' ? { numbers: (c.numbers ?? []).filter((n) => n.trim() !== '') } : {}),
});
