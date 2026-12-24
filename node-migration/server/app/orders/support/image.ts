/** C8 — ‎$product->image‎ كما تعرضه الشاشات: ImageVariants::url بحجم العرض. نسخةُ العرض إن صُنعت، وإلّا الأصل */
import { existsSync } from 'node:fs'
import { diskPath, SIDES } from '../../console/support/files.js'

export function productImage(raw: string | null): string {
  if (raw === null || raw.trim() === '') return ''
  if (raw.startsWith('http')) return raw
  const side = SIDES[raw.split('/').find(Boolean) ?? '']
  const display = `${raw.replace(/(\.w\d+\.webp)+$/, '')}.w${side}.webp`
  const made =
    side !== undefined && !raw.endsWith('.w640.webp') && existsSync(diskPath('public', display))
  return `/storage/${made ? display : raw}`
}
