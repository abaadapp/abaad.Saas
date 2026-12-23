/** C15 — App\Support\Contention: كتابةٌ يخسرها السباقُ على فهرسٍ فريد تعود null ليقرأ صاحبُها ما كُتب */
import { DB } from '../runtime/eloquent.js'
export class Contention {
  static async attempt(f: any): Promise<any> {
    try {
      return await DB.transaction(f)
    } catch (e: any) {
      if (e?.code === '23505') return null
      throw e
    }
  }
}
