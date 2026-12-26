/** C4 — قرصُ ‎`public`‎ في Laravel (‎storage/app/public‎): ما يُمحى منه ملفٌّ باسمه المحفوظ في القاعدة، ولا يُخرَج منه إلى سواه */
import { existsSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import { pocRoot } from '../t4/env.js'
import { C } from './constants.js'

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
/** ‎ImageVariants::url($raw, DISPLAY)‎: نسخةُ العرض إن صُنعت، وإلّا الأصل */
export function displayImage(raw: string): string {
  if (raw.startsWith('http')) return raw
  const side = (C.IMAGE_SIDES as Record<string, number>)[
    raw.split('/').find((part) => part !== '') ?? ''
  ]
  const variant = `${raw.replace(/(\.w\d+\.webp)+$/, '')}.w${side}.webp`
  const chosen =
    side !== undefined &&
    !raw.endsWith(`.w${C.IMAGE_THUMB}.webp`) &&
    existsSync(publicPath(variant))
      ? variant
      : raw
  return `/storage/${chosen}`
}
