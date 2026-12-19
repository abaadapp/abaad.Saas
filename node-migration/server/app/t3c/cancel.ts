import type { HttpContext } from '@adonisjs/core/http'
export async function cancelSale(ctx: HttpContext) { return ctx.response.status(501).send('T3C: not ported — cancel') }
