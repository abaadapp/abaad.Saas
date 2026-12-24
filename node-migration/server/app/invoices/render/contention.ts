/** C6 — ‎App\Support\Contention‎: كتابةٌ يخسرها السباقُ على فهرسٍ فريد — تعود null، أو تُسأل ‎$collided‎ */
import { DB } from './runtime.js'
const collision = (e: any): boolean => e?.code === '23505'
export class Contention {
  static attempt(write: any): Promise<any> {
    return Contention.attemptOr(write, () => null)
  }
  static async attemptOr(write: any, collided: any): Promise<any> {
    try {
      return await DB.transaction(write)
    } catch (e) {
      if (collision(e)) return collided(e)
      throw e
    }
  }
}
