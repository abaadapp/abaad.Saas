/**
 * C3 — جسرٌ إلى الأصناف المولَّدة من Laravel عند غيرنا: C9 (`website/front`) وC16 (`t11/gen`). لا نسخةَ ثانيةَ من منطقهم هنا.
 * فرعُ C3 وحدَه لا يحمل شيفرتَهم: `has()` كاذبةٌ فيه، ومن يحتاجها يرفض ويترك العملَ لـLaravel. وفي الشجرة المدموجة (C13) تُستعمل.
 * سياقُ الأمر كما عند Laravel: لغةُ التطبيق، ولا مستخدم، وما أُجّل إلى ما بعد التثبيت يُنفَّذ، وما كُتب يُسلَّم إلى الأمر فيُختم مرّةً في آخره (LiveStamp).
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { isFrozen, now } from './clock.js'
import { type Ctx, db, env } from './ctx.js'

const ROOTS = { website: '../website/front', whatsapp: '../t11/gen' } as const
export type Owner = keyof typeof ROOTS
const at = (o: Owner, f: string) => `${ROOTS[o]}/${f}`
export const has = (o: Owner, cls: string): boolean => ['.ts', '.js'].some((x) => existsSync(resolve(import.meta.dirname, at(o, 'generated/classes/' + cls + x))))

/** ينادي العملَ بالأصناف المولَّدة على وصلةٍ مستقلّةٍ عن `x` — فلا يُنادى داخل معاملةٍ مفتوحة، بل بعد تثبيتها (DB::afterCommit) */
export async function generated<T>(o: Owner, x: Ctx, work: (k: { classOf: (fqcn: string) => any; R: any }) => Promise<T>): Promise<T> {
  const load = (f: string): Promise<any> => import(at(o, f))
  const { R } = await load('runtime/index.js'); await load('generated/models.js')
  const [{ withCtx }, { classOf }, { Req }, serve] = [await load('runtime/ctx.js'), await load('runtime/eloquent.js'), await load('runtime/request.js'), await load('serve.js')]
  serve.boot?.()
  const wrote = new Set<string>()
  const r = await withCtx({ db, locale: x.locale, user: null, request: new Req(), console: true, baseUrl: (env('APP_URL') ?? 'http://localhost').replace(/\/+$/, ''), wrote, after: [], session: new Map(), now: isFrozen() ? now().toMillis() + 4 * 3600 * 1000 : null }, () => work({ classOf, R }))
  x.heard(wrote)
  return r as T
}
