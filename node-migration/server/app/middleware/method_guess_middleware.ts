import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { guess } from '../core/spoofed_method.js'
export default class MethodGuessMiddleware { handle(ctx: HttpContext, next: NextFn) { guess(ctx); return next() } }
