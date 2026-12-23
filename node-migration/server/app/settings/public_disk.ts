/** C4 — قرصُ ‎`public`‎ في Laravel (‎storage/app/public‎): ما يُمحى منه ملفٌّ باسمه المحفوظ في القاعدة، ولا يُخرَج منه إلى سواه */
import { rm } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import { pocRoot } from '../t4/env.js'

const ROOT = resolve(
  process.env.ABAAD_LARAVEL_ENV
    ? dirname(process.env.ABAAD_LARAVEL_ENV)
    : resolve(pocRoot, 'laravel-ref'),
  'storage/app/public'
)
/** موضعُ ملفٍّ يسمّيه النظام نفسه */
export const publicPath = (path: string): string => resolve(ROOT, path)
/** ‎Storage::disk('public')->delete()‎: الغائبُ ليس خطأ، والفشلُ لا يُسقط الحفظ */
export async function forgetFile(path: string): Promise<void> {
  const file = resolve(ROOT, path)
  if (!file.startsWith(ROOT + sep)) return
  await rm(file, { force: true }).catch(() => {})
}
