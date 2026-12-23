/**
 * C3 — تعريفُ أمرٍ كما في `$signature` عند Laravel، يُولَّد منه أمرُ Ace. سجلٌّ واحد يقرؤه ace.ts (التشغيل) وschedule.ts (الجدول) والاختبارات.
 */
import type { Ctx } from './ctx.js'

export type Opt = { name: string; value?: boolean; description?: string }
export type Input = { flag: (n: string) => boolean; value: (n: string) => string | null; arg: (n: string) => string | null }
export type Def = { name: string; description: string; args?: { name: string; required?: boolean; default?: string }[]; options?: Opt[]; run: (x: Ctx, input: Input) => Promise<number> }
export const OK = 0
export const FAILED = 1
export const command = (d: Def): Def => d
