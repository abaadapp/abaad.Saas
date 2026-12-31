/** أتمتةُ أحداث واتساب — مساراتُها. الطريقةُ والمسارُ وقيودُه من المانيفست، كُتبت فيه بيدٍ: لا أصلَ لها في Laravel */
import { registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/flows/controller.js')
const name = 'admin.integrations.whatsapp.flows'
registerFromManifest({
  [name]: [C, 'index'],
  [name + '.runs']: [C, 'runs'],
  [name + '.store']: [C, 'store'],
  [name + '.sync']: [C, 'sync'],
  [name + '.update']: [C, 'update'],
  [name + '.status']: [C, 'status'],
  [name + '.destroy']: [C, 'destroy'],
})
