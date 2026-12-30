/** صفحة الروابط — مساراتُ لوحة التاجر. الطريقةُ والمسارُ والفعلُ الحارس من المانيفست، كُتبت فيه بيدٍ: لا أصلَ لها في Laravel. والصفحةُ العامّةُ في الدفعة الثانية */
import { registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/bio/controller.js')
registerFromManifest({
  'admin.bio.index': [C, 'index'],
  'admin.bio.start': [C, 'start'],
  'admin.bio.draft': [C, 'draft'],
  'admin.bio.handle': [C, 'handle'],
})
