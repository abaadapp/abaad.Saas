// مولَّد — لا يُحرَّر بيد.
import instagram__deletion from './instagram__deletion.js'

export const views: Record<string, (env: any, v: any) => Promise<void>> = {
  "instagram.deletion": instagram__deletion,
}
