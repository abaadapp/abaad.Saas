/** صفحة الروابط — مساراتُ لوحة التاجر، والصفحةُ العامّة. الطريقةُ والمسارُ والفعلُ الحارس من المانيفست، كُتبت فيه بيدٍ: لا أصلَ لها في Laravel. */
import { registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/bio/controller.js')
const P = () => import('../app/bio/public.js')
registerFromManifest({
  'bio.show': [P, 'show'],
  'admin.bio.index': [C, 'index'],
  'admin.bio.preview': [C, 'preview'],
  'admin.bio.products': [C, 'products'],
  'admin.bio.start': [C, 'start'],
  'admin.bio.draft': [C, 'draft'],
  'admin.bio.handle': [C, 'handle'],
})
