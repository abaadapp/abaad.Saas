/** C13 — جسمُ multipart الذي قرأه spoofed_method.ts قبل المسار، يأخذه LaravelRequest. وحدَه في ملفّ: محرّكُ التحقّق يُستورد بلا خادم، فلا يجرّ وراءه الموجّه */
import type { HttpContext } from '@adonisjs/core/http'
const taken = new WeakMap<HttpContext, Buffer>()
export const takenBody = (ctx: HttpContext): Buffer | undefined => taken.get(ctx)
export const keepBody = (ctx: HttpContext, body: Buffer): void => void taken.set(ctx, body)
