/** C10 — ما يلحق ‎route()‎ من استعلام */
import { fromJs, type PhpArray } from '../core/validation/php.js'
import { httpBuildQuery } from '../settings/php.js'

export const httpQuery = (query: Record<string, unknown>): string =>
  '?' + httpBuildQuery(fromJs(query) as PhpArray)
