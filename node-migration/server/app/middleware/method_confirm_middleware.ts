import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { confirm } from '../core/spoofed_method.js'
export default class MethodConfirmMiddleware { async handle(ctx: HttpContext, next: NextFn) { if (await confirm(ctx)) return next() } }
