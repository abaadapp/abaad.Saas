import router from '@adonisjs/core/services/router'
import type { HttpContext } from '@adonisjs/core/http'
import { expectsJson } from '../controllers/t4_controller.js'

/**
 * عنوانٌ لا يطابق مسارًا بهذا الفعل، كما في `AbstractRouteCollection::handleMatchedRoute`:
 * يقبله فعلٌ آخر ⇐ 405 وترويسة Allow (و200 فارغًا لـOPTIONS)، وإلّا 404. الردُّ من Laravel حيًّا بـAPP_DEBUG=false.
 */
const VERBS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
/** صفحةُ Symfony لخطأٍ لا قالبَ له في `errors::` */
const PAGE_405 = "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n    <meta charset=\"UTF-8\" />\n    <meta name=\"robots\" content=\"noindex,nofollow,noarchive\" />\n    <title>An Error Occurred: Method Not Allowed</title>\n    <link rel=\"icon\" href=\"data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 128 128%22><text y=%221.2em%22 font-size=%2296%22>❌</text></svg>\" />\n    <style>body { background-color: #fff; color: #222; font: 16px/1.5 -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif; margin: 0; }\n.container { margin: 30px; max-width: 600px; }\nh1 { color: #dc3545; font-size: 24px; }\nh2 { font-size: 18px; }</style>\n</head>\n<body>\n<div class=\"container\">\n    <h1>Oops! An Error Occurred</h1>\n    <h2>The server returned a \"405 Method Not Allowed\".</h2>\n\n    <p>\n        Something is broken. Please let us know what you were doing when this error occurred.\n        We will fix it as soon as possible. Sorry for any inconvenience caused.\n    </p>\n</div>\n</body>\n</html>"

/** true = كُتب الردّ؛ false = صفحةُ 404 المعتادة لعميل HTML */
export function answerNoRoute(ctx: HttpContext): boolean {
  const raw = (ctx.request.request.url ?? '/').split('?')[0], path = raw.replace(/^\/+|\/+$/g, '') || '/', method = ctx.request.method()
  const others = VERBS.filter((v) => v !== method && accepts(raw, v, ctx.request.hostname()))
  const json = expectsJson(ctx), { response } = ctx
  const say = (status: number, message: string) => { response.status(status).header('content-type', 'application/json').send(JSON.stringify({ message }, null, 4)) }
  if (!others.length) {
    if (json) say(404, `The route ${path} could not be found.`)
    return json
  }
  if (method === 'OPTIONS') { response.status(200).header('allow', others.join(',')).header('content-type', 'text/html; charset=utf-8').send(Buffer.alloc(0)); return true }
  response.header('allow', others.join(', '))
  if (json) say(405, `The ${method} method is not supported for route ${path}. Supported methods: ${others.join(', ')}.`)
  else response.status(405).header('content-type', 'text/html; charset=utf-8').send(PAGE_405)
  return true
}
export function accepts(path: string, method: string, host: string | null): boolean {
  try { return router.match(path, method, true, host) !== null } catch { return false }
}
