/** إشعاراتُ محادثات المنصّة على الأجهزة. كُتبت في المانيفست بيدٍ: لا أصلَ لها في Laravel */
import { registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/push/controller.js')
registerFromManifest({
  'super-admin.push.show': [C, 'show'],
  'super-admin.push.store': [C, 'store'],
  'super-admin.push.test': [C, 'test'],
  'super-admin.push.destroy': [C, 'destroy'],
})
