/**
 * C2 — صفحةُ اللوحة `/admin/dashboard`. ملفٌّ وحدَه لأنّ المسارَ مسجَّلٌ في start/routes.ts لاختبار الشريط الجانبيّ (T4Controller.entry):
 * الربطُ = حذفُ ذلك السطر من routes.ts ثمّ `import './routes_c2_dashboard.js'`. الترويسةُ x-t4-passthrough تبقى تعمل.
 */
import C2 from '#controllers/c2_controller'
import { registerFromManifest } from '../app/manifest/register.js'

registerFromManifest({ 'admin.dashboard': [async () => ({ default: C2 }), 'dashboard'] as any })
