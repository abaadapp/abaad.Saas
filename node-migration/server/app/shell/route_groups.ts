/** C13 — RouteGroupController: مساراتُ مجموعةٍ يضمّها المتصفّح حين ينتقل إلى صفحةٍ من واجهةٍ أخرى بلا تحميل. السقفُ `throttle:60,1,route-groups` من المانيفست */
import { routesFor } from '../t4/route_groups.js'
import { abort, type Handler } from './web.js'

const COVERS = ['all', 'merchant', 'pos', 'guest']
export const routeGroup: Handler = async (w) => {
  const group = String(w.http.params.group)
  if (!COVERS.includes(group)) abort(404)
  if (group !== 'guest' && !w.user) abort(401)
  if (group === 'all' && w.user!.role !== 'super_admin' && !w.session.has('impersonator_id')) abort(403)
  return { raw: JSON.stringify({ group, routes: routesFor(group) }), headers: { 'content-type': 'application/json', 'cache-control': 'no-store, private' } }
}
