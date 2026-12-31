/** صفحة الروابط — مساراتُ لوحة التاجر، والصفحةُ العامّة. الطريقةُ والمسارُ والفعلُ الحارس من المانيفست، كُتبت فيه بيدٍ: لا أصلَ لها في Laravel. */
import { registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/bio/controller.js')
const P = () => import('../app/bio/public.js')
registerFromManifest({
  'bio.show': [P, 'show'],
  'bio.press': [P, 'press'],
  'admin.bio.index': [C, 'index'],
  'admin.bio.preview': [C, 'preview'],
  'admin.bio.products': [C, 'products'],
  'admin.bio.template': [C, 'template'],
  'admin.bio.available': [C, 'available'],
  'admin.bio.qr': [C, 'qr'],
  'admin.bio.stats': [C, 'stats'],
  'admin.bio.versions': [C, 'versions'],
  'admin.bio.version': [C, 'version'],
  'admin.bio.publish': [C, 'publish'],
  'admin.bio.pause': [C, 'pause'],
  'admin.bio.start': [C, 'start'],
  'admin.bio.draft': [C, 'draft'],
  'admin.bio.handle': [C, 'handle'],
  'admin.bio.image': [C, 'image'],
})
