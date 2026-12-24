/** C12 — DemoController: المتاجرُ التجريبيّة. المتحكّمُ و‎DemoStore‎ وما تحتهما مولَّدةٌ من Laravel؛ والأرقامُ العشوائيّة من ‎mt_srand‎ برقم المتجر، فتخرج كما تخرج هناك */
import type { HttpContext } from '@adonisjs/core/http'
import { platform } from '../http.js'
import { intId } from '../support/ctx.js'
import { act } from '../support/whatsapp.js'

export default class DemoController {
  index(ctx: HttpContext) { return platform(ctx, (x, r) => act(x, ctx, r, 'DemoController', 'index')) }
  store(ctx: HttpContext) { return platform(ctx, (x, r) => act(x, ctx, r, 'DemoController', 'store')) }
  reseed(ctx: HttpContext) { return platform(ctx, (x, r) => act(x, ctx, r, 'DemoController', 'reseed', intId(ctx.params.id))) }
  destroy(ctx: HttpContext) { return platform(ctx, (x, r) => act(x, ctx, r, 'DemoController', 'destroy', intId(ctx.params.id))) }
}
