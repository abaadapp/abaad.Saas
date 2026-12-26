/**
 * C10 — ‎App\Casts\PermissionList‎: قائمةُ صلاحيات الموظّف، أو null = بصلاحيات دوره. ما رُمِّز أكثرَ من مرّةٍ (استعادةٌ قديمة) يُفكّ،
 * وما لا يُفهم قائمةٌ فارغة: يُغلق ولا يفتح الدور. يُمرَّر عليه العمودُ حين يُقرأ وحين يُكتب.
 */
const LAYERS = 20

export function permissionList(value: unknown): unknown[] | Record<string, unknown> | null {
  let v = value
  for (let i = 0; typeof v === 'string' && i < LAYERS; i++) {
    try {
      v = JSON.parse(v)
    } catch {
      return []
    }
  }
  if (v === null || v === undefined) return null
  return typeof v === 'object' ? (v as unknown[]) : []
}
